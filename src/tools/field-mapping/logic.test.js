import { describe, expect, test } from 'vitest';
import { deleteRows, holdRow, restoreRow } from '../../lib/sheet/work.js';
import { counts, mappingStatus, nextStep, sheet, STATUS } from './logic.js';
import { CUSTOMERS, mappingOf } from './testMapping.js';

const goToOld = (number, part) => ({
  action: `Go to old field ${number}`,
  goTo: { row: `o${number}`, part },
});
const goToNew = (number, part) => ({
  action: `Go to new field ${number}`,
  goTo: { row: `n${number}`, part },
});
const messageOf = (mapping) => nextStep(mapping).message;

const NAME = ['Name'];
const FULL_NAME = ['Full name', { from: 1 }];

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'mappings',
    item: 'mapping',
    items: 'mappings',
    untitled: 'Untitled mapping',
    column: 'mapping',
    ready: 'Ready',
    tables: {
      olds: {
        item: 'old field',
        items: 'old fields',
        limit: 200,
        parts: {
          name: { name: 'old field', limit: 80 },
          limit: { name: 'old length', limit: 10 },
          codes: { name: 'old codes', limit: 1000 },
          why: { name: 'left behind because', limit: 200 },
        },
      },
      news: {
        item: 'new field',
        items: 'new fields',
        limit: 200,
        parts: {
          name: { name: 'new field', limit: 80 },
          required: {
            name: 'required',
            choices: { yes: 'Yes', no: 'No' },
            start: 'no',
          },
          limit: { name: 'length', limit: 10 },
          codes: { name: 'codes', limit: 1000 },
          from: { name: 'comes from', rowOf: 'olds' },
          rule: { name: 'rule', limit: 1000 },
        },
      },
    },
  });
  expect(sheet.fields).toEqual({});
  // The order of the columns in the CSV.
  expect(Object.keys(sheet.tables)).toEqual(['olds', 'news']);
  expect(Object.keys(sheet.tables.olds.parts)).toEqual([
    'name',
    'limit',
    'codes',
    'why',
  ]);
  expect(Object.keys(sheet.tables.news.parts)).toEqual([
    'name',
    'required',
    'limit',
    'codes',
    'from',
    'rule',
  ]);
});

test('there are the 11 statuses of the spec', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add the new fields',
      'Add the old fields',
      'Name every field',
      'Say it once',
      'Fix the length',
      'Find a source',
      'Say what is cut',
      'Match every code',
      'Decide every new field',
      'Decide every old field',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'a new mapping',
      mappingOf(),
      'Add the new fields',
      {
        message: 'What does the new system need?',
        action: 'Add a new field',
        goTo: 'news',
      },
    ],
    [
      'only old fields',
      mappingOf([NAME]),
      'Add the new fields',
      {
        message: 'What does the new system need?',
        action: 'Add a new field',
        goTo: 'news',
      },
    ],
    [
      'only new fields',
      mappingOf([], [['Full name']]),
      'Add the old fields',
      {
        message: 'What fields do you have now?',
        action: 'Add an old field',
        goTo: 'olds',
      },
    ],
    [
      'an old field without a name',
      mappingOf([NAME, ['']], [FULL_NAME]),
      'Name every field',
      {
        message: 'Old field 2 has no name. What is it called there?',
        ...goToOld(2, 'name'),
      },
    ],
    [
      'a new field with a name of only spaces',
      mappingOf([NAME], [FULL_NAME, ['   ']]),
      'Name every field',
      {
        message: 'New field 2 has no name. What is it called there?',
        ...goToNew(2, 'name'),
      },
    ],
    [
      'an old name twice',
      mappingOf([['Phone'], NAME, ['Phone']], [FULL_NAME]),
      'Say it once',
      {
        message:
          'Old fields 1 and 3 are both called "Phone". What is the difference?',
        ...goToOld(3, 'name'),
      },
    ],
    [
      'a new name twice',
      mappingOf([NAME], [['Phone'], FULL_NAME, ['Phone']]),
      'Say it once',
      {
        message:
          'New fields 1 and 3 are both called "Phone". What is the difference?',
        ...goToNew(3, 'name'),
      },
    ],
    [
      'AC-14: an old length that is no length',
      mappingOf([['Phone', { limit: 'abc' }]], [['Tel', { from: 1 }]]),
      'Fix the length',
      {
        message: '"abc" isn\'t a length. How many characters fit in "Phone"?',
        ...goToOld(1, 'limit'),
      },
    ],
    [
      'a new length that is no length',
      mappingOf([NAME], [FULL_NAME, ['Phone', { limit: '1.5' }]]),
      'Fix the length',
      {
        message: '"1.5" isn\'t a length. How many characters fit in "Phone"?',
        ...goToNew(2, 'limit'),
      },
    ],
    [
      'AC-16: a required field without a source',
      mappingOf([NAME], [FULL_NAME, ['Email', { required: 'yes' }]]),
      'Find a source',
      {
        message:
          '"Email" is required, and nothing fills it. Where does it come from?',
        ...goToNew(2, 'from'),
      },
    ],
    [
      'AC-18: text that is cut',
      mappingOf(
        [NAME, ['Street', { limit: '60' }]],
        [FULL_NAME, ['Street', { from: 2, limit: '40' }]],
      ),
      'Say what is cut',
      {
        message:
          '"Street" goes from 60 to 40 characters. What happens to longer ones?',
        ...goToNew(2, 'rule'),
      },
    ],
    [
      'AC-19: a code without a match, with the name of the old field',
      mappingOf(
        [NAME, ['Status', { codes: 'A, X, Y' }]],
        [FULL_NAME, ['State', { from: 2, codes: 'A, B' }]],
      ),
      'Match every code',
      {
        message:
          '"Status" has the code "X", but the new field doesn\'t have it. What does it become?',
        ...goToNew(2, 'rule'),
      },
    ],
    [
      'AC-17: a field that is not required, with nothing',
      mappingOf([NAME], [FULL_NAME, ['Fax']]),
      'Decide every new field',
      {
        message: 'Nothing fills "Fax". Should it stay empty?',
        // The spec doesn't say which cell of the row.
        ...goToNew(2, expect.stringMatching(/^(from|rule)$/)),
      },
    ],
    [
      'AC-12: an old field that nobody decided on',
      mappingOf([NAME, ['Remarks']], [FULL_NAME]),
      'Decide every old field',
      {
        message:
          'Nobody has decided on "Remarks". Does it move, or stay behind?',
        ...goToOld(2, 'why'),
      },
    ],
    ['AC-22: nothing missing', CUSTOMERS, 'Ready', null],
  ])('%s', (_, mapping, status, next) => {
    expect(mappingStatus(mapping)).toBe(status);
    expect(sheet.status(mapping)).toBe(status);
    expect(nextStep(mapping)).toEqual(next);
  });

  test('the first status that fits wins, whatever comes after it', () => {
    const street = (parts) => ['Street', { limit: '40', from: 1, ...parts }];
    const status = (parts) => ['Status', { codes: 'A', from: 2, ...parts }];
    const email = (parts) => ['Email', { required: 'yes', ...parts }];
    const news = [street(), status(), email(), ['Fax']];
    const bad = ['Street', { limit: 'abc' }];
    const good = ['Street', { limit: '60' }];
    const codes = ['Status', { codes: 'A, X' }];
    const olds = [good, codes, ['Remarks']];
    const filled = email({ rule: 'Ask for it' });
    const cut = street({ rule: 'Cut after 40 characters' });
    const matched = status({ rule: 'X becomes A' });
    const empty = ['Fax', { rule: 'Stays empty' }];
    // Each one puts right what the one before it says.
    const steps = [
      mappingOf([], []),
      mappingOf([], [...news, [''], ['Fax']]),
      mappingOf([bad, codes, ['Status'], ['']], news),
      mappingOf([bad, codes, ['Status']], news),
      mappingOf([bad, codes, ['Remarks']], news),
      mappingOf(olds, news),
      mappingOf(olds, [street(), status(), filled, ['Fax']]),
      mappingOf(olds, [cut, status(), filled, ['Fax']]),
      mappingOf(olds, [cut, matched, filled, ['Fax']]),
      mappingOf(olds, [cut, matched, filled, empty]),
      mappingOf(
        [good, codes, ['Remarks', { why: 'Not used since 2019' }]],
        [cut, matched, filled, empty],
      ),
    ];
    expect(steps.map(mappingStatus)).toEqual([
      'Add the new fields',
      'Add the old fields',
      'Name every field',
      'Say it once',
      'Fix the length',
      'Find a source',
      'Say what is cut',
      'Match every code',
      'Decide every new field',
      'Decide every old field',
      'Ready',
    ]);
  });

  test('old fields come before new ones, and then the first one counts', () => {
    expect(messageOf(mappingOf([NAME, [''], ['']], [['']]))).toBe(
      'Old field 2 has no name. What is it called there?',
    );
    expect(messageOf(mappingOf([NAME], [FULL_NAME, [''], ['']]))).toBe(
      'New field 2 has no name. What is it called there?',
    );
    expect(
      messageOf(
        mappingOf([NAME, ['Fax'], ['Fax']], [['Tel'], ['Tel'], FULL_NAME]),
      ),
    ).toBe('Old fields 2 and 3 are both called "Fax". What is the difference?');
    expect(
      messageOf(
        mappingOf(
          [NAME, ['Fax', { limit: '0' }], ['Tel', { limit: 'abc' }]],
          [['Full name', { limit: '1.5' }]],
        ),
      ),
    ).toBe('"0" isn\'t a length. How many characters fit in "Fax"?');
    expect(
      messageOf(
        mappingOf(
          [NAME],
          [
            ['Color'],
            ['Email', { required: 'yes' }],
            ['Tel', { required: 'yes' }],
          ],
        ),
      ),
    ).toBe(
      '"Email" is required, and nothing fills it. Where does it come from?',
    );
    expect(messageOf(mappingOf([NAME], [FULL_NAME, ['Fax'], ['Tel']]))).toBe(
      'Nothing fills "Fax". Should it stay empty?',
    );
    expect(messageOf(mappingOf([NAME, ['Fax'], ['Tel']], [FULL_NAME]))).toBe(
      'Nobody has decided on "Fax". Does it move, or stay behind?',
    );
  });
});

describe('R1: names', () => {
  test.each([
    ['AC-21: another letter case', 'PHONE'],
    ['spaces around it', '  Phone '],
  ])('%s is the same name', (_, name) => {
    const news = mappingOf(
      [['Tel']],
      [
        ['Phone', { from: 1 }],
        [name, { from: 1 }],
      ],
    );
    expect(mappingStatus(news)).toBe('Say it once');
    const olds = mappingOf([['Phone'], [name]], [['Tel', { from: 1 }]]);
    expect(mappingStatus(olds)).toBe('Say it once');
  });

  test('more spaces between words are the same name', () => {
    const olds = [['Last name'], ['last   name']];
    expect(mappingStatus(mappingOf(olds, [FULL_NAME]))).toBe('Say it once');
  });

  test('three times the same names the first two', () => {
    const olds = [['Phone'], ['Phone'], ['Phone']];
    expect(messageOf(mappingOf(olds, [FULL_NAME]))).toBe(
      'Old fields 1 and 2 are both called "Phone". What is the difference?',
    );
  });

  test('an old and a new field may have the same name', () => {
    expect(mappingStatus(mappingOf([NAME], [['Name', { from: 1 }]]))).toBe(
      'Ready',
    );
  });

  test('a name that is part of another is not the same name', () => {
    const news = [
      ['Phone', { from: 1 }],
      ['Phone 2', { from: 1 }],
    ];
    expect(mappingStatus(mappingOf([NAME], news))).toBe('Ready');
  });
});

describe('R7: a length', () => {
  // Any rule closes a text that is cut, so only the length itself is looked at.
  const withOld = (limit) =>
    mappingOf([['Tel', { limit }]], [['Phone', { from: 1, rule: 'As it is' }]]);
  const withNew = (limit) =>
    mappingOf([['Tel']], [['Phone', { from: 1, rule: 'As it is', limit }]]);

  test.each(['', '   ', '1', '60', '1000000'])('"%s" is fine', (limit) => {
    expect(mappingStatus(withOld(limit))).toBe('Ready');
    expect(mappingStatus(withNew(limit))).toBe('Ready');
  });

  test.each([
    'abc',
    '0',
    '1.5',
    '1,5',
    '-5',
    '1000001',
    '1,000',
    '1 000',
    '60 signs',
    '=60',
    '1e3',
    '0x10',
    '\u{1F680}',
  ])('AC-14: "%s" is not', (limit) => {
    expect(mappingStatus(withOld(limit))).toBe('Fix the length');
    expect(messageOf(withOld(limit))).toBe(
      `"${limit}" isn't a length. How many characters fit in "Tel"?`,
    );
    expect(mappingStatus(withNew(limit))).toBe('Fix the length');
    expect(messageOf(withNew(limit))).toBe(
      `"${limit}" isn't a length. How many characters fit in "Phone"?`,
    );
  });
});

describe('R1 and R8: a new field', () => {
  const statusOf = (old, next) =>
    mappingStatus(mappingOf([NAME, ['Old', old]], [FULL_NAME, ['New', next]]));
  const KEPT = { why: 'Kept in the archive' };

  test.each([
    ['AC-16: required, with nothing', { required: 'yes' }, 'Find a source'],
    [
      'required, with a rule of only spaces',
      { required: 'yes', rule: '   ' },
      'Find a source',
    ],
    [
      'AC-16: required, with a rule',
      { required: 'yes', rule: 'Always NL' },
      'Ready',
    ],
    ['required, with a source', { required: 'yes', from: 2 }, 'Ready'],
    ['AC-17: not required, with nothing', {}, 'Decide every new field'],
    ['not required, with a rule', { rule: 'Stays empty' }, 'Ready'],
    ['not required, with a source', { from: 2 }, 'Ready'],
    [
      'required, with a source that is not there',
      { required: 'yes', from: 'gone' },
      'Find a source',
    ],
    [
      'not required, with a source that is not there',
      { from: 'gone' },
      'Decide every new field',
    ],
  ])('%s', (_, next, status) => {
    expect(statusOf(KEPT, next)).toBe(status);
  });

  test.each([
    ['AC-18: shorter', { limit: '40' }, 'Say what is cut'],
    ['AC-18: shorter, with a rule', { limit: '40', rule: 'Cut it' }, 'Ready'],
    [
      'shorter, with a rule of only spaces',
      { limit: '40', rule: '  ' },
      'Say what is cut',
    ],
    ['one shorter', { limit: '59' }, 'Say what is cut'],
    ['AC-18: the same', { limit: '60' }, 'Ready'],
    ['without a length', { limit: '' }, 'Ready'],
  ])('R9: %s', (_, next, status) => {
    expect(statusOf({ limit: '60' }, { from: 2, ...next })).toBe(status);
  });

  test.each([
    ['AC-19: without a match', 'A, X', { codes: 'A, B' }, 'Match every code'],
    [
      'AC-19: named in the rule',
      'A, X',
      { codes: 'A, B', rule: 'X becomes B' },
      'Ready',
    ],
    [
      'a rule that does not name it',
      'A, X',
      { codes: 'A, B', rule: 'Ask the owner' },
      'Match every code',
    ],
    ['AC-20: another letter case', 'a', { codes: 'A' }, 'Match every code'],
    ['codes in only one of them', 'A, X', {}, 'Ready'],
  ])('R10: %s', (_, codes, next, status) => {
    expect(statusOf({ codes }, { from: 2, ...next })).toBe(status);
  });

  test('without a source there is nothing to compare', () => {
    expect(
      statusOf(
        { limit: '60', codes: 'X', ...KEPT },
        { limit: '40', codes: 'A', rule: 'Always A' },
      ),
    ).toBe('Ready');
  });
});

describe('R1 and R7: an old field', () => {
  test.each([
    ['AC-12: a reason', { why: 'Not used since 2019' }, 'Ready'],
    ['no reason', { why: '' }, 'Decide every old field'],
    ['a reason of only spaces', { why: '  ' }, 'Decide every old field'],
  ])('that nothing uses, with %s', (_, parts, status) => {
    expect(mappingStatus(mappingOf([NAME, ['Fax', parts]], [FULL_NAME]))).toBe(
      status,
    );
  });

  test('may move and be kept too, and may fill two new fields', () => {
    const olds = [['Name', { why: 'Also kept for the archive' }]];
    const news = [FULL_NAME, ['Sort name', { from: 1 }]];
    expect(mappingStatus(mappingOf(olds, news))).toBe('Ready');
  });

  test('is not decided on because a rule names it', () => {
    const news = [['Full name', { from: 1, rule: 'Name and Last name' }]];
    expect(mappingStatus(mappingOf([NAME, ['Last name']], news))).toBe(
      'Decide every old field',
    );
  });

  test('AC-13: deleting it empties "Comes from", and Undo puts it back', () => {
    const held = holdRow(sheet, CUSTOMERS, 'olds', 'o1');
    const without = deleteRows(sheet, CUSTOMERS, 'olds', ['o1']);
    expect(without.news.map(({ from }) => from)).toEqual(['', 'o2', '']);
    expect(mappingStatus(without)).toBe('Find a source');
    expect(restoreRow(sheet, without, held)).toEqual(CUSTOMERS);
  });
});

describe('R4: the counts', () => {
  const words = (mapping) =>
    counts(mapping).map((one) => `${one.count} ${one.words}`);

  test('each has an id of its own', () => {
    const ids = counts(CUSTOMERS).map(({ id }) => id);
    expect(new Set(ids).size).toBe(3);
  });

  test.each([
    [
      'zero still shows',
      mappingOf(),
      ['0 new fields', '0 old fields', '0 open'],
    ],
    [
      'one is one',
      mappingOf([NAME], [FULL_NAME]),
      ['1 new field', '1 old field', '0 open'],
    ],
    [
      'AC-22: nothing is open in a ready mapping',
      CUSTOMERS,
      ['3 new fields', '3 old fields', '0 open'],
    ],
    [
      'one of each kind is open',
      mappingOf(
        [
          ['Street', { limit: '60' }],
          ['Status', { codes: 'A, X' }],
          ['Remarks'],
          ['Fax', { why: 'Nobody uses it' }],
        ],
        [
          ['Street', { from: 1, limit: '40' }],
          ['Status', { from: 2, codes: 'A' }],
          ['Email', { required: 'yes' }],
          ['Tel'],
          ['Country', { rule: 'Always NL' }],
        ],
      ),
      // Street, Status, Email and Tel, and the old field Remarks. 4 + 1 = 5
      ['5 new fields', '4 old fields', '5 open'],
    ],
    [
      'a field that is cut and has two codes without a match counts once',
      mappingOf(
        [['Status', { limit: '60', codes: 'X, Y' }]],
        [['Status', { from: 1, limit: '40', codes: 'A' }]],
      ),
      ['1 new field', '1 old field', '1 open'],
    ],
  ])('%s', (_, mapping, expected) => {
    expect(words(mapping)).toEqual(expected);
  });
});

test('the same code with another meaning is asked about', () => {
  const mapping = mappingOf(
    [['Status', { codes: '1 = Active, 2 = Closed' }]],
    [['State', { from: 1, codes: '1 = Closed, 2 = Active' }]],
  );
  expect(mappingStatus(mapping)).toBe('Match every code');
  expect(nextStep(mapping)).toEqual({
    message:
      '"1" is "Active" in "Status", and "Closed" in the new field. What does it become?',
    action: 'Go to new field 1',
    goTo: { row: 'n1', part: 'rule' },
  });
});

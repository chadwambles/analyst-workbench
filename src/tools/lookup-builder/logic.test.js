import { describe, expect, test } from 'vitest';
import {
  addItem,
  copyItem,
  createItem,
  deleteItem,
  emptyOf,
  renameItem,
  restoreItem,
} from '../../lib/sheet/work.js';
import {
  counts,
  nextStep,
  sheet,
  STATUS,
  withFound,
  withTable,
} from './logic.js';
import { workOut } from './match.js';

const NOW = '2027-05-20T09:00:00.000Z';
const NUMBERS = { findKind: 'number', matchKind: 'number' };

const newLookup = (parts = {}) => ({
  ...createItem(sheet, 'l1', NOW),
  ...parts,
});
// The second table with only what to look in. "b1" comes back from its first row.
const list = (...ids) => ids.map((id, index) => [id, `b${index + 1}`]);

function build(values, second, { bring = ['Price'], ...choices } = {}) {
  const tables = {
    first: { columns: ['ID'], rows: values.map((value) => [value]) },
    second: { columns: ['ID', 'Price'], rows: second },
  };
  const pasted = withTable(
    withTable(newLookup(), 'first', tables.first),
    'second',
    tables.second,
  );
  const item = withFound(
    {
      ...pasted,
      find: 'ID',
      match: 'ID',
      ...choices,
      columns: pasted.columns.map((column) => ({
        ...column,
        bring:
          column.table === 'second' && bring.includes(column.name)
            ? 'yes'
            : 'no',
      })),
    },
    tables,
  );
  return { item, tables };
}
const itemOf = (...given) => build(...given).item;
const wordsOf = (item) =>
  counts(item).map(({ count, words }) => `${count} ${words}`);

describe('the lookup', () => {
  test('the sheet has the names and limits of the spec', () => {
    expect(sheet).toMatchObject({
      key: 'lookups',
      item: 'lookup',
      items: 'lookups',
      untitled: 'Untitled lookup',
      ready: 'Ready',
      fields: {
        none: { limit: 80 },
        firstCell: { limit: 10 },
        sheet: { limit: 31 },
        secondCell: { limit: 10 },
        keep: { limit: 200 },
      },
      tables: { columns: { limit: 40, parts: { name: { limit: 80 } } } },
    });
    const { program, mode, findKind, matchKind } = sheet.fields;
    expect(Object.keys(program.choices).toSorted()).toEqual([
      'excel',
      'sheets',
    ]);
    expect(Object.keys(mode.choices).toSorted()).toEqual(['exact', 'steps']);
    for (const { choices } of [findKind, matchKind]) {
      expect(Object.keys(choices)).toEqual(
        expect.arrayContaining(['number', 'text']),
      );
    }
    const { table, bring } = sheet.tables.columns.parts;
    expect(Object.keys(table.choices).toSorted()).toEqual(['first', 'second']);
    expect(Object.keys(bring.choices).toSorted()).toEqual(['no', 'yes']);
  });

  test('R7 and R8: a new one is exact, from A2, and nothing is chosen', () => {
    expect(newLookup()).toMatchObject({
      id: 'l1',
      title: 'Untitled lookup',
      program: 'excel',
      mode: 'exact',
      none: '',
      firstCell: 'A2',
      sheet: '',
      secondCell: 'A2',
      find: '',
      match: '',
      findKind: '',
      matchKind: '',
      keep: '',
      columns: [],
      updatedAt: NOW,
    });
  });
});

describe('R2: the title', () => {
  test('AC-2: a new lookup goes to the top', () => {
    const one = createItem(sheet, 'l1', NOW);
    const two = createItem(sheet, 'l2', NOW);
    const data = addItem(sheet, addItem(sheet, emptyOf(sheet), one), two);
    expect(data.lookups.map(({ id }) => id)).toEqual(['l2', 'l1']);
    expect(data.selectedId).toBe('l2');
  });

  test('AC-3: a deleted lookup comes back in its place', () => {
    const before = ['l3', 'l2', 'l1'].reduceRight(
      (data, id) => addItem(sheet, data, { ...itemOf(['1'], list('1')), id }),
      emptyOf(sheet),
    );
    const after = deleteItem(sheet, before, 'l2');
    expect(after.lookups.map(({ id }) => id)).toEqual(['l3', 'l1']);
    expect(restoreItem(sheet, after, before, 'l2').lookups).toEqual(
      before.lookups,
    );
  });

  test.each([
    ['nothing', '', 'Untitled lookup'],
    ['only spaces', '   ', 'Untitled lookup'],
    ['80 characters', 'a'.repeat(80), 'a'.repeat(80)],
    ['81 characters', 'a'.repeat(81), 'a'.repeat(80)],
  ])('AC-5: %s', (_, typed, title) => {
    expect(renameItem(sheet, newLookup(), typed).title).toBe(title);
  });

  test('AC-4: a copy has everything, with new ids', () => {
    const item = {
      ...itemOf(['P-01', 'P-02'], list('P-01'), { keep: 'Gift cards' }),
      title: 'Price for each order',
    };
    let nr = 0;
    const copy = copyItem(sheet, item, () => `n${(nr += 1)}`, NOW);
    expect(copy.title).toBe('Copy of Price for each order');
    const plain = ({ columns, ...more }) => ({
      ...more,
      id: '',
      title: '',
      columns: columns.map((row) => ({ ...row, id: '' })),
    });
    expect(plain(copy)).toEqual(plain(item));
    // "Copy of " is 8 characters.
    const long = copyItem(
      sheet,
      { ...item, title: 'a'.repeat(80) },
      () => 'n',
      NOW,
    );
    expect(long.title).toBe(`Copy of ${'a'.repeat(72)}`);
  });
});

test('R1: there are eight statuses', () => {
  expect(STATUS).toEqual({
    first: 'Paste the first table',
    second: 'Paste the second table',
    match: 'Choose what to match',
    bring: 'Choose what to bring back',
    kind: 'Say if it is a number',
    fix: 'Fix the values first',
    look: 'Look at what was found',
    ready: 'Ready',
  });
});

describe('AC-27: the status and the callout', () => {
  const FIRST = [
    'Paste the first table',
    'Copy the rows from your sheet, with the headings, and paste them here. This is the table that gets the formula.',
    'Go to the first table',
  ];
  const SECOND = [
    'Paste the second table',
    'Paste the table to look in, with its headings.',
    'Go to the second table',
  ];
  const MATCH = [
    'Choose what to match',
    'Which column is in both tables, such as an ID?',
    'Go to "Match"',
  ];
  const BRING = [
    'Choose what to bring back',
    'What do you want from the second table?',
    'Go to "Bring back"',
  ];
  const TABLE = { columns: ['ID', 'Price'], rows: [['1', '2']] };

  test.each([
    ['a new lookup', () => newLookup(), FIRST],
    [
      'only the second table',
      () => withTable(newLookup(), 'second', TABLE),
      FIRST,
    ],
    [
      'only the first table',
      () => withTable(newLookup(), 'first', TABLE),
      SECOND,
    ],
    [
      'nothing chosen to match, or to bring back',
      () => itemOf(['1'], list('1'), { find: '', match: '', bring: [] }),
      MATCH,
    ],
    [
      'only the column of the first table',
      () => itemOf(['1'], list('1'), { match: '' }),
      MATCH,
    ],
    [
      'only the column of the second table',
      () => itemOf(['1'], list('1'), { find: '' }),
      MATCH,
    ],
    [
      'only spaces as the column',
      () => itemOf(['1'], list('1'), { find: '  ' }),
      MATCH,
    ],
    [
      'nothing to bring back, and no kind',
      () => itemOf(['1'], list('1'), { bring: [] }),
      BRING,
    ],
    [
      'no kind for the first, and a value without a match',
      () => itemOf(['1', '9'], list('1'), { matchKind: 'number' }),
      [
        'Say if it is a number',
        `Is "ID" in the first table a number or text? 123 and "123" don't match. Put =ISNUMBER(A2) in a cell to see.`,
        'Go to that question',
      ],
    ],
    [
      'the kinds differ',
      () => itemOf(['1'], list('1'), { findKind: 'number', matchKind: 'text' }),
      [
        'Fix the values first',
        '"ID" is a number in one table and text in the other, so nothing matches.',
        'Go to "What was found"',
      ],
    ],
    [
      'three without a match, and two there twice',
      () =>
        itemOf(
          ['P-17', 'P-01', 'P-20', 'P-02', 'P-31', 'P-03'],
          list('P-01', 'P-02', 'P-03', 'P-02', 'P-01'),
        ),
      [
        'Look at what was found',
        '3 values have no match, and 2 are in the second table twice. Is that fine? If so, say why.',
        'Go to "What was found"',
      ],
    ],
  ])('%s', (_, make, [status, message, action]) => {
    const item = make();
    expect(sheet.status(item)).toBe(status);
    expect(nextStep(item)).toMatchObject({ message, action });
    expect(nextStep(item).goTo).toBeTruthy();
  });

  test('no kind for the second table', () => {
    const item = itemOf(['1'], list('1'), { findKind: 'number' });
    expect(sheet.status(item)).toBe('Say if it is a number');
    expect(nextStep(item).message).toMatch(
      /^Is "ID" in the second table a number or text\?/,
    );
  });

  test('a reason does not say what kind it is', () => {
    const item = itemOf(['1'], list('1'), { keep: 'It is fine' });
    expect(sheet.status(item)).toBe('Say if it is a number');
  });

  const FIX = [
    [
      'steps out of order',
      ['7'],
      list('10', '5'),
      { ...NUMBERS, mode: 'steps' },
    ],
    [
      'a step there twice',
      ['7'],
      list('0', '5', '5'),
      { ...NUMBERS, mode: 'steps' },
    ],
    ['a space', ['P-01', 'P-09'], list('P-01', 'P-09 '), {}],
    [
      'a column with both kinds',
      ['1', 'x2'],
      list('1'),
      { findKind: 'number', matchKind: 'number' },
    ],
    [
      'kinds that differ',
      ['1'],
      list('1'),
      { findKind: 'text', matchKind: 'number' },
    ],
  ];
  const LOOK = [
    ['no match', ['P-01', 'P-09'], list('P-01'), {}],
    ['there twice', ['P-01'], list('P-01', 'P-01'), {}],
  ];
  const FOUND = [
    ...FIX.map((one) => ['Fix the values first', ...one]),
    ...LOOK.map((one) => ['Look at what was found', ...one]),
  ];

  test.each(FOUND)('%s: %s', (status, _, values, second, choices) => {
    for (const keep of ['', '   ']) {
      const item = itemOf(values, second, { ...choices, keep });
      expect(sheet.status(item)).toBe(status);
      expect(nextStep(item).message.trim()).not.toBe('');
      expect(nextStep(item).action).toBe('Go to "What was found"');
    }
  });

  test.each(FOUND)(
    'AC-26: with a reason, %s is Ready: %s',
    (_, name, values, second, choices) => {
      const { item, tables } = build(values, second, choices);
      const kept = { ...item, keep: 'These are gift cards' };
      expect(sheet.status(kept)).toBe('Ready');
      expect(nextStep(kept)).toBeNull();
      const { findings } = workOut(kept, tables);
      expect(findings.length, name).toBeGreaterThan(0);
      expect(findings).toEqual(workOut(item, tables).findings);
    },
  );
});

describe('AC-28: everything is there', () => {
  test.each([
    ['texts', ['P-01', 'p-02'], list('P-01', 'P-02'), {}],
    ['numbers', ['1,000'], list('1000'), NUMBERS],
    [
      'numbers that are text',
      ['00123'],
      list('00123'),
      { findKind: 'text', matchKind: 'text' },
    ],
    ['steps', ['7'], list('0', '5', '10'), { ...NUMBERS, mode: 'steps' }],
    ['an empty value to find', ['P-01', ''], list('P-01'), {}],
    ['another value twice', ['P-01'], list('P-01', 'P-04', 'P-04'), {}],
  ])('%s', (_, values, second, choices) => {
    const item = itemOf(values, second, choices);
    expect(sheet.status(item)).toBe('Ready');
    expect(nextStep(item)).toBeNull();
  });

  test('"To the left" needs no reason', () => {
    const tables = {
      first: { columns: ['ID'], rows: [['P-01']] },
      second: { columns: ['Price', 'ID'], rows: [['4', 'P-01']] },
    };
    const pasted = withTable(
      withTable(newLookup(), 'first', tables.first),
      'second',
      tables.second,
    );
    const item = withFound(
      {
        ...pasted,
        find: 'ID',
        match: 'ID',
        columns: pasted.columns.map((column) => ({
          ...column,
          bring: column.name === 'Price' ? 'yes' : 'no',
        })),
      },
      tables,
    );
    expect(sheet.status(item)).toBe('Ready');
  });

  test('AC-8: the status is the same after a refresh', () => {
    const { item } = build(['P-01', 'P-09'], list('P-01'));
    const opened = JSON.parse(JSON.stringify(item));
    expect(sheet.status(opened)).toBe('Look at what was found');
    expect(nextStep(opened)).toEqual(nextStep(item));
    expect(wordsOf(opened)).toEqual(wordsOf(item));
  });
});

describe('R4: the counts', () => {
  test('before the tables are pasted', () => {
    expect(wordsOf(newLookup())).toEqual([
      '0 rows',
      '0 without a match',
      '0 there twice',
    ]);
  });

  test('of the first table', () => {
    // P-09 and P-10 have no match, and P-04 has three.
    const item = itemOf(
      ['P-01', 'P-09', 'P-04', 'P-10', 'P-02'],
      list('P-01', 'P-02', 'P-04', 'P-04', 'P-04', 'P-07', 'P-07'),
    );
    expect(wordsOf(item)).toEqual([
      '5 rows',
      '2 without a match',
      '1 there twice',
    ]);
    expect(item).toMatchObject({ rows: '5', noMatch: '2', twice: '1' });
  });

  test('a count of zero is there too', () => {
    const item = itemOf(['P-01', 'P-02'], list('P-01', 'P-02'));
    expect(wordsOf(item)).toEqual([
      '2 rows',
      '0 without a match',
      '0 there twice',
    ]);
  });

  test('each has an id of its own', () => {
    expect(new Set(counts(newLookup()).map(({ id }) => id)).size).toBe(3);
  });
});

describe('AC-8: what was found the last time', () => {
  test.each([
    ['both tables', { first: null, second: null }],
    ['the first table', { first: null }],
    ['the second table', { second: null }],
  ])('stays without %s', (_, gone) => {
    const { item, tables } = build(['P-01', 'P-09'], list('P-01', 'P-01'));
    expect(withFound(item, { ...tables, ...gone })).toEqual(item);
  });

  test('is worked out again with other rows', () => {
    const { item, tables } = build(['P-01', 'P-09'], list('P-01', 'P-01'));
    const next = withFound(item, {
      ...tables,
      second: { columns: ['ID', 'Price'], rows: list('P-01', 'P-09') },
    });
    expect(next).toMatchObject({ rows: '2', noMatch: '0', twice: '0' });
    expect(sheet.status(next)).toBe('Ready');
  });
});

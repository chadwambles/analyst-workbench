import { describe, expect, test } from 'vitest';
import {
  addItem,
  copyItem,
  createItem,
  emptyOf,
  renameItem,
} from '../../lib/sheet/work.js';
import { causesOf } from './causes.js';
import {
  answer,
  counts,
  expected,
  hides,
  nextStep,
  sheet,
  STATUS,
} from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const LOOKUP = '=VLOOKUP(A2,Prices!A2:C90,3,FALSE)';

const errorOf = (parts = {}) => ({
  ...createItem(sheet, 'e1', NOW),
  error: 'na',
  formula: LOOKUP,
  ...parts,
});
const causesFor = ({ program, error, formula, cell }) =>
  causesOf({ program, error, formula, cell });
const idOf = (item, name) => {
  const found = causesFor(item).find((one) => one.name === name);
  expect(found, name).toBeDefined();
  return found.id;
};
// "Not this" for every likely cause.
const allNo = (item) =>
  causesFor(item).reduce((one, { id }) => answer(one, id, 'no', ''), item);
const wordsOf = (item) =>
  counts(item).map(({ count, words }) => `${count} ${words}`);

const SPACE = 'There is a space too many';
const KIND = 'One is a number and the other is text';
const LIST = "The value isn't in the list";

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'errors',
    item: 'error',
    items: 'errors',
    untitled: 'Untitled error',
    ready: 'Solved',
    fields: {
      formula: { limit: 8192 },
      cause: { limit: 300 },
      fix: { limit: 300 },
    },
    tables: { checks: { limit: 20, parts: { note: { limit: 200 } } } },
  });
  expect(Object.keys(sheet.fields).toSorted()).toEqual(
    ['program', 'error', 'cell', 'formula', 'cause', 'fix'].toSorted(),
  );
  expect(Object.keys(sheet.fields.program.choices)).toEqual([
    'excel',
    'sheets',
  ]);
  expect(Object.keys(sheet.fields.error.choices).toSorted()).toEqual(
    [
      'na',
      'ref',
      'value',
      'name',
      'div0',
      'num',
      'null',
      'spill',
      'calc',
      'hashes',
      'circular',
      'text',
      'error',
    ].toSorted(),
  );
  expect(Object.keys(sheet.tables)).toEqual(['checks']);
  const { parts } = sheet.tables.checks;
  expect(Object.keys(parts).toSorted()).toEqual(['cause', 'note', 'result']);
  expect(Object.keys(parts.result.choices).toSorted()).toEqual(['no', 'yes']);
});

test('a new error is for Excel, and nothing is chosen', () => {
  expect(createItem(sheet, 'e1', NOW)).toEqual({
    id: 'e1',
    title: 'Untitled error',
    program: 'excel',
    error: '',
    cell: '',
    formula: '',
    cause: '',
    fix: '',
    checks: [],
    updatedAt: NOW,
  });
});

describe('R2: the title', () => {
  test('AC-2: a new error goes to the top', () => {
    const one = createItem(sheet, 'e1', NOW);
    const two = createItem(sheet, 'e2', NOW);
    const data = addItem(sheet, addItem(sheet, emptyOf(sheet), one), two);
    expect(data.errors.map(({ id }) => id)).toEqual(['e2', 'e1']);
    expect(data.selectedId).toBe('e2');
  });

  test.each([
    ['nothing', '', 'Untitled error'],
    ['only spaces', '   ', 'Untitled error'],
    ['80 characters', 'a'.repeat(80), 'a'.repeat(80)],
    ['81 characters', 'a'.repeat(81), 'a'.repeat(80)],
  ])('AC-5: %s', (_, typed, title) => {
    expect(renameItem(sheet, errorOf(), typed).title).toBe(title);
  });

  test('AC-4: a copy has everything, with new ids', () => {
    const item = allNo(errorOf({ title: 'Price is missing', fix: 'Trimmed' }));
    let nr = 0;
    const copy = copyItem(sheet, item, () => `n${(nr += 1)}`, NOW);
    expect(copy.title).toBe('Copy of Price is missing');
    const plain = ({ checks, ...more }) => ({
      ...more,
      id: '',
      title: '',
      checks: checks.map((row) => ({ ...row, id: '' })),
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

test('R1: there are seven statuses', () => {
  expect(STATUS).toEqual({
    choose: 'Choose the error',
    paste: 'Paste the formula',
    check: 'Check the next cause',
    further: 'Look further',
    cause: 'Write down the cause',
    fix: 'Write down what fixed it',
    ready: 'Solved',
  });
});

// A cause was found, and "The cause" was made empty again.
const foundButEmpty = () => {
  const item = errorOf();
  return { ...answer(item, idOf(item, SPACE), 'yes', ''), cause: '' };
};

describe('AC-24: the status and the callout', () => {
  test.each([
    [
      'no error is chosen',
      () => errorOf({ error: '', formula: '' }),
      'Choose the error',
      'Which error do you see in the cell?',
      'Go to "What you see"',
    ],
    [
      'no error is chosen, with everything else there',
      () => errorOf({ error: '', cause: 'A space', fix: 'TRIM' }),
      'Choose the error',
      'Which error do you see in the cell?',
      'Go to "What you see"',
    ],
    [
      'there is no formula',
      () => errorOf({ formula: '' }),
      'Paste the formula',
      'Paste the formula of that cell. Then the causes fit this formula.',
      'Go to "Formula"',
    ],
    [
      'the formula is only spaces, and the rest is there',
      () => errorOf({ formula: ' \n ', cause: 'A space', fix: 'TRIM' }),
      'Paste the formula',
      'Paste the formula of that cell. Then the causes fit this formula.',
      'Go to "Formula"',
    ],
    [
      'no cause was it',
      () => allNo(errorOf()),
      'Look further',
      'None of these was it. Calculate a part of the formula at a time, from the inside out, and write down what you find.',
      'Go to "The cause"',
    ],
    [
      'no cause was it, and "The cause" is only spaces',
      () => ({ ...allNo(errorOf()), cause: '   ' }),
      'Look further',
      'None of these was it. Calculate a part of the formula at a time, from the inside out, and write down what you find.',
      'Go to "The cause"',
    ],
    [
      'a cause was it, and "The cause" is empty',
      foundButEmpty,
      'Write down the cause',
      'You found it. Write it down in your own words, for the next person.',
      'Go to "The cause"',
    ],
    [
      'a cause was it, and "The cause" is only spaces',
      () => ({ ...foundButEmpty(), cause: '  ' }),
      'Write down the cause',
      'You found it. Write it down in your own words, for the next person.',
      'Go to "The cause"',
    ],
    [
      '"What fixed it" is empty',
      () => errorOf({ cause: 'A space' }),
      'Write down what fixed it',
      'What did you change?',
      'Go to "What fixed it"',
    ],
    [
      '"What fixed it" is only spaces',
      () => errorOf({ cause: 'A space', fix: '  ' }),
      'Write down what fixed it',
      'What did you change?',
      'Go to "What fixed it"',
    ],
  ])('%s', (_, make, status, message, action) => {
    const item = make();
    expect(sheet.status(item)).toBe(status);
    expect(nextStep(item)).toMatchObject({ message, action });
    expect(nextStep(item).goTo).toBeTruthy();
  });

  test.each([
    ['a formula', errorOf()],
    ["a formula that can't be read", errorOf({ formula: '=VLOOKUP(A2,F2' })],
    ['##### without a formula', errorOf({ error: 'hashes', formula: '' })],
    ['"The cause" with only spaces', errorOf({ cause: '  ' })],
    ['"What fixed it" filled in', errorOf({ fix: 'TRIM' })],
  ])('there is a cause to check: %s', (_, item) => {
    expect(sheet.status(item)).toBe('Check the next cause');
    const { message, action, goTo } = nextStep(item);
    expect(message).toMatch(/^Check first: \S/);
    expect(action).toMatch(/^Go to /);
    expect(goTo).toBeTruthy();
  });

  test('all but one is not enough to look further', () => {
    const item = errorOf();
    const [last, ...others] = causesFor(item).toReversed();
    const almost = others.reduce(
      (one, { id }) => answer(one, id, 'no', ''),
      item,
    );
    expect(sheet.status(almost)).toBe('Check the next cause');
    expect(sheet.status(answer(almost, last.id, 'no', ''))).toBe(
      'Look further',
    );
  });

  test('the last one can be it', () => {
    const item = allNo(errorOf());
    const last = causesFor(item).at(-1);
    const found = { ...answer(item, last.id, 'yes', ''), cause: '' };
    expect(sheet.status(found)).toBe('Write down the cause');
  });

  test('##### is solved without a formula', () => {
    const item = errorOf({ error: 'hashes', formula: '', cause: 'Too narrow' });
    expect(sheet.status(item)).toBe('Write down what fixed it');
    expect(sheet.status({ ...item, fix: 'Wider' })).toBe('Solved');
  });
});

describe('AC-25: everything is there', () => {
  test.each([
    ['nothing checked', errorOf({ cause: 'A space', fix: 'TRIM' })],
    [
      'every cause checked',
      { ...allNo(errorOf()), cause: 'A space', fix: 'TRIM' },
    ],
    [
      "a formula that can't be read",
      errorOf({ formula: '=SUM(A1', cause: 'Not closed', fix: 'Closed it' }),
    ],
  ])('with %s', (_, item) => {
    expect(sheet.status(item)).toBe('Solved');
    expect(nextStep(item)).toBeNull();
  });
});

describe('R4: the counts', () => {
  test.each([
    ['no error', errorOf({ error: '', formula: '' }), 0],
    ['no formula', errorOf({ formula: '' }), 0],
    // The seven are written out in causes.test.js.
    ['a VLOOKUP', errorOf(), 7],
    ['##### without a formula', errorOf({ error: 'hashes', formula: '' }), 2],
  ])('%s', (_, item, count) => {
    expect(wordsOf(item)).toEqual([`${count} causes`, '0 checked']);
  });

  test('one is written as "1 cause"', () => {
    // Only "It comes from a cell it uses".
    const item = errorOf({ formula: '=A2+B2' });
    expect(wordsOf(item)).toEqual(['1 cause', '0 checked']);
    expect(wordsOf(allNo(item))).toEqual(['1 cause', '1 checked']);
  });

  test('"Not this" and "This is it" both count, and an answer once', () => {
    const item = errorOf();
    const one = answer(item, idOf(item, SPACE), 'no', '');
    expect(wordsOf(one)).toEqual(['7 causes', '1 checked']);
    const two = answer(one, idOf(item, KIND), 'yes', '');
    expect(wordsOf(two)).toEqual(['7 causes', '2 checked']);
    const again = answer(two, idOf(item, SPACE), 'yes', '');
    expect(wordsOf(again)).toEqual(['7 causes', '2 checked']);
  });
});

describe('R10: an answer', () => {
  test('AC-17: "Not this" is kept, and the callout goes to the next one', () => {
    const item = errorOf();
    const [first] = causesFor(item);
    const next = answer(item, first.id, 'no', 'Ctrl+F finds it');
    expect(next.checks).toEqual([
      {
        id: expect.any(String),
        cause: first.id,
        result: 'no',
        note: 'Ctrl+F finds it',
      },
    ]);
    expect(next.checks[0].id).not.toBe('');
    expect(next.cause).toBe('');
    expect(nextStep(next).message).not.toBe(nextStep(item).message);
    expect(nextStep(next).goTo).not.toEqual(nextStep(item).goTo);
  });

  test('the callout names the first one without an answer', () => {
    const item = errorOf();
    const later = answer(item, idOf(item, SPACE), 'no', '');
    expect(nextStep(later)).toEqual(nextStep(item));
  });

  test('each cause gets its own row, with its own id', () => {
    const { checks } = allNo(errorOf());
    expect(checks).toHaveLength(7);
    expect(new Set(checks.map(({ id }) => id)).size).toBe(7);
    expect(new Set(checks.map(({ cause }) => cause)).size).toBe(7);
  });

  test('another answer takes the place of the first', () => {
    const item = errorOf();
    const id = idOf(item, SPACE);
    const twice = answer(answer(item, id, 'no', 'one'), id, 'yes', 'two');
    expect(twice.checks).toHaveLength(1);
    expect(twice.checks[0]).toMatchObject({
      cause: id,
      result: 'yes',
      note: 'two',
    });
  });

  test('it can be taken away, and the others stay', () => {
    const item = errorOf();
    const one = answer(item, idOf(item, SPACE), 'no', 'LEN is right');
    const two = answer(one, idOf(item, KIND), 'no', '');
    const back = answer(two, idOf(item, KIND), '', '');
    expect(back.checks).toEqual(one.checks);
    expect(wordsOf(back)).toEqual(['7 causes', '1 checked']);
  });

  test.each([
    ['empty', '', SPACE],
    ['only spaces', '   ', SPACE],
    ['filled in', 'My own words', 'My own words'],
  ])('AC-18: "This is it" when "The cause" is %s', (_, cause, words) => {
    const item = errorOf({ cause });
    expect(answer(item, idOf(item, SPACE), 'yes', '').cause).toBe(words);
  });

  test('"Not this" leaves "The cause" as it is', () => {
    const item = errorOf({ cause: 'My own words' });
    expect(answer(item, idOf(item, SPACE), 'no', '').cause).toBe(
      'My own words',
    );
  });

  test('two causes at the same time are possible', () => {
    const item = errorOf();
    const one = answer(item, idOf(item, SPACE), 'yes', '');
    const two = answer(one, idOf(item, KIND), 'yes', '');
    expect(two.checks.map(({ result }) => result)).toEqual(['yes', 'yes']);
    expect(two.cause).toBe(SPACE);
  });

  test('the item that is given stays as it was', () => {
    const item = answer(errorOf(), idOf(errorOf(), LIST), 'no', 'x');
    const before = structuredClone(item);
    answer(item, idOf(item, SPACE), 'yes', '');
    answer(item, idOf(item, LIST), 'yes', 'y');
    answer(item, idOf(item, LIST), '', '');
    expect(item).toEqual(before);
  });

  test('AC-19: every answer is "Not this"', () => {
    expect(sheet.status(allNo(errorOf()))).toBe('Look further');
  });
});

describe('AC-23: another formula or another error', () => {
  const start = errorOf();
  const FIRST = "The value isn't in the first column or row of the range";
  const answered = answer(
    answer(start, idOf(start, SPACE), 'no', 'LEN is right'),
    idOf(start, FIRST),
    'no',
    '',
  );

  test('answers stay with the causes that still apply', () => {
    expect(wordsOf(answered)[1]).toBe('2 checked');
    // XLOOKUP has no first column.
    const other = { ...answered, formula: '=XLOOKUP(B7,F2:F9,G2:G9)' };
    expect(wordsOf(other)[1]).toBe('1 checked');
    expect(idOf(other, SPACE)).toBe(idOf(start, SPACE));
  });

  test("the others are kept, and don't count", () => {
    const other = { ...answered, formula: '=A2+B2' };
    expect(wordsOf(other)).toEqual(['1 cause', '0 checked']);
    expect(sheet.status(other)).toBe('Check the next cause');
    // An answer there leaves them alone.
    const more = allNo(other);
    expect(more.checks).toHaveLength(3);
    expect(wordsOf({ ...more, formula: LOOKUP })[1]).toBe('3 checked');
  });

  test('they are back with the error', () => {
    const other = { ...answered, error: 'circular' };
    expect(wordsOf(other)).toEqual(['2 causes', '0 checked']);
    expect(wordsOf({ ...other, error: 'na' })[1]).toBe('2 checked');
  });
});

describe('R11: an error that is expected', () => {
  const NA =
    "If this error is expected, for example because some products aren't in the price list yet, IFNA can show something else. It hides only #N/A. IFERROR hides every error, also the next one that nobody expects.";

  test('AC-21: #N/A with a cause', () => {
    expect(expected(errorOf({ cause: 'A new product' }))).toBe(NA);
    expect(expected(errorOf({ cause: 'A new product', fix: 'Added' }))).toBe(
      NA,
    );
  });

  test.each([
    [
      '=A2/B2',
      'If an empty cell is normal here, check for it: `=IF(B2=0,"",A2/B2)`.',
    ],
    [
      '=AVERAGE(B2:B9)',
      'If no row is normal here, count first: `=IF(COUNT(B2:B9)=0,"",AVERAGE(B2:B9))`. IFERROR hides every error, also the next one that nobody expects.',
    ],
  ])('#DIV/0! and %s', (formula, words) => {
    const item = errorOf({ error: 'div0', formula, cause: 'Empty' });
    expect(expected(item)).toContain(words);
  });

  test.each([
    ['', 'na', LOOKUP],
    ['   ', 'na', LOOKUP],
    ['', 'div0', '=A2/B2'],
    ['', 'div0', '=AVERAGE(B2:B9)'],
  ])('AC-20: nothing with %j as the cause of %s', (cause, error, formula) => {
    expect(expected(errorOf({ cause, error, formula }))).toBeNull();
  });

  test('AC-20: also not after every "Not this"', () => {
    expect(expected(allNo(errorOf()))).toBeNull();
  });

  test.each([
    ['ref', '=A2+#REF!'],
    ['value', '=A2+B2'],
    ['name', '=MYTAX(A2)'],
    ['num', '=SQRT(A2)'],
    ['null', '=SUM(A1:A9 C1:C9)'],
    ['spill', '=SORT(A2:A9)'],
    ['calc', '=LAMBDA(x,x+1)'],
    ['hashes', '=B2-A2'],
    ['circular', '=SUM(D1:D9)'],
    ['text', '=A2/B2'],
  ])('nothing for %s', (error, formula) => {
    expect(expected(errorOf({ error, formula, cause: 'Found' }))).toBeNull();
  });
});

describe('AC-22: a formula with IFERROR', () => {
  const HIDES =
    'IFERROR in this formula can hide the real error. Take it away while you look.';

  test.each([
    '=IFERROR(VLOOKUP(A2,F2:H9,3,FALSE),0)',
    '=1+iferror(A2/B2,"")',
    '=IFERROR(VLOOKUP(A2,F2:H9,3,FALSE),0',
  ])('%s', (formula) => {
    expect(hides(errorOf({ formula }))).toBe(HIDES);
  });

  test.each([LOOKUP, '=IFNA(VLOOKUP(A2,F2:H9,3,FALSE),0)', '=ISERROR(A2)'])(
    'not for %s',
    (formula) => {
      expect(hides(errorOf({ formula }))).toBeNull();
    },
  );
});

test('AC-20: IFERROR and IFNA are not in the callout', () => {
  let item = errorOf();
  const messages = [];
  for (const { id } of causesFor(item)) {
    messages.push(nextStep(item).message);
    item = answer(item, id, 'no', '');
  }
  messages.push(nextStep(item).message);
  expect(messages).toHaveLength(8);
  expect(new Set(messages).size).toBe(8);
  expect(messages.join('\n')).not.toMatch(/IFERROR|IFNA/i);
});

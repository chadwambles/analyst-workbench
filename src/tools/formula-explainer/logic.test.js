import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { findTraps } from './traps.js';

const NOW = '2027-05-20T09:00:00.000Z';

// A formula that isn't copied, for the tests of this tool.
const formulaOf = (formula, parts = {}) => ({
  ...createItem(sheet, 'f1', NOW),
  copied: 'no',
  ...parts,
  formula,
});

// With a reason for the finding on this place of the list.
const withReason = (item, { id, part }, why = 'Agreed with the team') => ({
  ...item,
  keeps: [
    ...item.keeps,
    { id: `k${item.keeps.length + 1}`, trap: id, part, why },
  ],
});
const keepAll = (item) =>
  findTraps(item.formula, item).reduce((one, found) => withReason(one, found), {
    ...item,
    keeps: [],
  });

const see = (item) => [
  sheet.status(item),
  nextStep(item)?.message,
  nextStep(item)?.action,
];

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'formulas',
    item: 'formula',
    items: 'formulas',
    untitled: 'Untitled formula',
    ready: 'Explained',
    fields: { formula: { limit: 8192 } },
    tables: { keeps: { parts: { why: { limit: 200 } } } },
  });
  const { program, version, copied } = sheet.fields;
  expect(Object.keys(program.choices)).toEqual(['excel', 'sheets']);
  expect(Object.keys(version.choices).toSorted()).toEqual([
    '2016',
    '2019',
    '2021',
    '2024',
    '365',
  ]);
  expect(Object.keys(copied.choices)).toEqual(['no', 'down', 'right', 'both']);
  expect(Object.keys(sheet.tables)).toEqual(['keeps']);
  expect(Object.keys(sheet.tables.keeps.parts).toSorted()).toEqual([
    'part',
    'trap',
    'why',
  ]);
});

test('R7: a new formula is for Microsoft 365, and has no answer about copying', () => {
  expect(createItem(sheet, 'f1', NOW)).toEqual({
    id: 'f1',
    title: 'Untitled formula',
    program: 'excel',
    version: '365',
    copied: '',
    formula: '',
    keeps: [],
    updatedAt: NOW,
  });
});

test('R1: there are six statuses', () => {
  expect(STATUS).toEqual({
    empty: 'Paste a formula',
    open: "Find what isn't closed",
    lookUp: 'Look up a function',
    copy: 'Say if you copy it',
    look: 'Look at what was found',
    ready: 'Explained',
  });
});

describe('AC-30: the status and the callout', () => {
  test.each([
    ['nothing', ''],
    ['only spaces', '   '],
    ['only line breaks', '\n\n'],
  ])('%s asks for a formula', (_, formula) => {
    expect(see(formulaOf(formula))).toEqual([
      'Paste a formula',
      "Paste the formula you want to understand. It's never calculated.",
      'Go to "Formula"',
    ]);
  });

  // The place is counted from 1, as in the text.
  const placeOf = (formula, sign) => formula.lastIndexOf(sign) + 1;

  test.each([
    ['=SUM(A1:A3', '(', 'The parenthesis at character 5'],
    ['=SUM(A1,ABS(A2)', '(', 'The parenthesis at character 5'],
    ['=IF(A1>1,"yes', '"', 'The quote at character 10'],
  ])('something is never closed in %s', (formula, _, start) => {
    expect(see(formulaOf(formula))).toEqual([
      "Find what isn't closed",
      `${start} is never closed, so nothing is explained yet.`,
      'Show it',
    ]);
  });

  test('a quote comes before a parenthesis', () => {
    const formula = '=SUM(A1,"x';
    expect(nextStep(formulaOf(formula)).message).toBe(
      `The quote at character ${placeOf(formula, '"')} is never closed, so nothing is explained yet.`,
    );
  });

  test('a part is missing', () => {
    const formula = '=SUM({1,2,})';
    expect(see(formulaOf(formula))).toEqual([
      "Find what isn't closed",
      `Something is missing after the comma at character ${placeOf(formula, ',')}.`,
      'Show it',
    ]);
    // An empty part of a function is read.
    expect(sheet.status(formulaOf('=ROUND(B2,)'))).toBe('Explained');
  });

  test.each([
    ['too few parts', '=VLOOKUP(A2,F2:H9)', ['VLOOKUP']],
    ['one parenthesis too many', '=SUM(A1:A3))', ['character 12']],
    [
      '8,193 characters',
      `=SUM(${' '.repeat(8193 - 11)}A1:A3)`,
      ['8,192', 'Excel'],
    ],
    [
      '65 functions inside each other',
      `=${'ABS('.repeat(65)}A1${')'.repeat(65)}`,
      ['64', 'Excel'],
    ],
  ])('it can not be read with %s', (_, formula, words) => {
    const item = formulaOf(formula);
    expect(sheet.status(item)).toBe("Find what isn't closed");
    const { message, action } = nextStep(item);
    for (const one of words) expect(message).toContain(one);
    expect(action).toBe('Show it');
  });

  test('AC-11: 8,192 characters are read', () => {
    const formula = `=SUM(${' '.repeat(8192 - 11)}A1:A3)`;
    expect(formula).toHaveLength(8192);
    expect(sheet.status(formulaOf(formula))).toBe('Explained');
  });

  test('AC-18: a function that the tool does not know', () => {
    const item = formulaOf('=MYTAX(A2)');
    expect(see(item)).toEqual([
      'Look up a function',
      "The tool doesn't know MYTAX, so it can't say what that part does. Look it up, then write it under \"Why that's fine\".",
      'Go to MYTAX',
    ]);
    expect(sheet.status(keepAll(item))).toBe('Explained');
  });

  test('a range that moves', () => {
    expect(see(formulaOf('=SUMIF(A2:B50,"x")', { copied: '' }))).toEqual([
      'Say if you copy it',
      'Will you copy this formula to other cells? Then A2:B50 moves along with it.',
      'Go to "Will you copy it"',
    ]);
  });

  test('a near match', () => {
    expect(see(formulaOf('=VLOOKUP(A2,F2:H9,3)'))).toEqual([
      'Look at what was found',
      "VLOOKUP can return a near match. Fix it, or say why it's fine.",
      'Go to VLOOKUP',
    ]);
  });

  test('every callout goes somewhere', () => {
    for (const formula of ['', '=SUM(', '=MYTAX(A2)', '=TODAY()']) {
      expect(nextStep(formulaOf(formula)).goTo).toBeTruthy();
    }
    const asked = formulaOf('=COUNTIF(A2:A9,"x")', { copied: '' });
    expect(nextStep(asked).goTo).toBeTruthy();
  });
});

describe('R1: whether it is copied', () => {
  const LOOKUP = '=XLOOKUP(A2,F2:F9,G2:G9)';

  test.each([
    ['has no answer', LOOKUP, '', 'Say if you copy it'],
    ['is not', LOOKUP, 'no', 'Explained'],
    ['is, and the range moves', LOOKUP, 'down', 'Look at what was found'],
    [
      'is, but not in the direction in which it moves',
      '=XLOOKUP(A2,F$2:F$9,G$2:G$9)',
      'down',
      'Explained',
    ],
    [
      'is not asked with $ everywhere',
      '=XLOOKUP(A2,$F$2:$F$9,$G$2:$G$9)',
      '',
      'Explained',
    ],
    ['is not asked for SUM', '=SUM(B2:B9)', '', 'Explained'],
  ])('%s: %s, %j', (_, formula, copied, status) => {
    expect(sheet.status(formulaOf(formula, { copied }))).toBe(status);
  });
});

describe('AC-31: nothing is left', () => {
  test.each([
    ['no trap', formulaOf('=SUM(B2:B9)')],
    ['a cell', formulaOf('=A1')],
    ['reasons for everything', keepAll(formulaOf('=VLOOKUP(A2,F2:H9,3)'))],
  ])('with %s', (_, item) => {
    expect(sheet.status(item)).toBe('Explained');
    expect(nextStep(item)).toBeNull();
  });
});

describe('the order of R1', () => {
  test('the first that fits wins, and each reason shows the next', () => {
    const start = formulaOf('=MYTAX(VLOOKUP(D2,A2:B50,2))', { copied: '' });
    expect(sheet.status(start)).toBe('Look up a function');
    const unknown = findTraps(start.formula, start).find(
      ({ id }) => id === 'unknown',
    );
    const known = withReason(start, unknown);
    expect(sheet.status(known)).toBe('Say if you copy it');
    const copied = { ...known, copied: 'down' };
    expect(sheet.status(copied)).toBe('Look at what was found');
    expect(sheet.status(keepAll(copied))).toBe('Explained');
    // What can't be read comes before all of them.
    expect(
      sheet.status({ ...start, formula: '=MYTAX(VLOOKUP(D2,A2:B50,2)' }),
    ).toBe("Find what isn't closed");
  });

  test('from the left, and for one part the first of the table', () => {
    let item = formulaOf('=IFERROR(VLOOKUP(A2,$F$2:$H$9,3),0)-TODAY()');
    const findings = findTraps(item.formula, item);
    const actions = [];
    for (const one of findings) {
      actions.push(nextStep(item).action);
      item = withReason(item, one);
    }
    // VLOOKUP has a near match and then a typed column.
    expect(actions).toEqual([
      'Go to IFERROR',
      'Go to VLOOKUP',
      'Go to VLOOKUP',
      'Go to TODAY',
    ]);
    expect(nextStep(item)).toBeNull();
  });

  test('two unknown functions, from the left', () => {
    const item = formulaOf('=MYTAX(A2)+MYFEE(A2)');
    const [first] = findTraps(item.formula, item);
    expect(nextStep(item).action).toBe('Go to MYTAX');
    expect(nextStep(withReason(item, first)).action).toBe('Go to MYFEE');
  });
});

const wordsOf = (item) =>
  counts(item).map(({ count, words }) => `${count} ${words}`);

describe('R4: the counts', () => {
  test.each([
    ['nothing', '', ['0 steps', '0 to look at', '0 kept']],
    ['a cell', '=A1', ['0 steps', '0 to look at', '0 kept']],
    ['one step', '=SUM(B2:B9)', ['1 step', '0 to look at', '0 kept']],
    [
      'two on one function',
      '=IFNA(VLOOKUP(A2,F2:H9,3),0)',
      ['2 steps', '2 to look at', '0 kept'],
    ],
    ['an unknown one', '=MYTAX(A2)', ['1 step', '1 to look at', '0 kept']],
    ['it is open', '=TODAY(', ['0 steps', '0 to look at', '0 kept']],
  ])('%s: %s', (_, formula, words) => {
    expect(wordsOf(formulaOf(formula))).toEqual(words);
  });

  test('AC-20: all 74 steps count', () => {
    // 73 times ABS and the SUM around them.
    const parts = Array.from(
      { length: 73 },
      (_, index) => `ABS(A${index + 1})`,
    );
    expect(wordsOf(formulaOf(`=SUM(${parts.join(',')})`))[0]).toBe('74 steps');
  });

  test('a reason moves one from "to look at" to "kept"', () => {
    const item = formulaOf('=IFNA(VLOOKUP(A2,F2:H9,3),0)');
    const [near] = findTraps(item.formula, item);
    expect(wordsOf(withReason(item, near))).toEqual([
      '2 steps',
      '1 to look at',
      '1 kept',
    ]);
    // Spaces are no reason.
    expect(wordsOf(withReason(item, near, '   '))).toEqual([
      '2 steps',
      '2 to look at',
      '0 kept',
    ]);
  });
});

describe('AC-26: a reason', () => {
  const item = keepAll(formulaOf('=TODAY()-A1'));

  test('stays when another part of the formula changes', () => {
    const changed = { ...item, formula: '=TODAY()-B1' };
    expect(sheet.status(changed)).toBe('Explained');
    expect(wordsOf(changed)).toEqual(['2 steps', '0 to look at', '1 kept']);
  });

  test('is only for its own part and its own trap', () => {
    expect(wordsOf({ ...item, formula: '=NOW()-A1' })).toEqual([
      '2 steps',
      '1 to look at',
      '0 kept',
    ]);
    const lookup = formulaOf('=IFNA(VLOOKUP(A2,F2:H9,3),0)');
    const [near] = findTraps(lookup.formula, lookup);
    expect(nextStep(withReason(lookup, near)).action).toBe('Go to VLOOKUP');
  });
});

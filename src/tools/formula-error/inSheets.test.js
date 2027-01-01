// What Google Sheets really gives for the open points of docs/check-in-google-sheets.csv,
// tried on 31 December 2026, and the gaps that were known after milestone 78. The
// numbers are those of the rows in that file.
import { describe, expect, test } from 'vitest';
import { fromText } from '../../lib/sheet/in.js';
import { toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { CAUSES, causesOf } from './causes.js';
import { answer, sheet } from './logic.js';

const idsOf = (program, error, formula) =>
  causesOf({ program, error, formula }).map(({ id }) => id);
const find = (id, program, error, formula) =>
  causesOf({ program, error, formula }).find((one) => one.id === id);

describe('AC-58: ranges of other sizes, rows 8 to 13', () => {
  const XLOOKUP = '=XLOOKUP("x",A2:A9,B2:B8)';
  const FILTER = '=FILTER(A2:A9,B2:B8>0)';
  test('XLOOKUP and FILTER give #N/A in Google Sheets', () => {
    for (const formula of [XLOOKUP, FILTER]) {
      expect(find('sizes', 'sheets', 'na', formula).check).toContain(
        'A2:A9 has 8 rows and B2:B8 has 7 rows.',
      );
      expect(idsOf('sheets', 'value', formula)).not.toContain('sizes');
    }
    expect(idsOf('sheets', 'na', '=XLOOKUP("x",A2:A9,B2:B9)')).not.toContain(
      'sizes',
    );
  });
  test('and #VALUE! in Excel', () => {
    for (const formula of [XLOOKUP, FILTER]) {
      expect(idsOf('excel', 'value', formula)).toContain('sizes');
      expect(idsOf('excel', 'na', formula)).not.toContain('sizes');
    }
  });
  test.each([
    '=SUMIFS(C2:C9,A2:A8,"x")',
    '=COUNTIFS(A2:A9,"x",B2:B8,1)',
    '=AVERAGEIFS(C2:C9,A2:A8,"x")',
    '=SUMPRODUCT(A2:A9,B2:B8)',
  ])('%s gives #VALUE! in both, without a doubt', (formula) => {
    for (const program of ['excel', 'sheets'])
      expect(find('sizes', program, 'value', formula).check).not.toContain(
        'another one',
      );
  });
});

describe('a row that is not there, row 4', () => {
  const FORMULA = '=HLOOKUP("x",A1:B2,5,FALSE)';
  test('is #REF! in both programs', () => {
    for (const program of ['excel', 'sheets'])
      expect(find('too-large', program, 'ref', FORMULA).check).toBe(
        'The range has 2 rows, and the formula asks for row 5.',
      );
  });
  test('and the cause of #VALUE! asks for a number below 1 again', () => {
    expect(find('below-one', 'sheets', 'value', FORMULA).check).toContain(
      'Is the row number 0 or negative?',
    );
  });
});

describe('the power 1/3, row 19', () => {
  test('is possible in both, and every other odd root in Excel', () => {
    for (const formula of ['=POWER(A1,1/3)', '=A1^(1/3)'])
      for (const program of ['excel', 'sheets'])
        expect(idsOf(program, 'num', formula)).not.toContain('root');
    for (const formula of ['=POWER(A1,1/5)', '=A1^(1/101)'])
      expect(idsOf('excel', 'num', formula)).not.toContain('root');
  });
  test('and other parts are not', () => {
    for (const formula of ['=POWER(A1,1/2)', '=A1^0.5', '=A1^(2/3)', '=A1^B1'])
      for (const program of ['excel', 'sheets'])
        expect(idsOf(program, 'num', formula)).toContain('root');
  });
});

test('a QUERY that finds nothing gives #N/A, row 66', () => {
  const formula = '=QUERY(A1:B9,"select A where B > 9")';
  const cause = find('query-empty', 'sheets', 'na', formula);
  expect(cause.name).toBe('QUERY found nothing');
  expect(cause.check).toContain(
    'Is there a row that fits the "where" of the question?',
  );
  expect(idsOf('sheets', 'na', '=SUM(A1:A9)')).not.toContain('query-empty');
});

test('DATEVALUE takes a real date in Google Sheets, row 67', () => {
  expect(idsOf('excel', 'value', '=DATEVALUE(A2)')).toContain('real-date');
  expect(idsOf('sheets', 'value', '=DATEVALUE(A2)')).not.toContain('real-date');
  expect(
    find('date-text', 'sheets', 'value', '=DATEVALUE(A2)').fix,
  ).not.toContain('leave DATEVALUE out');
});

describe('AC-59: too few numbers for PERCENTILE.EXC', () => {
  const first = (formula, program = 'excel') =>
    causesOf({ program, error: 'num', formula })[0];
  test.each([
    ['0.05', 19],
    ['0.95', 19],
    ['5%', 19],
    ['0.9', 9],
    ['0.5', 1],
    ['0.01', 99],
    ['0.3', 3],
  ])('a part of %s needs %i', (share, least) => {
    const cause = first(`=PERCENTILE.EXC(A2:A9,${share})`);
    expect(cause.id).toBe('too-few');
    expect(cause.check).toContain(
      `How many numbers are in A2:A9? For ${share} it needs at least ${least}.`,
    );
  });
  test('without a typed part it says what to count', () => {
    const cause = find('too-few', 'excel', 'num', '=PERCENTILE.EXC(A2:A9,D1)');
    expect(cause.check).toContain('How many numbers are in A2:A9?');
    expect(cause.check).not.toMatch(/at least/);
  });
  test('not for a part outside 0 and 1, or for the other percentiles', () => {
    expect(idsOf('excel', 'num', '=PERCENTILE.EXC(A2:A9,0)')).not.toContain(
      'too-few',
    );
    expect(idsOf('excel', 'num', '=PERCENTILE.INC(A2:A9,0.05)')).not.toContain(
      'too-few',
    );
  });
});

test('MODE.MULT: numbers that are text, and more cells than answers', () => {
  const says = (program, name) =>
    find('no-repeat', program, 'na', `=${name}(A2:A9)`);
  expect(says('excel', 'MODE').check).toContain(
    "Numbers that are text don't count.",
  );
  expect(says('excel', 'MODE').check).not.toContain('over several cells');
  const many = says('excel', 'MODE.MULT');
  expect(many.check).toContain("Numbers that are text don't count.");
  expect(many.check).toContain(
    'Was it entered over several cells with Ctrl+Shift+Enter, and do only some of them show it? Then there are more cells than answers.',
  );
  expect(many.fix).toContain('empty the cells that are too many');
  expect(says('sheets', 'MODE.MULT').check).not.toContain('over several cells');
});

test('the title fits HLOOKUP too', () => {
  expect(CAUSES['first-column']).toBe(
    "The value isn't in the first column or row of the range",
  );
});

describe('the name it had before', () => {
  const OLD = "The value isn't in the first column of the range";
  const item = answer(
    {
      ...createItem(sheet, 'e1', '2027-05-20T09:00:00.000Z'),
      title: 'Price',
      error: 'na',
      formula: '=VLOOKUP(A2,F2:H9,3,FALSE)',
    },
    'first-column',
    'yes',
    'It was in F',
  );
  test('still comes in from a file', () => {
    const text = toMarkdown(sheet, item).replaceAll(
      CAUSES['first-column'],
      OLD,
    );
    expect(text).toContain(OLD);
    const [{ value, notes = [] }] = fromText(sheet, text).found;
    expect(notes).toEqual([]);
    expect(value.checks).toMatchObject([
      { cause: 'first-column', result: 'yes', note: 'It was in F' },
    ]);
  });
  test('leaves "The cause" with the answer that put it there', () => {
    const old = { ...item, cause: OLD };
    expect(answer(old, 'first-column', '', '').cause).toBe('');
    expect(
      answer({ ...old, cause: 'Mine' }, 'first-column', '', '').cause,
    ).toBe('Mine');
  });
});

// What the breaker found, each proven on the page before it was repaired.
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { CAUSES, causesOf } from './causes.js';
import {
  answer,
  answerTo,
  expected,
  sheet,
  spareFor,
  whichProgram,
} from './logic.js';

const itemOf = (error, formula, parts = {}) => ({
  ...createItem(sheet, 'e1', '2027-05-20T09:00:00.000Z'),
  error,
  formula,
  ...parts,
});
const find = (id, error, formula, parts) =>
  causesOf(itemOf(error, formula, parts)).find((one) => one.id === id);

describe('a new answer when there are 20', () => {
  const now = new Set(
    causesOf(itemOf('na', '=VLOOKUP(A2,B2:C9,2,0)')).map(({ id }) => id),
  );
  const others = Object.keys(CAUSES).filter((id) => !now.has(id));
  const checks = others.slice(0, 20).map((cause, index) => ({
    id: `c${index}`,
    cause,
    result: 'no',
    note: index === 3 ? '' : `Note ${index}`,
  }));
  const full = itemOf('na', '=VLOOKUP(A2,B2:C9,2,0)', { checks });

  test('one without a note makes room first', () => {
    expect(spareFor(full, 'not-in-list').id).toBe('c3');
    const after = answer(full, 'not-in-list', 'no', '');
    expect(after.checks).toHaveLength(20);
    expect(after.checks.some(({ id }) => id === 'c3')).toBe(false);
  });
  test('nothing makes room for an answer that is there, or with 19', () => {
    expect(spareFor(full, others[0])).toBe(null);
    const less = { ...full, checks: checks.slice(1) };
    expect(spareFor(less, 'not-in-list')).toBe(null);
  });
});

test('a cause that is there twice is refused, with its name', () => {
  const twice = itemOf('na', '=VLOOKUP(A2,B2:C9,2,0)', {
    checks: ['first look', 'second look'].map((note, index) => ({
      id: `c${index}`,
      cause: 'not-in-list',
      result: 'no',
      note,
    })),
  });
  expect(sheet.refuse(twice)).toBe(
    '"The value isn\'t in the list" is there twice. Keep one of them.',
  );
  expect(sheet.refuse({ ...twice, checks: twice.checks.slice(1) })).toBe(null);
  const file = toCsv(
    csvColumns(sheet),
    csvRows(sheet, { errors: [twice], selectedId: null }),
  );
  for (const { found } of [
    fromCsv(sheet, file),
    fromText(sheet, toMarkdown(sheet, twice)),
  ])
    expect(found[0].problem).toContain('is there twice');
  expect(answerTo(twice, 'not-in-list').note).toBe('first look');
});

describe('a circular reference through a name, a table or INDIRECT', () => {
  test.each([
    ['=SUM(Sales)', "can't see which cells Sales stands for. Is D10"],
    ['=SUM(Table1[Total])', "can't see which cells Table1[Total] stands"],
    ['=SUM(Sheet2!Sales)', 'cells Sheet2!Sales stands for'],
    ['=SUM(D2#)', 'cells D2# stands for'],
    ['=SUM(Sales)/COUNT(Sales)', 'cells Sales stands for'],
    ['=SUM(INDIRECT("D1:D20"))', "can't see which cells INDIRECT("],
  ])('%s', (formula, words) => {
    const { check, fix } = find('own-cell', 'circular', formula, {
      cell: 'D10',
    });
    expect(check).toContain(words);
    expect(fix).not.toBe('');
  });
  test('a formula with only ranges still says it is not there', () => {
    expect(
      find('own-cell', 'circular', '=SUM(D2:D9)', { cell: 'D10' }).check,
    ).toBe("D10 isn't in a range of this formula. Look at the next cause.");
  });
});

describe('MATCH with several conditions', () => {
  const formula = '=INDEX(C2:C9,MATCH(1,(A2=B2:B9)*(D2=E2:E9),0))';
  test('asks about a row, not about the value of 1', () => {
    const [first, ...rest] = causesOf(itemOf('na', formula));
    expect(first.check).toBe(
      'Find the row that you expect. Is every condition in (A2=B2:B9)*(D2=E2:E9) true in that row? If not, this is it.',
    );
    for (const { check } of [first, ...rest])
      expect(check).not.toMatch(/\(1\)|value of 1/);
  });
  test.each([
    '=MATCH(1,INDEX((A2=B2:B9)*(D2=E2:E9),0),0)',
    '=MATCH(1,--(B2:B9>5),0)',
    '=MATCH(TRUE,ISBLANK(B2:B9),0)',
    '=XLOOKUP(1,(A2=B2:B9)*(D2=E2:E9),C2:C9)',
  ])('%s has conditions too', (one) => {
    expect(find('not-in-list', 'na', one).check).toContain(
      'Is every condition',
    );
    expect(find('number-or-text', 'na', one)).toBe(undefined);
  });
  test.each([
    '=MATCH(1,B2:B9,0)',
    '=MATCH(1,B2:INDEX(B:B,9),0)',
    '=MATCH(1,B2:B9&"",0)',
    '=MATCH(1,FILTER(B2:B9,C2:C9=2),0)',
    '=MATCH(A2,--(B2:B9>5),0)',
  ])('%s has an ordinary list', (one) => {
    expect(find('not-in-list', 'na', one).check).toContain('the value of');
    expect(find('number-or-text', 'na', one)).not.toBe(undefined);
  });
  test('the other lookup of the formula keeps its checks', () => {
    const both = '=MATCH(1,(A2=B2:B9)*(D2=E2:E9),0)+VLOOKUP(A3,F2:H9,2,0)';
    expect(find('space', 'na', both).check).toContain('=LEN(A3)');
  });
});

describe('dividing', () => {
  test.each([
    '=IF(B2=0,"",A2/B2)',
    '=IF(0=$B$2,"",A2/$B$2)',
    '=IF(B2<>0,A2/B2,"")',
    '=IF(B2,A2/B2,0)',
    '=IF((B2 > 0),ROUND(A2/B2,2),0)',
  ])('%s already asks for 0', (formula) => {
    expect(find('divide', 'div0', formula)).toBe(undefined);
    const item = itemOf('div0', formula, { cause: 'x' });
    expect(expected(item)).toBe(null);
  });
  test.each([
    ['=IF(B2=0,A2/B2,"")', 'B2'],
    ['=IF(B2=0,"",A2/C2)', 'C2'],
    ['=IF(B2="","",A2/B2)', 'B2'],
    ['=IF(B2=0,"",A2/B2)+A3/B3', 'B3'],
  ])('%s does not, for %s', (formula, cell) => {
    expect(find('divide', 'div0', formula).ask).toBe(`Is ${cell} 0 or empty?`);
  });
  test('by a typed 0', () => {
    const { check, fix } = find('divide', 'div0', '=A2/0');
    expect(check).toContain('divides by a typed 0, in A2/0');
    expect(fix).toBe('Put the right number or cell there.');
    expect(expected(itemOf('div0', '=A2/0', { cause: 'x' }))).toBe(null);
    // Beside another one, the 0 is sure to be it.
    const both = '=A2/0+B2/C2';
    expect(find('divide', 'div0', both).check).toContain('a typed 0, in A2/0');
    expect(expected(itemOf('div0', both, { cause: 'x' }))).toContain('C2=0');
  });
});

test('it says for which program the causes are, when the chosen one is another', () => {
  const formula = '=FILTER(A2:A9,B2:B9=1)';
  expect(whichProgram(itemOf('calc', formula, { program: 'sheets' }))).toBe(
    'So these are for Excel.',
  );
  expect(whichProgram(itemOf('error', '=1', { program: 'excel' }))).toBe(
    'So these are for Google Sheets.',
  );
  expect(whichProgram(itemOf('calc', formula))).toBe(null);
  expect(whichProgram(itemOf('na', formula, { program: 'sheets' }))).toBe(null);
});

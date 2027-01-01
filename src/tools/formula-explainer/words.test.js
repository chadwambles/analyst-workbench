// What a step says when a part is empty, is 1 for TRUE, or is in a cell. Found in
// reviews, after explain.test.js was written.
import process from 'node:process';
import { describe, expect, test } from 'vitest';
import { explain } from './explain.js';

// The mutation tests run the code in a slower copy.
const SLOWER = process.env.TOOL ? 10 : 1;

const says = (formula, program = 'excel') =>
  explain(formula, { program }).steps.at(-1).says;

describe('a part that is empty', () => {
  test('TEXTBEFORE takes the first, and 1 lets the end count', () => {
    const words = says('=TEXTBEFORE(A1," ",,,1)');
    expect(words).toContain('before the first " "');
    expect(words).toContain('the whole text');
    expect(words).not.toContain('#N/A');
    expect(says('=TEXTAFTER(A1," ",,,1)')).toContain('an empty text');
  });

  test.each([
    ['=IF(A1>1,"x",)', 'Otherwise it gives 0', 'Otherwise it gives nothing'],
    ['=IF(A1>1,,"x")', 'gives 0.', 'gives nothing.'],
    ['=IFERROR(A1/B1,)', 'gives 0 when', 'gives nothing when'],
  ])('%s differs in the two programs', (formula, excel, sheets) => {
    expect(says(formula)).toContain(excel);
    expect(says(formula, 'sheets')).toContain(sheets);
  });
});

test('a near match says nothing about the first row', () => {
  expect(says('=VLOOKUP(A2,B:C,2)')).not.toContain('first row');
  expect(says('=VLOOKUP(A2,B:C,2,0)')).toContain('first row');
});

describe('1 is TRUE, and a cell decides for itself', () => {
  test.each([
    ['=UNIQUE(A2:A9,,1)', 'only the rows of A2:A9 that are there once'],
    ['=UNIQUE(A2:A9,,B1)', 'as B1 says'],
    ['=SORT(A1:C3,1,1,1)', 'row 1'],
    ['=INDIRECT(A1,B1)', 'B1 says whether the address'],
    ['=INDIRECT(A1,FALSE)', 'R1C1'],
    ['=SPLIT(A1,", ",B1)', 'as B1 says'],
    ['=SPLIT(A1,", ",FALSE)', 'the whole text ", "'],
    ['=TEXTSPLIT(A1,",",,B1)', 'B1 says whether empty parts'],
    ['=TEXTSPLIT(A1,",",,1)', 'Empty parts are left out'],
  ])('%s', (formula, words) => {
    expect(says(formula)).toContain(words);
  });
});

test.each([
  ['=SUBTOTAL(12,A1:A9)', '#VALUE!'],
  ['=SUBTOTAL(209,A1:A9)', '#VALUE!'],
  ['=AGGREGATE(14,6,A1:A9,2)', 'of A1:A9, and 2 says which'],
  ['=INDEX(A1:C9,3)', '#REF!'],
  ['=INDEX((A1:A5,C1:C5),2,1,2)', '2 says which'],
  ['=CEILING(-2.5,-2)', 'away from zero'],
  ['=FLOOR(-2.5,-2)', 'toward zero'],
  ['=TRUNC(A1,-2)', 'a multiple of 100'],
  ['=FILTER(A1:F9,A1:F1>5)', 'the columns of A1:F9'],
  ['=XLOOKUP("A*",B:B,C:C)', 'stand for themselves'],
  ['=VLOOKUP("A?",B:C,2,0)', 'The ? in it stands for any one sign.'],
  ['=A1="12"', 'never the same as the number 12 in A1'],
  ['=--A1', 'makes a number of A1'],
])('%s says %j', (formula, words) => {
  expect(says(formula)).toContain(words);
});

test('INDEX with one number in Google Sheets gives the row', () => {
  expect(says('=INDEX(A1:C9,3)', 'sheets')).toBe('gives row 3 of A1:C9.');
});

test('an answer that never shows is not explained as if it did', () => {
  const { sentence, steps } = explain('=IFS(A1>5,"a",A1>9,"b",TRUE,"c")');
  for (const words of [sentence, steps.at(-1).says]) {
    expect(words).toContain('A1 is more than 9 (step 2, which never happens');
  }
});

test('many steps in a row are written short', () => {
  expect(says('=SUM(ABS(A1),ABS(A2),ABS(A3))')).toContain(
    'adds up the answers of steps 1 to 3.',
  );
});

test('a sum of thousands of parts is explained', () => {
  const formula = `=${'1+'.repeat(4000)}1`;
  const start = performance.now();
  expect(explain(formula).steps).toHaveLength(4000);
  expect(performance.now() - start).toBeLessThan(2000 * SLOWER);
});

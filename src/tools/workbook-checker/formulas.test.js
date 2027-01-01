import { describe, expect, test } from 'vitest';
import { keyOf, moved } from './formulas.js';

describe('moved: a formula that is copied', () => {
  test.each([
    ['=B2*C2', 1, 0, '=B3*C3'],
    ['=B2*C2', 0, 1, '=C2*D2'],
    ['=B2*C2', 3, 2, '=D5*E5'],
    ['=B2*C2', -1, -1, '=A1*B1'],
    ['=B2*C2', 0, 0, '=B2*C2'],
    ['=Z1', 0, 1, '=AA1'],
    ['=AZ9', 0, 1, '=BA9'],
    ['=ZZ9', 0, 1, '=AAA9'],
    ['=AA1', 0, -1, '=Z1'],
    ['=SUM(A1:B2)', 1, 1, '=SUM(B2:C3)'],
    ['=A1048575', 1, 0, '=A1048576'],
    ['=XFC1', 0, 1, '=XFD1'],
    ['=A1 + B1', 1, 0, '=A2 + B2'],
  ])('%s, %d down and %d to the right', (formula, rows, columns, expected) =>
    expect(moved(formula, rows, columns)).toBe(expected),
  );

  test.each([
    ['=$B$2', '=$B$2'],
    ['=$B2', '=$B3'],
    ['=B$2', '=C$2'],
    ['=B2', '=C3'],
    ['=SUM($B$2:B2)', '=SUM($B$2:C3)'],
    ['=SUM(B$2:$C2)', '=SUM(C$2:$C3)'],
  ])('what has a $ stays: %s', (formula, expected) =>
    expect(moved(formula, 1, 1)).toBe(expected),
  );

  test.each([
    ['=SUM(A:A)', '=SUM(B:B)'],
    ['=SUM($A:A)', '=SUM($A:B)'],
    ['=SUM($A:$C)', '=SUM($A:$C)'],
    ['=SUM(1:1)', '=SUM(2:2)'],
    ['=SUM($1:1)', '=SUM($1:2)'],
    ['=SUM($1:$3)', '=SUM($1:$3)'],
    ['=SUM(Prices!A:B)', '=SUM(Prices!B:C)'],
  ])('whole columns and rows: %s', (formula, expected) =>
    expect(moved(formula, 1, 1)).toBe(expected),
  );

  test('a whole column stays when it only goes down, and a whole row to the side', () => {
    expect(moved('=SUM(A:A)', 5, 0)).toBe('=SUM(A:A)');
    expect(moved('=SUM(1:1)', 0, 5)).toBe('=SUM(1:1)');
  });

  test.each([
    ['a text', '="A1"&A1', '="A1"&B2'],
    ['a text with quotes in it', '="say ""A1"""&A1', '="say ""A1"""&B2'],
    ['a sheet', '=Q1!A1', '=Q1!B2'],
    ['a sheet in quotes', "='A1 B2'!A1", "='A1 B2'!B2"],
    ['a sheet with an apostrophe', "='Dana''s A1'!A1", "='Dana''s A1'!B2"],
    [
      'two sheets that look like columns',
      '=SUM(Jan:Mar!A1)',
      '=SUM(Jan:Mar!B2)',
    ],
    ['LOG10', '=LOG10(A1)', '=LOG10(B2)'],
    ['ATAN2', '=ATAN2(A1,B1)', '=ATAN2(B2,C2)'],
    ['a number with an E in it', '=A1*1E5', '=B2*1E5'],
    ['a name', '=Rate*A1', '=Rate*B2'],
    ['a name with a year', '=Rate2027*A1', '=Rate2027*B2'],
    ['a name that starts like a cell', '=A1_rate*A1', '=A1_rate*B2'],
    ['a name that ends like a cell', '=Rate.A1*A1', '=Rate.A1*B2'],
    ['a name just past the last column', '=XFE1*A1', '=XFE1*B2'],
    ['a table', '=SUM(Sales[Q1])*A1', '=SUM(Sales[Q1])*B2'],
    [
      'this row of a table',
      '=Sales[[#This Row],[Q1]]*A1',
      '=Sales[[#This Row],[Q1]]*B2',
    ],
    ['a link to a file', "='[A1 B2.xlsx]Q1'!A1", "='[A1 B2.xlsx]Q1'!B2"],
    ['a link by its number', '=[1]Sheet1!A1', '=[1]Sheet1!B2'],
    ['an error', '=#REF!+A1', '=#REF!+B2'],
    ['yes or no', '=IF(A1,TRUE,FALSE)', '=IF(B2,TRUE,FALSE)'],
    ['a list of numbers', '=SUM({1,2;3,4})*A1', '=SUM({1,2;3,4})*B2'],
  ])('%s stays, and the cell next to it moves', (_, formula, expected) =>
    expect(moved(formula, 1, 1)).toBe(expected),
  );

  test.each([
    ['above the first row', '=A1', -1, 0],
    ['before the first column', '=A1', 0, -1],
    ['under the last row', '=A1048576', 1, 0],
    ['after the last column', '=XFD1', 0, 1],
  ])('a cell %s is #REF!, as in Excel', (_, formula, rows, columns) =>
    expect(moved(formula, rows, columns)).toBe('=#REF!'),
  );

  test('a cell with a $ never goes over the edge', () => {
    expect(moved('=$A$1', -5, -5)).toBe('=$A$1');
  });
});

describe('keyOf: the formula as seen from its own cell', () => {
  test.each([
    ['one that moved a row (R12)', ['=A14*1.07', 'B14'], ['=A15*1.07', 'B15']],
    ['one that moved a column', ['=A14*1.07', 'B14'], ['=B14*1.07', 'C14']],
    ['a cell with $', ['=$G$1*2', 'B14'], ['=$G$1*2', 'C20']],
    ['a column with $', ['=$A14', 'C14'], ['=$A15', 'D15']],
    ['a row with $', ['=A$1', 'A14'], ['=B$1', 'B20']],
    ['a range', ['=SUM(D2:D29)', 'D31'], ['=SUM(D3:D30)', 'D32']],
    ['a whole column', ['=SUM(A:A)', 'B1'], ['=SUM(A:A)', 'B9']],
    ['a text', ['="A14"', 'B14'], ['="A14"', 'B15']],
    ['a sheet', ["='Q1 A1'!A14", 'B14'], ["='Q1 A1'!A15", 'B15']],
    ['a function', ['=LOG10(A14)', 'B14'], ['=LOG10(A15)', 'B15']],
    ['past column Z', ['=Z1', 'AA1'], ['=AA1', 'AB1']],
  ])('is the same for %s', (_, one, other) =>
    expect(keyOf(...one)).toBe(keyOf(...other)),
  );

  test.each([
    ['one that stayed behind', ['=A14*1.07', 'B14'], ['=A14*1.07', 'B15']],
    ['another number', ['=A14*1.07', 'B14'], ['=A15*1.08', 'B15']],
    ['another function', ['=MIN(A14)', 'B14'], ['=MAX(A15)', 'B15']],
    ['a $ that is missing', ['=$A$14', 'B14'], ['=A14', 'B14']],
    ['another sheet', ['=Prices!A14', 'B14'], ['=Costs!A14', 'B14']],
    ['another text', ['="A14"', 'B14'], ['="A15"', 'B15']],
    ['a range that is longer', ['=SUM(D2:D9)', 'D10'], ['=SUM(D2:D10)', 'D11']],
    ['the column in place of the row', ['=A2', 'B2'], ['=B1', 'B2']],
  ])('is another for %s', (_, one, other) =>
    expect(keyOf(...one)).not.toBe(keyOf(...other)),
  );

  test.each([
    '=B14*$G$1+Rate',
    '=SUM($D$2:D14)',
    "=VLOOKUP($A14,'Price list'!$A:$C,3,0)",
    '=Sales[[#This Row],[Q1]]*C14',
    '="D14"&LOG10(C14)',
  ])('stays the same when %s is copied from D14 to F20', (formula) =>
    expect(keyOf(moved(formula, 6, 2), 'F20')).toBe(keyOf(formula, 'D14')),
  );
});

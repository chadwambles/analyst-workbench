// What Google Sheets really gave on 31 December 2026, for docs/check-in-google-sheets.csv.
import { expect, test } from 'vitest';
import { convert } from './convert.js';

const COLUMNS = ['A1', 'B1', 'C1'].map((ref) => ({
  ref,
  table: '',
  column: ref.toLowerCase(),
  kind: 'number',
  value: '',
  empties: 'no',
}));
const textOf = (from, to, formula) =>
  convert({ from, to, formula, table: 't', refs: COLUMNS }).text;

test.each([
  // 2^3^2 is 64 in Excel and 512 in Google Sheets.
  ['excel', 'sheets', '=2^3^2', '=(2^3)^2'],
  ['sheets', 'excel', '=2^3^2', '=2^(3^2)'],
  ['excel', 'sheets', '=A1^B1^C1^2', '=((A1^B1)^C1)^2'],
  ['sheets', 'excel', '=A1^B1^C1^2', '=A1^(B1^(C1^2))'],
  ['excel', 'sheets', '=-2^3^2', '=(-2^3)^2'],
  ['excel', 'sheets', '=(2^3)^2', '=(2^3)^2'],
  ['sheets', 'excel', '=(2^3)^2', '=(2^3)^2'],
  ['excel', 'sheets', '=2^(3^2)', '=2^(3^2)'],
  ['excel', 'sheets', '=A1^2*B1^2', '=A1^2*B1^2'],
  ['sheets', 'postgresql', '=2^3^2', 'POWER(2::numeric, POWER(3::numeric, 2))'],
])('two powers in a row, from %s to %s: %s', (from, to, formula, text) => {
  expect(textOf(from, to, formula)).toBe(text);
});

test.each([
  // -1 goes up in Google Sheets, and down in Excel.
  ['sheets', 'excel', '=SORT(A2:A9,1,-1)', '=SORT(A2:A9,1,1)'],
  ['sheets', 'excel', '=SORT(A2:A9,1,FALSE)', '=SORT(A2:A9,1,-1)'],
  ['sheets', 'excel', '=SORT(A2:A9,1,TRUE)', '=SORT(A2:A9,1,1)'],
  ['excel', 'sheets', '=SORT(A2:A9,1,-1)', '=SORT(A2:A9,1,FALSE)'],
])('SORT, from %s to %s: %s', (from, to, formula, text) => {
  expect(textOf(from, to, formula)).toBe(text);
});

// What breaking the tool in milestone 79 showed: a range without a last row.
import { describe, expect, test } from 'vitest';
import { causesOf } from './causes.js';

const find = (id, error, formula, cell = '', program = 'sheets') =>
  causesOf({ program, error, formula, cell }).find((one) => one.id === id);
const CIRCLE = causesOf({
  program: 'sheets',
  error: 'circular',
  formula: '=SUM(D2:D9)',
  cell: 'D5',
}).find(({ check }) => check.includes('its own answer')).id;

describe('AC-11, AC-14: A2:A goes on to the end of the sheet', () => {
  test.each([
    ['=SUM(D2:D)', 'D500'],
    ['=SUM(A2:E)', 'D500'],
    ['=SUM(B2:2)', 'D2'],
    ['=SUMIF(A2:A,1,D2:D)', 'D9'],
  ])('%s holds %s', (formula, cell) => {
    expect(find(CIRCLE, 'circular', formula, cell).check).toContain(
      `${cell} is in `,
    );
  });
  test.each([
    ['=SUM(D2:D)', 'D1'],
    ['=SUM(D2:D)', 'E5'],
    ['=SUM(A2:E)', 'F9'],
    ['=SUM(B2:2)', 'A2'],
    ['=SUM(B2:2)', 'C3'],
  ])('%s does not hold %s', (formula, cell) => {
    expect(find(CIRCLE, 'circular', formula, cell).check).toContain(
      `${cell} isn't in a range of this formula.`,
    );
  });
  test('row 20 of A2:A is there', () => {
    expect(find('too-large', 'ref', '=INDEX(A2:A,20)')).toBeUndefined();
    expect(find('too-large', 'ref', '=INDEX(A2:A9,20)')).toBeDefined();
    expect(find('too-large', 'ref', '=INDEX(B2:2,20)')).toBeUndefined();
  });
  test('no number of rows is made up', () => {
    const words = (formula) => find('sizes', 'na', formula)?.check;
    expect(words('=FILTER(A2:A,B2:B500>1)')).toContain(
      'A2:A goes on to the last row of the sheet and B2:B500 has 499 rows.',
    );
    expect(words('=FILTER(A2:A,B3:B>1)')).toContain(
      'A2:A goes on to the last row of the sheet and B3:B goes on to the last row of the sheet.',
    );
    expect(words('=FILTER(A:A,B2:B>1)')).toContain(
      'A:A goes on to the last row of the sheet and B2:B goes on',
    );
    expect(words('=FILTER(A2:A,B2:B>1)')).toBeUndefined();
  });
});

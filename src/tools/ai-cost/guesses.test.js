import { describe, expect, test } from 'vitest';
import { isAsNew, isOverZero, numbersOf, wrongIn } from './guesses.js';
import { hasDecimalComma, newAmounts } from './sheet.js';

const withRow = (what, row) => ({
  amounts: [
    { id: 'a1', what, low: '', likely: '', high: '', from: '', ...row },
  ],
});

describe('R7: a new estimate', () => {
  const rows = newAmounts(() => 'x');
  test('only the tokens for 100 words are filled in', () => {
    for (const row of rows.filter(({ what }) => what !== 'per100'))
      expect(row).toMatchObject({ low: '', likely: '', high: '', from: '' });
  });
  test('every guess is as new', () => {
    for (const { what } of rows)
      expect(isAsNew({ amounts: rows }, what), what).toBe(true);
  });
  test('a guess that is not there is as new too', () => {
    expect(isAsNew({ amounts: [] }, 'people')).toBe(true);
  });
});

describe('a guess that the visitor wrote in', () => {
  test.each([
    ['people', { low: '5' }],
    ['people', { likely: '0' }],
    ['people', { high: '5' }],
    ['people', { from: 'Visitors' }],
    ['per100', {}],
    ['per100', { low: '130', likely: '160', high: '200' }],
    ['per100', { low: '130', likely: '150', high: '200', from: 'A count' }],
  ])('%s, %o', (what, row) => {
    expect(isAsNew(withRow(what, row), what)).toBe(false);
  });
  test('spaces are nothing', () => {
    expect(isAsNew(withRow('people', { low: '  ' }), 'people')).toBe(true);
  });
});

describe('R1: low and high', () => {
  test('the likely number counts for an empty one', () => {
    expect(numbersOf(withRow('uses', { likely: '1.5' }), 'uses')).toEqual({
      low: 1.5,
      likely: 1.5,
      high: 1.5,
    });
    expect(
      numbersOf(withRow('uses', { low: ' ', likely: '2', high: '0' }), 'uses'),
    ).toEqual({ low: 2, likely: 2, high: 0 });
  });

  test.each([
    ['low', { low: 'few', likely: '2', high: '3' }],
    ['likely', { low: '1', likely: 'some', high: '3' }],
    ['high', { low: '1', likely: '2', high: 'many' }],
  ])('a text in "%s" is found', (column, row) => {
    expect(wrongIn(withRow('people', row), 'people')).toBe(column);
  });

  test('over 0 counts in any of the three', () => {
    const isOver = (low, likely, high) =>
      isOverZero(withRow('minutes', { low, likely, high }), 'minutes');
    expect(isOver('0', '0', '2')).toBe(true);
    expect(isOver('0', '0', '0')).toBe(false);
    expect(isOver('', '', '')).toBe(false);
  });
});

describe('R13: a decimal comma', () => {
  test.each(['0,15', ' 0,15 ', '12,5', '1,5000', '1234,567'])(
    '"%s" has one',
    (typed) => {
      expect(hasDecimalComma(typed)).toBe(true);
    },
  );
  test.each(['', '1,000', ' 1,000 ', '12,345,678', '1.5', '1,000.5', 'a, b'])(
    '"%s" has none',
    (typed) => {
      expect(hasDecimalComma(typed)).toBe(false);
    },
  );
});

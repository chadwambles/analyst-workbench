import { describe, expect, test } from 'vitest';
import {
  addUp,
  exactWords,
  howFarOff,
  madeWords,
  readValue,
  typedWords,
} from './numbers.js';

describe('R8: reading a number', () => {
  test.each([
    ['1200', 1200],
    ['1,200', 1200],
    [' $ 1,200.50 ', 1200.5],
    ['-€40', -40],
    ['£3', 3],
    ['.5', 0.5],
    ['2.5%', 0.025],
    ['-2.5%', -0.025],
    ['0', 0],
    ['-0', 0],
    ['999999999999999', 999999999999999],
  ])('%j is %d', (text, number) => {
    expect(readValue(text)).toBe(number);
  });

  test.each([
    '',
    ' ',
    '$',
    '-',
    '%',
    '$5%',
    '1,20',
    '12,00',
    '1.2.3',
    '1e9',
    'about 40',
    '9999999999999999',
  ])('%j is not a number', (text) => {
    expect(readValue(text)).toBeNull();
  });
});

test.each([
  ['1234567890123', '1,234,567,890,123'],
  ['999999999999999', '999,999,999,999,999'],
  ['0.123456', '0.123456'],
  ['$1200', '1,200'],
  ['12.5%', '12.5%'],
  ['-7', '-7'],
])('a typed number is never rounded: %j', (text, words) => {
  expect(typedWords(text)).toBe(words);
});

test('what a computer adds is taken away', () => {
  expect(exactWords(0.1 + 0.2)).toBe('0.3');
  expect(exactWords(0.07 * 100, false)).toBe('7');
  expect(exactWords(0.285, true)).toBe('28.5%');
  expect(addUp([0.1, 0.2, -0.3])).toBe(0);
  expect(addUp([0.1, 0.2])).toBeCloseTo(0.3);
  expect(addUp([1000, -999.99])).toBeCloseTo(0.01);
  // Small, and still something.
  expect(addUp([1, -1, 0.000001])).toBeCloseTo(0.000001, 9);
});

describe('R10: what the parts make', () => {
  const made = (number, whole, typed, asPercent = false) =>
    madeWords(number, whole, { typed, asPercent });

  test.each([
    ['two decimals', 33.333333, 40, [3, 7], '33.33'],
    ['four digits', 0.0123456, 0.02, [0.1, 0.1], '0.01235'],
    ['as many decimals as were typed', 12.34567, 13, [1.2345], '12.3457'],
    // 1,000.00 would look the same as the whole.
    ['more, when it would look right', 1000.0004, 1000, [2, 5], '1,000.0004'],
    ['nothing at all', 0, 5, [0, 0], '0'],
    ['a large number', 1234567.891, 1234000, [2, 3], '1,234,567.89'],
  ])('%s', (_, number, whole, typed, words) => {
    expect(made(number, whole, typed)).toBe(words);
  });

  test('as a percentage', () => {
    expect(made(0.123456, 0.2, [0.5, 0.25], true)).toBe('12.35%');
    expect(made(0.5, 0.2, [0.5, 1], true)).toBe('50%');
  });
});

test.each([
  ['exactly right', 100, 100, 0, ''],
  ['what a computer adds', 0.3, 0.1 + 0.2, 0, ''],
  ['a little', 1000, 1000.5, 0.05, 'less than 0.1%'],
  ['a tenth of a percent', 1000, 1001, 0.1, '0.1%'],
  ['one decimal', 300, 310, 3.3, '3.3%'],
  ['below', 200, 150, 25, '25%'],
  ['a loss', -200, -150, 25, '25%'],
  ['from nothing', 0, 5, 100, '100%'],
  ['more than all of it', 10, 210, 2000, '2,000%'],
])('how far off: %s', (_, whole, made, percent, words) => {
  const off = howFarOff(whole, made);
  expect(off.words).toBe(words);
  expect(off.percent).toBeCloseTo(percent, 9);
});

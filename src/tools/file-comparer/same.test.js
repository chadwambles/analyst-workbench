import { describe, expect, test } from 'vitest';
import { isSame } from './same.js';

const PLAIN = { letters: 'differ', numbers: 'differ' };
const LETTERS = { letters: 'same', numbers: 'differ' };
const NUMBERS = { letters: 'differ', numbers: 'same' };
const both = (a, b, how) => [isSame(a, b, how), isSame(b, a, how)];

describe('R10: what is the same', () => {
  test.each([
    ['Paid', 'Paid '],
    ['  Paid', 'Paid'],
    ['', '   '],
    ['=1+1', '=1+1'],
    ['Caf\u00e9 \u{1F680}', 'Caf\u00e9 \u{1F680}'],
  ])('AC-21: %j and %j are always the same', (a, b) => {
    for (const how of [PLAIN, LETTERS, NUMBERS]) {
      expect(both(a, b, how)).toEqual([true, true]);
    }
  });

  test.each([
    ['Paid', 'Pay'],
    ['Paid', ''],
    ['0', ''],
    ['a b', 'ab'],
  ])('%j and %j never are', (a, b) => {
    const how = { letters: 'same', numbers: 'same' };
    expect(both(a, b, how)).toEqual([false, false]);
  });

  test.each([
    ['Paid', 'paid'],
    ['CAF\u00c9', 'caf\u00e9'],
  ])('AC-20: %j and %j are the same only when letter case is', (a, b) => {
    expect(both(a, b, PLAIN)).toEqual([false, false]);
    expect(both(a, b, NUMBERS)).toEqual([false, false]);
    expect(both(a, b, LETTERS)).toEqual([true, true]);
  });

  test.each([
    ['1.0', '1'],
    ['1.50', '1.5'],
    ['1,000', '1000'],
    ['1,234,567.50', '1234567.5'],
    ['-1,000', '-1000'],
    ['007', '7'],
    ['-0', '0'],
    ['-0.00', '0'],
    [' 1.0 ', '1'],
    ['0.10000000000000000000', '0.1'],
  ])('AC-20: %j and %j are the same only when numbers are', (a, b) => {
    expect(both(a, b, PLAIN)).toEqual([false, false]);
    expect(both(a, b, LETTERS)).toEqual([false, false]);
    expect(both(a, b, NUMBERS)).toEqual([true, true]);
  });

  test.each([
    ['$5', '5'],
    ['$5.0', '$5'],
    ['5%', '5'],
    ['5.0%', '5%'],
    ['5', '-5'],
    ['+5', '5'],
    ['1e3', '1000'],
    ['1,00', '100'],
    ['1,0000', '10000'],
    ['1000,000', '1000000'],
    ['12,34,567', '1234567'],
    [',100', '100'],
    ['1.2.0', '1.2'],
    ['10', '1'],
    ['1.1002', '1.12'],
    // The same when they are rounded.
    ['9007199254740993', '9007199254740992'],
    ['0.1000000000000000000001', '0.1'],
  ])('R10: %j and %j are not the same number', (a, b) => {
    expect(both(a, b, NUMBERS)).toEqual([false, false]);
  });
});

import process from 'node:process';
import { describe, expect, test } from 'vitest';
import { isTyped, kindOf } from './look.js';
import { hasFourDigits } from './matches.js';
import { maskText } from './testPlan.js';

// What the breaker of milestone 68 found.

describe('AC-67: a column with mostly 4-digit values', () => {
  test.each([
    ['LAMP-0412', 'DESK-0977'],
    ['Galaxy 2025', 'Desk 9001'],
    ['INC0412', 'INC0977'],
    ['Room 0412', 'Room 0977'],
  ])('is not one with product codes: %s', (...cells) => {
    expect(hasFourDigits(cells)).toBe(false);
  });

  test.each([
    ['0412', '0977'],
    ['****6789', '**** 0412'],
    ['x6789', 'X0412'],
    ['XXXX-6789', 'xx0412'],
    ['ending in 6789', 'Ends in 0412'],
    ['last 4: 6789', 'last four 0412'],
    ['(6789)', ' 0412 '],
    ['6789 (Discover)', '0412 / Visa', 'Amex-1117'],
    ['...6789', '\u20260412'],
    ['6789.0', '412.0', '0412.0'],
  ])('is one with those: %s', (...cells) => {
    expect(hasFourDigits(cells)).toBe(true);
  });

  test('a product code is no last 4 digits', () => {
    const { matches } = maskText(
      'order_id,sku\n500412,LAMP-0412\n500413,DESK-0977\n',
      [{ name: 'order_id', use: 'mask', found: 'id', word: 'Order' }, 'sku'],
    );
    expect(matches).toEqual([]);
  });

  test('in such a column a word around the digits is fine', () => {
    const { matches } = maskText(
      'card,digits\n4111 1111 1111 6789,Mine 6789\n,0001\n,0002\n',
      [{ name: 'card', use: 'mask', found: 'card', word: 'Card' }, 'digits'],
    );
    expect(matches).toMatchObject([{ kind: 'last4' }]);
  });
});

test.skipIf(process.env.TOOL)(
  'cells full of spaces take no time to read',
  () => {
    const start = performance.now();
    for (const cell of [
      `a${' '.repeat(200_000)}b`,
      `4${' '.repeat(200_000)}b`,
      ' '.repeat(200_000),
    ]) {
      kindOf('remark', [cell, 'b']);
      isTyped('remark', [cell, 'b']);
    }
    expect(performance.now() - start).toBeLessThan(1000);
  },
);

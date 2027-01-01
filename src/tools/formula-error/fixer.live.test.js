// AC-54: the live site doesn't name the date and number fixer while it waits.
import { expect, test } from 'vitest';
import { causesOf } from './causes.js';

test('AC-54: no cause names the date and number fixer', () => {
  const fixOf = (error, formula, id) =>
    causesOf({ program: 'excel', error, formula }).find((one) => one.id === id)
      .fix;
  expect(fixOf('na', '=VLOOKUP(D7,A1:B9,2,FALSE)', 'number-or-text')).toBe(
    'Make them the same kind.',
  );
  expect(fixOf('value', '=D7+1', 'date-text')).toBe('Make it a real date.');
});

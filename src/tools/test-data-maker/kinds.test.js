import { expect, test } from 'vitest';
import { newRow } from '../../lib/sheet/work.js';
import { valuesIn } from './kinds.js';
import { sheet } from './logic.js';

test.each([
  // 120 - 18 + 1 = 103
  ['whole', { low: '18', high: '120' }, 103],
  // From -5 to 5, with 0.
  ['whole', { low: '-5', high: '5' }, 11],
  ['whole', { low: '1,000', high: '2,000' }, 1001],
  ['whole', { low: '7', high: '7' }, 1],
  // 0.50, 0.51 and so on to 0.60.
  ['amount', { low: '0.5', high: '0.6' }, 11],
  ['amount', { low: '-0.01', high: '0.01' }, 3],
  // 2028 is a leap year.
  ['date', { low: '2028-01-01', high: '2028-12-31' }, 366],
  ['date', { low: '2027-01-01', high: '2027-12-31' }, 365],
  ['yesno', {}, 2],
  ['list', { list: 'open, paid, canceled' }, 3],
  ['list', { list: ' open ,,open, paid, ' }, 2],
  // Another letter case is not another value where nothing is there twice.
  ['list', { list: 'open, OPEN, paid', rule: 'unique' }, 2],
])('R8: %s with %j has %i values', (kind, parts, number) => {
  const column = newRow(sheet, 'columns', 'c1', { name: 'a', kind, ...parts });
  expect(valuesIn(column)).toBe(number);
});

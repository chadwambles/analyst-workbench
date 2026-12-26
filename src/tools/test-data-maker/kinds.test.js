import { expect, test } from 'vitest';
import { newRow } from '../../lib/sheet/work.js';
import { poolOf, valuesIn } from './kinds.js';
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

const columnOf = (kind, parts) =>
  newRow(sheet, 'columns', 'c1', { name: 'a', kind, ...parts });
const allOf = (kind, parts = {}) => {
  const { size, at } = poolOf(columnOf(kind, parts));
  return Array.from({ length: size }, (_, index) => at(index));
};

test.each(['email', 'phone', 'zip'])(
  'R8: %s has as many different values as it says',
  (kind) => {
    const all = allOf(kind);
    expect(new Set(all).size).toBe(all.length);
  },
);

test('R8: both whole days count in a date and time', () => {
  const { size, at } = poolOf(
    columnOf('time', { low: '2027-05-20', high: '2027-05-21' }),
  );
  // Two days of 86,400 seconds.
  expect(size).toBe(172_800);
  expect(at(0)).toBe('2027-05-20 00:00:00');
  expect(at(size - 1)).toBe('2027-05-21 23:59:59');
});

// The lists are kept for each "Longest", so these use numbers that no other test has.
test('R8: a street has a house number from 1 up', () => {
  for (const street of allOf('street', { most: '91' })) {
    expect(street).toMatch(/^[1-9]\d* [A-Z]/);
  }
});

test.each(['city', 'company', 'street', 'text'])(
  'R10: %s has every value that fits, and none is cut',
  (kind) => {
    const all = allOf(kind);
    const lengths = new Set(all.map((text) => text.length));
    for (const most of lengths) {
      expect(allOf(kind, { most: `${most}` })).toEqual(
        all.filter((text) => text.length <= most),
      );
    }
  },
);

test('R10: one that is cut has no space at the end', () => {
  for (const kind of ['full', 'street', 'company', 'text']) {
    for (const most of ['3', '4', '5', '6']) {
      const all = allOf(kind, { most });
      expect(all.filter((text) => text !== text.trim())).toEqual([]);
    }
  }
});

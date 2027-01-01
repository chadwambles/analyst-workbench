// Mistakes that were found by using the tool. Each was wrong once.
import { expect, test } from 'vitest';
import { cleanColumn } from './clean.js';
import { formsIn } from './formula.js';
import { cellIn, counts, formulaOf, sheet } from './logic.js';
import { createItem } from '../../lib/sheet/work.js';

const NEW = createItem(sheet, 'c1', '2027-03-04T12:00:00.000Z');
const with14 = {
  ...NEW,
  kind: 'date',
  order: 'dmy',
  orderFrom: 'proof',
  total: '2',
  clean: '2',
  forms: 'dm.4.:2 +s',
};

test('R12: a cell with a fixed row can be copied down', () => {
  expect(cellIn({ cell: ' $c$17 ' })).toBe('$C17');
  expect(cellIn({ cell: 'A$2' })).toBe('A2');
  const formula = formulaOf({ ...with14, cell: '$C$17' });
  expect(formula).toContain('$C17');
  expect(formula).not.toContain('$17');
});

test('AC-25: the page leaves a date with a sign or a zero too many', () => {
  const values = ['14/3/2027', '3/4/2027/', '003/4/2027', '3/004/2027'];
  const { rows } = cleanColumn(values, {
    kind: 'date',
    order: '',
    mark: '',
    years: '',
    serial: '',
  });
  expect(rows.map(({ becomes }) => becomes !== '')).toEqual([
    true,
    false,
    false,
    false,
  ]);
  expect(formsIn(rows)[0]).toBe('dm.4.:1');
});

test('R4: after an import only the ones that were left are counted', () => {
  const words = (item) =>
    counts(item).map((one) => `${one.count} ${one.words}`);
  expect(words(NEW)).toEqual(['0 values', '0 clean', '0 left']);
  expect(words({ ...NEW, kind: 'number', left: '3' })).toEqual(['3 left']);
});

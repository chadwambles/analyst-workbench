// AC-15: a row without an amount isn't in the total, and a line says so.
import { expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { sheet, withRows } from './logic.js';
import { pivotOf } from './pivot.js';
import { prepare } from './rows.js';
import { linesUnder } from './words.js';

const linesFor = (rows, plan = {}) => {
  const table = prepare({
    headings: ['Region', 'Amount'],
    rows: rows.map((line) => line.split(',')),
  });
  const item = {
    ...withRows(
      createItem(sheet, 'p1', '2027-05-20T09:00:00.000Z'),
      table,
      'pasted',
    ),
    kind: 'each',
    measure: 'sum',
    value: 'Amount',
    by: 'Region',
    ...plan,
  };
  return linesUnder(item, pivotOf(table, item));
};
const ONE = ['North,10', 'South,20', 'South,'];

test.each(['sum', 'average', 'lowest', 'highest'])(
  'one empty amount, for the %s',
  (measure) => {
    expect(linesFor(ONE, { measure })).toContain(
      "1 row has no Amount, so it isn't in these numbers.",
    );
  },
);
test('more of them, a space included', () => {
  expect(linesFor([...ONE, 'North, '])).toContain(
    "2 rows have no Amount, so they aren't in these numbers.",
  );
});
test('only the rows that the filter keeps', () => {
  const filter = (keepOnly) => ({ filter: 'Region', keepOnly });
  expect(linesFor(ONE, filter('North')).join()).not.toContain('no Amount');
  expect(linesFor(ONE, filter('South')).join()).toContain(
    '1 row has no Amount',
  );
});
test('nothing when all have one, or when nothing is added up', () => {
  expect(linesFor(['North,10', 'South,0']).join()).not.toContain('no Amount');
  expect(linesFor(ONE, { measure: 'count' }).join()).not.toContain('no Amount');
  // A text is a finding, and not an empty cell.
  expect(linesFor(['North,10', 'South,n/a']).join()).not.toContain('no Amount');
});

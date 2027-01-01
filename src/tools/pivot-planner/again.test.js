// What reading every answer of the finished planner showed.
import { expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { finish, tableInSteps } from '../../lib/readCsv.js';
import { findingsFor, wordsWithoutRows } from './found.js';
import { sheet, withRows } from './logic.js';
import { readInSteps } from './opened.js';
import { pivotOf } from './pivot.js';
import { linesUnder } from './words.js';

const NOW = '2027-01-01T00:00:00.000Z';
function planned(text, plan) {
  const table = finish(readInSteps(text));
  const item = withRows({ ...createItem(sheet, 'x', NOW), ...plan }, table);
  return { table, item };
}
const TOTAL = { kind: 'each', measure: 'sum', value: 'Amount', by: 'Region' };

test('rows copied from a sheet stay whole with commas in the amounts', () => {
  const read = finish(
    tableInSteps('Region\tAmount\nNorth\t1,250\nSouth\t2\nNorth\t1,234,567'),
  );
  expect(read.headings).toEqual(['Region', 'Amount']);
  expect(read.rows.map(({ cells }) => cells[1])).toEqual([
    '1,250',
    '2',
    '1,234,567',
  ]);
});
test('a date between the amounts: no highest to compare with', () => {
  const { table, item } = planned(
    'Region,Amount\nN,5\nN,2027-03-05\nN,7\nN,8',
    { ...TOTAL, measure: 'highest' },
  );
  expect(pivotOf(table, item).total).toBeNull();
  const [{ words }] = findingsFor(table, item);
  expect(words).toContain('A sheet has a date as a large number');
  expect(words).not.toContain('leaves it out');
});
test('a cell with only a space is not in the filter on (blank)', () => {
  const plan = { ...TOTAL, filter: 'Status', keepOnly: '(blank)' };
  const text = (empty) => `Region,Status,Amount\nN,Paid,1\nN,${empty},2\nN, ,4`;
  const one = planned(text(''), plan);
  expect(pivotOf(one.table, one.item).total).toBe(2);
  const two = planned(text(' '), plan);
  expect(pivotOf(two.table, two.item).total).toBe(6);
});
test('the bar calls a year a year', () => {
  const { item } = planned('Region,Year\nN,2026\nS,2027', {
    ...TOTAL,
    value: 'Year',
  });
  const words = wordsWithoutRows(
    { finding: 'ids', column: 'Year' },
    item,
    true,
  );
  expect(words).toMatch(/^"Year" is a year\./);
});
test('what a column is', () => {
  const useOf = (heading, cells) =>
    finish(
      readInSteps(
        ['A,' + heading, ...cells.map((cell) => `x,${cell}`)].join('\n'),
      ),
    ).columns[1].use;
  expect(useOf('Paid (yes/no)', ['yes', 'no'])).toBe('');
  expect(useOf('Order no', ['1', '2'])).toBe('id');
  const many = Array.from({ length: 30 }, (_, nr) => String(500 + nr));
  expect(useOf('Client', [...many, ''])).toBe('id');
  expect(useOf('Client', [...many, '500'])).toBe('amount');
});
test('the line with the separator is no title', () => {
  const has = (above) =>
    finish(readInSteps(`${above}\nRegion;Amount\nN;1\nS;2`)).hasTitle;
  expect(has('sep=;')).toBe(false);
  expect(has('Sales of March')).toBe(true);
});
test('days side by side stay in the order of the week, also with the largest first', () => {
  const text = 'Region,Day,Amount\nN,Fri,1\nS,Mon,2\nS,Fri,5';
  const lines = (plan) => {
    const { table, item } = planned(text, {
      ...TOTAL,
      largest: 'yes',
      ...plan,
    });
    return linesUnder(item, pivotOf(table, item)).join(' ');
  };
  expect(lines({ across: 'Day' })).toContain('the order of the week');
  expect(lines({ by: 'Day' })).not.toContain('the order of the week');
});

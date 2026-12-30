// What broke the pivot planner. The numbers are those of a real Excel, on 30 December 2026.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { findingsFor } from './found.js';
import { hasKept, sheet, withRows } from './logic.js';
import { pivotOf } from './pivot.js';
import { prepare } from './rows.js';
import { stepsFor } from './steps.js';

const tableOf = (heads, ...rows) => prepare({ headings: heads, rows });
const itemOf = (parts) => ({
  ...createItem(sheet, 'x', ''),
  kind: 'each',
  measure: 'sum',
  value: 'Amount',
  by: 'Rep',
  ...parts,
});
const totals = (table, parts) => {
  const { rows, total } = pivotOf(table, itemOf(parts));
  return [...rows.map((row) => [row.label, row.total]), total];
};
const words = (table, parts) =>
  findingsFor(table, itemOf(parts)).map((one) => one.words);

describe('a filter', () => {
  test('that keeps no rows gives no result, and no error', () => {
    const table = tableOf(['Rep', 'Client', 'St'], ['a', 'C1', 'Open']);
    const own = {
      kind: 'different',
      value: 'Client',
      filter: 'St',
      keepOnly: 'Paid',
    };
    expect(pivotOf(table, itemOf(own))).toMatchObject({ rows: [], total: 0 });
    expect(hasKept(itemOf(own), table)).toBe(false);
    expect(hasKept(itemOf({ ...own, keepOnly: 'open' }), table)).toBe(true);
    expect(() => withRows(itemOf(own), table)).not.toThrow();
  });
  const NORTH = tableOf(
    ['Region', 'Rep', 'Amount'],
    ['North', 'a', '1'],
    ['North ', 'a', '4'],
    ['South', 'b', '8'],
  );
  test('takes "North" and not "North " with a space, and says so', () => {
    const own = { filter: 'Region', keepOnly: 'North' };
    expect(totals(NORTH, own)).toEqual([['a', 1], 1]);
    expect(words(NORTH, own)).toEqual([
      'North is there twice, once with a space at the end. The filter keeps only one of them. Take it out in your file, and open that again.',
    ]);
    expect(words(NORTH, { ...own, keepOnly: 'South' })).toEqual([]);
  });
  test('takes the one with a space when there is no other', () => {
    const table = tableOf(['Region', 'Rep', 'Amount'], ['North ', 'a', '4']);
    expect(totals(table, { filter: 'Region', keepOnly: 'North' })).toEqual([
      ['a', 4],
      4,
    ]);
  });
  test('takes both in the Data Model', () => {
    const own = { kind: 'different', value: 'Amount' };
    expect(
      totals(NORTH, { ...own, filter: 'Region', keepOnly: 'North' }),
    ).toEqual([['a', 2], 2]);
  });
});

test('a column for each day says where the months are', () => {
  const table = tableOf(
    ['Rep', 'Day', 'Amount'],
    ...Array.from({ length: 13 }, (_, at) => ['a', `2027-01-${at + 10}`, '1']),
  );
  expect(words(table, { across: 'Day' })).toEqual([
    'This gives 13 columns. Nobody reads that. For each month and not each day of Day, choose "How it changes over time".',
  ]);
});

describe('amounts', () => {
  test.each([
    [['0.1', '0.2', '-0.3']],
    [['19.99', '5.01', '-19.99', '-5.01']],
    [['1000000.1', '-1000000', '-0.1']],
  ])('%j cancel out to 0, and there are no shares', (all) => {
    const table = tableOf(['Rep', 'Amount'], ...all.map((one) => ['a', one]));
    expect(totals(table)).toEqual([['a', 0], 0]);
    const result = pivotOf(table, itemOf({ kind: 'share' }));
    expect(result.total).toBeNull();
    expect(result.notes).toContain('no-share');
  });
  test('a small one beside large ones stays', () => {
    const table = tableOf(['Rep', 'Amount'], ['a', '1000000'], ['a', '0.01']);
    expect(totals(table).at(-1)).toBe(1000000.01);
  });
  test.each([
    ['1E+05', 100000],
    ['1e3', 1000],
    ['.5', 0.5],
    ['-.5', -0.5],
    ['+5', 5],
    ['+ 5', 5],
    ['- 5', -5],
    ['12.', 12],
  ])('%s is %s, as in Excel', (text, number) => {
    const table = tableOf(['Rep', 'Amount'], ['a', text], ['b', '2']);
    expect(totals(table)[0]).toEqual(['a', number]);
    expect(words(table)).toEqual([]);
  });
  test.each(['5-', '1d3', '1E', 'E5'])('%s is a text, as in Excel', (text) => {
    const table = tableOf(
      ['Rep', 'Amount'],
      ['a', text],
      ['b', '2'],
      ['c', '3'],
    );
    expect(totals(table).at(-1)).toBe(5);
  });
  test('a comma means the same in the whole column', () => {
    const table = tableOf(
      ['Rep', 'Amount'],
      ['a', '1,250'],
      ['b', '0,125'],
      ['c', '12,5'],
    );
    expect(totals(table).at(-1)).toBe(13.875);
    expect(words(table)).toEqual([]);
    const plain = tableOf(['Rep', 'Amount'], ['a', '1,250'], ['b', '7']);
    expect(totals(plain).at(-1)).toBe(1257);
  });
  test('a column that has both says so', () => {
    const table = tableOf(
      ['Rep', 'Amount'],
      ['a', '1,250'],
      ['b', '12,5'],
      ['c', '3.75'],
    );
    expect(words(table)[0]).toContain('So 1,250 can be two numbers.');
  });
  test('a column that only has 1.234 says that it can be thousands', () => {
    const table = tableOf(['Rep', 'Amount'], ['a', '€1.234'], ['b', '2.500']);
    expect(words(table)).toEqual([
      '€1.234 can be a little more than 1, or thousands. Nothing in Amount shows which. This page reads it with decimals.',
    ]);
    const proven = tableOf(['Rep', 'Amount'], ['a', '1.234'], ['b', '2.5']);
    expect(words(proven)).toEqual([]);
  });
});

describe('dates and empty cells', () => {
  test('the highest date is left to the pivot table, and no number is given', () => {
    const table = tableOf(['Rep', 'Date'], ['a', '2027-03-25']);
    const own = itemOf({ value: 'Date', measure: 'highest' });
    const item = { ...withRows(own, table), keeps: [] };
    expect(words(table, item)).toEqual([
      'Date has dates, and this page only works with numbers. In a pivot table, Max gives the last one. Set the cells to Date to read it.',
    ]);
    const last = stepsFor(item, pivotOf(table, item)).at(-1);
    expect(last).toBe(
      'Check the grand total. There is no number to compare it with here.',
    );
    expect(words(table, { value: 'Date', measure: 'sum' })[0]).toContain(
      'Adding up dates means nothing.',
    );
  });
  test('a date before 1900 is text in Excel', () => {
    const table = tableOf(
      ['Amount', 'Date'],
      ['1', '1899-12-31'],
      ['2', '2027-01-01'],
    );
    const own = { kind: 'time', by: '', date: 'Date', step: 'month' };
    expect(words(table, own)).toEqual([
      '1 date is before 1900. Excel reads it as text, and then it refuses to group by month.',
    ]);
    expect(words(table, { ...own, program: 'sheets' })).toEqual([]);
  });
  test('a cell with only a space is named apart', () => {
    const table = tableOf(['Rep', 'Amount'], [' ', '1'], ['', '4'], ['b', '1']);
    expect(words(table)).toEqual([
      '2 rows have no Rep. They are together in (blank). 1 of those has a space in that cell, and a pivot table makes a group of its own of them.',
    ]);
  });
});

test('a reason that is no longer on the page is in no file', () => {
  const table = tableOf(
    ['Rep', 'City', 'Amount'],
    ['a', 'X', 'n/a'],
    ['b', 'Y', '2'],
  );
  const first = withRows(itemOf({}), table);
  const why = 'The plum umbrella';
  const said = {
    ...first,
    keeps: first.keeps.map((keep) => ({ ...keep, why })),
  };
  expect(toMarkdown(sheet, said)).toContain(why);
  const other = withRows({ ...said, measure: 'count', value: '' }, table);
  expect(JSON.stringify(other)).toContain(why);
  expect(toMarkdown(sheet, other)).not.toContain(why);
  expect(
    JSON.stringify(csvRows(sheet, { pivots: [other], selectedId: null })),
  ).not.toContain(why);
});

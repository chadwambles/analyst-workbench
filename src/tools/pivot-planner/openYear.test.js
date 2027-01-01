// A short year that can be read in two ways gave a result without a word.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { findingsFor } from './found.js';
import { sheet, withRows } from './logic.js';
import { pivotOf } from './pivot.js';
import { prepare } from './rows.js';

const tableOf = (dates) =>
  prepare({
    headings: ['Date', 'Amount'],
    rows: dates.map((date, at) => [date, String(at + 1)]),
  });
const itemOf = (parts = {}) => ({
  ...createItem(sheet, 'x', ''),
  kind: 'time',
  measure: 'sum',
  value: 'Amount',
  date: 'Date',
  step: 'month',
  ...parts,
});

describe('a short year that can be two years', () => {
  test.each([
    [['27-03-14', '26-01-02'], '27-03-14'],
    [['27-03-14', '3/25/2027'], '27-03-14'],
    [['12/25/27', '3/4/50'], '3/4/50'],
    [['12/25/27', '1/31/31'], '1/31/31'],
    [['12/25/27', '05-06-30'], '05-06-30'],
    [['14-Mar-65', '2-Apr-71'], '14-Mar-65'],
    [['3 March 50'], '3 March 50'],
  ])('in %j there is no result, and it is said', (dates, first) => {
    const table = tableOf(dates);
    for (const step of ['day', 'month', 'quarter', 'year']) {
      const item = itemOf({ step, order: 'mdy' });
      expect(pivotOf(table, item)).toBeNull();
      const [one] = findingsFor(table, item);
      expect(one).toMatchObject({ finding: 'dates', column: 'Date' });
      expect(one.words).toContain(`${first} can be in two different years`);
      expect(() => withRows(item, table)).not.toThrow();
    }
  });
  test.each([
    [['27-03-14', '25-3-27']],
    [['27-03-14', '14-03-98']],
    [['3/14/27', '12/25/99']],
    [['2027-03-14']],
    [['12-12-12']],
    [['14-Mar-27', '14-Mar-99', '14-Mar-2050']],
  ])('in %j the years are clear', (dates) => {
    const table = tableOf(dates);
    expect(pivotOf(table, itemOf({ order: 'dmy' }))).not.toBeNull();
    const words = findingsFor(table, itemOf()).map((one) => one.words);
    expect(words.join()).not.toContain('two different years');
  });
  test('a total for each region does not need the dates', () => {
    const table = prepare({
      headings: ['Date', 'Region', 'Amount'],
      rows: [
        ['27-03-14', 'North', '1'],
        ['26-01-02', 'South', '2'],
      ],
    });
    const item = itemOf({ kind: 'each', by: 'Region', date: '', step: '' });
    expect(pivotOf(table, item).total).toBe(3);
  });
});

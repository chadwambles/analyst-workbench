// What broke the pivot planner. The numbers are those of a real Excel, on 30 December 2026.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { findingsFor } from './found.js';
import { hasKept, sheet, withRows } from './logic.js';
import { pivotOf, valuesIn } from './pivot.js';
import { prepare } from './rows.js';
import { stepsFor } from './steps.js';
import { readInSteps } from './opened.js';
import { fromText } from '../../lib/sheet/in.js';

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
      'North is there twice, once with a space at the end. The filter keeps only the one that is written as you chose it. Take it out in your file, and open that again.',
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

describe('what the review found, as a real Excel does it', () => {
  test('a filter keeps the same number in each way that it is written', () => {
    const table = tableOf(
      ['Rating', 'Rep', 'Amount'],
      ['5', 'a', '10'],
      ['5.00', 'a', '20'],
      ['6', 'b', '1'],
    );
    const own = { filter: 'Rating', keepOnly: '5' };
    expect(totals(table, own)).toEqual([['a', 30], 30]);
    expect(totals(table, { ...own, keepOnly: '5.00' })).toEqual([
      ['a', 30],
      30,
    ]);
    expect(valuesIn(table, itemOf(own), 'Rating', 9)).toEqual(['5', '6']);
  });
  const TIMES = tableOf(
    ['Rep', 'Amount'],
    ['2027-03-04 10:30', '1'],
    ['2027-03-04 11:30', '2'],
    ['2027-03-04 10:30:00', '4'],
    ['2027-03-04 10:30 PM', '8'],
    ['2027-03-04', '16'],
    ['2027-03-04 0:00', '32'],
    ['2027-03-04 10:30:15', '128'],
  );
  test('each time is a group of its own', () => {
    expect(totals(TIMES, {})).toEqual([
      ['2027-03-04', 48],
      ['2027-03-04 10:30', 5],
      ['2027-03-04 10:30:15', 128],
      ['2027-03-04 11:30', 2],
      ['2027-03-04 22:30', 8],
      191,
    ]);
  });
  test('over time the time of the day counts for nothing', () => {
    const own = { kind: 'time', by: '', date: 'Rep', step: 'day' };
    expect(totals(TIMES, own)).toEqual([['2027-03-04', 191], 191]);
  });
  test('a date with a T is a text, and Excel refuses to group it', () => {
    const table = tableOf(
      ['Rep', 'Amount'],
      ['2027-03-04T10:30:00', '1'],
      ['2027-03-05', '2'],
    );
    expect(totals(table, {})[1]).toEqual(['2027-03-04T10:30:00', 1]);
    const own = { kind: 'time', by: '', date: 'Rep', step: 'month' };
    expect(words(table, own)).toEqual([
      'Excel reads 2027-03-04T10:30:00 as text, and then it refuses to group by month. The date and number fixer can help.',
    ]);
  });
  test.each(['sum', 'average'])(
    'dates have no %s to compare with',
    (measure) => {
      const table = tableOf(
        ['Rep', 'Day'],
        ['a', '2027-03-04'],
        ['b', '2027-03-05'],
      );
      const own = { value: 'Day', measure };
      expect(totals(table, own)).toEqual([['a', null], ['b', null], null]);
      expect(stepsFor(itemOf(own), pivotOf(table, itemOf(own))).at(-1)).toBe(
        'Check the grand total. There is no number to compare it with here.',
      );
      const share = { ...own, kind: 'share', measure: 'sum' };
      expect(
        stepsFor(itemOf(share), pivotOf(table, itemOf(share))).at(-1),
      ).toBe('There is no share to compare with here.');
    },
  );
  test('North with a space in front is no choice of its own', () => {
    const table = tableOf(
      ['Region', 'Rep', 'Amount'],
      [' North', 'a', '1'],
      ['North', 'a', '2'],
    );
    expect(valuesIn(table, itemOf({}), 'Region', 9)).toEqual(['North']);
  });
  test('headings that differ only in capital letters come back from a file', () => {
    const table = tableOf(['Rep', 'Amount', 'amount'], ['a', '1', '2']);
    const item = withRows(itemOf({ title: 'Mine' }), table);
    expect(item.columns.map(({ name }) => name)).toEqual([
      'Rep',
      'Amount',
      'amount (2)',
    ]);
    const back = fromText(sheet, toMarkdown(sheet, item));
    expect(back.problem).toBe(undefined);
    expect(back.found[0].value.columns).toHaveLength(3);
  });
  test('a share is of a total or a count, in files too', () => {
    const item = itemOf({ kind: 'share', measure: 'average', title: 'Mine' });
    expect(toMarkdown(sheet, item)).not.toContain('Average');
  });
  test('a title above the headings has to go first', () => {
    const read = (text) => {
      const steps = readInSteps(text);
      let step = steps.next();
      while (!step.done) step = steps.next();
      return step.value;
    };
    const first = (text, program) => {
      const item = itemOf({ by: 'Region', program });
      return stepsFor(item, pivotOf(read(text), item))[0];
    };
    for (const program of ['excel', 'sheets']) {
      expect(first('Sales 2027\nRegion,Amount\nNorth,1\n', program)).toMatch(
        /^Take out what is above your headings first\./,
      );
      expect(first(',\n\nRegion,Amount\nNorth,1\n', program)).not.toMatch(
        /^Take/,
      );
    }
  });
});

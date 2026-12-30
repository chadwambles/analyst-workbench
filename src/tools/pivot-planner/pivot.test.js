import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { pivotOf } from './pivot.js';
import { prepare } from './rows.js';

const NOW = '2027-05-20T09:00:00.000Z';
// A line has its cells between bars.
const cut = (line) => line.split('|');
const tableOf = (headings, ...lines) =>
  prepare({ headings: cut(headings), rows: lines.map(cut) });
const ask = (table, answers) => ({
  id: 'p1',
  title: 'Untitled pivot',
  program: 'excel',
  kind: 'each',
  measure: 'sum',
  value: '',
  by: '',
  across: '',
  date: '',
  step: 'month',
  filter: '',
  keepOnly: '',
  order: '',
  size: String(table.rows.length),
  columns: table.columns.map((column, nr) => ({ id: `c${nr}`, ...column })),
  keeps: [],
  updatedAt: NOW,
  ...answers,
});
const pivot = (table, answers, options) =>
  pivotOf(table, ask(table, answers), options);
const labels = ({ rows }) => rows.map(({ label }) => label);
const totals = ({ rows }) => rows.map(({ label, total }) => [label, total]);

const SALES = tableOf(
  'Region|Year|Amount|Status',
  'North|2026|10|Paid',
  'North|2027|20|Paid',
  'South|2026|5|Open',
  'South|2027|7|Paid',
  'North|2027|30|Open',
);
const EACH = { kind: 'each', value: 'Amount', by: 'Region' };
const PAID = { filter: 'Status', keepOnly: 'Paid' };

describe('AC-10: how much for each', () => {
  test('the total', () => {
    expect(pivot(SALES, EACH)).toEqual({
      rows: [
        { label: 'North', values: [], total: 60 }, // 10 + 20 + 30
        { label: 'South', values: [], total: 12 }, // 5 + 7
      ],
      across: [],
      totals: [],
      total: 72,
      size: 5,
      notes: [],
    });
  });
  test.each([
    ['count', 3, 2, 5],
    ['average', 20, 6, 14.4], // 60 / 3, 12 / 2, 72 / 5
    ['lowest', 10, 5, 5],
    ['highest', 30, 7, 30],
  ])('%s', (measure, north, south, total) => {
    const found = pivot(SALES, { ...EACH, measure });
    expect(totals(found)).toEqual([
      ['North', north],
      ['South', south],
    ]);
    expect(found.total).toBeCloseTo(total, 9);
  });
  test('a count needs no column', () => {
    const found = pivot(SALES, { ...EACH, measure: 'count', value: '' });
    expect(found.total).toBe(5);
  });
  test('a count is of rows, also when the amounts are empty or text', () => {
    const table = tableOf(
      'Region|Amount',
      'North|1',
      'North|',
      'North|n/a',
      'North|1',
      'North|1',
    );
    expect(pivot(table, { ...EACH, measure: 'count' }).total).toBe(5);
  });
  test('only the rows of the filter', () => {
    const found = pivot(SALES, { ...EACH, ...PAID });
    expect(totals(found)).toEqual([
      ['North', 30],
      ['South', 7],
    ]);
    expect(found).toMatchObject({ total: 37, size: 3 });
  });
  test('a filter on a number', () => {
    const found = pivot(SALES, { ...EACH, filter: 'Year', keepOnly: '2026' });
    expect(found).toMatchObject({ total: 15, size: 2 });
  });
  // Capital letters make no difference for a group, so not in the filter either.
  test('the filter takes paid and Paid together', () => {
    const table = tableOf(
      'Region|Amount|Status',
      'North|1|Paid',
      'North|2|paid',
      'North|4|Open',
    );
    expect(pivot(table, { ...EACH, ...PAID })).toMatchObject({
      total: 3,
      size: 2,
    });
  });
  test('a filter that keeps nothing', () => {
    const found = pivot(SALES, {
      ...EACH,
      filter: 'Status',
      keepOnly: 'Lost',
    });
    expect(found).toMatchObject({ rows: [], size: 0 });
  });
});

describe('AC-10: a question that is not finished has no result', () => {
  const DATED = tableOf('Region|Amount|Day', 'North|1|2027-03-04');
  test.each([
    ['no kind', { ...EACH, kind: '' }],
    ['each, without the amounts', { ...EACH, value: '' }],
    ['each, without for each', { ...EACH, by: '' }],
    ['only spaces', { ...EACH, by: '  ' }],
    ['time, without the date', { kind: 'time', value: 'Amount' }],
    ['time, without the amounts', { kind: 'time', date: 'Day' }],
    ['share, without the amounts', { ...EACH, kind: 'share', value: '' }],
    ['share, without for each', { ...EACH, kind: 'share', by: '' }],
    ['different, without a column', { ...EACH, kind: 'different', value: '' }],
    ['different, without for each', { ...EACH, kind: 'different', by: '' }],
    // The filter is optional, but half of one could give the wrong rows.
    ['a filter without a value', { ...EACH, filter: 'Region' }],
  ])('%s', (_, answers) => {
    expect(pivot(DATED, answers)).toBe(null);
  });
});

describe('AC-11: side by side', () => {
  test('a column for each value, and totals on both sides', () => {
    expect(pivot(SALES, { ...EACH, across: 'Year' })).toEqual({
      rows: [
        { label: 'North', values: [10, 50], total: 60 },
        { label: 'South', values: [5, 7], total: 12 },
      ],
      across: ['2026', '2027'],
      totals: [15, 57],
      total: 72,
      size: 5,
      notes: [],
    });
  });
  test('no rows give null, and not zero', () => {
    const found = pivot(SALES, { ...EACH, ...PAID, across: 'Year' });
    expect(found.rows).toEqual([
      { label: 'North', values: [10, 20], total: 30 },
      { label: 'South', values: [null, 7], total: 7 },
    ]);
    expect(found.totals).toEqual([10, 27]);
  });
  test('rows that add up to zero give zero', () => {
    const table = tableOf(
      'Region|Year|Amount',
      'North|2026|5',
      'North|2026|(5)',
      'South|2027|3',
    );
    const found = pivot(table, { ...EACH, across: 'Year' });
    expect(found.rows[0]).toEqual({
      label: 'North',
      values: [0, null],
      total: 0,
    });
  });
  test('a count too', () => {
    const found = pivot(SALES, {
      ...EACH,
      ...PAID,
      measure: 'count',
      across: 'Year',
    });
    expect(found.rows.map(({ values }) => values)).toEqual([
      [1, 1],
      [null, 1],
    ]);
    expect(found).toMatchObject({ totals: [1, 2], total: 3 });
  });
});

describe('AC-12: how it changes over time', () => {
  const TIME = { kind: 'time', value: 'Amount', date: 'Day' };
  const DAYS = tableOf(
    'Day|Region|Amount',
    '2027-04-01|North|4',
    '2026-03-31|North|1',
    '2027-03-15|South|3',
    '2027-03-01|North|2',
  );
  test.each([
    [
      'day',
      [
        ['2026-03-31', 1],
        ['2027-03-01', 2],
        ['2027-03-15', 3],
        ['2027-04-01', 4],
      ],
    ],
    [
      'month',
      [
        ['2026-03', 1],
        ['2027-03', 5],
        ['2027-04', 4],
      ],
    ],
    [
      'quarter',
      [
        ['2026-Q1', 1],
        ['2027-Q1', 5],
        ['2027-Q2', 4],
      ],
    ],
    [
      'year',
      [
        ['2026', 1],
        ['2027', 9],
      ],
    ],
  ])('by %s, with the years apart', (step, expected) => {
    const found = pivot(DAYS, { ...TIME, step });
    expect(totals(found)).toEqual(expected);
    expect(found.total).toBe(10);
  });
  test.each([
    ['2027-01-01', '2027-Q1'],
    ['2027-03-31', '2027-Q1'],
    ['2027-04-01', '2027-Q2'],
    ['2027-06-30', '2027-Q2'],
    ['2027-07-01', '2027-Q3'],
    ['2027-09-30', '2027-Q3'],
    ['2027-10-01', '2027-Q4'],
    ['2027-12-31', '2027-Q4'],
  ])('%s is in %s', (day, quarter) => {
    const table = tableOf('Day|Amount', `${day}|1`);
    expect(labels(pivot(table, { ...TIME, step: 'quarter' }))).toEqual([
      quarter,
    ]);
  });
  test('29 February, a month as a word, and a time', () => {
    const table = tableOf(
      'Day|Amount',
      '2028-02-29|1',
      '29 February 2028|2',
      '2028-02-29 14:30|4',
    );
    expect(totals(pivot(table, { ...TIME, step: 'day' }))).toEqual([
      ['2028-02-29', 7],
    ]);
  });
  test('side by side for another column', () => {
    const found = pivot(DAYS, { ...TIME, across: 'Region' });
    expect(found.across).toEqual(['North', 'South']);
    expect(found.rows).toEqual([
      { label: '2026-03', values: [1, null], total: 1 },
      { label: '2027-03', values: [2, 3], total: 5 },
      { label: '2027-04', values: [4, null], total: 4 },
    ]);
  });
  test('empty dates are together in (blank)', () => {
    const table = tableOf('Day|Amount', '2027-03-04|1', '|2', '|3');
    const found = pivot(table, TIME);
    expect(new Map(totals(found))).toEqual(
      new Map([
        ['2027-03', 1],
        ['(blank)', 5],
      ]),
    );
    expect(found.notes).toContain('blank');
  });
});

describe('AC-18: no result while the order of the dates is open', () => {
  const OPEN = tableOf('Day|Amount', '3/4/2027|1', '5/6/2027|2');
  const TIME = { kind: 'time', value: 'Amount', date: 'Day' };
  test.each(['day', 'month', 'quarter'])('by %s', (step) => {
    expect(pivot(OPEN, { ...TIME, step })).toBe(null);
  });
  test.each([
    ['dmy', ['2027-04', '2027-06']],
    ['mdy', ['2027-03', '2027-05']],
  ])('the answer %s gives one', (order, expected) => {
    expect(labels(pivot(OPEN, { ...TIME, order }))).toEqual(expected);
  });
  test('proof gives one without an answer', () => {
    const table = tableOf('Day|Amount', '3/4/2027|1', '14/3/2027|2');
    expect(labels(pivot(table, TIME))).toEqual(['2027-03', '2027-04']);
  });
  test('a date that the question does not use asks nothing', () => {
    const table = tableOf('Region|Amount|Day', 'North|1|3/4/2027');
    expect(pivot(table, { ...EACH, date: 'Day' }).total).toBe(1);
  });
});

describe('AC-13: totals', () => {
  test('of an average: all rows, and not the average of the averages', () => {
    const found = pivot(SALES, { ...EACH, measure: 'average', across: 'Year' });
    expect(found.rows).toEqual([
      { label: 'North', values: [10, 25], total: 20 },
      { label: 'South', values: [5, 7], total: 6 },
    ]);
    expect(found.totals).toEqual([7.5, 19]); // 15 / 2 and 57 / 3
    expect(found.total).toBeCloseTo(14.4, 9);
  });

  const CUSTOMERS = tableOf(
    'Region|Customer',
    'North|C1',
    'North|C2',
    'North|C1',
    'South|C1',
    'South|C3',
  );
  const DIFFERENT = { kind: 'different', value: 'Customer', by: 'Region' };
  test('of different ones: each once, and a line says so', () => {
    const found = pivot(CUSTOMERS, DIFFERENT);
    expect(totals(found)).toEqual([
      ['North', 2],
      ['South', 2],
    ]);
    expect(found).toMatchObject({ total: 3, size: 5, across: [], totals: [] });
    expect(found.notes).toContain('total-less');
    expect(found.notes).not.toContain('blank-one');
  });
  test('an amount has no such line', () => {
    expect(pivot(SALES, EACH).notes).not.toContain('total-less');
  });
  test('an empty cell counts as one more in Excel, once', () => {
    const table = tableOf(
      'Region|Customer',
      'North|C1',
      'North|',
      'North|',
      'South|C1',
      'South|',
    );
    const found = pivot(table, DIFFERENT);
    expect(totals(found)).toEqual([
      ['North', 2],
      ['South', 2],
    ]);
    expect(found.total).toBe(2);
    expect(found.notes).toContain('blank-one');
    expect(found.notes).not.toContain('sheets-differ');
  });
  test('C1 and c1 are one', () => {
    const table = tableOf('Region|Customer', 'North|C1', 'North|c1');
    expect(pivot(table, DIFFERENT).total).toBe(1);
  });
  // The spec gives the number for Excel only, so this is about the line alone.
  test.each([
    ['an empty cell', ['North|C1', 'North|']],
    ['a capital letter', ['North|C1', 'North|c1']],
  ])('for Google Sheets a line says it can differ: %s', (_, lines) => {
    const table = tableOf('Region|Customer', ...lines);
    const found = pivot(table, { ...DIFFERENT, program: 'sheets' });
    expect(found.notes).toContain('sheets-differ');
  });
  test('a space at the end is one in the Data Model', () => {
    const table = tableOf(
      'Region|Customer',
      'North|C1',
      'North |C1 ',
      'North|C2',
    );
    const found = pivot(table, DIFFERENT);
    expect(found.rows).toHaveLength(1);
    expect(found.rows[0].label.trim()).toBe('North');
    expect(found.rows[0].total).toBe(2);
    expect(found.total).toBe(2);
  });
  test('a space at the end is another one in Google Sheets', () => {
    const table = tableOf('Region|Customer', 'North|C1', 'North |C1 ');
    const found = pivot(table, { ...DIFFERENT, program: 'sheets' });
    expect(found.rows).toHaveLength(2);
    expect(found.total).toBe(2);
  });
});

describe('AC-14: shares', () => {
  const SHARE = { ...EACH, kind: 'share' };
  test('of the total', () => {
    const found = pivot(SALES, SHARE);
    expect(labels(found)).toEqual(['North', 'South']);
    expect(found.rows[0].total).toBeCloseTo(0.833333, 6); // 60 / 72
    expect(found.rows[1].total).toBeCloseTo(0.166667, 6); // 12 / 72
    expect(found.total).toBeCloseTo(1, 9);
    expect(found).toMatchObject({ across: [], totals: [], size: 5 });
  });
  test('of the rows that the filter keeps', () => {
    const found = pivot(SALES, { ...SHARE, ...PAID });
    expect(found.rows[0].total).toBeCloseTo(0.810811, 6); // 30 / 37
    expect(found.rows[1].total).toBeCloseTo(0.189189, 6); // 7 / 37
    expect(found.total).toBeCloseTo(1, 9);
    expect(found.size).toBe(3);
  });
  test('of a count', () => {
    const found = pivot(SALES, { ...SHARE, measure: 'count' });
    expect(totals(found)).toEqual([
      ['North', 0.6],
      ['South', 0.4],
    ]);
  });
  test('a total of zero has no shares, and a line says so', () => {
    const table = tableOf('Region|Amount', 'North|5', 'South|-5');
    const found = pivot(table, SHARE);
    expect(found.notes).toContain('no-share');
    expect(found.rows.filter(({ total }) => Number.isFinite(total))).toEqual(
      [],
    );
    expect(pivot(SALES, SHARE).notes).not.toContain('no-share');
  });
  test.each([
    // 33.3 three times is 99.9, and 16.7 six times is 100.2.
    ['three the same', ['1', '1', '1'], true],
    ['six the same', ['1', '1', '1', '1', '1', '1'], true],
    ['two the same', ['1', '1'], false],
    ['83.3 and 16.7', ['60', '12'], false],
  ])('a line about rounding: %s', (_, amounts, isThere) => {
    const table = tableOf(
      'Region|Amount',
      ...amounts.map((amount, nr) => `Region ${nr}|${amount}`),
    );
    expect(pivot(table, SHARE).notes.includes('rounded')).toBe(isThere);
  });
});

describe('AC-15: empty cells and texts', () => {
  const GAPS = tableOf(
    'Region|Year|Amount',
    '|2027|1',
    'North|2027|10',
    'North||',
    'North|2026|20',
    '|2026|3',
  );
  test('they are together in (blank), and a line says so', () => {
    const found = pivot(GAPS, EACH);
    expect(new Map(totals(found))).toEqual(
      new Map([
        ['North', 30],
        ['(blank)', 4],
      ]),
    );
    expect(found.notes).toContain('blank');
    expect(pivot(SALES, EACH).notes).not.toContain('blank');
  });
  // The spec says from A to Z. Excel puts (blank) behind that, in rows and columns.
  test('(blank) is the last one', () => {
    const found = pivot(GAPS, { ...EACH, measure: 'count', across: 'Year' });
    expect(labels(found)).toEqual(['North', '(blank)']);
    expect(found.across).toEqual(['2026', '2027', '(blank)']);
    expect(found.rows.map(({ values }) => values)).toEqual([
      [1, 1, 1],
      [1, 1, null],
    ]);
  });
  test.each([
    ['average', 15],
    ['lowest', 10],
    ['highest', 20],
    ['sum', 30],
  ])('an empty amount is skipped, and is not zero: %s', (measure, north) => {
    const found = pivot(GAPS, { ...EACH, measure });
    expect(new Map(totals(found)).get('North')).toBe(north);
  });
  test('a text is skipped too', () => {
    const table = tableOf(
      'Region|Amount',
      'North|10',
      'North|n/a',
      'North|20',
      'North|30',
      'North|20',
    );
    // 80 / 4
    expect(pivot(table, { ...EACH, measure: 'average' }).total).toBe(20);
    expect(pivot(table, EACH).total).toBe(80);
  });
  // A row stays there without any amount. There is no average of nothing.
  test.each(['average', 'lowest', 'highest'])(
    'without any amount there is no %s',
    (measure) => {
      const table = tableOf(
        'Region|Amount',
        'North|10',
        'North|20',
        'North|30',
        'South|',
      );
      const found = pivot(table, { ...EACH, measure });
      expect(found.rows[1]).toEqual({
        label: 'South',
        values: [],
        total: null,
      });
    },
  );
});

describe('AC-16: capital letters and spaces', () => {
  const NORTHS = tableOf('Region|Amount', 'north|1', 'South|2', 'North|4');
  test.each(['excel', 'sheets'])(
    'north and North are one, shown as the first: %s',
    (program) => {
      const found = pivot(NORTHS, { ...EACH, program });
      expect(totals(found)).toEqual([
        ['north', 5],
        ['South', 2],
      ]);
      expect(found.notes).toContain('case');
    },
  );
  test('side by side too', () => {
    const table = tableOf(
      'Region|Status|Amount',
      'North|Paid|1',
      'North|PAID|2',
    );
    const found = pivot(table, { ...EACH, across: 'Status' });
    expect(found).toMatchObject({ across: ['Paid'], totals: [3] });
    expect(found.notes).toContain('case');
  });
  test('without it there is no line', () => {
    expect(pivot(SALES, EACH).notes).not.toContain('case');
  });
  test('a space at the end makes another group', () => {
    const table = tableOf('Region|Amount', 'North|1', 'North |2');
    const found = pivot(table, EACH);
    expect(found.rows.map(({ total }) => total).sort()).toEqual([1, 2]);
    expect(found.notes).not.toContain('case');
  });
});

describe('R10: the order of the rows', () => {
  const byName = (name, ...values) =>
    tableOf(`${name}|Amount`, ...values.map((value, nr) => `${value}|${nr}`));
  test.each([
    ['A to Z', ['cherry', 'Banana', 'apple'], ['apple', 'Banana', 'cherry']],
    ['with accents', ['Zoë', 'Frank', 'Émile'], ['Émile', 'Frank', 'Zoë']],
    ['numbers', ['100', '9', '10', '-1'], ['-1', '9', '10', '100']],
  ])('%s', (_, values, expected) => {
    const found = pivot(byName('Thing', ...values), { ...EACH, by: 'Thing' });
    expect(labels(found)).toEqual(expected);
  });
  test('largest first', () => {
    const table = tableOf('Region|Amount', 'A|2', 'B|-1', 'C|30', 'D|9');
    expect(labels(pivot(table, EACH))).toEqual(['A', 'B', 'C', 'D']);
    const found = pivot(table, EACH, { isLargestFirst: true });
    expect(labels(found)).toEqual(['C', 'D', 'A', 'B']);
    expect(found.total).toBe(40);
  });
  test.each([
    [
      'days',
      ['Monday', 'Wednesday', 'Friday'],
      ['Friday', 'Monday', 'Wednesday'],
    ],
    ['months', ['January', 'March', 'April'], ['April', 'January', 'March']],
  ])('names of %s from A to Z, with a line', (_, values, expected) => {
    const found = pivot(byName('When', ...values), { ...EACH, by: 'When' });
    expect(labels(found)).toEqual(expected);
    expect(found.notes).toContain('names-order');
  });
  test('other names have no such line', () => {
    expect(pivot(SALES, EACH).notes).not.toContain('names-order');
  });
});

describe('R10: names as they are in the file', () => {
  test('0012 and 12 are two, and a line says what a sheet does', () => {
    const table = tableOf('Store|Amount', '0012|1', '12|2', '0012|4');
    const found = pivot(table, { ...EACH, by: 'Store' });
    expect(new Map(totals(found))).toEqual(
      new Map([
        ['0012', 5],
        ['12', 2],
      ]),
    );
    expect(found.notes).toContain('code');
    expect(pivot(SALES, EACH).notes).not.toContain('code');
  });
  test('IDs of 16 digits that differ in the last one stay apart', () => {
    const table = tableOf(
      'Store|Amount',
      '1234567890123456|1',
      '1234567890123457|2',
    );
    expect(totals(pivot(table, { ...EACH, by: 'Store' }))).toEqual([
      ['1234567890123456', 1],
      ['1234567890123457', 2],
    ]);
  });
  test.each([
    ['constructor', 'constructor'],
    ['__proto__', '__proto__'],
    ['toString', 'toString'],
    ['a formula', '=SUM(A1)'],
    ['a plus', '+1a'],
    ['a minus', '-x'],
    ['an at sign', '@me'],
    ['an emoji', '🙂'],
    ['a line break', 'two\nlines'],
    ['5,000 characters', 'x'.repeat(5000)],
  ])('a group like any other: %s', (_, name) => {
    const table = prepare({
      headings: ['Region', 'Status', 'Amount'],
      rows: [
        [name, name, '1'],
        ['Other', 'Other', '2'],
        [name, name, '4'],
      ],
    });
    const found = pivot(table, { ...EACH, across: 'Status' });
    const row = found.rows.find(({ label }) => label === name);
    expect(row.total).toBe(5);
    expect(row.values[found.across.indexOf(name)]).toBe(5);
    expect(found.total).toBe(7);
  });
});

describe('R7: numbers as a sheet reads them', () => {
  test.each([
    [['$1,200.50', '3'], 1203.5],
    [['(500)', '20'], -480],
    [['€7', '£5'], 12],
    [['0', '-3'], -3],
    // A sheet has 10% as 0.1, and the total is there to compare with the sheet.
    [['10%', '20%'], 0.3],
  ])('%j', (amounts, total) => {
    const table = tableOf(
      'Region|Amount',
      ...amounts.map((amount) => `North|${amount}`),
    );
    expect(pivot(table, EACH).total).toBeCloseTo(total, 9);
  });
});

test('all rows are there, also more than 50', () => {
  const lines = Array.from({ length: 120 }, (_, nr) => `Region ${nr}|1`);
  const found = pivot(tableOf('Region|Amount', ...lines), EACH);
  expect(found.rows).toHaveLength(120);
  expect(found.total).toBe(120);
});

test('what is given is not changed', () => {
  const item = ask(SALES, { ...EACH, ...PAID, across: 'Year' });
  const before = structuredClone({ item, columns: SALES.columns });
  pivotOf(SALES, item, { isLargestFirst: true });
  expect({ item, columns: SALES.columns }).toEqual(before);
});

// A second way of counting. It is slow: for every cell of the result it goes through
// all rows again. What each text is worth is written here by hand.
const AMOUNTS = {
  10: 10,
  2.5: 2.5,
  '-3': -3,
  0: 0,
  '$1,200.50': 1200.5,
  '(40)': -40,
};
const QUARTERS = { '02': 'Q1', '03': 'Q1', 11: 'Q4', 12: 'Q4' };
const DAYS = {
  '2027-03-04': '2027-03-04',
  '4 March 2027': '2027-03-04',
  '2027-12-31': '2027-12-31',
  '2028-02-29': '2028-02-29',
  '2026-03-31': '2026-03-31',
  '2027-11-01': '2027-11-01',
};
const HEADINGS = ['Region', 'Year', 'Amount', 'Customer', 'Status', 'Day'];
const anyRow = fc.tuple(
  fc.constantFrom('North', 'north', 'North ', 'South', 'Zürich', '=A1', ''),
  fc.constantFrom('2026', '2027', '2028', ''),
  fc.constantFrom(...Object.keys(AMOUNTS), '', 'n/a', 'soon'),
  fc.constantFrom('C1', 'c1', 'C2', 'C2 ', 'C3', ''),
  fc.constantFrom('Paid', 'paid', 'Open', ''),
  fc.constantFrom(...Object.keys(DAYS), ''),
);
// Enough clean rows that the kind of each column is sure.
const CLEAN = Array.from({ length: 24 }, (_, nr) => [
  ['North', 'South', 'East'][nr % 3],
  ['2026', '2027'][nr % 2],
  ['10', '2.5', '10', '0'][nr % 4],
  ['C1', 'C2', 'C3', 'C4', 'C5'][nr % 5],
  ['Paid', 'Open', 'Lost'][nr % 3],
  ['2027-03-04', '2026-03-31'][nr % 2],
]);
const anyRows = fc
  .array(anyRow, { maxLength: 20 })
  .map((rows) => [...rows, ...CLEAN]);

const dayIn = (step, text) => {
  const day = DAYS[text] ?? '';
  if (day === '' || step === 'day') return day;
  if (step === 'month') return day.slice(0, 7);
  if (step === 'year') return day.slice(0, 4);
  return `${day.slice(0, 4)}-${QUARTERS[day.slice(5, 7)]}`;
};
// What makes two cells one group. isModel: with the Data Model of Excel.
const sameKey = (text, isModel) =>
  (isModel ? text.trimEnd() : text).toLowerCase();
const once = (list) => list.filter((one, nr) => list.indexOf(one) === nr);

// null: there are no rows. 'none': there are, but without any amount.
function slowly(rows, measure) {
  if (rows.length === 0) return null;
  if (measure === 'count') return rows.length;
  if (measure === 'different')
    return once(rows.map((row) => sameKey(row[3], true))).length;
  const amounts = rows
    .filter((row) => row[2] in AMOUNTS)
    .map((row) => AMOUNTS[row[2]]);
  if (amounts.length === 0) return 'none';
  amounts.sort((a, b) => a - b);
  if (measure === 'lowest') return amounts[0];
  if (measure === 'highest') return amounts[amounts.length - 1];
  let sum = 0;
  for (const amount of amounts) sum += amount;
  return measure === 'sum' ? sum : sum / amounts.length;
}

// The spec doesn't say whether a total without any amount is 0 or empty, so both
// are right.
function expectSame(found, expected, measure) {
  if (expected === null) expect(found).toBe(null);
  else if (expected === 'none' && measure === 'sum')
    expect([0, null]).toContain(found);
  else if (expected === 'none') expect(found).toBe(null);
  else expect(found).toBeCloseTo(expected, 6);
}

function compare(rows, answers) {
  const table = prepare({ headings: HEADINGS, rows });
  const { kind, step, across, filter } = answers;
  const isModel = kind === 'different';
  const measure = isModel ? 'different' : answers.measure;
  const keyOf = (label) => (label === '(blank)' ? '' : sameKey(label, isModel));
  const rowKey = (row) =>
    kind === 'time'
      ? dayIn(step, row[5]).toLowerCase()
      : sameKey(row[0], isModel);
  const kept = rows.filter((row) => !filter || row[4].toLowerCase() === 'paid');
  const rowKeys = once(kept.map(rowKey));
  const columnKeys = across ? once(kept.map((row) => row[1])) : [];

  const found = pivotOf(table, ask(table, answers));
  expect(found.size).toBe(kept.length);
  expect(found.rows.map(({ label }) => keyOf(label)).sort()).toEqual(
    [...rowKeys].sort(),
  );
  expect(found.across.map(keyOf).sort()).toEqual([...columnKeys].sort());
  expect(found.totals).toHaveLength(columnKeys.length);

  const whole = slowly(kept, measure);
  if (kind === 'share') {
    if (whole === 0 || whole === 'none') {
      expect(found.notes).toContain('no-share');
      return;
    }
    expect(found.total).toBeCloseTo(1, 6);
    for (const { label, total } of found.rows) {
      const part = slowly(
        kept.filter((row) => rowKey(row) === keyOf(label)),
        measure,
      );
      // A group without any amount is nothing of the total, or has no share.
      if (part === 'none') expect([0, null]).toContain(total);
      else expect(total).toBeCloseTo(part / whole, 6);
    }
    return;
  }
  expectSame(found.total, whole, measure);
  for (const { label, values, total } of found.rows) {
    const inRow = kept.filter((row) => rowKey(row) === keyOf(label));
    expectSame(total, slowly(inRow, measure), measure);
    expect(values).toHaveLength(columnKeys.length);
    for (const [nr, name] of found.across.entries()) {
      const inCell = inRow.filter((row) => row[1] === keyOf(name));
      expectSame(values[nr], slowly(inCell, measure), measure);
    }
  }
  for (const [nr, name] of found.across.entries()) {
    const inColumn = kept.filter((row) => row[1] === keyOf(name));
    expectSame(found.totals[nr], slowly(inColumn, measure), measure);
  }
}

describe('AC-10: the same as a second way of counting', () => {
  // fc.assert gives a promise. Without waiting for it, a failure is no failed test.
  const maybe = (part, value) => fc.constantFrom({}, { [part]: value });
  const anyFilter = fc.constantFrom({}, PAID);
  const check = (kind, rest) =>
    fc.assert(
      fc.property(
        anyRows,
        maybe('across', 'Year'),
        anyFilter,
        fc.constantFrom('day', 'month', 'quarter', 'year'),
        (rows, across, filter, step) =>
          compare(rows, { kind, step, ...across, ...filter, ...rest }),
      ),
      { numRuns: 60 },
    );
  const MEASURES = ['count', 'sum', 'average', 'lowest', 'highest'];
  test.each(MEASURES)('for each: %s', async (measure) => {
    await check('each', { measure, value: 'Amount', by: 'Region' });
  });
  test.each(MEASURES)('over time: %s', async (measure) => {
    await check('time', { measure, value: 'Amount', date: 'Day' });
  });
  test.each(['count', 'sum'])('a share: %s', async (measure) => {
    await check('share', {
      measure,
      value: 'Amount',
      by: 'Region',
      across: '',
    });
  });
  test('different ones, in Excel', async () => {
    await check('different', { value: 'Customer', by: 'Region', across: '' });
  });
});

// The page has 2 seconds for this. The computer that runs the tests can be busy.
test('AC-17: 100,000 rows', { timeout: 60000 }, () => {
  const rows = Array.from({ length: 100000 }, (_, nr) => [
    `Region ${nr % 40}`,
    String(2020 + (nr % 8)),
    String(nr % 100),
    `C-${nr % 30000}`,
    ['Paid', 'Open'][nr % 2],
    `2027-0${1 + (nr % 9)}-1${nr % 10}`,
  ]);
  const start = performance.now();
  const table = prepare({ headings: HEADINGS, rows });
  const found = pivot(table, { ...EACH, ...PAID, across: 'Year' });
  const taken = performance.now() - start;
  // The even numbers of 0 to 99 add up to 2,450, and are there 1,000 times.
  expect(found).toMatchObject({ total: 2450000, size: 50000 });
  expect(taken).toBeLessThan(6000);
});

import { describe, expect, test } from 'vitest';
import { exampleOf, exampleRows } from './example.js';
import { MISSING, queryOf } from './testQuery.js';

// That the example is what PostgreSQL returns is tested in sql.test.js.

const DATE = [{ name: 'ordered_on' }];
const REGION = { again: 'yes', restart: 'region' };
const under = ({ columns, rows }, name) =>
  rows.map((row) => row[columns.indexOf(name)]);
const different = (values) => new Set(values).size;

test.each(MISSING)('AC-27: with "%s" there is none', (_, parts, order) => {
  expect(exampleRows(queryOf(parts, order))).toBeNull();
  expect(exampleOf(queryOf(parts, order))).toBeNull();
});

describe('R15: the made-up rows', () => {
  test.each(['total', 'rank', 'before', 'average', 'share'])(
    '%s has groups A and B, or one group, and up to 12 rows',
    (want) => {
      const query = queryOf({ want, ...REGION });
      for (const table of [exampleRows(query), exampleOf(query)]) {
        expect([...new Set(under(table, 'region'))].sort()).toEqual(['A', 'B']);
        expect(table.rows.length).toBeLessThanOrEqual(12);
      }
      const { columns, rows } = exampleRows(queryOf({ want }));
      expect(columns).not.toContain('region');
      expect(rows.length).toBeGreaterThan(1);
      expect(rows.length).toBeLessThanOrEqual(12);
    },
  );

  test('two columns to start again for make two groups', () => {
    const table = exampleRows(
      queryOf({ again: 'yes', restart: 'region, shop' }),
    );
    const shops = under(table, 'shop');
    const groups = under(table, 'region').map((one, at) => one + shops[at]);
    expect(different(groups)).toBe(2);
  });

  test.each([
    ['ordered_on', true],
    ['date', true],
    ['month', true],
    ['order_id', false],
    ['price', false],
  ])('%s has dates: %s', (name, isDate) => {
    for (const value of under(exampleRows(queryOf({}, [{ name }])), name)) {
      expect(value).toMatch(isDate ? /^\d{4}-\d\d-\d\d$/ : /^-?\d+(\.\d+)?$/);
    }
  });

  test.each([
    ['a running total', {}, undefined, 'running_total'],
    ['a rank', { want: 'rank' }, undefined, 'place'],
    ['the row before', { want: 'before' }, undefined, 'row_before'],
    ['the change', { want: 'before', show: 'change' }, undefined, 'change'],
    ['a moving average', { want: 'average' }, undefined, 'moving_average'],
    ['a share', { want: 'share' }, [], 'share'],
  ])('R13: %s has the columns of the query', (_, parts, order, result) => {
    const names = [
      'region',
      ...(order ? [] : ['ordered_on', 'order_id']),
      ...(parts.want === 'rank' ? [] : ['amount']),
    ];
    const query = queryOf({ ...REGION, ...parts }, order);
    expect(exampleOf(query).columns).toEqual([...names, result]);
    expect([...exampleRows(query).columns].sort()).toEqual(names.sort());
  });

  test('R13: a column that is there twice is selected once', () => {
    const query = queryOf(REGION, [{ name: 'amount' }, { name: 'region' }]);
    expect(exampleOf(query).columns).toEqual([
      'region',
      'amount',
      'running_total',
    ]);
  });

  test.each([
    ['a step', { want: 'before', back: '1000' }],
    ['an average', { want: 'average', size: '1000', short: 'empty' }],
  ])('%s over more rows than there are is empty', (_, parts) => {
    const { rows } = exampleOf(queryOf(parts));
    expect([...new Set(rows.map((row) => row.at(-1)))]).toEqual(['']);
  });
});

describe('AC-29: rows that are alike', () => {
  // The results in order, and those of the rows with the same date as another.
  function resultsOf(parts) {
    const table = exampleOf(queryOf(parts, DATE));
    const dates = under(table, 'ordered_on');
    const all = table.rows.map((row) => Number(row.at(-1)));
    const hasTwin = (_, at) =>
      dates.filter((one) => one === dates[at]).length > 1;
    return { all, note: table.note, alike: all.filter(hasTwin) };
  }

  test.each(['total', 'rank', 'before', 'average'])(
    '%s has two that are alike, only when there can be',
    (want) => {
      expect(resultsOf({ want }).alike).toEqual([]);
      expect(resultsOf({ want, ties: 'any' }).alike).toHaveLength(2);
    },
  );

  test.each(['same', 'any'])('in groups, two of one group are: %s', (ties) => {
    const table = exampleRows(queryOf({ ...REGION, ties }, DATE));
    const dates = under(table, 'ordered_on');
    const keys = under(table, 'region').map((one, at) => one + dates[at]);
    expect(different(keys)).toBeLessThan(keys.length);
  });

  test('a running total gives both the same, or goes row by row', () => {
    expect(different(resultsOf({ ties: 'same' }).alike)).toBe(1);
    expect(different(resultsOf({ ties: 'any' }).alike)).toBe(2);
  });

  test('a rank gives both the same place, and skips one or not', () => {
    const rank = { want: 'rank', ties: 'same' };
    const skip = resultsOf({ ...rank, after: 'skip' });
    const [place] = skip.alike;
    expect(skip.alike).toEqual([place, place]);
    expect(skip.all).not.toContain(place + 1);
    expect(skip.all).toContain(place + 2);

    const next = resultsOf({ ...rank, after: 'next' });
    expect(next.alike).toEqual([place, place]);
    expect(next.all).toContain(place + 1);

    const { all } = resultsOf({ want: 'rank', ties: 'any' });
    expect(all).toEqual(all.map((_, at) => at + 1));
  });

  test('only what is left to chance has a line about it', () => {
    expect(resultsOf({ ties: 'any' }).note).toBe(
      'Some of these rows are alike. Next time, they can come in a different order.',
    );
    expect(resultsOf({ ties: 'same' }).note).toBe('');
    expect(resultsOf({ ties: 'never' }).note).toBe('');
    expect(exampleOf(queryOf({ want: 'share', ties: 'any' })).note).toBe('');
  });
});

test('AC-22: places 1 to 3 of each group stay', () => {
  const { rows } = exampleOf(queryOf({ want: 'rank', top: '3', ...REGION }));
  expect(rows.map((row) => [row[0], Number(row.at(-1))])).toEqual([
    ['A', 1],
    ['A', 2],
    ['A', 3],
    ['B', 1],
    ['B', 2],
    ['B', 3],
  ]);
});

describe('AC-29: a top 3 and rows that are alike', () => {
  const top = (parts, way = 'down') =>
    exampleOf(
      queryOf({ want: 'rank', top: '3', ...parts }, [{ name: 'points', way }]),
    );

  test.each(['up', 'down'])(
    'left to chance, the third and the fourth are alike (%s)',
    (way) => {
      const { rows, note } = top({ ties: 'any' }, way);
      expect(rows).toHaveLength(3);
      expect(note).toBe(
        'Another row is just like the last one here. Next time, you can get that one instead.',
      );
    },
  );
  test('with the same place, both are there', () => {
    const { rows, note } = top({ ties: 'same' });
    expect(rows.map((row) => row.at(-1))).toEqual(['1', '2', '3', '3']);
    expect(note).toBe('');
  });
  test('a month is a month later', () => {
    const { rows } = exampleOf(queryOf({}, [{ name: 'month' }]));
    expect(rows.map(([month]) => month).slice(0, 2)).toEqual([
      '2027-01-01',
      '2027-02-01',
    ]);
  });
});

import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { exampleOf, exampleRows } from './example.js';
import { sqlOf } from './sql.js';
import { MISSING, ORDER, queryOf } from './testQuery.js';

// The SQL runs on a real PostgreSQL, inside this test. SQL Server and MySQL can't run
// here, so for those only the text is checked.
// The product owner ran the SQL for MySQL by hand, on MySQL 8.0.

let db;
beforeAll(async () => {
  db = new PGlite();
  await db.query('SELECT 1');
}, 30_000);
afterAll(() => db.close());

const isNumber = (text) => /^-?\d+(\.\d+)?$/.test(text);
const inQuotes = (name) => `"${name.replaceAll('"', '""')}"`;
function typeOf(values) {
  const filled = values.filter((value) => value !== '');
  if (filled.every((value) => /^-?\d+$/.test(value))) return 'integer';
  if (filled.every(isNumber)) return 'numeric';
  return filled.every((value) => /^\d{4}-\d\d-\d\d$/.test(value))
    ? 'date'
    : 'text';
}
// Makes the table with these rows of text. '' is an empty value.
async function fill({ columns, rows }, table = 'sales') {
  const types = columns.map(
    (name, at) => `${inQuotes(name)} ${typeOf(rows.map((row) => row[at]))}`,
  );
  const values = rows.map(
    (row) =>
      `(${row.map((value) => (value === '' ? 'NULL' : `'${value}'`)).join()})`,
  );
  await db.exec(`
    DROP TABLE IF EXISTS ${inQuotes(table)};
    CREATE TABLE ${inQuotes(table)} (${types.join()});
    INSERT INTO ${inQuotes(table)} VALUES ${values.join()};
  `);
}
const toText = (value) => {
  if (value === null) return '';
  return value instanceof Date ? value.toISOString().slice(0, 10) : `${value}`;
};
async function run(query) {
  const { fields, rows } = await db.query(sqlOf(query), [], {
    rowMode: 'array',
  });
  return {
    columns: fields.map(({ name }) => name),
    rows: rows.map((row) => row.map(toText)),
  };
}

const UP = 'up';
const DOWN = 'down';
const WANTED = [
  ...['never', 'same', 'any'].map((ties) => ({ want: 'total', ties })),
  ...['', '2'].flatMap((top) => [
    { want: 'rank', top, ties: 'never' },
    { want: 'rank', top, ties: 'same', after: 'skip' },
    { want: 'rank', top, ties: 'same', after: 'next' },
    { want: 'rank', top, ties: 'any' },
  ]),
  ...['never', 'any'].flatMap((ties) => [
    { want: 'before', ties, back: '1', show: 'value' },
    { want: 'before', ties, back: '1', show: 'change' },
    { want: 'before', ties, back: '2', show: 'value' },
    { want: 'before', ties, back: '2', show: 'change' },
    { want: 'before', ties, back: '1000', show: 'value' },
    { want: 'average', ties, size: '2', short: 'there' },
    { want: 'average', ties, size: '2', short: 'empty' },
    { want: 'average', ties, size: '3', short: 'there' },
    { want: 'average', ties, size: '3', short: 'empty' },
    { want: 'average', ties, size: '1000', short: 'empty' },
  ]),
  { want: 'share' },
].map((parts) => [Object.values(parts).join(', '), parts]);
const GROUPS = [[], ['region'], ['region', 'shop']];
const ORDERS = [
  [{ name: 'ordered_on', way: UP }],
  [{ name: 'ordered_on', way: DOWN }],
  [
    { name: 'ordered_on', way: DOWN },
    { name: 'order_id', way: UP },
  ],
  // The column with the number itself.
  [{ name: 'amount', way: DOWN }],
];
// Every one of these, with and without groups, in each order.
const queriesFor = (parts) =>
  GROUPS.flatMap((groups) =>
    ORDERS.map((order) => ({
      about: `${groups.join(' and ') || 'all rows'}, ${order.map(({ name, way }) => `${name} ${way}`).join(', ')}`,
      parts: {
        ...parts,
        again: groups.length > 0 ? 'yes' : 'no',
        restart: groups.join(', '),
      },
      order,
      // What the rows come out in the order of.
      keys: [
        ...groups,
        ...(parts.want === 'share'
          ? ['amount']
          : order.map(({ name }) => name)),
      ],
    })),
  );

// Rows that are alike may come in either order, so only their keys have to be in order.
const compare = (a, b) => {
  for (const [at, one] of a.entries()) {
    const other = b[at];
    const both = isNumber(one) && isNumber(other);
    const difference = both
      ? Number(one) - Number(other)
      : Number(one > other) - Number(one < other);
    if (difference !== 0) return difference;
  }
  return 0;
};
const keysIn = ({ columns, rows }, keys) =>
  rows.map((row) => keys.map((key) => row[columns.indexOf(key)]));
// The example may show fewer decimals than PostgreSQL gives.
const near = (cell) =>
  isNumber(cell) ? expect.closeTo(Number(cell), 2) : cell;
const asNumber = (cell) => (isNumber(cell) ? Number(cell) : cell);
function expectSame(actual, wanted, keys, about) {
  expect(actual.columns, about).toEqual(wanted.columns);
  expect(keysIn(actual, keys), about).toEqual(keysIn(wanted, keys));
  expect(
    actual.rows.toSorted(compare).map((row) => row.map(asNumber)),
    about,
  ).toEqual(wanted.rows.toSorted(compare).map((row) => row.map(near)));
}
function isSame(...all) {
  try {
    expectSame(...all);
    return true;
  } catch {
    return false;
  }
}

describe('AC-21: PostgreSQL returns what the example shows', () => {
  test.each(WANTED.filter(([, { ties }]) => ties !== 'any'))(
    '%s',
    async (_, parts) => {
      for (const { about, parts: own, order, keys } of queriesFor(parts)) {
        const query = queryOf(own, order);
        await fill(exampleRows(query));
        const example = exampleOf(query);
        expect(example.rows.length, about).toBeGreaterThan(0);
        expectSame(await run(query), example, keys, about);
      }
    },
    30_000,
  );

  // The database chooses which of two rows that are alike comes first, and what comes
  // out depends on it. So a column that decides is added, one way and the other, and the
  // example has to be one of those two.
  test.each(WANTED.filter(([, { ties }]) => ties === 'any'))(
    '%s, one way or the other',
    async (_, parts) => {
      for (const { about, parts: own, order, keys } of queriesFor(parts)) {
        const query = queryOf(own, order);
        const { columns, rows } = exampleRows(query);
        await fill({
          columns: [...columns, 'decides'],
          rows: rows.map((row, at) => [...row, `${at + 1}`]),
        });
        const example = exampleOf(query);
        const outcomes = [];
        for (const way of [UP, DOWN]) {
          const { columns: names, rows: all } = await run(
            queryOf({ ...own, ties: 'never' }, [
              ...order,
              { name: 'decides', way },
            ]),
          );
          const place = names.indexOf('decides');
          outcomes.push({
            columns: names.toSpliced(place, 1),
            rows: all.map((row) => row.toSpliced(place, 1)),
          });
        }
        expect(
          outcomes.some((one) => isSame(one, example, keys)),
          about,
        ).toBe(true);

        // The query itself runs too, with the same rows in the same places.
        const actual = await run(query);
        expect(actual.columns, about).toEqual(example.columns);
        expect(keysIn(actual, keys), about).toEqual(keysIn(example, keys));
      }
    },
    30_000,
  );
});

describe('AC-21: worked out by hand', () => {
  const ROWS = {
    columns: ['region', 'ordered_on', 'order_id', 'amount'],
    rows: [
      ['B', '2027-05-03', '6', '8'],
      ['A', '2027-05-02', '3', '30'],
      ['A', '2027-05-01', '1', '10'],
      ['A', '2027-05-04', '4', '41'],
      ['B', '2027-05-01', '5', '5'],
      ['A', '2027-05-02', '2', '20'],
    ],
  };
  const REGION = { again: 'yes', restart: 'region' };
  const DATE = [{ name: 'ordered_on' }];
  const ID = [{ name: 'order_id' }];
  const HIGHEST = [{ name: 'amount', way: 'down' }];
  // The last column, with two decimals.
  const resultsOf = async (parts, order) =>
    (await run(queryOf(parts, order))).rows.map((row) => {
      const result = row.at(-1);
      return result === '' ? '' : Number(Number(result).toFixed(2));
    });
  beforeAll(() => fill(ROWS), 30_000);

  test('the whole result has groups, the order, the number and the result', async () => {
    expect(await run(queryOf(REGION))).toEqual({
      columns: ['region', 'ordered_on', 'order_id', 'amount', 'running_total'],
      rows: [
        ['A', '2027-05-01', '1', '10', '10'],
        ['A', '2027-05-02', '2', '20', '30'],
        ['A', '2027-05-02', '3', '30', '60'],
        ['A', '2027-05-04', '4', '41', '101'],
        ['B', '2027-05-01', '5', '5', '5'],
        ['B', '2027-05-03', '6', '8', '13'],
      ],
    });
  });

  test.each([
    // The rows of May 2 both have 10 + 20 + 30 = 60.
    [
      'a total with ties, in groups',
      { ...REGION, ties: 'same' },
      DATE,
      [10, 60, 60, 101, 5, 13],
    ],
    // May 1: 10 + 5. May 2: + 20 + 30. May 3: + 8. May 4: + 41.
    [
      'a total with ties, over all rows',
      { ties: 'same' },
      DATE,
      [15, 15, 65, 65, 73, 114],
    ],
    [
      'a rank without ties',
      { ...REGION, want: 'rank' },
      ORDER,
      [1, 2, 3, 4, 1, 2],
    ],
    [
      'a rank that skips a place',
      { ...REGION, want: 'rank', ties: 'same', after: 'skip' },
      DATE,
      [1, 2, 2, 4, 1, 2],
    ],
    [
      'a rank that skips none',
      { ...REGION, want: 'rank', ties: 'same', after: 'next' },
      DATE,
      [1, 2, 2, 3, 1, 2],
    ],
    // Of A, row 4 with place 3 or 4 goes.
    [
      'AC-22: the first 3 of each group',
      { ...REGION, want: 'rank', top: '3' },
      ORDER,
      [1, 2, 3, 1, 2],
    ],
    [
      'AC-22: the first 2, with two in second place',
      { ...REGION, want: 'rank', top: '2', ties: 'same' },
      DATE,
      [1, 2, 2, 1, 2],
    ],
    [
      'the row before',
      { ...REGION, want: 'before' },
      ORDER,
      ['', 10, 20, 30, '', 5],
    ],
    [
      'two rows back',
      { ...REGION, want: 'before', back: '2' },
      ORDER,
      ['', '', 10, 20, '', ''],
    ],
    // 20 - 10, 30 - 20, 41 - 30 and 8 - 5.
    [
      'the change',
      { ...REGION, want: 'before', show: 'change' },
      ORDER,
      ['', 10, 10, 11, '', 3],
    ],
    // 30 / 2, 60 / 3, 91 / 3 and 13 / 2.
    [
      'AC-23: an average of what is there',
      { ...REGION, want: 'average' },
      ORDER,
      [10, 15, 20, 30.33, 5, 6.5],
    ],
    [
      'an average that leaves the first rows empty',
      { ...REGION, want: 'average', short: 'empty' },
      ORDER,
      ['', '', 20, 30.33, '', ''],
    ],
    // 30 / 2, 50 / 2, 71 / 2, 46 / 2 and 13 / 2.
    [
      'AC-23: an average of 2 over all rows',
      { want: 'average', size: '2' },
      ID,
      [10, 15, 25, 35.5, 23, 6.5],
    ],
    // Of 101: 41, 30, 20 and 10. Of 13: 8 and 5.
    [
      'AC-23: a share of its group, the highest first',
      { ...REGION, want: 'share' },
      [],
      [40.59, 29.7, 19.8, 9.9, 61.54, 38.46],
    ],
    // Of 114: 41, 30, 20, 10, 8 and 5.
    [
      'AC-23: a share of all rows, the highest first',
      { want: 'share' },
      [],
      [35.96, 26.32, 17.54, 8.77, 7.02, 4.39],
    ],
  ])('%s', async (_, parts, order, results) => {
    expect(await resultsOf(parts, order)).toEqual(results);
  });

  test('a rank with the highest first', async () => {
    const { columns, rows } = await run(queryOf({ want: 'rank' }, HIGHEST));
    expect(columns).toEqual(['amount', 'place']);
    expect(rows).toEqual([
      ['41', '1'],
      ['30', '2'],
      ['20', '3'],
      ['10', '4'],
      ['8', '5'],
      ['5', '6'],
    ]);
  });

  test('a share has two decimals, not more', async () => {
    const { rows } = await run(queryOf({ want: 'share' }, []));
    for (const row of rows) expect(row.at(-1)).toMatch(/^\d+\.\d\d$/);
  });
});

describe('empty values', () => {
  const resultsOf = async (parts, order) =>
    (await run(queryOf(parts, order))).rows.map((row) =>
      row.at(-1) === '' ? '' : Number(row.at(-1)),
    );

  test('R13: an empty number counts as a row, and is not in the average', async () => {
    await fill({
      columns: ['order_id', 'amount'],
      rows: [
        ['1', '10'],
        ['2', ''],
        ['3', '30'],
        ['4', '50'],
      ],
    });
    const average = { want: 'average', size: '3' };
    const order = [{ name: 'order_id' }];
    // (10 + 30) / 2 = 20 and (30 + 50) / 2 = 40.
    expect(await resultsOf(average, order)).toEqual([10, 10, 20, 40]);
    expect(await resultsOf({ ...average, short: 'empty' }, order)).toEqual([
      '',
      '',
      20,
      40,
    ]);
  });

  test('R13: a share of a total of 0 is empty, and the others are not', async () => {
    await fill({
      columns: ['region', 'amount'],
      rows: [
        ['A', '5'],
        ['A', '-5'],
        ['B', '3'],
        ['B', '1'],
      ],
    });
    const share = { want: 'share', again: 'yes', restart: 'region' };
    // 3 of 4 is 75, and 1 of 4 is 25.
    expect(await resultsOf(share, [])).toEqual(['', '', 75, 25]);
  });

  test('R14: rows with an empty date come last, or first with the newest first', async () => {
    await fill({
      columns: ['ordered_on', 'amount'],
      rows: [
        ['', '1'],
        ['2027-05-01', '2'],
        ['2027-05-02', '4'],
      ],
    });
    expect(await resultsOf({}, [{ name: 'ordered_on' }])).toEqual([2, 6, 7]);
    expect(await resultsOf({}, [{ name: 'ordered_on', way: 'down' }])).toEqual([
      1, 5, 7,
    ]);
  });
});

test.each(MISSING)('AC-27: with "%s" there is no SQL', (_, parts, order) => {
  expect(sqlOf(queryOf(parts, order))).toBe('');
});

describe('R13: the text of the SQL', () => {
  test.each([
    ['a total, row by row', {}, /\bSUM\(.*\bROWS\b/is],
    ['a rank', { want: 'rank' }, /\bROW_NUMBER\(/i],
    ['a skipped place', { want: 'rank', ties: 'same' }, /\bRANK\(/i],
    [
      'no skipped place',
      { want: 'rank', ties: 'same', after: 'next' },
      /\bDENSE_RANK\(/i,
    ],
    ['the row before', { want: 'before' }, /\bLAG\(/i],
    ['a moving average', { want: 'average' }, /\bAVG\(.*\bROWS\b/is],
  ])('%s, in each database', (_, parts, pattern) => {
    for (const database of ['postgresql', 'sqlserver', 'mysql']) {
      expect(sqlOf(queryOf({ ...parts, database }))).toMatch(pattern);
    }
  });

  test('a total with ties does not go row by row', () => {
    expect(sqlOf(queryOf({ ties: 'same' }))).not.toMatch(/\bROWS\b/i);
  });

  test.each(['total', 'rank', 'before', 'average'])(
    'R10: left to chance, %s has the same SQL as "No"',
    (want) => {
      expect(sqlOf(queryOf({ want, ties: 'any' }))).toBe(
        sqlOf(queryOf({ want })),
      );
    },
  );

  test('AC-11: what a hidden field holds is not in it', () => {
    const hidden = { back: '9', size: '9', top: '9', after: 'next' };
    expect(sqlOf(queryOf({ ...hidden, restart: 'region' }))).toBe(
      sqlOf(queryOf()),
    );
    expect(sqlOf(queryOf({ want: 'rank', value: 'amount' }))).toBe(
      sqlOf(queryOf({ want: 'rank', value: '' })),
    );
    expect(sqlOf(queryOf({ want: 'share' }))).toBe(
      sqlOf(queryOf({ want: 'share' }, [])),
    );
  });

  test('R8: a group that is there twice counts once', () => {
    const groups = (restart) => queryOf({ again: 'yes', restart });
    expect(sqlOf(groups('region, region'))).toBe(sqlOf(groups('region')));
  });

  test('it only reads', () => {
    for (const database of ['postgresql', 'sqlserver', 'mysql']) {
      for (const [, parts] of WANTED) {
        const sql = sqlOf(queryOf({ ...parts, database }));
        expect(sql).toMatch(/\bSELECT\b/i);
        expect(sql).not.toMatch(
          /\b(INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE|INTO)\b/i,
        );
      }
    }
  });

  test('AC-23: SQL Server cuts whole numbers, so they are not used as they are', () => {
    const database = 'sqlserver';
    expect(sqlOf(queryOf({ want: 'average', database }))).not.toMatch(
      /\bAVG\(\s*amount\s*\)/i,
    );
    expect(sqlOf(queryOf({ want: 'share', database }))).toMatch(
      /\d\.\d|\bCAST\b|\bCONVERT\b/i,
    );
  });
});

describe('names that need quotes', () => {
  const ODD = {
    table: 'order',
    value: '"Total"',
    again: 'yes',
    restart: 'group',
  };
  const ODD_ORDER = [{ name: 'order date' }];

  test.each([
    ['total', {}, ['10', '30']],
    ['rank', { want: 'rank' }, ['1', '2']],
    ['the first place', { want: 'rank', top: '1' }, ['1']],
    ['before', { want: 'before' }, ['', '10']],
    ['average', { want: 'average' }, [10, 15]],
    // 20 and 10 of 30.
    ['share', { want: 'share' }, ['66.67', '33.33']],
  ])('AC-24: %s runs in PostgreSQL', async (_, parts, results) => {
    await fill(
      {
        columns: ['group', 'order date', 'Total'],
        rows: [
          ['A', '2027-05-02', '20'],
          ['A', '2027-05-01', '10'],
        ],
      },
      'order',
    );
    const { rows } = await run(queryOf({ ...ODD, ...parts }, ODD_ORDER));
    expect(rows.map((row) => Number(row.at(-1)))).toEqual(results.map(Number));
  });

  test('AC-24: a table in a schema runs too', async () => {
    await fill({ columns: ['id', 'amount'], rows: [['1', '10']] });
    const query = queryOf({ table: 'public.sales' }, [{ name: 'id' }]);
    expect((await run(query)).rows).toEqual([['1', '10', '10']]);
  });

  test.each([
    'order date',
    'select',
    'caf\u00e9',
    '\u{1F680} x',
    '=1+1',
    '-x',
    '@home',
    'a "quoted" b',
    'amount; DROP TABLE sales',
    'x'.repeat(63),
  ])('AC-24: a column called %j runs', async (name) => {
    await fill({ columns: ['id', name], rows: [['1', '10']] });
    expect(await run(queryOf({ value: name }, [{ name: 'id' }]))).toEqual({
      columns: ['id', name, 'running_total'],
      rows: [['1', '10', '10']],
    });
  });

  test.each([
    ['postgresql', ['"order"', '"order date"', '"group"', '"Total"']],
    ['sqlserver', ['[order]', '[order date]', '[group]', '[Total]']],
    ['mysql', ['`order`', '`order date`', '`group`', '`Total`']],
  ])('AC-25: %s has its own quotes', (database, names) => {
    const sql = sqlOf(queryOf({ ...ODD, database }, ODD_ORDER));
    for (const name of names) expect(sql).toContain(name);
    for (const mark of ['"', '[', '`']) {
      expect(sql.includes(mark)).toBe(mark === names[0][0]);
    }
  });
});

test('a comma in a name with quotes is part of the name', () => {
  const parts = { again: 'yes', restart: '"City, State", year' };
  expect(sqlOf(queryOf(parts))).toContain('PARTITION BY "City, State", year');
});

test('the name of the result is never one that is there already', () => {
  const order = [{ name: 'place' }, { name: 'place_result' }];
  expect(sqlOf(queryOf({ want: 'rank' }, order))).toContain(
    'AS place_result_result',
  );
});

import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { sqlFor } from './sql.js';

// The SQL runs on a real PostgreSQL, inside this test. SQL Server and MySQL can't run
// here, so for those only the text is checked.
// The product owner ran the SQL for MySQL by hand, on MySQL 8.0.

// rows: [[spelling, group]].
const cleanupOf = (rows, fields = {}) => ({
  ...createItem(sheet, 'mine', '2027-06-01T09:00:00.000Z'),
  table: 'shop.orders',
  column: 'city',
  ...fields,
  spellings: rows.map(([spelling, group = ''], index) =>
    newRow(sheet, 'spellings', `s${index + 1}`, { spelling, group }),
  ),
});
const ROWS = [
  ['New York', 'New York'],
  ['NY', 'New York'],
  ["O'Fallon", "O'Fallon"],
];

test('AC-32: it is the SQL of the spec', () => {
  expect(sqlFor(cleanupOf([...ROWS, ['Lima']])).trimEnd())
    .toBe(`CREATE TABLE city_groups (
  spelling VARCHAR(200) PRIMARY KEY,
  group_name VARCHAR(200) NOT NULL
);

INSERT INTO city_groups (spelling, group_name) VALUES
  ('New York', 'New York'),
  ('NY', 'New York'),
  ('O''Fallon', 'O''Fallon');

SELECT
  t.*,
  COALESCE(g.group_name, t.city) AS city_group
FROM shop.orders AS t
LEFT JOIN city_groups AS g
  ON g.spelling = TRIM(t.city);`);
});

test.each([
  ['no spellings', []],
  ['only spellings without a group', [['NY'], ['Oslo', '  ']]],
])('R13: with %s there is none', (_, rows) => {
  expect(sqlFor(cleanupOf(rows))).toBe('');
});

test('R13: a double spelling is there once, the first time', () => {
  const sql = sqlFor(
    cleanupOf([
      ['NY', 'New York'],
      ['NY', 'Another'],
    ]),
  );
  expect(sql).toContain("('NY', 'New York')");
  expect(sql).not.toContain('Another');
});

describe('AC-35: the names', () => {
  test.each([
    [
      'no names',
      { table: '', column: ' ' },
      [
        'FROM your_table AS t',
        'TRIM(t.your_column)',
        'your_column_groups AS g',
      ],
    ],
    [
      'no table',
      { table: '' },
      ['FROM your_table AS t', 'TRIM(t.city)', 'AS city_group\n'],
    ],
    [
      'no column',
      { column: '' },
      ['FROM shop.orders AS t', 'AS your_column_group\n'],
    ],
    [
      'names that need quotes',
      { table: 'shop.order', column: '"order city"' },
      [
        'CREATE TABLE "order city_groups" (',
        'FROM shop."order" AS t',
        'TRIM(t."order city")',
        'AS "order city_group"\n',
      ],
    ],
    [
      'a name with more SQL in it',
      { table: 'orders; DROP TABLE orders' },
      ['FROM "orders; DROP TABLE orders" AS t'],
    ],
  ])('%s', (_, fields, parts) => {
    const sql = sqlFor(cleanupOf(ROWS, fields));
    for (const part of parts) expect(sql).toContain(part);
  });
});

describe('AC-34: the other databases', () => {
  const AWKWARD = [
    ['NY', 'New York'],
    ["O'Fallon", "O'Fallon"],
    ['C:\\', 'Disk'],
  ];
  const NAMES = { table: 'shop.order', column: '"order city"' };

  test.each([
    [
      'sqlserver',
      [
        'CREATE TABLE [order city_groups] (',
        'spelling NVARCHAR(200) COLLATE Latin1_General_100_BIN2 PRIMARY KEY',
        'group_name NVARCHAR(200) COLLATE Latin1_General_100_BIN2 NOT NULL',
        "(N'NY', N'New York')",
        "(N'O''Fallon', N'O''Fallon')",
        "(N'C:\\', N'Disk')",
        'FROM shop.[order] AS t',
        'TRIM(t.[order city]) COLLATE Latin1_General_100_BIN2',
        'AS [order city_group]\n',
      ],
    ],
    [
      'mysql',
      [
        'CREATE TABLE `order city_groups` (',
        'spelling VARCHAR(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY',
        'group_name VARCHAR(200)',
        "('NY', 'New York')",
        "('O''Fallon', 'O''Fallon')",
        "('C:\\\\', 'Disk')",
        'FROM shop.`order` AS t',
        'CONVERT(TRIM(t.`order city`) USING utf8mb4) COLLATE utf8mb4_bin',
        'AS `order city_group`\n',
      ],
    ],
  ])('%s has its own quotes and rules for comparing', (database, parts) => {
    const sql = sqlFor(cleanupOf(AWKWARD, { ...NAMES, database }));
    for (const part of parts) expect(sql).toContain(part);
    expect(sql).not.toContain('"order');
  });

  test('PostgreSQL has none of those, and a backslash stays one', () => {
    const sql = sqlFor(cleanupOf(AWKWARD));
    expect(sql).toContain("('C:\\', 'Disk')");
    expect(sql).not.toMatch(/COLLATE|NVARCHAR|CONVERT|N'/);
  });
});

describe('AC-32, AC-33: on PostgreSQL', () => {
  let db;
  beforeAll(async () => {
    db = new PGlite();
    // Starting it takes seconds, which belong here and not to the first test.
    await db.waitReady;
  }, 30_000);
  afterAll(() => db.close());

  // What is in the data, the group it is in, or null for none, and what it gives.
  const ALL = [
    ['New York', 'New York', 'New York'],
    [' NY ', 'New York', 'New York'],
    // Another letter case is another spelling.
    ['ny', 'Not the city', 'Not the city'],
    ['Ny', null, 'Ny'],
    ["O'Fallon", "O'Fallon, MO", "O'Fallon, MO"],
    ["'", "''", "''"],
    ["'); DROP TABLE orders; --", "It's fine", "It's fine"],
    ['a -- b', 'Dashes', 'Dashes'],
    ['/* c */;', 'Marks; all', 'Marks; all'],
    ['C:\\', 'D:\\', 'D:\\'],
    ["\\'", "\\'", "\\'"],
    ['Z\u00fcrich', 'Z\u00fcrich', 'Z\u00fcrich'],
    ['Zurich', null, 'Zurich'],
    ['\u6771\u4eac \u{1F680}', 'Tokyo', 'Tokyo'],
    ['$1 $$ %s ?', 'Signs', 'Signs'],
    ['=1+1', '@home', '@home'],
    ['x'.repeat(200), 'y'.repeat(200), 'y'.repeat(200)],
    ['Not in the table', null, 'Not in the table'],
    ['', null, ''],
    [null, null, null],
  ];

  test.each([
    ['plain names', 'public.orders', 'city', 'city_group'],
    ['quoted names', '"order"', '"order city"', 'order city_group'],
  ])('every row has its group, with %s', async (_, table, column, added) => {
    await db.exec(`CREATE TABLE ${table} (id integer, ${column} text)`);
    for (const [index, [value]] of ALL.entries()) {
      await db.query(`INSERT INTO ${table} VALUES ($1, $2)`, [index, value]);
    }
    const spellings = ALL.filter(([, group]) => group !== null).map(
      ([value, group]) => [value.trim(), group],
    );
    const results = await db.exec(
      sqlFor(cleanupOf(spellings, { table, column })),
    );
    const rows = results.at(-1).rows.toSorted((a, b) => a.id - b.id);
    expect(rows.map((row) => row[added])).toEqual(
      ALL.map(([, , result]) => result),
    );
    // The column itself stays as it is.
    expect(rows.map((row) => row[column.replaceAll('"', '')])).toEqual(
      ALL.map(([value]) => value),
    );
  });
});

import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { changeDatabase, createTable, listChecks, newColumn } from './logic.js';
import { checksQuery, profileQuery, rowsQuery } from './sql.js';

// The queries run on a real PostgreSQL, inside this test. SQL Server and MySQL
// are tried by hand, because they can't run here.

const column = (name, type, parts) => newColumn(name, { name, type, ...parts });
const tableOf = (name, columns, database = 'postgresql') => ({
  ...createTable('t', 'now', database),
  name,
  title: name,
  columns,
});

let db;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE TABLE numbers (id integer, total numeric);
    INSERT INTO numbers VALUES (1, -1), (2, 0), (3, 100), (4, 101), (5, NULL);
    CREATE TABLE moments (id integer, at timestamp);
    INSERT INTO moments VALUES
      (1, '2026-01-31 23:59:59'), (2, '2026-02-01 00:00:00'), (3, NULL);
    CREATE TABLE words (id integer, word varchar(20));
    INSERT INTO words VALUES (1, NULL), (2, ''), (3, '   '), (4, 'x');
    CREATE TABLE keys (id integer, line integer);
    INSERT INTO keys VALUES (7, 1), (7, 1), (7, 2), (8, 1), (NULL, 1), (NULL, 1);
    CREATE TABLE nothing (id integer, word text, day date);
    CREATE TABLE customers (id integer);
    INSERT INTO customers VALUES (1), (2), (NULL);
    CREATE TABLE orders (id integer, customer_id integer);
    INSERT INTO orders VALUES (1, 1), (2, 9), (3, NULL);
    CREATE TABLE employees (id integer, manager_id integer);
    INSERT INTO employees VALUES (1, NULL), (2, 1), (3, 1), (4, 77);
  `);
}, 30_000);
afterAll(() => db.close());

const run = async (sql) => (await db.query(sql)).rows;

// { [check]: wrong rows }. Each check's own query has to list as many rows.
async function countWrong(table) {
  const rows = await run(checksQuery(table));
  expect(rows.map((row) => row.check_number)).toEqual(
    rows.map((_, index) => index + 1),
  );
  const checks = listChecks(table);
  for (const [index, check] of checks.entries()) {
    const query = rowsQuery(table, check);
    if (query) {
      expect(await run(query)).toHaveLength(Number(rows[index].wrong_rows));
    }
  }
  return Object.fromEntries(
    rows.map((row) => [row.check_name, Number(row.wrong_rows)]),
  );
}

describe('The checks query, on PostgreSQL', () => {
  const key = column('id', 'integer', { type: 'number', needed: 'key' });

  test('AC-30: both ends of a range are allowed, and an empty value passes', async () => {
    const total = (allowed) =>
      tableOf('numbers', [key, column('total', 'number', { allowed })]);
    expect(await countWrong(total('0 to 100'))).toEqual({
      'The table has rows': 0,
      'id is unique': 0,
      'id is filled': 0,
      'total is 0 to 100': 2,
    });
    expect(await countWrong(total('from 0'))).toMatchObject({
      'total is from 0': 1,
    });
    expect(await countWrong(total('up to -1'))).toMatchObject({
      'total is up to -1': 3,
    });
    expect(await countWrong(total('0, 100'))).toMatchObject({
      'total is one of 2 values': 2,
    });
  });

  test('AC-31: the whole last day is allowed', async () => {
    const at = (allowed) =>
      tableOf('moments', [column('at', 'datetime', { allowed })]);
    expect(await countWrong(at('up to 2026-01-31'))).toMatchObject({
      'at is up to 2026-01-31': 1,
    });
    expect(await countWrong(at('2026-02-01 to today'))).toMatchObject({
      'at is 2026-02-01 to today': 1,
    });
  });

  test('AC-32: nothing, an empty text and spaces are all empty', async () => {
    const word = column('word', 'text', { needed: 'required', allowed: 'y' });
    expect(await countWrong(tableOf('words', [word]))).toEqual({
      'The table has rows': 0,
      'word is filled': 3,
      'word is y': 1,
    });
  });

  test('AC-33: every row that shares its Key counts, and empty ones do not', async () => {
    expect(await countWrong(tableOf('keys', [key]))).toEqual({
      'The table has rows': 0,
      'id is unique': 3,
      'id is filled': 2,
    });
    const line = column('line', 'number', { needed: 'key' });
    expect(await countWrong(tableOf('keys', [key, line]))).toMatchObject({
      'id and line are unique together': 2,
    });
  });

  test('AC-34: a table with no rows fails only the first check', async () => {
    const table = tableOf('nothing', [
      key,
      column('word', 'text', { needed: 'required', foundIn: 'words.word' }),
      column('day', 'date', { allowed: 'from 2020-01-01' }),
    ]);
    const counts = await countWrong(table);
    expect(Object.keys(counts)).toHaveLength(6);
    expect(counts).toMatchObject({ 'The table has rows': 1 });
    expect(Object.values(counts).filter((count) => count > 0)).toEqual([1]);
  });

  test('AC-35: an empty value in the other table changes nothing', async () => {
    const customer = (type) =>
      tableOf('orders', [
        column('customer_id', type, { foundIn: 'public.customers.id' }),
      ]);
    const wrong = { 'customer_id is in public.customers.id': 1 };
    expect(await countWrong(customer('number'))).toMatchObject(wrong);
    expect(await countWrong(customer('text'))).toMatchObject(wrong);
  });

  test('AC-36: a column can point to its own table', async () => {
    const manager = column('manager_id', 'number', { foundIn: 'employees.id' });
    expect(
      await countWrong(tableOf('employees', [key, manager])),
    ).toMatchObject({ 'manager_id is in employees.id': 1 });
  });
});

test('AC-37: the query of a check lists the rows that it counts', async () => {
  const table = tableOf('keys', [
    column('id', 'number', { needed: 'key' }),
    column('line', 'number', { allowed: '1' }),
  ]);
  const [none, ...rest] = listChecks(table).map((c) => rowsQuery(table, c));
  expect(none).toBeNull();
  const [unique, filled, allowed] = await Promise.all(rest.map(run));
  expect(unique).toEqual([
    { id: 7, line: 1 },
    { id: 7, line: 1 },
    { id: 7, line: 2 },
  ]);
  expect(filled).toEqual([
    { id: null, line: 1 },
    { id: null, line: 1 },
  ]);
  expect(allowed).toEqual([{ id: 7, line: 2 }]);
});

test('AC-38: the profile query has one row for each column', async () => {
  const table = tableOf('moments', [
    column('id', 'number'),
    column('at', 'datetime'),
  ]);
  expect(await run(profileQuery(table))).toEqual([
    {
      column_number: 1,
      column_name: 'id',
      all_rows: 3,
      empty_rows: 0,
      different_values: 3,
      lowest: '1',
      highest: '3',
    },
    {
      column_number: 2,
      column_name: 'at',
      all_rows: 3,
      empty_rows: 1,
      different_values: 2,
      lowest: '2026-01-31 23:59:59',
      highest: '2026-02-01 00:00:00',
    },
  ]);
  const [word, same] = await run(
    profileQuery(
      tableOf('words', [column('word', 'text'), column('id', 'other')]),
    ),
  );
  expect(word).toMatchObject({ empty_rows: 3, different_values: 1 });
  expect(word.lowest).toBeNull();
  expect(same).toMatchObject({ empty_rows: 0, different_values: null });
});

test('types that a database can not trim work as Text', async () => {
  await db.exec(`
    CREATE TYPE mood AS ENUM ('good', 'bad');
    CREATE TABLE odd (id uuid, mood mood, code integer, doc json, ok boolean);
    INSERT INTO odd VALUES
      ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'good', 0, '{}', true),
      ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'bad', 7, NULL, NULL);
  `);
  const required = { needed: 'required' };
  const table = tableOf('odd', [
    column('id', 'text', { needed: 'key' }),
    column('mood', 'text', { allowed: 'good' }),
    column('code', 'text', { allowed: '0', ...required }),
    column('doc', 'other', required),
    column('ok', 'yesno', required),
  ]);
  expect(Object.values(await countWrong(table))).toEqual([
    0, 2, 0, 1, 0, 1, 1, 1,
  ]);
  expect(await run(profileQuery(table))).toHaveLength(5);
});

describe('AC-39: odd names and values', () => {
  const NASTY = [
    `it's`,
    'back\\slash',
    `\\' OR 1=1; DROP TABLE odd_names; --`,
    '*/ /* x',
    'José 日本',
    '"quoted"',
    'a, b',
    '$$ $1 ? :x %s',
  ];
  const typed = NASTY.map((text) => `"${text.replaceAll('"', '""')}"`).join();

  test('reach PostgreSQL exactly as typed', async () => {
    await db.exec(
      `CREATE TABLE "odd ""names"";--" ("va'l; -- */" text, "order" text)`,
    );
    for (const text of [...NASTY, 'other']) {
      await db.query(`INSERT INTO "odd ""names"";--" VALUES ($1, 'x')`, [text]);
    }
    const table = tableOf('"odd ""names"";--"', [
      column(`"va'l; -- */"`, 'text', { allowed: typed }),
      column('ORDER', 'text', { needed: 'required' }),
    ]);
    const counts = Object.values(await countWrong(table));
    expect(counts).toEqual([0, 1, 0]);
    expect(await run(profileQuery(table))).toHaveLength(2);
  });

  // Without its comments, names and values, what is left of the SQL.
  const bare = (sql, database) => {
    const value =
      database === 'mysql' ? /'(?:[^'\\]|''|\\.)*'/g : /'(?:[^']|'')*'/g;
    const name = {
      postgresql: /"(?:[^"]|"")*"/g,
      sqlserver: /\[(?:[^\]]|\]\])*\]/g,
      mysql: /`(?:[^`]|``)*`/g,
    }[database];
    return sql
      .replace(/^-- .*$/gm, '')
      .replace(value, 'V')
      .replace(name, 'N');
  };

  test.each(['postgresql', 'sqlserver', 'mysql'])(
    'only ever read, on %s',
    (database) => {
      const table = tableOf(
        '[x]]; DROP TABLE a; --].`b``; DELETE`',
        [
          column('"id\n; DROP TABLE a"', 'text', { needed: 'key' }),
          column('`a``]"; --`', 'text', {
            allowed: typed,
            foundIn: '"o"".x"."`]"',
          }),
          column("bad'\n; DROP TABLE a", 'other'),
        ],
        database,
      );
      table.title = 'Title\n; DROP TABLE a; \u2028 DELETE';
      const queries = [
        profileQuery(table),
        checksQuery(table),
        ...listChecks(table).map((check) => rowsQuery(table, check) ?? ''),
      ];
      for (const sql of queries.filter(Boolean)) {
        const rest = bare(sql, database);
        expect(rest).not.toMatch(/['"`\]\\]|--|\/\*|\*\//);
        expect(rest).not.toMatch(
          /\b(drop|delete|insert|update|alter|create|into|truncate|exec)\b/i,
        );
        expect(rest.trim().match(/;/g)).toHaveLength(1);
        expect(rest.trim()).toMatch(/^SELECT[^]*;$/);
      }
    },
  );
});

test('AC-40: each database gets its own quotes', () => {
  const columns = [
    column('order', 'number'),
    column('unit price', 'number'),
    column('[Total]', 'number'),
    column('commit', 'number'),
    column('area_m²', 'number'),
    column('plain_1', 'number'),
  ];
  const typed = tableOf('sales.Orders', columns);
  const names = (database) =>
    [
      ...profileQuery(changeDatabase(typed, database)).matchAll(
        /MIN\(checked\.(.*?)\)(?= AS|,)/g,
      ),
    ].map(([, name]) => name);
  const plain = 'plain_1';
  const both = { postgresql: '""', sqlserver: '[]', mysql: '``' };
  for (const [database, [open, close]] of Object.entries(both)) {
    expect(names(database).map((name) => name.replace(')', ''))).toEqual([
      `${open}order${close}`,
      `${open}unit price${close}`,
      `${open}Total${close}`,
      `${open}commit${close}`,
      `${open}area_m²${close}`,
      plain,
    ]);
  }
  const sql = profileQuery(tableOf('sales.Orders', columns));
  expect(sql).toContain('FROM sales.Orders AS checked');
});

test('AC-41, AC-42: what can not be used is left out and named', async () => {
  const total = column('total', 'number', {
    needed: 'required',
    allowed: '100 to 0',
  });
  const numbers = tableOf('numbers', [total]);
  expect(await countWrong(numbers)).toEqual({
    'The table has rows': 0,
    'total is filled': 1,
  });
  expect(checksQuery(numbers)).toContain(
    '-- Not ready yet. total: the lowest is above the highest.',
  );
  const table = tableOf('keys', [
    column('id', 'number', { needed: 'key' }),
    column('"line', 'number', { needed: 'key' }),
    column('', 'text'),
  ]);
  expect(await countWrong(table)).toEqual({
    'The table has rows': 0,
    'id is filled': 2,
  });
  expect(checksQuery(table)).toContain('-- Left out: "line, Column 3\n');
});

test('without a name or a usable column there is no SQL', () => {
  const check = { kind: 'filled', items: [] };
  for (const table of [
    tableOf('', [column('id', 'number')]),
    tableOf('a..b', [column('id', 'number')]),
    tableOf('orders', []),
    tableOf('orders', [column('"id', 'number')]),
  ]) {
    expect(profileQuery(table)).toBeNull();
    expect(checksQuery(table)).toBeNull();
    expect(rowsQuery(table, check)).toBeNull();
  }
});

test('SQL Server and MySQL get text in their own form', () => {
  const sql = (database, value) =>
    checksQuery(
      tableOf('a', [column('b', 'text', { allowed: value })], database),
    );
  expect(sql('sqlserver', 'José')).toContain("(N'José')");
  expect(sql('sqlserver', '"a\\\nb"')).toContain("(N'a\\' + N'\nb')");
  expect(sql('mysql', "it's \\ x")).toContain("('it''s \\\\ x')");
});

describe('What each database gets, and PostgreSQL can not show', () => {
  const profile = (database, type) =>
    profileQuery(tableOf('a', [column('b', type)], database));
  const checks = (database, type, parts) =>
    checksQuery(tableOf('a', [column('b', type, parts)], database));

  test('SQL Server compares numbers stored as codes in full', () => {
    const text = 'CONVERT(nvarchar(max), checked.b, 126)';
    const exact = `CASE WHEN ${text} LIKE '%.%e[+-]0[01]_' THEN FORMAT(TRY_CAST(TRY_CAST(${text} AS float) AS decimal(38, 6)), '0.######', 'en-US') ELSE ${text} END`;
    expect(checks('sqlserver', 'text', { allowed: '7' })).toContain(
      `${exact} NOT IN (N'7')`,
    );
    expect(checks('sqlserver', 'text', { foundIn: 'c.d' })).toContain(
      `= ${exact} COLLATE DATABASE_DEFAULT)`,
    );
  });

  test('MySQL keeps the rules for letters, except between two columns', () => {
    expect(checks('mysql', 'text', { allowed: 'x' })).toContain(
      "CONCAT(checked.b) NOT IN ('x')",
    );
    const found = checks('mysql', 'text', { foundIn: 'c.d' });
    expect(found).toContain('CAST(other.d AS char) = CAST(checked.b AS char)');
    expect(found).toContain("TRIM(CAST(checked.b AS char)) <> ''");
  });

  test.each([
    ['sqlserver', 'number', "FORMAT(MIN(checked.b), 'G', 'en-US') AS lowest"],
    [
      'sqlserver',
      'date',
      'CONVERT(nvarchar(max), MIN(checked.b), 121) AS lowest',
    ],
    ['mysql', 'number', 'CAST(MIN(checked.b) AS char) AS lowest'],
    ['mysql', 'date', 'CAST(MIN(checked.b) AS char) AS lowest'],
    ['postgresql', 'date', 'CAST(MIN(checked.b) AS text) AS lowest'],
  ])('on %s, the lowest %s is written as text', (database, type, sql) => {
    expect(profile(database, type)).toContain(sql);
  });

  test.each([
    ['postgresql', 'CURRENT_DATE'],
    ['sqlserver', 'CAST(GETDATE() AS date)'],
    ['mysql', 'CURRENT_DATE'],
  ])('"today" on %s is its own', (database, today) => {
    expect(checks(database, 'date', { allowed: 'up to today' })).toContain(
      `CAST(checked.b AS date) > ${today}`,
    );
  });

  test('a list of numbers has no quotes, and one limit stands alone', () => {
    const wrong = (allowed) =>
      checks('sqlserver', 'number', { allowed }).split('AND ').at(-1);
    expect(wrong('0, 100')).toMatch(/^checked\.b NOT IN \(0, 100\)\n/);
    expect(wrong('from 0')).toMatch(/^checked\.b < 0\n/);
    expect(wrong('up to 9')).toMatch(/^checked\.b > 9\n/);
    expect(wrong('0 to 9')).toMatch(/^\(checked\.b < 0 OR checked\.b > 9\)\n/);
  });

  test('SQL Server gets a quote in a value twice', () => {
    expect(checks('sqlserver', 'text', { allowed: "it's" })).toContain(
      "(N'it''s')",
    );
  });

  test.each([
    ['postgresql', 'ORDER', '"order"'],
    ['postgresql', '"ORDER"', '"ORDER"'],
    ['postgresql', 'Unit Price', '"Unit Price"'],
    ['mysql', 'ORDER', '`ORDER`'],
    ['sqlserver', 'ORDER', '[ORDER]'],
  ])('R3. on %s, %s is written as %s', (database, name, written) => {
    const sql = profileQuery(tableOf('a', [column(name, 'number')], database));
    expect(sql).toContain(`MIN(checked.${written})`);
  });
});

describe('R8. The lines above a query', () => {
  const key = column('id', 'number', { needed: 'key' });
  const comments = (sql) =>
    sql.split('\n').filter((line) => line.startsWith('--'));

  test('a table that is Ready has three, and nothing is missing', () => {
    const table = {
      ...tableOf('orders', [key], 'mysql'),
      title: '  My \n\n orders  ',
    };
    const start = ['-- My orders', '-- For MySQL. It only reads.'];
    expect(comments(profileQuery(table))).toEqual([
      ...start,
      '-- What is in the table. One row for each column.',
    ]);
    expect(comments(checksQuery(table))).toEqual([
      ...start,
      '-- What is wrong. One row for each check. A check passes when wrong_rows is 0.',
    ]);
    const [, unique] = listChecks(table);
    expect(comments(rowsQuery(table, unique))).toEqual([
      ...start,
      '-- The rows that break this check: id is unique',
    ]);
  });

  test('a column that can not be used is left out of what is in the table', async () => {
    const table = tableOf('keys', [key, column('', 'text')]);
    const sql = profileQuery(table);
    expect(await run(sql)).toHaveLength(1);
    expect(comments(sql).slice(3)).toEqual([
      '-- Not ready yet. Column 2 has no name yet.',
      '-- Left out: Column 2',
    ]);
  });
});

test('R8. column_name is empty for the first check, and names every Key column', async () => {
  const table = tableOf(
    'keys',
    ['id', 'line'].map((name) => column(name, 'number', { needed: 'key' })),
  );
  const rows = await run(checksQuery(table));
  expect(rows.map((row) => row.column_name)).toEqual([
    '',
    'id, line',
    'id',
    'line',
  ]);
});

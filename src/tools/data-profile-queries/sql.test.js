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

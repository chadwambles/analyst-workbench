import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { changeDatabase, listChecks } from '../data-profile-queries/logic.js';
import {
  checksQuery,
  profileQuery,
  rowsQuery,
} from '../data-profile-queries/sql.js';
import { allSql } from '../join-checker/sql.js';
import { findingsOf, openOf } from './check.js';
import { EVERY, queryOf } from './testQuery.js';

// [[line, id]] of what is found.
const found = (sql, database = 'postgresql') =>
  findingsOf(queryOf(sql, { database })).map(({ line, id }) => [line, id]);

const READING = ['open', 'closed', 'nosql'];

describe('R8: reading it', () => {
  test.each([
    ['nothing', ''],
    ['only spaces', '   \n\n  '],
    ['a query without a trap', 'SELECT id\nFROM orders\nWHERE id = 5;'],
  ])('%s has no findings', (_, sql) => {
    expect(found(sql)).toEqual([]);
  });

  test.each([
    [
      'a quote',
      'postgresql',
      "SELECT id\nFROM orders\nWHERE city = 'Paris\nAND paid_on = NULL",
      [[3, 'open']],
    ],
    [
      'a comment',
      'postgresql',
      'SELECT id\nFROM orders\n\n/* only the\nnew ones\nWHERE paid_on = NULL',
      [[4, 'open']],
    ],
    [
      'a name in quotes',
      'postgresql',
      'SELECT id\nFROM "old orders\nWHERE paid_on = NULL',
      [[2, 'open']],
    ],
    [
      'a bracket',
      'postgresql',
      'SELECT id\nFROM orders\nWHERE id IN (\n  SELECT order_id\n  FROM payments',
      [[3, 'open']],
    ],
    [
      'the outer one of two brackets',
      'postgresql',
      'SELECT COALESCE(\n  (total),\n  0\nFROM orders',
      [[1, 'open']],
    ],
    [
      'a bracket with its other half in a text',
      'postgresql',
      "SELECT id\nFROM orders\nWHERE id IN (1, 2 -- )\nAND city = ')'",
      [[3, 'open']],
    ],
    [
      'a closing bracket too many',
      'postgresql',
      'SELECT id\nFROM orders\nWHERE total > 5)',
      [[3, 'closed']],
    ],
    [
      'in MySQL, a quote behind a backslash',
      'mysql',
      "SELECT id\nFROM files\nWHERE folder = 'C:\\'",
      [[3, 'open']],
    ],
  ])(
    'AC-11: %s that has no other half is found on its line',
    (_, database, sql, all) => {
      expect(found(sql, database)).toEqual(all);
    },
  );

  test('AC-11: what comes before an open quote is still checked', () => {
    expect(
      found("SELECT *\nFROM orders\nWHERE city = 'Paris\nAND paid_on = NULL"),
    ).toEqual([
      [1, 'star'],
      [3, 'open'],
    ]);
  });

  test.each([
    ['postgresql', "SELECT 'it''s (here' AS note"],
    ['postgresql', "SELECT id FROM files WHERE folder = 'C:\\'"],
    ['postgresql', "SELECT $$it's (one\nof them$$ AS note"],
    ['postgresql', "SELECT id -- don't (ask\nFROM orders"],
    ['postgresql', "SELECT id /* don't\n(ask */ FROM orders"],
    ['postgresql', 'SELECT id FROM "the (old\'s"'],
    ['mysql', "SELECT id FROM people WHERE name = 'O\\'Neil'"],
    ['mysql', 'SELECT id FROM people WHERE name = "O\'Neil (old"'],
    ['mysql', "SELECT id # don't (ask\nFROM orders"],
    ['mysql', "SELECT id FROM `the (old's`"],
    ['sqlserver', "SELECT id FROM [the (old's]"],
    ['sqlserver', "SELECT id FROM files WHERE folder = 'C:\\'"],
  ])('in %s everything is closed in %j', (database, sql) => {
    expect(found(sql, database)).toEqual([]);
  });

  test.each([
    ['a letter', 'Dear team,\nhere are the numbers of May', 1],
    ['empty lines first', '\n  \nhello\nyou', 3],
    ['another kind of SQL', 'CREATE TABLE orders (id integer)', 1],
    ['the word only in a text', "'SELECT'", 1],
    ['a word that has it in it', 'the selected orders were updated', 1],
  ])('AC-12: %s is not SQL, on the first line with words', (_, text, line) => {
    expect(found(text)).toEqual([[line, 'nosql']]);
  });

  test.each([
    'select 1',
    'INSERT INTO a (id) VALUES (1)',
    'UPDATE a SET id = 1 WHERE id = 2',
    'delete from a where id = 2',
    'MERGE INTO a USING b ON a.id = b.id WHEN MATCHED THEN DO NOTHING',
    'With a as (',
  ])('%j is SQL', (sql) => {
    expect(found(sql).map(([, id]) => id)).not.toContain('nosql');
  });
});

describe('R9: what findingsOf gives', () => {
  test('AC-21: each statement has its own trap, with the words of R9 and R10', () => {
    const query = queryOf(EVERY.map(({ sql }) => sql).join('\n'));
    expect(findingsOf(query)).toEqual(
      EVERY.map(({ id, name, why, check }, index) => ({
        line: index + 1,
        id,
        name,
        why,
        check,
      })),
    );
  });

  test('on a line they are in the order of the table', () => {
    // 3: = NULL, 7: AND and OR, 13: SELECT *.
    expect(found('SELECT * FROM a WHERE b = 1 OR c = 2 AND d = NULL')).toEqual([
      [1, 'null'],
      [1, 'andor'],
      [1, 'star'],
    ]);
  });

  test('the same trap on the same line counts once', () => {
    expect(
      found('SELECT id FROM a WHERE b = NULL AND c = NULL\nAND d = NULL'),
    ).toEqual([
      [1, 'null'],
      [2, 'null'],
    ]);
  });

  test('AC-9: each statement is checked by itself', () => {
    expect(
      found(
        'DELETE FROM carts;\nSELECT id FROM orders WHERE id = 5;\nSELECT id FROM orders LIMIT 5;\nSELECT id FROM orders ORDER BY id;',
      ),
    ).toEqual([
      [1, 'nowhere'],
      [3, 'limit'],
    ]);
  });

  test('openOf leaves out every finding on a line with a reason', () => {
    const query = queryOf(
      'SELECT * FROM a WHERE b = NULL\nLIMIT 5;\nDELETE FROM carts;',
      { whys: { 1: 'Only a look', 2: '   ' } },
    );
    expect(findingsOf(query)).toHaveLength(4);
    expect(openOf(query).map(({ line, id }) => [line, id])).toEqual([
      [2, 'limit'],
      [3, 'nowhere'],
    ]);
  });
});

describe('AC-10: words in a comment, a text or a name are never flagged', () => {
  const WORDS =
    'DELETE FROM a; SELECT * FROM a, b WHERE c = NULL OR d / e AND f UNION SELECT 1 LIMIT 5';
  test.each([
    ['postgresql', `SELECT id -- ${WORDS}\nFROM orders`],
    ['postgresql', `SELECT id /* ${WORDS}\n${WORDS} */\nFROM orders`],
    ['postgresql', `SELECT '${WORDS}' AS note\nFROM orders`],
    ['postgresql', `SELECT 'it''s ${WORDS}' AS note\nFROM orders`],
    ['postgresql', `SELECT $$${WORDS}$$ AS note\nFROM orders`],
    ['postgresql', `SELECT "${WORDS}"\nFROM orders`],
    ['mysql', `SELECT id # ${WORDS}\nFROM orders`],
    ['mysql', `SELECT "${WORDS}" AS note\nFROM orders`],
    ['mysql', `SELECT \`${WORDS}\`\nFROM orders`],
    ['sqlserver', `SELECT [${WORDS}]\nFROM orders`],
  ])('in %s: %j', (database, sql) => {
    expect(found(sql, database)).toEqual([]);
  });

  test('what comes after them on the line is', () => {
    expect(
      found("SELECT id FROM a WHERE b = '-- c' AND /* d */ e = NULL"),
    ).toEqual([[1, 'null']]);
  });

  test('"#" only starts a comment in MySQL', () => {
    const sql = 'SELECT id FROM #orders WHERE paid_on = NULL';
    expect(found(sql, 'sqlserver')).toEqual([[1, 'null']]);
    expect(found(sql, 'mysql')).toEqual([]);
  });
});

describe("AC-22: this site's own SQL is never open or not SQL", () => {
  const samplesOf = (tool) =>
    JSON.parse(
      readFileSync(new URL(`../${tool}/sample.json`, import.meta.url), 'utf8'),
    );
  const strange = (sql, database) =>
    found(sql, database).filter(([, id]) => READING.includes(id));

  test.each(['postgresql', 'sqlserver', 'mysql'])('in %s', (database) => {
    const { tables } = samplesOf('data-profile-queries');
    const { joins } = samplesOf('join-checker');
    const written = [
      ...tables
        .map((table) => changeDatabase(table, database))
        .flatMap((table) => [
          profileQuery(table),
          checksQuery(table),
          ...listChecks(table).map((check) => rowsQuery(table, check)),
        ]),
      ...joins.map((join) => allSql({ ...join, database })),
    ].filter(Boolean);
    expect(written.length).toBeGreaterThan(20);
    for (const sql of written) {
      expect(strange(sql, database), sql).toEqual([]);
    }
  });
});

describe('R9: queries that look like a trap, and traps that look like none', () => {
  const NOTHING = [];
  test.each([
    [
      'a script that sets something first',
      'sqlserver',
      'SET NOCOUNT ON\nDELETE FROM orders',
      [[2, 'nowhere']],
    ],
    [
      'a script with USE and GO',
      'sqlserver',
      'USE shop\nGO\nDELETE FROM orders',
      [[3, 'nowhere']],
    ],
    [
      'SET, and then an UPDATE that gives NULL',
      'sqlserver',
      'SET NOCOUNT ON\nUPDATE t SET a = NULL WHERE id = 5',
      NOTHING,
    ],
    [
      'a date range before UNION ALL',
      'postgresql',
      "SELECT id FROM a WHERE d BETWEEN '2027-05-01' AND '2027-05-31'\nUNION ALL\nSELECT id FROM b",
      [[1, 'lastday']],
    ],
    [
      'divided by a sum of numbers',
      'postgresql',
      'SELECT seconds / (60 * 60) FROM calls',
      NOTHING,
    ],
    [
      'divided by a CASE',
      'postgresql',
      'SELECT total / CASE WHEN q = 0 THEN NULL ELSE q END FROM orders',
      NOTHING,
    ],
    [
      'DECLARE with NULL',
      'sqlserver',
      'DECLARE @day date = NULL\nSELECT id FROM orders',
      NOTHING,
    ],
    [
      'ON DUPLICATE KEY UPDATE',
      'mysql',
      'INSERT INTO t (id, a) VALUES (1, 2) ON DUPLICATE KEY UPDATE a = NULL',
      NOTHING,
    ],
    [
      'a name for NULL in SQL Server',
      'sqlserver',
      'SELECT total = NULL FROM orders',
      NOTHING,
    ],
    [
      'WHERE inside an UPDATE',
      'postgresql',
      'UPDATE t SET a = 1 WHERE b = NULL',
      [[1, 'null']],
    ],
    [
      'two conditions, one of them IS NULL',
      'postgresql',
      "SELECT o.id FROM o LEFT JOIN p ON p.id = o.id\nWHERE p.status = 'paid' AND p.gone_on IS NULL",
      [[2, 'leftjoin']],
    ],
    [
      'an OR that lets rows without a match through',
      'postgresql',
      "SELECT o.id FROM o LEFT JOIN p ON p.id = o.id\nWHERE o.total > 5 OR p.status = 'paid'",
      NOTHING,
    ],
    [
      'an OR with IS NULL',
      'postgresql',
      "SELECT o.id FROM o LEFT JOIN p ON p.id = o.id\nWHERE (p.status = 'paid' OR p.id IS NULL)",
      NOTHING,
    ],
    [
      'LEFT(...) in ON',
      'postgresql',
      'SELECT a.id FROM a JOIN b ON LEFT(a.x, 3) = b.x\nJOIN d ON d.id = a.id WHERE d.y = 1',
      NOTHING,
    ],
    [
      'SELECT * from a name of WITH',
      'postgresql',
      'WITH x AS (SELECT id FROM orders)\nSELECT * FROM x',
      NOTHING,
    ],
    [
      'a DELETE in a procedure',
      'sqlserver',
      'CREATE PROCEDURE dbo.p\nAS\nBEGIN\n  DELETE FROM t;\nEND',
      [[4, 'nowhere']],
    ],
    [
      'a DELETE right behind AS',
      'sqlserver',
      'CREATE PROC p AS\nDELETE FROM t',
      [[2, 'nowhere']],
    ],
    [
      'a DELETE behind IF',
      'sqlserver',
      'IF @x = 1 DELETE FROM t',
      [[1, 'nowhere']],
    ],
    [
      'an UPDATE behind CREATE TABLE',
      'sqlserver',
      'CREATE TABLE #t (id int)\nUPDATE b SET a = 1',
      [[2, 'nowhere']],
    ],
    [
      'ON DELETE in CREATE TABLE',
      'postgresql',
      'CREATE TABLE a (id int)\nON DELETE CASCADE;\nSELECT id FROM a',
      NOTHING,
    ],
    [
      'MERGE with an UPDATE',
      'sqlserver',
      'MERGE INTO a USING b ON a.id = b.id\nWHEN MATCHED THEN\nUPDATE SET a.x = b.x;',
      NOTHING,
    ],
    [
      'EXPLAIN ANALYZE, which does it',
      'postgresql',
      'EXPLAIN ANALYZE DELETE FROM t',
      [[1, 'nowhere']],
    ],
    [
      'EXPLAIN (ANALYZE)',
      'postgresql',
      'EXPLAIN (ANALYZE) DELETE FROM t',
      [[1, 'nowhere']],
    ],
    [
      'EXPLAIN, which only looks',
      'postgresql',
      'EXPLAIN DELETE FROM t',
      NOTHING,
    ],
    [
      'SELECT * INTO',
      'sqlserver',
      'SELECT *\nINTO #t FROM dbo.orders',
      [[1, 'star']],
    ],
    [
      'a table with its schema',
      'sqlserver',
      "SELECT c.id FROM c LEFT JOIN dbo.orders ON c.id = dbo.orders.c_id\nWHERE dbo.orders.status = 'paid'",
      [[2, 'leftjoin']],
    ],
    [
      'an UPDATE with a left join',
      'sqlserver',
      "UPDATE c SET a = 1 FROM c LEFT JOIN o ON o.c_id = c.id\nWHERE o.status = 'paid'",
      [[2, 'leftjoin']],
    ],
    [
      'IS DISTINCT FROM',
      'postgresql',
      "SELECT c.id FROM c LEFT JOIN o ON o.c_id = c.id\nWHERE o.status IS DISTINCT FROM 'gone'",
      NOTHING,
    ],
    [
      'a division in IF',
      'mysql',
      'SELECT IF(visits = 0, 0, orders / visits) FROM days',
      NOTHING,
    ],
    [
      'a division in IIF',
      'sqlserver',
      'SELECT IIF(visits = 0, 0, orders / visits) FROM days',
      NOTHING,
    ],
    [
      'DATE_TRUNC in a range',
      'postgresql',
      "SELECT id FROM a WHERE DATE_TRUNC('day', d) BETWEEN '2027-05-01' AND '2027-05-31'",
      NOTHING,
    ],
    ['LIMIT ALL', 'postgresql', 'SELECT id FROM a LIMIT ALL', NOTHING],
    [
      'NOT in front of the column',
      'postgresql',
      'SELECT id FROM a WHERE NOT a.id IN (SELECT b_id FROM b)',
      [[1, 'notin']],
    ],
    [
      'NOT in front of something else',
      'postgresql',
      'SELECT id FROM a WHERE NOT done AND id IN (SELECT b_id FROM b)',
      NOTHING,
    ],
    [
      'SELECT * inside WITH',
      'postgresql',
      'WITH x AS (SELECT * FROM orders)\nSELECT id FROM x',
      [[1, 'star']],
    ],
  ])('%s', (_, database, sql, expected) => {
    expect(found(sql, database)).toEqual(expected);
  });
});

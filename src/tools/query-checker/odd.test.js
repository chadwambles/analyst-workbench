import { describe, expect, test } from 'vitest';
import { findingsOf } from './check.js';
import { queryOf } from './testQuery.js';

// Short queries that look alike, where one has a trap and the other has none.
const PG = 'postgresql';
const MS = 'sqlserver';
const MY = 'mysql';
const RANGE = "BETWEEN '2027-05-01' AND '2027-05-31'";
const range = (value) => `SELECT id FROM t WHERE ${value} ${RANGE}`;
const upTo = (value) =>
  `SELECT id FROM t WHERE d BETWEEN '2027-05-01' AND ${value}`;
const share = (sql) => `SELECT ${sql} FROM t`;
const where = (sql) => `SELECT id FROM t WHERE ${sql}`;
const left = (sql, join = 'LEFT JOIN o ON o.id = c.id') =>
  `SELECT c.id FROM c ${join} WHERE ${sql}`;
const from = (sql) => `SELECT a.id FROM ${sql}`;

// [database, query, 'line id' of each finding, or nothing].
const check = (name, cases) =>
  describe(name, () => {
    test.each(cases)('%s: %s', (database, sql, ...expected) => {
      const found = findingsOf(queryOf(sql, { database }));
      expect(found.map(({ line, id }) => `${line} ${id}`)).toEqual(expected);
    });
  });

check('4. The last day of a range', [
  [PG, range('d'), '1 lastday'],
  [PG, range('d NOT'), '1 lastday'],
  [PG, range('d::date')],
  [PG, range('d::date NOT')],
  [PG, range('d::timestamp'), '1 lastday'],
  [PG, range('DATE(d)')],
  [PG, range('DATE(d) NOT')],
  [PG, range('TRUNC(d)')],
  [PG, range("DATE_TRUNC('day', d)")],
  [PG, range("TO_DATE(d, 'YYYY')")],
  [PG, range('CAST(d AS date)')],
  [PG, range('CAST(d AS timestamp)'), '1 lastday'],
  [PG, range('LOWER(d)'), '1 lastday'],
  [MS, range('CONVERT(date, d)')],
  [MS, range('TRY_CONVERT(date, d)')],
  [MS, range('TRY_CAST(d AS date)')],
  [MS, range('CONVERT(datetime, d)'), '1 lastday'],
  [PG, upTo("DATE '2027-05-31'"), '1 lastday'],
  [PG, upTo("'2027-05-31'::date"), '1 lastday'],
  [PG, upTo("CAST('2027-05-31' AS date)"), '1 lastday'],
  [PG, upTo('CAST(day AS date)')],
  [PG, upTo("'2027-05-31 23:59:59'")],
  [PG, upTo("LOWER('2027-05-31')")],
  [PG, upTo('20270531')],
  [PG, upTo("'20270531'"), '1 lastday'],
  [PG, upTo("'2027/05/31'"), '1 lastday'],
  [PG, upTo("'31/05/2027'"), '1 lastday'],
  [PG, upTo("'5.31.2027'"), '1 lastday'],
  [PG, upTo("' 2027-05-31 '"), '1 lastday'],
  [PG, upTo("'May 31'")],
  [PG, upTo('day')],
  [PG, `${range('d')} AND id = 5`, '1 lastday'],
  [PG, `${range('d')} OR id = 5`, '1 lastday'],
  [PG, `${range('d')} GROUP BY id`, '1 lastday'],
  [PG, `${range('d')}\nEXCEPT SELECT id FROM u`, '1 lastday'],
  [PG, `SELECT d ${RANGE}, id FROM t`, '1 lastday'],
  [PG, `SELECT d ${RANGE} AS is_may FROM t`, '1 lastday'],
  [PG, `SELECT CASE WHEN d ${RANGE} THEN 1 END FROM t`, '1 lastday'],
  [
    PG,
    `SELECT a.id FROM a JOIN b ON b.d ${RANGE} LEFT JOIN c ON c.id = a.id`,
    '1 lastday',
  ],
  [PG, `SELECT id FROM t WHERE\nd\n${RANGE}`, '3 lastday'],
]);

check('Whole numbers that are divided', [
  [PG, share('1 / 2'), '1 whole'],
  [MS, share('1 / 2'), '1 whole'],
  [MY, share('1 / 2')],
  [PG, share('1.0 / 2')],
  [PG, share('1 / 2.0')],
  [PG, share('1e3 / 2')],
  [PG, share('COUNT(*) / 2 AS half'), '1 whole'],
  [MS, share('COUNT_BIG(*) / 2'), '1 whole'],
  [PG, share('amount / 2')],
  [PG, share('amount * 1 / 2')],
  [PG, share('COUNT(*) * 100 / 5'), '1 whole'],
  [PG, share('COUNT(*) * 100.0 / 5')],
  [PG, share('5 % 3 / 2'), '1 whole'],
  [PG, share('amount + 1 / 2'), '1 whole'],
  [PG, share('1 / 2 + amount'), '1 whole'],
  [PG, share('(COUNT(*) + 1) / 2'), '1 whole'],
  [PG, share('(COUNT(*) + amount) / 2')],
  [PG, share('1 / (2 + 3)'), '1 whole'],
  [PG, share('COUNT(*) FILTER (WHERE a = 1) / 10'), '1 whole'],
  [PG, share('COUNT(*) OVER (PARTITION BY a) / 10'), '1 whole'],
  [PG, share('COUNT(*)::int / 10'), '1 whole'],
  [PG, share('COUNT(*)::numeric / 10')],
  [PG, share('SUM(amount) / 10')],
  [PG, share('SUM(CASE WHEN a = 1 THEN 1 ELSE 0 END) / 10'), '1 whole'],
  [PG, share('SUM(CASE WHEN a = 1 THEN 1 ELSE NULL END) / 10'), '1 whole'],
  [PG, share('SUM(CASE WHEN a = 1 THEN 1.0 ELSE 0 END) / 10')],
  [PG, share('SUM(CASE WHEN a = 1 THEN amount ELSE 0 END) / 10')],
  [PG, share('SUM(CASE WHEN a = 1 THEN 1 END + amount) / 10')],
  [PG, share('COUNT(*) / NULLIF(COUNT(id), 0)'), '1 whole'],
  [PG, share('COUNT(*) / NULLIF(amount, 0)')],
  [PG, 'SELECT a FROM t GROUP BY a HAVING 5 > COUNT(*) / 2', '1 whole'],
]);

check('8. Dividing by something that can be 0', [
  [PG, share('a / b'), '1 zero'],
  [PG, share('a / -b'), '1 zero'],
  [PG, share('a / 2')],
  [PG, share('a / 0'), '1 zero'],
  [PG, share('a / -0'), '1 zero'],
  [PG, share('a / (b - c)'), '1 zero'],
  [PG, share('a / (60 * 60)')],
  [PG, share('a / ((60) * 60)')],
  [PG, share('a / (0)'), '1 zero'],
  [PG, share('a / NULLIF(b, 0)')],
  [PG, share('a / (NULLIF(b, 0))')],
  [PG, share('a / (1 * (NULLIF(b, 0)))')],
  [PG, share('a / COALESCE(NULLIF(b, 0), 1)')],
  [PG, share('a / COALESCE(b, 1)'), '1 zero'],
  [PG, share('CASE WHEN b > 0 THEN a / b END')],
  [PG, share('CASE WHEN b > 0 THEN ROUND(a / b, 2) END')],
  [PG, share('a / CASE WHEN b > 0 THEN b ELSE 1 END')],
  [MY, share('IF(b > 0, a / b, 0)')],
  [PG, share('ROUND(a / b, 2)'), '1 zero'],
  [PG, 'SELECT id FROM (SELECT\na / b AS id FROM t) x', '2 zero'],
]);

check('3. NULL behind a sign', [
  [PG, where('a = NULL'), '1 null'],
  [PG, where('a <> NULL'), '1 null'],
  [PG, where('a != NULL'), '1 null'],
  [PG, where('a IS NULL')],
  [PG, where('NOT a = NULL'), '1 null'],
  [PG, where('b = 1 OR a = NULL'), '1 null'],
  [PG, 'SELECT a = NULL FROM t', '1 null'],
  [MS, 'SELECT a = NULL FROM t'],
  [PG, 'SELECT a.id FROM a JOIN b ON a.x = NULL', '1 null'],
  [PG, 'SELECT a FROM t GROUP BY a HAVING MAX(b) = NULL', '1 null'],
  [PG, 'SELECT CASE WHEN a = NULL THEN 1 END FROM t', '1 null'],
  [PG, 'UPDATE t SET a = NULL WHERE id = 1'],
  [PG, 'UPDATE t SET a = NULL, b = NULL\nWHERE c = NULL', '2 null'],
  [MS, 'EXEC send @to = NULL', '1 nosql'],
  [MS, 'IF @a = NULL PRINT 1', '1 nosql', '1 null'],
]);

check('NOT IN with an empty value', [
  [PG, where('a NOT IN (SELECT b FROM u)'), '1 notin'],
  [PG, where('NOT a IN (SELECT b FROM u)'), '1 notin'],
  [PG, where('NOT t.a IN (SELECT b FROM u)'), '1 notin'],
  [PG, where('NOT dbo.t.a IN (SELECT b FROM u)'), '1 notin'],
  [PG, where('a NOT IN (SELECT b FROM u WHERE b IS NOT NULL)')],
  [PG, where('a NOT IN (SELECT b FROM u WHERE (b IS NOT NULL))')],
  [PG, where('a NOT IN (SELECT b FROM u WHERE c IS NULL)'), '1 notin'],
  [PG, where('a IN (SELECT b FROM u)')],
  [PG, where('a NOT IN (1, 2)')],
  [PG, where('a NOT IN (1, NULL)'), '1 notin'],
  [PG, where('a IN (1, NULL)')],
  [PG, where('NOT EXISTS (SELECT 1 FROM u WHERE u.id = t.id)')],
]);

check('7. OR next to AND', [
  [PG, where('a = 1 OR b = 2 AND c = 3'), '1 andor'],
  [PG, where('a = 1 AND b = 2 OR c = 3'), '1 andor'],
  [PG, where('a = 1 OR b BETWEEN 1 AND 3')],
  [PG, where('a = 1 OR b BETWEEN 1 AND 3 AND c = 1'), '1 andor'],
  [PG, where('(a = 1 OR b = 2) AND c = 3')],
  [PG, where('(a = 1 OR b = 2 AND c = 3)'), '1 andor'],
  [PG, where('a = 1 OR (b = 2 AND c = 3)')],
  [PG, 'SELECT a FROM t GROUP BY a HAVING a = 1 OR b = 2 AND c = 3', '1 andor'],
  [
    PG,
    'SELECT CASE WHEN a = 1 OR b = 2 AND c = 3 THEN 1 END FROM t',
    '1 andor',
  ],
  [
    PG,
    'SELECT CASE WHEN a = 1 OR b = 2 THEN 1 WHEN a = 3 AND b = 4 THEN 2 END FROM t',
  ],
  [PG, from('a JOIN b ON a.x = b.x AND a.y = 1\nOR a.z = 2'), '2 andor'],
  [
    PG,
    from('a JOIN b ON a.x = b.x AND a.y = 1\nOR a.z = 2 JOIN c ON c.id = a.id'),
    '2 andor',
  ],
  [PG, from('a JOIN b ON a.x = b.x AND a.y = 1 JOIN c ON c.x = 1 OR c.y = 2')],
  [PG, where('CASE WHEN a = 1 OR b = 2 THEN 1 END = 1 AND c = 3')],
]);

check('5. A left join that WHERE undoes', [
  [PG, left("o.status = 'paid'"), '1 leftjoin'],
  [PG, left("O.status = 'paid'"), '1 leftjoin'],
  [PG, left('o.status IS NULL')],
  [PG, left('o.status IS NOT NULL'), '1 leftjoin'],
  [PG, left("c.status = 'paid'")],
  [PG, left("COALESCE(o.status, 'paid') = 'paid'")],
  [MS, left("ISNULL(o.status, 'paid') = 'paid'")],
  [PG, left("LOWER(o.status) = 'paid'"), '1 leftjoin'],
  [PG, left("o.status = 'paid' OR c.id = 1")],
  [PG, left("o.status = 'paid' OR o.status = 'sent'"), '1 leftjoin'],
  [PG, left('c.id IN (SELECT o.id FROM o)')],
  [
    PG,
    left("o.status = 'paid'", 'LEFT OUTER JOIN o ON o.id = c.id'),
    '1 leftjoin',
  ],
  [
    PG,
    left("x.status = 'paid'", 'LEFT JOIN o AS x ON x.id = c.id'),
    '1 leftjoin',
  ],
  [PG, left("x.status = 'paid'", 'LEFT JOIN o x ON x.id = c.id'), '1 leftjoin'],
  [PG, left('"o".status = 1', 'LEFT JOIN "o" ON "o".id = c.id'), '1 leftjoin'],
  [PG, left("o.status = 'paid'", 'LEFT JOIN o USING (id)'), '1 leftjoin'],
  [PG, left("o.status = 'paid'", 'RIGHT JOIN o ON o.id = c.id')],
  [PG, left("o.status = 'paid'", 'FULL JOIN o ON o.id = c.id')],
  [PG, left("o.status = 'paid'", 'JOIN o ON o.id = c.id')],
  [
    PG,
    left('p.x = 1', 'LEFT JOIN o ON o.id = c.id INNER JOIN p ON p.id = c.id'),
  ],
  [PG, left('p.x = 1', 'LEFT JOIN o ON o.id = c.id JOIN p ON p.id = c.id')],
  [PG, left('p.x = c.x', 'LEFT JOIN o ON o.id = c.id, p')],
  [PG, left("LEFT(c.name, 1) = 'A' AND c.id = 1", 'JOIN o ON o.id = c.id')],
  [
    PG,
    left('x.a = 1', 'LEFT JOIN LATERAL (SELECT 1 AS a) x ON true'),
    '1 leftjoin',
  ],
  [MS, left('x.a = 1', 'LEFT JOIN shop.dbo.x ON x.id = c.id'), '1 leftjoin'],
]);

check('Tables without a link', [
  [PG, from('a, b'), '1 nolink'],
  [PG, from('a, b WHERE a.id = b.id')],
  [PG, from('a, b WHERE (a.id = b.id)')],
  [PG, from('a, b WHERE a.id = 5'), '1 nolink'],
  [PG, from('a, b WHERE a.id = :id'), '1 nolink'],
  [MS, from('a, b WHERE a.id = @id'), '1 nolink'],
  [PG, from('a, b WHERE a.id = LOWER(b.id)')],
  [PG, from('a, b, c WHERE a.id = b.id'), '1 nolink'],
  [PG, from('a, b, c WHERE a.id = b.id AND c.id = b.id')],
  [PG, from('a, LATERAL (SELECT 1) x')],
  [PG, from('a, generate_series(1, 3) g')],
  [PG, from('a\n, b x'), '2 nolink'],
]);

check('DISTINCT over a join', [
  [PG, 'SELECT DISTINCT a.id FROM a JOIN b ON a.id = b.id', '1 distinct'],
  [PG, 'SELECT DISTINCT a.id FROM a, b WHERE a.id = b.id', '1 distinct'],
  [PG, 'SELECT DISTINCT city FROM a'],
  [PG, 'SELECT ALL a.id FROM a JOIN b ON a.id = b.id'],
  [
    PG,
    'SELECT DISTINCT ON (a.id) a.id FROM a JOIN b ON a.id = b.id ORDER BY a.id',
  ],
  [PG, 'SELECT COUNT(DISTINCT a.id) FROM a JOIN b ON a.id = b.id'],
]);

check('A few rows without an order', [
  [PG, 'SELECT id FROM t\nLIMIT 10', '2 limit'],
  [PG, 'SELECT id FROM t ORDER BY id LIMIT 10'],
  [PG, 'SELECT id FROM t LIMIT ALL'],
  [PG, 'SELECT id FROM t LIMIT 0'],
  [PG, 'SELECT id FROM t\nFETCH FIRST 10 ROWS ONLY', '2 limit'],
  [PG, 'SELECT id FROM t FETCH FIRST 0 ROWS ONLY'],
  [PG, 'SELECT id FROM t WHERE EXISTS (SELECT 1 FROM u LIMIT 1)'],
  [PG, 'SELECT id FROM (SELECT id FROM t LIMIT 5) x', '1 limit'],
  [MS, 'SELECT TOP 10 id FROM t', '1 limit'],
  [MS, 'SELECT TOP (10) id FROM t', '1 limit'],
  [MS, 'SELECT TOP 0 id FROM t'],
  [MS, 'SELECT TOP (0) id FROM t'],
  [MS, 'SELECT TOP 10 id FROM t ORDER BY id'],
  [MS, 'SELECT DISTINCT TOP 10 id FROM t', '1 limit'],
  [MS, 'SELECT TOP 5 PERCENT * FROM t ORDER BY id', '1 star'],
  [MS, 'SELECT TOP 5 WITH TIES * FROM t ORDER BY id', '1 star'],
  [PG, 'SELECT top, id FROM t'],
  [PG, 'SELECT top.id FROM top'],
]);

check('A star', [
  [PG, 'SELECT * FROM t', '1 star'],
  [PG, 'SELECT t.* FROM t', '1 star'],
  [PG, 'SELECT id, t.* FROM t', '1 star'],
  [PG, 'SELECT COUNT(*) FROM t'],
  [PG, 'SELECT a * b FROM t'],
  [PG, 'SELECT * FROM (SELECT id FROM t) x'],
  [PG, 'WITH x AS (SELECT id FROM t) SELECT * FROM x'],
  [PG, 'WITH x AS (SELECT id FROM t) SELECT * FROM X'],
  [PG, 'WITH x AS (SELECT id FROM t) SELECT * FROM y', '1 star'],
  [PG, 'WITH x AS (SELECT * FROM t) SELECT id FROM x', '1 star'],
  [PG, 'SELECT id FROM t WHERE EXISTS (SELECT * FROM u)'],
]);

check('UNION, and a change of every row', [
  [PG, 'SELECT a FROM t\nUNION SELECT a FROM u', '2 union'],
  [PG, 'SELECT a FROM t UNION ALL SELECT a FROM u'],
  [PG, 'SELECT a FROM t UNION DISTINCT SELECT a FROM u'],
  [PG, 'SELECT a FROM t INTERSECT SELECT a FROM u'],
  [PG, 'DELETE FROM t', '1 nowhere'],
  [PG, 'DELETE FROM t WHERE id = 1'],
  [PG, 'UPDATE t SET a = 1', '1 nowhere'],
  [PG, 'WITH x AS (DELETE FROM t RETURNING id) SELECT id FROM x', '1 nowhere'],
  [PG, 'WITH x AS (SELECT 1 AS id)\nDELETE FROM t', '2 nowhere'],
  [PG, 'SELECT id FROM t WHERE id = 1 FOR UPDATE'],
  [PG, 'INSERT INTO t (a) VALUES (1)'],
  [PG, 'INSERT INTO t (a) SELECT a FROM u'],
]);

check('Quotes, comments and numbers', [
  [PG, where("a = 'it''s = NULL'")],
  [PG, where("a = E'it\\'s = NULL'")],
  [PG, where("a = 'C:\\' AND b = NULL"), '1 null'],
  [MY, where("a = 'it\\'s = NULL'")],
  [MS, where("a = N'x = NULL'")],
  [PG, 'SELECT $$ = NULL $$, id FROM t'],
  [PG, 'SELECT $x$ $$ = NULL $x$, id FROM t'],
  [PG, 'SELECT $$ = 1, id FROM t', '1 open'],
  [PG, where('a = $1 AND b = NULL'), '1 null'],
  [PG, 'SELECT id /* a /* b */ = NULL */ FROM t'],
  [MY, 'SELECT id /* a /* b */ FROM t'],
  [PG, 'SELECT id /* a /* b */ FROM t', '1 open'],
  [PG, 'SELECT id -- = NULL\nFROM t WHERE a = NULL', '2 null'],
  [MY, 'SELECT id # = NULL\nFROM t WHERE a = NULL', '2 null'],
  [MY, 'SELECT `a = NULL` FROM t'],
  [MS, 'SELECT [a = NULL] FROM t'],
  [MS, 'SELECT [a]] = NULL] FROM t'],
  [PG, 'SELECT "a = NULL" FROM t'],
  [MY, where('a = "b = NULL"')],
  [PG, where("a = '\n\n' AND b = NULL"), '3 null'],
  [PG, 'SELECT id FROM t WHERE a IN (1, 2))', '1 closed'],
  [PG, 'SELECT id FROM t WHERE (a = 1;\nSELECT id FROM u', '1 open'],
  [PG, 'SELECT CASE WHEN a = 1 THEN (2 END FROM t', '1 open'],
  [PG, 'SELECT 1 / .5 FROM t'],
  [PG, 'SELECT 1 / 5. FROM t'],
]);

check('Statements without ";" in SQL Server', [
  [MS, 'SELECT id FROM t WHERE id = 1\nDELETE FROM u', '2 nowhere'],
  [MS, 'INSERT INTO t (a) VALUES (1)\nDELETE FROM u', '2 nowhere'],
  [MS, 'INSERT INTO t (a)\nSELECT a FROM u'],
  [MS, 'DELETE FROM t WHERE id IN (1)\nUPDATE u SET a = 1', '2 nowhere'],
  [MS, 'DECLARE @a int = 1\nDELETE FROM u', '2 nowhere'],
  [MS, 'DELETE FROM t\nSELECT id FROM u WHERE id = 1', '1 nowhere'],
  [
    MS,
    'SELECT id FROM t LEFT JOIN o ON o.id = t.id\nUPDATE u SET a = 1 WHERE o.b = 1',
  ],
  [MS, 'SELECT a FROM t\nUNION ALL\nSELECT a FROM u'],
  [MS, 'GRANT SELECT, INSERT,\nUPDATE ON t TO me'],
  [MS, 'CREATE TRIGGER x ON t AFTER\nUPDATE AS\nDELETE FROM u', '3 nowhere'],
]);

describe('R10: the words about something that is never closed', () => {
  test.each([
    [
      "SELECT 'a",
      'The quote is never closed',
      'Nothing after it was checked.',
      'The missing quote may be on an earlier line.',
    ],
    [
      'SELECT 1 /* a',
      'The comment is never closed',
      'Nothing after it was checked.',
      'Find where the comment should end.',
    ],
    [
      'SELECT (1',
      'The parenthesis is never closed',
      'Is a part of the query missing?',
      'Find where the parenthesis should end.',
    ],
  ])('%s', (sql, name, why, check) => {
    expect(findingsOf(queryOf(sql))).toEqual([
      expect.objectContaining({ line: 1, id: 'open', name, why, check }),
    ]);
  });
});

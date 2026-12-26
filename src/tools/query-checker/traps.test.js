import { describe, expect, test } from 'vitest';
import { findingsOf } from './check.js';
import { EVERY, queryOf } from './testQuery.js';
import { TRAPS } from './traps.js';

const PG = 'postgresql';
const MS = 'sqlserver';
const MY = 'mysql';

// The lines on which this trap is found. Other traps do not count here.
const linesOf = (id, database, sql) =>
  findingsOf(queryOf(sql, { database }))
    .filter((one) => one.id === id)
    .map(({ line }) => line);

test('R9: there are 13 traps, in the order of the table', () => {
  expect(TRAPS.map(({ id }) => id)).toEqual([
    'nowhere',
    'notin',
    'null',
    'lastday',
    'leftjoin',
    'nolink',
    'andor',
    'zero',
    'whole',
    'limit',
    'distinct',
    'union',
    'star',
  ]);
});

test('R10: each trap has its own words', () => {
  // The first has two names, so its words are tested with what is found.
  expect(
    TRAPS.slice(1).map(({ id, name, why, check }) => [id, name, why, check]),
  ).toEqual(
    EVERY.slice(2).map(({ id, name, why, check }) => [id, name, why, check]),
  );
});

// id: { flagged: [what, database, lines, sql], alone: [what, database, sql] }.
const CASES = {
  // Trap 1.
  nowhere: {
    flagged: [
      [
        'an update',
        PG,
        [2],
        "-- Close them\nUPDATE orders\nSET status = 'closed'",
      ],
      ['a delete in lower case', MY, [1], 'delete from carts;'],
      [
        'a WHERE in an inner query only',
        PG,
        [1],
        'UPDATE customers SET total = (\n  SELECT SUM(o.total) FROM orders o WHERE o.customer_id = customers.id\n)',
      ],
      [
        'behind its WITH',
        PG,
        [4],
        "WITH old AS (\n  SELECT id FROM orders WHERE ordered_on < '2020-01-01'\n)\nDELETE FROM carts USING old;",
      ],
      [
        'a WHERE in a comment',
        MS,
        [1],
        'DELETE FROM carts\n-- WHERE created_on < @day',
      ],
      [
        'a WHERE that is a name or a text',
        PG,
        [1],
        'UPDATE shops SET "where" = \'WHERE\'',
      ],
      [
        'a WHERE in the next statement',
        PG,
        [1, 3],
        'UPDATE a SET b = 1;\nDELETE FROM a WHERE b = 2;\nDELETE FROM c;\nSELECT id FROM a WHERE b = 3;',
      ],
    ],
    alone: [
      [
        'an update with WHERE',
        PG,
        "UPDATE orders\nSET status = 'closed'\nWHERE id = 5",
      ],
      ['a delete with where', MY, 'delete from carts\nwhere id = 5;'],
      [
        'an insert that updates on a conflict',
        PG,
        'INSERT INTO stock (id, amount)\nVALUES (1, 5)\nON CONFLICT (id)\nDO UPDATE SET amount = 5',
      ],
      [
        'an insert that updates a double key',
        MY,
        'INSERT INTO stock (id, amount)\nVALUES (1, 5)\nON DUPLICATE KEY\nUPDATE amount = 5',
      ],
      [
        'a select that locks its rows',
        PG,
        'SELECT id FROM orders\nWHERE id = 5\nFOR UPDATE',
      ],
      [
        'a table with ON UPDATE and ON DELETE',
        PG,
        'CREATE TABLE lines (\n  order_id integer REFERENCES orders (id)\n    ON UPDATE CASCADE\n    ON DELETE CASCADE\n)',
      ],
      [
        'a merge',
        MS,
        'MERGE INTO stock AS s\nUSING counted AS c ON c.id = s.id\nWHEN MATCHED THEN\n  UPDATE SET amount = c.amount\nWHEN NOT MATCHED BY SOURCE THEN\n  DELETE;',
      ],
      [
        'a delete behind its WITH, with WHERE',
        PG,
        'WITH old AS (SELECT id FROM orders)\nDELETE FROM carts\nWHERE order_id IN (SELECT id FROM old)',
      ],
      [
        'a column with the word in it',
        PG,
        'SELECT last_update, delete_on FROM orders',
      ],
    ],
  },
  // Trap 2.
  notin: {
    flagged: [
      [
        'an inner query',
        PG,
        [3],
        'SELECT id\nFROM customers\nWHERE id NOT IN (SELECT customer_id FROM orders)',
      ],
      [
        'lower case, with more behind it',
        MY,
        [2],
        "select id from customers\nwhere id not in (select customer_id from orders\n  where status = 'paid') and city = 'Paris'",
      ],
      [
        'NULL in the list',
        MS,
        [2],
        'SELECT id FROM orders\nWHERE city_id NOT IN (1, 2, NULL)',
      ],
      [
        'IS NOT NULL outside the brackets',
        PG,
        [2],
        'SELECT id FROM customers\nWHERE id NOT IN (SELECT customer_id FROM orders)\nAND id IS NOT NULL',
      ],
      [
        'IS NOT NULL in a comment',
        PG,
        [2],
        'SELECT id FROM customers\nWHERE id NOT IN (SELECT customer_id FROM orders /* IS NOT NULL */)',
      ],
    ],
    alone: [
      [
        'an inner query without empty values',
        PG,
        'SELECT id\nFROM customers\nWHERE id NOT IN (\n  SELECT customer_id\n  FROM orders\n  WHERE customer_id IS NOT NULL\n)',
      ],
      [
        'only values',
        MY,
        "SELECT id FROM orders WHERE status NOT IN ('new', 'paid')",
      ],
      [
        'a text that says NULL',
        PG,
        "SELECT id FROM orders WHERE status NOT IN ('new', 'NULL')",
      ],
      [
        'IN without NOT',
        PG,
        'SELECT id FROM customers\nWHERE id IN (SELECT customer_id FROM orders)',
      ],
      [
        'NOT EXISTS',
        PG,
        'SELECT c.id FROM customers c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders o WHERE o.customer_id = c.id\n)',
      ],
    ],
  },
  // Trap 3.
  null: {
    flagged: [
      ['=', PG, [3], 'SELECT id\nFROM orders\nWHERE paid_on = NULL'],
      [
        '<> in lower case',
        MY,
        [2],
        'select id from orders\nwhere paid_on <> null',
      ],
      [
        '!= without spaces',
        MS,
        [2],
        'SELECT id FROM orders\nWHERE paid_on!=NULL',
      ],
      [
        'in the WHERE of an update',
        PG,
        [3],
        'UPDATE orders\nSET paid_on = NULL\nWHERE sent_on = NULL',
      ],
      [
        'in a CASE',
        PG,
        [2],
        "SELECT id,\n  CASE WHEN paid_on = NULL THEN 'open' ELSE 'paid' END AS status\nFROM orders",
      ],
      [
        'in an inner query',
        PG,
        [4],
        'SELECT id FROM customers\nWHERE id IN (\n  SELECT customer_id FROM orders\n  WHERE paid_on = NULL\n)',
      ],
    ],
    alone: [
      [
        'IS NULL and IS NOT NULL',
        PG,
        'SELECT id FROM orders\nWHERE paid_on IS NULL AND sent_on IS NOT NULL',
      ],
      [
        'values in an update',
        PG,
        'UPDATE orders\nSET paid_on = NULL,\n  sent_on = NULL\nWHERE id = 5',
      ],
      ['a text', PG, "SELECT id FROM orders WHERE note = 'NULL'"],
      [
        'a name that starts with it',
        PG,
        'SELECT id FROM orders WHERE total = null_total',
      ],
      [
        'NULL in a function',
        PG,
        'SELECT id FROM orders WHERE total = COALESCE(NULL, 5)',
      ],
    ],
  },
  // Trap 4.
  lastday: {
    flagged: [
      [
        'two texts',
        PG,
        [3],
        "SELECT id\nFROM orders\nWHERE ordered_on BETWEEN '2027-05-01' AND '2027-05-31'",
      ],
      [
        'two dates in lower case',
        PG,
        [2],
        "select id from orders\nwhere ordered_on between date '2027-05-01' and date '2027-05-31'",
      ],
      [
        'only the first has a time',
        MS,
        [2],
        "SELECT id FROM orders\nWHERE ordered_on BETWEEN '2027-05-01 00:00:00' AND '2027-05-31'",
      ],
      [
        '29 February, with more behind it',
        MY,
        [2],
        "SELECT id FROM orders\nWHERE city = 'Paris' AND ordered_on BETWEEN '2028-02-01' AND '2028-02-29' AND id > 5",
      ],
      [
        'a column turned into a moment',
        PG,
        [2],
        "SELECT id FROM orders\nWHERE CAST(ordered_on AS TIMESTAMP) BETWEEN '2027-05-01' AND '2027-05-31'",
      ],
    ],
    alone: [
      [
        'DATE()',
        MY,
        "SELECT id FROM orders\nWHERE DATE(ordered_on) BETWEEN '2027-05-01' AND '2027-05-31'",
      ],
      [
        'CAST',
        PG,
        "SELECT id FROM orders o\nWHERE cast(o.ordered_on as date) BETWEEN '2027-05-01' AND '2027-05-31'",
      ],
      [
        'CONVERT',
        MS,
        "SELECT id FROM orders\nWHERE CONVERT(DATE, ordered_on) BETWEEN '2027-05-01' AND '2027-05-31'",
      ],
      [
        '::date',
        PG,
        "SELECT id FROM orders\nWHERE ordered_on::date BETWEEN '2027-05-01' AND '2027-05-31'",
      ],
      [
        'a time in the second',
        PG,
        "SELECT id FROM orders\nWHERE ordered_on BETWEEN '2027-05-01' AND '2027-05-31 23:59:59'",
      ],
      ['numbers', PG, 'SELECT id FROM orders WHERE total BETWEEN 5 AND 10'],
      ['words', PG, "SELECT id FROM people WHERE name BETWEEN 'A' AND 'M'"],
      [
        'from and before',
        PG,
        "SELECT id FROM orders\nWHERE ordered_on >= '2027-05-01' AND ordered_on < '2027-06-01'",
      ],
    ],
  },
  // Trap 5.
  leftjoin: {
    flagged: [
      [
        'a column compared by its short name',
        PG,
        [4],
        "SELECT o.id, p.amount\nFROM orders AS o\nLEFT JOIN payments AS p ON p.order_id = o.id\nWHERE p.status = 'paid'",
      ],
      [
        'LEFT OUTER JOIN and the name of the table, in lower case',
        MY,
        [4],
        'select orders.id\nfrom orders\nleft outer join payments on payments.order_id = orders.id\nwhere payments.amount > 10',
      ],
      [
        'the second of two joins',
        PG,
        [6],
        "SELECT o.id\nFROM orders o\nLEFT JOIN payments p ON p.order_id = o.id\nLEFT JOIN customers c ON c.id = o.customer_id\nWHERE o.total > 10\n  AND c.city = 'Paris'",
      ],
      [
        'names in quotes',
        MS,
        [4],
        "SELECT o.id\nFROM [orders] o\nLEFT JOIN [old payments] [p] ON [p].order_id = o.id\nWHERE [p].[status] = 'paid'",
      ],
      [
        'inside a WITH',
        PG,
        [5],
        'WITH big AS (\n  SELECT o.id\n  FROM orders o\n  LEFT JOIN payments p ON p.order_id = o.id\n  WHERE p.amount > 100\n)\nSELECT id FROM big',
      ],
    ],
    alone: [
      [
        'IS NULL',
        PG,
        'SELECT o.id\nFROM orders o\nLEFT JOIN payments p ON p.order_id = o.id\nWHERE p.id IS NULL',
      ],
      [
        'compared, or IS NULL',
        PG,
        "SELECT o.id\nFROM orders o\nLEFT JOIN payments p ON p.order_id = o.id\nWHERE (p.status = 'paid' OR p.id IS NULL)",
      ],
      [
        'COALESCE',
        PG,
        "SELECT o.id\nFROM orders o\nLEFT JOIN payments p ON p.order_id = o.id\nWHERE COALESCE(p.status, 'none') = 'none'",
      ],
      [
        'IFNULL',
        MY,
        'SELECT o.id\nFROM orders o\nLEFT JOIN payments p ON p.order_id = o.id\nWHERE ifnull(p.amount, 0) < 10',
      ],
      [
        'ISNULL()',
        MS,
        'SELECT o.id\nFROM orders o\nLEFT JOIN payments p ON p.order_id = o.id\nWHERE ISNULL(p.amount, 0) < 10',
      ],
      [
        'compared in ON',
        PG,
        "SELECT o.id\nFROM orders o\nLEFT JOIN payments p ON p.order_id = o.id AND p.status = 'paid'\nWHERE o.total > 10",
      ],
      [
        'an inner join',
        PG,
        "SELECT o.id\nFROM orders o\nJOIN payments p ON p.order_id = o.id\nWHERE p.status = 'paid'",
      ],
      [
        'the same short name in another query',
        PG,
        'WITH paid AS (\n  SELECT o.id, p.amount\n  FROM orders o\n  LEFT JOIN payments p ON p.order_id = o.id\n)\nSELECT p.id\nFROM paid p\nWHERE p.amount > 10',
      ],
    ],
  },
  // Trap 6.
  nolink: {
    flagged: [
      ['no WHERE', PG, [2], 'SELECT o.id, c.name\nFROM orders o, customers c'],
      [
        'only compared with values, in lower case',
        MY,
        [2],
        "select o.id\nfrom orders o, customers c\nwhere o.total > 100 and c.city = 'Paris'",
      ],
      ['three tables', MS, [2], 'SELECT a.id\nFROM a, b, c\nWHERE a.id = 5'],
      [
        'in an inner query',
        PG,
        [4],
        'SELECT x.id\nFROM (\n  SELECT o.id\n  FROM orders o, customers c\n) x\nWHERE x.id = 5',
      ],
      [
        'a link in a comment',
        PG,
        [2],
        'SELECT o.id\nFROM orders o, customers c\n-- WHERE o.customer_id = c.id',
      ],
    ],
    alone: [
      [
        'a link',
        PG,
        'SELECT o.id\nFROM orders o, customers c\nWHERE o.customer_id = c.id',
      ],
      [
        'a link for each comma',
        MY,
        "SELECT o.id\nFROM orders o, customers c, cities t\nWHERE o.customer_id = c.id\n  AND c.city_id = t.id\n  AND t.name = 'Paris'",
      ],
      ['CROSS JOIN', PG, 'SELECT s.id, d.day\nFROM shops s\nCROSS JOIN days d'],
      [
        'a function',
        PG,
        'SELECT o.id, t.tag\nFROM orders o, unnest(o.tags) AS t(tag)',
      ],
      [
        'a function of SQL Server',
        MS,
        'SELECT o.id, l.value\nFROM orders o, OPENJSON(o.lines) l',
      ],
      [
        'LATERAL',
        PG,
        'SELECT c.id, last.total\nFROM customers c, LATERAL (\n  SELECT total FROM orders o WHERE o.customer_id = c.id ORDER BY id LIMIT 1\n) last',
      ],
      [
        'commas in other places',
        PG,
        'SELECT id, city\nFROM orders\nWHERE id IN (1, 2)\nGROUP BY id, city\nORDER BY id, city',
      ],
      [
        'a FROM inside a function',
        PG,
        'SELECT EXTRACT(YEAR FROM ordered_on), city\nFROM orders',
      ],
      [
        'commas in an inner query',
        PG,
        'SELECT x.id\nFROM (SELECT id, city, total FROM orders) x',
      ],
    ],
  },
  // Trap 7.
  andor: {
    flagged: [
      [
        'in WHERE',
        PG,
        [2],
        "SELECT id FROM orders\nWHERE city = 'Paris' OR city = 'Rome' AND total > 10",
      ],
      [
        'in HAVING, in lower case',
        MY,
        [3],
        'select city from orders\ngroup by city\nhaving count(*) > 5 and sum(total) > 10 or min(total) = 1',
      ],
      [
        'in ON',
        MS,
        [3],
        'SELECT o.id\nFROM orders o\nJOIN customers c ON c.id = o.customer_id OR c.mail = o.mail AND c.active = 1',
      ],
      [
        'in WHEN',
        PG,
        [2],
        "SELECT\n  CASE WHEN total > 10 OR city = 'Paris' AND paid = 1 THEN 'a' ELSE 'b' END AS kind\nFROM orders",
      ],
      [
        'next to a BETWEEN',
        PG,
        [2],
        'SELECT id FROM orders\nWHERE total BETWEEN 5 AND 10 AND paid = 1 OR id = 7',
      ],
    ],
    alone: [
      [
        'brackets around the OR',
        PG,
        "SELECT id FROM orders\nWHERE (city = 'Paris' OR city = 'Rome')\n  AND total > 10",
      ],
      [
        'brackets around the AND',
        PG,
        "SELECT id FROM orders\nWHERE city = 'Paris'\n  OR (city = 'Rome' AND total > 10)",
      ],
      ['only AND', PG, 'SELECT id FROM orders WHERE a = 1 AND b = 2 AND c = 3'],
      ['only OR', PG, 'SELECT id FROM orders WHERE a = 1 OR b = 2 OR c = 3'],
      [
        'the AND of BETWEEN',
        PG,
        'SELECT id FROM orders WHERE total BETWEEN 5 AND 10 OR id = 7',
      ],
      [
        'one in ON and the other in WHERE',
        PG,
        'SELECT o.id FROM orders o\nJOIN customers c ON c.id = o.customer_id AND c.active = 1\nWHERE o.total > 10 OR o.paid = 1',
      ],
      [
        'one in each WHEN',
        PG,
        "SELECT CASE\n  WHEN a = 1 OR b = 2 THEN 'x'\n  WHEN a = 3 AND b = 4 THEN 'y'\nEND AS kind\nFROM orders",
      ],
      [
        'one in WHERE and the other in HAVING',
        PG,
        'SELECT city FROM orders\nWHERE a = 1 OR b = 2\nGROUP BY city\nHAVING COUNT(*) > 5 AND SUM(total) > 10',
      ],
    ],
  },
  // Trap 8.
  zero: {
    flagged: [
      [
        'a column',
        PG,
        [2],
        'SELECT id,\n  total / quantity AS price\nFROM orders',
      ],
      [
        'a column with its table, without spaces',
        MY,
        [1],
        'select o.total/o.quantity from orders o',
      ],
      [
        'a function',
        MS,
        [2],
        'SELECT city,\n  SUM(total) / COUNT(*)\nFROM orders\nGROUP BY city',
      ],
      ['brackets', PG, [1], 'SELECT total / (amount - returned) FROM orders'],
      [
        'behind a CASE that has ended',
        PG,
        [2],
        'SELECT\n  CASE WHEN paid = 1 THEN total ELSE 0 END / quantity\nFROM orders',
      ],
    ],
    alone: [
      ['NULLIF', PG, 'SELECT total / NULLIF(quantity, 0) FROM orders'],
      [
        'nullif in lower case',
        MY,
        'select sum(total) / nullif(count(*), 0) from orders',
      ],
      ['a number', PG, 'SELECT total / 100, total / 1.21 FROM orders'],
      [
        'in a CASE',
        PG,
        'SELECT CASE\n  WHEN quantity > 0 THEN total / quantity\nEND AS price\nFROM orders',
      ],
      [
        'in a text or a comment',
        PG,
        "SELECT 'total / quantity' /* total / quantity */ AS note FROM orders",
      ],
    ],
  },
  // Trap 9.
  whole: {
    flagged: [
      ['two numbers', PG, [1], 'SELECT 1 / 2 AS half'],
      [
        'two counts',
        MS,
        [2],
        'SELECT city,\n  COUNT(paid_on) / COUNT(*) AS paid\nFROM orders\nGROUP BY city',
      ],
      [
        'a count of different ones, in lower case',
        PG,
        [1],
        'select count(distinct city) / count(*) from orders',
      ],
      ['a count and a number', PG, [1], 'SELECT COUNT(*) / 7 FROM orders'],
      [
        'a SUM of whole numbers in a CASE',
        PG,
        [2],
        "SELECT city,\n  SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) / COUNT(*) AS late\nFROM orders\nGROUP BY city",
      ],
    ],
    alone: [
      ['in MySQL', MY, 'SELECT 1 / 2, COUNT(paid_on) / COUNT(*) FROM orders'],
      ['a period behind', PG, 'SELECT 1 / 2.0, COUNT(*) / 7.0 FROM orders'],
      [
        'a period in front',
        PG,
        'SELECT 100.0 * COUNT(paid_on) / COUNT(*) FROM orders',
      ],
      [
        'CAST',
        MS,
        'SELECT CAST(COUNT(paid_on) AS decimal(10, 2)) / COUNT(*) FROM orders',
      ],
      [
        '::numeric',
        PG,
        'SELECT COUNT(paid_on)::numeric / COUNT(*) FROM orders',
      ],
      [
        'a CASE with a period',
        PG,
        "SELECT SUM(CASE WHEN status = 'late' THEN 1.0 ELSE 0.0 END) / COUNT(*) FROM orders",
      ],
      ['a SUM of a column', PG, 'SELECT SUM(total) / COUNT(*) FROM orders'],
      ['two columns', PG, 'SELECT total / quantity FROM orders'],
    ],
  },
  // Trap 10.
  limit: {
    flagged: [
      ['LIMIT', PG, [3], 'SELECT id\nFROM orders\nLIMIT 10;'],
      ['TOP', MS, [1], 'select top 10 id\nfrom orders'],
      ['TOP with brackets', MS, [1], 'SELECT TOP (10) id\nFROM orders'],
      [
        'FETCH FIRST',
        PG,
        [3],
        'SELECT id\nFROM orders\nFETCH FIRST 5 ROWS ONLY',
      ],
      [
        'an order in an inner query only',
        PG,
        [5],
        'SELECT x.id\nFROM (\n  SELECT id FROM orders ORDER BY id\n) x\nLIMIT 5',
      ],
      [
        'an order in the outer query only',
        PG,
        [3],
        'SELECT x.id\nFROM (\n  SELECT id FROM orders LIMIT 5\n) x\nORDER BY x.id',
      ],
      [
        'an order in a window only',
        PG,
        [3],
        'SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS place\nFROM orders\nLIMIT 5',
      ],
    ],
    alone: [
      [
        'ORDER BY',
        PG,
        'SELECT id\nFROM orders\nORDER BY ordered_on DESC\nLIMIT 10;',
      ],
      [
        'TOP with an order',
        MS,
        'SELECT TOP 10 id\nFROM orders\nORDER BY ordered_on',
      ],
      [
        'FETCH FIRST with an order',
        PG,
        'SELECT id\nFROM orders\norder by id\nFETCH FIRST 5 ROWS ONLY',
      ],
      ['LIMIT 0', PG, 'SELECT id FROM orders LIMIT 0'],
      [
        'in EXISTS',
        PG,
        'SELECT c.id FROM customers c\nWHERE EXISTS (\n  SELECT 1 FROM orders o WHERE o.customer_id = c.id LIMIT 1\n)',
      ],
      [
        'an order behind a UNION ALL',
        PG,
        'SELECT id FROM orders\nUNION ALL\nSELECT id FROM old_orders\nORDER BY id\nLIMIT 5',
      ],
      ['no limit', PG, 'SELECT id, credit_limit FROM customers'],
    ],
  },
  // Trap 11.
  distinct: {
    flagged: [
      [
        'with a JOIN',
        PG,
        [1],
        'SELECT DISTINCT c.id\nFROM customers c\nJOIN orders o ON o.customer_id = c.id',
      ],
      [
        'with a LEFT JOIN, in lower case',
        MY,
        [1],
        'select distinct c.id\nfrom customers c\nleft join orders o on o.customer_id = c.id',
      ],
      [
        'with a comma',
        MS,
        [1],
        'SELECT DISTINCT c.id\nFROM customers c, orders o\nWHERE o.customer_id = c.id',
      ],
      [
        'in an inner query',
        PG,
        [3],
        'SELECT COUNT(*)\nFROM (\n  SELECT DISTINCT c.id\n  FROM customers c JOIN orders o ON o.customer_id = c.id\n) x',
      ],
    ],
    alone: [
      [
        'one table',
        PG,
        'SELECT DISTINCT city, country\nFROM customers\nORDER BY city',
      ],
      [
        'COUNT(DISTINCT ...)',
        PG,
        'SELECT COUNT(DISTINCT c.id)\nFROM customers c\nJOIN orders o ON o.customer_id = c.id',
      ],
      [
        'one table, joined outside',
        PG,
        'SELECT o.id\nFROM orders o\nJOIN (SELECT DISTINCT customer_id FROM members) m ON m.customer_id = o.customer_id',
      ],
      [
        'one table, with a join in an inner query',
        PG,
        'SELECT DISTINCT city\nFROM customers\nWHERE id IN (\n  SELECT o.customer_id FROM orders o JOIN payments p ON p.order_id = o.id\n)',
      ],
      [
        'IS DISTINCT FROM',
        PG,
        'SELECT o.id\nFROM orders o\nJOIN old_orders d ON d.id = o.id\nWHERE d.total IS DISTINCT FROM o.total',
      ],
    ],
  },
  // Trap 12.
  union: {
    flagged: [
      [
        'UNION',
        PG,
        [2],
        'SELECT city FROM shops\nUNION\nSELECT city FROM offices',
      ],
      [
        'twice, in lower case',
        MY,
        [2, 4],
        'select city from shops\nunion\nselect city from offices\nunion\nselect city from homes',
      ],
      [
        'one of two',
        MS,
        [4],
        'SELECT id FROM a\nUNION ALL\nSELECT id FROM b\nUNION\nSELECT id FROM c',
      ],
      [
        'in a WITH, with ALL in a comment',
        PG,
        [3],
        'WITH places AS (\n  SELECT city FROM shops\n  UNION -- ALL\n  SELECT city FROM offices\n)\nSELECT city FROM places',
      ],
    ],
    alone: [
      [
        'UNION ALL',
        PG,
        'SELECT city FROM shops\nUNION ALL\nSELECT city FROM offices',
      ],
      [
        'ALL on the next line',
        PG,
        'select city from shops\nunion\n  all\nselect city from offices',
      ],
      [
        'UNION DISTINCT',
        MY,
        'SELECT city FROM shops\nUNION DISTINCT\nSELECT city FROM offices',
      ],
      ['a name with it', PG, 'SELECT union_id FROM unions'],
    ],
  },
  // Trap 13.
  star: {
    flagged: [
      ['SELECT *', PG, [1], 'SELECT *\nFROM orders'],
      [
        'a name in front',
        MY,
        [2],
        'select c.name,\n  o.*\nfrom orders o\njoin customers c on c.id = o.customer_id',
      ],
      [
        'a name in quotes in front',
        PG,
        [1],
        'SELECT "old orders".*\nFROM "old orders"',
      ],
      [
        'inside a WITH',
        MS,
        [2],
        'WITH paid AS (\n  SELECT * FROM orders WHERE paid = 1\n)\nSELECT id FROM paid',
      ],
      [
        'in IN',
        PG,
        [2],
        'SELECT id FROM customers\nWHERE id IN (SELECT * FROM members)',
      ],
      [
        'the inner query, and not the one around it',
        PG,
        [3],
        'SELECT *\nFROM (\n  SELECT * FROM orders\n) x',
      ],
    ],
    alone: [
      ['COUNT(*)', PG, 'SELECT city, COUNT(*)\nFROM orders\nGROUP BY city'],
      [
        'EXISTS',
        PG,
        'SELECT c.id FROM customers c\nWHERE EXISTS (\n  SELECT * FROM orders o WHERE o.customer_id = c.id\n)',
      ],
      [
        'a FROM that starts with a query in brackets',
        PG,
        'SELECT *\nFROM (\n  SELECT id, total FROM orders\n) x\nWHERE x.total > 5',
      ],
      ['a sum', PG, 'SELECT price * quantity, 2 * o.total FROM orders o'],
    ],
  },
};

describe.each(Object.entries(CASES))('%s', (id, { flagged, alone }) => {
  test.each(flagged)('is found: %s, in %s', (_, database, lines, sql) => {
    expect(linesOf(id, database, sql)).toEqual(lines);
  });

  test.each(alone)('is left alone: %s, in %s', (_, database, sql) => {
    expect(linesOf(id, database, sql)).toEqual([]);
  });
});

// The spec does not say which of these lines it is on, only that it is found.
test.each([
  [
    'notin',
    'SELECT id FROM customers\nWHERE id NOT IN\n(\n  SELECT customer_id\n  FROM orders\n)',
  ],
  ['null', 'SELECT id FROM orders\nWHERE paid_on =\n  NULL'],
  [
    'lastday',
    "SELECT id FROM orders\nWHERE ordered_on\n  BETWEEN '2027-05-01'\n  AND '2027-05-31'",
  ],
  ['nolink', 'SELECT o.id\nFROM\n  orders o,\n  customers c'],
  [
    'andor',
    "SELECT id FROM orders\nWHERE city = 'Paris'\n  OR city = 'Rome'\n  AND total > 10",
  ],
  ['zero', 'SELECT total\n  /\n  quantity\nFROM orders'],
  [
    'distinct',
    'SELECT\n  DISTINCT c.id\nFROM customers c\nJOIN orders o ON o.customer_id = c.id',
  ],
  ['star', 'SELECT\n  *\nFROM orders'],
])('%s is found once when it is spread over lines', (id, sql) => {
  expect(linesOf(id, PG, sql)).toHaveLength(1);
});

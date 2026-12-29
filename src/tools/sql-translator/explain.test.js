import { readFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { sqlFor } from '../category-cleaner/sql.js';
import { changeDatabase, listChecks } from '../data-profile-queries/logic.js';
import {
  checksQuery,
  profileQuery,
  rowsQuery,
} from '../data-profile-queries/sql.js';
import { allSql } from '../join-checker/sql.js';
import { sqlOf as rowsSql } from '../test-data-maker/sql.js';
import { sqlOf as windowSql } from '../window-function-builder/sql.js';
import { explain } from './explain.js';

const PG = 'postgresql';
const MS = 'sqlserver';
const MY = 'mysql';
const DATABASES = [PG, MS, MY];

// The first statement, what its steps say, and what is easy to miss as one text.
const first = (sql, database = PG) => explain(sql, database).statements[0];
const words = (steps) => steps.map(({ text }) => text);
const stepsOf = (sql, database) => words(first(sql, database).steps);
const easyOf = (sql, database) => words(first(sql, database).easy).join(' ');
// What the first step of this kind has inside it.
const insideOf = (sql, start) =>
  words(first(sql).steps.find(({ text }) => text.startsWith(start)).inside);

const START = 'Start with orders.';
const JOINED =
  'Add customers, where customer id of orders is customer id of customers. Orders without a match are left out, and so are customers without one.';
const TOGETHER = 'Take all these rows together.';

// Each part of R11: [database, query, its steps].
const PARTS = {
  'where rows come from': [
    [
      PG,
      '-- Who ordered what\nselect o.total, c.name\nFrom orders AS o\nINNER JOIN customers c\n  ON o.customer_id = c.customer_id;',
      [START, JOINED, 'Show total and name.'],
    ],
    [
      MY,
      'SELECT total, name\nFROM `orders`\nLEFT JOIN `customers` USING (customer_id)',
      [
        START,
        'Add customers, where customer id is the same. Orders without a match stay, with nothing in the columns of customers.',
        'Show total and name.',
      ],
    ],
    [
      MS,
      'SELECT o.total, c.name\nFROM [orders] o\nRIGHT OUTER JOIN [customers] c ON o.customer_id = c.customer_id',
      [
        START,
        'Add customers, where customer id of orders is customer id of customers. Customers without a match stay, with nothing in the columns before them. Orders without one are left out.',
        'Show total and name.',
      ],
    ],
    [
      PG,
      'SELECT o.total, c.name\nFROM orders o\nFULL JOIN customers c ON o.customer_id = c.customer_id',
      [
        START,
        'Add customers, where customer id of orders is customer id of customers. Rows without a match stay on both sides, with nothing in the columns of the other.',
        'Show total and name.',
      ],
    ],
    [
      PG,
      'SELECT p.name, s.label\nFROM products p\nCROSS JOIN sizes s',
      [
        'Start with products.',
        'Add sizes. Every row so far is put next to every row of sizes.',
        'Show name and label.',
      ],
    ],
    [
      MS,
      'SELECT o.total, c.name\nFROM orders o, customers c\nWHERE o.customer_id = c.customer_id',
      [
        START,
        'Add customers. Every row so far is put next to every row of customers.',
        'Keep only the rows where customer id of orders is customer id of customers.',
        'Show total and name.',
      ],
    ],
    [
      PG,
      'SELECT t.region\nFROM (\n  SELECT region, SUM(amount) AS total\n  FROM orders\n  GROUP BY region\n) AS t\nWHERE t.total > 100',
      [
        'Start with the result of a query of its own, called t.',
        'Keep only the rows where total is more than 100.',
        'Show region.',
      ],
    ],
    [
      PG,
      "WITH paid_orders AS (\n  SELECT *\n  FROM orders\n  WHERE status = 'paid'\n)\nSELECT region\nFROM paid_orders",
      [
        'First make "paid orders" with a query of its own.',
        'Start with paid orders.',
        'Show region.',
      ],
    ],
    [
      PG,
      'WITH RECURSIVE paths AS (\n  SELECT id, parent_id FROM folders WHERE parent_id IS NULL\n  UNION ALL\n  SELECT f.id, f.parent_id FROM folders f JOIN paths p ON f.parent_id = p.id\n)\nSELECT * FROM paths',
      [
        'First make "paths" with a query that uses its own result, again and again until nothing is added.',
        'Start with paths.',
        'Show every column.',
      ],
    ],
    // What a second join leaves out depends on both, so only its start is checked.
    [
      PG,
      'SELECT o.total, r.manager\nFROM orders o\nJOIN customers c ON o.customer_id = c.customer_id\nJOIN regions r ON c.region_id = r.region_id',
      [
        START,
        JOINED,
        expect.stringMatching(
          /^Add regions, where region id of customers is region id of regions\. /,
        ),
        'Show total and manager.',
      ],
    ],
  ],

  'which rows': [
    [
      PG,
      "SELECT id\nFROM orders\nWHERE status = 'paid'\n  AND total >= 100\n  AND ordered_on < '2027-02-01'",
      [
        START,
        'Keep only the rows where status is paid, and total is at least 100, and ordered on is before February 1, 2027.',
        'Show id.',
      ],
    ],
    [
      MY,
      "select name from customers\nwhere active = TRUE and (state = 'TX' or state = 'OH') # two states",
      [
        'Start with customers.',
        'Keep only the rows where active is true and (state is TX or state is OH).',
        'Show name.',
      ],
    ],
    [
      MS,
      "SELECT name\nFROM customers\nWHERE NOT (state = 'TX' OR email IS NULL)",
      [
        'Start with customers.',
        'Keep only the rows where not (state is TX or email is empty).',
        'Show name.',
      ],
    ],
    [
      PG,
      "SELECT id FROM orders\nWHERE status IN ('new', 'paid', 'sent') AND total BETWEEN 1 AND 10",
      [
        START,
        'Keep only the rows where status is new, paid or sent and total is from 1 to 10.',
        'Show id.',
      ],
    ],
    [
      PG,
      "SELECT name\nFROM customers\nWHERE id IN (\n  SELECT customer_id\n  FROM orders\n  WHERE status = 'paid'\n)",
      [
        'Start with customers.',
        'Keep only the rows where id is in the result of a query of its own.',
        'Show name.',
      ],
    ],
    [
      MS,
      'SELECT c.name\nFROM customers c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id\n)',
      [
        'Start with customers.',
        'Keep only the rows where there is no matching row in orders.',
        'Show name.',
      ],
    ],
    [
      PG,
      'SELECT id FROM orders WHERE total > (SELECT AVG(total) FROM orders)',
      [
        START,
        'Keep only the rows where total is more than the result of a query of its own.',
        'Show id.',
      ],
    ],
  ],

  groups: [
    [
      PG,
      'SELECT region, SUM(amount) AS total\nFROM orders\nGROUP BY region',
      [
        START,
        'Make one group for each region.',
        'Show region and the total of amount, called "total".',
      ],
    ],
    [
      MY,
      'SELECT c.region, COUNT(*) AS n\nFROM orders o\nJOIN customers c ON o.customer_id = c.customer_id\nGROUP BY c.region\nHAVING COUNT(*) > 3',
      [
        START,
        JOINED,
        'Make one group for each region.',
        'Keep only the groups where the number of rows is more than 3.',
        'Show region and the number of rows, called "n".',
      ],
    ],
    [
      MS,
      'SELECT region, city, AVG(total)\nFROM orders\nGROUP BY region, city\nHAVING MIN(total) >= 5',
      [
        START,
        'Make one group for each combination of region and city.',
        'Keep only the groups where the lowest total is at least 5.',
        'Show region, city and the average of total.',
      ],
    ],
    [
      PG,
      "SELECT DATE_TRUNC('month', ordered_on)::date, SUM(total)\nFROM orders\nGROUP BY DATE_TRUNC('month', ordered_on)::date",
      [
        START,
        'Make one group for each month of ordered on.',
        'Show the month of ordered on and the total of total.',
      ],
    ],
    [
      PG,
      "SELECT SUM(amount) FILTER (WHERE status = 'paid')\nFROM orders",
      [START, TOGETHER, 'Show the total of amount, only where status is paid.'],
    ],
    [
      PG,
      'SELECT COUNT(DISTINCT city)\nFROM customers\nWHERE active',
      [
        'Start with customers.',
        'Keep only the rows where active is true.',
        TOGETHER,
        'Show the number of different values of city.',
      ],
    ],
  ],

  'what is shown': [
    [PG, 'SELECT * FROM orders', [START, 'Show every column.']],
    [
      PG,
      'SELECT o.*, c.name\nFROM orders o JOIN customers c ON o.customer_id = c.customer_id',
      [START, JOINED, 'Show every column of orders and name.'],
    ],
    [
      MS,
      'SELECT id, first_name AS customer FROM customers',
      ['Start with customers.', 'Show id and first name, called "customer".'],
    ],
    [
      MY,
      'SELECT DISTINCT city\nFROM customers',
      [
        'Start with customers.',
        'Show city.',
        'Take out rows that are exactly alike.',
      ],
    ],
    [
      PG,
      "SELECT id,\n  CASE WHEN total > 100 THEN 'big' WHEN total > 10 THEN 'medium' ELSE 'small' END AS size\nFROM orders",
      [
        START,
        'Show id and big when total is more than 100, medium when total is more than 10, and otherwise small, called "size".',
      ],
    ],
    [
      PG,
      'SELECT name, price * 1.2 AS with_tax FROM products',
      [
        'Start with products.',
        'Show name and price times 1.2, called "with tax".',
      ],
    ],
    [
      MS,
      'SELECT name, (SELECT MAX(total) FROM orders) AS highest FROM customers',
      [
        'Start with customers.',
        'Show name and the result of a query of its own, called "highest".',
      ],
    ],
  ],

  'window functions': [
    [
      PG,
      'SELECT id, ROW_NUMBER() OVER (PARTITION BY region ORDER BY total DESC) AS place\nFROM orders',
      [
        START,
        'Show id and the row number in each region, by total, highest first, called "place".',
      ],
    ],
    [
      MS,
      'SELECT region, RANK() OVER (ORDER BY SUM(amount) DESC) AS place\nFROM orders\nGROUP BY region',
      [
        START,
        'Make one group for each region.',
        'Show region and the rank, by the total of amount, highest first, called "place".',
      ],
    ],
    [
      PG,
      'SELECT id, SUM(amount) OVER (ORDER BY ordered_on) AS so_far\nFROM orders',
      [
        START,
        'Show id and the total of amount so far, by ordered on, earliest first, called "so far".',
      ],
    ],
    [
      MY,
      'SELECT id, LAG(total) OVER (ORDER BY ordered_on) AS before_it\nFROM orders',
      [
        START,
        'Show id and total of the row before it, by ordered on, earliest first, called "before it".',
      ],
    ],
    [
      PG,
      'SELECT id, amount, SUM(amount) OVER (PARTITION BY region, city)\nFROM orders',
      [
        START,
        'Show id, amount and the total of amount in each combination of region and city.',
      ],
    ],
  ],

  'order and cut': [
    [
      PG,
      'SELECT name FROM customers ORDER BY name',
      ['Start with customers.', 'Show name.', 'Sort by name.'],
    ],
    [
      PG,
      'SELECT id FROM orders\nORDER BY ordered_on DESC\nLIMIT 10 OFFSET 20',
      [
        START,
        'Show id.',
        'Sort by ordered on, latest first.',
        'Skip the first 20 rows.',
        'Keep the first 10 rows.',
      ],
    ],
    [
      MS,
      'SELECT TOP (5) WITH TIES region, SUM(amount) AS sales\nFROM orders\nGROUP BY region\nORDER BY sales DESC',
      [
        START,
        'Make one group for each region.',
        'Show region and the total of amount, called "sales".',
        'Sort by sales, highest first.',
        'Keep the first 5 rows, and any that are equal to the last one.',
      ],
    ],
    [
      MS,
      'SELECT id\nFROM orders\nORDER BY created_at\nOFFSET 20 ROWS\nFETCH NEXT 10 ROWS ONLY',
      [
        START,
        'Show id.',
        'Sort by created at, earliest first.',
        'Skip the first 20 rows.',
        'Keep the first 10 rows.',
      ],
    ],
    [
      MS,
      'SELECT TOP 10 id FROM orders',
      [START, 'Show id.', 'Keep 10 rows, in no set order.'],
    ],
    // In MySQL the first of two numbers is how many are skipped.
    [
      MY,
      'SELECT id FROM orders ORDER BY id LIMIT 20, 10',
      [
        START,
        'Show id.',
        'Sort by id.',
        'Skip the first 20 rows.',
        'Keep the first 10 rows.',
      ],
    ],
    [
      PG,
      'SELECT name, city FROM customers ORDER BY 2 FETCH FIRST 1 ROW ONLY',
      [
        'Start with customers.',
        'Show name and city.',
        'Sort by city.',
        'Keep the first row.',
      ],
    ],
    [
      MY,
      'SELECT region, COUNT(*)\nFROM orders\nGROUP BY region\nORDER BY region, COUNT(*) DESC',
      [
        START,
        'Make one group for each region.',
        'Show region and the number of orders.',
        'Sort by region, and then by the number of orders, highest first.',
      ],
    ],
    [
      PG,
      'SELECT name FROM customers ORDER BY name DESC',
      [
        'Start with customers.',
        'Show name.',
        'Sort by name, from last to first.',
      ],
    ],
    // Known to be numbers by the last word of their names.
    ...['total', 'unit_price', 'tax_amount', 'visit_count'].map((name) => [
      PG,
      `SELECT id FROM orders ORDER BY ${name} DESC`,
      [START, 'Show id.', `Sort by ${name.replace('_', ' ')}, highest first.`],
    ]),
  ],

  together: [
    [
      PG,
      'SELECT city FROM shops\nUNION\nSELECT city FROM offices',
      [
        'Take the rows of the first query.',
        'Put the rows of the next query under them, and take out rows that are exactly alike.',
      ],
    ],
    [
      MY,
      'SELECT city FROM shops\nUNION ALL\nSELECT city FROM offices\nORDER BY city',
      [
        'Take the rows of the first query.',
        'Put the rows of the next query under them.',
        'Sort by city.',
      ],
    ],
    [
      MS,
      'SELECT city FROM shops\nINTERSECT\nSELECT city FROM offices',
      [
        'Take the rows of the first query.',
        'Keep only the rows that the next query gives too. Rows that are exactly alike are there once.',
      ],
    ],
    [
      PG,
      'SELECT city FROM shops\nEXCEPT\nSELECT city FROM offices',
      [
        'Take the rows of the first query.',
        'Take out the rows that the next query gives. Rows that are exactly alike are there once.',
      ],
    ],
    [
      PG,
      'SELECT city FROM shops\nUNION ALL\nSELECT city FROM offices\nUNION ALL\nSELECT city FROM stores',
      [
        'Take the rows of the first query.',
        'Put the rows of the next query under them.',
        'Put the rows of the next query under them.',
      ],
    ],
  ],

  functions: [
    [
      PG,
      "SELECT id FROM orders WHERE ordered_on >= CURRENT_DATE - INTERVAL '30 days'",
      [
        START,
        'Keep only the rows where ordered on is on or after 30 days before today.',
        'Show id.',
      ],
    ],
    [
      MS,
      'SELECT id FROM orders WHERE created_at < DATEADD(day, -7, GETDATE())',
      [
        START,
        'Keep only the rows where created at is before 7 days before now.',
        'Show id.',
      ],
    ],
    [
      MY,
      'SELECT id FROM orders WHERE YEAR(ordered_on) = 2027',
      [
        START,
        'Keep only the rows where the year of ordered on is 2027.',
        'Show id.',
      ],
    ],
    [
      PG,
      "SELECT id, COALESCE(note, 'none') FROM orders WHERE TRIM(city) <> ''",
      [
        START,
        "Keep only the rows where city without spaces around it isn't an empty text.",
        'Show id and note, or none when it is empty.',
      ],
    ],
    [
      PG,
      "SELECT id FROM orders\nWHERE DATE_TRUNC('month', ordered_on) = DATE_TRUNC('month', CURRENT_DATE)",
      [
        START,
        'Keep only the rows where the month of ordered on is the month of today.',
        'Show id.',
      ],
    ],
  ],

  changes: [
    [
      PG,
      "DELETE FROM orders WHERE status = 'new'",
      ['Delete from orders the rows where status is new.'],
    ],
    [MY, 'delete from order_lines;', ['Delete every row of order lines.']],
    [
      MS,
      "UPDATE orders\nSET status = 'paid',\n    note = NULL\nWHERE id = 3",
      [
        'Change in orders the rows where id is 3.',
        'Set status to paid.',
        'Set note to empty.',
      ],
    ],
    [
      MY,
      'update products set price = price * 1.05 where id = 3;',
      [
        'Change in products the rows where id is 3.',
        'Set price to price times 1.05.',
      ],
    ],
    [
      PG,
      'UPDATE orders SET total = 0',
      ['Change every row of orders.', 'Set total to 0.'],
    ],
    [
      PG,
      "INSERT INTO orders (region, amount) VALUES\n  ('North', 10),\n  ('South', 20)",
      [
        'Add 2 rows to orders, with values for region and amount.',
        'Row 1: region is North and amount is 10.',
        'Row 2: region is South and amount is 20.',
      ],
    ],
    [
      MS,
      "INSERT INTO orders (region, amount, status)\nVALUES (N'North', 10, 'new'), (N'South', 20, 'new'), (N'West', 5, 'new')",
      [
        'Add 3 rows to orders, with values for region, amount and status.',
        'Row 1: region is North, amount is 10 and status is new.',
        'Row 2: region is South, amount is 20 and status is new.',
        'Row 3: region is West, amount is 5 and status is new.',
      ],
    ],
    [
      PG,
      "INSERT INTO orders (region, amount)\nSELECT region, amount FROM old_orders WHERE status = 'paid'",
      ['Add the result of a query of its own to orders.'],
    ],
  ],
};

describe('AC-6: every part of R11 has its steps', () => {
  test('each part has at least five queries', () => {
    for (const cases of Object.values(PARTS)) {
      expect(cases.length).toBeGreaterThanOrEqual(5);
    }
  });

  describe.each(Object.entries(PARTS))('%s', (_, cases) => {
    test.each(cases)('%s: %s', (database, sql, steps) => {
      expect(stepsOf(sql, database)).toEqual(steps);
      expect(first(sql, database).unread).toEqual([]);
    });
  });

  test('DISTINCT ON keeps the first row of each', () => {
    expect(
      stepsOf(
        'SELECT DISTINCT ON (customer_id) customer_id, total FROM orders ORDER BY customer_id, ordered_on DESC',
      ),
    ).toContain('Keep only the first row for each customer id.');
  });
});

describe('AC-6: each value in what is shown', () => {
  // [database, value, its words], as in SELECT value FROM orders.
  test.each([
    [PG, "'paid'", 'paid'],
    [PG, "'New York'", '"New York"'],
    [PG, "'O''Brien'", '"O\'Brien"'],
    [PG, "''", 'an empty text'],
    [MY, '"paid"', 'paid'],
    [MS, "N'paid'", 'paid'],
    [PG, "'2027-01-31'", 'January 31, 2027'],
    [PG, "DATE '2028-02-29'", 'February 29, 2028'],
    [PG, "'2027-01-31 13:30'", 'January 31, 2027 at 13:30'],
    [PG, "TIMESTAMP '2027-01-31 00:00:00'", 'January 31, 2027'],
    [PG, '100', '100'],
    [PG, '0', '0'],
    [PG, 'NULL', 'empty'],
    [PG, 'TRUE', 'true'],
    [PG, 'COUNT(*)', 'the number of orders'],
    [PG, 'COUNT(email)', 'the number of rows with an email'],
    [PG, 'COUNT(phone)', 'the number of rows with a phone'],
    [PG, 'COUNT(DISTINCT city)', 'the number of different values of city'],
    [PG, 'SUM(amount)', 'the total of amount'],
    [PG, 'AVG(amount)', 'the average of amount'],
    [PG, 'MIN(amount)', 'the lowest amount'],
    [PG, 'MAX(amount)', 'the highest amount'],
    [PG, 'MIN(ordered_on)', 'the earliest value of ordered on'],
    [PG, 'MAX(created_at)', 'the latest value of created at'],
    [PG, 'MIN(ship_date)', 'the earliest ship date'],
    [
      PG,
      "COUNT(*) FILTER (WHERE status = 'paid')",
      'the number of orders, only where status is paid',
    ],
    [PG, 'amount + tax', 'amount plus tax'],
    [PG, 'amount - discount', 'amount minus discount'],
    [PG, 'amount * 2', 'amount times 2'],
    [PG, 'amount / 2', 'amount divided by 2'],
    [PG, 'amount % 2', 'what is left of amount divided by 2'],
    [PG, '(price - cost) * quantity', '(price minus cost) times quantity'],
    [PG, 'first_name || last_name', 'first name and last name put together'],
    [
      MY,
      "CONCAT(first_name, ' ', last_name)",
      'first name, " " and last name put together',
    ],
    [PG, 'CURRENT_DATE', 'today'],
    [PG, 'NOW()', 'now'],
    [MS, 'GETDATE()', 'now'],
    [PG, 'CURRENT_TIMESTAMP', 'now'],
    [PG, 'CURRENT_DATE - 30', '30 days before today'],
    [PG, "ordered_on - INTERVAL '30 days'", '30 days before ordered on'],
    [PG, "ordered_on + INTERVAL '30 days'", '30 days after ordered on'],
    [PG, "CURRENT_DATE - INTERVAL '1 month'", '1 month before today'],
    [MS, 'DATEADD(day, -30, ordered_on)', '30 days before ordered on'],
    [MS, 'DATEADD(month, 1, ordered_on)', '1 month after ordered on'],
    [MY, 'DATE_SUB(ordered_on, INTERVAL 30 DAY)', '30 days before ordered on'],
    [PG, "DATE_TRUNC('month', ordered_on)", 'the month of ordered on'],
    [PG, "DATE_TRUNC('month', ordered_on)::date", 'the month of ordered on'],
    [
      PG,
      "CAST(DATE_TRUNC('month', ordered_on) AS date)",
      'the month of ordered on',
    ],
    [PG, 'EXTRACT(YEAR FROM ordered_on)', 'the year of ordered on'],
    [MY, 'YEAR(ordered_on)', 'the year of ordered on'],
    [MY, 'MONTH(ordered_on)', 'the month number of ordered on'],
    [MS, 'DATEPART(month, ordered_on)', 'the month number of ordered on'],
    [MY, 'DATE(created_at)', 'the date of created at'],
    [PG, 'created_at::date', 'the date of created at'],
    [MS, 'CAST(created_at AS date)', 'the date of created at'],
    [
      MS,
      'DATEDIFF(day, ordered_on, shipped_on)',
      'the number of days from ordered on to shipped on',
    ],
    [
      MY,
      'DATEDIFF(shipped_on, ordered_on)',
      'the number of days from ordered on to shipped on',
    ],
    [PG, 'COALESCE(discount, 0)', 'discount, or 0 when it is empty'],
    [MS, 'ISNULL(discount, 0)', 'discount, or 0 when it is empty'],
    [MY, 'IFNULL(discount, 0)', 'discount, or 0 when it is empty'],
    [
      PG,
      'COALESCE(mobile, phone, email)',
      "the first of mobile, phone and email that isn't empty",
    ],
    [PG, 'NULLIF(quantity, 0)', 'quantity, or empty when it is 0'],
    [PG, 'UPPER(city)', 'city in capitals'],
    [PG, 'LOWER(city)', 'city in small letters'],
    [PG, 'TRIM(city)', 'city without spaces around it'],
    [PG, 'LENGTH(city)', 'the number of characters in city'],
    [MS, 'LEN(city)', 'the number of characters in city'],
    [MS, 'LEFT(zip, 3)', 'the first 3 characters of zip'],
    [MS, 'RIGHT(zip, 3)', 'the last 3 characters of zip'],
    [PG, 'SUBSTRING(code, 2, 3)', '3 characters of code from number 2'],
    [
      PG,
      "REPLACE(street, 'St', 'Road')",
      'street with "St" replaced by "Road"',
    ],
    [PG, 'ROUND(amount, 2)', 'amount rounded to 2 decimals'],
    [PG, 'ROUND(amount)', 'amount rounded to a whole number'],
    [PG, 'FLOOR(amount)', 'amount rounded down'],
    [PG, 'CEIL(amount)', 'amount rounded up'],
    [PG, 'ABS(amount)', 'amount without its minus sign'],
    [PG, 'CAST(code AS int)', 'code as a whole number'],
    [PG, 'code::numeric', 'code as a number'],
    [MS, 'CAST(code AS decimal(10, 2))', 'code as a number with 2 decimals'],
    [MS, 'CAST(id AS varchar(20))', 'id as text'],
    [PG, 'id::text', 'id as text'],
    [PG, 'CAST(code AS timestamp)', 'code as a date and time'],
    [PG, 'code::boolean', 'code as true or false'],
    [PG, 'note::json', 'note as `json`'],
    [
      PG,
      "CASE WHEN total > 100 THEN 'big' END",
      'big when total is more than 100, and otherwise empty',
    ],
    [
      PG,
      "CASE priority WHEN 1 THEN 'high' ELSE 'low' END",
      'high when priority is 1, and otherwise low',
    ],
    [
      PG,
      "STRING_AGG(name, ', ')",
      'all values of name in one text, with ", " between them',
    ],
    [MY, 'GROUP_CONCAT(name)', 'all values of name in one text'],
    [
      PG,
      '(SELECT MAX(price) FROM products)',
      'the result of a query of its own',
    ],
    [PG, 'score_v2(amount)', 'the result of `score_v2(amount)`'],
    [
      PG,
      'DENSE_RANK() OVER (PARTITION BY region ORDER BY ordered_on)',
      'the rank without gaps in each region, by ordered on, earliest first',
    ],
    [
      PG,
      'NTILE(4) OVER (ORDER BY ordered_on)',
      'which of 4 equal parts it is in, by ordered on, earliest first',
    ],
    [
      PG,
      'LEAD(amount) OVER (ORDER BY ordered_on)',
      'amount of the row after it, by ordered on, earliest first',
    ],
    [
      PG,
      'LAG(amount, 2) OVER (ORDER BY ordered_on)',
      'amount of 2 rows before it, by ordered on, earliest first',
    ],
    [
      PG,
      'SUM(amount) OVER (PARTITION BY region)',
      'the total of amount in each region',
    ],
    [PG, 'SUM(amount) OVER ()', 'the total of amount over all rows'],
    [
      PG,
      'AVG(amount) OVER (ORDER BY ordered_on ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)',
      'the average of amount over the row and the 2 before it, by ordered on, earliest first',
    ],
  ])('%s: %s', (database, value, text) => {
    const steps = stepsOf(`SELECT ${value}\nFROM orders`, database);
    expect(steps.at(-1)).toBe(`Show ${text}.`);
  });

  test('COUNT(*) over a join counts rows', () => {
    expect(
      stepsOf(
        'SELECT COUNT(*)\nFROM orders o\nJOIN customers c ON o.customer_id = c.customer_id',
      ).at(-1),
    ).toBe('Show the number of rows.');
  });

  test('another frame is quoted', () => {
    const [, show] = stepsOf(
      'SELECT SUM(amount) OVER (ORDER BY ordered_on ROWS BETWEEN 1 FOLLOWING AND 2 FOLLOWING) FROM orders',
    );
    expect(show).toContain('over `ROWS BETWEEN 1 FOLLOWING AND 2 FOLLOWING`');
  });
});

describe('AC-6: each condition', () => {
  test.each([
    [PG, "status = 'paid'", 'status is paid'],
    [PG, "status <> 'paid'", "status isn't paid"],
    [PG, "status != 'paid'", "status isn't paid"],
    [PG, 'amount > 100', 'amount is more than 100'],
    [PG, 'amount < 100', 'amount is less than 100'],
    [PG, 'amount >= 100', 'amount is at least 100'],
    [PG, 'amount <= 100', 'amount is at most 100'],
    [PG, "ordered_on > '2027-01-01'", 'ordered on is after January 1, 2027'],
    [PG, "ordered_on < '2027-01-01'", 'ordered on is before January 1, 2027'],
    [
      PG,
      "ordered_on >= '2027-01-01'",
      'ordered on is on or after January 1, 2027',
    ],
    [
      PG,
      "ordered_on <= DATE '2027-01-01'",
      'ordered on is on or before January 1, 2027',
    ],
    [PG, 'ordered_on <= CURRENT_DATE', 'ordered on is on or before today'],
    [MS, 'created_at < GETDATE()', 'created at is before now'],
    [PG, "status IN ('a', 'b', 'c')", 'status is a, b or c'],
    [PG, "status IN ('a', 'b')", 'status is a or b'],
    [PG, 'id IN (7)', 'id is 7'],
    [PG, "status NOT IN ('a', 'b', 'c')", "status isn't a, b or c"],
    [
      PG,
      'id NOT IN (SELECT order_id FROM returns)',
      "id isn't in the result of a query of its own",
    ],
    [PG, 'amount BETWEEN 1 AND 10', 'amount is from 1 to 10'],
    [PG, 'amount NOT BETWEEN 1 AND 10', "amount isn't from 1 to 10"],
    [
      PG,
      "ordered_on BETWEEN '2027-01-01' AND '2027-01-31'",
      'ordered on is from January 1, 2027 to January 31, 2027',
    ],
    [PG, "name LIKE 'An%'", 'name starts with "An"'],
    [PG, "name LIKE '%an'", 'name ends with "an"'],
    [MY, "name LIKE '%an%'", 'name contains "an"'],
    [PG, "name NOT LIKE 'An%'", 'name doesn\'t start with "An"'],
    [PG, "name NOT LIKE '%an'", 'name doesn\'t end with "an"'],
    [PG, "name NOT LIKE '%an%'", 'name doesn\'t contain "an"'],
    [PG, "name ILIKE 'an%'", 'name starts with "an"'],
    [PG, "code LIKE 'a_b%'", 'code fits the pattern "a_b%"'],
    [PG, "code NOT LIKE 'a_b%'", 'code doesn\'t fit the pattern "a_b%"'],
    [PG, 'email IS NULL', 'email is empty'],
    [PG, 'email IS NOT NULL', 'email is filled in'],
    [
      PG,
      'EXISTS (SELECT 1 FROM returns r WHERE r.order_id = orders.id)',
      'there is a matching row in returns',
    ],
    [
      PG,
      'EXISTS (SELECT 1 FROM returns r JOIN refunds f ON r.id = f.id)',
      'a query of its own finds a row',
    ],
    [
      PG,
      'NOT EXISTS (SELECT 1 FROM returns r JOIN refunds f ON r.id = f.id)',
      'a query of its own finds no row',
    ],
    [PG, 'active IS TRUE', 'active is true'],
    [PG, 'active', 'active is true'],
    [PG, 'NOT active', 'active is false'],
    [
      PG,
      "city = 'Rome' AND amount > 5 AND active",
      'city is Rome, and amount is more than 5, and active is true',
    ],
    [PG, "city = 'Rome' OR city = 'Lima'", 'city is Rome or city is Lima'],
    [
      PG,
      "NOT (city = 'Rome' OR city = 'Lima')",
      'not (city is Rome or city is Lima)',
    ],
  ])('%s: %s', (database, condition, text) => {
    const sql = `SELECT id\nFROM orders\nWHERE ${condition}`;
    expect(stepsOf(sql, database)[1]).toBe(`Keep only the rows where ${text}.`);
  });
});

describe('Names', () => {
  test.each([
    [PG, 'SELECT "Order ID" FROM "order_lines"', 'order lines', 'Order ID'],
    [MS, 'SELECT [Order ID] FROM [Order Lines]', 'Order Lines', 'Order ID'],
    [MY, 'SELECT `ordered_on` FROM `orders`', 'orders', 'ordered on'],
    [PG, 'SELECT amt FROM OrderLines', 'OrderLines', 'amt'],
  ])('%s: %s', (database, sql, table, column) => {
    expect(stepsOf(sql, database)).toEqual([
      `Start with ${table}.`,
      `Show ${column}.`,
    ]);
  });

  test('a column has its table behind it only when two tables use the name', () => {
    const show = (columns) =>
      stepsOf(
        `SELECT ${columns}\nFROM orders o\nJOIN customers c ON o.customer_id = c.customer_id`,
      ).at(-1);
    expect(show('o.id, c.id')).toBe('Show id of orders and id of customers.');
    expect(show('o.id, c.name')).toBe('Show id and name.');
    expect(show('o.id, o.total')).toBe('Show id and total.');
  });
});

describe('AC-8: the lines each part came from', () => {
  const LONG = `-- Paid orders
SELECT
  o.region,
  SUM(o.amount) AS total
FROM orders o
LEFT JOIN customers c
  ON o.customer_id = c.customer_id
WHERE o.status = 'paid'
  AND o.ordered_on >= '2027-01-01'
GROUP BY o.region
HAVING SUM(o.amount) > 100

/* the best */
ORDER BY total DESC
LIMIT 10;`;

  test('AC-7: of every step, in the order of R9', () => {
    const { from, to, steps } = first(LONG);
    expect([from, to]).toEqual([2, 15]);
    expect(steps.map((step) => [step.text, step.from, step.to])).toEqual([
      [START, 5, 5],
      [
        'Add customers, where customer id of orders is customer id of customers. Orders without a match stay, with nothing in the columns of customers.',
        6,
        7,
      ],
      [
        'Keep only the rows where status is paid and ordered on is on or after January 1, 2027.',
        8,
        9,
      ],
      ['Make one group for each region.', 10, 10],
      [
        'Keep only the groups where the total of amount is more than 100.',
        11,
        11,
      ],
      ['Show region and the total of amount, called "total".', 2, 4],
      ['Sort by total, highest first.', 14, 14],
      ['Keep the first 10 rows.', 15, 15],
    ]);
  });

  test('of a query inside another, counted in the whole text', () => {
    const { steps } = first(
      "WITH paid AS (\n  SELECT region\n  FROM orders\n  WHERE status = 'paid'\n)\nSELECT region\nFROM paid",
    );
    expect(steps).toMatchObject([
      {
        from: 1,
        to: 5,
        inside: [
          { text: START, from: 3, to: 3, inside: [] },
          {
            text: 'Keep only the rows where status is paid.',
            from: 4,
            to: 4,
            inside: [],
          },
          { text: 'Show region.', from: 2, to: 2, inside: [] },
        ],
      },
      { text: 'Start with paid.', from: 7, to: 7, inside: [] },
      { text: 'Show region.', from: 6, to: 6, inside: [] },
    ]);
  });

  test('of what is easy to miss', () => {
    const { easy } = first(
      "SELECT id, CASE WHEN total > 9 THEN 'big' END\nFROM orders\nWHERE status = 'paid'\nORDER BY name",
    );
    expect(easy).toHaveLength(3);
    for (const [text, line] of [
      ['Anything else is left empty.', 1],
      ['If a row has no status, it is left out.', 3],
      ['Two rows with the same name can come in any order.', 4],
    ]) {
      expect(easy).toContainEqual(
        expect.objectContaining({ text, from: line, to: line }),
      );
    }
  });
});

describe('A query inside a query has its own steps', () => {
  test.each([
    [
      'as a table',
      "SELECT t.city FROM (SELECT city FROM shops WHERE state = 'TX') t",
      'Start with the result',
      [
        'Start with shops.',
        'Keep only the rows where state is TX.',
        'Show city.',
      ],
    ],
    [
      'in a condition',
      'SELECT name FROM customers WHERE id IN (SELECT customer_id FROM orders)',
      'Keep only',
      [START, 'Show customer id.'],
    ],
    [
      'in EXISTS, without what it shows',
      'SELECT c.name FROM customers c WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id)',
      'Keep only',
      [
        START,
        'Keep only the rows where customer id of orders is customer id of customers.',
      ],
    ],
    [
      'as a value',
      'SELECT name, (SELECT MAX(total) FROM orders) FROM customers',
      'Show',
      [START, TOGETHER, 'Show the highest total.'],
    ],
    [
      'the first of two together',
      'SELECT city FROM shops UNION SELECT name FROM offices',
      'Take the rows',
      ['Start with shops.', 'Show city.'],
    ],
    [
      'the next of two together',
      'SELECT city FROM shops UNION SELECT name FROM offices',
      'Put the rows',
      ['Start with offices.', 'Show name.'],
    ],
    [
      'that is added to a table',
      'INSERT INTO orders (id) SELECT id FROM old_orders',
      'Add the result',
      ['Start with old orders.', 'Show id.'],
    ],
  ])('%s', (_, sql, start, inside) => {
    expect(insideOf(sql, start)).toEqual(inside);
  });

  test('a step without one has nothing inside', () => {
    for (const { inside } of first('SELECT id FROM orders').steps) {
      expect(inside).toEqual([]);
    }
  });
});

describe('AC-7: in one sentence', () => {
  test.each([
    [
      "SELECT region, SUM(amount) AS total\nFROM orders\nWHERE status = 'paid' AND ordered_on >= '2027-01-01'\nGROUP BY region\nORDER BY total DESC",
      'For each region, the total of amount for orders where status is paid, since January 1, 2027, highest first.',
    ],
    [
      "SELECT SUM(amount) FROM orders WHERE status = 'paid'",
      'The total of amount for orders where status is paid.',
    ],
    [
      "SELECT SUM(amount) FROM orders WHERE ordered_on >= '2027-01-01'",
      'The total of amount for orders, since January 1, 2027.',
    ],
    // Two conditions on a date are no "since".
    [
      "SELECT SUM(amount) FROM orders WHERE ordered_on >= '2027-01-01' AND ordered_on < '2027-02-01'",
      'The total of amount for orders where ordered on is on or after January 1, 2027 and ordered on is before February 1, 2027.',
    ],
    [
      "SELECT SUM(amount) FROM orders WHERE status = 'paid' OR ordered_on >= '2027-01-01'",
      'The total of amount for orders where status is paid or ordered on is on or after January 1, 2027.',
    ],
    [
      "SELECT COUNT(*) FROM orders WHERE status = 'paid'",
      'The number of orders where status is paid.',
    ],
    [
      'SELECT region, COUNT(*) FROM orders GROUP BY region',
      'For each region, the number of orders.',
    ],
    [
      "SELECT DATE_TRUNC('month', ordered_on), SUM(amount) FROM orders GROUP BY DATE_TRUNC('month', ordered_on)",
      'For each month of ordered on, the total of amount for orders.',
    ],
    [
      "SELECT name, city FROM customers WHERE state = 'TX'",
      'The name and city of customers where state is TX.',
    ],
    ['SELECT * FROM orders', 'Every column of orders.'],
    ['SELECT a, b, c, d FROM orders', 'The a, b, c and d of orders.'],
    ['SELECT a, b, c, d, e FROM orders', '5 columns of orders.'],
    ['SELECT a, b, c, d, e, f, g FROM orders', '7 columns of orders.'],
    [
      'SELECT name, city FROM customers ORDER BY name LIMIT 10',
      'The name and city of customers, sorted by name, only the first 10.',
    ],
    [
      'SELECT id, ordered_on FROM orders ORDER BY ordered_on DESC LIMIT 10',
      'The id and ordered on of orders, latest first, only the first 10.',
    ],
    [
      'SELECT total, name FROM orders JOIN customers USING (customer_id)',
      'The total and name of orders with customers.',
    ],
    [
      'SELECT total, name FROM orders JOIN customers USING (customer_id) JOIN regions USING (region_id)',
      'The total and name of orders with customers and regions.',
    ],
    [
      'SELECT DISTINCT city FROM customers',
      'The different values of city in customers.',
    ],
    [
      'SELECT city FROM shops UNION SELECT city FROM offices',
      'The rows of 2 queries together. Rows that are exactly alike are there once.',
    ],
    [
      'SELECT city FROM shops UNION ALL SELECT city FROM offices',
      'The rows of 2 queries together.',
    ],
    [
      'SELECT city FROM shops INTERSECT SELECT city FROM offices',
      'The rows that 2 queries both give.',
    ],
    [
      'SELECT city FROM shops EXCEPT SELECT city FROM offices',
      "The rows of one query that another doesn't give.",
    ],
  ])('%s', (sql, text) => {
    const { sentence, sentenceWhy } = first(sql);
    expect(sentence?.text).toBe(text);
    expect(sentenceWhy).toBe('');
  });

  test.each([
    ["DELETE FROM orders WHERE status = 'new'"],
    ['DELETE FROM orders'],
    ['UPDATE orders SET total = 0 WHERE id = 3'],
    ['INSERT INTO orders (id, total) VALUES (1, 2), (3, 4)'],
  ])('a change has its first step: %s', (sql) => {
    const { sentence, steps, row, rowWhy } = first(sql);
    expect(sentence.text).toBe(steps[0].text);
    expect(row).toBeNull();
    expect(rowWhy).toBe('');
  });
});

describe('AC-11: one row is', () => {
  test.each([
    ['SELECT region, SUM(total) FROM orders GROUP BY region', 'a region.'],
    [
      'SELECT region, city, SUM(total) FROM orders GROUP BY region, city',
      'a combination of region and city.',
    ],
    [
      "SELECT DATE_TRUNC('month', ordered_on), SUM(total) FROM orders GROUP BY DATE_TRUNC('month', ordered_on)",
      'a month.',
    ],
    ['SELECT DISTINCT city FROM customers', 'a city. Each is there once.'],
    ['SELECT id FROM orders', 'an order.'],
    ['SELECT id FROM order_lines', 'an order line.'],
    ['SELECT id FROM companies', 'a company.'],
    ['SELECT id FROM addresses', 'an address.'],
    ['SELECT id FROM people', 'a person.'],
    ['SELECT id FROM users', 'a user.'],
    ['SELECT id FROM order_fact', 'a row of order fact.'],
    ['SELECT id FROM address', 'a row of address.'],
    [
      'SELECT o.id FROM orders o JOIN customers c ON o.customer_id = c.customer_id',
      'an order with a customer. If an order can have several customers, that order is there several times.',
    ],
    [
      'SELECT c.name FROM customers c JOIN orders o ON c.customer_id = o.customer_id',
      'a customer with an order. If a customer can have several orders, that customer is there several times.',
    ],
    [
      'SELECT p.id FROM products p CROSS JOIN sizes s',
      'a product with a size. Every product is there with every size.',
    ],
    [
      'SELECT city FROM shops UNION ALL SELECT city FROM offices',
      'a row of one of the queries.',
    ],
  ])('%s', (sql, text) => {
    const { row, rowWhy } = first(sql);
    expect(row?.text).toBe(`One row is ${text}`);
    expect(rowWhy).toBe('');
  });

  test('a total without groups has one row', () => {
    expect(first('SELECT SUM(total) FROM orders').row.text).toBe(
      'There is one row.',
    );
  });

  test('after two joins there is an "If" for each', () => {
    const { text } = first(
      'SELECT o.id FROM orders o JOIN customers c ON o.customer_id = c.customer_id JOIN regions r ON c.region_id = r.region_id',
    ).row;
    expect(text.match(/\bIf an? /g)).toHaveLength(2);
  });
});

const JOIN = 'JOIN customers c ON o.customer_id = c.customer_id';
const TIE = 'can come in any order';
const CUT = 'When they are equal at the cut, either one can be left out.';
const NO_STATUS = 'If a row has no status, it is left out.';
const KEPT =
  'Orders without a customer are kept, with nothing in the columns of customers.';
const ONE_ROW = 'You always get one row, also when nothing matches.';

describe('AC-9, AC-10: easy to miss, when it holds', () => {
  test.each([
    [
      PG,
      `SELECT o.id FROM orders o ${JOIN}`,
      'Orders without a customer are left out.',
    ],
    [
      PG,
      `SELECT o.id FROM orders o INNER ${JOIN}`,
      'Customers without an order are left out.',
    ],
    [PG, `SELECT o.id, c.name FROM orders o LEFT ${JOIN}`, KEPT],
    [PG, `SELECT o.id FROM orders o LEFT ${JOIN} WHERE o.total > 5`, KEPT],
    [
      PG,
      `SELECT o.id FROM orders o RIGHT ${JOIN}`,
      'Customers without an order are kept, with nothing in the columns of orders.',
    ],
    [PG, `SELECT o.id FROM orders o FULL ${JOIN}`, KEPT],
    [PG, "SELECT id FROM orders WHERE status = 'paid'", NO_STATUS],
    [PG, "SELECT id FROM orders WHERE status <> 'paid'", NO_STATUS],
    [PG, "SELECT id FROM orders WHERE status IN ('a', 'b')", NO_STATUS],
    [
      PG,
      'SELECT id FROM orders WHERE total BETWEEN 1 AND 10',
      'If a row has no total, it is left out.',
    ],
    [
      PG,
      "SELECT id FROM orders WHERE status = 'paid' AND (state = 'TX' OR state = 'OH')",
      NO_STATUS,
    ],
    [
      PG,
      'SELECT id FROM orders ORDER BY total',
      'Two rows with the same total can come in any order.',
    ],
    [PG, 'SELECT id FROM orders ORDER BY total LIMIT 10', CUT],
    [MS, 'SELECT TOP 10 id FROM orders ORDER BY total', CUT],
    [
      PG,
      'SELECT COUNT(email) FROM customers',
      "If a row has no email, it isn't counted.",
    ],
    ...['SUM', 'AVG', 'MIN', 'MAX'].map((name) => [
      PG,
      `SELECT ${name}(amount) FROM orders`,
      'Empty values of amount are skipped.',
    ]),
    [
      PG,
      'SELECT AVG(amount) FROM orders',
      'Empty values of amount are skipped. The average is over the rows that have one.',
    ],
    [PG, 'SELECT COUNT(*) FROM orders WHERE total > 5', ONE_ROW],
    [
      PG,
      "SELECT id FROM customers WHERE name LIKE 'a%'",
      'Capitals count: "a" doesn\'t find "A".',
    ],
    [
      PG,
      "SELECT id FROM customers WHERE name ILIKE 'a%'",
      "Capitals don't count.",
    ],
    ...[MS, MY].map((database) => [
      database,
      "SELECT id FROM customers WHERE name LIKE 'a%'",
      "Capitals mostly don't count here. It depends on how the database was set up.",
    ]),
    [
      PG,
      "SELECT CASE WHEN total > 9 THEN 'big' END FROM orders",
      'Anything else is left empty.',
    ],
  ])('%s: %s', (database, sql, text) => {
    expect(easyOf(sql, database)).toContain(text);
  });

  test('a column that is compared twice is said once', () => {
    const said = easyOf('SELECT id FROM orders WHERE total > 1 AND total < 9');
    expect(said).toBe('If a row has no total, it is left out.');
  });
});

describe("AC-9, AC-10: easy to miss, when it doesn't hold", () => {
  test.each([
    // The left join is undone.
    [
      PG,
      `SELECT o.id FROM orders o LEFT ${JOIN} WHERE c.state = 'TX'`,
      'are kept',
    ],
    [
      PG,
      `SELECT o.id FROM orders o LEFT ${JOIN} WHERE c.customer_id IS NULL`,
      'are kept',
    ],
    // It can be a column of either table, so it isn't known.
    [
      PG,
      `SELECT o.id FROM orders o LEFT ${JOIN} WHERE state = 'TX'`,
      'are kept',
    ],
    // The next join drops those without a customer.
    [
      PG,
      `SELECT o.id FROM orders o LEFT ${JOIN} JOIN regions r ON c.region_id = r.region_id`,
      'Orders without a customer are kept',
    ],
    [PG, `SELECT o.id FROM orders o LEFT ${JOIN}`, 'are left out'],
    [PG, 'SELECT o.id FROM orders o CROSS JOIN customers c', 'are left out'],
    // Not every row has to pass.
    [
      PG,
      "SELECT id FROM orders WHERE status = 'paid' OR total > 100",
      'If a row',
    ],
    [
      PG,
      "SELECT id FROM orders WHERE total > 1 AND (status = 'a' OR city = 'b')",
      'no status',
    ],
    [PG, "SELECT id FROM orders WHERE NOT (status = 'paid')", 'If a row'],
    [PG, 'SELECT id FROM orders WHERE status IS NULL', 'If a row'],
    [
      PG,
      "SELECT id FROM orders WHERE COALESCE(status, 'paid') = 'paid'",
      'If a row',
    ],
    [
      PG,
      "SELECT id, CASE WHEN status = 'paid' THEN 1 ELSE 0 END FROM orders",
      'If a row',
    ],
    // No two rows are the same there.
    [
      PG,
      'SELECT region, COUNT(*) FROM orders GROUP BY region ORDER BY region',
      TIE,
    ],
    [PG, 'SELECT DISTINCT city FROM customers ORDER BY city', TIE],
    [PG, 'SELECT id FROM orders LIMIT 10', TIE],
    [PG, 'SELECT id FROM orders ORDER BY total', 'at the cut'],
    [MS, 'SELECT TOP 10 WITH TIES id FROM orders ORDER BY total', 'at the cut'],
    [
      PG,
      'SELECT id FROM orders ORDER BY total FETCH FIRST 5 ROWS WITH TIES',
      'at the cut',
    ],
    [PG, 'SELECT COUNT(*) FROM customers', "isn't counted"],
    [PG, 'SELECT COUNT(1) FROM customers', "isn't counted"],
    [PG, 'SELECT SUM(COALESCE(amount, 0)) FROM orders', 'skipped'],
    [PG, 'SELECT region, SUM(total) FROM orders GROUP BY region', 'one row'],
    [PG, 'SELECT SUM(total) FROM orders HAVING SUM(total) > 100', 'one row'],
    [PG, 'SELECT SUM(total) OVER () FROM orders', 'one row'],
    [PG, 'SELECT SUM(total) FROM orders OFFSET 1', 'one row'],
    [PG, "SELECT id FROM customers WHERE name = 'a'", 'Capitals'],
    [
      PG,
      "SELECT CASE WHEN total > 9 THEN 'big' ELSE 'small' END FROM orders",
      'Anything else',
    ],
  ])('%s: %s has no "%s"', (database, sql, text) => {
    expect(easyOf(sql, database)).not.toContain(text);
  });

  test.each([
    'SELECT id FROM orders LIMIT 10',
    'SELECT * FROM orders',
    'SELECT city FROM shops UNION SELECT city FROM offices',
  ])('a trap of the query checker is not repeated: %s', (sql) => {
    expect(first(sql).easy).toEqual([]);
  });
});

// Whether a period follows the quote isn't said, so it is left off.
const cant = (steps) =>
  words(steps)
    .filter((text) => text.startsWith("I can't explain this part: "))
    .map((text) => text.replace(/\.$/, ''));
const cantRead = (quote) => `I can't explain this part: \`${quote}\``;
const COULD = "A part I can't read could change this.";

describe("AC-12: what can't be read", () => {
  // [name, database, query, how the quote starts, its line].
  test.each([
    [
      'FROM',
      MS,
      'SELECT region\nFROM sales\nPIVOT (SUM(amount) FOR quarter IN ([Q1], [Q2])) AS p',
      'PIVOT (SUM(amount)',
      3,
    ],
    [
      'FROM, with a part of the rows',
      PG,
      'SELECT region\nFROM sales\nTABLESAMPLE SYSTEM (10)',
      'TABLESAMPLE',
      3,
    ],
    [
      'GROUP BY',
      PG,
      'SELECT region\nFROM sales\nGROUP BY\nROLLUP (region)',
      'ROLLUP (region)',
      4,
    ],
    [
      'GROUP BY, in MySQL',
      MY,
      'SELECT region\nFROM sales\nGROUP BY region\nWITH ROLLUP',
      'WITH ROLLUP',
      4,
    ],
  ])(
    'in %s, it is quoted and nothing is guessed',
    (_, database, sql, start, line) => {
      const { sentence, sentenceWhy, row, rowWhy, unread, steps } = first(
        sql,
        database,
      );
      expect(unread).toHaveLength(1);
      expect(unread[0]).toMatchObject({ from: line });
      expect(unread[0].quote.startsWith(start)).toBe(true);
      expect(cant(steps)).toEqual([cantRead(unread[0].quote)]);
      expect(words(steps)).toContain('Show region.');
      expect([sentence, sentenceWhy]).toEqual([null, COULD]);
      expect([row, rowWhy]).toEqual([null, COULD]);
    },
  );

  test('in WHERE, the sentence and "One row is" are left out', () => {
    const { sentence, sentenceWhy, row, rowWhy, unread } = first(
      "SELECT id\nFROM orders\nWHERE code ~ '^A[0-9]+'",
    );
    expect(unread).toHaveLength(1);
    expect(unread[0]).toMatchObject({ from: 3, to: 3 });
    expect(unread[0].quote).toContain("~ '^A[0-9]+'");
    expect([sentence, sentenceWhy]).toEqual([null, COULD]);
    expect([row, rowWhy]).toEqual([null, COULD]);
  });

  test('in what is shown, only the sentence is left out', () => {
    const { sentence, sentenceWhy, row, unread } = first(
      "SELECT id,\n  payload->>'city'\nFROM events",
    );
    expect(unread).toHaveLength(1);
    expect(unread[0]).toMatchObject({ from: 2, to: 2 });
    expect(sentence).toBeNull();
    expect(sentenceWhy).not.toBe('');
    expect(row.text).toBe('One row is an event.');
  });

  test.each([
    'DROP TABLE carts',
    'TRUNCATE TABLE carts',
    'CREATE TABLE carts (id int)',
  ])('a whole statement: %s', (sql) => {
    const [one, two] = explain(
      `${sql};\nSELECT id FROM orders;`,
      PG,
    ).statements;
    expect(one.steps).toHaveLength(1);
    expect(cant(one.steps)).toEqual([cantRead(sql)]);
    expect(one.unread).toMatchObject([{ quote: sql, from: 1, to: 1 }]);
    expect([one.sentence, one.row]).toEqual([null, null]);
    expect(words(two.steps)).toEqual([START, 'Show id.']);
    expect(two.unread).toEqual([]);
  });

  test('only the first line is quoted, up to 60 characters', () => {
    const quoteOf = (sql) =>
      explain(`${sql};\nSELECT 1`, PG).statements[0].unread[0].quote;
    expect(quoteOf('CREATE TABLE carts (\n  id int\n)')).toBe(
      'CREATE TABLE carts (',
    );
    const long = `DROP TABLE ${'x'.repeat(100)}`;
    // Whether dots follow, or come in place of the last ones, isn't said.
    expect(quoteOf(long).slice(0, 57)).toBe(long.slice(0, 57));
    expect(quoteOf(long).length).toBeLessThanOrEqual(63);
  });

  test("a function that isn't known is no unread part", () => {
    const { unread, sentence } = first(
      'SELECT id, score_v2(amount) FROM orders',
    );
    expect(unread).toEqual([]);
    expect(sentence).not.toBeNull();
  });
});

describe('AC-13: a change of every row comes first', () => {
  test.each([
    [PG, 'DELETE FROM orders', 'This deletes every row of orders.'],
    [MY, 'delete from order_lines;', 'This deletes every row of order lines.'],
    [MS, 'UPDATE orders SET total = 0', 'This changes every row of orders.'],
    // The WHERE is of the query inside.
    [
      PG,
      'UPDATE orders SET total = (SELECT MAX(price) FROM products WHERE id = 1)',
      'This changes every row of orders.',
    ],
    [
      PG,
      '-- WHERE id = 3\nDELETE FROM orders',
      'This deletes every row of orders.',
    ],
  ])('%s: %s', (database, sql, text) => {
    expect(first(sql, database).danger).toMatchObject({ text });
  });

  test.each([
    'DELETE FROM orders WHERE id = 3',
    'UPDATE orders SET total = 0 WHERE id = 3',
    'INSERT INTO orders (id) VALUES (1)',
    'SELECT id FROM orders',
  ])('not here: %s', (sql) => {
    expect(first(sql).danger).toBeNull();
  });
});

describe('R8: several statements', () => {
  test('each is explained by itself, with its own lines', () => {
    const { statements } = explain(
      "SELECT id FROM orders;\n\n-- Old ones; all of them\nDELETE FROM carts;\nUPDATE shops\nSET city = 'a;b'\nWHERE id = 3;",
      PG,
    );
    expect(statements.map(({ from, to }) => [from, to])).toEqual([
      [1, 1],
      [4, 4],
      [5, 7],
    ]);
    expect(statements.map(({ danger }) => danger?.text)).toEqual([
      undefined,
      'This deletes every row of carts.',
      undefined,
    ]);
    expect(words(statements[2].steps)).toEqual([
      'Change in shops the rows where id is 3.',
      'Set city to "a;b".',
    ]);
  });

  test('the same statement twice is there twice', () => {
    const { statements } = explain('SELECT 1;\nSELECT 1;', PG);
    expect(statements.map(({ from }) => from)).toEqual([1, 2]);
  });
});

describe('AC-14: what is never explained as if it were whole', () => {
  test.each(['', '   ', '\n\n  \n'])('%j is empty', (text) => {
    expect(explain(text, PG)).toMatchObject({ isEmpty: true, statements: [] });
  });

  test('text without a word that a query starts with is no SQL', () => {
    expect(explain('Dear team,\nhere are the numbers', PG)).toMatchObject({
      isEmpty: false,
      isSql: false,
      statements: [],
    });
  });

  test.each([
    ["SELECT id\nFROM orders\nWHERE city = 'Rome", 'quote', 3],
    ['SELECT id\nFROM "orders', 'quote', 2],
    ['SELECT id\n/* all of them\nFROM orders', 'comment', 2],
    ['SELECT id\nFROM orders\nWHERE id IN (1, 2', 'parenthesis', 3],
  ])('%j has something open', (sql, what, line) => {
    const { isEmpty, isSql, open, statements } = explain(sql, PG);
    expect([isEmpty, isSql]).toEqual([false, true]);
    expect(open).toEqual([{ what, line }]);
    expect(statements).toEqual([]);
  });

  test('a ")" that closes nothing has its line', () => {
    const { open, closed } = explain(
      'SELECT id\nFROM orders\nWHERE id = 5)',
      PG,
    );
    expect([open, closed]).toEqual([[], [3]]);
  });

  test('a complete query is SQL, with nothing open', () => {
    expect(explain('SELECT id FROM orders', PG)).toMatchObject({
      isEmpty: false,
      isSql: true,
      open: [],
      closed: [],
    });
  });
});

describe("AC-15: the SQL of this site's own tools", () => {
  const samplesOf = (tool) =>
    JSON.parse(
      readFileSync(new URL(`../${tool}/sample.json`, import.meta.url), 'utf8'),
    );
  test.each(DATABASES)('in %s', (database) => {
    const written = [
      ...samplesOf('data-profile-queries')
        .tables.map((table) => changeDatabase(table, database))
        .flatMap((table) => [
          profileQuery(table),
          checksQuery(table),
          ...listChecks(table).map((check) => rowsQuery(table, check)),
        ]),
      ...samplesOf('join-checker').joins.map((one) =>
        allSql({ ...one, database }),
      ),
      ...samplesOf('window-function-builder').queries.map((one) =>
        windowSql({ ...one, database }),
      ),
      ...samplesOf('category-cleaner').cleanups.map((one) =>
        sqlFor({ ...one, database }),
      ),
      ...samplesOf('test-data-maker').sets.map((one) =>
        rowsSql({ ...one, database }, 5),
      ),
    ].filter(Boolean);
    expect(written.length).toBeGreaterThan(40);
    for (const sql of written) {
      const { statements } = explain(sql, database);
      expect(statements.length, sql).toBeGreaterThan(0);
      const quotes = statements
        .flatMap(({ unread }) => unread)
        .map(({ quote }) => quote);
      expect(
        quotes.filter((quote) => !quote.startsWith('CREATE TABLE')),
        sql,
      ).toEqual([]);
    }
  });
});

// Every text of an explanation, with its lines.
const inside = (steps) =>
  steps.flatMap((step) => [step, ...inside(step.inside)]);
const partsOf = ({ danger, sentence, row, steps, easy }) =>
  [danger, sentence, row, ...inside(steps), ...easy].filter(Boolean);
const QUERIES = Object.values(PARTS)
  .flat()
  .map(([database, sql]) => [database, sql]);

describe('Whatever the query is', () => {
  test('AC-16: no words promise anything or hold an em dash', () => {
    for (const [database, sql] of QUERIES) {
      for (const { text } of partsOf(first(sql, database))) {
        expect(text).not.toMatch(/\b(?:correct|safe|fast)\b|\u2014/i);
      }
    }
  });

  test('a name has no underscore, except in backticks', () => {
    for (const [database, sql] of [
      ...QUERIES,
      [PG, 'SELECT my_score(total_amount), sub_total FROM order_lines'],
    ]) {
      for (const { text } of partsOf(first(sql, database))) {
        expect(text.replace(/`[^`]*`/g, '')).not.toContain('_');
      }
    }
  });

  test('AC-8: every part has lines inside its statement', () => {
    for (const [database, sql] of QUERIES) {
      const { from, to, ...statement } = first(sql, database);
      for (const part of partsOf(statement)) {
        expect(part.from).toBeGreaterThanOrEqual(from);
        expect(part.to).toBeGreaterThanOrEqual(part.from);
        expect(part.to).toBeLessThanOrEqual(to);
      }
    }
  });

  test('a piece of a query never throws', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...QUERIES),
        fc.nat(400),
        fc.nat(400),
        fc.constantFrom(...DATABASES),
        ([, sql], from, length, database) => {
          const { open, isSql, statements } = explain(
            sql.slice(from % sql.length).slice(0, length),
            database,
          );
          expect(Array.isArray(statements)).toBe(true);
          if (open.length > 0 || !isSql) expect(statements).toEqual([]);
        },
      ),
      { numRuns: 500 },
    );
  });

  test('words of SQL in any order never throw', () => {
    const PIECES =
      "SELECT FROM WHERE JOIN LEFT ON USING AND OR NOT IN IS NULL LIKE BETWEEN CASE WHEN THEN ELSE END GROUP ORDER BY HAVING LIMIT TOP OVER WITH AS UNION ALL INSERT INTO VALUES UPDATE SET DELETE EXISTS DISTINCT CAST INTERVAL ( ) , . ; * = < - + :: || 1 0 'a' '' _a a b \"c\" caf\u00e9 \u{1F680}".split(
        ' ',
      );
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom(...PIECES), { maxLength: 30 }),
        fc.constantFrom(...DATABASES),
        (pieces, database) => {
          explain(`SELECT ${pieces.join(' ')}`, database);
        },
      ),
      { numRuns: 1000 },
    );
  });

  test.each([
    ['any text', '=1+1\n+3\n-5\n@home\n\u{1F680}'],
    ['a long word', `SELECT ${'x'.repeat(5000)} FROM t`],
    [
      'many parentheses',
      `SELECT ${'('.repeat(1000)}1${')'.repeat(1000)} FROM t`,
    ],
    ['many conditions', `SELECT a FROM t WHERE ${'a = 1 OR '.repeat(500)}b`],
    [
      'names of the language itself',
      'SELECT constructor, __proto__ FROM toString',
    ],
    ['DISTINCT without a column', 'SELECT DISTINCT FROM orders'],
    ['line breaks of Windows', 'SELECT id\r\nFROM orders\r\n'],
  ])('odd: %s', (_, sql) => {
    for (const database of DATABASES) {
      expect(() => explain(sql, database)).not.toThrow();
    }
  });
});

describe('AC-17: 500 lines take less than a second', () => {
  test.each([
    [
      'one query',
      `SELECT\n${Array.from({ length: 497 }, (_, at) => `  COALESCE(a_${at}, 0) AS b_${at}`).join(',\n')}\nFROM orders\nWHERE id = 3`,
    ],
    [
      'many conditions',
      `SELECT id\nFROM orders\nWHERE id = 0\n${Array.from({ length: 497 }, (_, at) => `  OR (a = ${at} AND b > 1)`).join('\n')}`,
    ],
    [
      'many statements',
      Array.from({ length: 500 }, (_, at) => `SELECT a FROM t_${at};`).join(
        '\n',
      ),
    ],
  ])('%s', (_, sql) => {
    expect(sql.split('\n')).toHaveLength(500);
    const start = performance.now();
    expect(explain(sql, PG).statements.at(-1).to).toBe(500);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe('what is said is true', () => {
  const stepsIn = (sql, database = PG) => words(first(sql, database).steps);
  const sentenceIn = (sql, database = PG) =>
    first(sql, database).sentence?.text;
  const rowIn = (sql, database = PG) => first(sql, database).row?.text;

  test.each([
    [
      'UPDATE c SET active = 0 FROM customers c JOIN orders o ON o.customer_id = c.id',
      'Change in customers the rows where customer id of orders is id of customers, looking at orders too.',
      null,
    ],
    [
      'UPDATE c SET active = 0 FROM customers c',
      'Change every row of customers.',
      'This changes every row of customers.',
    ],
    [
      'DELETE FROM orders OUTPUT deleted.id WHERE id = 3',
      'Delete from orders the rows where id is 3.',
      null,
    ],
    [
      'DELETE FROM orders OUTPUT deleted.id',
      'Delete every row of orders.',
      'This deletes every row of orders.',
    ],
    [
      'DELETE c FROM customers c LEFT JOIN orders o ON o.customer_id = c.id',
      'Delete every row of customers, looking at orders too.',
      'This deletes every row of customers.',
    ],
  ])('the rows that change: %s', (sql, step, danger) => {
    const found = first(sql, MS);
    expect(found.steps[0].text).toBe(step);
    expect(found.danger?.text ?? null).toBe(danger);
  });
  test('a DELETE with a limit does not delete every row', () => {
    const { steps, danger } = first(
      'DELETE FROM orders ORDER BY id LIMIT 10',
      MY,
    );
    expect(steps[0].text).toBe('Delete from orders some rows.');
    expect(danger).toBeNull();
  });

  const LEFT = 'FROM customers c LEFT JOIN orders o ON o.customer_id = c.id';
  test.each([
    [
      `SELECT c.name ${LEFT} WHERE o.id IS NULL`,
      'The name of customers without orders.',
      'One row is a customer without an order.',
    ],
    [
      `SELECT c.name ${LEFT}`,
      'The name of customers with or without orders.',
      'One row is a customer with or without an order. If a customer can have several orders, that customer is there several times.',
    ],
    [
      'SELECT DISTINCT o.* FROM orders o JOIN order_lines l ON l.order_id = o.id',
      undefined,
      'Each different row is there once.',
    ],
    [
      'SELECT DISTINCT ON (customer_id) customer_id, total FROM orders ORDER BY customer_id, ordered_on DESC',
      'The customer id and total of orders, sorted by customer id, and then by ordered on, latest first, only the first row for each customer id.',
      'One row is a customer id. Each is there once.',
    ],
    [
      'SELECT COUNT(*) FROM orders HAVING COUNT(*) > 5',
      undefined,
      'There is one row, or none when it is left out.',
    ],
    ['SELECT STDDEV(amount) FROM orders', undefined, 'There is one row.'],
    ['SELECT score_v2(amount) FROM orders', undefined, undefined],
    ['SELECT (ARRAY_AGG(name))[1] FROM orders', undefined, undefined],
    [
      'SELECT id FROM orders ORDER BY id LIMIT 10 OFFSET 20',
      'The id of orders, sorted by id, only 10 after the first 20.',
      'One row is an order.',
    ],
    [
      'SELECT a FROM x UNION ALL SELECT a FROM y ORDER BY a LIMIT 10',
      'The rows of 2 queries together, sorted by a, only the first 10.',
      'One row is a row of one of the queries.',
    ],
    [
      '(SELECT a FROM x UNION SELECT a FROM y) INTERSECT SELECT a FROM z',
      'The rows of 3 queries, put together or taken out step by step.',
      'One row is a row of one of the queries.',
    ],
    [
      'SELECT a.x FROM a CROSS JOIN b WHERE a.id = b.id',
      undefined,
      'One row is a row of a with a row of b.',
    ],
    [
      "SELECT DATE_TRUNC('month', created_at) AS created_at, COUNT(*) FROM orders GROUP BY created_at",
      undefined,
      'One row is a created at.',
    ],
    [
      'SELECT EXTRACT(MONTH FROM ordered_on), COUNT(*) FROM orders GROUP BY 1',
      undefined,
      'One row is a month number.',
    ],
  ])('%s', (sql, sentence, row) => {
    if (sentence) expect(sentenceIn(sql)).toBe(sentence);
    expect(rowIn(sql)).toBe(row);
  });

  test('the sort comes before the first row is taken', () => {
    const all = stepsIn(
      'SELECT DISTINCT ON (region) region, total FROM orders ORDER BY region, total DESC',
    );
    expect(all.at(-1)).toBe('Keep only the first row for each region.');
    expect(all.at(-2)).toMatch(/^Sort by /);
  });
  test('TOP in each query of a UNION is said', () => {
    const all = stepsIn(
      'SELECT TOP 10 a FROM x UNION ALL SELECT TOP 5 a FROM y',
      MS,
    );
    const { steps } = first(
      'SELECT TOP 10 a FROM x UNION ALL SELECT TOP 5 a FROM y',
      MS,
    );
    expect(all).toHaveLength(2);
    expect(words(steps[0].inside).at(-1)).toBe(
      'Keep 10 rows, in no set order.',
    );
    expect(words(steps[1].inside).at(-1)).toBe('Keep 5 rows, in no set order.');
  });
  test('a query behind ANY has its steps', () => {
    const { steps } = first(
      'SELECT id FROM a WHERE id = ANY (SELECT id FROM b)',
      PG,
    );
    expect(steps[1].text).toBe(
      'Keep only the rows where id is in the result of a query of its own.',
    );
    expect(words(steps[1].inside)).toEqual(['Start with b.', 'Show id.']);
  });
  test('SQL Server repeats a query without a word for it', () => {
    const sql =
      'WITH tree AS (SELECT id FROM a UNION ALL SELECT a.id FROM a JOIN tree ON a.up = tree.id) SELECT id FROM tree';
    expect(stepsIn(sql, MS)[0]).toContain('again and again');
    expect(stepsIn(sql, PG)[0]).not.toContain('again and again');
  });
  test('groups that HAVING can leave out are not said to be kept', () => {
    const { easy } = first(
      `SELECT c.name, COUNT(o.id) ${LEFT} GROUP BY c.name HAVING COUNT(o.id) > 3`,
    );
    expect(easy.map(({ text }) => text).join()).not.toMatch(/are kept/);
  });

  test.each([
    [PG, 'paid_on = NULL', 'paid on = NULL, which is never true'],
    [PG, 'id NOT IN (1, NULL)', 'id NOT IN (1, NULL), which is never true'],
    [PG, 'id IN (1, NULL)', 'id is 1'],
    [
      PG,
      'id <> ALL (SELECT id FROM b)',
      "id isn't in the result of a query of its own",
    ],
    [PG, 'id = ANY (ids)', 'id is in the list ids'],
    [MS, "code LIKE '%[0-9]%'", 'code fits the pattern "%[0-9]%"'],
    [PG, "code LIKE '10\\%'", 'code is "10%"'],
    [PG, "code LIKE '%50!%%' ESCAPE '!'", 'code contains "50%"'],
    [
      PG,
      "ordered_at <= '2027-01-31 00:00:00'",
      'ordered at is on or before January 31, 2027 at 00:00',
    ],
    [
      MY,
      'ordered_on > CURRENT_DATE - 30',
      'ordered on is after today minus 30',
    ],
    [PG, 'total > -(a + b)', 'total is more than -(a plus b)'],
    [
      PG,
      'total > 1 - COALESCE(discount, 0)',
      'total is more than 1 minus (discount, or 0 when it is empty)',
    ],
  ])('%s: %s', (database, condition, said) => {
    const all = stepsIn(`SELECT id FROM orders WHERE ${condition}`, database);
    expect(all[1]).toBe(`Keep only the rows where ${said}.`);
  });

  test.each([
    [
      PG,
      'LAST_VALUE(x) OVER (PARTITION BY a ORDER BY b)',
      'the last x so far in each a, by b',
    ],
    [
      PG,
      'LAG(total, 1, 0) OVER (ORDER BY id)',
      'total of the row before it, by id, or 0 when there is none',
    ],
    [
      PG,
      "COUNT(*) FILTER (WHERE status = 'paid') OVER (PARTITION BY region)",
      'the number of orders in each region, only where status is paid',
    ],
    [MS, 'ROUND(total, 2, 1)', 'the result of `ROUND(total, 2, 1)`'],
    [
      PG,
      "STRING_AGG(DISTINCT name, '; ' ORDER BY name)",
      'all different values of name in one text, with "; " between them, sorted by name',
    ],
    [MY, 'LENGTH(name)', 'the number of bytes in name'],
    [
      MS,
      'DATEDIFF(year, born_on, GETDATE())',
      'how many times a new year starts from born on to now',
    ],
  ])('%s shows %s', (database, value, said) => {
    expect(stepsIn(`SELECT ${value} FROM orders`, database).at(-1)).toBe(
      `Show ${said}.`,
    );
  });
  test('where empty values go, and how a table is read, is said', () => {
    expect(
      stepsIn('SELECT id FROM orders ORDER BY total DESC NULLS LAST').at(-1),
    ).toBe('Sort by total, highest first, empty ones last.');
    expect(stepsIn('SELECT id FROM orders WITH (NOLOCK)', MS)[0]).toBe(
      'Start with orders. It reads without waiting, so it can see changes that are undone later.',
    );
    const { unread } = first('SELECT id FROM orders WITH (INDEX(3))', MS);
    expect(unread).toHaveLength(1);
    expect(
      first('SELECT 1 FROM a CROSS JOIN LATERAL (SELECT 2) b').unread,
    ).toHaveLength(1);
  });
  test('a name with "time" can be an amount', () => {
    expect(
      stepsIn('SELECT id FROM calls ORDER BY response_time DESC').at(-1),
    ).toBe('Sort by response time, from last to first.');
  });
  test('an INSERT with the usual values adds one row', () => {
    expect(stepsIn('INSERT INTO orders DEFAULT VALUES')).toEqual([
      'Add 1 row to orders, with the usual values of its columns.',
    ]);
  });
});

// What the first people who used it got wrong.
describe('AC-7, AC-9: a list that is made in front', () => {
  const FIRSTS =
    "WITH firsts AS (SELECT customer_id, MIN(ordered_on) AS first_order FROM orders WHERE status <> 'cancelled' GROUP BY customer_id)";
  const sql = `${FIRSTS} SELECT f.customer_id FROM firsts f LEFT JOIN regions r ON r.id = f.region_id WHERE f.first_order >= '2027-01-01' AND r.name <> 'Test'`;

  test('its first order is no "since", and what the WHERE drops is no "or without"', () => {
    expect(first(sql).sentence.text).toBe(
      "The customer id of firsts with regions where first order is on or after January 1, 2027 and name isn't Test.",
    );
  });
  test('says who is left out in that list too, and where', () => {
    expect(words(first(sql).easy)[0]).toBe(
      'In "firsts": if a row has no status, it is left out.',
    );
  });
});

describe('AC-12: a word between a table and its ON', () => {
  test.each([
    [MY, 'USE INDEX (i) ON u.a = t.a', 'JOIN u USE INDEX (i) ON u.a = t.a'],
    [MY, 'FORCE KEY (i) ON u.a = t.a', 'JOIN u FORCE KEY (i) ON u.a = t.a'],
    [PG, 'MATCH_RECOGNIZE (ORDER BY a)', 'JOIN u MATCH_RECOGNIZE (ORDER BY a)'],
  ])(
    '%s: %s is named, and nothing is said about the match',
    (database, odd, join) => {
      const steps = stepsOf(`SELECT * FROM t ${join}`, database);
      expect(steps).toContain('Add u.');
      expect(steps.join(' ')).toContain(odd);
      expect(steps.join(' ')).not.toMatch(/every row of|without a match/);
      expect(first(`SELECT * FROM t ${join}`, database).sentence).toBeNull();
    },
  );
});

// What a visitor who pasted 330 queries found: [database, query, its sentence].
describe('AC-9, AC-11, AC-12: a sentence is never false', () => {
  const FROM = 'SELECT c.name FROM customers c';
  const LEFT = `${FROM} LEFT JOIN orders o ON o.customer_id = c.id`;
  test.each([
    [
      PG,
      `${LEFT} AND o.status = 'paid' WHERE o.id IS NULL`,
      'The name of customers without orders (where status is paid).',
    ],
    [
      PG,
      "SELECT c.region, SUM(o.total) FROM customers c JOIN orders o ON o.customer_id = c.id AND o.status = 'paid' GROUP BY c.region",
      'For each region, the total of total for customers with orders (where status is paid).',
    ],
    [
      PG,
      `${LEFT} WHERE o.id IS NOT NULL`,
      'The name of customers with orders where id of orders is filled in.',
    ],
    [
      PG,
      `${LEFT} JOIN lines l ON l.order_id = o.id`,
      'The name of customers with orders and lines.',
    ],
    [
      PG,
      `${LEFT} LEFT JOIN calls k ON k.order_id = o.id WHERE k.minutes > 5`,
      'The name of customers with orders and calls where minutes is more than 5.',
    ],
    [
      PG,
      `${LEFT} WHERE o.total > 5 OR o.status = 'paid'`,
      'The name of customers with orders where total is more than 5 or status is paid.',
    ],
    [
      PG,
      `${LEFT} WHERE o.total > 5 OR c.city = 'Ede'`,
      'The name of customers with or without orders where total is more than 5 or city is Ede.',
    ],
    [
      PG,
      `${LEFT} WHERE status = 'paid'`,
      'The name of customers with orders (or maybe without) where status is paid.',
    ],
    [
      PG,
      `${FROM} RIGHT JOIN orders o ON o.customer_id = c.id WHERE c.country = 'US'`,
      'The name of orders with customers where country is US.',
    ],
    [
      MY,
      'DELETE FROM orders WHERE total > 5--3 AND id = 7',
      'Delete from orders the rows where total is more than 5 minus -3 and id is 7.',
    ],
    [MY, 'DELETE LOW_PRIORITY FROM orders', 'Delete every row of orders.'],
    [
      MY,
      'DELETE QUICK FROM orders WHERE id = 5',
      'Delete from orders the rows where id is 5.',
    ],
    [
      MY,
      'UPDATE IGNORE orders SET a = 1 WHERE id = 5',
      'Change in orders the rows where id is 5.',
    ],
    [
      PG,
      "SELECT id FROM orders WHERE (created_at, id) > ('2027-01-05', 900)",
      'The id of orders where the combination of created at and id comes after January 5, 2027 and 900, looking at the first one first.',
    ],
    [
      PG,
      'SELECT id FROM t WHERE city = "Paris"',
      'The id of t where city is the same as the column Paris.',
    ],
    [
      PG,
      "SELECT id FROM t WHERE status = 'empty'",
      'The id of t where status is "empty".',
    ],
    [
      MY,
      "SELECT id FROM t WHERE a = 'it\\'s'",
      'The id of t where a is "it\'s".',
    ],
    [
      PG,
      "SELECT id FROM t WHERE a = E'it\\'s' AND b = $$it's$$",
      'The id of t where a is "it\'s" and b is "it\'s".',
    ],
  ])('%s: %s', (database, sql, sentence) => {
    expect(first(sql, database).sentence.text).toBe(sentence);
  });

  test('a comment that MySQL runs is a part that is not explained', () => {
    for (const sql of [
      'SELECT a FROM t /*!50000 WHERE b = 1 */',
      'UPDATE t SET a = 1 /*! WHERE b = 1 */',
    ]) {
      const { sentence, steps, danger } = first(sql, MY);
      expect(sentence).toBeNull();
      expect(danger).toBeNull();
      expect(words(steps).join(' ')).toContain("I can't explain this part");
      // It is a comment in the others.
      expect(first(sql, PG).sentence).not.toBeNull();
    }
  });

  test.each([
    [
      PG,
      'SUM(price) * qty, SUM(price * qty)',
      '(the total of price) times qty and the total of price times qty',
    ],
    [
      PG,
      'a + ROUND(b, 2), ROUND(a + b, 2)',
      'a plus (b rounded to 2 decimals) and (a plus b) rounded to 2 decimals',
    ],
    [
      PG,
      'AVG(COALESCE(score, 0)), COALESCE(AVG(score), 0)',
      'the average of (score, or 0 when it is empty) and the average of score, or 0 when it is empty',
    ],
    [
      PG,
      "CASE WHEN a = 1 THEN CASE WHEN b = 2 THEN 'x' ELSE 'y' END ELSE 'z' END",
      '(x when b is 2, and otherwise y) when a is 1, and otherwise z',
    ],
    [
      PG,
      'EXTRACT(DAY FROM shipped_on - ordered_on)',
      'the number of whole days in shipped on minus ordered on',
    ],
    [
      PG,
      'EXTRACT(HOUR FROM ended_at - started_at)',
      'the result of `EXTRACT(HOUR FROM ended_at - started_at)`',
    ],
    [
      PG,
      "DATE_TRUNC('month', d) + INTERVAL '14 days'",
      '14 days after the start of the month of d',
    ],
    [
      MS,
      'DATEDIFF(hour, a, b)',
      'how many times a new hour starts from a to b',
    ],
    [
      PG,
      'STDDEV(total) OVER (PARTITION BY region)',
      'the result of `STDDEV(total)` in each region',
    ],
  ])('%s: %s', (database, value, said) => {
    expect(stepsOf(`SELECT ${value} FROM t`, database)).toContain(
      `Show ${said}.`,
    );
  });

  test('after the start of a month is not after the month', () => {
    expect(
      stepsOf(
        "SELECT id FROM orders WHERE ordered_on > DATE_TRUNC('month', CURRENT_DATE)",
      ),
    ).toContain(
      'Keep only the rows where ordered on is after the start of the month of today.',
    );
  });

  test('what is easy to miss is not undone by the query', () => {
    expect(
      easyOf("SELECT COALESCE(CASE WHEN a = 1 THEN 'x' END, 'y') FROM t"),
    ).not.toContain('left empty');
    const both = easyOf("SELECT id FROM t WHERE a LIKE 'A%' AND b ILIKE 'b%'");
    expect(both).toContain('Capitals count in a: "a" doesn\'t find "A".');
    expect(both).toContain("Capitals don't count in b.");
    for (const end of ['OFFSET 1', 'LIMIT 0']) {
      expect(first(`SELECT COUNT(*) FROM t ${end}`).row.text).toBe(
        'There would be one row, but it is skipped.',
      );
    }
  });
});

// What a second reading of the code found.
describe('AC-6, AC-9, AC-11: said as it is', () => {
  const LEFT =
    'SELECT c.name FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE';
  test.each([
    [
      PG,
      `${LEFT} o.paid IS NULL`,
      'The name of customers with or without orders where paid is empty.',
    ],
    [
      PG,
      `${LEFT} o.coupon_id IS NULL`,
      'The name of customers with or without orders where coupon id is empty.',
    ],
    [PG, `${LEFT} o.order_id IS NULL`, 'The name of customers without orders.'],
    [
      MY,
      'UPDATE orders o JOIN customers c ON o.customer_id = c.id SET c.vip = 1',
      'Change in customers the rows where customer id of orders is id of customers, looking at orders too.',
    ],
    [
      PG,
      'SELECT id FROM contracts WHERE expires_on >= CURRENT_DATE',
      'The id of contracts where expires on is on or after today.',
    ],
    [MY, 'SELECT SQL_CALC_FOUND_ROWS id FROM t', 'The id of t.'],
    [
      MY,
      'SELECT DISTINCTROW name FROM t',
      'The different values of name in t.',
    ],
    [
      PG,
      'SELECT a FROM t UNION SELECT a FROM u UNION ALL SELECT a FROM v',
      'The rows of 3 queries together. Some that are exactly alike are taken out on the way.',
    ],
  ])('%s: %s', (database, sql, sentence) => {
    expect(first(sql, database).sentence.text).toBe(sentence);
  });

  test('an UPDATE that never says whose column it sets names no table', () => {
    const { steps, danger } = first(
      'UPDATE orders o, customers c SET vip = 1',
      MY,
    );
    expect(danger).toBeNull();
    expect(steps[0].text).toMatch(/^I can't explain this part/);
  });

  test.each([
    [
      PG,
      'SUM(price) - SUM(discount) + SUM(tax)',
      '(the total of price) minus (the total of discount) plus the total of tax',
    ],
    [
      PG,
      'CAST(paid / total AS decimal(5,2))',
      '(paid divided by total) as a number with 2 decimals',
    ],
    [PG, 'CAST(price AS decimal(10,0))', 'price as a whole number'],
    [PG, '-COALESCE(discount, fee)', '-(discount, or fee when it is empty)'],
    [
      MS,
      'CONVERT(varchar(7), ordered_on, 120)',
      'ordered on as text of up to 7 characters, in style 120',
    ],
    [PG, "NOW() - INTERVAL '30 min'", '30 minutes before now'],
    [
      PG,
      'EXTRACT(DAY FROM NOW() - last_login)',
      'the number of whole days in now minus last login',
    ],
    [
      PG,
      'SUM(x) OVER (ROWS BETWEEN 1 PRECEDING AND CURRENT ROW)',
      'the total of x, over `ROWS BETWEEN 1 PRECEDING AND CURRENT ROW`',
    ],
  ])('%s: %s', (database, value, said) => {
    expect(stepsOf(`SELECT ${value} FROM t`, database)).toContain(
      `Show ${said}.`,
    );
  });

  test('a length of time that it does not know is not explained', () => {
    expect(
      stepsOf("SELECT NOW() - INTERVAL '1 decade' FROM t").join(' '),
    ).toMatch(/I can't explain this part: `NOW\(\) - INTERVAL '1 decade'`/);
  });
});

// Queries of every kind with all that is said about them. Each was read by hand and
// compared with the query before it went in the list.
describe('everything that is said about a query', () => {
  const all = JSON.parse(
    readFileSync(new URL('./testExplained.json', import.meta.url), 'utf8'),
  );
  const deep = (steps) =>
    steps.map(({ text, inside }) =>
      inside.length > 0 ? [text, ...deep(inside)] : text,
    );

  test.each(all)('$database, $name', ({ database, sql, says }) => {
    expect(
      explain(sql, database).statements.map((one) => ({
        sentence: one.sentence?.text ?? null,
        row: one.row?.text ?? null,
        ...(one.danger && { danger: one.danger.text }),
        easy: words(one.easy),
        steps: deep(one.steps),
      })),
    ).toEqual(says);
  });
});

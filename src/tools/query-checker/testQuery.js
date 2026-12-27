import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A query with this text, for the tests of this tool. whys: { [line]: reason },
// with lines counted from 1. The ids of the lines are l1, l2.
export const queryOf = (text, { whys = {}, ...parts } = {}) => ({
  ...createItem(sheet, 'q1', '2027-05-20T09:00:00.000Z'),
  ...parts,
  lines: text.split('\n').map((line, index) => {
    const words = line.trimStart();
    const spaces = line.length - words.length;
    return newRow(sheet, 'lines', `l${index + 1}`, {
      text: words,
      indent: spaces ? String(spaces) : '',
      why: whys[index + 1] ?? '',
    });
  }),
});

// Every short name of R9 with its two lines of R10, and a statement in which only
// that is found. sayIt: the name behind "Line 7: " in the callout.
export const EVERY = [
  {
    id: 'nowhere',
    sql: "UPDATE orders SET status = 'new';",
    name: 'Every row changes',
    why: 'Without WHERE, this can change the whole table.',
    check:
      'Add a WHERE. Then run a SELECT with that WHERE first, and count the rows.',
  },
  {
    id: 'nowhere',
    sql: 'DELETE FROM carts;',
    name: 'Every row is deleted',
    why: 'Without WHERE, this can empty the whole table.',
    check:
      'Add a WHERE. Then run a SELECT with that WHERE first, and count the rows.',
  },
  {
    id: 'notin',
    sql: 'SELECT id FROM customers WHERE id NOT IN (SELECT customer_id FROM orders);',
    name: 'NOT IN can return nothing',
    sayIt: 'NOT IN can return nothing',
    why: 'One empty value in the list, and you get no rows at all.',
    check:
      'Can that column be empty? Add WHERE ... IS NOT NULL to the inner query, or use NOT EXISTS. If NULL is in the list itself, take it out.',
  },
  {
    id: 'null',
    sql: 'SELECT id FROM orders WHERE paid_on = NULL;',
    name: '= NULL is never true',
    sayIt: '= NULL is never true',
    why: 'Nothing is equal to NULL, not even NULL. This never matches a row.',
    check: 'Use IS NULL or IS NOT NULL.',
  },
  {
    id: 'lastday',
    sql: "SELECT id FROM orders WHERE ordered_on BETWEEN '2027-05-01' AND '2027-05-31';",
    name: 'A date range can miss most of its last day',
    sayIt: 'a date range can miss most of its last day',
    why: 'If the column has a time, the range stops at 12:00 a.m., as the last day starts.',
    check:
      'Does the column have a time? Then use >= the first day and < the day after the last.',
  },
  {
    id: 'leftjoin',
    sql: "SELECT o.id FROM orders o LEFT JOIN payments p ON p.order_id = o.id WHERE p.status = 'paid';",
    name: 'A left join that acts like an inner join',
    sayIt: 'a left join that acts like an inner join',
    why: 'LEFT JOIN keeps the rows without a match. WHERE takes them out again, because their values are empty.',
    check:
      'Do you want to keep the rows without a match? Then move the condition to ON.',
  },
  {
    id: 'nolink',
    sql: 'SELECT o.id FROM orders o, customers c;',
    name: 'Tables with nothing linking them',
    sayIt: 'tables with nothing linking them',
    why: 'Every row of one table is paired with every row of the other.',
    check:
      'Say which columns link the tables, or write CROSS JOIN if you mean it.',
  },
  {
    id: 'andor',
    sql: "SELECT id FROM orders WHERE city = 'Paris' OR city = 'Rome' AND total > 10;",
    name: 'AND goes before OR',
    sayIt: 'AND goes before OR',
    why: 'a OR b AND c means a OR (b AND c).',
    check: 'Put parentheses around what belongs together.',
  },
  {
    id: 'zero',
    sql: 'SELECT total / quantity FROM orders;',
    name: 'Dividing by zero',
    sayIt: 'dividing by zero',
    why: 'One zero stops the whole query. In MySQL, that row gets an empty result.',
    check: 'Can it be 0? Use NULLIF(..., 0).',
  },
  {
    id: 'whole',
    sql: 'SELECT COUNT(*) / 7 FROM orders;',
    name: 'Whole numbers lose their decimals',
    sayIt: 'whole numbers lose their decimals',
    why: 'In this database, 1 / 2 is 0.',
    check: 'Multiply the top number by 1.0 before you divide.',
  },
  {
    id: 'limit',
    sql: 'SELECT id FROM orders LIMIT 10;',
    name: 'A row limit without an order',
    sayIt: 'a row limit without an order',
    why: 'The database picks which rows you get, and can pick others next time.',
    check:
      'Add ORDER BY, and end it with a column that has no ties, such as the ID.',
  },
  {
    id: 'distinct',
    sql: 'SELECT DISTINCT c.city FROM customers c JOIN orders o ON o.customer_id = c.id;',
    name: 'DISTINCT can hide repeated rows',
    sayIt: 'DISTINCT can hide repeated rows',
    why: 'The join may repeat rows. DISTINCT hides that here, but a SUM or COUNT would still count them twice.',
    check: 'Take DISTINCT out and count the rows. Which join repeats them?',
  },
  {
    id: 'union',
    sql: 'SELECT city FROM shops UNION SELECT city FROM offices;',
    name: 'UNION drops rows that are the same',
    sayIt: 'UNION drops rows that are the same',
    why: 'Two rows that happen to be the same become one, so totals can come out too low. It is also slower.',
    check: 'Do you want that? If not, use UNION ALL.',
  },
  {
    id: 'star',
    sql: 'SELECT * FROM orders;',
    name: 'SELECT * takes every column',
    sayIt: 'SELECT * takes every column',
    why: 'When someone adds or moves a column, your result changes too.',
    check: 'Name the columns you need.',
  },
];

import { expect, test } from 'vitest';
import { linksInWords, linksText } from './linkWords.js';
import { diagramOf, KEY, SHOP } from './testDiagram.js';

test.each([
  [
    'many to one',
    ['orders', 'customer_id', { to: 'customers' }],
    ['customers', 'id', KEY],
    'Each row in orders has one row in customers, through customer_id. A row in customers can have many rows in orders.',
  ],
  [
    'one to one',
    ['passports', 'person_id', { to: 'people', link: 'one' }],
    ['people', 'id', KEY],
    'Each row in passports has one row in people, through person_id. A row in people has one row in passports at most.',
  ],
  [
    'many to many',
    ['products', 'tag', { to: 'tags', link: 'both' }],
    ['tags', 'id', KEY],
    'A row in products can have many rows in tags, through tag. A row in tags can have many rows in products.',
  ],
  [
    'to its own table',
    ['employees', 'manager_id', { to: 'employees' }],
    ['employees', 'id', KEY],
    'Each row in employees can point to another row in employees, through manager_id.',
  ],
  [
    'many to one, with a column',
    ['orders', 'customer_id', { to: 'customers.id' }],
    ['customers', 'id', KEY],
    'Each row in orders has one row in customers, matching customer_id to id. A row in customers can have many rows in orders.',
  ],
  [
    'one to one, with a column',
    ['passports', 'person_id', { to: 'people.id', link: 'one' }],
    ['people', 'id', KEY],
    'Each row in passports has one row in people, matching person_id to id. A row in people has one row in passports at most.',
  ],
  [
    'many to many, with a column',
    ['products', 'tag', { to: 'tags.id', link: 'both' }],
    ['tags', 'id', KEY],
    'A row in products can have many rows in tags, matching tag to id. A row in tags can have many rows in products.',
  ],
  [
    'to its own table, with a column',
    ['employees', 'manager_id', { to: 'employees.id' }],
    ['employees', 'id', KEY],
    'Each row in employees can point to another row in employees, matching manager_id to id.',
  ],
  [
    'with a column of the same name',
    ['orders', 'customer_id', { to: 'customers.customer_id' }],
    ['customers', 'customer_id', KEY],
    'Each row in orders has one row in customers, through customer_id. A row in customers can have many rows in orders.',
  ],
])('AC-25: %s', (_, from, to, words) => {
  expect(linksInWords(diagramOf([from, to]))).toEqual([words]);
});

test('AC-25: there is one for each link, in the order of the columns', () => {
  expect(linksInWords(SHOP)).toEqual([
    'Each row in orders has one row in customers, through customer_id. A row in customers can have many rows in orders.',
    'Each row in order_lines has one row in orders, through order_id. A row in orders can have many rows in order_lines.',
    'Each row in order_lines has one row in products, through product_id. A row in products can have many rows in order_lines.',
  ]);
  expect(linksInWords(diagramOf([['orders', 'order_id', KEY]]))).toEqual([]);
});

test('a link to a table that is not in the list has one too', () => {
  expect(
    linksInWords(diagramOf([['orders', 'customer_id', { to: 'customers' }]])),
  ).toEqual([
    'Each row in orders has one row in customers, through customer_id. A row in customers can have many rows in orders.',
  ]);
});

test('AC-26: the copy has the title and a point for each link', () => {
  // The spec doesn't say if an underscore gets a backslash in front, as it does in
  // "Copy as Markdown". Both are fine here.
  expect(linksText(SHOP).replaceAll('\\_', '_').trimEnd()).toBe(
    `## Online store

- Each row in orders has one row in customers, through customer_id. A row in customers can have many rows in orders.
- Each row in order_lines has one row in orders, through order_id. A row in orders can have many rows in order_lines.
- Each row in order_lines has one row in products, through product_id. A row in products can have many rows in order_lines.`,
  );
});

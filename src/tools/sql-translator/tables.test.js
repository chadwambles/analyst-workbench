import { describe, expect, test } from 'vitest';
import {
  addRows,
  createItem,
  deleteRows,
  holdRow,
  newRow,
  restoreRow,
} from '../../lib/sheet/work.js';
import { shape } from './sheet.js';
import { addPasted, columnProblem, keyNotes, tableProblem } from './tables.js';

const made = () => {
  let count = 0;
  return () => `n${(count += 1)}`;
};
const blank = { ...createItem(shape, 'a', 'now'), direction: 'words' };
const add = (text, table = 'tables', item = blank) =>
  addPasted(item, table, text, made());
const short = ({ tables, columns }) =>
  tables.map(({ id, name }) => [
    name,
    ...columns
      .filter((one) => one.table === id)
      .map(({ name: own, type, key, to }) =>
        [own, type, key === 'key' && 'key', to && `-> ${to}`]
          .filter(Boolean)
          .join(' '),
      ),
  ]);

const SHOP = `CREATE TABLE customers (customer_id int PRIMARY KEY, name varchar(80), code text);
CREATE TABLE orders (
  order_id int PRIMARY KEY,
  customer_id int REFERENCES customers(customer_id),
  code text REFERENCES customers(code),
  ordered_at timestamp DEFAULT now()
);`;
const shop = add(SHOP).item;

describe('Adding tables', () => {
  test('AC-47: CREATE TABLE fills in tables, columns, types, keys and links, and names what was skipped', () => {
    for (const table of ['tables', 'columns']) {
      const { item, message, ids } = add(SHOP, table);
      expect(short(item)).toEqual([
        ['customers', 'customer_id number key', 'name text', 'code text'],
        [
          'orders',
          'order_id number key',
          'customer_id number -> customers',
          'code text -> customers.code',
          'ordered_at time',
        ],
      ]);
      expect(message).toBe(
        'Added 2 tables with 7 columns. Left out: default values.',
      );
      expect(ids).toBeUndefined();
    }
  });

  test('a table that is there already, or twice in the text, adds nothing', () => {
    expect(add('CREATE TABLE "Orders" (id int)', 'tables', shop)).toEqual({
      problem: '""Orders"" is in the list already. Nothing was added.',
    });
    expect(
      add('CREATE TABLE a (id int);\nCREATE TABLE A (id int);').problem,
    ).toBe('"A" is in the list already. Nothing was added.');
  });

  test('more than fits adds nothing', () => {
    const many = Array.from(
      { length: 21 },
      (_, index) => `CREATE TABLE t${index} (id int);`,
    ).join('\n');
    expect(add(many).problem).toBe(
      'That would make 21 tables. The limit is 20. Nothing was added.',
    );
    const wide = `CREATE TABLE t (${Array.from({ length: 301 }, (_, index) => `c${index} int`).join(', ')})`;
    expect(add(wide).problem).toBe(
      'That would make 301 columns. The limit is 300. Nothing was added.',
    );
    expect(add(`CREATE TABLE ${'x'.repeat(101)} (id int)`).problem).toBe(
      'A name is 101 characters. The limit is 100. Nothing was added.',
    );
  });

  test('a statement that can not be read says why', () => {
    expect(add('CREATE TABLE a (id int,').problem).toBe(
      'The end of the statement is missing. Nothing was added.',
    );
  });

  test('a table with its columns behind it', () => {
    const { item, message } = add(
      'customers (customer_id, name)\norders: order_id, total',
    );
    expect(short(item)).toEqual([
      ['customers', 'customer_id text', 'name text'],
      ['orders', 'order_id text', 'total text'],
    ]);
    expect(message).toBe('Added 2 tables with 4 columns.');
  });

  test('names on one line, or one on each', () => {
    expect(short(add('customers, orders').item)).toEqual([
      ['customers'],
      ['orders'],
    ]);
    expect(short(add('- customers\n- orders').item)).toEqual([
      ['customers'],
      ['orders'],
    ]);
    expect(add('customers\ta customer\tclients').item.tables[0]).toMatchObject({
      name: 'customers',
      row: 'a customer',
      also: 'clients',
    });
  });
});

describe('Adding columns', () => {
  const names = (result) =>
    result.item.columns
      .slice(shop.columns.length)
      .map(({ table, name, type }) => [
        result.item.tables.find(({ id }) => id === table)?.name,
        name,
        type,
      ]);

  test('AC-48: each name in a list is a column, of the last table', () => {
    expect(names(add('total\nstatus', 'columns', shop))).toEqual([
      ['orders', 'total', 'text'],
      ['orders', 'status', 'text'],
    ]);
    expect(names(add('total, status', 'columns', shop))).toHaveLength(2);
    expect(names(add('"total, all"', 'columns', shop))).toEqual([
      ['orders', '"total, all"', 'text'],
    ]);
  });

  test('a name with its type, also as a database says it', () => {
    expect(
      names(add('total\tdecimal(10,2)\nplaced\tdate', 'columns', shop)),
    ).toEqual([
      ['orders', 'total', 'number'],
      ['orders', 'placed', 'date'],
    ]);
  });

  test('with the table in front, as a database lists its columns', () => {
    expect(
      names(
        add(
          'customers\tregion\tvarchar(20)\norders\tpaid_at\ttimestamp',
          'columns',
          shop,
        ),
      ),
    ).toEqual([
      ['customers', 'region', 'text'],
      ['orders', 'paid_at', 'time'],
    ]);
  });

  test('a table that is not in the list is named', () => {
    expect(add('clients\tregion\ttext', 'columns', shop).problem).toContain(
      'clients',
    );
  });

  test('without any table a column has none', () => {
    const { item } = add('total', 'columns');
    expect(item.columns[0].table).toBe('');
  });
});

describe('What is wrong', () => {
  const problems = (item) => [
    ...item.tables.map((row, index, rows) => tableProblem(row, index, rows)),
    ...item.columns.map((row, index, rows) =>
      columnProblem(row, index, rows, item),
    ),
  ];
  const withColumn = (parts, item = shop) =>
    addRows(item, 'columns', [
      newRow(shape, 'columns', 'x', { table: item.tables[1].id, ...parts }),
    ]);
  const withTable = (name) =>
    addRows(shop, 'tables', [newRow(shape, 'tables', 'y', { name })]);

  test('AC-49: a good list has nothing wrong', () => {
    expect(problems(shop).every((one) => one === null)).toBe(true);
  });

  test.each([
    [{ name: ' ' }, 'Column 8 has no name.'],
    [{ name: 'a.b' }, "Column 8 can't be used: "],
    [{ name: 'ORDER_ID' }, 'orders.ORDER_ID is in "Columns" twice.'],
    [{ name: 'x', table: '' }, '"x" has no table.'],
    [
      { name: 'x', to: 'clients' },
      'orders.x links to "clients", and that table isn\'t in the list.',
    ],
    [
      { name: 'x', to: 'customers.id' },
      'orders.x links to "customers.id", and that column isn\'t in the list.',
    ],
    [{ name: 'x', to: 'customers.code' }, null],
    [{ name: 'x', to: 'Customers(customer_id)' }, null],
    // The name of its schema can be missing in the list.
    [{ name: 'x', to: 'dbo.customers' }, null],
  ])('AC-49: the column %o', (parts, problem) => {
    const found = problems(withColumn(parts)).at(-1);
    if (problem === null) expect(found).toBeNull();
    else expect(found).toContain(problem);
  });

  test.each([
    ['', 'Table 3 has no name.'],
    ['a.b.c.d', "Table 3 can't be used: the name has 4 parts."],
    ['"orders"', '""orders"" is in "Tables" twice.'],
    ['old.orders', 'Two tables are called "orders".'],
  ])('AC-49: the table "%s"', (name, problem) => {
    expect(problems(withTable(name))[2]).toContain(problem);
  });

  test('AC-50: a table goes with its columns, and comes back with them', () => {
    const [{ id }] = shop.tables;
    const held = holdRow(shape, shop, 'tables', id);
    const less = deleteRows(shape, shop, 'tables', [id]);
    expect(short(less)).toEqual([short(shop)[1]]);
    expect(less.columns).toHaveLength(4);
    expect(restoreRow(shape, less, held)).toEqual(shop);
  });

  test('a key of two columns is explained', () => {
    const { item } = add(
      'CREATE TABLE order_lines (order_id int, line int, PRIMARY KEY (order_id, line))',
    );
    expect(keyNotes(item)).toEqual([
      'order_lines has a key of two columns, order_id and line. They are unique only together. One of them alone can repeat.',
    ]);
    expect(keyNotes(shop)).toEqual([]);
  });
});

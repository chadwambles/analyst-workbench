import { describe, expect, test } from 'vitest';
import { linksOf, tablesOf } from './tables.js';
import { diagramOf, KEY, SHOP } from './testDiagram.js';

const namesOf = (diagram) =>
  tablesOf(diagram).map(({ name, columns }) => [
    name,
    columns.map((column) => column.name),
  ]);
// Where a link goes, from a table "here" that is in the list too.
const read = (to, ...tables) => {
  const [link] = linksOf(
    diagramOf([
      ['here', 'x', { to }],
      ...tables.map((table) => [table, 'id', KEY]),
    ]),
  );
  return link;
};

describe('the tables', () => {
  test('are in the order in which they first appear, with their columns', () => {
    expect(namesOf(SHOP)).toEqual([
      ['customers', ['customer_id', 'email']],
      ['orders', ['order_id', 'customer_id']],
      ['order_lines', ['order_id', 'line', 'product_id']],
      ['products', ['product_id']],
    ]);
    expect(tablesOf(SHOP)[3].columns).toEqual([SHOP.columns[7]]);
    expect(tablesOf(diagramOf([]))).toEqual([]);
  });

  test('AC-17: "Orders" and "orders" are one, also with others between', () => {
    expect(
      namesOf(
        diagramOf([
          ['Orders', 'a'],
          ['customers', 'b'],
          [' orders ', 'c'],
        ]),
      ),
    ).toEqual([
      ['Orders', ['a', 'c']],
      ['customers', ['b']],
    ]);
  });

  test('a row without a table or without a name is left out', () => {
    const diagram = diagramOf([
      ['orders', 'a', { to: 'orders' }],
      ['', 'b', { to: 'orders' }],
      ['orders', '  ', { to: 'orders' }],
    ]);
    expect(namesOf(diagram)).toEqual([['orders', ['a']]]);
    expect(linksOf(diagram)).toHaveLength(1);
  });

  test('a table can have any name', () => {
    const names = ['constructor', '__proto__', 'Caf\u00e9 \u{1F680}', '=1+1'];
    const diagram = diagramOf(names.map((name) => [name, 'id', { to: name }]));
    expect(namesOf(diagram)).toEqual(names.map((name) => [name, ['id']]));
    expect(linksOf(diagram).map(({ to, isThere }) => [to, isThere])).toEqual(
      names.map((name) => [name, true]),
    );
    expect(read('toString').isThere).toBe(false);
  });
});

describe('R8: where a link goes', () => {
  test('the links are in the order of the columns', () => {
    expect(linksOf(SHOP)).toEqual([
      {
        column: SHOP.columns[3],
        from: 'orders',
        to: 'customers',
        toColumn: '',
        isThere: true,
        kind: 'many',
      },
      {
        column: SHOP.columns[4],
        from: 'order_lines',
        to: 'orders',
        toColumn: '',
        isThere: true,
        kind: 'many',
      },
      {
        column: SHOP.columns[6],
        from: 'order_lines',
        to: 'products',
        toColumn: 'product_id',
        isThere: true,
        kind: 'many',
      },
    ]);
  });

  test.each([
    ['a table', 'orders', ['orders'], 'orders', ''],
    ['another spelling', ' ORDERS ', ['orders'], 'orders', ''],
    ['a table and a column', 'orders.id', ['orders'], 'orders', 'id'],
    ['its own table', 'here', [], 'here', ''],
    [
      'AC-17: a table with a period',
      'shop.orders',
      ['shop.orders'],
      'shop.orders',
      '',
    ],
    [
      'AC-17: that table and a column',
      'shop.orders.order_id',
      ['shop.orders'],
      'shop.orders',
      'order_id',
    ],
    [
      'the whole name comes first',
      'shop.orders',
      ['shop', 'shop.orders'],
      'shop.orders',
      '',
    ],
    ['only the part before it', 'shop.orders', ['shop'], 'shop', 'orders'],
  ])('%s is there', (_, typed, tables, to, toColumn) => {
    expect(read(typed, ...tables)).toMatchObject({
      to,
      toColumn,
      isThere: true,
    });
  });

  test.each([
    ['without a period', 'customers', [], 'customers'],
    ['the part before the period', 'customers.id', [], 'customers'],
    ['the last period', 'shop.customers.id', [], 'shop.customers'],
    [
      'all of it when a table in the list has a period',
      'shop.customers',
      ['shop.orders'],
      'shop.customers',
    ],
    [
      'with a column behind it, next to one with a period',
      'shop.customers.customer_id',
      ['shop.orders'],
      'shop.customers',
    ],
    [
      'one with a period changes nothing for the others',
      'products.product_id',
      ['shop.orders'],
      'products',
    ],
  ])('not there: %s', (_, typed, tables, to) => {
    expect(read(typed, ...tables)).toMatchObject({ to, isThere: false });
  });

  test('the kind goes with it', () => {
    const diagram = diagramOf(
      ['many', 'one', 'both'].map((link) => ['a', link, { to: 'a', link }]),
    );
    expect(linksOf(diagram).map(({ kind }) => kind)).toEqual([
      'many',
      'one',
      'both',
    ]);
  });
});

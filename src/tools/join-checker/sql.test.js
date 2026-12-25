import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { allSql, queriesOf } from './sql.js';
import { joinOf, LINK } from './testJoin.js';

// The queries run on a real PostgreSQL, inside this test. The numbers are counted
// by hand from these tables. SQL Server and MySQL can't run here. The product owner
// ran those for MySQL by hand, on MySQL 8.0.

const SECOND = 'Can two rows have the same link in the second table?';
const FIRST = 'Can two rows have the same link in the first table?';
const EMPTY = 'Is the link ever empty?';
const NO_MATCH = 'How many rows have no match?';
const HOW_MANY = 'How many rows before and after?';
const SUM = 'Is the sum still right?';
const JOIN = 'The join itself';

let db;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE TABLE orders (id integer, total integer);
    INSERT INTO orders VALUES (1, 10), (7, 20), (3, 30), (4, 40), (NULL, 50);
    CREATE TABLE payments (order_id integer, amount integer, status text);
    INSERT INTO payments VALUES
      (1, 10, 'paid'), (7, 5, 'paid'), (7, 15, 'open'), (9, 90, 'paid'),
      (NULL, 7, 'open');
    CREATE TABLE stock (shop integer, item integer);
    INSERT INTO stock VALUES (1, 1), (1, 2), (2, 1), (NULL, 5);
    CREATE TABLE sales (shop_id integer, item_id integer);
    INSERT INTO sales VALUES (1, 1), (1, 2), (1, 2), (3, 1), (4, NULL);
    CREATE TABLE "order" ("order id" integer, "order total" integer);
    INSERT INTO "order" VALUES (1, 10), (2, 20);
    CREATE TABLE many (id integer, one integer);
    INSERT INTO many SELECT n, 1 FROM generate_series(1, 150) AS n;
    CREATE TABLE more (id integer);
    INSERT INTO more SELECT n FROM generate_series(1, 150) AS n;
    INSERT INTO more SELECT n FROM generate_series(1, 150) AS n;
  `);
}, 30_000);
afterAll(() => db.close());

// Every number in the rows, in order, however the query names its columns.
const numbersIn = (rows) =>
  rows
    .flatMap((row) => Object.values(row))
    .filter((value) => value !== null && /^-?\d+(\.\d+)?$/.test(`${value}`))
    .map(Number);
const sqlOf = (join, name) =>
  queriesOf(join).find((query) => query.name === name).sql;
const rowsFrom = async (join, name) => (await db.query(sqlOf(join, name))).rows;
const numbersFrom = async (join, name) => numbersIn(await rowsFrom(join, name));

const SHOP = {
  rightTwice: 'yes',
  sum: 'a.total',
};
const LOOSE = [{ ...LINK, aEmpty: 'yes', bEmpty: 'yes' }];
const shop = (parts) => joinOf({ ...SHOP, ...parts }, LOOSE);
const PAID = "b.status = 'paid'";

describe('R15: the queries', () => {
  test('are in the order of the spec, each with what it should give', () => {
    expect(queriesOf(shop()).map(({ name, gives }) => [name, gives])).toEqual([
      [SECOND, 'Should give some rows, because you said yes.'],
      [FIRST, 'Should give no rows, because you said no.'],
      [EMPTY, "Should give 0 for each one you said can't be empty."],
      [NO_MATCH, 'These rows disappear, or stay with nothing beside them.'],
      [
        HOW_MANY,
        'Should give the same number twice, if every row stays and none repeats.',
      ],
      [
        SUM,
        'Should give the same number twice, if no row repeats or disappears.',
      ],
      [JOIN, 'This is the join as you described it.'],
    ]);
  });

  test('the sum is only there with a column to add up', () => {
    expect(queriesOf(joinOf()).map(({ name }) => name)).toEqual([
      SECOND,
      FIRST,
      EMPTY,
      NO_MATCH,
      HOW_MANY,
      JOIN,
    ]);
  });

  test.each([
    ['Name both tables', { left: '' }, [LINK]],
    ['Name both tables', { right: '"payments' }, [LINK]],
    ['Add a link', {}, []],
    ['Name both columns', {}, [{ ...LINK, b: '' }]],
    ['Name both columns', {}, [LINK, { ...LINK, a: '"id' }]],
  ])('AC-28: with "%s" there are none', (_, parts, links) => {
    expect(queriesOf(joinOf(parts, links))).toEqual([]);
  });

  test.each([
    ['Say what one row is', { leftRow: '' }, [LINK]],
    ['Say if it can repeat', { rightTwice: '' }, [LINK]],
    ['Say if it can be empty', {}, [{ ...LINK, aEmpty: '' }]],
    ['Fix the sum', { sum: 'total' }, [LINK]],
    ['Fix the filter', { filter: 'status = 1' }, [LINK]],
    ['Fix the filter', { filter: 'b.x = 1; DROP TABLE orders' }, [LINK]],
  ])(
    'AC-28: with "%s" only the ones that find answers are there',
    (_, parts, links) => {
      const queries = queriesOf(joinOf(parts, links));
      expect(queries.map(({ name }) => name)).toEqual([
        SECOND,
        FIRST,
        EMPTY,
        NO_MATCH,
      ]);
      for (const { sql } of queries) expect(sql).not.toContain('DROP');
    },
  );

  test('without an answer, a query says which one to choose', () => {
    const find = 'If it gives rows, choose Yes. If it gives none, choose No.';
    const [second, first] = queriesOf(joinOf({ rightTwice: '' }));
    expect(second.gives).toBe(find);
    expect(first.gives).toBe('Should give no rows, because you said no.');
  });

  const CANCEL =
    'Rows that repeat and rows that disappear can cancel each other out.';
  test.each([
    ['a left join', {}, false, false],
    ['a sum in the second table', { sum: 'b.amount' }, false, false],
    [
      'a sum in the second table, twice in the first',
      { sum: 'b.amount', leftTwice: 'yes' },
      false,
      true,
    ],
    ['an inner join', { kind: 'inner' }, true, true],
    [
      'an inner join without repeats',
      { kind: 'inner', rightTwice: 'no' },
      false,
      false,
    ],
    ['a filter in WHERE', { filter: PAID }, true, true],
    ['a filter on the first table', { filter: 'a.total > 10' }, false, false],
    ['a filter in ON', { filter: PAID, place: 'on' }, false, false],
  ])('it says when equal numbers prove nothing: %s', (_, parts, rows, sum) => {
    const says = (name) =>
      queriesOf(shop(parts))
        .find((query) => query.name === name)
        .gives.endsWith(CANCEL);
    expect([says(HOW_MANY), says(SUM)]).toEqual([rows, sum]);
  });

  test('a finding does not stop them, with or without a reason', () => {
    const filter = PAID;
    expect(queriesOf(shop({ filter }))).toHaveLength(7);
    expect(queriesOf(shop({ filter, keep: 'Fine' }))).toHaveLength(7);
  });

  test('every query only reads', () => {
    for (const database of ['postgresql', 'sqlserver', 'mysql']) {
      for (const { sql } of queriesOf(shop({ database, filter: PAID }))) {
        expect(sql).toMatch(/^\s*(SELECT|WITH)\b/i);
        expect(sql).not.toMatch(
          /\b(INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE|INTO)\b/i,
        );
      }
    }
  });

  test('R11: the filter is only in what comes after the join, as it was typed', () => {
    const filter = "b.status  =  'PAID; -- x'";
    const withFilter = queriesOf(shop({ filter }))
      .filter(({ sql }) => sql.includes(filter))
      .map(({ name }) => name);
    expect(withFilter).toEqual([HOW_MANY, SUM, JOIN]);
  });
});

describe('AC-25: on PostgreSQL', () => {
  test('a link that is there twice is listed, with how often', async () => {
    // Order 7 has two payments.
    const rows = await rowsFrom(shop(), SECOND);
    expect(rows).toHaveLength(1);
    expect(numbersIn(rows).sort()).toEqual([2, 7]);
    expect(await rowsFrom(shop(), FIRST)).toEqual([]);

    // The other way around.
    const turned = joinOf(
      { left: 'payments', right: 'orders', leftTwice: 'yes' },
      [{ a: 'order_id', b: 'id', aEmpty: 'yes', bEmpty: 'yes' }],
    );
    expect((await numbersFrom(turned, FIRST)).sort()).toEqual([2, 7]);
    expect(await rowsFrom(turned, SECOND)).toEqual([]);
  });

  test('empty links are counted in each table', async () => {
    expect(await numbersFrom(shop(), EMPTY)).toEqual([1, 1]);
    const full = joinOf({ left: 'many', right: 'more', rightTwice: 'yes' }, [
      { ...LINK, b: 'id' },
    ]);
    expect(await numbersFrom(full, EMPTY)).toEqual([0, 0]);
  });

  test('rows without a match are counted in each table', async () => {
    // Orders 3, 4 and the empty one. Payments of 9 and the empty one.
    expect(await numbersFrom(shop(), NO_MATCH)).toEqual([3, 2]);
    expect(
      await numbersFrom(shop({ kind: 'inner', filter: PAID }), NO_MATCH),
    ).toEqual([3, 2]);
  });

  // There are 5 orders, with a total of 10 + 20 + 30 + 40 + 50 = 150.
  test.each([
    // 1, 7, 7, 3, 4 and the empty one. 150 + 20 = 170
    ['a left join', {}, 6, 170],
    // 1, 7 and 7. 10 + 20 + 20 = 50
    ['an inner join', { kind: 'inner' }, 3, 50],
    // 1 and 7. 10 + 20 = 30
    ['a filter in WHERE', { filter: PAID }, 2, 30],
    // 1, 7, 3, 4 and the empty one.
    ['the filter in ON', { filter: PAID, place: 'on' }, 5, 150],
    // 1 and 7.
    [
      'the filter in ON of an inner join',
      { filter: PAID, place: 'on', kind: 'inner' },
      2,
      30,
    ],
    // 3, 4 and the empty one. 30 + 40 + 50 = 120
    ['a filter for no match', { filter: 'b.order_id is null' }, 3, 120],
    // 1 and the 5 of 7: "or" stays inside the filter. 10 + 20 = 30
    [
      'a filter with "or", in ON of an inner join',
      {
        filter: 'b.amount = 10 or b.amount = 5',
        place: 'on',
        kind: 'inner',
      },
      2,
      30,
    ],
  ])('%s', async (_, parts, after, total) => {
    expect(await numbersFrom(shop(parts), HOW_MANY)).toEqual([5, after]);
    expect(await numbersFrom(shop(parts), SUM)).toEqual([150, total]);
    expect(await numbersFrom(shop(parts), JOIN)).toContain(total);
    // Without a column to add up, the join lists its rows.
    expect(await rowsFrom(shop({ ...parts, sum: '' }), JOIN)).toHaveLength(
      after,
    );
  });

  test('a filter on the first table is in both numbers', async () => {
    // 7, 3, 4 and the empty one: 20 + 30 + 40 + 50 = 140. 7 is there twice.
    const filter = 'a.total > 10';
    expect(await numbersFrom(shop({ filter }), HOW_MANY)).toEqual([4, 5]);
    expect(await numbersFrom(shop({ filter }), SUM)).toEqual([140, 160]);
    // Payments have no orders in them, so that one stays as it is.
    expect((await numbersFrom(shop({ filter, sum: 'b.amount' }), SUM))[0]).toBe(
      127,
    );
  });

  test('blank text is not empty, and matches other blank text', async () => {
    await db.exec(`
      CREATE TABLE codes (code text);
      INSERT INTO codes VALUES (''), (NULL), ('x');
    `);
    const join = joinOf({ left: 'codes', right: 'codes' }, [
      { a: 'code', b: 'code', aEmpty: 'yes', bEmpty: 'yes' },
    ]);
    expect(await numbersFrom(join, EMPTY)).toEqual([1, 1]);
    expect(await numbersFrom(join, NO_MATCH)).toEqual([1, 1]);
  });

  test('a sum in the second table', async () => {
    // All payments: 10 + 5 + 15 + 90 + 7 = 127. With an order: 10 + 5 + 15 = 30.
    expect(await numbersFrom(shop({ sum: 'b.amount' }), SUM)).toEqual([
      127, 30,
    ]);
  });

  test('lists stop at 100 rows, and counts and sums do not', async () => {
    const many = (sum) =>
      joinOf({ left: 'many', right: 'more', rightTwice: 'yes', sum }, [
        { ...LINK, b: 'id' },
      ]);
    expect(await rowsFrom(many(''), SECOND)).toHaveLength(100);
    expect(await rowsFrom(many(''), JOIN)).toHaveLength(100);
    // 150 rows, and each has two matches: 300.
    expect(await numbersFrom(many('a.one'), HOW_MANY)).toEqual([150, 300]);
    expect(await numbersFrom(many('a.one'), SUM)).toEqual([150, 300]);
  });
});

describe('AC-14: two links', () => {
  const links = [
    { a: 'shop', b: 'shop_id', aEmpty: 'yes', bEmpty: 'no' },
    { a: 'item', b: 'item_id', aEmpty: 'no', bEmpty: 'yes' },
  ];
  const stock = (parts) =>
    joinOf(
      { left: 'stock', right: 'sales', rightTwice: 'yes', ...parts },
      links,
    );

  test('every query uses both columns', () => {
    const all = queriesOf(stock({ sum: 'a.amount' }));
    expect(all).toHaveLength(7);
    for (const { name, sql } of all) {
      // Two of them look at one table only.
      const columns = [
        ...(name === SECOND ? [] : ['shop', 'item']),
        ...(name === FIRST ? [] : ['shop_id', 'item_id']),
      ];
      for (const column of columns) {
        expect(sql).toMatch(new RegExp(`\\b${column}\\b`));
      }
    }
  });

  test('AC-25: the numbers are those of both together', async () => {
    // Shop 1 with item 2 has two sales. Shop 1 alone is there twice in stock.
    expect((await numbersFrom(stock(), SECOND)).sort()).toEqual([1, 2, 2]);
    expect(await rowsFrom(stock(), FIRST)).toEqual([]);
    // Each column has an answer of its own: the shop of one row in stock, and the
    // item of one row in sales.
    expect(await numbersFrom(stock(), EMPTY)).toEqual([1, 0, 0, 1]);
    // In stock (2, 1) and the empty one, in sales (3, 1) and the empty one.
    expect(await numbersFrom(stock(), NO_MATCH)).toEqual([2, 2]);
    // 1 + 2 + 1 + 1 = 5 in a left join, and 1 + 2 = 3 in an inner one.
    expect(await numbersFrom(stock(), HOW_MANY)).toEqual([4, 5]);
    expect(await numbersFrom(stock({ kind: 'inner' }), HOW_MANY)).toEqual([
      4, 3,
    ]);
  });
});

describe('AC-26 and AC-27: names that need quotes', () => {
  const quoted = (database) =>
    joinOf(
      { database, left: 'order', right: 'payments', sum: 'a."order total"' },
      [{ ...LINK, a: 'order id' }],
    );

  test('AC-26: they run in PostgreSQL', async () => {
    const join = quoted('postgresql');
    expect(queriesOf(join)).toHaveLength(7);
    for (const { sql } of queriesOf(join)) await db.query(sql);
    // Order 1 has a payment, and order 2 has none. 10 + 20 = 30
    expect(await numbersFrom(join, HOW_MANY)).toEqual([2, 2]);
    expect(await numbersFrom(join, SUM)).toEqual([30, 30]);
  });

  test.each([
    ['postgresql', ['"order"', '"order id"', '"order total"']],
    ['sqlserver', ['[order]', '[order id]', '[order total]']],
    ['mysql', ['`order`', '`order id`', '`order total`']],
  ])('AC-27: %s has its own quotes', (database, names) => {
    const sql = allSql(quoted(database));
    for (const name of names) expect(sql).toContain(name);
    for (const mark of ['"order', '[order', '`order']) {
      expect(sql.includes(mark)).toBe(mark[0] === names[0][0]);
    }
  });
});

test('AC-24: all of them together have their lines as comments, and run', async () => {
  const sql = allSql(shop({ filter: PAID }));
  let from = 0;
  for (const query of queriesOf(shop({ filter: PAID }))) {
    for (const text of [`-- ${query.name}\n`, `-- ${query.gives}\n`]) {
      const place = sql.indexOf(text, from);
      expect(place).toBeGreaterThanOrEqual(from);
      from = place + text.length;
    }
    expect(sql.slice(from)).toContain(query.sql);
  }
  expect(await db.exec(sql)).toHaveLength(7);
});

// Compares with the saved copy in __snapshots__. After a change on purpose, read the
// new queries before saving them. Only those for PostgreSQL run in a test.
test.each(['postgresql', 'sqlserver', 'mysql'])(
  'the queries for %s have not changed',
  (database) => {
    const own = { database, filter: " a.x = 1 \r\n\r\n and  b.y = 'two' " };
    expect(allSql(shop(own))).toMatchSnapshot();
    expect(allSql(shop({ ...own, kind: 'inner' }))).toMatchSnapshot();
  },
);

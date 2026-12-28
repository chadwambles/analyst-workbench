import { describe, expect, test } from 'vitest';
import { readTables } from './createTable.js';

const short = (text, database = 'postgresql') => {
  const read = readTables(text, database);
  if (read.problem) return read;
  return {
    tables: read.tables.map(({ name, columns }) => [
      name,
      ...columns.map(({ name: column, type, needed, to }) =>
        [
          column,
          type,
          needed === 'key' && 'key',
          to && `-> ${to.table}${to.column && `.${to.column}`}`,
        ]
          .filter(Boolean)
          .join(' '),
      ),
    ]),
    leftOut: read.leftOut,
  };
};

describe('Several CREATE TABLE statements', () => {
  test('keys, types and links, beside a column and in a line of their own', () => {
    expect(
      short(`CREATE TABLE customers (
  customer_id int PRIMARY KEY,
  name varchar(80) NOT NULL
);
CREATE TABLE orders (
  order_id int,
  customer_id int REFERENCES customers (customer_id) ON DELETE CASCADE,
  shop_id int,
  ordered_on date,
  PRIMARY KEY (order_id),
  FOREIGN KEY (shop_id) REFERENCES shops
);`),
    ).toEqual({
      tables: [
        ['customers', 'customer_id number key', 'name text'],
        [
          'orders',
          'order_id number key',
          'customer_id number -> customers.customer_id',
          'shop_id number -> shops',
          'ordered_on date',
        ],
      ],
      leftOut: [],
    });
  });

  test('keys and links that come after all tables, as pg_dump writes them', () => {
    expect(
      short(`CREATE TABLE public.a (id integer NOT NULL, b_id integer);
CREATE TABLE public.b (id integer NOT NULL);
ALTER TABLE ONLY public.a ADD CONSTRAINT a_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.b ADD CONSTRAINT b_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.a
    ADD CONSTRAINT a_b_fkey FOREIGN KEY (b_id) REFERENCES public.b(id);`),
    ).toEqual({
      tables: [
        ['public.a', 'id number key', 'b_id number -> public.b.id'],
        ['public.b', 'id number key'],
      ],
      leftOut: [],
    });
  });

  test('a key of two columns, and names in quotes', () => {
    expect(
      short(
        'CREATE TABLE [order lines] ([order id] int, line int, CONSTRAINT pk PRIMARY KEY CLUSTERED ([order id], line), CONSTRAINT fk FOREIGN KEY ([order id]) REFERENCES dbo.[orders]([order id]))',
        'sqlserver',
      ).tables,
    ).toEqual([
      [
        '[order lines]',
        '[order id] number key -> dbo.[orders].[order id]',
        'line number key',
      ],
    ]);
  });

  test('what is left out is named, each kind once', () => {
    expect(
      short(`CREATE TABLE a (
  id int PRIMARY KEY DEFAULT 1,
  x int DEFAULT 2 CHECK (x > 0) UNIQUE,
  y int,
  FOREIGN KEY (x, y) REFERENCES b (x, y),
  INDEX by_x (x)
);
INSERT INTO a VALUES (1, 2, 3);
CREATE INDEX i ON a (x);`).leftOut,
    ).toEqual([
      'links of more than one column',
      'default values',
      'checks',
      'rules that values are unique',
      'indexes',
      'other statements',
    ]);
  });

  test('a link of more than one column gives no column a link', () => {
    expect(
      short('CREATE TABLE a (x int, y int, FOREIGN KEY (x, y) REFERENCES b)')
        .tables,
    ).toEqual([['a', 'x number', 'y number']]);
  });

  test('a table that starts like another keeps its own keys', () => {
    expect(
      short(`CREATE TABLE a (id int);
CREATE TABLE ab (id int);
ALTER TABLE ab ADD PRIMARY KEY (id);`).tables,
    ).toEqual([
      ['a', 'id number'],
      ['ab', 'id number key'],
    ]);
  });

  test('two on one line are both read', () => {
    const { tables } = readTables(
      'CREATE TABLE a (id int); create table b (id int, x text);',
      'postgresql',
    );
    expect(
      tables.map(({ name, columns }) => [
        name,
        ...columns.map((column) => column.name),
      ]),
    ).toEqual([
      ['a', 'id'],
      ['b', 'id', 'x'],
    ]);
  });

  test('a statement that stops halfway gives nothing, with its line', () => {
    expect(short('CREATE TABLE a (id int);\nCREATE TABLE b (id int,')).toEqual({
      problem: 'The end of the statement on line 2 is missing.',
    });
    // Alone it needs no line.
    expect(short('CREATE TABLE b (id int,')).toEqual({
      problem: 'The end of the statement is missing.',
    });
    expect(
      short('CREATE TABLE a (id int);\n\nCREATE TABLE b AS SELECT 1'),
    ).toEqual({
      problem: 'The statement on line 3 has no list of columns.',
    });
    expect(
      short("CREATE TABLE a (id int);\nCREATE TABLE b (\n'x' int)"),
    ).toEqual({ problem: "Line 3 can't be read as a column." });
  });
});

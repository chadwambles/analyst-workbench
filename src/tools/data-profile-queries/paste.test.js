import { describe, expect, test } from 'vitest';
import { changeName, createTable, newColumn } from './logic.js';
import { addSeveral, undoSeveral } from './paste.js';
import { readDatabase, readNeeded, readType } from './types.js';

let count = 0;
const makeId = () => `new${(count += 1)}`;
const blank = createTable('t', 'now');
const add = (text, table = blank) => addSeveral(table, text, makeId);
const short = (text, table) =>
  add(text, table).table.columns.map(({ name, type, needed }) =>
    [name, type, needed].join(' '),
  );

describe('Types', () => {
  test.each([
    ['Text', 'text'],
    ['date AND time', 'datetime'],
    ['Yes or no', 'yesno'],
    ['varchar(20)', 'text'],
    ['CHARACTER VARYING (20)', 'text'],
    ['uuid', 'text'],
    ["enum('a','b')", 'text'],
    ['decimal(10, 2)', 'number'],
    ['int unsigned', 'number'],
    ['double precision', 'number'],
    ['timestamp(6) with time zone', 'datetime'],
    ['bit', 'yesno'],
    ['bit(1)', 'yesno'],
    ['bit(8)', 'other'],
    ['tinyint(1)', 'yesno'],
    ['tinyint(4)', 'number'],
    ['integer[]', 'other'],
    ['jsonb', 'other'],
    ['money', 'other'],
    ['shape', null],
    ['toString', null],
  ])('%s is %s', (text, type) => {
    expect(readType(text, 'postgresql')).toBe(type);
  });

  test('timestamp and money depend on the database', () => {
    expect(readType('timestamp', 'mysql')).toBe('datetime');
    expect(readType('timestamp', 'sqlserver')).toBe('other');
    expect(readType('money', 'sqlserver')).toBe('number');
  });

  test('"Needed" and the database take any letter case, or nothing', () => {
    expect([' KEY', 'required', '', 'maybe'].map(readNeeded)).toEqual([
      'key',
      'required',
      'optional',
      null,
    ]);
    expect(
      ['sql server', 'SQLServer', 'MYSQL', '', 'Oracle'].map(readDatabase),
    ).toEqual(['sqlserver', 'sqlserver', 'mysql', 'postgresql', null]);
  });
});

describe('Pasted rows', () => {
  test('one cell is a name, and empty lines are skipped', () => {
    expect(short('order_id\r\n\r\n status \n')).toEqual([
      'order_id text optional',
      'status text optional',
    ]);
  });

  test('six cells, as Excel copies them', () => {
    const { table, ids, message } = add(
      'total\tNumber\tRequired\t0 to 100\torders.total\tNo\nstatus\tvarchar(9)\t\t"new,\npaid"\n',
    );
    expect(message).toBe('Added 2 columns.');
    expect(table.columns).toEqual([
      {
        id: ids[0],
        name: 'total',
        type: 'number',
        needed: 'required',
        allowed: '0 to 100',
        foundIn: 'orders.total',
        notChecked: 'No',
      },
      newColumn(ids[1], { name: 'status', allowed: 'new, paid' }),
    ]);
  });

  test('one allowed value on each line is a list', () => {
    const { table } = add('a\tText\tKey\t"new\npaid,\nshipped"');
    expect(table.columns[0].allowed).toBe('new, paid, shipped');
  });

  test('the marks of a list are taken off', () => {
    expect(short('- a\n\u2022\tb\n* c')).toEqual([
      'a text optional',
      'b text optional',
      'c text optional',
    ]);
  });

  test.each([
    ['a\nb\tshape', 'Line 2: "shape" is not a type.'],
    ['a\tText\tmaybe', 'Line 1: "maybe" is not Key, Required or Optional.'],
    ['a\n\nA', 'Line 3: A is already in the list.'],
    ['a\t\t\t\t\t\tx', 'Line 1: There are more than six cells.'],
    ['x'.repeat(129), 'Line 1: The name is 129 characters. The most is 128.'],
  ])('%j adds nothing', (text, reason) => {
    expect(add(text)).toEqual({ problem: `${reason} Nothing was added.` });
  });

  test('a name that is already there, or too many columns, adds nothing', () => {
    const { table } = add('ID');
    expect(add('x\n"id"', table).problem).toBe(
      'Line 2: "id" is already in the list. Nothing was added.',
    );
    const many = Array.from({ length: 200 }, (_, i) => `c${i}`).join('\n');
    expect(add(many, table).problem).toBe(
      'That would make 201 columns. The most is 200. Nothing was added.',
    );
    expect(add(many).ids).toHaveLength(200);
    expect(add(' \n').problem).toBe('There is nothing to add yet.');
  });
});

describe('CREATE TABLE', () => {
  test('from PostgreSQL', () => {
    const text = `-- the orders
      create table if not exists sales."Orders" (
        order_id serial primary key, -- the key, of course
        placed_at timestamp with time zone not null default now(),
        total numeric(10, 2) CHECK (total > 0 AND total IS NOT NULL),
        tags text[],
        spot geography(Point, 4326) NOT NULL
      );`;
    const { table, message } = add(text);
    expect(table.name).toBe('sales."Orders"');
    expect(table.title).toBe('sales."Orders"');
    expect(short(text)).toEqual([
      'order_id number key',
      'placed_at datetime required',
      'total number optional',
      'tags other optional',
      'spot other required',
    ]);
    expect(message).toBe(
      'Added 5 columns. tags (text[]) and spot (geography(Point,4326)) became Other. Other parts, such as defaults and indexes, were skipped.',
    );
  });

  test('from SQL Server', () => {
    const text = `USE [Shop]
GO
SET ANSI_NULLS ON
GO
CREATE TABLE [dbo].[Order Lines](
	[order_id] [int] IDENTITY(1,1) NOT NULL,
	[line] [smallint] NOT NULL,
	[note] [nvarchar](max) NULL DEFAULT 'C:\\',
	[2024] [decimal](10, 2) DEFAULT ('x'),
	[version] [timestamp] NOT NULL,
	[is_paid] [bit] NULL,
	[code] [dbo].[CodeType] NULL,
	[double] AS ([line]*(2)),
 CONSTRAINT [PK_Lines] PRIMARY KEY CLUSTERED
(
	[order_id] ASC,
	[line] ASC
)WITH (PAD_INDEX = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO`;
    const table = { ...blank, database: 'sqlserver' };
    expect(add(text, table).table.name).toBe('[dbo].[Order Lines]');
    expect(short(text, table)).toEqual([
      '[order_id] number key',
      '[line] number key',
      '[note] text optional',
      '[2024] number optional',
      '[version] other required',
      '[is_paid] yesno optional',
      '[code] other optional',
      '[double] other optional',
    ]);
  });

  test('from MySQL', () => {
    const text = `DROP TABLE IF EXISTS \`orders\`;
CREATE TABLE \`orders\` (
  \`id\` int unsigned NOT NULL AUTO_INCREMENT,
  \`kind\` enum('a','it''s, (b)') CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT 'a',
  \`ok\` tinyint(1) DEFAULT NULL COMMENT 'yes, no',
  folder varchar(9) DEFAULT 'C:\\\\',
  key varchar(5),
  \`at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`kind\`(10), \`id\`),
  INDEX date (date),
  FULLTEXT KEY ft (\`kind\`),
  UNIQUE KEY \`k\` (\`kind\`(10)),
  KEY \`at\` (\`at\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`;
    expect(short(text, { ...blank, database: 'mysql' })).toEqual([
      '`id` number key',
      '`kind` text key',
      '`ok` yesno optional',
      'folder text optional',
      'key text optional',
      '`at` datetime required',
    ]);
  });

  test('a key that pg_dump writes after the statement', () => {
    const text = `CREATE TABLE public.orders (
    order_id integer NOT NULL,
    period daterange NOT NULL,
    key my_type
);
ALTER TABLE public.orders OWNER TO me;
ALTER TABLE ONLY public.orders_old ADD CONSTRAINT o PRIMARY KEY (period);
ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (order_id);`;
    expect(short(text)).toEqual([
      'order_id number key',
      'period other required',
      'key other optional',
    ]);
  });

  test('a MySQL statement is read while PostgreSQL is still chosen', () => {
    const text = 'CREATE TABLE a (`at` date, KEY `at` (`at`), INDEX (`at`))';
    expect(short(text)).toEqual(['`at` date optional']);
  });

  test('AC-7: a PRIMARY KEY line names its columns and is not one', () => {
    const text =
      'CREATE TABLE a (\n order_id int,\n line int NOT NULL,\n PRIMARY KEY (order_id, line)\n)';
    expect(short(text)).toEqual(['order_id number key', 'line number key']);
    expect(add(text).message).toBe('Added 2 columns.');
  });

  test('a name of my own stays, and Undo takes back only what it gave', () => {
    const text = 'CREATE TABLE a (id int)';
    const mine = { ...blank, name: 'mine', title: 'Mine' };
    expect(add(text, mine).table).toMatchObject({
      name: 'mine',
      title: 'Mine',
    });
    for (const start of [mine, blank]) {
      const { table, ids, before } = add(text, start);
      expect(undoSeveral(table, before, ids)).toEqual(start);
    }
    // A name typed after a paste that gave none.
    const { table, ids, before } = add('x');
    expect(undoSeveral(changeName(table, 'b'), before, ids)).toEqual(
      changeName(blank, 'b'),
    );
  });

  test.each([
    ['CREATE TABLE a (id int, ID text)', 'Line 1: ID is already in the list.'],
    ['CREATE TABLE a AS SELECT 1', 'The statement has no list of columns.'],
    [
      'CREATE TABLE a AS SELECT count(*) FROM b',
      'The statement has no list of columns.',
    ],
    ['CREATE TABLE a (id int,', 'The end of the statement is missing.'],
    ['CREATE TABLE a (\n id int,\n = 4)', "Line 3 can't be read as a column."],
    [
      'CREATE TABLE a (id int);\nCREATE TABLE b (id int);',
      'Paste one CREATE TABLE statement at a time.',
    ],
  ])('%j adds nothing', (text, reason) => {
    expect(add(text)).toEqual({ problem: `${reason} Nothing was added.` });
  });

  test('an empty statement adds nothing', () => {
    expect(add('CREATE TABLE a ()').problem).toBe(
      'There is nothing to add yet.',
    );
  });
});

import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { csvRows, toMarkdown } from './exports.js';
import { REQUIRED, tablesFromCsv, tablesFromText } from './import.js';
import { createTable, CSV_COLUMNS, listChecks, newColumn } from './logic.js';

const tableOf = (title, columns, parts) => ({
  ...createTable('t', 'now'),
  title,
  name: 'sales.orders',
  columns: columns.map((column, index) => newColumn(`c${index}`, column)),
  ...parts,
});
// Without the ids and dates, which are always new.
const plain = ({ title, name, database, columns }) => ({
  title,
  name,
  database,
  columns: columns.map((column) => ({ ...column, id: 0 })),
});
const values = ({ found }) => found.map(({ value }) => plain(value));
const csvOf = (tables) => toCsv(CSV_COLUMNS, csvRows({ tables }));
const only = (text) => tablesFromCsv(text).found[0];

const NASTY = [
  '=1+1',
  '+3',
  '-5',
  '007',
  'mar2',
  '2026-01-31',
  '1 to 5',
  'true',
  "'quoted",
  'it\'s, "so"',
  'two\nlines',
  'back\\slash | * _x_ `y`',
  'José 日本',
  '(no name yet)',
  'See Allowed: x and Found in: y. Not checked because: z.',
  'Table: a. Database: b.',
  'Ends in dots...',
];

describe('A CSV', () => {
  test('AC-53: everything comes back as it was', () => {
    const tables = [
      ...NASTY.map((text) =>
        tableOf(text.replace(/\n/g, ' '), [
          { name: text, allowed: text, foundIn: text, notChecked: text },
          { type: 'datetime', needed: 'key' },
        ]),
      ),
      tableOf('Same', [{ name: 'a' }], { database: 'mysql' }),
      tableOf('Same', [{ name: 'a' }], { database: 'mysql' }),
      tableOf('Empty', [], { name: '', database: 'sqlserver' }),
    ];
    expect(values(tablesFromCsv(csvOf(tables)))).toEqual(tables.map(plain));
  });

  test('columns can be in any order, and types from a database', () => {
    const text =
      'TYPE;Column;table;needed\r\nvarchar(9);a;Orders;\r\n;b;Orders;KEY\r\n';
    expect(values(tablesFromCsv(text))).toEqual([
      plain(
        tableOf('Orders', [{ name: 'a' }, { name: 'b', needed: 'key' }], {
          name: '',
        }),
      ),
    ]);
  });

  test('the title and name can be on the first row only', () => {
    const text =
      'table,name in the database,database,column,type,table number\nOrders,s.o,mysql,a,Text,1\n,,,b,Text,1\n';
    const [table] = values(tablesFromCsv(text));
    expect(table).toMatchObject({ name: 's.o', database: 'mysql' });
    expect(table.columns).toHaveLength(2);
  });

  test('AC-59: a missing column is named', () => {
    for (const name of REQUIRED) {
      const header = REQUIRED.filter((one) => one !== name).join(',');
      expect(tablesFromCsv(`${header}\na,b\n`).problem).toBe(
        `The file has no "${name}" column. Nothing was added.`,
      );
    }
    expect(tablesFromCsv('table,column,type\n').problem).toBe(
      'There are no tables in the file. Nothing was added.',
    );
  });

  const HEAD =
    'table,name in the database,database,column,type,needed,table number';
  test.each([
    [
      'AC-61: two databases',
      'A,a,MySQL,x,Text,,1\nA,a,PostgreSQL,y,Text,,1',
      'Rows 2 and 3 have the same table number, but "database" is different.',
    ],
    [
      'two names',
      'A,a,,x,Text,,\nA,b,,y,Text,,',
      'Rows 2 and 3 have the same title, but "name in the database" is different.',
    ],
    [
      'an unknown database',
      'A,a,Oracle,x,Text,,1',
      'Row 2 has the database "Oracle". It can be PostgreSQL, SQL Server or MySQL.',
    ],
    [
      'an unknown type',
      'A,a,,x,shape,,1',
      'Row 2 has the type "shape". It can be Text, Number, Date, Date and time, Yes or no or Other.',
    ],
    [
      'an unknown needed',
      'A,a,,x,Text,maybe,1',
      'Row 2 has "maybe" for "needed". It can be Key, Required or Optional.',
    ],
    [
      'text after the last column',
      'A,a,,x,Text,,1,more',
      'Row 2 has text after its last column. Put quotes around a text with a comma in it.',
    ],
    [
      'AC-60: a long title',
      `${'x'.repeat(81)},a,,x,Text,,1`,
      'The title is 81 characters. The most is 80.',
    ],
    [
      'a long name of a column',
      `A,a,,${'x'.repeat(129)},Text,,1`,
      `The name of "${'x'.repeat(60)}..." is 129 characters. The most is 128.`,
    ],
    [
      'too many columns',
      Array.from({ length: 201 }, (_, i) => `A,a,,c${i},Text,,1`).join('\n'),
      'It has 201 columns. The most is 200.',
    ],
  ])('%s is left out, with the reason', (_, rows, problem) => {
    const { found } = tablesFromCsv(`${HEAD}\n${rows}\nGood,g,,x,Text,,2\n`);
    expect(found.map((one) => one.problem)).toEqual([problem, undefined]);
  });

  test('AC-63: text without a heading is noticed', () => {
    const text = 'table,column,,type,extra\nA,x,lost,Text,y\n';
    const result = tablesFromCsv(text);
    expect(result).toMatchObject({ unnamed: true, unused: ['extra'] });
    expect(tablesFromCsv(text.replace('lost', ' ')).unnamed).toBe(false);
  });

  test('what can not be read is a gap, and not a problem', () => {
    expect(
      only('table,column,type,allowed values\nA,x,Number,9 to 1\n'),
    ).toMatchObject({ detail: '1 column.', status: 'Name the table' });
  });
});

describe('Pasted text', () => {
  test('AC-55, AC-56: "Copy as Markdown" comes back as it was', () => {
    for (const text of NASTY.filter((one) => !one.includes('\n'))) {
      const table = tableOf(
        text,
        [
          { name: text, allowed: text, foundIn: text, notChecked: text },
          { type: 'datetime', needed: 'key', notChecked: text },
          { name: 'x', foundIn: 'a.b' },
        ],
        { name: text, database: 'sqlserver' },
      );
      const result = tablesFromText(toMarkdown(table));
      expect(values(result)).toEqual([plain(table)]);
      expect(result.leftOut).toBe(false);
      expect(listChecks(result.found[0].value).map((c) => c.words)).toEqual(
        listChecks(table).map((c) => c.words),
      );
    }
    const empty = tableOf('Empty', [], { name: '' });
    expect(values(tablesFromText(toMarkdown(empty)))).toEqual([plain(empty)]);
  });

  test('the ways an agent may write it work too', () => {
    const text = `Here it is:
\`\`\`
## Orders
**Table:** sales.orders
**Database:** mysql

* **id**: integer, Key
* **total:** decimal(10,2). required. allowed: from 0
* **note** Text
\`\`\``;
    const result = tablesFromText(text);
    expect(result.leftOut).toBe(true);
    expect(values(result)).toEqual([
      plain(
        tableOf(
          'Orders',
          [
            { name: 'id', type: 'number', needed: 'key' },
            {
              name: 'total',
              type: 'number',
              needed: 'required',
              allowed: 'from 0',
            },
            { name: 'note' },
          ],
          { database: 'mysql' },
        ),
      ),
    ]);
  });

  test('names and values written as code are read without the marks', () => {
    const [table] = values(
      tablesFromText(
        '## A\n\nTable: `sales.orders`, Database: MySQL.\n\n- **`status`.** Text. Required. Allowed: `new`, `paid`.\n- **\\`odd\\`.** Text.',
      ),
    );
    expect(table).toMatchObject({
      name: 'sales.orders',
      database: 'mysql',
      columns: [
        { name: 'status', needed: 'required', allowed: 'new, paid' },
        { name: '`odd`' },
      ],
    });
  });

  test('SQL in a code block of its own is left out', () => {
    const { found } = tablesFromText(
      '```\n## A\n\n- **id.** Number. Key.\n```\n\n## SQL\n\n```sql\n-- 1. Rows\nSELECT 1\n```\n',
    );
    expect(found).toHaveLength(1);
    expect(found[0].problem).toBeUndefined();
  });

  test('two spaces in a title, a name and a value come back', () => {
    const table = tableOf('Orders  2025', [
      { name: '"unit  price"', allowed: '"A  1", B' },
      { name: 'b', notChecked: 'It is. Required' },
      { name: 'c', notChecked: 'Key' },
    ]);
    expect(values(tablesFromCsv(csvOf([table])))).toEqual([plain(table)]);
    expect(values(tablesFromText(toMarkdown(table)))).toEqual([plain(table)]);
  });

  test.each([
    ['## A\n\n- **x.** Text. Allowed: a, b. Required.', 'Put "Required" right'],
    [
      '## A\n\n- **x.** Text. Not checked because: Free. Key',
      'Put "Key" right',
    ],
    ['## A\n\n- **x.** integer (key).', 'more than a type: "integer (key)"'],
    ["## A\n\n- **x.** enum('a','b').", 'more than a type'],
    ['## A\n\n- **x.** varchar(20) not null default (0)', 'more than a type'],
    [
      '## A\n\n- **x.** Text.\n| Column | Type |\n|---|---|\n| id | Number |',
      'This is not part of a table: "| Column',
    ],
    ['## A\n\n- x is a text', 'This is not a column in the right form'],
    ['## A\n\nSomething else', 'This is not part of a table: "Something else"'],
    ['## A\n\nTable: a. Database: Oracle.', 'It has the database "Oracle".'],
    ['## A\n\n- **x.** Shape.', 'The column "x" has the type "Shape".'],
    ['## A\n\n- **x.** Text. Key. Big.', 'more than a type and "needed"'],
    [
      '## A\n\n- **x.** Text. Allowed: a. Allowed: b.',
      '"Allowed:" is there more than once.',
    ],
  ])('%j is left out, with the reason', (text, problem) => {
    expect(tablesFromText(text).found[0].problem).toContain(problem);
  });

  test('text without a heading has no tables', () => {
    expect(tablesFromText('hello').problem).toContain('No tables were found.');
  });
});

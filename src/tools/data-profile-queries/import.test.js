import skill from './SKILL.md?raw';
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { csvRows, toMarkdown } from './exports.js';
import { REQUIRED, tablesFromCsv, tablesFromText } from './import.js';
import {
  createTable,
  CSV_COLUMNS,
  LIMITS,
  listChecks,
  newColumn,
} from './logic.js';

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
      'The title is 81 characters. The limit is 80.',
    ],
    [
      'a long name of a column',
      `A,a,,${'x'.repeat(129)},Text,,1`,
      `The name of "${'x'.repeat(60)}..." is 129 characters. The limit is 128.`,
    ],
    [
      'too many columns',
      Array.from({ length: 201 }, (_, i) => `A,a,,c${i},Text,,1`).join('\n'),
      'It has 201 columns. The limit is 200.',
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

  test('a long list with a line break after each value comes back', () => {
    const codes = Array.from({ length: 83 }, (_, index) => `A${1000 + index}`);
    const table = tableOf('Codes', [{ name: 'x', allowed: codes.join('\n') }]);
    const [read] = values(tablesFromText(toMarkdown(table)));
    expect(read.columns[0].allowed).toBe(codes.join(','));
  });

  test('two spaces in a title, a name and a value come back', () => {
    const table = tableOf('Orders  2025', [
      { name: '"unit  price"', allowed: '"A  1", B' },
      { name: 'b', notChecked: 'It is. Required' },
      { name: 'c', notChecked: 'Key' },
      { name: '1. Key' },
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
      '"Allowed:" appears more than once.',
    ],
  ])('%j is left out, with the reason', (text, problem) => {
    expect(tablesFromText(text).found[0].problem).toContain(problem);
  });

  test('text without a heading has no tables', () => {
    expect(tablesFromText('hello').problem).toContain('No tables were found.');
  });
});

test('AC-68: the example in SKILL.md is one table, with the checks it names', () => {
  const { found } = tablesFromText(skill);
  expect(found).toMatchObject([
    {
      title: 'Library loans',
      detail: '6 columns.',
      status: 'No limit on a number or date',
    },
  ]);
  // It is written the way "Copy as Markdown" writes it, with its checks. Only
  // the marks before an underscore are left out, as agents do.
  expect(skill.replaceAll('\r\n', '\n')).toContain(
    toMarkdown(found[0].value).replaceAll('\\_', '_'),
  );
});

test('what SKILL.md says about limits and periods is what import does', () => {
  for (const [part, limit] of [
    ['name', 128],
    ['allowed', 500],
    ['foundIn', 330],
    ['notChecked', 240],
  ]) {
    expect(LIMITS[part]).toBe(limit);
    expect(skill).toMatch(new RegExp(`\\b${limit}\\b`));
  }
  const { found } = tablesFromText(
    '## A\n\nTable: sales."order items". Database: MySQL.\n\n- **x.** Text. Allowed: Smith Inc., Jones Ltd\\..',
  );
  expect(found[0].value.name).toBe('sales."order items"');
  expect(found[0].value.columns[0].allowed).toBe('Smith Inc., Jones Ltd.');
});

test('what SKILL.md says about marks and no name is what import reads', () => {
  const { found } = tablesFromText(
    '## A\n\nTable: (no name yet). Database: MySQL.\n\n- **(no name yet).** Text. Optional. Not checked because: See table\\: loans.\n- **"unit price".** Number. Optional. Allowed: from 0.',
  );
  expect(found).toHaveLength(1);
  expect(found[0].value).toMatchObject({
    name: '',
    database: 'mysql',
    columns: [
      { name: '', notChecked: 'See table: loans' },
      { name: '"unit price"', allowed: 'from 0' },
    ],
  });
});

describe('What the preview of a CSV says, exactly', () => {
  const HEAD = 'table,name in the database,database,column,type,needed';
  const read = (...rows) => tablesFromCsv([HEAD, ...rows].join('\n')).found;

  test('a table is ready only when nothing is missing', () => {
    const found = read('A,a,,id,Number,Key', 'B,b,,id,Number,');
    expect(found.map(({ status, ready }) => [status, ready])).toEqual([
      ['Ready', true],
      ['Nothing makes a row unique', false],
    ]);
  });

  test('two missing columns are both named', () => {
    expect(tablesFromCsv('table,x\na,b').problem).toBe(
      'The file has no "column" or "type" column. Nothing was added.',
    );
  });

  test('a title with a line break or spaces around it is one line', () => {
    const [{ title }] = read('"  ab  \n  cd  ",a,,x,Text,');
    expect(title).toBe('ab cd');
    expect(read('"ab\ncd",a,,x,Text,')[0].title).toBe('ab cd');
  });

  test('rows can write the same name and database in two ways', () => {
    const [table, ...others] = read(
      'A,s.a,MySQL,x,Text,',
      'A, s.a ,mysql,y,Text,',
    );
    expect(others).toEqual([]);
    expect(table.problem).toBeUndefined();
    expect(table.value).toMatchObject({ name: 's.a', database: 'mysql' });
  });

  test('without a table number, another title is another table', () => {
    expect(
      read('A,,,x,Text,', 'B,,,y,Text,').map(({ title }) => title),
    ).toEqual(['A', 'B']);
  });

  test.each([
    'varchar( 20 )',
    'decimal( 10 , 2 )',
    'decimal(10,12)',
    'numeric(10, -2)',
    'nvarchar(MAX)',
  ])('the size in %s is not more than a type', (type) => {
    expect(read(`A,a,,x,"${type}",`)[0].problem).toBeUndefined();
  });

  test.each([
    [' shape ', '', 'Row 2 has the type "shape".'],
    ['Text', ' maybe ', 'Row 2 has "maybe" for "needed".'],
    [' int (key) ', '', 'Row 2 has more than a type: "int (key)".'],
    ['x'.repeat(60), '', `Row 2 has the type "${'x'.repeat(60)}".`],
    ['x'.repeat(61), '', `Row 2 has the type "${'x'.repeat(60)}...".`],
  ])('the type %j and needed %j', (type, needed, problem) => {
    expect(read(`A,a,,x,${type},${needed}`)[0].problem).toContain(problem);
  });

  test('a database is named without the spaces around it', () => {
    expect(read('A,a, Oracle ,x,Text,')[0].problem).toContain(
      'Row 2 has the database "Oracle".',
    );
  });

  test('a table can have 200 columns and a name of 200 characters', () => {
    const rows = Array.from({ length: 200 }, (_, i) => `A,,,c${i},Text,`);
    expect(read(...rows)[0].detail).toBe('200 columns.');
    const name = 'x'.repeat(200);
    expect(read(`A,${name},,x,Text,`)[0].value.name).toBe(name);
    expect(read(`A,${name}x,,x,Text,`)[0].problem).toBe(
      'The name in the database is 201 characters. The limit is 200.',
    );
  });

  test.each([
    ['allowed values', 'The list of allowed values', 500],
    ['found in', 'The "found in"', 330],
    ['not checked because', 'The reason', 240],
  ])('text that is too long for "%s" names its row', (part, words, limit) => {
    const problem = (length) =>
      only(`table,column,type,${part}\nA,,Text,${'x'.repeat(length)}\n`)
        .problem;
    expect(problem(limit)).toBeUndefined();
    expect(problem(limit + 1)).toBe(
      `${words} of row 2 is ${limit + 1} characters. The limit is ${limit}.`,
    );
  });
});

describe('Pasted text, in detail', () => {
  const read = (text) => tablesFromText(`## A\n\n${text}`).found[0];
  const first = (line) => read(line).value.columns[0];

  test('a name and a database can be left out, and so can a type', () => {
    expect(read('- **x**').value).toMatchObject({
      name: '',
      database: 'postgresql',
      columns: [{ name: 'x', type: 'text', needed: 'optional' }],
    });
    expect(read('Table: a.\n\n- **x.** Text.').value).toMatchObject({
      name: 'a',
      database: 'postgresql',
    });
  });

  test('a comma and more spaces before the database are not in the name', () => {
    const { value } = read('Table: a,   Database: MySQL.');
    expect(value).toMatchObject({ name: 'a', database: 'mysql' });
  });

  test.each([
    ['**x** integer, Key.', { type: 'number', needed: 'key' }],
    ['**x** integer,required', { type: 'number', needed: 'required' }],
    ['**x** integer,  optional', { type: 'number', needed: 'optional' }],
    ['**x** allowed: a, b', { type: 'text', allowed: 'a, b' }],
    [
      '**x.** Text.  allowed: a.  Found in: b.c.',
      {
        allowed: 'a',
        foundIn: 'b.c',
      },
    ],
    [
      '**x.** Text. Not checked because: see allowed: old',
      {
        allowed: '',
        notChecked: 'see allowed: old',
      },
    ],
    ['**(no name yet) ** Text.', { name: '' }],
  ])('%s', (line, parts) => {
    expect(first(`- ${line}`)).toMatchObject(parts);
  });

  test('a backslash and a period inside a value come back', () => {
    const table = tableOf('A', [{ name: 'x', allowed: 'a\\. b' }]);
    expect(values(tablesFromText(toMarkdown(table)))).toEqual([plain(table)]);
  });

  test.each([
    [
      '- **(no name yet).** Shape.',
      'A column without a name has the type "Shape".',
    ],
    [
      '- **x.** Text, required by law.',
      'The column "x" has the type "Text, required by law".',
    ],
    [
      `- **(no name yet).** Text. Not checked because: ${'x'.repeat(241)}.`,
      'The reason of a column without a name is 241 characters.',
    ],
  ])('%s is left out, with the reason', (line, problem) => {
    expect(read(line).problem).toContain(problem);
  });

  const TABLE = '## A\n\nTable: a. Database: MySQL.\n\n- **a|b.** Text. Key.';

  test.each([
    ['a comment for MySQL', 'sql', '# rows\nSELECT 1'],
    ['a comment under another name', 'MySQL', '# rows\nSELECT 1'],
    ['a table for now', 'sql', 'SELECT 1 FROM\n  #orders'],
    ['a comment after it, in a block without a name', '', 'SELECT 1 # rows'],
    ['a table for now, in a block without a name', '', 'SELECT 1\n  #orders'],
  ])('SQL with a line that starts with #: %s', (_, name, sql) => {
    const { found } = tablesFromText(
      `\`\`\`\n${TABLE}\n\`\`\`\n\n\`\`\`${name}\n${sql}\n\`\`\``,
    );
    expect(found).toEqual(tablesFromText(TABLE).found);
  });

  test.each(['SELECT 1', '# rows\nSELECT 1'])(
    'SQL in a block, with the tables outside one: %s',
    (sql) => {
      const { found } = tablesFromText(`${TABLE}\n\n\`\`\`sql\n${sql}\n\`\`\``);
      expect(found).toEqual(tablesFromText(TABLE).found);
    },
  );

  test('SQL next to the tables is left out, also when it has a # in it', () => {
    const { found, leftOut } = tablesFromText(
      `\`\`\`\n${TABLE}\n\`\`\`\n\n\`\`\`sql\nSELECT 1 FROM #orders\n\`\`\``,
    );
    expect(found).toHaveLength(1);
    expect(found[0].problem).toBeUndefined();
    expect(found[0].value.columns).toHaveLength(1);
    expect(leftOut).toBe(false);
  });

  test('tables in a code block can have spaces in front', () => {
    const text = `\`\`\`\n${TABLE.replace(/^(?=.)/gm, '  ')}\n\`\`\``;
    const { found } = tablesFromText(`${text}\n\n\`\`\`sql\nSELECT 1\n\`\`\``);
    expect(found[0].value.columns).toHaveLength(1);
  });

  const rows = '\n|---|---|\n| 1 | The table has rows |';
  test.each([
    ['as the tool writes it', '| Number | Check |'],
    ['without spaces', '|Number|Check|'],
    ['with more spaces', '|  Number  |  Check  |  '],
    ['in bold', '| # | **Checks** |'],
    ['without the last line', '| Number | Check'],
    ['with a space in front', '  | Number | Check |'],
  ])('the table of checks is skipped, %s', (_, head) => {
    // Also right under the last column, and before the first heading.
    for (const gap of ['\n', '\n\n']) {
      const { found } = tablesFromText(`${TABLE}${gap}${head}${rows}`);
      expect(found[0].problem).toBeUndefined();
      expect(found[0].value.columns).toMatchObject([{ name: 'a|b' }]);
    }
    const above = tablesFromText(`${head}${rows}\n\n${TABLE}`);
    expect(above.found[0].problem).toBeUndefined();
    expect(above.leftOut).toBe(false);
  });

  test('line ends of an old Mac are read too', () => {
    const text = `${TABLE}\n\n| Number | Check |${rows}`;
    const { found } = tablesFromText(text.replaceAll('\n', '\r'));
    expect(found[0].problem).toBeUndefined();
    expect(found[0].value.columns).toHaveLength(1);
  });

  test.each([
    '| Number | Check | Result |',
    '| Table | Number | Check |',
    '| Number | Checked by |',
  ])('another table is named, and not skipped: %s', (head) => {
    expect(
      tablesFromText(`${TABLE}\n\n${head}${rows}`).found[0].problem,
    ).toContain(`This is not part of a table: "${head}`);
  });
});

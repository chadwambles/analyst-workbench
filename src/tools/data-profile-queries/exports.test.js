import { describe, expect, test } from 'vitest';
import {
  backupName,
  csvRows,
  readBackup,
  restoreQuestion,
  sqlFileName,
  toBackup,
  toMarkdown,
  toSqlFile,
} from './exports.js';
import { createTable, CSV_COLUMNS, newColumn } from './logic.js';

const tableOf = (columns, parts) => ({
  ...createTable('t', 'now'),
  title: 'Orders',
  name: 'sales.orders',
  columns: columns.map((column, index) => newColumn(`c${index}`, column)),
  ...parts,
});
const KEY = { name: 'id', type: 'number', needed: 'key' };

test('AC-47: one file has both queries', () => {
  const text = toSqlFile(tableOf([{ ...KEY, name: 'José' }]));
  expect(text.startsWith('\uFEFF-- Orders\n')).toBe(true);
  expect(text.match(/;\n/g)).toHaveLength(2);
  expect(text).toContain('AS different_values');
  expect(text).toContain('AS wrong_rows');
  expect(text).toContain('checked.José');
  expect(toSqlFile(tableOf([KEY])).startsWith('-- Orders\n')).toBe(true);
  expect(toSqlFile(tableOf([]))).toBeNull();
});

test.each([
  ['sales.orders', 'sales.orders.sql'],
  ['Order lines: 2026/01', 'Order-lines-2026-01.sql'],
  ['Año', 'Año.sql'],
  ['हिन्दी', 'हिन्दी.sql'],
  ['../..', 'queries.sql'],
])('the file for %j is %j', (title, name) => {
  expect(sqlFileName(title)).toBe(name);
});

describe('Copy as Markdown', () => {
  test('AC-48: the title, name, database, columns and checks', () => {
    const table = tableOf([
      KEY,
      {
        name: 'status',
        needed: 'required',
        allowed: 'new, paid',
        foundIn: 'lists.status',
        notChecked: 'It is.',
      },
      {},
    ]);
    expect(toMarkdown(table)).toBe(`## Orders

Table: sales.orders. Database: PostgreSQL.

- **id.** Number. Key.
- **status.** Text. Required. Allowed: new, paid. Found in: lists.status. Not checked because: It is\\.
- **(no name yet).** Text. Optional.

| Number | Check |
|---|---|
| 1 | The table has rows |
| 2 | id is unique |
| 3 | id is filled |
| 4 | status is filled |
| 5 | status is one of 2 values |
| 6 | status is in lists.status |
`);
  });

  test('a table with nothing in it', () => {
    expect(toMarkdown(tableOf([], { name: '', database: 'mysql' }))).toBe(
      '## Orders\n\nTable: (no name yet). Database: MySQL.\n',
    );
  });

  test('labels that a visitor typed are marked', () => {
    const text = toMarkdown(
      tableOf([{ name: 'a|b', allowed: 'x|y', notChecked: 'See Allowed: x' }]),
    );
    expect(text).toContain('Not checked because: See Allowed\\: x.');
    expect(text).toContain('a\\|b is x\\|y |');
    const names = toMarkdown(
      tableOf([{ name: '(no name yet)' }, { name: 'Table: a, Database: b' }]),
    );
    expect(names).toContain('**\\(no name yet)');
    expect(names).toContain('**Table\\: a, Database\\: b.**');
  });

  test('two spaces stay, and a line break between values is a comma', () => {
    const text = toMarkdown(
      tableOf([
        { name: '"unit  price"', allowed: 'new\npaid,\n"A  1"\n"x\ny"' },
      ]),
    );
    expect(text).toContain('**"unit  price".**');
    expect(text).toContain('Allowed: new, paid, "A  1", "x y".');
  });
});

test('the CSV has a row for each column, with what is missing', () => {
  const two = { type: 'number', allowed: '1 to 0', foundIn: 'x' };
  const rows = csvRows({
    tables: [tableOf([KEY, { name: 'total', ...two }]), tableOf([])],
  });
  expect(rows).toHaveLength(3);
  expect(Object.keys(rows[0]).sort()).toEqual(
    CSV_COLUMNS.map(({ key }) => key).sort(),
  );
  expect(rows[0]).toMatchObject({
    table: 'Orders',
    'name in the database': 'sales.orders',
    database: 'PostgreSQL',
    column: 'id',
    type: 'Number',
    needed: 'Key',
    missing: 'None',
    'table number': 1,
  });
  expect(rows[1].missing).toBe(
    'total: the lowest is above the highest. total: "Found in" needs a table and a column, such as customers.id.',
  );
  expect(rows[2]).toMatchObject({
    missing: 'No columns yet.',
    'table number': 2,
  });
});

test('what is missing from the whole table is on every row', () => {
  const missing = (columns, parts) =>
    csvRows({ tables: [tableOf(columns, parts)] }).map((row) => row.missing);
  const fine = { name: 'a', allowed: 'x' };
  expect(missing([fine, { ...fine, name: 'b' }])).toEqual([
    'Nothing makes a row unique.',
    'Nothing makes a row unique.',
  ]);
  expect(missing([KEY], { name: '' })).toEqual(['Name the table.']);
});

test('a backup comes back as it was, and nothing else is one', () => {
  const data = { tables: [tableOf([KEY])], selectedId: 't' };
  expect(readBackup(toBackup(data))).toEqual(data);
  expect(readBackup('{"matrices":[],"selectedId":null}')).toBeNull();
  expect(readBackup('not a backup')).toBeNull();
  expect(backupName(new Date(2026, 0, 5))).toBe(
    'tables-backup-2026-01-05.json',
  );
  expect(restoreQuestion(1, 2)).toBe(
    'Replace your table with the 2 in this backup?',
  );
  expect(restoreQuestion(3, 1)).toBe(
    'Replace your 3 tables with the one in this backup?',
  );
});

test('the CSV says what has no limit and what has no rule', () => {
  const [, total, notes] = csvRows({
    tables: [
      tableOf([KEY, { name: 'total', type: 'number' }, { name: 'notes' }]),
    ],
  });
  expect(total.missing).toBe('total has no limit.');
  expect(notes.missing).toBe('notes has no rule.');
});

test('a file name has no dashes or periods around it', () => {
  expect(sqlFileName('...my--orders...')).toBe('my--orders.sql');
});

describe('Copy as Markdown, in detail', () => {
  const line = (column) =>
    toMarkdown(tableOf([column]))
      .split('\n')
      .find((one) => one.startsWith('- '));

  test('spaces around a title, a name and a rule are left out', () => {
    expect(toMarkdown(tableOf([], { title: '  A  ', name: '  b  ' }))).toBe(
      '## A\n\nTable: b. Database: PostgreSQL.\n',
    );
    expect(line({ name: '  a  ', allowed: '  x  ' })).toBe(
      '- **a.** Text. Optional. Allowed: x.',
    );
  });

  test.each([
    ['Row #1 - old', 'Row #1 - old.'],
    ['a  *b*  c', 'a  \\*b\\*  c.'],
    ['It is.  Key', 'It is\\.  Key.'],
    ['It is. Required by law', 'It is. Required by law.'],
  ])('the reason %j is written as %j', (notChecked, text) => {
    expect(line({ name: 'a', notChecked })).toBe(
      `- **a.** Text. Optional. Not checked because: ${text}`,
    );
  });

  test('a line break inside quotes is one space', () => {
    expect(line({ name: 'a', allowed: '"x  \n  y"' })).toContain('"x y".');
  });

  test('a list that just fits keeps the space after each comma', () => {
    // 498 characters, and 500 with a comma and a space for the line break.
    const allowed = `${'x'.repeat(249)}\n${'y'.repeat(249)}`;
    expect(line({ name: 'a', allowed })).toContain('x, y');
    expect(line({ name: 'a', allowed: `${allowed}y` })).toContain('x,y');
  });
});

import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const dataOf = (title, columns, fields = {}) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  ...fields,
  columns: columns.map((parts, index) =>
    newRow(sheet, 'columns', `${title}-${index}`, parts),
  ),
});
const csv = (...sets) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { sets, selectedId: null }));
// What is in a data set, without what an import makes new.
const partsOf = (item) => ({
  ...item,
  id: '',
  updatedAt: '',
  columns: item.columns.map((column) => ({ ...column, id: '' })),
});
const HEADER =
  "data set,table,rows,version,awkward rows,why you're leaving them out,database,script,row,column,what is in it,lowest,highest,longest,rule,choices,missing,data set number";

const CUSTOMERS = dataOf(
  'Customers for the sign-up form',
  [
    { name: 'customer_id', kind: 'count', rule: 'unique' },
    { name: 'full_name', kind: 'full', most: '60' },
    { name: 'email', kind: 'email', most: '254', rule: 'unique' },
    {
      name: 'birth_date',
      kind: 'date',
      low: '1920-01-01',
      high: '2009-12-31',
      rule: 'empty',
    },
    { name: 'plan', kind: 'list', list: 'free, basic, team' },
  ],
  { table: 'customers', rows: '50' },
);
const unfinished = dataOf('Shop', [{ name: 'status', kind: 'list' }, {}], {
  table: 'shop.orders',
  variant: '7',
  awkward: 'no',
  whyNone: 'Only a demo, for "sales"',
  database: 'sqlserver',
  script: 'table',
});
const odd = dataOf(
  'Shop',
  [
    { name: '=1+1, "all"', kind: 'whole', low: '-5', high: '+3', most: '007' },
    { name: "'quoted", kind: 'amount', low: '1,000.50', high: '1.10' },
    {
      name: 'Le caf\u00e9 \u{1F680} | x',
      kind: 'list',
      list: '@home, =2, "a"',
    },
    { name: 'x'.repeat(100), low: '9'.repeat(20), list: 'y'.repeat(500) },
    { kind: 'text' },
    {},
  ],
  { table: '=x', rows: 'many', variant: '007', database: 'mysql' },
);
const empty = dataOf('Empty', []);

describe('CSV', () => {
  test('AC-39: a row for each column, and one for a data set without any', () => {
    const mine =
      'Customers for the sign-up form,customers,50,1,Mix them in,,PostgreSQL,Only add the rows';
    const shop =
      'Shop,shop.orders,20,7,Leave them out,"Only a demo, for ""sales""",SQL Server,Create the table first';
    expect(csv(CUSTOMERS, unfinished, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `${mine},1,customer_id,Counts up,,,,Never the same twice,,,1`,
      `${mine},2,full_name,Full name,,,60,Always filled,,,1`,
      `${mine},3,email,Email address,,,254,Never the same twice,,,1`,
      `${mine},4,birth_date,Date,'1920-01-01,'2009-12-31,,Can be empty,,,1`,
      `${mine},5,plan,One from a list,,,,Always filled,"free, basic, team",,1`,
      `${shop},1,status,One from a list,,,,Always filled,,Name every column,2`,
      `${shop},2,,,,,,Always filled,,Name every column,2`,
      'Empty,,20,1,Mix them in,,PostgreSQL,Only add the rows,,,,,,,,,Add a column,3',
      '',
    ]);
  });

  test('AC-43: what goes out comes back, also with the same title', () => {
    const sets = [CUSTOMERS, unfinished, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...sets));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Customers for the sign-up form', 'Ready'],
      ['Shop', 'Name every column'],
      ['Shop', 'Name every column'],
      ['Empty', 'Add a column'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(sets.map(partsOf));
    expect(found[0].detail).toBe('5 columns.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R16: missing is skipped, and what is not there is as in a new one', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Column,Data Set\nReady,age,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0]).toMatchObject({
      detail: '1 column.',
      status: 'Say what is in each column',
    });
    expect(partsOf(found[0].value)).toEqual(
      partsOf(dataOf('Shop', [{ name: 'age' }])),
    );
  });

  test.each([
    ['Counts up', 'count'],
    ['First name', 'first'],
    ['Last name', 'last'],
    ['Full name', 'full'],
    ['Email address', 'email'],
    ['Phone number', 'phone'],
    ['Company', 'company'],
    ['Street and number', 'street'],
    ['City', 'city'],
    ['ZIP code', 'zip'],
    ['Country', 'country'],
    ['Whole number', 'whole'],
    ['Amount', 'amount'],
    ['Date', 'date'],
    ['Date and time', 'time'],
    ['Yes or no', 'yesno'],
    ['One from a list', 'list'],
    ['Sentence', 'text'],
  ])('R16: %s is the kind %s', (words, kind) => {
    for (const typed of [words, words.toUpperCase(), kind, ` ${kind} `]) {
      const { found } = fromCsv(
        sheet,
        `data set,column,what is in it\nShop,a,${typed}\n`,
      );
      expect(found[0].value.columns[0].kind).toBe(kind);
    }
  });

  test.each([
    ['', 'filled'],
    ['always FILLED', 'filled'],
    ['filled', 'filled'],
    ['Can be empty', 'empty'],
    ['Empty', 'empty'],
    ['never the same twice', 'unique'],
    ['UNIQUE', 'unique'],
  ])('R16: the rule %j is read as "%s"', (typed, rule) => {
    const { found } = fromCsv(sheet, `data set,column,rule\nShop,a,${typed}\n`);
    expect(found[0].value.columns[0].rule).toBe(rule);
  });

  test.each([
    ['awkward rows', 'awkward', '', 'yes'],
    ['awkward rows', 'awkward', 'MIX them in', 'yes'],
    ['awkward rows', 'awkward', 'Yes', 'yes'],
    ['awkward rows', 'awkward', 'Leave them out', 'no'],
    ['awkward rows', 'awkward', 'no', 'no'],
    ['script', 'script', '', 'rows'],
    ['script', 'script', 'only add the rows', 'rows'],
    ['script', 'script', 'Rows', 'rows'],
    ['script', 'script', 'Create the table first', 'table'],
    ['script', 'script', 'TABLE', 'table'],
    ['database', 'database', '', 'postgresql'],
    ['database', 'database', 'postgresql', 'postgresql'],
    ['database', 'database', 'sql server', 'sqlserver'],
    ['database', 'database', 'MYSQL', 'mysql'],
    ['rows', 'rows', '', '20'],
    ['version', 'variant', '', '1'],
  ])('R16: under "%s", %s can be %j', (name, part, typed, value) => {
    const { found } = fromCsv(sheet, `data set,${name}\nShop,${typed}\n`);
    expect(found[0].value[part]).toBe(value);
  });

  test.each([
    ['what is in it', 'Shoe size', 'What is in it'],
    ['rule', 'Sometimes', 'Rule'],
    ['awkward rows', 'Maybe', 'Awkward rows'],
    ['database', 'Oracle', 'Database'],
    ['script', 'Both', 'Script'],
  ])('R16: another word under "%s" is a problem', (name, typed, label) => {
    const { found } = fromCsv(
      sheet,
      `data set,column,${name}\nShop,a,${typed}\n`,
    );
    expect(found[0].problem).toContain(
      `"${typed}" is not known for "${label}".`,
    );
  });

  test('R16: the parts of the data set cannot differ from row to row', () => {
    expect(
      fromCsv(
        sheet,
        'data set,rows,column,data set number\nShop,20,a,1\nShop,30,b,1\n',
      ).found,
    ).toEqual([
      {
        title: 'Shop',
        problem:
          'Rows 2 and 3 have the same data set number, but "rows" is different.',
      },
    ]);
  });

  test.each([
    ['column', 100],
    ['lowest', 20],
    ['highest', 20],
    ['longest', 5],
    ['choices', 500],
    ['table', 100],
    ['rows', 6],
    ['version', 7],
    ["why you're leaving them out", 200],
  ])('R16: "%s" has a limit, and is never cut', (column, limit) => {
    const read = (length) =>
      fromCsv(sheet, `data set,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1).problem).toContain(
      `is ${limit + 1} characters. The limit is ${limit}.`,
    );
  });

  test('R16: 50 columns fit, and 51 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `data set,column\n${'Shop,a\n'.repeat(number)}`).found[0];
    expect(read(50).value.columns).toHaveLength(50);
    expect(read(51)).toEqual({
      title: 'Shop',
      problem: 'There are 51 columns. The limit is 50.',
    });
  });
});

describe('Markdown', () => {
  test('AC-38, AC-44: is the layout of the spec, and comes back', () => {
    const text = `## Customers for the sign-up form

- **Table:** customers
- **Rows:** 50
- **Version:** 1
- **Awkward rows:** Mix them in
- **Database:** PostgreSQL
- **Script:** Only add the rows

| Column | What is in it | Lowest | Highest | Longest | Rule | Choices |
| --- | --- | --- | --- | --- | --- | --- |
| customer_id | Counts up |  |  |  | Never the same twice |  |
| full_name | Full name |  |  | 60 | Always filled |  |
| email | Email address |  |  | 254 | Never the same twice |  |
| birth_date | Date | 1920-01-01 | 2009-12-31 |  | Can be empty |  |
| plan | One from a list |  |  |  | Always filled | free, basic, team |
`;
    // An underscore gets a backslash in front, as in every tool's Markdown.
    expect(toMarkdown(sheet, CUSTOMERS)).toBe(text.replaceAll('_', '\\_'));
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(CUSTOMERS));
  });

  test('an empty data set says "No columns yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toContain('No columns yet.');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add a column',
    });
  });

  test.each([
    ['one that is ready', CUSTOMERS],
    ['an unfinished one', unfinished],
    ['odd text', odd],
  ])('AC-44: %s comes back as it was', (_, item) => {
    const { found } = fromText(sheet, toMarkdown(sheet, item));
    expect(partsOf(found[0].value)).toEqual(partsOf(item));
  });
});

describe('R14: adding several at once', () => {
  // CUSTOMERS has 5 columns already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      CUSTOMERS,
      'columns',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.columns.slice(5);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'age\twhole NUMBER\t18\t120\t3\tcan be empty\ta, b\nstatus\tlist\ncity\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        name: 'age',
        kind: 'whole',
        low: '18',
        high: '120',
        most: '3',
        rule: 'empty',
        list: 'a, b',
      },
      newRow(sheet, 'columns', 'new2', { name: 'status', kind: 'list' }),
      newRow(sheet, 'columns', 'new3', { name: 'city' }),
    ]);
  });

  test.each(['- age\n* city\n', '1. age\r\n2. city\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map(({ name }) => name)).toEqual(['age', 'city']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const { message } = add('column\tWHAT is in it\nage\n');
    expect(message).toBe(
      'Added 1 column. The line with the headings was left out.',
    );
    expect(added('Column\nage\n').map(({ name }) => name)).toEqual([
      'Column',
      'age',
    ]);
  });

  test.each([
    [
      'a name that is too long',
      `age\n${'x'.repeat(101)}`,
      'Line 2: "Column" is 101 characters. The limit is 100. Nothing was added.',
    ],
    [
      'an eighth cell',
      `age\ncity${'\t'.repeat(7)}more`,
      'Line 2: There are more than 7 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 50 columns fit, and one more does not', () => {
    // 5 are there already: 5 + 45 = 50.
    expect(add('age\n'.repeat(45)).item.columns).toHaveLength(50);
    expect(add('age\n'.repeat(46))).toEqual({
      problem:
        'That would make 51 columns. The limit is 50. Nothing was added.',
    });
  });
});

import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { diagramOf, KEY, SHOP } from './testDiagram.js';

const csv = (...diagrams) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { diagrams, selectedId: null }));
// What is in a diagram, without what an import makes new.
const partsOf = (item) => ({
  ...item,
  id: '',
  updatedAt: '',
  columns: item.columns.map((column) => ({ ...column, id: '' })),
});

const unfinished = diagramOf([
  ['orders', 'order, old', { to: '=x', link: 'one', why: 'Only "old" rows' }],
  ['', '', { link: 'both' }],
]);
const odd = diagramOf([
  ['=1+1, "all"', "'quoted", KEY],
  ['-5', '+3', { to: '@home.id' }],
  ['Le caf\u00e9 \u{1F680} | x', '007', { why: '- no; "never"' }],
  ['x'.repeat(100), 'y'.repeat(100), { to: 'z'.repeat(200) }],
  ['only', '', { why: 'w'.repeat(200) }],
]);
const empty = diagramOf([], 'Empty');

describe('CSV', () => {
  test('AC-32: a row for each column, and one for a diagram without any', () => {
    expect(csv(SHOP, unfinished, empty).split('\r\n')).toEqual([
      "\uFEFFdiagram,row,table,column,key,links to,kind of link,why it's fine,missing,diagram number",
      'Online store,1,customers,customer_id,Key,,Many to one,,,1',
      'Online store,2,customers,email,No,,Many to one,,,1',
      'Online store,3,orders,order_id,Key,,Many to one,,,1',
      'Online store,4,orders,customer_id,No,customers,Many to one,,,1',
      'Online store,5,order_lines,order_id,Key,orders,Many to one,,,1',
      'Online store,6,order_lines,line,Key,,Many to one,,,1',
      'Online store,7,order_lines,product_id,No,products.product_id,Many to one,,,1',
      'Online store,8,products,product_id,Key,,Many to one,,,1',
      `Online store,1,orders,"order, old",No,'=x,One to one,"Only ""old"" rows",Name every table,2`,
      'Online store,2,,,No,,Many to many,,Name every table,2',
      'Empty,,,,,,,,Add a column,3',
      '',
    ]);
  });

  test('AC-36: what goes out comes back, also with the same title', () => {
    const all = [SHOP, unfinished, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...all));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Online store', 'Ready'],
      ['Online store', 'Name every table'],
      ['Online store', 'Name every column'],
      ['Empty', 'Add a column'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(all.map(partsOf));
    expect(found[0].detail).toBe('8 columns.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R13: missing is skipped, and what is not there is as in a new one', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Column,Table,Diagram\nReady,page,visits,Online store\n',
    );
    expect(unused).toEqual([]);
    expect(found[0]).toMatchObject({
      detail: '1 column.',
      status: 'Choose a key',
    });
    expect(partsOf(found[0].value)).toEqual(
      partsOf(diagramOf([['visits', 'page']])),
    );
  });

  test.each([
    ['key', 'key', '', 'no'],
    ['key', 'key', 'NO', 'no'],
    ['key', 'key', 'Key', 'key'],
    ['key', 'key', 'yes', 'key'],
    ['key', 'key', 'TRUE', 'key'],
    ['key', 'key', 'Primary key', 'key'],
    ['kind of link', 'link', '', 'many'],
    ['kind of link', 'link', 'many to ONE', 'many'],
    ['kind of link', 'link', 'Many', 'many'],
    ['kind of link', 'link', 'One to one', 'one'],
    ['kind of link', 'link', 'one', 'one'],
    ['kind of link', 'link', 'Many to many', 'both'],
    ['kind of link', 'link', 'BOTH', 'both'],
  ])('R13: under "%s", %s can be %j', (name, part, typed, value) => {
    const { found } = fromCsv(
      sheet,
      `diagram,table,${name}\nShop,a,${typed}\n`,
    );
    expect(found[0].value.columns[0][part]).toBe(value);
  });

  test.each([
    ['key', 'Maybe', 'Key'],
    ['kind of link', 'One to many', 'Kind of link'],
  ])('R13: another word under "%s" is a problem', (name, typed, label) => {
    const { found } = fromCsv(
      sheet,
      `diagram,table,${name}\nShop,a,${typed}\n`,
    );
    expect(found[0].problem).toContain(
      `"${typed}" is not known for "${label}".`,
    );
  });

  test.each([
    ['table', 100],
    ['column', 100],
    ['links to', 200],
    ["why it's fine", 200],
  ])('R13: "%s" has a limit, and is never cut', (column, limit) => {
    const read = (length) =>
      fromCsv(sheet, `diagram,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1).problem).toContain(
      `is ${limit + 1} characters. The limit is ${limit}.`,
    );
  });

  test('R13: 300 columns fit, and 301 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `diagram,column\n${'Shop,a\n'.repeat(number)}`).found[0];
    expect(read(300).value.columns).toHaveLength(300);
    expect(read(301)).toEqual({
      title: 'Shop',
      problem: 'There are 301 columns. The limit is 300.',
    });
  });
});

describe('Markdown', () => {
  test('AC-31, AC-37: is the layout of the spec, and comes back', () => {
    const text = `## Online store

| Table | Column | Key | Links to | Kind of link | Why it's fine |
| --- | --- | --- | --- | --- | --- |
| customers | customer_id | Key |  | Many to one |  |
| customers | email | No |  | Many to one |  |
| orders | order_id | Key |  | Many to one |  |
| orders | customer_id | No | customers | Many to one |  |
| order_lines | order_id | Key | orders | Many to one |  |
| order_lines | line | Key |  | Many to one |  |
| order_lines | product_id | No | products.product_id | Many to one |  |
| products | product_id | Key |  | Many to one |  |
`;
    // An underscore gets a backslash in front, as in every tool's Markdown.
    expect(toMarkdown(sheet, SHOP)).toBe(text.replaceAll('_', '\\_'));
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(SHOP));
  });

  test('an empty diagram says "No columns yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo columns yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add a column',
    });
  });

  test.each([
    ['one that is ready', SHOP],
    ['an unfinished one', unfinished],
    ['odd text', odd],
  ])('AC-37: %s comes back as it was', (_, item) => {
    const { found } = fromText(sheet, toMarkdown(sheet, item));
    expect(partsOf(found[0].value)).toEqual(partsOf(item));
  });
});

describe('R11: adding several at once', () => {
  // SHOP has 8 columns already.
  const add = (text) => {
    let count = 0;
    return addSeveral(sheet, SHOP, 'columns', text, () => `new${(count += 1)}`);
  };
  const added = (text) => add(text).item.columns.slice(8);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'refunds\torder_id\tyes\torders.order_id\tONE to one\tRare\nrefunds\tamount\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        table: 'refunds',
        name: 'order_id',
        key: 'key',
        to: 'orders.order_id',
        link: 'one',
        why: 'Rare',
      },
      newRow(sheet, 'columns', 'new2', { table: 'refunds', name: 'amount' }),
    ]);
  });

  test.each(['- a\n* b\n', '1. a\r\n2. b\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map(({ table }) => table)).toEqual(['a', 'b']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const { message } = add('table\tCOLUMN\nrefunds\tid\n');
    expect(message).toBe(
      'Added 1 column. The line with the headings was left out.',
    );
    expect(added('Table\nrefunds\n').map(({ table }) => table)).toEqual([
      'Table',
      'refunds',
    ]);
  });

  test.each([
    [
      'a name that is too long',
      `refunds\tid\nrefunds\t${'x'.repeat(101)}`,
      'Line 2: "Column" is 101 characters. The limit is 100. Nothing was added.',
    ],
    [
      'a seventh cell',
      `refunds\trow${'\t'.repeat(5)}more`,
      'Line 1: There are more than 6 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 300 columns fit, and one more does not', () => {
    // 8 are there already: 8 + 292 = 300.
    expect(add('a\n'.repeat(292)).item.columns).toHaveLength(300);
    expect(add('a\n'.repeat(293))).toEqual({
      problem:
        'That would make 301 columns. The limit is 300. Nothing was added.',
    });
  });
});

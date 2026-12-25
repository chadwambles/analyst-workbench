import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import {
  CUSTOMERS,
  CUSTOMERS_TEXT,
  emptyJoin,
  joinOf,
  LINK,
} from './testJoin.js';

const csv = (...joins) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { joins, selectedId: null }));
// What is in a join, without what an import makes new.
const partsOf = (join) => ({
  ...join,
  id: '',
  updatedAt: '',
  links: join.links.map((link) => ({ ...link, id: '' })),
});
const HEADER =
  'join,database,first table,one row of the first is,same link twice in the first,second table,one row of the second is,same link twice in the second,kind of join,column to add up,filter,where it goes,keep it because,row,column in the first table,column in the second table,empty in the first,empty in the second,rows,found,missing,join number';

const flagged = joinOf(
  {
    database: 'mysql',
    leftTwice: 'yes',
    rightTwice: 'yes',
    sum: 'a.total',
    filter: "b.status = 'paid'",
    keep: 'The board, "all" of it',
  },
  [{ ...LINK, aEmpty: 'yes' }, LINK],
);
const odd = joinOf(
  {
    database: 'sqlserver',
    left: '=1+1, "all"',
    leftRow: '+3',
    leftTwice: '',
    right: '-5',
    rightRow: '@home',
    kind: 'inner',
    sum: "'quoted",
    filter: 'x'.repeat(300),
    place: 'on',
    keep: '007',
  },
  [
    { a: 'caf\u00e9 \u{1F680} | x', b: 'y'.repeat(120) },
    { a: '1.10', aEmpty: 'yes' },
    {},
  ],
);
const empty = emptyJoin('Empty');
const read = (text) => fromCsv(sheet, text).found[0];

describe('CSV', () => {
  test('AC-34: a row for each link, and one for a join without any', () => {
    // The spec does not say how 'where it goes' is written in the file.
    const place = '(?:|WHERE|In WHERE|"In WHERE, after the join")';
    const line = (text) =>
      expect.stringMatching(
        new RegExp(
          `^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('PLACE', place)}$`,
        ),
      );
    const shared =
      'Shop,MySQL,orders,One order,Yes,payments,One payment,Yes,Left join,a.total,b.status = \'paid\',PLACE,"The board, ""all"" of it"';
    const worked =
      'Rows of orders can repeat and can disappear.,The sum counts twice; The filter drops rows; Rows repeat both ways; Empty links never match,,2';
    expect(csv(CUSTOMERS, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      line(
        'Orders with their customer,PostgreSQL,orders,One order,Yes,customers,One customer,No,Left join,a.total,,PLACE,,1,customer_id,id,No,No,Rows of orders stay the same: each one appears once.,,,1',
      ),
      line(`${shared},1,id,order_id,Yes,No,${worked}`),
      line(`${shared},2,id,order_id,No,No,${worked}`),
      line(
        'Empty,PostgreSQL,,,,,,,Left join,,,PLACE,,,,,,,,,Name both tables,3',
      ),
      '',
    ]);
  });

  test('AC-38: what goes out comes back, also with the same title', () => {
    const joins = [CUSTOMERS, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...joins));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Orders with their customer', 'Ready'],
      ['Shop', 'Ready'],
      ['Shop', sheet.status(odd)],
      ['Empty', 'Name both tables'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      joins.map(partsOf),
    );
    expect(found[0].detail).toBe('1 link.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R18: rows, found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'ROWS,Found,missing,First table,Join\nRows can repeat.,The sum counts twice,Ready,orders,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0]).toMatchObject({
      detail: '0 links.',
      status: 'Name both tables',
      value: { left: 'orders', links: [] },
    });
  });

  test('R18: empty means what a new join has', () => {
    const { value } = read(
      'join,database,kind of join,where it goes,same link twice in the first,column in the first table,empty in the first\nShop,,,,,id,\n',
    );
    expect(value).toMatchObject({
      database: 'postgresql',
      kind: 'left',
      place: 'where',
      leftTwice: '',
    });
    expect(value.links).toMatchObject([{ a: 'id', aEmpty: '' }]);
  });

  test.each([
    ['database', 'postgresql', 'database', 'postgresql'],
    ['database', 'SQL SERVER', 'database', 'sqlserver'],
    ['database', 'mysql', 'database', 'mysql'],
    ['kind of join', 'left', 'kind', 'left'],
    ['kind of join', 'INNER', 'kind', 'inner'],
    ['kind of join', 'inner join', 'kind', 'inner'],
    ['where it goes', 'Where', 'place', 'where'],
    ['where it goes', ' on ', 'place', 'on'],
    ['same link twice in the first', 'YES', 'leftTwice', 'yes'],
    ['same link twice in the second', 'no', 'rightTwice', 'no'],
  ])('R18: "%s" reads "%s"', (column, typed, part, value) => {
    expect(read(`join,${column}\nShop,${typed}\n`).value[part]).toBe(value);
  });

  test('R18: another word is a problem, with what it can be', () => {
    expect(read('join,database\nShop,oracle\n')).toEqual({
      title: 'Shop',
      problem:
        '"oracle" is not known for "Database". It can be "PostgreSQL", "SQL Server" or "MySQL".',
    });
    expect(read('join,same link twice in the first\nShop,maybe\n')).toEqual({
      title: 'Shop',
      problem:
        '"maybe" is not known for "Same link twice in the first". It can be "No" or "Yes".',
    });
    expect(read('join,empty in the second\nShop,Yes\nShop,maybe\n')).toEqual({
      title: 'Shop',
      problem:
        'Row 3: "maybe" is not known for "Empty in the second". It can be "No" or "Yes".',
    });
    for (const [column, typed] of [
      ['kind of join', 'full'],
      ['where it goes', 'having'],
    ]) {
      expect(read(`join,${column}\nShop,${typed}\n`).problem).toContain(
        `"${typed}" is not known for `,
      );
    }
  });

  test('R18: the fields of a join can not differ from row to row', () => {
    expect(
      read(
        'join,first table,column in the first table\nShop,orders,id\nShop,payments,day\n',
      ),
    ).toEqual({
      title: 'Shop',
      problem:
        'Rows 2 and 3 have the same title, but "first table" is different.',
    });
  });

  test.each([
    ['first table', '"First table"', 120],
    ['one row of the first is', '"One row of the first is"', 120],
    ['second table', '"Second table"', 120],
    ['one row of the second is', '"One row of the second is"', 120],
    ['column to add up', '"Column to add up"', 120],
    ['filter', '"Filter"', 300],
    ['keep it because', '"Keep it because"', 200],
    ['column in the first table', 'Row 2: "Column in the first table"', 120],
    ['column in the second table', 'Row 2: "Column in the second table"', 120],
  ])('R18: "%s" has a limit, and is never cut', (column, name, limit) => {
    const withLength = (length) =>
      read(`join,${column}\nShop,${'x'.repeat(length)}\n`);
    expect(withLength(limit).problem).toBeUndefined();
    expect(withLength(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R18: 5 links fit, and 6 do not', () => {
    const withLinks = (number) =>
      read(`join,column in the first table\n${'Shop,id\n'.repeat(number)}`);
    expect(withLinks(5).value.links).toHaveLength(5);
    expect(withLinks(6)).toEqual({
      title: 'Shop',
      problem: 'There are 6 links. The limit is 5.',
    });
  });
});

describe('Markdown', () => {
  test('AC-33, AC-39: is the layout of the spec, and comes back', () => {
    expect(toMarkdown(sheet, CUSTOMERS)).toBe(CUSTOMERS_TEXT);
    const { found } = fromText(sheet, CUSTOMERS_TEXT);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(CUSTOMERS));
  });

  test('an empty join says "No links yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toMatch(/^## Empty\n/);
    expect(text).toMatch(/\nNo links yet\.\n$/);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test('fields without text are left out', () => {
    const text = toMarkdown(sheet, joinOf({ leftRow: '', rightTwice: '' }));
    expect(text).toContain('- **First table:** orders\n');
    for (const name of [
      'One row of the first is',
      'Same link twice in the second',
      'Column to add up',
      'Filter',
      'Keep it because',
      'Rows',
    ]) {
      expect(text).not.toContain(`**${name}:**`);
    }
  });

  test.each([
    ['odd text', odd],
    ['a join with findings', flagged],
    ['a join without links', joinOf({}, [])],
  ])('AC-39: %s comes back as it was', (_, join) => {
    const { found } = fromText(sheet, toMarkdown(sheet, join));
    expect(partsOf(found[0].value)).toEqual(partsOf(join));
  });
});

describe('R16: adding several at once', () => {
  // CUSTOMERS has 1 link already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      CUSTOMERS,
      'links',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const columnsOf = (text) =>
    add(text)
      .item.links.slice(1)
      .map(({ a }) => a);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(add('shop\tshop_id\tYES\tno\nitem\n').item.links.slice(1)).toEqual([
      { id: 'new1', a: 'shop', b: 'shop_id', aEmpty: 'yes', bEmpty: 'no' },
      newRow(sheet, 'links', 'new2', { a: 'item' }),
    ]);
  });

  test.each(['- shop\n* item\n', '1. shop\r\n2. item\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(columnsOf(text)).toEqual(['shop', 'item']);
    },
  );

  test('a first line with two headings is left out', () => {
    expect(
      add('Column in the first table\tCOLUMN in the second table\nshop\tid\n')
        .message,
    ).toBe('Added 1 link. The line with the headings was left out.');
  });

  test.each([
    [
      'a column that is too long',
      `shop\n${'x'.repeat(121)}`,
      'Line 2: "Column in the first table" is 121 characters. The limit is 120. Nothing was added.',
    ],
    [
      'another word than yes or no',
      'shop\nitem\tid\tmaybe',
      'Line 2: "maybe" is not known for "Empty in the first". It can be "No" or "Yes". Nothing was added.',
    ],
    [
      'a fifth cell',
      `shop\nitem${'\t'.repeat(4)}more`,
      'Line 2: There are more than 4 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 5 links fit, and one more does not', () => {
    // 1 + 4 = 5.
    expect(add('shop\n'.repeat(4)).item.links).toHaveLength(5);
    expect(add('shop\n'.repeat(5))).toEqual({
      problem: 'That would make 6 links. The limit is 5. Nothing was added.',
    });
  });
});

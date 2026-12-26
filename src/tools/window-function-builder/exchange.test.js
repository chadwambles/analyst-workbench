import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import {
  emptyQuery,
  queryOf,
  REGIONS,
  REGIONS_COPY,
  REGIONS_TEXT,
} from './testQuery.js';

const csv = (...queries) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { queries, selectedId: null }));
// What is in a query, without what an import makes new.
const partsOf = (item) => ({
  ...item,
  id: '',
  updatedAt: '',
  order: item.order.map((column) => ({ ...column, id: '' })),
});
const HEADER =
  "query,what you want,table,column with the number,rows back,what to show,rows in the average,the first rows,keep only the first,start again,start again for each,ties,after two in first place,why that's fine,database,row,column,which comes first,found,missing,query number";

const chance = queryOf(
  {
    title: 'Best sellers',
    want: 'rank',
    value: '',
    top: '3',
    again: 'yes',
    restart: 'region, year',
    ties: 'any',
    database: 'mysql',
  },
  [{ name: 'region' }, { name: 'amount', way: 'down' }],
);
const share = queryOf({ title: 'Share', want: 'share', ties: '' }, []);
const odd = queryOf(
  {
    title: 'Best sellers',
    want: 'before',
    table: '=x, "all"',
    value: "'quoted",
    back: '007',
    show: 'change',
    size: '+3',
    short: 'empty',
    top: '-1',
    restart: '@home, \u{1F680} | x',
    ties: 'same',
    after: 'next',
    why: 'Fine, for "sales"',
    database: 'sqlserver',
  },
  [{ name: '=1+1, "all"', way: 'down' }, { name: 'x'.repeat(100) }, {}],
);
const empty = emptyQuery('Empty');
const ALL = [
  ['one that is ready', REGIONS],
  ['one that is left to chance', chance],
  ['a share without an order', share],
  ['odd text', odd],
  ['a new one', empty],
];

describe('CSV', () => {
  test('AC-36: a row for each column, and one for a query without any', () => {
    const regions =
      'Running total for each region,A running total,sales,amount,1,The number in that row,3,Average what is there,,"Yes, for each group",region,No,"3, one place is skipped",,PostgreSQL';
    const best =
      'Best sellers,A rank,sales,,1,The number in that row,3,Average what is there,3,"Yes, for each group","region, year","Yes, and either one can come first","3, one place is skipped",,MySQL';
    expect(csv(REGIONS, chance, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `${regions},1,ordered_on,Lowest or oldest first,,,1`,
      `${regions},2,order_id,Lowest or oldest first,,,1`,
      `${best},1,region,Lowest or oldest first,Left to chance; In both,Don't leave it to chance,2`,
      `${best},2,amount,Highest or newest first,Left to chance; In both,Don't leave it to chance,2`,
      'Empty,,,,1,The number in that row,3,Average what is there,,,,,"3, one place is skipped",,PostgreSQL,,,,,Say what you want,3',
      '',
    ]);
  });

  test('AC-40: what goes out comes back, also with the same title', () => {
    const queries = ALL.map(([, query]) => query);
    const { found, unused, unnamed } = fromCsv(sheet, csv(...queries));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Running total for each region', 'Ready'],
      ['Best sellers', "Don't leave it to chance"],
      ['Share', 'Ready'],
      ['Best sellers', 'Name every column'],
      ['Empty', 'Say what you want'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      queries.map(partsOf),
    );
    expect(found[0].detail).toBe('2 columns.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R18: found and missing are skipped, and what is not there is as in a new one', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Found,Column,Query\nReady,In both,ordered_on,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0]).toMatchObject({
      detail: '1 column.',
      status: 'Say what you want',
    });
    expect(partsOf(found[0].value)).toEqual(
      partsOf({
        ...emptyQuery('Shop'),
        order: [newRow(sheet, 'order', '', { name: 'ordered_on' })],
      }),
    );
  });

  test.each([
    ['what you want', 'want', '', ''],
    ['what you want', 'want', 'A RUNNING total', 'total'],
    ['what you want', 'want', 'Total', 'total'],
    ['what you want', 'want', 'a rank', 'rank'],
    ['what you want', 'want', 'rank', 'rank'],
    ['what you want', 'want', 'The row before', 'before'],
    ['what you want', 'want', 'before', 'before'],
    ['what you want', 'want', 'A moving average', 'average'],
    ['what you want', 'want', 'average', 'average'],
    ['what you want', 'want', 'A share of the total', 'share'],
    ['what you want', 'want', 'SHARE', 'share'],
    ['start again', 'again', '', ''],
    ['start again', 'again', 'Yes', 'yes'],
    ['start again', 'again', 'yes, for each group', 'yes'],
    ['start again', 'again', 'no', 'no'],
    ['start again', 'again', 'No, it goes on over all rows', 'no'],
    ['ties', 'ties', '', ''],
    ['ties', 'ties', 'No', 'never'],
    ['ties', 'ties', 'never', 'never'],
    ['ties', 'ties', 'Yes, and they get the same result', 'same'],
    ['ties', 'ties', 'Same', 'same'],
    ['ties', 'ties', 'Yes, and either one can come first', 'any'],
    ['ties', 'ties', 'any', 'any'],
    ['what to show', 'show', '', 'value'],
    ['what to show', 'show', 'How much it changed since', 'change'],
    ['the first rows', 'short', '', 'there'],
    ['the first rows', 'short', 'leave them empty', 'empty'],
    ['after two in first place', 'after', '', 'skip'],
    ['after two in first place', 'after', '2, no place is skipped', 'next'],
    ['rows back', 'back', '', '1'],
    ['rows in the average', 'size', '', '3'],
    ['database', 'database', '', 'postgresql'],
    ['database', 'database', 'sql server', 'sqlserver'],
    ['database', 'database', 'MYSQL', 'mysql'],
  ])('R18: under "%s", %s can be %j', (name, part, typed, value) => {
    const { found } = fromCsv(sheet, `query,${name}\nShop,"${typed}"\n`);
    expect(found[0].value[part]).toBe(value);
  });

  test.each([
    ['', 'up'],
    ['lowest or OLDEST first', 'up'],
    ['asc', 'up'],
    ['Up', 'up'],
    ['Highest or newest first', 'down'],
    ['DESC', 'down'],
    ['down', 'down'],
  ])('R18: %j comes first is read as "%s"', (typed, way) => {
    const { found } = fromCsv(
      sheet,
      `query,column,which comes first\nShop,a,${typed}\n`,
    );
    expect(found[0].value.order[0].way).toBe(way);
  });

  test.each([
    ['what you want', 'A median', 'What you want'],
    ['start again', 'Maybe', 'Start again'],
    ['ties', 'Yes', 'Ties'],
    ['database', 'Oracle', 'Database'],
    ['which comes first', 'Random', 'Which comes first'],
  ])('R18: another word under "%s" is a problem', (name, typed, label) => {
    const { found } = fromCsv(sheet, `query,column,${name}\nShop,a,${typed}\n`);
    expect(found[0].problem).toContain(
      `"${typed}" is not known for "${label}".`,
    );
  });

  test('R18: the parts of the query cannot differ from row to row', () => {
    expect(
      fromCsv(
        sheet,
        'query,table,column,query number\nShop,sales,a,1\nShop,orders,b,1\n',
      ).found,
    ).toEqual([
      {
        title: 'Shop',
        problem:
          'Rows 2 and 3 have the same query number, but "table" is different.',
      },
    ]);
  });

  test.each([
    ['table', 200],
    ['column with the number', 100],
    ['rows back', 5],
    ['rows in the average', 5],
    ['keep only the first', 7],
    ['start again for each', 300],
    ["why that's fine", 200],
    ['column', 100],
  ])('R18: "%s" has a limit, and is never cut', (column, limit) => {
    const read = (length) =>
      fromCsv(sheet, `query,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1).problem).toContain(
      `is ${limit + 1} characters. The limit is ${limit}.`,
    );
  });

  test('R18: 5 columns fit, and 6 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `query,column\n${'Shop,a\n'.repeat(number)}`).found[0];
    expect(read(5).value.order).toHaveLength(5);
    expect(read(6)).toEqual({
      title: 'Shop',
      problem: 'There are 6 columns. The limit is 5.',
    });
  });
});

describe('Markdown', () => {
  test('AC-35, AC-41: the copy also has the fields that do not show', () => {
    expect(toMarkdown(sheet, REGIONS)).toBe(REGIONS_COPY);
  });

  test('R19: the example of the spec, without those fields, is ready', () => {
    const { found } = fromText(sheet, REGIONS_TEXT);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(REGIONS));
  });

  test('a new query says "No columns yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toContain('No columns yet.');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Say what you want',
    });
  });

  test('R18: a share can come without columns', () => {
    const { found } = fromText(
      sheet,
      '## Share\n\n- **What you want:** share\n- **Table:** sales\n- **Column with the number:** amount\n- **Start again:** No\n',
    );
    expect(found[0]).toMatchObject({ detail: '0 columns.', status: 'Ready' });
  });

  test.each(ALL)('AC-41: %s comes back as it was', (_, query) => {
    const { found } = fromText(sheet, toMarkdown(sheet, query));
    expect(partsOf(found[0].value)).toEqual(partsOf(query));
  });
});

describe('R16: adding several at once', () => {
  // REGIONS has 2 columns already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      REGIONS,
      'order',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.order.slice(2);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(added('amount\tdesc\nshop\n')).toEqual([
      { id: 'new1', name: 'amount', way: 'down' },
      { id: 'new2', name: 'shop', way: 'up' },
    ]);
  });

  test.each(['- amount\n* shop\n', '1. amount\r\n2. shop\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map(({ name }) => name)).toEqual(['amount', 'shop']);
    },
  );

  test('a first line with both headings is left out, and one heading is text', () => {
    const { message } = add('column\tWHICH comes first\namount\n');
    expect(message).toBe(
      'Added 1 column. The line with the headings was left out.',
    );
    expect(added('Column\namount\n').map(({ name }) => name)).toEqual([
      'Column',
      'amount',
    ]);
  });

  test.each([
    [
      'a name that is too long',
      `amount\n${'x'.repeat(101)}`,
      'Line 2: "Column" is 101 characters. The limit is 100. Nothing was added.',
    ],
    [
      'a third cell',
      'amount\nshop\t\tmore',
      'Line 2: There are more than 2 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 5 columns fit, and one more does not', () => {
    // 2 are there already: 2 + 3 = 5.
    expect(add('a\nb\nc\n').item.order).toHaveLength(5);
    expect(add('a\nb\nc\nd\n')).toEqual({
      problem: 'That would make 6 columns. The limit is 5. Nothing was added.',
    });
  });
});

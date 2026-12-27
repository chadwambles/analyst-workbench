import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// rows: [[spelling, count, group]].
const cleanupOf = (title, rows, fields = {}) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  ...fields,
  spellings: rows.map(([spelling = '', count = '', group = ''], index) =>
    newRow(sheet, 'spellings', `${title}-${index}`, { spelling, count, group }),
  ),
});
const csv = (...cleanups) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { cleanups, selectedId: null }));
// What is in a cleanup, without what an import makes new.
const partsOf = (cleanup) => ({
  ...cleanup,
  id: '',
  updatedAt: '',
  spellings: cleanup.spellings.map((row) => ({ ...row, id: '' })),
});
const HEADER =
  'cleanup,table,column,database,why both names can stay,read from,row,spelling,how often,group,missing,cleanup number';

const CITIES = cleanupOf(
  'Cities',
  [
    ['New York', '120', 'New York'],
    ['NY', '41', 'New York'],
    ['new york', '14', 'New York'],
    ['Boston', '88', 'Boston'],
    ['Bostn', '2', 'Boston'],
  ],
  { table: 'shop.orders', column: 'city' },
);
const shop = cleanupOf(
  'Shop',
  [
    ['Paris, "France"', '3', 'Paris'],
    ['PARIS', '', 'paris'],
  ],
  {
    database: 'sqlserver',
    twins: 'One is the city, one is the shop',
    file: 'Read from orders.csv, column city: 4 rows, 2 spellings.',
  },
);
const odd = cleanupOf(
  'Shop',
  [
    ['=1+1, "all"', '+3', '-5'],
    ["'quoted", '007', '@home'],
    ['Le caf\u00e9 \u{1F680} | x', '1.10', 'TRUE'],
    ['x'.repeat(200), '9'.repeat(9), 'y'.repeat(200)],
    ['', '5'],
    [],
  ],
  { table: '=x', column: '"order city"', database: 'mysql' },
);
const empty = cleanupOf('Empty', []);

describe('CSV', () => {
  test('AC-42: a row for each spelling, and one for a cleanup without any', () => {
    const shared =
      'Shop,,,SQL Server,"One is the city, one is the shop","Read from orders.csv, column city: 4 rows, 2 spellings."';
    expect(csv(CITIES, shop, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Cities,shop.orders,city,PostgreSQL,,,1,New York,120,New York,,1',
      'Cities,shop.orders,city,PostgreSQL,,,2,NY,41,New York,,1',
      'Cities,shop.orders,city,PostgreSQL,,,3,new york,14,New York,,1',
      'Cities,shop.orders,city,PostgreSQL,,,4,Boston,88,Boston,,1',
      'Cities,shop.orders,city,PostgreSQL,,,5,Bostn,2,Boston,,1',
      `${shared},1,"Paris, ""France""",3,Paris,,2`,
      `${shared},2,PARIS,,paris,,2`,
      'Empty,,,PostgreSQL,,,,,,,Add a column,3',
      '',
    ]);
  });

  test('AC-46: what goes out comes back, also with the same title', () => {
    const cleanups = [CITIES, shop, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...cleanups));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Cities', 'Ready'],
      ['Shop', 'Ready'],
      ['Shop', 'Fill in every spelling'],
      ['Empty', 'Add a column'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      cleanups.map(partsOf),
    );
    expect(found[0].detail).toBe('5 spellings.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R16: missing is skipped, and an empty group is no group yet', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Spelling,Cleanup,group\nReady,NY,Shop,\n',
    );
    expect(unused).toEqual([]);
    expect(found[0]).toMatchObject({
      detail: '1 spelling.',
      status: 'Put every spelling in a group',
      value: { spellings: [{ spelling: 'NY', count: '', group: '' }] },
    });
  });

  test.each([
    ['', 'postgresql'],
    ['PostgreSQL', 'postgresql'],
    ['POSTGRESQL', 'postgresql'],
    ['SQL Server', 'sqlserver'],
    ['sql server', 'sqlserver'],
    ['sqlserver', 'sqlserver'],
    ['MySQL', 'mysql'],
    ['mysql', 'mysql'],
  ])('R16: the database %j is read as "%s"', (typed, value) => {
    const { found } = fromCsv(sheet, `cleanup,database\nShop,${typed}\n`);
    expect(found[0].value.database).toBe(value);
  });

  test('R16: another database is a problem, with what it can be', () => {
    expect(
      fromCsv(sheet, 'cleanup,database\nShop,Oracle\n').found[0].problem,
    ).toContain(
      '"Oracle" is not known for "Database". It can be "PostgreSQL", "SQL Server" or "MySQL".',
    );
  });

  test('R16: the names for the SQL cannot differ from row to row', () => {
    const { found } = fromCsv(
      sheet,
      'cleanup,table,spelling,cleanup number\nShop,orders,NY,1\nShop,sales,ny,1\n',
    );
    expect(found).toEqual([
      {
        title: 'Shop',
        problem:
          'Rows 2 and 3 have the same cleanup number, but "table" is different.',
      },
    ]);
  });

  test.each([
    ['spelling', 'Spelling', 200],
    ['how often', 'How often', 9],
    ['group', 'Group', 200],
  ])('R16: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `cleanup,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `Row 2: "${name}" is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test.each([
    ['table', 200],
    ['column', 200],
    ['why both names can stay', 200],
    ['read from', 400],
  ])('R16: "%s" has a limit too', (column, limit) => {
    const read = (length) =>
      fromCsv(sheet, `cleanup,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1).problem).toContain(
      `is ${limit + 1} characters. The limit is ${limit}.`,
    );
  });

  test('R16: 500 spellings fit, and 501 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `cleanup,spelling\n${'Shop,NY\n'.repeat(number)}`)
        .found[0];
    expect(read(500).value.spellings).toHaveLength(500);
    expect(read(501)).toEqual({
      title: 'Shop',
      problem: 'There are 501 spellings. The limit is 500.',
    });
  });
});

describe('Markdown', () => {
  test('AC-41, AC-47: is the layout of the spec, and comes back', () => {
    const text = `## Cities

- **Table:** shop.orders
- **Column:** city
- **Database:** PostgreSQL

| Spelling | How often | Group |
| --- | --- | --- |
| New York | 120 | New York |
| NY | 41 | New York |
| new york | 14 | New York |
| Boston | 88 | Boston |
| Bostn | 2 | Boston |
`;
    expect(toMarkdown(sheet, CITIES)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(CITIES));
  });

  test('what was read and the reason are there', () => {
    const text = toMarkdown(sheet, shop);
    expect(text).toContain(
      '- **Why both names can stay:** One is the city, one is the shop\n',
    );
    expect(text).toContain(
      '- **Read from:** Read from orders.csv, column city',
    );
  });

  test('an empty cleanup says "No spellings yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toContain('No spellings yet.');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add a column',
    });
  });

  test('AC-47: odd text comes back as it was', () => {
    const { found } = fromText(sheet, toMarkdown(sheet, odd));
    expect(partsOf(found[0].value)).toEqual(partsOf(odd));
  });
});

describe('R14: adding several at once', () => {
  // CITIES has 5 spellings already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      CITIES,
      'spellings',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.spellings.slice(5);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(added('NYC\t7\tNew York\nOslo\n')).toEqual([
      { id: 'new1', spelling: 'NYC', count: '7', group: 'New York' },
      { id: 'new2', spelling: 'Oslo', count: '', group: '' },
    ]);
  });

  test.each(['- Oslo\n* Lima\n', '1. Oslo\r\n2. Lima\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map(({ spelling }) => spelling)).toEqual([
        'Oslo',
        'Lima',
      ]);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const { message } = add('spelling\tHOW often\nOslo\n');
    expect(message).toBe(
      'Added 1 spelling. The line with the headings was left out.',
    );
    expect(added('Spelling\nOslo\n').map(({ spelling }) => spelling)).toEqual([
      'Spelling',
      'Oslo',
    ]);
  });

  test.each([
    [
      'a spelling that is too long',
      `Oslo\n${'x'.repeat(201)}`,
      'Line 2: "Spelling" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'a fourth cell',
      'Oslo\nLima\t1\tLima\tmore',
      'Line 2: There are more than 3 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 500 spellings fit, and one more does not', () => {
    // 5 are there already: 5 + 495 = 500.
    expect(add('Oslo\n'.repeat(495)).item.spellings).toHaveLength(500);
    expect(add('Oslo\n'.repeat(496))).toEqual({
      problem:
        'That would make 501 spellings. The limit is 500. Nothing was added.',
    });
  });
});

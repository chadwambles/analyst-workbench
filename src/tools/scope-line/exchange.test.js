import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const scopeOf = (title, rows, all = '') => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  all,
  items: rows.map((row, index) =>
    newRow(sheet, 'items', `${title}-${index}`, row),
  ),
});
const csv = (...scopes) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { scopes, selectedId: null }));
// A scope without its ids and its date, which an import makes new.
const partsOf = (scope) => ({
  ...scope,
  id: '',
  updatedAt: '',
  items: scope.items.map((item) => ({ ...item, id: '' })),
});
const HEADER =
  'scope,why nothing is out,row,what it is,in or out,why,who agreed,who was told,decide by,keep it because,found,missing,scope number';

// The example under "Exports" in the spec.
const ONLINE = scopeOf('Online ordering', [
  {
    thing: 'Order and pay on the website',
    side: 'in',
    why: 'Most customers ask for it',
    who: 'Head of sales',
  },
  {
    thing: 'Refunds in the app',
    side: 'out',
    why: 'The stores do them',
    who: 'Head of sales',
    told: 'Store managers',
  },
  {
    thing: 'Delivery on Sundays',
    side: 'later',
    why: 'No drivers until fall',
    who: 'Head of delivery',
    told: 'Customer service',
  },
  {
    thing: 'Gift cards',
    side: 'open',
    why: "We don't know the cost yet",
    who: 'Head of sales',
    by: 'June 12',
  },
]);
const flagged = scopeOf(
  'Shop',
  [
    { thing: 'Refunds', side: 'in', who: 'Head of sales' },
    {
      thing: 'the refunds.',
      side: 'out',
      why: 'The stores do them',
      keep: 'Only in the app, for now',
    },
    { thing: 'Refunds', side: 'later' },
  ],
  'They asked for everything, twice',
);
const odd = scopeOf(
  'Shop',
  [
    { thing: '=1+1, "all"', why: '+3', who: '-5', told: '@home', by: '1.10' },
    { thing: "'quoted", why: 'Le caf\u00e9 \u{1F680} | x', by: '007' },
    { thing: 'x'.repeat(200), who: 'y'.repeat(80), by: 'z'.repeat(40) },
    { side: 'open' },
    {},
  ],
  '=2+2, "first"',
);
const empty = scopeOf('Empty', []);

describe('CSV', () => {
  test('AC-33: a row for each item, and one for a scope without any', () => {
    const shop = 'Shop,"They asked for everything, twice"';
    // Excel would make a date of June 12, so it has an apostrophe in front.
    expect(csv(ONLINE, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Online ordering,,1,Order and pay on the website,In,Most customers ask for it,Head of sales,,,,,,1',
      'Online ordering,,2,Refunds in the app,Out,The stores do them,Head of sales,Store managers,,,,,1',
      'Online ordering,,3,Delivery on Sundays,Out for now,No drivers until fall,Head of delivery,Customer service,,,,,1',
      "Online ordering,,4,Gift cards,Undecided,We don't know the cost yet,Head of sales,,'June 12,,,,1",
      `${shop},1,Refunds,In,,Head of sales,,,,,Choose one side,2`,
      `${shop},2,the refunds.,Out,The stores do them,,,,"Only in the app, for now",On two sides,Choose one side,2`,
      `${shop},3,Refunds,Out for now,,,,,,On two sides,Choose one side,2`,
      'Empty,,,,,,,,,,,Add an item,3',
      '',
    ]);
  });

  test('AC-37: what goes out comes back, also with the same title', () => {
    const scopes = [ONLINE, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...scopes));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Online ordering', 'Ready'],
      ['Shop', 'Choose one side'],
      ['Shop', 'Name every item'],
      ['Empty', 'Add an item'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      scopes.map(partsOf),
    );
    expect(found[0].detail).toBe('4 items.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R16: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,What it is,Scope\nOn two sides,Ready,Refunds,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe("Say if it's in or out");
    expect(partsOf(found[0].value)).toEqual(
      partsOf(scopeOf('Shop', [{ thing: 'Refunds' }])),
    );
  });

  test('R16: a row without text is an empty scope, or an empty item with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `scope,row,found\nShop,${row},On two sides\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 items.',
      status: 'Add an item',
    });
    expect(read('1')).toMatchObject({
      detail: '1 item.',
      status: 'Name every item',
    });
  });

  test.each([
    ['In', 'in'],
    ['OUT', 'out'],
    [' out FOR now ', 'later'],
    ['undecided', 'open'],
    ['Later', 'later'],
    ['OPEN', 'open'],
    ['', ''],
  ])('R16: in or out, %j is read as "%s"', (typed, value) => {
    const { found } = fromCsv(sheet, `scope,row,in or out\nShop,1,${typed}\n`);
    expect(found[0].value.items[0].side).toBe(value);
  });

  test('R16: another word is a problem, with what it can be', () => {
    expect(
      fromCsv(sheet, 'scope,in or out\nShop,out\nShop,outside\n').found,
    ).toEqual([
      {
        title: 'Shop',
        problem:
          'Row 3: "outside" is not known for "In or out". It can be "In", "Out", "Out for now" or "Undecided".',
      },
    ]);
  });

  test('R16: the reason that nothing is out cannot differ from row to row', () => {
    const read = (second) =>
      fromCsv(
        sheet,
        `scope,why nothing is out,what it is\nShop,Small,One\nShop,${second},Two\n`,
      ).found[0];
    expect(read('Small').value).toMatchObject({
      all: 'Small',
      items: [{ thing: 'One' }, { thing: 'Two' }],
    });
    expect(read('Large')).toEqual({
      title: 'Shop',
      problem:
        'Rows 2 and 3 have the same title, but "why nothing is out" is different.',
    });
  });

  test.each([
    ['why nothing is out', '"Why nothing is out"', 200],
    ['what it is', 'Row 2: "What it is"', 200],
    ['why', 'Row 2: "Why"', 200],
    ['who agreed', 'Row 2: "Who agreed"', 80],
    ['who was told', 'Row 2: "Who was told"', 80],
    ['decide by', 'Row 2: "Decide by"', 40],
    ['keep it because', 'Row 2: "Keep it because"', 200],
  ])('R16: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `scope,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R16: 100 items fit, and 101 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `scope,what it is\n${'Shop,One\n'.repeat(number)}`)
        .found[0];
    expect(read(100).value.items).toHaveLength(100);
    expect(read(101)).toEqual({
      title: 'Shop',
      problem: 'There are 101 items. The limit is 100.',
    });
  });
});

describe('Markdown', () => {
  test('AC-32, AC-38: is the layout of the spec, and comes back', () => {
    const text = `## Online ordering

| What it is | In or out | Why | Who agreed | Who was told | Decide by | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Order and pay on the website | In | Most customers ask for it | Head of sales |  |  |  |  |
| Refunds in the app | Out | The stores do them | Head of sales | Store managers |  |  |  |
| Delivery on Sundays | Out for now | No drivers until fall | Head of delivery | Customer service |  |  |  |
| Gift cards | Undecided | We don't know the cost yet | Head of sales |  | June 12 |  |  |
`;
    expect(toMarkdown(sheet, ONLINE)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(ONLINE));
  });

  test('an empty scope says "No items yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo items yet.\n');
    const { found } = fromText(sheet, text);
    expect(found[0].status).toBe('Add an item');
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test('says what was found, also with a reason', () => {
    expect(toMarkdown(sheet, flagged)).toBe(`## Shop

- **Why nothing is out:** They asked for everything, twice

| What it is | In or out | Why | Who agreed | Who was told | Decide by | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Refunds | In |  | Head of sales |  |  |  |  |
| the refunds. | Out | The stores do them |  |  |  | Only in the app, for now | On two sides |
| Refunds | Out for now |  |  |  |  |  | On two sides |
`);
  });

  test.each([
    ['odd text', odd],
    ['an unfinished scope', flagged],
  ])('AC-38: %s comes back as it was', (_, scope) => {
    const { found } = fromText(sheet, toMarkdown(sheet, scope));
    expect(partsOf(found[0].value)).toEqual(partsOf(scope));
  });
});

describe('R14: adding several at once', () => {
  // ONLINE has 4 items already.
  const add = (text) => {
    let count = 0;
    return addSeveral(sheet, ONLINE, 'items', text, () => `new${(count += 1)}`);
  };
  const added = (text) => add(text).item.items.slice(4);
  const names = (text) => added(text).map(({ thing }) => thing);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'Print\tout FOR now\tNo paper\tSales\tStores\tJune 1\tWe know\nOnly this\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        thing: 'Print',
        side: 'later',
        why: 'No paper',
        who: 'Sales',
        told: 'Stores',
        by: 'June 1',
        keep: 'We know',
      },
      newRow(sheet, 'items', 'new2', { thing: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(names(text)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const text = 'what it is\tIN or out\nOne\n';
    expect(names(text)).toEqual(['One']);
    expect(add(text).message).toBe(
      'Added 1 item. The line with the headings was left out.',
    );
    expect(names('What it is\nOne\n')).toEqual(['What it is', 'One']);
  });

  test.each([
    [
      'text that is too long',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "What it is" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'another word for the side',
      'Good\nPrint\toutside',
      'Line 2: "outside" is not known for "In or out". It can be "In", "Out", "Out for now" or "Undecided". Nothing was added.',
    ],
    [
      'an eighth cell',
      'Good\nPrint\t\t\t\t\t\t\tmore',
      'Line 2: There are more than 7 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 100 items fit, and one more does not', () => {
    // 4 are there already: 4 + 96 = 100.
    expect(add('Some\n'.repeat(96)).item.items).toHaveLength(100);
    expect(add('Some\n'.repeat(97))).toEqual({
      problem:
        'That would make 101 items. The limit is 100. Nothing was added.',
    });
  });
});

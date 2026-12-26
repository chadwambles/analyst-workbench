import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const mapOf = (title, rows) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  steps: rows.map((row, index) =>
    newRow(sheet, 'steps', `${title}-${index}`, row),
  ),
});
const csv = (...maps) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { maps, selectedId: null }));
// A map without its ids and its date, which an import makes new.
const partsOf = (map) => ({
  ...map,
  id: '',
  updatedAt: '',
  steps: map.steps.map((step) => ({ ...step, id: '' })),
});
const HEADER =
  "map,row,name,what it is,gets its numbers from,what happens here,who owns it,how it's updated,keep it because,found,missing,map number";

// The example under "Exports" in the spec.
const MONTHLY = mapOf('Monthly sales report', [
  {
    name: 'Cash register',
    kind: 'source',
    who: 'Store managers',
    way: 'auto',
  },
  {
    name: 'Store list',
    kind: 'source',
    does: 'Says which region a store is in',
    who: 'Sales team',
    way: 'hand',
    keep: 'Two people check it on the first of the month',
  },
  {
    name: 'Sales by store',
    kind: 'step',
    from: 'Cash register, Store list',
    does: "Adds up each day's sales",
    who: 'Data team',
    way: 'auto',
  },
  {
    name: 'Monthly sales report',
    kind: 'report',
    from: 'Sales by store',
    does: 'One page for each region',
    who: 'Finance',
    way: 'auto',
  },
]);
// Every report needs Prices and Rates, and only the first is flagged.
const shared = mapOf('Shop', [
  { name: 'Prices', kind: 'source', who: 'Sales', way: 'auto' },
  { name: 'Rates', kind: 'source', who: 'Sales', way: 'auto' },
  {
    name: 'A',
    kind: 'report',
    from: 'Prices, Rates',
    who: 'Sales',
    way: 'auto',
  },
  {
    name: 'B',
    kind: 'report',
    from: 'Rates; Prices',
    who: 'Sales',
    way: 'auto',
  },
]);
// Both reports need Prices, but nothing is said of that while a loop is open.
const flagged = mapOf('Shop', [
  { name: 'Prices', kind: 'step', from: 'Rates', who: 'Sales', way: 'auto' },
  { name: 'Rates', kind: 'step', from: 'Prices', who: 'Sales', way: 'auto' },
  { name: 'A', kind: 'report', from: 'Prices', who: 'nobody', way: 'hand' },
  {
    name: 'B',
    kind: 'report',
    from: 'Prices, Old list, Unknown',
    who: 'Sales',
    way: 'auto',
    keep: 'It stops in May, "for good"',
  },
  { name: 'New' },
]);
const odd = mapOf('Shop', [
  { name: '=1+1, "all"', from: '+3', does: '-5', who: '@home', keep: '1.10' },
  { name: "'quoted", does: 'Le caf\u00e9 \u{1F680} | x', who: '007' },
  {
    name: 'x'.repeat(80),
    from: 'y'.repeat(300),
    does: 'z'.repeat(200),
    who: 'x'.repeat(80),
    keep: 'y'.repeat(200),
  },
  { kind: 'report' },
  {},
]);
const empty = mapOf('Empty', []);

describe('CSV', () => {
  test('AC-36: a row for each step, and one for a map without any', () => {
    expect(csv(MONTHLY, shared, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Monthly sales report,1,Cash register,Source,,,Store managers,By itself,,,,1',
      'Monthly sales report,2,Store list,Source,,Says which region a store is in,Sales team,By hand,Two people check it on the first of the month,By hand,,1',
      'Monthly sales report,3,Sales by store,In between,"Cash register, Store list",Adds up each day\'s sales,Data team,By itself,,,,1',
      'Monthly sales report,4,Monthly sales report,Report,Sales by store,One page for each region,Finance,By itself,,,,1',
      'Shop,1,Prices,Source,,,Sales,By itself,,Every report depends on it,Plan for the step every report needs,2',
      'Shop,2,Rates,Source,,,Sales,By itself,,,Plan for the step every report needs,2',
      'Shop,3,A,Report,"Prices, Rates",,Sales,By itself,,,Plan for the step every report needs,2',
      'Shop,4,B,Report,Rates; Prices,,Sales,By itself,,,Plan for the step every report needs,2',
      'Shop,1,Prices,In between,Rates,,Sales,By itself,,Loop,Say what each step is,3',
      'Shop,2,Rates,In between,Prices,,Sales,By itself,,Loop,Say what each step is,3',
      'Shop,3,A,Report,Prices,,nobody,By hand,,No owner; By hand,Say what each step is,3',
      'Shop,4,B,Report,"Prices, Old list, Unknown",,Sales,By itself,"It stops in May, ""for good""",Missing step; Unknown source,Say what each step is,3',
      'Shop,5,New,,,,,,,,Say what each step is,3',
      'Empty,,,,,,,,,,Add a step,4',
      '',
    ]);
  });

  test('AC-40: what goes out comes back, also with the same title', () => {
    const maps = [MONTHLY, shared, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...maps));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Monthly sales report', 'Ready'],
      ['Shop', 'Plan for the step every report needs'],
      ['Shop', 'Say what each step is'],
      ['Shop', 'Name every step'],
      ['Empty', 'Add a step'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(maps.map(partsOf));
    expect(found[0].detail).toBe('4 steps.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R16: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,Name,Map\nBy hand,Ready,Prices,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say what each step is');
    expect(partsOf(found[0].value)).toEqual(
      partsOf(mapOf('Shop', [{ name: 'Prices' }])),
    );
  });

  test('R16: a row without text is an empty map, or an empty step with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `map,row,found\nShop,${row},By hand\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 steps.',
      status: 'Add a step',
    });
    expect(read('1')).toMatchObject({
      detail: '1 step.',
      status: 'Name every step',
    });
  });

  test.each([
    ['what it is', 'kind', 'Source', 'source'],
    ['what it is', 'kind', ' in BETWEEN ', 'step'],
    ['what it is', 'kind', 'Step', 'step'],
    ['what it is', 'kind', 'REPORT', 'report'],
    ['what it is', 'kind', '', ''],
    ["how it's updated", 'way', 'by itself', 'auto'],
    ["how it's updated", 'way', 'Auto', 'auto'],
    ["how it's updated", 'way', 'automatic', 'auto'],
    ["how it's updated", 'way', 'BY HAND', 'hand'],
    ["how it's updated", 'way', 'hand', 'hand'],
    ["how it's updated", 'way', 'Manual', 'hand'],
    ["how it's updated", 'way', '', ''],
  ])(
    'R16: under "%s", %s: %j is read as "%s"',
    (column, part, typed, value) => {
      const { found } = fromCsv(sheet, `map,row,${column}\nShop,1,${typed}\n`);
      expect(found[0].value.steps[0][part]).toBe(value);
    },
  );

  test.each([
    [
      'what it is',
      'table',
      'Row 3: "table" is not known for "What it is". It can be "Source", "In between" or "Report".',
    ],
    [
      "how it's updated",
      'daily',
      'Row 3: "daily" is not known for "How it\'s updated". It can be "By itself" or "By hand".',
    ],
  ])('R16: another word under "%s" is a problem', (column, word, problem) => {
    expect(
      fromCsv(sheet, `map,name,${column}\nShop,One,\nShop,Two,${word}\n`).found,
    ).toEqual([{ title: 'Shop', problem }]);
  });

  test.each([
    ['name', 'Name', 80],
    ['gets its numbers from', 'Gets its numbers from', 300],
    ['what happens here', 'What happens here', 200],
    ['who owns it', 'Who owns it', 80],
    ['keep it because', 'Keep it because', 200],
  ])('R16: "%s" has a limit, and is never cut', (column, label, limit) => {
    const read = (length) =>
      fromCsv(sheet, `map,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `Row 2: "${label}" is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R16: 60 steps fit, and 61 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `map,name\n${'Shop,One\n'.repeat(number)}`).found[0];
    expect(read(60).value.steps).toHaveLength(60);
    expect(read(61)).toEqual({
      title: 'Shop',
      problem: 'There are 61 steps. The limit is 60.',
    });
  });
});

describe('Markdown', () => {
  test('AC-35, AC-41: is the layout of the spec, and comes back', () => {
    const text = `## Monthly sales report

| Name | What it is | Gets its numbers from | What happens here | Who owns it | How it's updated | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cash register | Source |  |  | Store managers | By itself |  |  |
| Store list | Source |  | Says which region a store is in | Sales team | By hand | Two people check it on the first of the month | By hand |
| Sales by store | In between | Cash register, Store list | Adds up each day's sales | Data team | By itself |  |  |
| Monthly sales report | Report | Sales by store | One page for each region | Finance | By itself |  |  |
`;
    expect(toMarkdown(sheet, MONTHLY)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(MONTHLY));
  });

  test('an empty map says "No steps yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo steps yet.\n');
    const { found } = fromText(sheet, text);
    expect(found[0].status).toBe('Add a step');
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test.each([
    ['odd text', odd],
    ['an unfinished map', flagged],
  ])('AC-41: %s comes back as it was', (_, map) => {
    const { found } = fromText(sheet, toMarkdown(sheet, map));
    expect(partsOf(found[0].value)).toEqual(partsOf(map));
  });
});

describe('R14: adding several at once', () => {
  // MONTHLY has 4 steps already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      MONTHLY,
      'steps',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.steps.slice(4);
  const names = (text) => added(text).map(({ name }) => name);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'Prices\tin BETWEEN\tCash register, Rates\tAdds tax\tSales\tby hand\tWe know\nOnly this\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        name: 'Prices',
        kind: 'step',
        from: 'Cash register, Rates',
        does: 'Adds tax',
        who: 'Sales',
        way: 'hand',
        keep: 'We know',
      },
      newRow(sheet, 'steps', 'new2', { name: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(names(text)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const text = 'name\tWHAT it is\nOne\n';
    expect(names(text)).toEqual(['One']);
    expect(add(text).message).toBe(
      'Added 1 step. The line with the headings was left out.',
    );
    expect(names('Name\nOne\n')).toEqual(['Name', 'One']);
  });

  test.each([
    [
      'text that is too long',
      `Good\n${'x'.repeat(81)}`,
      'Line 2: "Name" is 81 characters. The limit is 80. Nothing was added.',
    ],
    [
      'another word for what it is',
      'Good\nPrices\ttable',
      'Line 2: "table" is not known for "What it is". It can be "Source", "In between" or "Report". Nothing was added.',
    ],
    [
      'an eighth cell',
      'Good\nPrices\t\t\t\t\t\t\tmore',
      'Line 2: There are more than 7 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 60 steps fit, and one more does not', () => {
    // 4 are there already: 4 + 56 = 60.
    expect(add('Some\n'.repeat(56)).item.steps).toHaveLength(60);
    expect(add('Some\n'.repeat(57))).toEqual({
      problem: 'That would make 61 steps. The limit is 60. Nothing was added.',
    });
  });
});

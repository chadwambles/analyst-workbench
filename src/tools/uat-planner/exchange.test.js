import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const planOf = (title, rows, fields = {}) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  ...fields,
  areas: rows.map((row, index) =>
    newRow(sheet, 'areas', `${title}-${index}`, row),
  ),
});
const csv = (...plans) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { plans, selectedId: null }));
// A test plan without its ids and its date, which an import makes new.
const partsOf = (plan) => ({
  ...plan,
  id: '',
  updatedAt: '',
  areas: plan.areas.map((area) => ({ ...area, id: '' })),
});
const HEADER =
  'test plan,test days,hours a day,when we are done,who signs off,why it still fits,row,what gets tested,who tests it,who the tester is,when,test data,tests,minutes for one test,keep it because,found,missing,test plan number';

// The example under "Exports" in the spec.
const CHECKOUT = planOf(
  'New checkout in the stores',
  [
    {
      area: 'Sell with cash and card',
      who: 'Cashier',
      link: 'user',
      day: 'Monday and Tuesday',
      data: 'A test card, and $100 in coins and bills',
      tests: '20',
      minutes: '10',
    },
    {
      area: 'Refund an order',
      who: 'Cashier',
      link: 'user',
      day: 'Wednesday',
      data: 'Ten orders from last week',
      tests: '12',
      minutes: '15',
    },
    {
      area: 'Close the day',
      who: 'Shift lead',
      link: 'user',
      day: 'Thursday evening',
      data: 'A full day of test sales',
      tests: '2',
      minutes: '45',
    },
  ],
  {
    days: '4',
    hours: '2',
    done: 'Every test is done, and no open problem stops a sale',
    signer: 'Store manager',
  },
);
const flagged = planOf(
  'Shop',
  [
    {
      area: 'Refund an order',
      who: 'Developer',
      link: 'built',
      keep: 'Only for the first day',
    },
    { area: 'Close the day', who: 'Consultant', link: 'other' },
  ],
  { hours: '2.5', tight: 'They stay late, twice' },
);
const odd = planOf(
  'Shop',
  [
    { area: '=1+1, "all"', who: '+3', day: '-5', data: '@home', tests: '-1' },
    { area: "'quoted", who: 'Le caf\u00e9 \u{1F680} | x', data: '007' },
    { area: 'x'.repeat(80), data: 'y'.repeat(200), minutes: '1.10' },
    { tests: '2.5', minutes: 'ten' },
    { link: 'other' },
    {},
  ],
  { days: '007', hours: '1,5', done: '=2+2, "first"', signer: '@ann' },
);
const empty = planOf('Empty', []);

describe('CSV', () => {
  test('AC-35: a row for each area, and one for a test plan without any', () => {
    const checkout =
      'New checkout in the stores,4,2,"Every test is done, and no open problem stops a sale",Store manager,';
    const shop = 'Shop,,2.5,,,"They stay late, twice"';
    expect(csv(CHECKOUT, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `${checkout},1,Sell with cash and card,Cashier,Will use it at work,Monday and Tuesday,"A test card, and $100 in coins and bills",20,10,,,,1`,
      `${checkout},2,Refund an order,Cashier,Will use it at work,Wednesday,Ten orders from last week,12,15,,,,1`,
      `${checkout},3,Close the day,Shift lead,Will use it at work,Thursday evening,A full day of test sales,2,45,,,,1`,
      `${shop},1,Refund an order,Developer,Helped build it,,,,,Only for the first day,Helped build it,Find a real user,2`,
      `${shop},2,Close the day,Consultant,Someone else,,,,,,No real user,Find a real user,2`,
      'Empty,,,,,,,,,,,,,,,,Add an area,3',
      '',
    ]);
  });

  test('AC-39: what goes out comes back, also with the same title', () => {
    const plans = [CHECKOUT, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...plans));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['New checkout in the stores', 'Ready'],
      ['Shop', 'Find a real user'],
      ['Shop', 'Name every area'],
      ['Empty', 'Add an area'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      plans.map(partsOf),
    );
    expect(found[0].detail).toBe('3 areas.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R15: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,What gets tested,Test plan\nNo real user,Ready,Pay,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say who tests it');
    expect(partsOf(found[0].value)).toEqual(
      partsOf(planOf('Shop', [{ area: 'Pay' }])),
    );
  });

  test('R15: a row without an area is an empty test plan, or an empty area with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `test plan,row,found\nShop,${row},No real user\n`)
        .found[0];
    expect(read('')).toMatchObject({
      detail: '0 areas.',
      status: 'Add an area',
    });
    expect(read('1')).toMatchObject({
      detail: '1 area.',
      status: 'Name every area',
    });
  });

  test.each([
    ['Will use it at work', 'user'],
    [' will USE it at work ', 'user'],
    ['HELPED build it', 'built'],
    ['someone else', 'other'],
    ['user', 'user'],
    ['Built', 'built'],
    ['OTHER', 'other'],
    ['', ''],
  ])('R15: who the tester is, %j is read as "%s"', (typed, value) => {
    const { found } = fromCsv(
      sheet,
      `test plan,row,who the tester is\nShop,1,${typed}\n`,
    );
    expect(found[0].value.areas[0].link).toBe(value);
  });

  test('R15: another word is a problem, with what it can be', () => {
    expect(
      fromCsv(sheet, 'test plan,who the tester is\nShop,user\nShop,users\n')
        .found,
    ).toEqual([
      {
        title: 'Shop',
        problem:
          'Row 3: "users" is not known for "Who the tester is". It can be "Will use it at work", "Helped build it" or "Someone else".',
      },
    ]);
  });

  test('R15: a number that is not good comes in as it is', () => {
    const { value, status } = fromCsv(
      sheet,
      'test plan,test days,hours a day,what gets tested,who tests it,who the tester is,when,test data,tests,minutes for one test\nShop,0,13,Pay,Cashier,user,Monday,Cash,ten,481\n',
    ).found[0];
    expect(status).toBe('Say how many tests');
    expect(value).toMatchObject({
      days: '0',
      hours: '13',
      areas: [{ tests: 'ten', minutes: '481' }],
    });
  });

  test('R15: the parts above the areas cannot differ from row to row', () => {
    const read = (second) =>
      fromCsv(
        sheet,
        `test plan,test days,what gets tested\nShop,4,One\nShop,${second},Two\n`,
      ).found[0];
    expect(read('4').value.areas).toHaveLength(2);
    expect(read('5')).toEqual({
      title: 'Shop',
      problem:
        'Rows 2 and 3 have the same title, but "test days" is different.',
    });
  });

  test.each([
    ['test days', '"Test days"', 6],
    ['hours a day', '"Hours a day"', 6],
    ['when we are done', '"When we are done"', 200],
    ['who signs off', '"Who signs off"', 80],
    ['why it still fits', '"Why it still fits"', 200],
    ['what gets tested', 'Row 2: "What gets tested"', 80],
    ['who tests it', 'Row 2: "Who tests it"', 80],
    ['when', 'Row 2: "When"', 80],
    ['test data', 'Row 2: "Test data"', 200],
    ['tests', 'Row 2: "Tests"', 6],
    ['minutes for one test', 'Row 2: "Minutes for one test"', 6],
    ['keep it because', 'Row 2: "Keep it because"', 200],
  ])('R15: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `test plan,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R15: 100 areas fit, and 101 do not', () => {
    const read = (number) =>
      fromCsv(
        sheet,
        `test plan,what gets tested\n${'Shop,One\n'.repeat(number)}`,
      ).found[0];
    expect(read(100).value.areas).toHaveLength(100);
    expect(read(101)).toEqual({
      title: 'Shop',
      problem: 'There are 101 areas. The limit is 100.',
    });
  });
});

describe('Markdown', () => {
  test('AC-34, AC-40: is the layout of the spec, and comes back', () => {
    const text = `## New checkout in the stores

- **Test days:** 4
- **Hours a day:** 2
- **When we are done:** Every test is done, and no open problem stops a sale
- **Who signs off:** Store manager

| What gets tested | Who tests it | Who the tester is | When | Test data | Tests | Minutes for one test | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sell with cash and card | Cashier | Will use it at work | Monday and Tuesday | A test card, and $100 in coins and bills | 20 | 10 |  |  |
| Refund an order | Cashier | Will use it at work | Wednesday | Ten orders from last week | 12 | 15 |  |  |
| Close the day | Shift lead | Will use it at work | Thursday evening | A full day of test sales | 2 | 45 |  |  |
`;
    expect(toMarkdown(sheet, CHECKOUT)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(CHECKOUT));
  });

  test('an empty test plan says "No areas yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo areas yet.\n');
    const { found } = fromText(sheet, text);
    expect(found[0].status).toBe('Add an area');
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test('says what was found, also with a reason', () => {
    expect(toMarkdown(sheet, flagged)).toBe(`## Shop

- **Hours a day:** 2.5
- **Why it still fits:** They stay late, twice

| What gets tested | Who tests it | Who the tester is | When | Test data | Tests | Minutes for one test | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Refund an order | Developer | Helped build it |  |  |  |  | Only for the first day | Helped build it |
| Close the day | Consultant | Someone else |  |  |  |  |  | No real user |
`);
  });

  test.each([
    ['odd text', odd],
    ['an unfinished test plan', flagged],
  ])('AC-40: %s comes back as it was', (_, plan) => {
    const { found } = fromText(sheet, toMarkdown(sheet, plan));
    expect(partsOf(found[0].value)).toEqual(partsOf(plan));
  });
});

describe('R13: adding several at once', () => {
  // CHECKOUT has 3 areas already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      CHECKOUT,
      'areas',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.areas.slice(3);
  const names = (text) => added(text).map(({ area }) => area);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'Pay\tCashier\tSOMEONE else\tDay 2\tCash\t12\t15\tWe know\nOnly this\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        area: 'Pay',
        who: 'Cashier',
        link: 'other',
        day: 'Day 2',
        data: 'Cash',
        tests: '12',
        minutes: '15',
        keep: 'We know',
      },
      newRow(sheet, 'areas', 'new2', { area: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(names(text)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const text = 'what gets tested\tWHO tests it\nOne\n';
    expect(names(text)).toEqual(['One']);
    expect(add(text).message).toBe(
      'Added 1 area. The line with the headings was left out.',
    );
    expect(names('What gets tested\nOne\n')).toEqual([
      'What gets tested',
      'One',
    ]);
  });

  test.each([
    [
      'a name that is too long',
      `Good\n${'x'.repeat(81)}`,
      'Line 2: "What gets tested" is 81 characters. The limit is 80. Nothing was added.',
    ],
    [
      'another word for who that is',
      'Good\nPay\tCashier\tusers',
      'Line 2: "users" is not known for "Who the tester is". It can be "Will use it at work", "Helped build it" or "Someone else". Nothing was added.',
    ],
    [
      'a ninth cell',
      'Good\nPay\t\t\t\t\t\t\t\tmore',
      'Line 2: There are more than 8 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 100 areas fit, and one more does not', () => {
    // 3 are there already: 3 + 97 = 100.
    expect(add('Some\n'.repeat(97)).item.areas).toHaveLength(100);
    expect(add('Some\n'.repeat(98))).toEqual({
      problem:
        'That would make 101 areas. The limit is 100. Nothing was added.',
    });
  });
});

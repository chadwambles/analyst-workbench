import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const reportOf = (title, fields, rows) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  ...fields,
  steps: rows.map((row, index) =>
    newRow(sheet, 'steps', `${title}-${index}`, row),
  ),
});
const csv = (...reports) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { reports, selectedId: null }));
// A report without its ids and its date, which an import makes new.
const partsOf = (report) => ({
  ...report,
  id: '',
  updatedAt: '',
  steps: report.steps.map((step) => ({ ...step, id: '' })),
});
const HEADER =
  'report,what happened,what you expected,where,version and device,how often,anything else,why it can stay as it is,row,step,keep it because,found,missing,report number';

// The example under "Exports" in the spec.
const PAYING = reportOf(
  'Order disappears after paying',
  {
    happened: 'The page shows "Error 500", and the order is not in my list',
    expected: 'The order shows at the top of my list',
    place: 'Checkout, step 2',
    version: 'Version 4.2, iPhone 13, Safari',
    often: 'always',
  },
  [
    { text: 'Put one mug in the cart' },
    { text: 'Choose "Pay later"' },
    { text: 'Press "Place order"' },
  ],
);
const flagged = reportOf(
  'Shop',
  {
    happened: "It doesn't work",
    often: 'once',
    reason: 'Nobody can say more',
  },
  [
    { text: 'Log in as usual, password: blue42' },
    { text: 'Press whatever', keep: 'Any button does it' },
  ],
);
const odd = reportOf(
  'Shop',
  {
    happened: '=1+1, "all"',
    expected: '+3',
    place: '-5',
    version: '@home',
    often: 'sometimes',
    extra: "'quoted",
    reason: '007',
  },
  [
    { text: 'Le caf\u00e9 \u{1F680} | x', keep: '1.10' },
    { text: 'x'.repeat(200), keep: 'y'.repeat(200) },
    { keep: '=SUM(A1)' },
    {},
  ],
);
const empty = reportOf('Empty', {}, []);

describe('CSV', () => {
  test('AC-36: a row for each step, and one for a report without any', () => {
    const paying =
      'Order disappears after paying,"The page shows ""Error 500"", and the order is not in my list",The order shows at the top of my list,"Checkout, step 2","Version 4.2, iPhone 13, Safari",Every time,,';
    const shop = "Shop,It doesn't work,,,,Only once,,Nobody can say more";
    expect(csv(PAYING, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `${paying},1,Put one mug in the cart,,,,1`,
      `${paying},2,"Choose ""Pay later""",,,,1`,
      `${paying},3,"Press ""Place order""",,,,1`,
      `${shop},1,"Log in as usual, password: blue42",,"Private detail: a password; Not clear: ""as usual""",Take out private details,2`,
      `${shop},2,Press whatever,Any button does it,"Not clear: ""whatever""",Take out private details,2`,
      'Empty,,,,,,,,,,,,Add a step,3',
      '',
    ]);
  });

  test('AC-40: what goes out comes back, also with the same title', () => {
    const reports = [PAYING, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...reports));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Order disappears after paying', 'Ready'],
      ['Shop', 'Take out private details'],
      ['Shop', 'Write every step'],
      ['Empty', 'Add a step'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      reports.map(partsOf),
    );
    expect(found[0].detail).toBe('3 steps.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R17: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,Step,Report\nNot clear,Ready,Press Save,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say what happened');
    expect(partsOf(found[0].value)).toEqual(
      partsOf(reportOf('Shop', {}, [{ text: 'Press Save' }])),
    );
  });

  test('R17: a row without a step is an empty report, or an empty step with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `report,row,found\nShop,${row},Not clear\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 steps.',
      status: 'Add a step',
    });
    expect(read('1')).toMatchObject({
      detail: '1 step.',
      status: 'Write every step',
    });
  });

  test.each([
    ['Every time', 'always'],
    [' every TIME ', 'always'],
    ['SOMETIMES', 'sometimes'],
    ['only once', 'once'],
    ['Always', 'always'],
    ['ONCE', 'once'],
    ['', ''],
  ])('R17: how often, %j is read as "%s"', (typed, value) => {
    const { found } = fromCsv(sheet, `report,how often\nShop,${typed}\n`);
    expect(found[0].value.often).toBe(value);
  });

  test('R17: another word is a problem, with what it can be', () => {
    expect(fromCsv(sheet, 'report,how often\nShop,daily\n').found).toEqual([
      {
        title: 'Shop',
        problem:
          '"daily" is not known for "How often". It can be "Every time", "Sometimes" or "Only once".',
      },
    ]);
  });

  test('R17: the parts above the steps cannot differ from row to row', () => {
    const read = (second) =>
      fromCsv(sheet, `report,where,step\nShop,Cart,One\nShop,${second},Two\n`)
        .found[0];
    expect(read('Cart').value.steps).toHaveLength(2);
    expect(read('Home')).toEqual({
      title: 'Shop',
      problem: 'Rows 2 and 3 have the same title, but "where" is different.',
    });
  });

  test.each([
    ['what happened', '"What happened"', 300],
    ['what you expected', '"What you expected"', 300],
    ['where', '"Where"', 200],
    ['version and device', '"Version and device"', 200],
    ['anything else', '"Anything else"', 300],
    ['why it can stay as it is', '"Why it can stay as it is"', 200],
    ['step', 'Row 2: "Step"', 200],
    ['keep it because', 'Row 2: "Keep it because"', 200],
  ])('R17: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `report,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R17: 50 steps fit, and 51 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `report,step\n${'Shop,One\n'.repeat(number)}`).found[0];
    expect(read(50).value.steps).toHaveLength(50);
    expect(read(51)).toEqual({
      title: 'Shop',
      problem: 'There are 51 steps. The limit is 50.',
    });
  });
});

describe('Markdown', () => {
  test('AC-35, AC-41: is the layout of the spec, and comes back', () => {
    const text = `## Order disappears after paying

- **What happened:** The page shows "Error 500", and the order is not in my list
- **What you expected:** The order shows at the top of my list
- **Where:** Checkout, step 2
- **Version and device:** Version 4.2, iPhone 13, Safari
- **How often:** Every time

| Step | Keep it because | Found |
| --- | --- | --- |
| Put one mug in the cart |  |  |
| Choose "Pay later" |  |  |
| Press "Place order" |  |  |
`;
    expect(toMarkdown(sheet, PAYING)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(PAYING));
  });

  test('an empty report says "No steps yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo steps yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add a step',
    });
  });

  test('says what was found, also with a reason', () => {
    expect(toMarkdown(sheet, flagged)).toBe(`## Shop

- **What happened:** It doesn't work
- **How often:** Only once
- **Why it can stay as it is:** Nobody can say more

| Step | Keep it because | Found |
| --- | --- | --- |
| Log in as usual, password: blue42 |  | Private detail: a password; Not clear: "as usual" |
| Press whatever | Any button does it | Not clear: "whatever" |
`);
  });

  test.each([
    ['odd text', odd],
    ['an unfinished report', flagged],
  ])('AC-41: %s comes back as it was', (_, report) => {
    const { found } = fromText(sheet, toMarkdown(sheet, report));
    expect(partsOf(found[0].value)).toEqual(partsOf(report));
  });
});

describe('R15: adding several at once', () => {
  // PAYING has 3 steps already.
  const add = (text) => {
    let count = 0;
    return addSeveral(sheet, PAYING, 'steps', text, () => `new${(count += 1)}`);
  };
  const added = (text) => add(text).item.steps.slice(3);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(added('Press Save\tAny page\nWait\n')).toEqual([
      { id: 'new1', text: 'Press Save', keep: 'Any page' },
      newRow(sheet, 'steps', 'new2', { text: 'Wait' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map((one) => one.text)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const { item, message } = add('step\tKEEP it because\nOne\n');
    expect(item.steps.slice(3).map((one) => one.text)).toEqual(['One']);
    expect(message).toBe(
      'Added 1 step. The line with the headings was left out.',
    );
    expect(added('Step\nOne\n').map((one) => one.text)).toEqual([
      'Step',
      'One',
    ]);
  });

  test.each([
    [
      'a step that is too long',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "Step" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'a third cell',
      'Good\nOne\t\tmore',
      'Line 2: There are more than 2 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 50 steps fit, and one more does not', () => {
    // 3 are there already: 3 + 47 = 50.
    expect(add('Some\n'.repeat(47)).item.steps).toHaveLength(50);
    expect(add('Some\n'.repeat(48))).toEqual({
      problem: 'That would make 51 steps. The limit is 50. Nothing was added.',
    });
  });
});

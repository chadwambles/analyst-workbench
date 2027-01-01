import { readFileSync } from 'node:fs';
import { fromText } from '../src/lib/sheet/in.js';
import { formulaOf, sheet, STATUS } from '../src/tools/column-fixer/logic.js';
import { expectOpen, LIVE } from './live.js';
import {
  callout,
  choice,
  chooseCsv,
  copied,
  extraWidth,
  field,
  opened,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/column-fixer.md has a test here or in the tool's own folder.
// What works the same in every tool of this kind is checked by sheet.js. AC-27 is in
// formulas.office.js, which needs a real spreadsheet program.

const GOOD = readFileSync('src/tools/column-fixer/SKILL.md', 'utf8').match(
  /```\w*\n(## [\s\S]*?\n)```/,
)[1];
// The tool puts its formula between the choices and the table.
const FORMULA = formulaOf(fromText(sheet, GOOD).found[0].value);
const WHOLE = GOOD.replace(
  '\n| Left because',
  () => `\n1. The formula: \`${FORMULA}\`\n\n| Left because`,
);
const reason = (id, words, count) => ({ id, reason: words, count });

const tool = toolFor(sheet, {
  id: 'column-fixer',
  titleLabel: 'Name of the column',
  status: STATUS.paste,
  statuses: Object.values(STATUS),
  main: 'keep',
  more: {
    kind: 'date',
    order: 'dmy',
    orderFrom: 'proof',
    total: '3',
    clean: '2',
    left: '1',
    forms: 'dm.4.:2 +s',
    reasons: [reason('own', "Doesn't exist", '1')],
  },
  filled: 'Dates',
  cell: (page) => field(page, 'Leave them because'),
  async unfold(page) {
    const button = page.getByRole('button', { name: /^The column$/ });
    if ((await button.getAttribute('aria-expanded')) === 'false')
      await button.click();
  },
  good: { title: 'Order dates from the old system', text: WHOLE },
  csv: {
    name: 'columns.csv',
    header:
      'name,for,kind,first,decimals,how we know,two-digit years,first cell,left because,how many,leave them because,numbers such as 45000,ways of writing,uses ;,values,clean,left,missing,column number',
    items: [
      {
        title: 'Dates, all',
        kind: 'date',
        order: 'dmy',
        orderFrom: 'proof',
        keep: '=Fine, "cancelled"',
        total: '9',
        clean: '6',
        left: '3',
        reasons: [
          reason('a', "Doesn't exist", '2'),
          reason('b', 'Has letters in it', '1'),
        ],
      },
      {
        title: 'Prices',
        kind: 'number',
        order: '',
        orderFrom: '',
        mark: 'comma',
        markFrom: 'answer',
        total: '',
        clean: '',
        left: '',
        forms: '',
        reasons: [],
      },
    ],
    lines: [
      `Nothing in it,Excel,Dates,Day,,Proof,,A2,Doesn't exist,'1,,,dm.4.:2 +s,,3,2,1,Look at what is left,1`,
      `"Dates, all",Excel,Dates,Day,,Proof,,A2,Doesn't exist,'2,"'=Fine, ""cancelled""",,dm.4.:2 +s,,9,6,3,,2`,
      `"Dates, all",Excel,Dates,Day,,Proof,,A2,Has letters in it,'1,"'=Fine, ""cancelled""",,dm.4.:2 +s,,9,6,3,,2`,
      'Prices,Excel,Numbers,,Comma,Answer,,A2,,,,,,,,,,,3',
    ],
  },
  skill: 'fix-dates-and-numbers',
  mustSay: [
    'Never guess between day and month, or between a comma for thousands and a comma for decimals',
    'Name the value that proves it, or ask once',
    'Leave IDs as text: a number with zeros in front',
    'more than 15 digits',
    'Say how many values were left',
  ],
  example: { title: 'Order dates from the old system', detail: '2 reasons.' },
  stops: () => [
    'The column',
    'Paste the values',
    'These are',
    'Years of two digits',
    'What was found',
    'Left as they are',
    'Leave them because',
    'The clean values',
    'Paste them here again',
    'The formula',
    'For',
    'First cell',
    'Copy the formula',
    'Excel 2013 or newer',
    'My sheet uses ;',
  ],
  heading: 'Is 3/4/2027 March or April?',
  text: 'Paste a column of dates or numbers. The tool looks for a value that proves how they are written, and asks when there is none. You get clean values, and a formula that does the same in your sheet. Your values are never saved.',
  samples: 12,
});
const { check } = tool;

const part = (page, name) => page.getByRole('region', { name, exact: true });
const column = (page) => part(page, 'The column');
const found = (page) => part(page, 'What was found');
const foundHeading = (page) =>
  page.getByRole('button', { name: 'What was found', exact: true });
const left = (page) => part(page, 'Left as they are');
const clean = (page) => part(page, 'The clean values');
const formula = (page) => part(page, 'The formula');
const code = (page) => formula(page).locator('pre');
const box = (page) =>
  page.getByLabel('Paste the column here, one value on each line');
const ask = (page) => page.locator('[data-field-id$="-ask"]');
const go = (page) => callout(page).getByRole('button');
const cells = async (page) =>
  (await found(page).getByRole('row').allInnerTexts()).slice(1).map((row) =>
    row
      .split('\t')
      .map((cell) => cell.trim())
      .join('|'),
  );
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
async function expectStatus(page, words) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${words}`]);
  await tool.open(page, 'Mine');
}

// A visitor pastes. Typing a long text makes Chrome slow.
const paste = (page, text) =>
  box(page).evaluate((own, words) => {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    // Firefox leaves the text out of a ClipboardEvent that a page makes.
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: () => words },
    });
    own.dispatchEvent(event);
  }, text);
async function start(page, ...values) {
  await page.goto('/tools/column-fixer');
  await press(page, 'Start your first column');
  await field(page, 'Name of the column').fill('Mine');
  if (values.length > 0) await paste(page, values.join('\n'));
}
const saved = (page) =>
  page.evaluate(() => localStorage.getItem('aw:column-fixer:v1'));

test('AC-1: the first column is made, open, and ready for its title', ({
  page,
}) => check.first(page));
test('AC-2: a new column goes to the top', ({ page }) => check.newOnTop(page));
test('AC-3: a deleted column comes back in its place', ({ page }) =>
  check.deleteItem(page));
test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));
test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: 10,000 values show within a second, and empty lines keep their place', async ({
  page,
}) => {
  await start(page);
  const values = Array.from({ length: 10_000 }, (_, at) =>
    at === 4 ? '' : `${(at % 28) + 1}/${(at % 12) + 1}/2027`,
  );
  const took = await page.evaluate(
    ([label, text]) =>
      new Promise((resolve) => {
        const own = document.querySelector(label);
        const event = new Event('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'clipboardData', {
          value: { getData: () => text },
        });
        const from = performance.now();
        own.dispatchEvent(event);
        requestAnimationFrame(() => resolve(performance.now() - from));
      }),
    ['textarea[data-field-id$="-values"]', values.join('\n')],
  );
  await expect(column(page)).toContainText('9,999 values, with 1 empty line.');
  // One second on a computer at work. The ones at GitHub are slower.
  expect(took).toBeLessThan(process.env.CI ? 3000 : 1000);
  await expect(found(page).getByRole('row')).toHaveCount(51);
  await press(page, 'Show 5,000 of the 9,999 values');
  await expect(found(page).getByRole('row')).toHaveCount(5001);
  await press(page, 'Show all 9,999 values');
  await expect(found(page).getByRole('row')).toHaveCount(10_000);
  await expect(found(page).getByRole('row').last()).toContainText('10,000');
});

test('AC-7: too many values or two columns are not read, and a line says why', async ({
  page,
}) => {
  await start(page);
  await paste(page, Array(10_001).fill('1').join('\n'));
  await expect(column(page).getByRole('alert')).toContainText('10,000 fit');
  await expect(box(page)).toBeVisible();
  await paste(page, '1\t2\n3\t4');
  await expect(column(page).getByRole('alert')).toHaveText(
    "That's more than one column. Paste one at a time.",
  );
  await paste(page, `1\n${'9'.repeat(101)}`);
  await expect(column(page).getByRole('alert')).toContainText('Line 2');
  // A heading alone has nothing to read.
  await paste(page, 'Order date');
  await expect(column(page).getByRole('alert')).toHaveText(
    'There is no date or number in it, so nothing was read.',
  );
  await expectStatus(page, STATUS.paste);
});

test('AC-8: a refresh keeps the choices, the counts and the formula, and no value', async ({
  page,
}) => {
  await start(page, '3/4/2027', '14/3/2027', 'cancelled');
  await choice(page, 'These are').selectOption('date');
  await expectCounts(page, ['3 values', '2 clean', '1 left']);
  const before = await code(page).textContent();
  await expect(column(page)).toContainText(
    'Your values are never saved. They are gone when you close or refresh the page. Only your choices, the counts and the ways of writing are kept, such as with € in front.',
  );
  await page.waitForTimeout(700);
  const text = await saved(page);
  for (const value of ['3/4/2027', '14/3/2027', 'cancelled'])
    expect(text).not.toContain(value);
  await page.reload();
  await expect(field(page, 'Name of the column')).toHaveValue('Mine');
  await expectCounts(page, ['3 values', '2 clean', '1 left']);
  await expect(code(page)).toHaveText(before);
  await expect(found(page)).toContainText(
    'The day comes first. A value in the column proved it.',
  );
  await expect(clean(page)).toContainText(
    'Paste the column again to copy the clean values.',
  );
});

test('AC-9: one value proves the order for all, and is named', async ({
  page,
}) => {
  await start(page, '3/4/2027', '14/3/2027');
  await expect(found(page)).toContainText(
    '14/3/2027 on line 2 proves that the day comes first.',
  );
  expect(await cells(page)).toEqual([
    '1|3/4/2027|2027-04-03',
    '2|14/3/2027|2027-03-14',
  ]);
  await expect(ask(page)).toHaveCount(0);
  await expect(callout(page)).toHaveCount(0);
});

test('AC-10: without proof nothing changes until the answer, and it asks once', async ({
  page,
}) => {
  await start(page, '3/4/2027', '5/6/2027');
  await expect(ask(page)).toBeFocused();
  await expect(ask(page)).toContainText('Is 3/4/2027 March 4 or April 3?');
  expect(await cells(page)).toEqual([
    '1|3/4/2027|2027-03-04 or 2027-04-03',
    '2|5/6/2027|2027-05-06 or 2027-06-05',
  ]);
  await expectCounts(page, ['2 values', '0 clean', '2 left']);
  await ask(page).getByRole('button', { name: 'April 3' }).click();
  await expect(ask(page)).toHaveCount(0);
  await expect(choice(page, 'What comes first')).toBeFocused();
  await expect(found(page)).toContainText('The day comes first. You said so.');
  expect(await cells(page)).toEqual([
    '1|3/4/2027|2027-04-03',
    '2|5/6/2027|2027-06-05',
  ]);
  await choice(page, 'What comes first').selectOption('mdy');
  expect(await cells(page)).toEqual([
    '1|3/4/2027|2027-03-04',
    '2|5/6/2027|2027-05-06',
  ]);
});

test('AC-11: with both orders, it says that no formula can fix it', async ({
  page,
}) => {
  await start(page, '14/3/2027', '3/14/2027', '3/4/2027');
  await expect(found(page)).toContainText(
    'This column has both orders. No formula can fix this, because 3/4/2027 could be either.',
  );
  await expect(found(page)).toContainText(
    '14/3/2027 on line 1 has the day first, and 3/14/2027 on line 2 has the month first.',
  );
  await expect(left(page)).toContainText('Unclear 1');
  await expect(left(page)).toContainText('3/4/2027');
  await go(page).click();
  await expect(foundHeading(page)).toBeFocused();
  await field(page, 'Leave them because').fill('Two offices');
  await expectStatus(page, 'Ready');
});

test('AC-12: each way of writing becomes the right date', async ({ page }) => {
  await start(
    page,
    ...['14/3/2027', '2027/3/4', '20270304', '4 March 2027', 'Mar 4 2027'],
    ...['Thursday, March 4, 2027', '3.4.2027'],
  );
  // 20270304 can be a number too, so it is asked.
  await choice(page, 'These are').selectOption('date');
  const all = (await cells(page)).map((row) => row.split('|'));
  expect(Object.fromEntries(all.map(([, value, to]) => [value, to]))).toEqual({
    '14/3/2027': '2027-03-14',
    '2027/3/4': '2027-03-04',
    20270304: '2027-03-04',
    '4 March 2027': '2027-03-04',
    'Mar 4 2027': '2027-03-04',
    'Thursday, March 4, 2027': '2027-03-04',
    '3.4.2027': '2027-04-03',
  });
});

test('AC-13: a date that does not exist is left', async ({ page }) => {
  await start(page, '31/4/2027', '29/2/2027', '29/2/2028');
  await expect(left(page)).toContainText("Doesn't exist 2");
  expect(await cells(page)).toContain('3|29/2/2028|2028-02-29');
  await expect(code(page)).toContainText('"check"');
});

test('AC-14: a year of two digits is asked about once', async ({ page }) => {
  await start(page, '14/3/31', '15/3/27');
  await expect(ask(page)).toContainText('Is 14/3/31 in 1931 or in 2031?');
  await ask(page).getByRole('button', { name: 'In 1931' }).click();
  await expect(ask(page)).toHaveCount(0);
  await expect(choice(page, 'Years of two digits')).toBeFocused();
  expect(await cells(page)).toEqual([
    '1|14/3/31|1931-03-14',
    '2|15/3/27|2027-03-15',
  ]);
});

test('AC-15: 3/3/2027 alone asks nothing', async ({ page }) => {
  await start(page, '3/3/2027');
  await expect(ask(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-16: the time behind a date is kept', async ({ page }) => {
  await start(page, '14/3/2027 14:30', '15/3/2027 2:30 PM');
  expect(await cells(page)).toEqual([
    '1|14/3/2027 14:30|2027-03-14 14:30',
    '2|15/3/2027 2:30 PM|2027-03-15 14:30',
  ]);
});

test('AC-17: each way of writing becomes the right number', async ({
  page,
}) => {
  await start(page, '1.234,56', '1,5', '(500)', '500-', '1.200,00 €', '0,75');
  const all = (await cells(page)).map((row) => row.split('|'));
  expect(Object.fromEntries(all.map(([, value, to]) => [value, to]))).toEqual({
    '1.234,56': '1234.56',
    '1,5': '1.5',
    '(500)': '-500',
    '500-': '-500',
    '1.200,00 €': '1200',
    '0,75': '0.75',
  });
});

test('AC-18: what the comma means is asked, unless a value proves it', async ({
  page,
}) => {
  await start(page, '1,234', '5,678');
  await expect(ask(page)).toContainText(
    'Is 1,234 one thousand two hundred thirty-four, or a little more than one?',
  );
  expect(await cells(page)).toEqual([
    '1|1,234|1234 or 1.234',
    '2|5,678|5678 or 5.678',
  ]);
  await ask(page).getByRole('button', { name: 'Over a thousand' }).click();
  await expect(choice(page, 'The comma is for')).toBeFocused();
  expect(await cells(page)).toEqual(['1|1,234|1234', '2|5,678|5678']);
  await press(page, 'Paste it again');
  await paste(page, '1,234\n5,678\n1,5');
  await expect(ask(page)).toHaveCount(0);
  await expect(found(page)).toContainText(
    '1,5 on line 3 proves that the comma is for decimals.',
  );
  // The answer from before gave way to the proof, and has no field anymore.
  await expect(choice(page, 'The comma is for')).toHaveCount(0);
  await press(page, 'Undo');
  await expect(choice(page, 'The comma is for')).toHaveValue('period');
});

test('AC-19: an ID stays text, and the page says why', async ({ page }) => {
  await start(page, '00123', '4012345678901234', '15', '20');
  await choice(page, 'These are').selectOption('number');
  await expect(left(page)).toContainText('Looks like an ID 2');
  await expect(left(page)).toContainText(
    'It stays text. A sheet drops the zeros in front, and changes every digit after the 15th.',
  );
});

test('both signs in one column are named with a value of each', async ({
  page,
}) => {
  await start(page, '1.234,56', '1,234.56');
  await expect(found(page)).toContainText(
    '1.234,56 on line 1 has the comma for decimals, and 1,234.56 on line 2 has the period.',
  );
});

test('AC-20: two currencies, and 12% beside 12, are named', async ({
  page,
}) => {
  await start(page, '$1,200.00', '€850.00', 'USD 9.50');
  await expect(found(page)).toContainText(
    "There are different currencies in this column: $ and €. The clean values don't say which is which.",
  );
  await press(page, 'Paste it again');
  await paste(page, '12%\n12');
  await expect(found(page)).toContainText('Are both percentages?');
});

test('AC-21: a value with letters is left and counted', async ({ page }) => {
  await start(page, '5 kg', 'x1', '#N/A', '12', '15');
  await choice(page, 'These are').selectOption('number');
  await expect(left(page)).toContainText('Has letters in it 3');
  await expectCounts(page, ['5 values', '2 clean', '3 left']);
  await go(page).click();
  await expect(field(page, 'Leave them because')).toBeFocused();
  await page.keyboard.type('Fine');
  await expectStatus(page, 'Ready');
});

test('AC-22: a hidden space from a website is a space', async ({ page }) => {
  await start(page, '1\u00a0200', '3\u202f450');
  expect((await cells(page)).map((row) => row.split('|')[2])).toEqual([
    '1200',
    '3450',
  ]);
});

const VALUES = ['3/3/2027', '00123', '3/4/2027', '', '=1+1'];
test('AC-23, AC-24: the clean values are copied line by line, and what is left as text', async ({
  page,
  browserName,
}) => {
  // The other two don't let a test read a table from the clipboard.
  test.skip(browserName !== 'chromium');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, ...VALUES);
  await choice(page, 'These are').selectOption('date');
  expect(await copied(page, 'Copy the clean values')).toBe(
    '2027-03-03\n00123\n3/4/2027\n\n =1+1',
  );
  const html = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    return (await item.getType('text/html')).text();
  });
  // What a sheet reads from it, cell by cell.
  const read = await page.evaluate((text) => {
    const page2 = new DOMParser().parseFromString(text, 'text/html');
    return [...page2.querySelectorAll('td')].map((cell) => [
      cell.textContent,
      /mso-number-format/.test(cell.getAttribute('style')),
    ]);
  }, html);
  expect(read).toEqual([
    ['2027-03-03', false],
    ['00123', true],
    ['3/4/2027', true],
    ['', false],
    ['=1+1', true],
  ]);
  await expect(clean(page)).toContainText(
    "Paste in a column that isn't set to Text, or the dates stay text.",
  );
  await expect(clean(page)).toContainText(
    'Set the empty column to Text first. Then paste, and change only the clean ones back.',
  );
});

test('after a refresh, the clean values bring the box to paste in', async ({
  page,
}) => {
  await start(page);
  await paste(page, '3/4/2027\n14/3/2027');
  await page.waitForTimeout(700);
  await page.reload();
  await press(page, 'Paste them here again');
  const box = page.getByRole('textbox', {
    name: 'Paste the column here, one value on each line',
  });
  await expect(box).toBeFocused();
  // What is typed there stays.
  await box.fill('5/6/2027');
  await press(page, 'Paste them here again');
  await expect(box).toHaveValue('5/6/2027');
  await expect(box).toBeFocused();
  // Also when the column is folded.
  await press(page, 'The column');
  await press(page, 'Paste them here again');
  await expect(box).toBeFocused();
});

test('AC-23: dates and numbers can be copied for a sheet that writes them another way', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, '14/3/2027');
  await choice(page, 'Show as').selectOption('dmy');
  await expect(clean(page)).toContainText(
    'A sheet that writes dates in the other order will swap day and month again.',
  );
  expect(await copied(page, 'Copy the clean values')).toBe('14/3/2027');
  await press(page, 'Paste it again');
  await paste(page, '1.234,56');
  await expect(clean(page)).toContainText(
    "A sheet with a decimal comma doesn't read 1234.56 as a number, and can read 1.234 as 1234.",
  );
  await page.getByRole('checkbox', { name: 'My sheet writes 1,5' }).check();
  expect(await copied(page, 'Copy the clean values')).toBe('1234,56');
});

test('AC-25: the formula says for how many values it works', async ({
  page,
}) => {
  await start(page, '14/3/2027', '3/4/2027', '31/4/2027');
  await expect(formula(page)).toContainText(
    'The formula does 2 of the 3 values. The other one says "check", so you can find it.',
  );
  await field(page, 'First cell').fill('c5');
  await expect(formula(page)).toContainText('Put it in row 5');
  await expect(code(page)).toContainText('ISNUMBER(C5),C5,');
  await field(page, 'First cell').fill('nowhere');
  await expect(code(page)).toHaveCount(0);
  await expect(formula(page)).toContainText(
    'The formula comes once it has the first cell, such as A2.',
  );
  await field(page, 'First cell').fill('A2');
  await choice(page, 'For').selectOption('sheets');
  await expect(formula(page)).toContainText('Google Sheets');
  await page.getByRole('checkbox', { name: 'My sheet uses ;' }).check();
  await expect(code(page)).toContainText('ISNUMBER(A2);A2;');
});

test('AC-26: the formula for a date with a slash has no DATEVALUE', async ({
  page,
}) => {
  await start(page, '14/3/2027');
  for (const program of ['excel', 'sheets']) {
    await choice(page, 'For').selectOption(program);
    await expect(code(page)).toContainText('DATE(');
    expect(await code(page).textContent()).not.toContain('DATEVALUE');
  }
});

// What is pasted, the status, the message, the button, and where it goes.
const GAPS = [
  [['100', 'soon', '4 March 2027'], STATUS.kind, 'Are these dates or numbers?'],
  [
    ['2027-03-04', '2027-03-05', ...Array(20).fill('2027-03-06'), '46450'],
    STATUS.kind,
    'Are numbers such as 45000 dates in this column?',
  ],
  [
    ['14/3/2027', '3/14/2027'],
    STATUS.mixed,
    '14/3/2027 has the day first and 3/14/2027 has the month first. No formula can fix this. Ask where the column comes from.',
  ],
  [
    ['3/4/2027'],
    STATUS.order,
    'Is 3/4/2027 March 4 or April 3? Nothing in the column proves it.',
  ],
  [
    ['1,234'],
    STATUS.mark,
    'Is 1,234 one thousand two hundred thirty-four, or a little more than one?',
  ],
  [['14.3.31'], STATUS.years, 'Is 3/4/31 in 1931 or in 2031?'],
  [
    ['14/3/2027', '31/4/2027', '32/4/2027'],
    STATUS.left,
    '2 values are left as they are. Is that fine? If so, say why.',
  ],
];
test('AC-28: each status has its message, and a button that goes there', async ({
  page,
}) => {
  await start(page);
  await expect(callout(page)).toContainText(
    'Copy the column from your sheet and paste it here. Your values are never saved.',
  );
  await go(page).click();
  await expect(box(page)).toBeFocused();
  for (const [index, [values, words, message]] of GAPS.entries()) {
    if (index > 0) await press(page, 'Paste it again');
    await paste(page, values.join('\n'));
    await expect(callout(page)).toContainText(message);
    await go(page).click();
    const goal = {
      [STATUS.mixed]: foundHeading(page),
      [STATUS.left]: field(page, 'Leave them because'),
    }[words];
    const isKind = message.startsWith('Are these');
    await expect(
      goal ?? (isKind ? choice(page, 'These are') : ask(page)),
    ).toBeFocused();
    await expectStatus(page, words);
  }
});
test('AC-29: with everything there, it is ready and nothing is asked', async ({
  page,
}) => {
  await start(page, '14/3/2027', '3/4/2027');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('a sheet that may have changed a part of it is named', async ({
  page,
}) => {
  await start(page, '3/4/2027', '14/3/2027', '2027-05-06');
  await expect(found(page)).toContainText(
    'Your sheet may already have turned some of these into dates',
  );
  await expect(formula(page)).toContainText(
    'Your sheet may already have turned some into dates, and the formula leaves these.',
  );
});

test('an answer after a refresh is kept, and asks for the values again', async ({
  page,
}) => {
  await start(page, '5/6/2027', '7/8/2027');
  await page.waitForTimeout(700);
  await page.reload();
  // The value that was pasted is gone, so it asks with one of its own.
  await expect(ask(page)).toContainText('Is 3/4/2027 March 4 or April 3?');
  await ask(page).getByRole('button', { name: 'April 3' }).click();
  await expect(callout(page)).toContainText(
    'Paste the column again to count with this answer.',
  );
  // What only waited for the answer isn't left.
  await expect(left(page)).toHaveCount(0);
  await go(page).click();
  await expect(box(page)).toBeFocused();
  await paste(page, '5/6/2027\n7/8/2027');
  await expectCounts(page, ['2 values', '2 clean', '0 left']);
  expect(await cells(page)).toEqual([
    '1|5/6/2027|2027-06-05',
    '2|7/8/2027|2027-08-07',
  ]);
});

test('a reason goes when something else is left, and Undo brings it back', async ({
  page,
}) => {
  await start(page, '14/3/2027', 'cancelled');
  await choice(page, 'These are').selectOption('date');
  await field(page, 'Leave them because').fill('Cancelled orders');
  await press(page, 'Paste it again');
  await paste(page, '14/3/2027\ncancelled\n31/4/2027');
  await expect(field(page, 'Leave them because')).toHaveValue('');
  await press(page, 'Undo');
  await expect(field(page, 'Leave them because')).toHaveValue(
    'Cancelled orders',
  );
  await expectCounts(page, ['2 values', '1 clean', '1 left']);
});

test('AC-30: a refresh keeps the work and the open column', ({ page }) =>
  check.refresh(page));
test('AC-31: when saving fails, a message says so', ({ page }) =>
  check.failedSave(page));
test('AC-32: a change in another tab is never saved over', ({ page }) =>
  check.twoTabs(page));
test('AC-33: saved work that cannot be read is left alone', ({ page }) =>
  check.damaged(page));
test('AC-34: Copy as Markdown gives the layout of the spec', ({ page }) =>
  check.markdown(page));
test('AC-35: the CSV has its columns in order', ({ page }) => check.csv(page));
test('AC-36: a cell with a comma, quotes and "=" stays one cell', ({ page }) =>
  check.csvCell(page));
test('AC-37: a backup asks before it replaces anything', ({ page }) =>
  check.restore(page));
test('AC-38: a file that is no backup changes nothing', ({ page }) =>
  check.badBackup(page));
test('AC-39: a downloaded CSV comes back whole', ({ page }) =>
  check.csvBack(page));
test('AC-40: copied Markdown comes back whole', ({ page }) =>
  check.markdownBack(page));
test('AC-41: import adds, and Undo takes only that back', ({ page }) =>
  check.importAdds(page));
test('AC-42: cancelling an import adds nothing', ({ page }) =>
  check.cancelImport(page));
test('AC-43: a file without the column is refused', ({ page }) =>
  check.wrongFile(page));
test('AC-44: one bad column leaves the good one', ({ page }) =>
  check.oneBad(page));
test('AC-45: a file saved by Excel imports', ({ page }) =>
  check.excelFile(page));
test('AC-46: text outside the columns is named', ({ page }) =>
  check.strayText(page));
test('AC-47: a note under the column is named', ({ page }) =>
  check.strayNote(page));
test('AC-48: after a change, Undo of an import is gone', async ({ page }) => {
  // The shared one changes a reason, and an imported column without anything left has none.
  await page.goto('/tools/column-fixer');
  const changes = [
    () => field(page, 'Name of the column').fill('typed'),
    () => choice(page, 'For').selectOption('sheets'),
  ];
  for (const [index, change] of changes.entries()) {
    if (index > 0) await tool.showList(page);
    await press(page, 'Import columns');
    await chooseCsv(page, 'name,kind\nOne,Dates\nTwo,Numbers\nThree,Dates\n');
    await press(page, 'Add 3 columns');
    await expect(undo(page)).toBeVisible();
    await change();
    await expect(undo(page)).toHaveCount(0);
  }
});
test('AC-49: the instructions are the skill without its settings', ({ page }) =>
  check.copySkill(page));
test('AC-50: none of my work is in the skill', ({ page }) =>
  check.noWorkInSkill(page));
test('AC-51: the example in the skill imports', ({ page }) =>
  check.skillExample(page));
test('AC-52: the skill says what the tool does', ({ page }) =>
  check.skillRules(page));
test('AC-53: when copying is blocked, the text is selected', ({ page }) =>
  check.blockedCopy(page));
test('AC-54: the skill is one file in a zip', ({ page }) => check.zip(page));
test('AC-55: Tab reaches everything', ({ page }) => check.tabOrder(page));
async function byKeyboard({ page }) {
  const { keyboard } = page;
  await page.goto('/tools/column-fixer');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const press1 = async (goal) => {
    await goal.focus();
    await keyboard.press('Enter');
  };
  await press1(button('Start your first column'));
  await opened(page);
  await box(page).focus();
  await keyboard.type('3/4/2027');
  await keyboard.press('Enter');
  await keyboard.type('5/6/2027');
  await press1(button('Use these values'));
  await expect(ask(page)).toBeFocused();
  await press1(ask(page).getByRole('button', { name: 'April 3' }));
  await expect(choice(page, 'What comes first')).toBeFocused();
  await expectCounts(page, ['2 values', '2 clean', '0 left']);
  await press1(button('Duplicate column'));
  await expect(field(page, 'Name of the column')).toHaveValue(
    'Copy of Untitled column',
  );
  // The copy has the values too.
  expect(await cells(page)).toContain('1|3/4/2027|2027-04-03');
  await press1(button('Delete column'));
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await press1(button('Undo'));
  await expect(field(page, 'Name of the column')).toHaveValue(
    'Copy of Untitled column',
  );
}
test('AC-56: everything works with only a keyboard', byKeyboard);
test('AC-57: the longest texts never scroll the page sideways', ({ page }) =>
  check.narrow(page));
test('AC-57: neither do the longest values', async ({ page }) => {
  await start(page, '14/3/2027', 'x'.repeat(100), '9'.repeat(100));
  await choice(page, 'These are').selectOption('date');
  await expect(found(page).getByRole('row')).toHaveCount(4);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

// The same work on a build like the live one. What works the same everywhere is tested
// above, on a preview.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  test('AC-58: everything of this tool is there', ({ page }) =>
    expectOpen(page, {
      id: 'column-fixer',
      name: 'Date and number fixer',
      need: 'text to number',
    }));
  test('AC-58: the samples open', ({ page }) => check.samples(page));
  test('AC-58: a CSV comes back whole', ({ page }) => check.csvBack(page));
  test('AC-58: copied Markdown comes back whole', ({ page }) =>
    check.markdownBack(page));
  test('AC-58: import adds, and Undo takes only that back', ({ page }) =>
    check.importAdds(page));
  test('AC-58: the example in the skill imports', ({ page }) =>
    check.skillExample(page));
  test('AC-58: everything works with only a keyboard', byKeyboard);
  test('AC-58: the longest texts never scroll the page sideways', ({ page }) =>
    check.narrow(page));
});

test('AC-59: the samples show every status', ({ page }) => check.samples(page));
test('AC-60: samples and own columns stay apart', ({ page }) =>
  check.ownApart(page));

test('AC-8: after a refresh, another kind can be undone whole', async ({
  page,
}) => {
  await start(page, '14/3/2027', '3/4/2027');
  await expect(code(page)).toBeVisible();
  await page.reload();
  const words = await code(page).textContent();
  // On a phone, a finished one opens with its column folded.
  if (!(await choice(page, 'These are').isVisible()))
    await press(page, 'The column');
  await choice(page, 'These are').selectOption('number');
  await expect(code(page)).toHaveCount(0);
  await press(page, 'Undo');
  await expect(choice(page, 'These are')).toHaveValue('date');
  await expect(code(page)).toHaveText(words);
});

const FIRST = 'What comes first';
test('AC-61: a short date is asked about, and nothing is clean until then', async ({
  page,
}) => {
  await start(page, '27-03-14', '26-01-02');
  await expect(ask(page)).toContainText(
    'Is 27-03-14 March 14, 2027 or March 27, 2014?',
  );
  await expectCounts(page, ['2 values', '0 clean', '2 left']);
  await expect(formula(page).locator('pre')).toHaveCount(0);
  await expectStatus(page, 'Say which comes first');
  await ask(page).getByRole('button', { name: 'March 14, 2027' }).click();
  // The century is the next question.
  await ask(page)
    .getByRole('button', { name: /2000s|2027/ })
    .last()
    .click();
  await expect
    .poll(() => cells(page))
    .toEqual(['1|27-03-14|2027-03-14', '2|26-01-02|2026-01-02']);
  await expect(found(page)).toContainText('The year comes first. You said so.');
  await choice(page, FIRST).selectOption({ label: 'The day' });
  await expect
    .poll(() => cells(page))
    .toEqual(['1|27-03-14|2014-03-27', '2|26-01-02|2002-01-26']);
  const options = choice(page, FIRST).getByRole('option');
  await expect(options).toHaveText(['The year', 'The day']);
  await page.waitForTimeout(700); // Every change is saved in half a second.
  await page.reload();
  // On a phone, this part is folded after a refresh.
  const part = page.getByRole('button', { name: /^The column$/ });
  if ((await part.getAttribute('aria-expanded')) === 'false')
    await part.click();
  await expect(choice(page, FIRST)).toHaveValue('dmy');
  await expect(options).toHaveText(['The year', 'The day']);
});
test('AC-61: a date that can be three has three answers', async ({ page }) => {
  await start(page, '05-03-04');
  await expect(ask(page)).toContainText('Which date is 05-03-04?');
  await expect(ask(page).getByRole('button')).toHaveText([
    'March 4, 2005',
    'March 5, 2004',
    'May 3, 2004',
  ]);
  expect(await extraWidth(page)).toBe(0);
});
test('AC-62: a date that can only have its year in front proves it', async ({
  page,
}) => {
  await start(page, '85-03-14', '27-03-14');
  await expect(found(page)).toContainText(
    '85-03-14 on line 1 proves that the year comes first.',
  );
  await start2(page, '14-3-27', '27-03-14');
  await expect(found(page)).toContainText('the day comes first');
});
// Another column, next to the first one.
async function start2(page, ...values) {
  await tool.showList(page);
  await press(page, 'New column');
  await paste(page, values.join('\n'));
}
test('AC-63: beside long dates, a short one is left', async ({ page }) => {
  await start(page, '14/3/2027', '27-03-14');
  await expectCounts(page, ['2 values', '1 clean', '1 left']);
  await expect(found(page)).toContainText(
    'Paste the short dates by themselves to say which.',
  );
  await expect(left(page)).toContainText('Unclear');
});
test('AC-64: the formula has the year in front, also after a refresh', async ({
  page,
}) => {
  await start(page, '85-03-14', '27-03-14');
  await ask(page).getByRole('button').first().click();
  await expect(code(page)).toBeVisible();
  const words = await code(page).textContent();
  await expect(formula(page)).toContainText('the year still comes first');
  await page.waitForTimeout(700); // Every change is saved in half a second.
  await page.reload();
  await expect(code(page)).toHaveText(words);
});

const COPY = 'Copy what was found';
test('AC-65: what was found is copied, with lines and values', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, '3/4/2027');
  await expect(page.getByRole('button', { name: COPY })).toHaveCount(0);
  await start2(page, '14/3/2027', '31/4/2027');
  await expect(
    page.getByRole('button', { name: COPY }),
  ).toHaveAccessibleDescription('The copy has values from your column.');
  await field(page, 'Leave them because').fill('Cancelled orders');
  const text = await copied(page, COPY);
  expect(text).toContain(
    '14/3/2027 on line 1 proves that the day comes first.',
  );
  expect(text).toContain('2 values, 1 clean, 1 left.');
  expect(text).toContain("Doesn't exist, 1: line 2, 31/4/2027");
  expect(text).toContain('Leave them because: Cancelled orders');
});
test('AC-66: after a refresh the copy has no values, and the line says so first', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, '14/3/2027', '31/4/2027');
  await expect(page.getByRole('button', { name: COPY })).toBeVisible();
  await page.waitForTimeout(700); // Every change is saved in half a second.
  await page.reload();
  await expect(found(page)).toContainText(
    'Your values are gone, so the copy has none of them.',
  );
  const text = await copied(page, COPY);
  expect(text).not.toMatch(/14\/3|31\/4/);
  expect(text).toContain(
    "The values weren't there any more, so this has none of them.",
  );
});
test('AC-67: nothing in the copy can run in a sheet', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, ...Array(9).fill('14/3/2027'), '=1+1');
  await field(page, 'Name of the column').fill('=1+1');
  const text = await copied(page, COPY);
  expect(text).toContain('line 10, =1+1');
  for (const own of text.split('\n').filter(Boolean))
    expect(own).toMatch(/^(•|[A-Z])/);
});

test('AC-68: a mistyped February 29 does not turn the column around', async ({
  page,
}) => {
  await start(page, '27-03-14', '26-01-02', '27-02-29');
  await expect(ask(page)).toContainText(
    'Is 27-03-14 March 14, 2027 or March 27, 2014?',
  );
  await expect(ask(page)).toContainText('one such date can be a mistake');
  await expectCounts(page, ['3 values', '0 clean', '3 left']);
  await ask(page).getByRole('button', { name: 'March 14, 2027' }).click();
  await ask(page)
    .getByRole('button', { name: /2000s|2027/ })
    .last()
    .click();
  await expectCounts(page, ['3 values', '2 clean', '1 left']);
  await expect(left(page)).toContainText("Doesn't exist");
});

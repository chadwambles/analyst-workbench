import { readFileSync } from 'node:fs';
import { sheet, STATUS } from '../src/tools/lookup-builder/logic.js';
import { expectOpen, LIVE } from './live.js';
import {
  callout,
  choice,
  copied,
  field,
  opened,
  press,
  status,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/lookup-builder.md has a test here or in the tool's own folder.
// What works the same in every tool of this kind is checked by sheet.js. AC-25 is in
// formulas.office.js, which needs a real spreadsheet program.

const GOOD = readFileSync('src/tools/lookup-builder/SKILL.md', 'utf8').match(
  /```\w*\n(## [\s\S]*?\n)```/,
)[1];
const FORMULAS = `1. Price, with XLOOKUP: \`=XLOOKUP(B2,Prices!$A$2:$A$90,Prices!$C$2:$C$90,"not found")\`
2. Price, with INDEX with MATCH: \`=IFNA(INDEX(Prices!$C$2:$C$90,MATCH(B2,Prices!$A$2:$A$90,0)),"not found")\`
3. Price, with VLOOKUP: \`=IFNA(VLOOKUP(B2,Prices!$A$2:$C$90,3,FALSE),"not found")\`
4. Supplier, with XLOOKUP: \`=XLOOKUP(B2,Prices!$A$2:$A$90,Prices!$D$2:$D$90,"not found")\`
5. Supplier, with INDEX with MATCH: \`=IFNA(INDEX(Prices!$D$2:$D$90,MATCH(B2,Prices!$A$2:$A$90,0)),"not found")\`
6. Supplier, with VLOOKUP: \`=IFNA(VLOOKUP(B2,Prices!$A$2:$D$90,4,FALSE),"not found")\`
`;
// The tool puts its formulas between the choices and the table.
const WHOLE = GOOD.replace(
  '\n| Bring back',
  () => `\n${FORMULAS}\n| Bring back`,
);
const SHEET = 'Name of its sheet';
const FIRST = 'The table that gets the formula';
const SECOND = 'The table to look in';
const isOneColumn = (page) => page.viewportSize().width < 1000;
const column = (id, name, table, bring = 'no') => ({
  id,
  name,
  at: '',
  table,
  bring,
});

const tool = toolFor(sheet, {
  id: 'lookup-builder',
  titleLabel: 'Name of the lookup',
  status: STATUS.first,
  statuses: Object.values(STATUS),
  main: 'sheet',
  more: { columns: [column('own', 'Price', 'second')] },
  filled: 'Price',
  cell: (page) => field(page, SHEET),
  // Where there is one column, a finished lookup has these folded.
  async unfold(page) {
    for (const name of ['The two tables', 'What to match']) {
      // A lookup that isn't finished has nothing to unfold.
      const button = page.getByRole('button', { name, expanded: false });
      if ((await button.count()) > 0) await button.click();
    }
  },
  good: { title: 'Price for each order', text: WHOLE },
  csv: {
    name: 'lookups.csv',
    header:
      'name,for,how,first cell,match in first,column in first,number or text in first,day or month in first,sheet,second cell,match in second,column in second,number or text in second,day or month in second,last row,bring back,column,when nothing is found,uses ;,keep it because,rows,no match,there twice,missing,lookup number',
    items: [
      {
        title: 'Price, all',
        rows: ['Prices'],
        find: 'Code',
        match: 'ID',
        secondRows: '9',
        none: 'not "there"',
        keep: '=Fine',
        columns: [
          column('a', 'Code', 'first'),
          column('b', 'ID', 'second'),
          column('c', 'Price', 'second', 'yes'),
          column('d', 'Name', 'second', 'yes'),
        ],
      },
    ],
    lines: [
      'Nothing in it,Excel,Exact,A2,,,,,,A2,,,,,,,,,,,,,,Paste the first table,1',
      `"Price, all",Excel,Exact,A2,Code,A,,,Prices,A2,ID,A,,,'10,Price,B,"not ""there""",,'=Fine,,,,Look at what was found,2`,
      `"Price, all",Excel,Exact,A2,Code,A,,,Prices,A2,ID,A,,,'10,Name,C,"not ""there""",,'=Fine,,,,Look at what was found,2`,
    ],
  },
  skill: 'build-lookup',
  mustSay: [
    'Ask which column is in both tables',
    'Name every value without a match and every one that is there twice',
    'Always ask for an exact match',
    'Only for steps, such as tax bands, leave that out',
    'never IFERROR, which hides every other error too',
  ],
  example: { title: 'Price for each order', detail: '2 columns.' },
  stops: (page) => [
    'The two tables',
    `Paste the rows: ${FIRST}`,
    'First cell under the headings, in the first table',
    `Paste the rows: ${SECOND}`,
    SHEET,
    'First cell under the headings, in the second table',
    'Last row of the list',
    'What to match',
    'Match, in the first table',
    'Match, in the second table',
    'ID',
    'Column B',
    'Price',
    'Supplier',
    'How',
    'For',
    'When nothing is found, show',
    'What was found',
    'Keep it because',
    'The result',
    // The tables are far above it there.
    ...(isOneColumn(page) ? ['Paste the rows'] : []),
    'The formula',
    'XLOOKUP',
    'Copy the XLOOKUP formula for Price',
    'Copy the XLOOKUP formula for Supplier',
    'INDEX with MATCH',
    'VLOOKUP',
    'My sheet uses ;',
  ],
  heading: 'Find it in the other table',
  text: 'Paste two tables, and say which column is in both and what to bring back. You get the formula, and you see which values have no match or are there twice, before you trust the result. Your rows are never saved.',
  samples: 12,
});
const { check } = tool;

const part = (page, name) => page.getByRole('region', { name, exact: true });
const table = (page, name) =>
  part(page, 'The two tables').getByRole('region', { name });
const box = (page, name) =>
  table(page, name).getByLabel('Paste the rows here, with the headings');
const found = (page) => part(page, 'What was found');
const result = (page) => part(page, 'The result');
const formula = (page) => part(page, 'The formula');
const formulas = (page) => formula(page).locator('pre').allTextContents();
const bring = (page, name) => page.getByRole('checkbox', { name, exact: true });
const first = (page) => choice(page, 'Match, in the first table');
const second = (page) => choice(page, 'Match, in the second table');
const lines = (rows) => rows.map((row) => row.split('|').join('\t')).join('\n');
const cells = (page) =>
  result(page)
    .getByRole('row')
    .evaluateAll((rows) =>
      rows.map((row) =>
        [...row.cells].map((cell) => cell.innerText.trim()).join('|'),
      ),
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

const ORDERS = ['Product|Amount', 'P-01|2', 'P-17|1', 'P-04|5', 'p-02|3'];
const PRICES = [
  'Name|Product|Price',
  'Pen|P-01|1.50',
  'Cup|P-02|4.25',
  'Bag|P-04|6.25',
  'Bag|P-04|7.10',
];

// A long text is pasted, as a visitor does. Typing one makes Chrome slow.
const paste = (page, name, text) =>
  box(page, name).evaluate((own, words) => {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    // Firefox leaves the text out of a ClipboardEvent that a page makes.
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: () => words },
    });
    own.dispatchEvent(event);
  }, text);
async function give(page, name, rows) {
  if (rows.length > 100) return paste(page, name, lines(rows));
  await box(page, name).fill(lines(rows));
  await table(page, name)
    .getByRole('button', { name: 'Use these rows' })
    .click();
}
// A lookup with two tables, pasted.
async function startTables(page, one = ORDERS, two = PRICES) {
  await page.goto('/tools/lookup-builder');
  await press(page, 'Start your first lookup');
  await field(page, 'Name of the lookup').fill('Mine');
  await give(page, FIRST, one);
  await give(page, SECOND, two);
}
async function match(page, one, two, ...back) {
  await first(page).selectOption({ label: one });
  await second(page).selectOption({ label: two });
  for (const name of back) await bring(page, name).check();
}
async function startPrices(page) {
  await startTables(page);
  await match(page, 'Product', 'Product', 'Price');
}
const saved = (page) =>
  page.evaluate(() => localStorage.getItem('aw:lookup-builder:v1'));
// Without the ids and the time of the last change. Those can have any digits in them, such as
// 7.10 in 07:06:27.109.
const savedWords = async (page) =>
  (await saved(page)).replace(
    /"(?:id|selectedId|firstPaste|secondPaste|updatedAt)":"[^"]*"/g,
    '',
  );

test('AC-1: the first lookup is made, open, and ready for its title', ({
  page,
}) => check.first(page));
test('AC-2: a new lookup goes to the top', ({ page }) => check.newOnTop(page));
test('AC-3: a deleted lookup comes back in its place', ({ page }) =>
  check.deleteItem(page));
test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));
test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: rows that are pasted are read with their headings, also with a line break in a cell', async ({
  page,
}) => {
  await page.goto('/tools/lookup-builder');
  await press(page, 'Start your first lookup');
  await paste(page, FIRST, 'Product\t"The\nnote"\t\nP-01\t"one\ntwo"\tx\n');
  await expect(table(page, FIRST)).toContainText('1 row and 3 columns');
  // The other box is what comes next.
  await expect(box(page, SECOND)).toBeFocused();
  await give(page, SECOND, PRICES);
  await expect(first(page)).toBeFocused();
  await expect(first(page).locator('option')).toHaveText([
    'Choose',
    'Product',
    'The note',
    'Column C',
  ]);
  await expect(table(page, SECOND)).toContainText('4 rows and 3 columns');
});

test('AC-7: with too many rows nothing is read, and a line says the limit', async ({
  page,
}) => {
  const many = (count) => [
    'Product|Price',
    ...Array.from({ length: count }, (_, at) => `P-${at}|1`),
  ];
  await page.goto('/tools/lookup-builder');
  await press(page, 'Start your first lookup');
  await give(page, FIRST, many(1001));
  await expect(table(page, FIRST).getByRole('alert')).toContainText('1,000');
  await expect(table(page, FIRST)).not.toContainText('1,001 rows and');
  await give(page, FIRST, many(1000));
  await expect(table(page, FIRST)).toContainText('1,000 rows and 2 columns');
  await give(page, SECOND, many(5001));
  await expect(table(page, SECOND).getByRole('alert')).toContainText('5,000');
});

test('a first row that looks like data is asked about before its values are saved', async ({
  page,
}) => {
  await page.goto('/tools/lookup-builder');
  await press(page, 'Start your first lookup');
  await give(page, FIRST, ['4711|12.50', '4712|13.50']);
  await expect(table(page, FIRST)).toContainText(
    'The first row looks like data, not like headings.',
  );
  await page.waitForTimeout(700);
  expect(await savedWords(page)).not.toContain('4711');
  await press(page, 'Paste something else');
  await expect(box(page, FIRST)).toBeFocused();
  await give(page, FIRST, ORDERS);
  await expect(table(page, FIRST)).toContainText('4 rows and 2 columns');
});

test('AC-8: a refresh keeps the formula and the counts, and no value of a row', async ({
  page,
}) => {
  await startPrices(page);
  const before = await formulas(page);
  await expectCounts(page, ['4 rows', '1 without a match', '1 there twice']);
  await expect(
    page.getByText(
      'Your rows are never saved. They are gone when you close or refresh the page.',
    ),
  ).toBeVisible();
  await page.waitForTimeout(700);
  const text = await savedWords(page);
  expect(text).toContain('Product');
  for (const value of ['P-01', 'P-17', 'Pen', 'Bag', '6.25', '7.10'])
    expect(text).not.toContain(value);
  await page.reload();
  await expect(field(page, 'Name of the lookup')).toHaveValue('Mine');
  await expect(result(page)).toContainText(
    'The rows are gone, because they are never saved. The formula is still here.',
  );
  await expect(result(page).getByRole('table')).toHaveCount(0);
  expect(await formulas(page)).toEqual(before);
  await expectCounts(page, ['4 rows', '1 without a match', '1 there twice']);
  await expect(found(page)).toContainText('1 value has no match.');
  await expect(found(page)).toContainText(
    '1 value is in the second table more than once.',
  );
});

test('after a refresh, one new table is not enough to call it checked', async ({
  page,
}) => {
  await startPrices(page);
  await page.waitForTimeout(700);
  await page.reload();
  if (isOneColumn(page))
    await page.getByRole('button', { name: /^The two tables/ }).click();
  await table(page, SECOND)
    .getByRole('button', { name: /^Paste the rows/ })
    .click();
  await give(page, SECOND, ['Name|Product|Price', 'Pen|X|1']);
  await expect(found(page)).toContainText('Not checked yet.');
  await expect(callout(page)).toContainText("weren't checked");
  await callout(page).getByRole('button').click();
  await expect(
    table(page, FIRST).getByRole('button', { name: /^Paste the rows/ }),
  ).toBeFocused();
  await expectStatus(page, 'Look at what was found');
});

test('AC-9: a heading in both tables is suggested, and never chosen by itself', async ({
  page,
}) => {
  await startTables(page);
  await expect(first(page)).toHaveValue('');
  await expect(second(page)).toHaveValue('');
  await press(page, 'Match on Product');
  await expect(first(page).locator('option:checked')).toHaveText('Product');
  await expect(second(page).locator('option:checked')).toHaveText('Product');
  await expect(bring(page, 'Name')).toBeFocused();
});

test('AC-10, AC-11, AC-12: each row shows what comes back, and those to look at are on top', async ({
  page,
}) => {
  await startPrices(page);
  expect(await cells(page)).toEqual([
    'Product|Row|Match|Price',
    'P-17|3|No match|#N/A',
    'P-04|4|There 2 times, the first one counts|6.25',
    'P-01|2||1.50',
    'p-02|5||4.25',
  ]);
  await expect(found(page)).toContainText('1 value has no match: P-17.');
  await expect(found(page)).toContainText(
    'P-04 is there 2 times, and the rows differ. Only the first one is found.',
  );
  await expect(result(page)).toContainText('Those to look at are on top.');
  await field(page, 'When nothing is found, show').fill('not there');
  await expect(result(page).getByRole('row').nth(1)).toContainText('not there');
});

test('AC-13: a space too many is named, with what happens without it', async ({
  page,
}) => {
  await startTables(page, ORDERS, [
    'Product|Price',
    'P-01 |1',
    'P-17\u00a0|2',
    'P-04|3',
    'P-02|4',
  ]);
  await match(page, 'Product', 'Product', 'Price');
  await expect(found(page)).toContainText(
    'P-01 has a space at the end in the second table. Without it, it matches.',
  );
  await expect(found(page)).toContainText('P-17');
  await expect(callout(page)).toBeVisible();
  await expectStatus(page, STATUS.fix);
});

const IDS = ['ID|Amount', '101|2', '102|3'];
const OTHER = ['ID|Price', '101|5', '102|6'];
test('AC-14, AC-15: the tool asks if it is a number, and says when the kinds differ', async ({
  page,
}) => {
  await startTables(page, IDS, OTHER);
  await match(page, 'ID', 'ID', 'Price');
  const one = page.getByRole('group', { name: 'in the first table' });
  const two = page.getByRole('group', { name: 'in the second table' });
  const ask = 'Is it a number or text in your sheet?';
  await expect(one.getByLabel(ask)).toBeVisible();
  await expect(
    page.getByText('=ISNUMBER(A2) says TRUE for a number.', { exact: true }),
  ).toBeVisible();
  await expect(callout(page)).toContainText(
    'Is "ID" in the first table a number or text?',
  );
  await press(page, 'Go to that question');
  await expect(one.getByLabel(ask)).toBeFocused();
  await one.getByLabel(ask).selectOption('number');
  await expectStatus(page, STATUS.kind);
  await two.getByLabel(ask).selectOption('text');
  await expectStatus(page, STATUS.fix);
  await expect(found(page)).toContainText(
    'ID is a number in the first table and text in the second, so nothing matches.',
  );
  expect((await cells(page)).slice(1)).toEqual([
    '101|2|No match|#N/A',
    '102|3|No match|#N/A',
  ]);
  await two.getByLabel(ask).selectOption('number');
  await expect(found(page)).toContainText(
    'Every value has exactly one match, in the 2 rows you pasted.',
  );
  await expectStatus(page, STATUS.ready);
});

const BANDS = ['From|Rate', '0|1%', '5000|2%', '10000|3%'];
async function startSteps(page, bands = BANDS) {
  await startTables(page, ['Amount|Who', '4999|a', '5000|b', '12000|c'], bands);
  await match(page, 'Amount', 'From', 'Rate');
  await choice(page, 'How').selectOption('steps');
  for (const select of await page
    .getByLabel('Is it a number or text in your sheet?')
    .all())
    await select.selectOption('number');
}
test('AC-16: each value gets the largest step that is not above it', async ({
  page,
}) => {
  await startSteps(page);
  expect(await cells(page)).toEqual([
    'Amount|Row|Rate',
    '4999|2|1%',
    '5000|3|2%',
    '12000|4|3%',
  ]);
  await expect(page.getByText(/ gets the step /)).toBeVisible();
  await expect(found(page)).toContainText(
    'Every value has a step, in the 3 rows you pasted.',
  );
  const all = await formulas(page);
  expect(all[0]).toBe('=XLOOKUP(A2,$A$2:$A$4,$B$2:$B$4,,-1)');
});

test('AC-17: steps that do not go up are named', async ({ page }) => {
  await startSteps(page, ['From|Rate', '0|1%', '10000|3%', '5000|2%']);
  await expect(found(page)).toContainText(
    'The steps have to go up. 5000 comes after 10000.',
  );
  await expectStatus(page, STATUS.fix);
});

test('AC-18: an empty cell that is brought back says what the program shows', async ({
  page,
}) => {
  await startTables(page, ORDERS, ['Product|Price', 'p-01|', 'P-17|2']);
  await match(page, 'Product', 'Product', 'Price');
  await expect(result(page).getByRole('row', { name: 'P-01' })).toContainText(
    'empty',
  );
  await expect(result(page)).toContainText(
    'An empty cell that is brought back shows as 0 in Excel.',
  );
  await choice(page, 'For').selectOption('sheets');
  await expect(result(page)).toContainText('stays empty in Google Sheets.');
});

test('AC-19: 1,000 and 5,000 rows show their result within a second', async ({
  page,
}) => {
  const rows = (count) =>
    Array.from({ length: count }, (_, at) => `P-${at}x|${at}|a|b`);
  await startTables(
    page,
    ['Product|Amount|C|D', ...rows(1000)],
    ['Product|Price|C|D', ...rows(5000)],
  );
  await first(page).selectOption({ label: 'Product' });
  await second(page).selectOption({ label: 'Product' });
  // In the page itself, so the time of the test isn't counted.
  const time = await bring(page, 'Price').evaluate(async (checkbox) => {
    const start = performance.now();
    checkbox.click();
    while (!document.querySelector('table'))
      await new Promise(requestAnimationFrame);
    return performance.now() - start;
  });
  expect(time).toBeLessThan(1000);
  await expect(result(page).getByRole('row')).toHaveCount(51);
  await press(page, 'Show all 1,000 rows');
  await expect(result(page).getByRole('row')).toHaveCount(1001);
  await expect(
    result(page).getByRole('group', { name: 'The result, scrolls' }),
  ).toBeFocused();
});

test('AC-20, AC-22: three formulas, each with where it works, and an exact match', async ({
  page,
}) => {
  await startPrices(page);
  await bring(page, 'Price').uncheck();
  await startOver(page);
  for (const [name, where] of [
    ['XLOOKUP', 'Excel 2021 or newer, Microsoft 365, Google Sheets'],
    ['INDEX with MATCH', 'Every version. IFNA needs Excel 2013'],
    ['VLOOKUP', 'Every version. IFNA needs Excel 2013'],
  ]) {
    await expect(
      formula(page).getByRole('button', { name, exact: true }),
    ).toBeVisible();
    await expect(formula(page)).toContainText(where);
  }
  expect(await formulas(page)).toEqual([
    `=XLOOKUP(A2,Prices!$B$2:$B$5,Prices!$C$2:$C$5,"not found")`,
    `=IFNA(INDEX(Prices!$C$2:$C$5,MATCH(A2,Prices!$B$2:$B$5,0)),"not found")`,
    `=IFNA(VLOOKUP(A2,Prices!$B$2:$C$5,2,FALSE),"not found")`,
  ]);
  await expect(formula(page)).toContainText(
    'In Excel 2019 or older this shows #NAME?.',
  );
});
async function startOver(page) {
  await bring(page, 'Price').check();
  await field(page, SHEET).fill('Prices');
  await field(page, 'When nothing is found, show').fill('not found');
  await expect(formula(page)).toContainText('"not found"');
  await expect(formula(page)).toContainText('Prices!');
}

test('AC-21: VLOOKUP is not offered for a column to the left', async ({
  page,
}) => {
  await startTables(page);
  await match(page, 'Product', 'Product', 'Name');
  expect(await formulas(page)).toHaveLength(2);
  await expect(formula(page)).toContainText(
    "VLOOKUP can't look to the left, so it isn't offered.",
  );
  await bring(page, 'Price').check();
  expect(await formulas(page)).toHaveLength(5);
  await expect(formula(page)).toContainText('Name is to the left of Product.');
});

test('AC-23, AC-24: a sheet with a quote in its name, and ; between the parts', async ({
  page,
}) => {
  await startPrices(page);
  await field(page, SHEET).fill("It's 2027");
  await expect(formula(page)).toContainText("'It''s 2027'!$B$2:$B$5");
  await formula(page)
    .getByRole('checkbox', { name: 'My sheet uses ;' })
    .check();
  expect(await formulas(page)).toEqual([
    `=XLOOKUP(A2;'It''s 2027'!$B$2:$B$5;'It''s 2027'!$C$2:$C$5)`,
    `=INDEX('It''s 2027'!$C$2:$C$5;MATCH(A2;'It''s 2027'!$B$2:$B$5;0))`,
    `=VLOOKUP(A2;'It''s 2027'!$B$2:$C$5;2;FALSE)`,
  ]);
  await expect(formula(page)).toContainText(
    'An Excel in another language also has other names for its functions.',
  );
});

test('the headings that are saved show, and a browser keeps nothing of the box', async ({
  page,
}) => {
  await startPrices(page);
  await expect(table(page, SECOND)).toContainText('Saved as headings: ');
  await table(page, SECOND)
    .getByRole('button', { name: /^Paste it again/ })
    .click();
  await expect(
    table(page, SECOND).getByLabel('Paste the rows here'),
  ).toHaveAttribute('autocomplete', 'off');
});

test('two tables on the same cells are asked about, until the second one has a sheet', async ({
  page,
}) => {
  await startPrices(page);
  const words = 'Both tables would be on the same cells.';
  await expect(formula(page)).toContainText(words);
  await expect(table(page, SECOND)).toContainText(words);
  await field(page, SHEET).fill('Prices');
  await field(page, SHEET).press('Tab');
  await expect(page.getByText(words)).toHaveCount(0);
});

test('no formula shows while a cell is not a cell, and the last row can be higher', async ({
  page,
}) => {
  await startPrices(page);
  const cell = field(
    page,
    'First cell under the headings, in the second table',
  );
  await cell.fill('Prices');
  await cell.press('Tab');
  await expect(
    page.getByText('Write one cell, such as A2.', { exact: true }),
  ).toBeVisible();
  await expect(formula(page)).toContainText(
    'The formula comes once both tables have a first cell',
  );
  expect(await formulas(page)).toEqual([]);
  await cell.fill('C5');
  await expect
    .poll(() => formulas(page))
    .toContain('=XLOOKUP(A2,$D$5:$D$8,$E$5:$E$8)');
  await field(page, 'Last row of the list').fill('200');
  await expect
    .poll(() => formulas(page))
    .toContain('=XLOOKUP(A2,$D$5:$D$200,$E$5:$E$200)');
  await field(page, 'Last row of the list').fill('3');
  await field(page, 'Last row of the list').press('Tab');
  await expect(
    page
      .getByText('The list starts at row 5, so this has to be 5 or more.')
      .first(),
  ).toBeVisible();
});

test('AC-26: with a reason it can be ready, and what was found still shows', async ({
  page,
}) => {
  await startPrices(page);
  await expectStatus(page, STATUS.look);
  await field(page, 'Keep it because').fill('Gift cards have no price');
  await expect(callout(page)).toHaveCount(0);
  await expect(found(page)).toContainText('1 value has no match: P-17.');
  await expectStatus(page, STATUS.ready);
});

test('AC-27: each status has its question, and its button goes there', async ({
  page,
}) => {
  await page.goto('/tools/lookup-builder');
  await press(page, 'Start your first lookup');
  await field(page, 'Name of the lookup').fill('Mine');
  const expectCallout = async (words, button, goal) => {
    await expect(callout(page)).toContainText(words);
    await press(page, button);
    await expect(goal).toBeFocused();
  };
  await expectCallout(
    'Copy the rows from your sheet, with the headings, and paste them here.',
    'Go to the first table',
    box(page, FIRST),
  );
  await expectStatus(page, STATUS.first);
  await give(page, FIRST, ORDERS);
  await expectCallout(
    'Paste the table to look in, with its headings.',
    'Go to the second table',
    box(page, SECOND),
  );
  await expectStatus(page, STATUS.second);
  await give(page, SECOND, PRICES);
  await expectCallout(
    'Which column is in both tables, such as an ID?',
    'Go to "Match"',
    first(page),
  );
  await expectStatus(page, STATUS.match);
  await match(page, 'Product', 'Product');
  await expectCallout(
    'What do you want from the second table?',
    'Go to "Bring back"',
    bring(page, 'Name'),
  );
  await expectStatus(page, STATUS.bring);
  await bring(page, 'Price').check();
  await expect(callout(page)).toContainText(
    '1 value has no match, and 1 is in the second table twice. Is that fine? If so, say why.',
  );
  await press(page, 'Go to "What was found"');
  await expect(found(page)).toBeInViewport();
  await expectStatus(page, STATUS.look);
});

test('AC-28: with everything there, it is ready and no callout shows', async ({
  page,
}) => {
  await tool.startGood(page);
  await expect(callout(page)).toHaveCount(0);
});

test('Copy the results gives the cells in the order of the first table', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startPrices(page);
  await field(page, 'When nothing is found, show').fill('none');
  await expect(result(page)).toContainText('none');
  expect(await copied(page, 'Copy the results')).toBe('1.50\nnone\n6.25\n4.25');
  expect(await copied(page, 'Copy the XLOOKUP formula for Price')).toBe(
    '=XLOOKUP(A2,$B$2:$B$5,$C$2:$C$5,"none")',
  );
});

test('a table that is pasted again keeps the choices, and Undo brings the old one back', async ({
  page,
}) => {
  await startPrices(page);
  await press(page, `Paste it again: ${SECOND}`);
  await expect(box(page, SECOND)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(box(page, SECOND)).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: `Paste it again: ${SECOND}` }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await give(page, SECOND, ['Price|Product', '9|P-17']);
  await expect(status(page)).toContainText('1 row read.');
  await expect(result(page).getByRole('row', { name: 'P-17' })).toContainText(
    '9',
  );
  await expect(bring(page, 'Price')).toBeChecked();
  await press(page, 'Undo');
  await expect(table(page, SECOND)).toContainText('4 rows and 3 columns');
  await expect(result(page).getByRole('row', { name: 'P-01' })).toContainText(
    '1.50',
  );
});

test('at most 5 columns come back, and a heading that is a number keeps its place', async ({
  page,
}) => {
  await startTables(page, ORDERS, [
    'Product|2027|A|B|C|D|E|F|G',
    'P-01|1|2|3|4|5|6|7|8',
  ]);
  await expect(second(page).locator('option')).toHaveText([
    'Choose',
    ...['Product', '2027', 'A', 'B', 'C', 'D', 'E', 'F', 'G'],
  ]);
  await expect(bring(page, 'G')).toHaveCount(0);
  await press(page, 'Show the other column');
  await expect(bring(page, 'G')).toBeFocused();
  for (const name of ['2027', 'A', 'B', 'C', 'D'])
    await bring(page, name).check();
  await expect(
    page.getByText('5 is the most. Take one off to choose another.'),
  ).toBeVisible();
  await expect(bring(page, 'E')).toHaveAttribute('aria-disabled', 'true');
  await bring(page, 'E').click({ force: true });
  await expect(bring(page, 'E')).not.toBeChecked();
  await bring(page, 'A').uncheck();
  await bring(page, 'E').check();
});

test('AC-29: a refresh keeps the work and the open lookup', ({ page }) =>
  check.refresh(page));
test('AC-30: when saving fails, a message says so', ({ page }) =>
  check.failedSave(page));
test('AC-31: a change in another tab is never saved over', ({ page }) =>
  check.twoTabs(page));
test('AC-32: saved work that cannot be read is left alone', ({ page }) =>
  check.damaged(page));
test('AC-33: Copy as Markdown gives the layout of the spec', ({ page }) =>
  check.markdown(page));
test('AC-34: the CSV has its columns in order', ({ page }) => check.csv(page));
test('AC-35: a cell with a comma, quotes and "=" stays one cell', ({ page }) =>
  check.csvCell(page));
test('AC-36: a backup asks before it replaces anything', ({ page }) =>
  check.restore(page));
test('AC-37: a file that is no backup changes nothing', ({ page }) =>
  check.badBackup(page));
test('AC-38: a downloaded CSV comes back whole', ({ page }) =>
  check.csvBack(page));
test('AC-39: copied Markdown comes back whole', ({ page }) =>
  check.markdownBack(page));
test('AC-40: import adds, and Undo takes only that back', ({ page }) =>
  check.importAdds(page));
test('AC-41: cancelling an import adds nothing', ({ page }) =>
  check.cancelImport(page));
test('AC-42: a file without the column is refused', ({ page }) =>
  check.wrongFile(page));
test('AC-43: one bad lookup leaves the good one', ({ page }) =>
  check.oneBad(page));
test('AC-44: a file saved by Excel imports', ({ page }) =>
  check.excelFile(page));
test('AC-45: text outside the columns is named', ({ page }) =>
  check.strayText(page));
test('AC-46: a note under the lookup is named', ({ page }) =>
  check.strayNote(page));
test('AC-47: after a change, Undo of an import is gone', ({ page }) =>
  check.undoGone(page));
test('AC-48: the instructions are the skill without its settings', ({ page }) =>
  check.copySkill(page));
test('AC-49: none of my work is in the skill', ({ page }) =>
  check.noWorkInSkill(page));
test('AC-50: the example in the skill imports', ({ page }) =>
  check.skillExample(page));
test('AC-51: the skill says what the tool does', ({ page }) =>
  check.skillRules(page));
test('AC-52: when copying is blocked, the text is selected', ({ page }) =>
  check.blockedCopy(page));
test('AC-53: the skill is one file in a zip', ({ page }) => check.zip(page));
test('AC-54: Tab reaches everything', ({ page }) => check.tabOrder(page));
async function byKeyboard({ page }) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const { keyboard } = page;
  await page.goto('/tools/lookup-builder');
  const go = async (goal) => {
    await goal.focus();
    await keyboard.press('Enter');
  };
  const button = (name) => page.getByRole('button', { name, exact: true });
  const typeRows = async (name, rows) => {
    await expect(box(page, name)).toBeFocused();
    await keyboard.insertText(lines(rows));
    await go(table(page, name).getByRole('button', { name: 'Use these rows' }));
  };
  await go(button('Start your first lookup'));
  await opened(page);
  await box(page, FIRST).focus();
  await typeRows(FIRST, ORDERS);
  await typeRows(SECOND, PRICES);
  await go(button('Match on Product'));
  await expect(bring(page, 'Name')).toBeFocused();
  await keyboard.press('Space');
  await bring(page, 'Price').focus();
  await keyboard.press('Space');
  await expect(result(page).getByRole('row')).toHaveCount(5);
  await go(button('Copy the XLOOKUP formula for Price'));
  await expect(status(page)).toContainText('Copied.');
  await go(button('Delete lookup'));
  await expect(button('Start your first lookup')).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await keyboard.press('Tab');
  await expect(button('Undo')).toBeFocused();
  await keyboard.press('Enter');
  await expect(result(page).getByRole('row')).toHaveCount(5);
}
test('AC-55: everything works with only a keyboard', byKeyboard);
test('AC-56: the longest texts never scroll the page sideways', ({ page }) =>
  check.narrow(page));

test('AC-56: neither do long values, headings and formulas', async ({
  page,
}) => {
  const long = 'x'.repeat(80);
  await startTables(
    page,
    [`${long}|b`, `${long}${long}|1`],
    [`${long}|${long}2`, `${long}${long}|${long}`],
  );
  await first(page).selectOption({ index: 1 });
  await second(page).selectOption({ index: 1 });
  await page.getByRole('checkbox').nth(1).check();
  await expect(result(page).getByRole('table')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
  // The longest formula goes on under itself.
  const { clientWidth, scrollWidth } = await formula(page)
    .locator('pre')
    .first()
    .evaluate((box) => ({
      clientWidth: box.clientWidth,
      scrollWidth: box.scrollWidth,
    }));
  expect(scrollWidth).toBe(clientWidth);
});

test('in one column, a finished lookup opens with its result in view', async ({
  page,
}) => {
  test.skip(!isOneColumn(page), 'With two sides there is room for both');
  await page.goto('/tools/lookup-builder/sample');
  await tool.open(page, 'Price for each order');
  await expect(part(page, 'The two tables')).toContainText(
    '40 rows, and 38 to look in on Prices',
  );
  await expect(box(page, FIRST)).toHaveCount(0);
  await expect(found(page)).toBeInViewport();
});

// spreadsheets.spec.js looks through every file of the live site.
// The same work on a build like the live one. What works the same everywhere is tested
// above, on a preview.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  test('AC-57: everything of this tool is there', ({ page }) =>
    expectOpen(page, {
      id: 'lookup-builder',
      name: 'Lookup builder',
      need: 'bring a column over from another sheet',
    }));
  test('AC-57: the samples open', ({ page }) => check.samples(page));
  test('AC-57: a CSV comes back whole', ({ page }) => check.csvBack(page));
  test('AC-57: copied Markdown comes back whole', ({ page }) =>
    check.markdownBack(page));
  test('AC-57: import adds, and Undo takes only that back', ({ page }) =>
    check.importAdds(page));
  test('AC-57: the example in the skill imports', ({ page }) =>
    check.skillExample(page));
  test('AC-57: everything works with only a keyboard', byKeyboard);
  test('AC-57: the longest texts never scroll the page sideways', ({ page }) =>
    check.narrow(page));
});

test('AC-58: the samples show every status', ({ page }) => check.samples(page));
test('AC-59: samples and own lookups stay apart', ({ page }) =>
  check.ownApart(page));

const COPY = 'Copy what was found';
test('AC-60: what was found is copied, with more values than the page has', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const odd = Array.from({ length: 62 }, (_, at) => `Q-${101 + at}|1`);
  await startTables(page, ['Product|Amount', ...odd]);
  await match(page, 'Product', 'Product', 'Price');
  await expect(found(page)).toContainText('62 values have no match');
  await expect(
    page.getByRole('button', { name: COPY }),
  ).toHaveAccessibleDescription('The copy has values from your sheet.');
  await field(page, 'Keep it because').fill('Gift cards');
  const text = await copied(page, COPY);
  expect(text).toContain('Q-149; Q-150 and 12 more.');
  expect(text).not.toContain('Q-151');
  expect(text).toContain('Keep it because: Gift cards');
});
test('AC-61: after a refresh the copy has no values, and an unchecked lookup has no button', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startTables(page);
  await expect(page.getByRole('button', { name: COPY })).toHaveCount(0);
  await match(page, 'Product', 'Product', 'Price');
  await expect(page.getByRole('button', { name: COPY })).toBeVisible();
  await page.waitForTimeout(700); // Every change is saved in half a second.
  await page.reload();
  await expect(found(page)).toContainText(
    'Your rows are gone, so the copy has no values.',
  );
  const text = await copied(page, COPY);
  expect(text).toContain('1 value has no match.');
  expect(text).not.toContain('P-17');
  expect(text).toContain(
    "The rows weren't open any more, so this has no values.",
  );
});
test('AC-62: nothing in the copy can run in a sheet', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startTables(page, ['Product|Amount', '=1+1|2', 'P-01|1']);
  await match(page, 'Product', 'Product', 'Price');
  await field(page, 'Name of the lookup').fill('=1+1');
  const text = await copied(page, COPY);
  expect(text).toContain('no match: =1+1');
  for (const own of text.split('\n').filter(Boolean))
    expect(own).toMatch(/^(•|[A-Z])/);
});

test('"Copy" right after typing gives the formula of what was typed', async ({
  page,
}) => {
  await startPrices(page);
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    navigator.clipboard.writeText = (text) => {
      window.copied = text;
      return Promise.resolve();
    };
  });
  await field(page, 'When nothing is found, show').fill('not there');
  await formula(page).getByRole('button', { name: /^Copy/ }).first().click();
  expect(await page.evaluate(() => window.copied)).toContain('"not there"');
});

test('a box ticked right after typing stays ticked', async ({ page }) => {
  await startPrices(page);
  await page.waitForTimeout(700);
  const none = field(page, 'When nothing is found, show');
  const semicolon = page.getByRole('checkbox', { name: 'My sheet uses ;' });
  await none.fill('not there');
  await semicolon.click();
  await expect(semicolon).toBeChecked();
  // The words next to it work too, and the space bar.
  await none.fill('not here');
  await page.getByText('My sheet uses ;', { exact: true }).click();
  await expect(semicolon).not.toBeChecked();
  await none.fill('nowhere');
  await semicolon.press('Space');
  await expect(semicolon).toBeChecked();
});

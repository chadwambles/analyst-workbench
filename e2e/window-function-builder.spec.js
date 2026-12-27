import { exampleOf } from '../src/tools/window-function-builder/example.js';
import { sheet } from '../src/tools/window-function-builder/logic.js';
import {
  ORDER,
  queryOf,
  REGIONS,
  REGIONS_COPY,
  REGIONS_TEXT,
  SALES,
} from '../src/tools/window-function-builder/testQuery.js';
import { typeChoice } from './keyboard.js';
import {
  callout,
  canAdd,
  choice,
  copied,
  extraWidth,
  field,
  pasteText,
  press,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/window-function-builder.md has a test here. The SQL runs on
// a real PostgreSQL in sql.test.js. What works the same in every tool of this kind is
// checked by sheet.js.

const tool = toolFor(sheet, {
  id: 'window-function-builder',
  titleLabel: 'What the query is for',
  status: 'Say what you want',
  statuses: [
    'Say what you want',
    'Name the table',
    'Say which number',
    'Add a column',
    'Name every column',
    'Say when it starts again',
    'Say what to do with ties',
    'Say how many rows',
    "Don't leave it to chance",
    'Order by something else',
    'Ready',
  ],
  table: 'order',
  label: 'Column',
  other: { part: 'way', value: 'down' },
  good: { title: REGIONS.title, text: REGIONS_COPY },
  csv: {
    name: 'window-queries.csv',
    header:
      "query,what you want,table,column with the number,rows back,what to show,rows in the average,the first rows,keep only the first,start again,start again for each,ties,after two in first place,why that's fine,database,row,column,which comes first,found,missing,query number",
    items: [
      {
        ...SALES,
        table: 'shop.sales',
        again: 'yes',
        restart: 'region, year',
        ties: 'any',
        rows: [{ name: 'region' }, { name: '=x', way: 'down' }],
      },
    ],
    lines: [
      'Nothing in it,,,,1,The number in that row,3,Average what is there,,,,,"3, one place is skipped",,PostgreSQL,,,,,Say what you want,1',
      'Sales,A running total,shop.sales,amount,1,The number in that row,3,Average what is there,,"Yes, for each group","region, year","Yes, and either one can come first","3, one place is skipped",,PostgreSQL,1,region,Lowest or oldest first,Left to chance; In both,Don\'t leave it to chance,2',
      'Sales,A running total,shop.sales,amount,1,The number in that row,3,Average what is there,,"Yes, for each group","region, year","Yes, and either one can come first","3, one place is skipped",,PostgreSQL,2,\'=x,Highest or newest first,Left to chance; In both,Don\'t leave it to chance,2',
    ],
  },
  skill: 'plan-window-function',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'in what order',
    'when it starts again',
    'rows that are alike',
    'Never guess',
    'Never run',
  ],
  // The example under "Exports" in the spec.
  example: { title: REGIONS.title, detail: '2 columns.' },
  stops: [
    'What you want',
    'Table',
    'Column with the number',
    ...[1, 2].flatMap((number) => [
      `Column, column ${number}`,
      `Which comes first, column ${number}`,
      `Delete column ${number}`,
    ]),
    'Add a column',
    'Add several at once',
    'Does it start again?',
    'Start again for each',
    'Can two rows be alike?',
    'Database',
    'What it does',
    'Copy SQL',
    // The SQL and the example can scroll, so the keyboard has to reach them. The spec
    // doesn't name the box of the SQL.
    expect.stringMatching(/\S/),
    'Good to know',
    'An example',
    'An example, scrolls',
  ],
  heading: 'Need a running total, a rank, or the change since last month?',
  text: 'Say what you want in plain words. You get the SQL, a sentence that says what it does, and a small example of what it returns. The tool also asks what people forget: what order the rows go in, when it starts again, and what to do with ties.',
  samples: 17,
});
const { check } = tool;

test('AC-1: the first query is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new query goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted query comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new column is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted column comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a query with 5 columns is full, and says so', ({ page }) =>
  check.full(page));

const REASON = 'We only take a quick look';
const DATE = [{ name: 'ordered_on' }];
const REGION = { again: 'yes', restart: 'region' };
const FIRST_SHORT = "When there aren't enough rows yet";
const ALIKE = 'Can two rows be alike?';
const WHY = "Why that's fine";
const EITHER = 'Yes, and either one can come first';
const SAME = 'Yes, and they get the same result';
const CHANCE = 'Rows that are alike can change places each time you run it.';

// The query called "Mine", which is Ready but for these parts.
const startQuery = (page, parts = {}, order = ORDER) =>
  tool.start(page, [{ ...SALES, title: 'Mine', ...parts, rows: order }]);
async function type(page, name, text) {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
}
// The focus goes to the dropdown first, as with a mouse. A field that has it stays.
async function choose(page, name, label) {
  await choice(page, name).focus();
  await choice(page, name).selectOption({ label });
}

const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
async function expectStatus(page, words) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${words}`]);
  await tool.open(page, 'Mine');
}
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);

// The box of the SQL may have the same name as the part around it.
const region = (page, name) =>
  page.getByRole('region', { name, exact: true }).first();
const sqlBox = (page) => region(page, 'The SQL');
const example = (page) =>
  region(page, 'An example').getByRole('table', {
    name: 'An example',
    exact: true,
  });
const inPart = (page, name, words) =>
  region(page, name).getByText(words, { exact: true });
async function expectReady(page) {
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
  await expect(sqlBox(page)).toContainText('SELECT');
  await expect(example(page)).toBeVisible();
}
// The example as it shows, with the names on top.
const shown = (page) =>
  example(page)
    .locator('tr')
    .evaluateAll((rows) =>
      rows.map(({ cells }) =>
        [...cells].map((cell) => cell.textContent.trim()),
      ),
    );
// The last column of it.
async function results(page) {
  await expect(example(page)).toBeVisible();
  return (await shown(page)).slice(1).map((cells) => cells.at(-1));
}

test('AC-11: only the fields that fit show, and the others keep what they hold', async ({
  page,
}) => {
  await startQuery(page);
  const VALUE = 'Column with the number';
  const all = {
    [VALUE]: field(page, VALUE),
    'How many rows back': field(page, 'How many rows back'),
    'What to show': choice(page, 'What to show'),
    'Rows in the average': field(page, 'Rows in the average'),
    [FIRST_SHORT]: choice(page, FIRST_SHORT),
    'Keep only the first': field(page, 'Keep only the first'),
  };
  const expectFields = async (want, names) => {
    await choose(page, 'What you want', want);
    await expect(field(page, 'Table')).toBeVisible();
    for (const [name, box] of Object.entries(all)) {
      await expect(box).toHaveCount(names.includes(name) ? 1 : 0);
    }
  };
  await expectFields('A running total', [VALUE]);
  await expectFields('A rank', ['Keep only the first']);
  await type(page, 'Keep only the first', '4');
  await expectFields('The row before', [
    VALUE,
    'How many rows back',
    'What to show',
  ]);
  await expect(all['How many rows back']).toHaveValue('1');
  await type(page, 'How many rows back', '7');
  await expectFields('A moving average', [
    VALUE,
    'Rows in the average',
    FIRST_SHORT,
  ]);
  await expect(all['Rows in the average']).toHaveValue('3');
  await type(page, 'Rows in the average', '5');
  await expectFields('A share of the total', [VALUE]);

  await choose(page, 'What you want', 'A rank');
  await expect(all['Keep only the first']).toHaveValue('4');
  await choose(page, 'What you want', 'The row before');
  await expect(all['How many rows back']).toHaveValue('7');
  await expect(all[VALUE]).toHaveValue('amount');
  await choose(page, 'What you want', 'A moving average');
  await expect(all['Rows in the average']).toHaveValue('5');
});

test('AC-12: a new query asks one thing after the other', async ({ page }) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await expectCallout(page, 'What do you want to know about each row?');
  await pressCallout(page, 'Go to "What you want"');
  await expect(choice(page, 'What you want')).toBeFocused();
  await choose(page, 'What you want', 'A running total');

  await expectCallout(page, 'Which table are the rows in?');
  await pressCallout(page, 'Go to "Table"');
  await expect(field(page, 'Table')).toBeFocused();
  await type(page, 'Table', 'sales');

  await expectCallout(page, 'Which column has the number to add up?');
  await pressCallout(page, 'Go to "Column with the number"');
  await expect(field(page, 'Column with the number')).toBeFocused();
  await type(page, 'Column with the number', 'amount');

  await expectCallout(
    page,
    'In what order do the rows go? Without an order, a running total means nothing.',
  );
  await pressCallout(page, 'Add a column');
  await expect(tool.cell(page, 1)).toBeFocused();
  await type(page, 'Column, column 1', 'ordered_on');

  await expectCallout(
    page,
    'Does it cover all rows, or start again for each customer, region or month?',
  );
  await pressCallout(page, 'Go to "Does it start again?"');
  await expect(choice(page, 'Does it start again?')).toBeFocused();
  await choose(page, 'Does it start again?', 'Yes, for each group');
  await expectCallout(
    page,
    'What does it start again for? Write the column, such as region.',
  );
  await pressCallout(page, 'Go to "Start again for each"');
  await expect(field(page, 'Start again for each')).toBeFocused();
  await type(page, 'Start again for each', 'region');

  await expectCallout(
    page,
    'Can two rows have the same "ordered_on"? If so, the order doesn\'t say which comes first.',
  );
  await pressCallout(page, `Go to "${ALIKE}"`);
  await expect(choice(page, ALIKE)).toBeFocused();
  await choose(page, ALIKE, 'No');
  await expectReady(page);
});

test('AC-13: a number of rows that cannot be used is named', async ({
  page,
}) => {
  for (const [want, name, bad, good, message] of [
    [
      'average',
      'Rows in the average',
      '1',
      '2',
      'A moving average needs a whole number of rows from 2 to 1,000.',
    ],
    [
      'before',
      'How many rows back',
      '0',
      '1',
      '"How many rows back" needs a whole number from 1 to 1,000.',
    ],
    [
      'rank',
      'Keep only the first',
      'abc',
      '',
      '"Keep only the first" needs a whole number from 1 to 100,000. Or leave it empty.',
    ],
  ]) {
    await startQuery(page, { want });
    await type(page, name, bad);
    await expectCallout(page, message);
    await expectStatus(page, 'Say how many rows');
    await pressCallout(page, `Go to "${name}"`);
    await expect(field(page, name)).toBeFocused();
    await type(page, name, good);
    await expectReady(page);
  }
});

test('AC-14: a name with an open quote says why it cannot be used', async ({
  page,
}) => {
  await startQuery(page, REGION);
  for (const [name, good, message] of [
    ['Table', 'sales', 'The name of the table'],
    [
      'Column with the number',
      'amount',
      'The name of the column with the number',
    ],
    ['Column, column 2', 'order_id', 'The name of column 2'],
    ['Start again for each', 'region', 'Under "Start again for each", a name'],
  ]) {
    await type(page, name, `"${good}`);
    await expectCallout(
      page,
      `${message} can't be used: the name has an open quote.`,
    );
    await type(page, name, good);
    await expectReady(page);
  }
});

test('AC-15: a share has no order and no question about ties', async ({
  page,
}) => {
  await startQuery(page, { want: '', ties: '' }, DATE);
  await choose(page, 'What you want', 'A share of the total');
  await expect(region(page, 'The order')).toHaveCount(0);
  await expect(choice(page, ALIKE)).toHaveCount(0);
  await expect(choice(page, 'Does it start again?')).toBeVisible();
  await expectCounts(page, ['0 columns', '0 to look at', '0 kept']);
  await expectReady(page);
});

test('AC-16: rows left to chance need a reason, or another answer', async ({
  page,
}) => {
  await startQuery(page, {}, DATE);
  await expect(region(page, 'What was found')).toHaveCount(0);
  await expect(field(page, WHY)).toHaveCount(0);
  await choose(page, ALIKE, EITHER);
  await expectCallout(
    page,
    "When two rows are alike, the database chooses which comes first, and it can choose differently next time. Add a column that decides, such as an ID, or say why it's fine.",
  );
  await expect(inPart(page, 'What was found', CHANCE)).toBeVisible();
  await expectStatus(page, "Don't leave it to chance");
  await type(page, WHY, '   ');
  await expectStatus(page, "Don't leave it to chance");
  await type(page, WHY, REASON);
  await expectReady(page);

  await type(page, WHY, '');
  await expectStatus(page, "Don't leave it to chance");
  await pressCallout(page, 'Add a column');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 'Column, column 2', 'order_id');
  await choose(page, ALIKE, 'No');
  await expect(region(page, 'What was found')).toHaveCount(0);
  await expectReady(page);
});

test('AC-17: two rows that are alike cannot both be the row before', async ({
  page,
}) => {
  await startQuery(page, { want: 'before' }, DATE);
  await choose(page, ALIKE, SAME);
  await expectCallout(
    page,
    'Two rows that are alike can\'t both be the row before. Add a column that decides, such as an ID, and then choose "No".',
  );
  await expectStatus(page, 'Say what to do with ties');
  await pressCallout(page, `Go to "${ALIKE}"`);
  await expect(choice(page, ALIKE)).toBeFocused();
});

test('AC-18: a column in the order and in the groups needs a reason', async ({
  page,
}) => {
  await startQuery(page, REGION, [{ name: 'Region' }, ...ORDER]);
  await type(page, 'Column, column 1', 'region');
  await expectCallout(
    page,
    '"region" is the same for every row in its group, so it can\'t decide the order. Take it out, or say why it\'s fine.',
  );
  await expect(
    inPart(
      page,
      'What was found',
      "region is the same for every row in its group, so it can't decide the order.",
    ),
  ).toBeVisible();
  await expectStatus(page, 'Order by something else');
  await pressCallout(page, 'Go to column 1');
  await expect(tool.cell(page, 1)).toBeFocused();
  await type(page, WHY, REASON);
  await expectReady(page);
});

test('AC-19: with the same place, a place can be skipped or not', async ({
  page,
}) => {
  const AFTER = 'After two in first place comes';
  await startQuery(page, { want: 'rank' }, DATE);
  await expect(choice(page, AFTER)).toHaveCount(0);
  await choose(page, ALIKE, SAME);
  await expect(choice(page, AFTER).locator('option:not([hidden])')).toHaveText([
    '3, one place is skipped',
    '2, no place is skipped',
  ]);
  await expect(sqlBox(page)).toContainText(/\bRANK\(/);
  await choose(page, AFTER, '2, no place is skipped');
  await expect(sqlBox(page)).toContainText('DENSE_RANK(');
  await expectReady(page);
  await choose(page, 'What you want', 'A running total');
  await expect(choice(page, AFTER)).toHaveCount(0);
});

test('AC-20: a finding with a reason still shows, and is counted as kept', async ({
  page,
}) => {
  await startQuery(page, { ties: 'any' });
  await expectCounts(page, ['2 columns', '1 to look at', '0 kept']);
  await type(page, WHY, REASON);
  await expectCounts(page, ['2 columns', '0 to look at', '1 kept']);
  await expect(inPart(page, 'What was found', CHANCE)).toBeVisible();
  await expect(inPart(page, 'What was found', `Kept: ${REASON}`)).toBeVisible();
  await expectReady(page);
});

// That these are the rows PostgreSQL returns, with their decimals, is in sql.test.js.
test('AC-21, AC-23: the page shows the example for every choice', async ({
  page,
}) => {
  for (const parts of [
    { want: 'total' },
    { want: 'rank' },
    { want: 'before' },
    { want: 'average', short: 'empty' },
    { want: 'share', ...REGION },
  ]) {
    await startQuery(page, parts);
    await expect(
      inPart(page, 'An example', 'These rows are made up.'),
    ).toBeVisible();
    const { columns, rows } = exampleOf(queryOf(parts));
    expect(await shown(page)).toEqual([
      columns,
      ...rows.map((row) => row.map((cell) => cell || '(empty)')),
    ]);
  }
});

test('AC-22: only the first 3 of each group stay', async ({ page }) => {
  await startQuery(page, { want: 'rank', ...REGION });
  await type(page, 'Keep only the first', '3');
  await expect
    .poll(() => results(page))
    .toEqual(['1', '2', '3', '1', '2', '3']);
  await expect(sqlBox(page)).toContainText('WHERE');
  await expect(region(page, 'What it does')).toContainText(
    'Only places 1 to 3 are kept.',
  );
});

test('AC-24, AC-25: names get the quotes of the database, with a line about what was tested', async ({
  page,
}) => {
  await startQuery(page, { table: 'order' }, [{ name: 'order date' }]);
  await expect(choice(page, 'Database').locator('option')).toHaveText([
    'PostgreSQL',
    'SQL Server',
    'MySQL',
  ]);
  for (const [database, ...names] of [
    ['PostgreSQL', '"order"', '"order date"'],
    ['SQL Server', '[order]', '[order date]'],
    ['MySQL', '`order`', '`order date`'],
  ]) {
    await choose(page, 'Database', database);
    for (const name of names) await expect(sqlBox(page)).toContainText(name);
    await expect(
      region(page, 'Good to know').getByRole('listitem').last(),
    ).toHaveText(
      {
        PostgreSQL: 'We tested this SQL on PostgreSQL.',
        'SQL Server':
          "We haven't tested this SQL on SQL Server. Try it on a few rows first.",
        MySQL: 'We tested this SQL on MySQL 8.0. It needs MySQL 8 or later.',
      }[database],
    );
  }
});

test('AC-26: the SQL is copied as it shows', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startQuery(page, REGION);
  const text = await copied(page, 'Copy SQL');
  expect(text).toContain('SELECT');
  expect(text.trim()).toBe((await sqlBox(page).textContent()).trim());
});

test('AC-27: with something missing there is no SQL and no example', async ({
  page,
}) => {
  await startQuery(page);
  await expectReady(page);
  await type(page, 'Table', '');
  await expect(
    page.getByText(/\bSELECT\b/).filter({ visible: true }),
  ).toHaveCount(0);
  await expect(example(page)).toHaveCount(0);
  await expect(page.getByText('Adds up "amount"')).toHaveCount(0);
  await expect(page.getByText('We tested this SQL')).toHaveCount(0);
  await type(page, 'Table', 'sales');
  await expectReady(page);
});

test('AC-28: one sentence says what the query does', async ({ page }) => {
  await startQuery(page, { again: 'yes', restart: 'region, year' });
  await expect(
    inPart(
      page,
      'What it does',
      'Adds up "amount" from the first row to this one. The rows go by "ordered_on" (lowest or oldest first), then "order_id" (lowest or oldest first). It starts again for each "region" and "year".',
    ),
  ).toBeVisible();
  await choice(page, 'Which comes first, column 1').selectOption({
    label: 'Highest or newest first',
  });
  await choose(page, 'Does it start again?', 'No, it covers all rows');
  await expect(
    inPart(
      page,
      'What it does',
      'Adds up "amount" from the first row to this one. The rows go by "ordered_on" (highest or newest first), then "order_id" (lowest or oldest first). It doesn\'t start again.',
    ),
  ).toBeVisible();
});

test('AC-29: the example shows what happens to two rows that are alike', async ({
  page,
}) => {
  const line = inPart(
    page,
    'An example',
    'Some of these rows are alike. Next time, they can come in a different order.',
  );
  const twice = async () => {
    const all = await results(page);
    return all.length - new Set(all).size;
  };
  await startQuery(page, { want: 'rank' }, DATE);
  expect(await twice()).toBe(0);
  await expect(line).toHaveCount(0);
  await choose(page, ALIKE, SAME);
  await expect.poll(twice).toBe(1);
  await expect(line).toHaveCount(0);
  await choose(page, ALIKE, EITHER);
  await expect.poll(twice).toBe(0);
  await expect(line).toBeVisible();
  // The first column is the date.
  const dates = (await shown(page)).slice(1).map(([date]) => date);
  expect(dates.length - new Set(dates).size).toBe(1);
});

test('AC-30: with everything in order it is ready, and nothing is missing', async ({
  page,
}) => {
  await startQuery(page);
  await expectReady(page);
  await expectCounts(page, ['2 columns', '0 to look at', '0 kept']);
});

test('AC-41: the example of the spec, as an agent sends it, is ready', async ({
  page,
}) => {
  await page.goto(tool.path);
  await tool.openImport(page);
  await pasteText(page, REGIONS_TEXT);
  await expect(canAdd(page)).toHaveText([`${REGIONS.title}2 columns. Ready`]);
  await press(page, 'Add 1 query');
  await expect(field(page, 'Start again for each')).toHaveValue('region');
  await expect(callout(page)).toHaveCount(0);
});

test('AC-56: the dropdowns can be used by keyboard', async ({ page }) => {
  await startQuery(page, { want: '', again: '', ties: '' });
  for (const [name, start, chosen] of [
    ['What you want', 'A rank', 'A rank'],
    ['Does it start again?', 'No', 'No, it covers all rows'],
    [ALIKE, 'No', 'No'],
  ]) {
    await choice(page, name).focus();
    await typeChoice(page, start);
    await page.keyboard.press('Tab');
    await expect(choice(page, name).locator('option:checked')).toHaveText(
      chosen,
    );
  }
  await expectReady(page);
});

test('AC-58: long names in the results do not widen the page', async ({
  page,
}) => {
  const long = (letter) => letter.repeat(100);
  await startQuery(
    page,
    {
      table: 't'.repeat(200),
      value: long('v'),
      again: 'yes',
      // 149 + 2 + 149 = 300.
      restart: `${'r'.repeat(149)}, ${'s'.repeat(149)}`,
      ties: 'any',
      why: 'w'.repeat(200),
    },
    ['a', 'b', 'c', 'd', 'e'].map((letter) => ({ name: long(letter) })),
  );
  await expect(sqlBox(page)).toContainText('t'.repeat(200));
  await expect(example(page)).toBeVisible();
  await expect(region(page, 'What was found')).toContainText('w'.repeat(200));
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-31: a refresh keeps the work and the open query', ({ page }) =>
  check.refresh(page));

test('AC-32: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-33: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-34: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-35: a ready query is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-36: the CSV has a row for each column', ({ page }) => check.csv(page));

test('AC-37: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-38: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-39: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-40: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-41: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-42: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-43: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-44: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-45: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-46: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-47: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-48: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-49: Undo of an import goes away once an imported query is changed', ({
  page,
}) => check.undoGone(page));

test('AC-50: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-51: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-52: the instructions pasted into Import give one ready query', ({
  page,
}) => check.skillExample(page));

test('AC-53: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-54: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-55: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-56: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-57: a query is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-58: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-59: the samples show every status', ({ page }) => check.samples(page));

test('AC-60: changing a sample leaves my own queries alone', ({ page }) =>
  check.ownApart(page));

test('AC-11, AC-12: with a rank, the first press in "Table" keeps the cursor there', async ({
  page,
}) => {
  await startQuery(page, { want: 'rank' });
  await type(page, 'Keep only the first', '');
  await type(page, 'Table', '');
  await field(page, 'Keep only the first').click();
  await expect(field(page, 'Column with the number')).toHaveCount(0);
  await field(page, 'Table').click();
  await page.keyboard.type('contest');
  await expect(field(page, 'Table')).toHaveValue('contest');
  await expect(field(page, 'Table')).toBeFocused();
  await expect(field(page, 'Column with the number')).toHaveCount(0);
});

test('AC-13: an empty number goes back to the usual one', async ({ page }) => {
  await startQuery(page, { want: 'average' });
  await field(page, 'Rows in the average').fill('');
  await expectCallout(
    page,
    'A moving average needs a whole number of rows from 2 to 1,000.',
  );
  // Where the list is not beside the page, going to it leaves the field.
  if (page.viewportSize().width >= 1100)
    await expectStatus(page, 'Say how many rows');
  await field(page, 'Table').click();
  await expect(field(page, 'Rows in the average')).toHaveValue('3');
  await expectReady(page);
});

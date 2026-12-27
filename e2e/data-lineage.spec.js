import { readFile } from 'node:fs/promises';
import { sheet } from '../src/tools/data-lineage/logic.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  press,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/data-lineage.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Monthly sales report

| Name | What it is | Gets its numbers from | What happens here | Who owns it | How it's updated | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cash register | Source |  |  | Store managers | By itself |  |  |
| Store list | Source |  | Says which region a store is in | Sales team | By hand | Two people check it on the first of the month | By hand |
| Sales by store | In between | Cash register, Store list | Adds up each day's sales | Data team | By itself |  |  |
| Monthly sales report | Report | Sales by store | One page for each region | Finance | By itself |  |  |
`;

const tool = toolFor(sheet, {
  id: 'data-lineage',
  titleLabel: 'What the map is of',
  status: 'Add a step',
  statuses: [
    'Add a step',
    'Name every step',
    'Rename a duplicate step',
    'Make it smaller',
    'Say what each step is',
    'Add a report',
    'Say where the numbers come from',
    'Add the missing step',
    'Find the source',
    'Break the loop',
    'Say who owns it',
    "Say how it's updated",
    'Check what is done by hand',
    'Plan for the step every report needs',
    'Ready',
  ],
  table: 'steps',
  label: 'Name',
  other: { part: 'who', value: 'Finance' },
  good: { title: 'Monthly sales report', text: GOOD },
  csv: {
    name: 'data-lineage-maps.csv',
    header:
      "map,row,name,what it is,gets its numbers from,what happens here,who owns it,how it's updated,keep it because,found,missing,map number",
    items: [
      {
        title: 'Shop',
        rows: [
          {
            name: 'Cash register',
            kind: 'source',
            who: 'Store managers',
            way: 'auto',
          },
          {
            name: 'Sales by store',
            kind: 'step',
            from: 'Cash register, Old list',
            does: 'Adds it up',
            way: 'hand',
            keep: 'Two people check it, on Monday',
          },
          {
            name: 'Monthly report',
            kind: 'report',
            from: 'Sales by store',
            who: 'Finance',
            way: 'hand',
          },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,Add a step,1',
      'Shop,1,Cash register,Source,,,Store managers,By itself,,,Check what is done by hand,2',
      'Shop,2,Sales by store,In between,"Cash register, Old list",Adds it up,,By hand,"Two people check it, on Monday",Missing step; No owner; By hand,Check what is done by hand,2',
      'Shop,3,Monthly report,Report,Sales by store,,Finance,By hand,,By hand,Check what is done by hand,2',
    ],
  },
  skill: 'map-data-lineage',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never make up a source or an owner',
    'write "Unknown"',
    'Start at the report',
    'what is behind it',
    'what is updated by hand',
    "Don't ask for the data itself",
    'Ask for notes without names',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Monthly sales report', detail: '4 steps.' },
  stops: [
    ...[1, 2, 3, 4].flatMap((number) => [
      ...[
        'Name',
        'What it is',
        'Gets its numbers from',
        'What happens here',
        'Who owns it',
        "How it's updated",
        'Keep it because',
      ].map((label) => `${label}, step ${number}`),
      `Delete step ${number}`,
    ]),
    'Add a step',
    'Add several at once',
    'The diagram',
    'Download picture',
    // The diagram can scroll, so the keyboard has to reach it.
    'Diagram, scrolls',
    'What was found',
    "What's behind each report",
    'Copy list',
    'Copy as plain text',
  ],
  absent: ['Gets its numbers from, step 1', 'Gets its numbers from, step 2'],
  heading: 'Where does that number come from?',
  text: 'List a report, the steps behind it, and the sources where its numbers start. The tool draws a diagram and points out weak spots: steps nobody owns, files updated by hand, sources nobody can name, loops, and a step that every report depends on.',
  samples: 20,
});
const { check } = tool;

test('AC-1: the first map is made, open, and ready for its title', ({ page }) =>
  check.first(page));

test('AC-2: a new map goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted map comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new step is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted step comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a map with 60 steps is full, and says so', ({ page }) =>
  check.full(page));

// The example, without what is done by hand.
const CASH = {
  name: 'Cash register',
  kind: 'source',
  who: 'Store managers',
  way: 'auto',
};
const STORES = {
  name: 'Store list',
  kind: 'source',
  does: 'Says which region a store is in',
  who: 'Sales team',
  way: 'auto',
};
const SALES = {
  name: 'Sales by store',
  kind: 'step',
  from: 'Cash register, Store list',
  does: "Adds up each day's sales",
  who: 'Data team',
  way: 'auto',
};
const REPORT = {
  name: 'Monthly sales report',
  kind: 'report',
  from: 'Sales by store',
  does: 'One page for each region',
  who: 'Finance',
  way: 'auto',
};
const WEEKLY = {
  name: 'Weekly totals',
  kind: 'report',
  from: 'Cash register',
  who: 'Store managers',
  way: 'auto',
};
const REASON = 'Two people check it';
const FROM = 'Gets its numbers from';
const KEEP = 'Keep it because';
const NOTHING = 'No weak spots found so far.';
const ONLY =
  "This only looks at what you filled in. It doesn't look at your files or systems.";

const startSteps = (page, ...rows) =>
  tool.start(page, [{ title: 'Mine', rows }]);
async function type(page, number, label, text) {
  const cell = tool.cell(page, number, label);
  await cell.fill(text);
  await cell.press('Tab');
}
const dropdown = (page, label, number) =>
  choice(page, `${label}, step ${number}`);
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}
async function expectReady(page) {
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
}
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
const region = (page, name) => page.getByRole('region', { name, exact: true });
const found = (page) => region(page, 'What was found');
const behind = (page) => region(page, "What's behind each report");
const diagram = (page) => region(page, 'The diagram');
const picture = (page) =>
  diagram(page).getByRole('img', { name: 'Diagram of Mine.', exact: true });

// How the parts are set apart is not in the spec, so spaces do not count.
const withoutSpaces = (text) => text.replace(/\s+/g, '');
// All that the list says: [[number, name, ...lines]].
const expectFound = (page, all) =>
  expect
    .poll(async () =>
      (await found(page).getByRole('listitem').allTextContents()).map(
        withoutSpaces,
      ),
    )
    .toEqual(all.map((parts) => withoutSpaces(parts.join(''))));

test('AC-11: every step needs a name of its own', async ({ page }) => {
  await startSteps(page, CASH, { ...STORES, name: '   ' }, SALES, REPORT);
  await expectCallout(page, 'Step 2 has no name. What do people call it?');
  await expectStatus(page, 'Name every step');
  await pressCallout(page, 'Go to step 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'Name', 'Cash register');

  await expectCallout(
    page,
    'Step 2 has the same name as step 1, "Cash register". Rename one of them, or delete it.',
  );
  await expectStatus(page, 'Rename a duplicate step');
  await pressCallout(page, 'Go to step 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'Name', 'Store list');
  await expectReady(page);
});

test('AC-12: it asks what a step is, and then for a report', async ({
  page,
}) => {
  await startSteps(page, { ...CASH, kind: '' });
  await expectCallout(
    page,
    'Is "Cash register" where the numbers start, a report, or something in between?',
  );
  await expectStatus(page, 'Say what each step is');
  await pressCallout(page, 'Go to step 1');
  const kind = dropdown(page, 'What it is', 1);
  await expect(kind).toBeFocused();
  await expect(kind.locator('option')).toHaveText([
    'Choose',
    'Source',
    'In between',
    'Report',
  ]);
  await kind.selectOption({ label: 'Source' });

  await expectCallout(
    page,
    'Which report do these numbers end up in? If it\'s already in the table, choose "Report" under "What it is".',
  );
  await expectStatus(page, 'Add a report');
  await pressCallout(page, 'Add a report');
  await expect(tool.cell(page, 2)).toBeFocused();
  await expect(dropdown(page, 'What it is', 2)).toHaveValue('report');
});

test('AC-13: a report gets its numbers from something', async ({ page }) => {
  await startSteps(page, CASH, { ...REPORT, from: ' ' });
  await expectCallout(
    page,
    'What does "Monthly sales report" get its numbers from? If nobody knows, write "Unknown".',
  );
  await expectStatus(page, 'Say where the numbers come from');
  await pressCallout(page, 'Go to step 2');
  await expect(tool.cell(page, 2, FROM)).toBeFocused();
  await type(page, 2, FROM, 'Cash register');
  await expectReady(page);
});

test('AC-14: the button adds the step that is missing', async ({ page }) => {
  await startSteps(page, CASH, SALES, REPORT);
  await expectCallout(
    page,
    '"Sales by store" gets its numbers from "Store list", but that isn\'t in the table. Add it, or say why it\'s fine under "Keep it because".',
  );
  await expectStatus(page, 'Add the missing step');
  await pressCallout(page, 'Add "Store list"');
  await expect(tool.cell(page, 4)).toHaveValue('Store list');
  await expect(tool.cell(page, 5)).toHaveCount(0);
  await expectStatus(page, 'Say what each step is');
});

test('AC-15: a name with commas is one link when it stands alone', async ({
  page,
}) => {
  const fees = 'Sales, returns and fees';
  await startSteps(page, { ...CASH, name: fees }, STORES, {
    ...WEEKLY,
    from: fees,
  });
  await expectReady(page);
  await expect(behind(page).getByRole('listitem')).toHaveText([
    'Weekly totals. Gets its numbers from: Sales, returns and fees. Owner: Store managers.',
    'Sales, returns and fees. Owner: Store managers.',
  ]);
  await type(page, 1, 'Name', 'Cash register');
  await type(page, 3, FROM, 'Cash register, store list');
  await expectReady(page);
  await expect(behind(page).getByRole('listitem')).toHaveCount(3);
});

test('AC-16: a source that nobody can name is asked for', async ({ page }) => {
  await startSteps(page, CASH, SALES, REPORT);
  for (const text of ['Unknown', '?']) {
    await type(page, 2, FROM, text);
    await expectCallout(
      page,
      'Nobody can say where some of the numbers in "Sales by store" come from. Who built it, or who would notice if it stopped? If you can\'t find out, say why that\'s OK under "Keep it because".',
    );
    await expectStatus(page, 'Find the source');
    await expectFound(page, [
      [
        2,
        'Sales by store',
        'Nobody can say where some of its numbers come from.',
      ],
    ]);
    await expect(diagram(page)).not.toContainText('not in the table');
    await expect(behind(page)).not.toContainText('Not in the table');
  }
  await pressCallout(page, 'Go to step 2');
  await expect(tool.cell(page, 2, FROM)).toBeFocused();
});

test('AC-17: a loop is named, and so is a step with its own name', async ({
  page,
}) => {
  await startSteps(
    page,
    CASH,
    { ...SALES, from: 'Store list' },
    { ...STORES, kind: 'step', from: 'Sales by store' },
    REPORT,
  );
  await expectCallout(
    page,
    '"Sales by store" and "Store list" get their numbers from each other. Which one comes first? Take the other one out of its "Gets its numbers from", or say why the loop is fine under "Keep it because".',
  );
  await expectStatus(page, 'Break the loop');
  await pressCallout(page, 'Go to step 2');
  await expect(tool.cell(page, 2, FROM)).toBeFocused();
  await type(page, 2, FROM, 'Cash register, Sales by store');
  await expectCallout(
    page,
    '"Sales by store" gets its numbers from itself. Take its own name out.',
  );
  await expectStatus(page, 'Break the loop');
  await type(page, 2, FROM, 'Cash register');
  await expectReady(page);
});

test('AC-18: someone has to own it', async ({ page }) => {
  await startSteps(page, CASH, STORES, { ...SALES, who: '' }, REPORT);
  const message = 'Who do you call when "Sales by store" is wrong?';
  await expectCallout(page, message);
  await pressCallout(page, 'Go to step 3');
  await expect(tool.cell(page, 3, 'Who owns it')).toBeFocused();
  for (const nobody of ['nobody', '?', '  ']) {
    await type(page, 3, 'Who owns it', nobody);
    await expectCallout(page, message);
    await expectStatus(page, 'Say who owns it');
    await type(page, 3, 'Who owns it', 'Data team');
    await expectReady(page);
  }
});

test('AC-19: it asks how a step is updated, and about what is done by hand', async ({
  page,
}) => {
  await startSteps(page, CASH, { ...STORES, way: '' }, SALES, REPORT);
  await expectCallout(
    page,
    'Does "Store list" update by itself, or does someone do it by hand?',
  );
  await expectStatus(page, "Say how it's updated");
  await pressCallout(page, 'Go to step 2');
  const way = dropdown(page, "How it's updated", 2);
  await expect(way).toBeFocused();
  await expect(way.locator('option')).toHaveText([
    'Choose',
    'By itself',
    'By hand',
  ]);
  await way.selectOption({ label: 'By hand' });

  await expectCallout(
    page,
    'Someone updates "Store list" by hand. Who does it when they\'re on vacation, and who would notice a typo? Write the answer under "Keep it because", or find a way to automate it.',
  );
  await expectStatus(page, 'Check what is done by hand');
  await pressCallout(page, 'Go to step 2');
  await expect(tool.cell(page, 2, KEEP)).toBeFocused();
  await way.selectOption({ label: 'By itself' });
  await expectReady(page);
});

test('AC-20: a step that every report needs is asked about', async ({
  page,
}) => {
  await startSteps(page, STORES, CASH, SALES, REPORT, WEEKLY);
  await expectStatus(page, 'Plan for the step every report needs');
  await expect(callout(page)).toContainText('"Cash register"');
  await expectFound(page, [
    [2, 'Cash register', 'Every report depends on it.'],
  ]);
  await pressCallout(page, 'Go to step 2');
  await expect(tool.cell(page, 2, KEEP)).toBeFocused();
  // Now there is one report.
  await press(page, 'Delete step 5');
  await expectReady(page);
  await expectFound(page, []);
});

test('AC-21: a reason closes everything at a step, and the lines stay', async ({
  page,
}) => {
  const from = 'Old list, Unknown';
  await startSteps(page, { ...SALES, from, who: '', way: 'hand' }, REPORT);
  await type(page, 1, KEEP, '   ');
  await expectStatus(page, 'Add the missing step');
  await expectCounts(page, ['2 steps', '1 report', '1 to change']);
  await type(page, 1, KEEP, REASON);
  await expectReady(page);
  await expectCounts(page, ['2 steps', '1 report', '0 to change']);
  await expectFound(page, [
    [
      1,
      'Sales by store',
      '"Old list" isn\'t in the table.',
      'Nobody can say where some of its numbers come from.',
      'Nobody owns it.',
      'Someone updates it by hand.',
      `Kept: ${REASON}`,
    ],
  ]);
});

test('AC-22: one reason is enough for all steps that every report needs', async ({
  page,
}) => {
  const weekly = { ...WEEKLY, from: 'Sales by store' };
  await startSteps(page, CASH, STORES, SALES, REPORT, weekly);
  await expectStatus(page, 'Plan for the step every report needs');
  for (const number of [3, 1]) {
    await type(page, number, KEEP, REASON);
    await expectReady(page);
    await type(page, number, KEEP, ' ');
    await expectStatus(page, 'Plan for the step every report needs');
  }
});

test('AC-23: the example is drawn from left to right', async ({ page }) => {
  await startSteps(page, REPORT, SALES, { ...STORES, way: 'hand' }, CASH);
  await expect(picture(page)).toBeVisible();
  const leftOf = async (name) =>
    (await picture(page).getByText(name, { exact: true }).first().boundingBox())
      .x;
  for (const { name, who } of [REPORT, SALES, STORES, CASH]) {
    await expect(picture(page)).toContainText(name);
    await expect(picture(page)).toContainText(who);
  }
  await expect(picture(page)).toContainText('by hand');
  const [cash, stores, sales, report] = [
    await leftOf('Cash register'),
    await leftOf('Store list'),
    await leftOf('Sales by store'),
    await leftOf('Monthly sales report'),
  ];
  expect(Math.max(cash, stores)).toBeLessThan(sales);
  expect(sales).toBeLessThan(report);
});

test('AC-24: a missing name and an unknown source have a box', async ({
  page,
}) => {
  await startSteps(page, CASH, WEEKLY);
  await expect(picture(page)).toContainText('Weekly totals');
  await expect(picture(page)).not.toContainText('not in the table');
  await expect(picture(page)).not.toContainText('nobody knows');
  await type(page, 2, FROM, 'Cash register, Old list, Unknown');
  await expect(picture(page)).toContainText('Old list');
  await expect(picture(page)).toContainText('not in the table');
  await expect(picture(page)).toContainText('nobody knows');
});

test('AC-25: a loop is drawn, and 31 boxes are not', async ({ page }) => {
  await startSteps(
    page,
    { ...SALES, from: 'Store list' },
    { ...STORES, kind: 'step', from: 'Sales by store' },
  );
  await expect(picture(page)).toContainText('Sales by store');
  await expect(picture(page)).toContainText('Store list');

  await startSteps(
    page,
    ...Array.from({ length: 31 }, (_, index) => `Table ${index + 1}`),
  );
  await expectCallout(
    page,
    'This map has 31 boxes. More than 30 is hard to read in one picture. Split it into smaller maps, such as one for each report.',
  );
  await expect(
    callout(page).getByRole('button', { name: 'Go to step 31', exact: true }),
  ).toBeVisible();
  await expectStatus(page, 'Make it smaller');
  await expect(diagram(page)).toContainText('31');
  await expect(picture(page)).toHaveCount(0);
  await press(page, 'Delete step 31');
  await expect(picture(page)).toBeVisible();
});

test('R11: a long name is cut at 30 characters in the diagram', async ({
  page,
}) => {
  const [name, who] = ['x'.repeat(31), 'y'.repeat(30)];
  await startSteps(page, { ...CASH, name, who });
  await expect(picture(page)).toContainText(`${'x'.repeat(30)}...`);
  await expect(picture(page)).not.toContainText(name);
  await expect(picture(page)).toContainText(who);
  await expect(picture(page)).not.toContainText('y...');
});

test('AC-26: the diagram is saved as a PNG', async ({ page }) => {
  await startSteps(page, CASH, WEEKLY);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download picture'),
  ]);
  expect(file.suggestedFilename()).toMatch(/\.png$/);
  const bytes = await readFile(await file.path());
  expect(bytes.subarray(1, 4).toString('latin1')).toBe('PNG');
});

const CASH_POINT = 'Cash register. Owner: Store managers.';
const WEEKLY_POINT =
  'Weekly totals. Gets its numbers from: Cash register. Owner: Store managers.';
const SALES_POINT =
  "Sales by store. Adds up each day's sales. Gets its numbers from: Cash register, Store list. Owner: Data team.";
const REPORT_POINT =
  'Monthly sales report. One page for each region. Gets its numbers from: Sales by store. Owner: Finance.';
const STORES_POINT =
  'Store list. Says which region a store is in. Owner: Sales team. Updated by hand.';

test('AC-27: each report has all that is behind it, the nearest first', async ({
  page,
}) => {
  await startSteps(
    page,
    CASH,
    { ...STORES, way: 'hand' },
    SALES,
    WEEKLY,
    REPORT,
  );
  for (const name of ['Weekly totals', 'Monthly sales report']) {
    await expect(
      behind(page).getByRole('heading', { name, exact: true }),
    ).toBeVisible();
  }
  await expect(behind(page).getByRole('listitem')).toHaveText([
    WEEKLY_POINT,
    CASH_POINT,
    REPORT_POINT,
    SALES_POINT,
    CASH_POINT,
    STORES_POINT,
  ]);
});

test('R13: a missing name is a point, and without a report there is no list', async ({
  page,
}) => {
  await startSteps(page, WEEKLY);
  await expect(behind(page).getByRole('listitem')).toHaveText([
    WEEKLY_POINT,
    'Cash register. Not in the table.',
  ]);
  await type(page, 1, 'Name', ' ');
  for (const part of [behind, found, diagram]) {
    await expect(part(page)).toHaveCount(0);
  }
});

test('AC-28: every weak spot has a line', async ({ page }) => {
  await startSteps(
    page,
    { ...CASH, name: 'A spreadsheet', who: 'nobody' },
    { ...SALES, from: 'Old list, not sure', way: 'hand' },
    { ...STORES, kind: 'step', from: 'Prices' },
    { ...STORES, name: 'Prices', kind: 'step', from: 'Store list' },
    REPORT,
    { name: 'New' },
  );
  await expectFound(page, [
    [
      1,
      'A spreadsheet',
      'Nobody can say what this source is.',
      'Nobody owns it.',
    ],
    [
      2,
      'Sales by store',
      '"Old list" isn\'t in the table.',
      'Nobody can say where some of its numbers come from.',
      'Someone updates it by hand.',
    ],
    [3, 'Store list', 'It gets its numbers from itself.'],
    [4, 'Prices', 'It gets its numbers from itself.'],
  ]);
  await expect(found(page).getByText(ONLY, { exact: true })).toBeVisible();
  await expect(found(page).getByText(NOTHING, { exact: true })).toHaveCount(0);
});

test('AC-28: without a weak spot, it says so', async ({ page }) => {
  await startSteps(page, CASH, STORES, SALES, REPORT);
  await expect(found(page).getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(found(page).getByText(ONLY, { exact: true })).toBeVisible();
});

test('AC-29: the list is copied in two ways', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startSteps(page, CASH, WEEKLY);
  const text = await copied(page, 'Copy list');
  expect(text).toMatch(/^#+ Weekly totals$/m);
  expect(text).toContain(`- ${WEEKLY_POINT}\n- ${CASH_POINT}`);
  // "Copied." can still be there from the first, so this waits for the text.
  await press(page, 'Copy as plain text');
  const read = () => page.evaluate(() => navigator.clipboard.readText());
  await expect.poll(read).not.toContain('#');
  const plain = await read();
  expect(plain).toMatch(/^Weekly totals\r?$/m);
  expect(plain).toContain(WEEKLY_POINT);
  expect(plain).toContain(CASH_POINT);
});

test('AC-30: a complete map is ready, with nothing to change', async ({
  page,
}) => {
  await startSteps(page, CASH, STORES, { ...SALES, way: '' }, REPORT);
  await expectCounts(page, ['4 steps', '1 report', '1 to change']);
  await dropdown(page, "How it's updated", 3).selectOption({
    label: 'By itself',
  });
  await expectCounts(page, ['4 steps', '1 report', '0 to change']);
  await expectReady(page);
});

test('AC-31: a refresh keeps the work and the open map', ({ page }) =>
  check.refresh(page));

test('AC-32: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-33: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-34: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-35: a ready map is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-36: the CSV has a row for each step', ({ page }) => check.csv(page));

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

test('AC-49: Undo of an import goes away once an imported map is changed', ({
  page,
}) => check.undoGone(page));

test('AC-50: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-51: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-52: the instructions pasted into Import give one ready map', ({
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

test('AC-57: a map is made, copied and deleted by keyboard alone', ({ page }) =>
  check.keyboard(page));

test('AC-58: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-58: long words in the results do not widen the page', async ({
  page,
}) => {
  const long = 'x'.repeat(80);
  await startSteps(page, {
    name: long,
    kind: 'report',
    from: 'y'.repeat(300),
    does: 'z'.repeat(200),
    who: long,
    way: 'hand',
    keep: 'x'.repeat(200),
  });
  await expect(found(page)).toContainText(`Kept: ${'x'.repeat(200)}`);
  await expect(behind(page)).toContainText('z'.repeat(200));
  await expect(picture(page)).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-59: the samples show every status', ({ page }) => check.samples(page));

test('AC-60: changing a sample leaves my own maps alone', ({ page }) =>
  check.ownApart(page));

import { readFile } from 'node:fs/promises';
import { sheet } from '../src/tools/metric-tree/logic.js';
import {
  deep,
  ORDERS,
  SALES,
  tree,
} from '../src/tools/metric-tree/testTree.js';
import { typeChoice } from './keyboard.js';
import { callout, choice, extraWidth, press, toolFor, undo } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/metric-tree.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

const GOOD = `## Orders in the online store

| Part | Part of | Value | Its parts | Source | Can you change it | Keep it because | Level | Check |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Orders per week |  | 1,000 | Multiply | Order system | Yes |  | 1 | Fits |
| Visits per week | 1. Orders per week | 40,000 | Add up | Web analytics | Yes |  | 2 | Fits |
| Share of visits with an order | 1. Orders per week | 2.5% |  | Web analytics | Yes |  | 2 |  |
| Visits from search | 2. Visits per week | 25,000 |  | Web analytics | Yes |  | 3 |  |
| Visits from the newsletter | 2. Visits per week | 15,000 |  | Newsletter tool | Yes |  | 3 |  |
`;

const tool = toolFor(sheet, {
  id: 'metric-tree',
  titleLabel: 'Name of the tree',
  status: 'Add the number',
  statuses: [
    'Add the number',
    'Name every part',
    'Break the circle',
    'Say what it is part of',
    'Too many levels',
    'Break it down',
    'Remove the duplicate',
    'Say how the parts combine',
    'Find the other parts',
    'Fill in or fix a number',
    "The parts don't fit",
    'Say where it comes from',
    'Say if you can change it',
    'Nobody can change it',
    'Ready',
  ],
  table: 'parts',
  label: 'Part',
  other: { part: 'source', value: 'Web analytics' },
  good: { title: 'Orders in the online store', text: GOOD },
  csv: {
    name: 'metric-trees.csv',
    header:
      'tree,row,part,part of,value,its parts,source,can you change it,keep it because,level,check,missing,tree number',
    items: [
      {
        ...tree(ORDERS.slice(0, 3), {
          2: { value: '36,000', source: 'Web, all pages' },
        }),
        title: 'Shop',
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,Add the number,1',
      // 36,000 x 2.5% = 900.
      `Shop,1,Orders per week,,"'1,000",Multiply,Order system,Yes,,1,10% off,The parts don't fit,2`,
      `Shop,2,Visits per week,'1. Orders per week,"'36,000",Add up,"Web, all pages",Yes,,2,,The parts don't fit,2`,
      "Shop,3,Share of visits with an order,'1. Orders per week,'2.5%,,Web analytics,Yes,,2,,The parts don't fit,2",
    ],
  },
  skill: 'build-metric-tree',
  mustSay: [
    'Never make up a number or a source',
    'add up or multiply to the whole',
    'Stop at four levels',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Orders in the online store', detail: '5 parts.' },
  stops: [
    ...[1, 2, 3, 4, 5].flatMap((part) => [
      `Part, part ${part}`,
      `Part of, part ${part}`,
      `Value, part ${part}`,
      `Its parts, part ${part}`,
      `Source, part ${part}`,
      `Can you change it?, part ${part}`,
      `Keep it because, part ${part}`,
      `Delete part ${part}`,
    ]),
    'Add a part',
    'Add several at once',
    'Diagram',
    'Download picture',
    // It can scroll, so the keyboard has to reach it.
    'Diagram, scrolls',
    'What was found',
  ],
  absent: ['Its parts, part 3', 'Its parts, part 4', 'Its parts, part 5'],
  heading: 'What drives this number?',
  text: 'Start with one number and break it into the parts that make it up. The tool checks the math, and finds branches with only one part, numbers without a source, and parts nobody can change.',
  // One for every status, and one more with a difference that is only rounding.
  samples: 16,
});
const { check } = tool;

test('AC-1: the first tree is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new tree goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted tree comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new part is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted part comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a tree with 40 parts is full, and says so', ({ page }) =>
  check.full(page));

const REASON = 'The rest is too small to count';
const NOT_SURE =
  "The tool checks the math. It doesn't know whether these are the right parts.";

const startTree = (page, rows, changes) =>
  tool.start(page, [tree(rows, changes)]);
async function type(page, number, label, text) {
  await tool.cell(page, number, label).fill(text);
  await tool.cell(page, number, label).press('Tab');
}
const pick = (page, number, name, label) =>
  choice(page, `${name}, part ${number}`).selectOption({ label });
const expectPicked = (page, number, name, words) =>
  expect(
    choice(page, `${name}, part ${number}`).locator('option:checked'),
  ).toHaveText(words);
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

const whatWasFound = (page) =>
  page.getByRole('region', { name: 'What was found', exact: true });
// The parts that show there, in order: [[name, ...lines]].
async function expectFound(page, all) {
  const items = whatWasFound(page).getByRole('listitem');
  await expect(items).toHaveCount(all.length);
  for (const [index, [name, ...lines]] of all.entries()) {
    await expect(items.nth(index)).toContainText(name);
    for (const line of lines) {
      await expect(
        items.nth(index).getByText(line, { exact: true }),
      ).toBeVisible();
    }
  }
}

const diagram = (page) =>
  page.getByRole('region', { name: 'Diagram', exact: true });
const drawn = (page, words) =>
  diagram(page).getByRole('img').getByText(words, { exact: true });
// Everything in the drawing, without the spaces.
const expectDrawing = (page, words) =>
  expect
    .poll(async () =>
      (await diagram(page).locator('svg text').allTextContents())
        .join('')
        .replace(/\s+/g, ''),
    )
    .toContain(words);

test('AC-11: two parts at the top are asked about, and "Part of" offers every part', async ({
  page,
}) => {
  await startTree(page, SALES, { 3: { parent: 0 } });
  await expectCallout(
    page,
    '"Calls" is at the top too. Which number is it a part of?',
  );
  await expectStatus(page, 'Say what it is part of');
  await pressCallout(page, 'Go to part 3');
  await expect(choice(page, 'Part of, part 3')).toBeFocused();
  await expect(choice(page, 'Part of, part 3').locator('option')).toHaveText([
    'Nothing, this is the top',
    '1. Sales',
    '2. Visits',
    '3. Calls',
  ]);
  await expectPicked(page, 3, 'Part of', 'Nothing, this is the top');
  await pick(page, 3, 'Part of', '1. Sales');
  await expectReady(page);
  await pick(page, 3, 'Part of', 'Nothing, this is the top');
  await expectStatus(page, 'Say what it is part of');
});

test('AC-12: a circle is named, and the page keeps working', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startTree(page, SALES);
  await pick(page, 2, 'Part of', '2. Visits');
  await expectCallout(
    page,
    '"Visits" is a part of itself. What is it really a part of?',
  );
  await expectStatus(page, 'Break the circle');
  await pressCallout(page, 'Go to part 2');
  await expect(choice(page, 'Part of, part 2')).toBeFocused();

  await pick(page, 2, 'Part of', '3. Calls');
  await pick(page, 3, 'Part of', '2. Visits');
  await expectStatus(page, 'Break the circle');
  await type(page, 2, 'Part', 'Guests');
  await expectCallout(
    page,
    '"Guests" is a part of itself. What is it really a part of?',
  );

  await pick(page, 2, 'Part of', '1. Sales');
  await pick(page, 3, 'Part of', '1. Sales');
  await expectReady(page);
  expect(errors).toEqual([]);
});

test('AC-13: a fifth level needs a reason, and four do not', async ({
  page,
}) => {
  await startTree(page, deep(4));
  await expectCounts(page, ['6 parts', '4 levels', '0 to settle']);
  await expectReady(page);
  // On a phone, the next tree starts from the list.
  await tool.showList(page);

  await startTree(page, deep(5));
  await expectCallout(
    page,
    '"Level 5" is on level five. Can you leave a level out?',
  );
  await expectCounts(page, ['8 parts', '5 levels', '1 to settle']);
  await expectStatus(page, 'Too many levels');
  await pressCallout(page, 'Go to part 5');
  await expect(choice(page, 'Part of, part 5')).toBeFocused();
  await type(page, 5, 'Keep it because', REASON);
  await expectCounts(page, ['8 parts', '5 levels', '0 to settle']);
  await expectReady(page);
});

test('AC-14: a deleted part empties "Part of", and Undo brings back both', async ({
  page,
}) => {
  await startTree(page, ORDERS);
  // Saves the work once, so that there is something to compare with.
  await tool.rename(page, 'Same');
  const before = await tool.savedWork(page);
  await press(page, 'Delete part 2');
  await expect(tool.cell(page, 2)).toHaveValue('Share of visits with an order');
  await expectPicked(page, 2, 'Part of', '1. Orders per week');
  await expectPicked(page, 3, 'Part of', 'Nothing, this is the top');
  await expectPicked(page, 4, 'Part of', 'Nothing, this is the top');
  await undo(page).click();
  await expect(tool.cell(page, 2)).toHaveValue('Visits per week');
  await expectPicked(page, 4, 'Part of', '2. Visits per week');
  await expectPicked(page, 5, 'Part of', '2. Visits per week');
  expect(await tool.savedWork(page)).toEqual(before);
});

test('AC-15: a number with one part needs another, or a reason', async ({
  page,
}) => {
  await startTree(page, SALES.slice(0, 2));
  await expectCallout(
    page,
    '"Sales" has only one part, "Visits". What else drives it?',
  );
  await expectStatus(page, 'Find the other parts');
  await pressCallout(page, 'Go to part 1');
  await expect(tool.cell(page, 1)).toBeFocused();
  await type(page, 1, 'Keep it because', REASON);
  await expectReady(page);
  await expectFound(page, [
    [
      'Sales',
      'Only one part: 400 of 1,000. What else drives it?',
      `Kept: ${REASON}`,
    ],
  ]);
});

test('R7: "Break it down" adds a part under the top', async ({ page }) => {
  await startTree(page, [{ name: 'Sales' }]);
  await expectCallout(page, 'What makes "Sales" go up or down?');
  await expectStatus(page, 'Break it down');
  await pressCallout(page, 'Add a part');
  await expect(tool.cell(page, 2)).toBeFocused();
  await expectPicked(page, 2, 'Part of', '1. Sales');
  // It has no parts yet, so nobody asks how they go together.
  await expect(choice(page, 'Its parts, part 2')).toHaveCount(0);
  await expectPicked(page, 2, 'Can you change it?', 'Choose');
});

test('AC-16: text that is not a number is asked about', async ({ page }) => {
  await startTree(page, SALES);
  for (const value of ['about 40', '40k', '1,20']) {
    await type(page, 2, 'Value', value);
    await expectCallout(
      page,
      `"${value}" can't be read. Write a number like 1200, 1,200 or 2.5%, with 15 digits at most.`,
    );
    await expectStatus(page, 'Fill in or fix a number');
    await pressCallout(page, 'Go to part 2');
    await expect(tool.cell(page, 2, 'Value')).toBeFocused();
  }
  await type(page, 2, 'Value', '400');
  await expectReady(page);
});

test('AC-17, AC-27: sums that fit show with their values', async ({ page }) => {
  await startTree(page, ORDERS);
  await expectFound(page, [
    ['Orders per week', 'Fits: 40,000 \u00d7 2.5% = 1,000.'],
    ['Visits per week', 'Fits: 25,000 + 15,000 = 40,000.'],
  ]);
  await expectReady(page);
  // On a phone, the next tree starts from the list.
  await tool.showList(page);

  await startTree(page, SALES);
  await expectFound(page, [['Sales', 'Fits: 400 + 600 = 1,000.']]);
  await expectReady(page);
});

test('AC-18: a small difference is rounding, and the page says how much', async ({
  page,
}) => {
  await startTree(page, SALES, { 3: { value: '596' } });
  await expectFound(page, [
    [
      'Sales',
      'Fits, with rounding: 400 + 596 = 996, but the value is 1,000. That is 0.4% off.',
    ],
  ]);
  await expectReady(page);
});

test('AC-19, AC-20: parts that do not fit are named, and can stay with a reason', async ({
  page,
}) => {
  const line =
    "Doesn't fit: 400 + 500 = 900, but the value is 1,000. That is 10% off.";
  await startTree(page, SALES, { 3: { value: '500' } });
  await expectCallout(
    page,
    'The parts of "Sales" come to 900, but "Sales" is 1,000. That is 10% off. What is missing?',
  );
  await expectCounts(page, ['3 parts', '2 levels', '1 to settle']);
  await expectStatus(page, "The parts don't fit");
  await expectFound(page, [['Sales', line]]);
  await expect(whatWasFound(page)).not.toContainText('Kept: ');
  await pressCallout(page, 'Go to part 1');
  await expect(tool.cell(page, 1, 'Value')).toBeFocused();

  await type(page, 1, 'Keep it because', REASON);
  await expectCounts(page, ['3 parts', '2 levels', '0 to settle']);
  await expectReady(page);
  await expectFound(page, [['Sales', line, `Kept: ${REASON}`]]);
});

test('AC-21: a whole of 0 can fit, and 0.1 + 0.2 is 0.3', async ({ page }) => {
  await startTree(page, SALES, {
    1: { value: '0' },
    2: { value: '5' },
    3: { value: '-5' },
  });
  await expectReady(page);
  await type(page, 1, 'Value', '0.3');
  await type(page, 2, 'Value', '0.1');
  await type(page, 3, 'Value', '0.2');
  await expectFound(page, [['Sales', 'Fits: 0.1 + 0.2 = 0.3.']]);
  await expectReady(page);
});

test('AC-22: only a part without parts of its own needs a source', async ({
  page,
}) => {
  await startTree(page, SALES, { 2: { source: '' } });
  await expect(tool.cell(page, 1, 'Source')).toHaveCount(0);
  await expectCallout(page, 'Where does the number for "Visits" come from?');
  await expectStatus(page, 'Say where it comes from');
  await pressCallout(page, 'Go to part 2');
  await expect(tool.cell(page, 2, 'Source')).toBeFocused();
  await type(page, 2, 'Source', 'Web analytics');
  await expectReady(page);
});

test('AC-23: a part nobody can change needs a reason', async ({ page }) => {
  await startTree(page, SALES, { 2: { can: '' } });
  await expectCallout(page, 'Can your team make "Visits" go up or down?');
  await expectStatus(page, 'Say if you can change it');
  await pressCallout(page, 'Go to part 2');
  await expect(choice(page, 'Can you change it?, part 2')).toBeFocused();
  await pick(page, 2, 'Can you change it?', 'No');
  await expectCallout(
    page,
    'Your team can\'t change "Visits". Why is it in the tree?',
  );
  await expectCounts(page, ['3 parts', '2 levels', '1 to settle']);
  await expectStatus(page, 'Nobody can change it');
  await type(page, 2, 'Keep it because', REASON);
  await expectCounts(page, ['3 parts', '2 levels', '0 to settle']);
  await expectReady(page);
  await expectFound(page, [
    ['Sales', 'Fits: 400 + 600 = 1,000.'],
    [
      'Visits',
      "Your team can't change it. Why is it in the tree?",
      `Kept: ${REASON}`,
    ],
  ]);
});

test('AC-24: each part is drawn to the right of its number', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await expect(tool.title(page)).toHaveValue('Mine');
  await expect(diagram(page)).toHaveCount(0);
  // On a phone, the next tree starts from the list.
  await tool.showList(page);

  const names = ['Orders', 'Visits', 'Share', 'Search', 'Mail'];
  const values = ORDERS.map(({ value }) => value);
  await startTree(
    page,
    ORDERS.map((part, index) => ({ ...part, name: names[index] })),
  );
  for (const words of [...names, ...values, '\u00d7', '+']) {
    await expect(drawn(page, words)).toHaveCount(1);
  }
  const boxOf = (name) => drawn(page, name).boundingBox();
  for (const [top, part] of [
    ['Orders', 'Visits'],
    ['Orders', 'Share'],
    ['Visits', 'Search'],
    ['Visits', 'Mail'],
  ]) {
    const { x, width } = await boxOf(top);
    expect((await boxOf(part)).x).toBeGreaterThan(x + width);
  }

  await type(page, 2, 'Part', 'Guests');
  await expect(drawn(page, 'Guests')).toHaveCount(1);
  await expect(drawn(page, 'Visits')).toHaveCount(0);
});

test('R12: what is open has "!" in front of it, and what is missing is "?"', async ({
  page,
}) => {
  await startTree(page, SALES, { 1: { how: '' }, 2: { value: '' } });
  await expectDrawing(page, '!Sales');
  await expectDrawing(page, '!Visits');
  // The value of Visits, and how Sales is made.
  await expect(drawn(page, '?')).toHaveCount(2);
  await type(page, 2, 'Value', '400');
  await expect(drawn(page, '?')).toHaveCount(1);
  await pick(page, 1, 'Its parts', 'Add up');
  await expect(drawn(page, '?')).toHaveCount(0);
  await expect(drawn(page, '+')).toHaveCount(1);
  await expect(diagram(page).getByRole('img')).not.toContainText('!');
});

test('R12: a second top has its own tree, below the first', async ({
  page,
}) => {
  await startTree(page, SALES, { 3: { parent: 0 } });
  await expect(drawn(page, '600')).toHaveCount(1);
  const boxOf = (words) => drawn(page, words).boundingBox();
  const above = await boxOf('400');
  expect((await boxOf('600')).y).toBeGreaterThan(above.y + above.height);
});

test('AC-25: a circle is left out of the diagram, and a line says so', async ({
  page,
}) => {
  await startTree(page, ORDERS, { 3: { parent: 4 }, 4: { parent: 3 } });
  await expect(
    diagram(page).getByText(
      'Left out of the diagram until you break the circle: 3, 4.',
      { exact: true },
    ),
  ).toBeVisible();
  await expect(drawn(page, '1,000')).toHaveCount(1);
  await expect(drawn(page, '15,000')).toHaveCount(1);
  await expect(drawn(page, '2.5%')).toHaveCount(0);
  await expect(drawn(page, '25,000')).toHaveCount(0);
  await pick(page, 3, 'Part of', '1. Orders per week');
  await expect(diagram(page)).not.toContainText('Not in the diagram');
  await expect(drawn(page, '25,000')).toHaveCount(1);
});

test('AC-26: the picture is named after the tree, and says nothing about me', async ({
  page,
  browserName,
}) => {
  await startTree(page, SALES);
  await tool.rename(page, 'Sales: in/out');
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download picture'),
  ]);
  const name = file.suggestedFilename();
  // WebKit on Linux saves a space as an underscore.
  expect(browserName === 'webkit' ? name.replaceAll('_', ' ') : name).toBe(
    'Sales in out.png',
  );
  const bytes = await readFile(await file.path());
  expect(bytes.toString('latin1', 1, 4)).toBe('PNG');
  for (let at = 8; at < bytes.length; at += 12 + bytes.readUInt32BE(at)) {
    // The image itself. Text would be in tEXt, iTXt, zTXt or eXIf. Firefox adds
    // deBG, a background color, and WebKit can add sBIT, the bits in a color.
    expect('IHDR sRGB gAMA pHYs deBG sBIT IDAT IEND'.split(' ')).toContain(
      bytes.toString('latin1', at + 4, at + 8),
    );
  }
});

test('AC-28: with a sum, the page says what the tool does not know', async ({
  page,
}) => {
  const note = whatWasFound(page).getByText(NOT_SURE, { exact: true });
  await startTree(page, SALES, { 1: { how: '' } });
  await expect(tool.cell(page, 1)).toHaveValue('Sales');
  await expect(whatWasFound(page)).toHaveCount(0);
  await pick(page, 1, 'Its parts', 'Add up');
  await expect(note).toBeVisible();
  await type(page, 3, 'Value', '500');
  await expectFound(page, [
    [
      'Sales',
      "Doesn't fit: 400 + 500 = 900, but the value is 1,000. That is 10% off.",
    ],
  ]);
  await expect(note).toBeVisible();
});

test('AC-29: a refresh keeps the work and the open tree', ({ page }) =>
  check.refresh(page));

test('AC-30: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-31: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-32: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-33: a ready tree is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-34: the CSV has a row for each part', ({ page }) => check.csv(page));

test('AC-35: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-36: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-37: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-38: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-39: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-40: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-41: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-42: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-43: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-44: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-45: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-46: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-47: Undo of an import goes away once an imported tree is changed', ({
  page,
}) => check.undoGone(page));

test('AC-48: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-49: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-50: the instructions pasted into Import give one ready tree', ({
  page,
}) => check.skillExample(page));

test('AC-51: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-52: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-53: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-54: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-55: a tree is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-56: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-57: the samples show every status', ({ page }) => check.samples(page));

test('AC-58: changing a sample leaves my own trees alone', ({ page }) =>
  check.ownApart(page));

test('AC-54: the dropdowns can be used by keyboard', async ({ page }) => {
  await startTree(page, SALES, {
    1: { how: '' },
    2: { can: '' },
    3: { parent: 0 },
  });
  for (const [number, name, words] of [
    [3, 'Part of', '1. Sales'],
    [1, 'Its parts', 'Add up'],
    [2, 'Can you change it?', 'Yes'],
  ]) {
    await choice(page, `${name}, part ${number}`).focus();
    await typeChoice(page, words.split(' ')[0]);
    await page.keyboard.press('Tab');
    await expectPicked(page, number, name, words);
  }
  await expectReady(page);
});

test('AC-56: a wide diagram and long reasons do not widen the page', async ({
  page,
}) => {
  const long = 'x'.repeat(200);
  const rows = deep(5);
  await startTree(
    page,
    rows.map((part, index) => ({
      ...part,
      name: `${index}${'x'.repeat(79)}`,
      ...(index === 4 && { can: 'no', source: long, keep: long }),
    })),
  );
  await expect(whatWasFound(page)).toContainText(`Kept: ${long}`);
  await expect(diagram(page).getByRole('img')).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

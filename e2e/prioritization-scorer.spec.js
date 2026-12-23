import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

// Every criterion in specs/prioritization-scorer.md. When you write one, change
// test.fixme to test and put what it checks after the number.

const TOOL = '/tools/prioritization-scorer';
const isPhone = (page) => page.viewportSize().width < 700;
const list = (page) => page.getByRole('list', { name: 'Your rankings' });
const items = (page) => list(page).getByRole('button');
const field = (page, name) => page.getByRole('textbox', { name, exact: true });
const titleField = (page) => field(page, 'Ranking title');
const choice = (page, name) =>
  page.getByRole('combobox', { name, exact: true });
const method = (page) => choice(page, 'Method');
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) await press(page, 'Back to your rankings');
  await expect(list(page)).toBeVisible();
}

async function newRanking(page) {
  await showList(page);
  await press(page, 'New ranking');
  await expect(titleField(page)).toHaveValue('Untitled ranking');
}

async function rename(page, title) {
  await titleField(page).fill(title);
  await titleField(page).press('Enter');
}

test.beforeEach(async ({ page }) => {
  await page.goto(TOOL);
  await press(page, 'Start your first ranking');
  await expect(titleField(page)).toBeVisible();
});

test('AC-1: the first ranking is created, selected and open', async ({
  page,
}) => {
  await expect(titleField(page)).toHaveValue('Untitled ranking');
  await expect(method(page)).toHaveValue('rice');
  // On a phone focus lands on the editor, so its keyboard does not pop up.
  await expect(
    isPhone(page)
      ? page.getByRole('region', { name: 'Editor' })
      : titleField(page),
  ).toBeFocused();
  await showList(page);
  await expect(items(page)).toHaveText(['Untitled rankingNo options yet']);
  await expect(items(page)).toHaveAttribute('aria-current', 'true');
});

test('AC-2: renaming changes only that ranking', async ({ page }) => {
  await newRanking(page);
  await rename(page, 'Ideas for spring');
  await expect(titleField(page)).toHaveValue('Ideas for spring');
  await showList(page);
  await expect(items(page)).toHaveText([
    'Ideas for springNo options yet',
    'Untitled rankingNo options yet',
  ]);
});

test('AC-3: a title stops at 80 characters', async ({ page }) => {
  await titleField(page).fill('x'.repeat(80));
  await titleField(page).press('End');
  await titleField(page).pressSequentially('y');
  await expect(titleField(page)).toHaveValue('x'.repeat(80));
});

test('AC-4: clearing the title brings the first one back', async ({ page }) => {
  await rename(page, 'Ideas');
  await expect(titleField(page)).toHaveValue('Ideas');
  await rename(page, '');
  await expect(titleField(page)).toHaveValue('Untitled ranking');
});

test('AC-5: a new ranking starts with the method used last', async ({
  page,
}) => {
  await expect(
    page.getByText('Best when you can count who each option reaches.'),
  ).toBeVisible();
  await method(page).selectOption('WSJF');
  await expect(
    page.getByText('Best when waiting costs you something'),
  ).toBeVisible();
  await newRanking(page);
  await expect(method(page)).toHaveValue('wsjf');
  await method(page).selectOption('MoSCoW');
  // Also when another one is open.
  await showList(page);
  await expect(items(page)).toHaveCount(2);
  await items(page).last().click();
  await expect(method(page)).toHaveValue('wsjf');
  await newRanking(page);
  await expect(method(page)).toHaveValue('moscow');
  await showList(page);
  await expect(items(page)).toHaveCount(3);
});

const table = (page) =>
  page.getByRole('table', { name: 'Options', exact: true });
const cell = (page, label, row) => field(page, `${label}, option ${row}`);
const pick = (page, label, row) => choice(page, `${label}, option ${row}`);
const undo = (page) => page.getByRole('button', { name: 'Undo', exact: true });
const status = (page) => page.getByRole('status');
const alert = (page) => page.getByRole('alert');

// Every option, as the text of its fields.
const options = (page) =>
  table(page)
    .locator('tbody tr')
    .evaluateAll((rows) =>
      rows.map((row) =>
        [...row.querySelectorAll('textarea, select')].map((one) =>
          one.tagName === 'SELECT' ? one.selectedOptions[0].text : one.value,
        ),
      ),
    );
const names = async (page) => (await options(page)).map(([name]) => name);

const addButton = (page) =>
  page
    .getByRole('region', { name: 'Options' })
    .getByRole('button', { name: 'Add an option', exact: true });

async function paste(page, text) {
  await press(page, 'Add several at once');
  const box = field(page, 'Paste options, one on each line');
  await expect(box).toBeFocused();
  await box.fill(text);
  await press(page, 'Add these options');
  return box;
}

const A = 'Dark mode\t1200\t2\t80%\t3\tAsked for in the survey';
const B = 'Search\t900\t3\t50%\t4\tMost visits start there';

test('AC-6: changing the method and back keeps every score', async ({
  page,
}) => {
  await paste(page, `${A}\n${B}`);
  const before = await options(page);
  await method(page).selectOption('WSJF');
  await pick(page, 'Value', 1).selectOption('8');
  await method(page).selectOption('RICE');
  expect(await options(page)).toEqual(before);
});

test('AC-7: the two efforts are kept apart', async ({ page }) => {
  await paste(page, A);
  await method(page).selectOption('MoSCoW');
  await expect(cell(page, 'Effort', 1)).toHaveValue('');
  await cell(page, 'Effort', 1).fill('15');
  await method(page).selectOption('RICE');
  await expect(cell(page, 'Effort', 1)).toHaveValue('3');
});

test('AC-8: a new option goes at the end, ready for its name', async ({
  page,
}) => {
  await paste(page, A);
  await addButton(page).click();
  await expect(cell(page, 'Option', 2)).toBeFocused();
  expect(await options(page)).toEqual([
    [
      'Dark mode',
      '1200',
      '2 High',
      '80% Medium',
      '3',
      'Asked for in the survey',
    ],
    ['', '', 'Choose', 'Choose', '', ''],
  ]);
});

test('AC-9: each method shows its own scores', async ({ page }) => {
  await paste(page, A);
  const headings = () =>
    table(page).locator('thead th:not([aria-label])').allTextContents();
  const offered = (label) =>
    pick(page, label, 1).locator('option').allTextContents();
  expect(await headings()).toEqual([
    'Option',
    'Reach',
    'Impact',
    'Confidence',
    'Effort',
    'Why these scores',
  ]);
  expect(await offered('Impact')).toEqual([
    'Choose',
    '3 Massive',
    '2 High',
    '1 Medium',
    '0.5 Low',
    '0.25 Minimal',
  ]);
  expect(await offered('Confidence')).toEqual([
    'Choose',
    '100% High',
    '80% Medium',
    '50% Low',
  ]);
  await method(page).selectOption('WSJF');
  expect(await headings()).toEqual([
    'Option',
    'Value',
    'Urgency',
    'Risk',
    'Job size',
    'Why these scores',
  ]);
  expect(await offered('Job size')).toEqual(
    ['Choose', 1, 2, 3, 5, 8, 13, 20].map(String),
  );
  await method(page).selectOption('MoSCoW');
  expect(await headings()).toEqual([
    'Option',
    'Group',
    'Effort',
    'Why these scores',
  ]);
  expect(await offered('Group')).toEqual([
    'Choose',
    'Must',
    'Should',
    'Could',
    "Won't this time",
  ]);
});

test('AC-10: rows copied from a spreadsheet keep their scores', async ({
  page,
}) => {
  await paste(page, `${A}\r\n${B}\r\n`);
  expect(await options(page)).toEqual([
    [
      'Dark mode',
      '1200',
      '2 High',
      '80% Medium',
      '3',
      'Asked for in the survey',
    ],
    ['Search', '900', '3 Massive', '50% Low', '4', 'Most visits start there'],
  ]);
  await expect(
    page.getByRole('button', { name: 'Add several at once' }),
  ).toBeFocused();
  await method(page).selectOption('MoSCoW');
  await paste(page, 'Export\tMust\t5\tIn the contract');
  expect((await options(page)).at(-1)).toEqual([
    'Export',
    'Must',
    '5',
    'In the contract',
  ]);
});

test('AC-11: one line that cannot be used adds nothing', async ({ page }) => {
  const text = `${A}\nSearch\t900\tHuge`;
  const box = await paste(page, text);
  await expect(alert(page)).toHaveText(
    'Line 2: "Huge" is not an impact. It can be 3, 2, 1, 0.5 or 0.25. Nothing was added.',
  );
  await expect(box).toBeFocused();
  await expect(box).toHaveValue(text);
  await expect(table(page)).toHaveCount(0);
});

test('AC-12: a full ranking refuses a paste, and says why', async ({
  page,
}) => {
  await paste(
    page,
    Array.from({ length: 200 }, (_, i) => `Idea ${i}`).join('\n'),
  );
  await expect(table(page).locator('tbody tr')).toHaveCount(200);
  const box = await paste(page, 'One more');
  await expect(alert(page)).toHaveText(
    'That would make 201 options. The most is 200. Nothing was added.',
  );
  await expect(box).toHaveValue('One more');
  await expect(table(page).locator('tbody tr')).toHaveCount(200);
});

test('AC-13: a full ranking takes no new option, and says why', async ({
  page,
}) => {
  await paste(
    page,
    Array.from({ length: 200 }, (_, i) => `Idea ${i}`).join('\n'),
  );
  await expect(addButton(page)).toBeDisabled();
  await expect(
    page.getByText('A ranking has 200 options at most, and this one is full.'),
  ).toBeVisible();
  await press(page, 'Delete option 200');
  await expect(undo(page)).toBeVisible();
  await addButton(page).click();
  // The deleted one has no place to come back to.
  await expect(undo(page)).toHaveCount(0);
  await expect(addButton(page)).toBeDisabled();
});

test('AC-14: Undo takes back everything that was pasted', async ({ page }) => {
  await paste(page, A);
  const before = await options(page);
  await paste(page, 'One\nTwo\nThree');
  await expect(status(page)).toContainText('Added 3 options.');
  await undo(page).click();
  expect(await options(page)).toEqual(before);
});

test('AC-15: Undo of a paste ends when one of its options changes', async ({
  page,
}) => {
  await paste(page, 'Mine');
  await paste(page, 'One\nTwo\nThree');
  await cell(page, 'Option', 1).fill('Changed');
  await expect(undo(page)).toBeVisible();
  await pick(page, 'Impact', 3).selectOption('2 High');
  await expect(undo(page)).toHaveCount(0);
  expect(await names(page)).toHaveLength(4);
});

const reachCounts = (page) => field(page, 'Reach counts');
const mustReason = (page) => field(page, 'Why more than 60%');
const callout = (page) => page.getByRole('region', { name: 'What is missing' });
const theOrder = (page) => page.getByRole('region', { name: 'The order' });

// Every row of the order, as its cells.
const order = (page) =>
  page
    .getByRole('table', { name: 'The order' })
    .locator('tbody tr')
    .evaluateAll((rows) =>
      rows.map((row) => [...row.children].map((one) => one.textContent)),
    );
const counts = (page) =>
  page.getByRole('list', { name: 'Counts' }).getByRole('listitem');

// Starts with these options, in the order on screen.
async function start(page, words, rows, unit = 'customers per quarter') {
  await method(page).selectOption(words);
  if (words === 'RICE' && unit) await reachCounts(page).fill(unit);
  await paste(page, rows.map((cells) => cells.join('\t')).join('\n'));
  await expect(table(page).locator('tbody tr')).toHaveCount(rows.length);
}

async function expectStatus(page, words) {
  await showList(page);
  await expect(items(page)).toHaveText([new RegExp(`${words}$`)]);
}

// Reads the callout, and presses its button.
async function follow(page, message, action) {
  await expect(callout(page).getByRole('paragraph')).toHaveText(message);
  await callout(page)
    .getByRole('button', { name: action, exact: true })
    .click();
}

const WHY = 'Asked for';

test('AC-16: a RICE score, and how it was worked out', async ({ page }) => {
  await start(page, 'RICE', [['Dark mode', 1200, 2, '80%', 3, WHY]]);
  expect(await order(page)).toEqual([
    ['1', 'Dark mode', '640.0', '1200 x 2 x 80% / 3'],
  ]);
});

test('AC-17: a WSJF score, and how it was worked out', async ({ page }) => {
  await start(page, 'WSJF', [['Dark mode', 8, 5, 1, 3, WHY]]);
  expect(await order(page)).toEqual([
    ['1', 'Dark mode', '4.7', '(8 + 5 + 1) / 3'],
  ]);
});

test('AC-18: the order follows the scores, and my list stays put', async ({
  page,
}) => {
  await start(page, 'RICE', [
    ['A', 300, 1, '100%', 1, WHY],
    ['B', 200, 1, '100%', 1, WHY],
    ['C', 100, 1, '100%', 1, WHY],
  ]);
  await cell(page, 'Reach', 3).fill('900');
  await expect
    .poll(async () => (await order(page)).map(([rank, name]) => rank + name))
    .toEqual(['1C', '2A', '3B']);
  expect(await names(page)).toEqual(['A', 'B', 'C']);
});

test('AC-19: equal scores share a rank, and the next is skipped', async ({
  page,
}) => {
  await start(page, 'WSJF', [
    ['A', 20, 20, 20, 1, WHY],
    ['B', 2, 2, 2, 2, WHY],
    ['C', 3, 3, 3, 3, WHY],
    ['D', 1, 1, 1, 20, WHY],
  ]);
  expect((await order(page)).map(([rank, name]) => rank + name)).toEqual([
    '1A',
    '2B',
    '2C',
    '4D',
  ]);
});

test('AC-20: scores that only look the same have their own rank', async ({
  page,
}) => {
  await start(page, 'RICE', [
    ['A', '1000', 1, '100%', 3, WHY],
    ['B', '1000.01', 1, '100%', 3, WHY],
  ]);
  expect(await order(page)).toEqual([
    ['1', 'B', '333.3', '1000.01 x 1 x 100% / 3'],
    ['2', 'A', '333.3', '1000 x 1 x 100% / 3'],
  ]);
});

test('AC-21: small decimals do not break a tie', async ({ page }) => {
  await start(page, 'RICE', [
    ['A', '0.1', 3, '100%', 1, WHY],
    ['B', '0.3', 1, '100%', 1, WHY],
  ]);
  expect((await order(page)).map(([rank, name]) => rank + name)).toEqual([
    '1A',
    '1B',
  ]);
});

test('AC-22: an option without an effort is last, and says so', async ({
  page,
}) => {
  await start(page, 'RICE', [
    ['A', 9000, 3, '100%', '', WHY],
    ['B', 1, 1, '50%', 1, WHY],
  ]);
  expect((await order(page)).at(-1)).toEqual([
    '',
    'A',
    '',
    'Effort is missing',
  ]);
});

test('AC-23: an effort of 0 gives no score', async ({ page }) => {
  await start(page, 'RICE', [
    ['A', 10, 1, '50%', 0, WHY],
    ['B', 1, 1, '50%', 1, WHY],
  ]);
  expect((await order(page)).at(-1)).toEqual([
    '',
    'A',
    '',
    "Effort can't be used",
  ]);
  await follow(page, 'A: effort has to be more than 0.', 'Go to the number');
  await expect(cell(page, 'Effort', 1)).toBeFocused();
  await expectStatus(page, 'Fix a number');
});

test('AC-24: a number with a comma stays, and is pointed out', async ({
  page,
}) => {
  await start(page, 'RICE', [
    ['A', '1,000', 1, '50%', 1, WHY],
    ['B', 1, 1, '50%', 1, WHY],
  ]);
  await follow(
    page,
    'A: type numbers without commas, such as 1000 or 1.5.',
    'Go to the number',
  );
  await expect(cell(page, 'Reach', 1)).toBeFocused();
  await expect(cell(page, 'Reach', 1)).toHaveValue('1,000');
});

test('AC-25: only a number in range gives a score', async ({ page }) => {
  await start(page, 'RICE', [
    ['A', 10, 1, '50%', 1, WHY],
    ['B', 1, 1, '50%', 1, WHY],
  ]);
  const effort = cell(page, 'Effort', 1);
  for (const [text, message] of [
    ['lots', 'A: "lots" is not a number.'],
    ['-1', 'A: effort has to be more than 0.'],
    ['1.234', 'A: use two decimals at most.'],
    ['1000000001', 'A: numbers can go up to 1000000000.'],
  ]) {
    await effort.fill(text);
    await expect(callout(page).getByRole('paragraph')).toHaveText(message);
    expect((await order(page)).at(-1)).toEqual([
      '',
      'A',
      '',
      "Effort can't be used",
    ]);
  }
  for (const [text, score] of [
    ['1000000000', 'under 0.01'],
    ['1.25', '4.0'],
  ]) {
    await effort.fill(text);
    await expect(callout(page)).toHaveCount(0);
    expect((await order(page)).find(([, name]) => name === 'A')[2]).toBe(score);
  }
  await effort.fill('lots');
  await expectStatus(page, 'Fix a number');
});

test('AC-26: a reach of 0 is a score of 0', async ({ page }) => {
  await start(page, 'RICE', [
    ['A', 0, 1, '50%', 1, WHY],
    ['B', 1, 1, '50%', 1, WHY],
  ]);
  await expect(callout(page)).toHaveCount(0);
  expect((await order(page)).at(-1)).toEqual([
    '2',
    'A',
    '0',
    '0 x 1 x 50% / 1',
  ]);
});

test('AC-27: a score just above 0 says so', async ({ page }) => {
  await start(page, 'RICE', [['A', '0.01', '0.25', '50%', 1, WHY]]);
  expect((await order(page))[0][2]).toBe('under 0.01');
});

test('AC-28: no options, and only one, are not ready', async ({ page }) => {
  await follow(page, 'What are you choosing between?', 'Add an option');
  await expect(cell(page, 'Option', 1)).toBeFocused();
  await press(page, 'Delete option 1');
  await expectStatus(page, 'No options yet');
  await items(page).click();
  await paste(page, 'A');
  await follow(
    page,
    'One option is not a choice yet. What else could you do?',
    'Add an option',
  );
  await expect(cell(page, 'Option', 2)).toBeFocused();
  await press(page, 'Delete option 2');
  await expectStatus(page, 'Add another option');
});

test('AC-29: an option without a name is pointed out', async ({ page }) => {
  await start(page, 'RICE', [
    ['A', 10, 1, '50%', 1, WHY],
    ['', 1, 1, '50%', 1, WHY],
  ]);
  expect((await order(page)).at(-1)[1]).toBe('Option 2');
  await follow(page, 'Option 2 has no name yet.', 'Go to option 2');
  await expect(cell(page, 'Option', 2)).toBeFocused();
  await expectStatus(page, 'Finish the options');
});

test('AC-30: an option without a score is pointed out', async ({ page }) => {
  await start(page, 'RICE', [
    ['A', 10, 1, '50%', 1, WHY],
    ['B', 1, 1, '', 1, WHY],
  ]);
  await follow(page, 'B has no confidence yet.', 'Go to B');
  await expect(pick(page, 'Confidence', 2)).toBeFocused();
  await expectStatus(page, 'Score every option');
});

test('AC-31: RICE needs to know what reach counts', async ({ page }) => {
  const rows = [
    ['A', 10, 1, '50%', 1, WHY],
    ['B', 1, 1, '50%', 1, WHY],
  ];
  await start(page, 'RICE', rows, '');
  await follow(page, 'Reach counts what, and over how long?', 'Go to reach');
  await expect(reachCounts(page)).toBeFocused();
  await expectStatus(page, 'Say what reach counts');
});

test('AC-32: each WSJF score needs a 1 somewhere', async ({ page }) => {
  await start(page, 'WSJF', [
    ['A', 1, 2, 1, 1, WHY],
    ['B', 2, 3, 2, 2, WHY],
  ]);
  await follow(
    page,
    'Nothing has a 1 for urgency. Which option can wait longest?',
    'Go to urgency',
  );
  await expect(pick(page, 'Urgency', 1)).toBeFocused();
  await expectStatus(page, 'Start each score at 1');
});

test('AC-33: Musts at exactly 60% are allowed', async ({ page }) => {
  await start(page, 'MoSCoW', [
    ['A', 'Must', 6, WHY],
    ['B', 'Should', 2, WHY],
    ['C', 'Could', 2, WHY],
  ]);
  await expect(theOrder(page).getByRole('paragraph')).toHaveText(
    'Must 60%, Should 20%, Could 20%.',
  );
  await expect(mustReason(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-34: Musts just over 60% never say 60%', async ({ page }) => {
  await start(page, 'MoSCoW', [
    ['A', 'Must', '60.1', WHY],
    ['B', 'Should', '39.9', WHY],
  ]);
  await expect(theOrder(page).getByRole('paragraph')).toHaveText(
    'Must 61%, Should 40%, Could 0%.',
  );
  await follow(
    page,
    'The Musts take 61% of the effort. If time runs short, which could you do without? If none, say why.',
    'Go to the reason',
  );
  await expect(mustReason(page)).toBeFocused();
  await expect(mustReason(page)).toHaveAccessibleDescription(
    "Musts should leave room to give something up. If yours can't, say why.",
  );
  await expectStatus(page, 'Too many Musts');
});

test('AC-35: more than 60% is fine with a reason', async ({ page }) => {
  await start(page, 'MoSCoW', [
    ['A', 'Must', 9, WHY],
    ['B', 'Should', 1, WHY],
  ]);
  await mustReason(page).fill('The law asks for all of it');
  await expect(callout(page)).toHaveCount(0);
  // It is kept while the field is not needed.
  await cell(page, 'Effort', 1).fill('1');
  await expect(mustReason(page)).toHaveCount(0);
  await cell(page, 'Effort', 1).fill('9');
  await expect(mustReason(page)).toHaveValue('The law asks for all of it');
  await expectStatus(page, 'Ready');
});

test('AC-36: an effort never counts in "Won\'t this time"', async ({
  page,
}) => {
  await start(page, 'MoSCoW', [
    ['A', 'Must', 1, WHY],
    ['B', 'Should', 1, WHY],
    ['C', "Won't this time", '', WHY],
  ]);
  const shares = theOrder(page).getByRole('paragraph');
  for (const text of ['5', 'lots', '']) {
    await cell(page, 'Effort', 3).fill(text);
    await expect(callout(page)).toHaveCount(0);
    await expect(shares).toHaveText('Must 50%, Should 50%, Could 0%.');
  }
});

test('AC-37: a ranking with everything left out is not ready', async ({
  page,
}) => {
  await start(page, 'MoSCoW', [
    ['A', "Won't", '', WHY],
    ['B', "Won't", '', WHY],
  ]);
  await expect(theOrder(page).getByRole('paragraph')).toHaveCount(0);
  await follow(
    page,
    'Every option is left out this time. Which one will you do?',
    'Go to the first option',
  );
  await expect(pick(page, 'Group', 1)).toBeFocused();
  await expectStatus(page, 'Everything is left out');
});

test('AC-38: no shares until every effort is there', async ({ page }) => {
  await start(page, 'MoSCoW', [
    ['A', 'Must', 6, WHY],
    ['B', 'Should', '', WHY],
  ]);
  expect(await order(page)).toEqual([
    ['Must', 'A', '6', ''],
    ['Should', 'B', 'No effort yet', ''],
  ]);
  await expect(theOrder(page).getByRole('paragraph')).toHaveCount(0);
  await expectStatus(page, 'Score every option');
});

test('AC-39: MoSCoW goes by group, then by my order', async ({ page }) => {
  await start(page, 'MoSCoW', [
    ['A', "Won't", '', WHY],
    ['B', 'Could', 1, WHY],
    ['C', 'Must', 1, WHY],
    ['D', 'Should', 2, WHY],
    ['E', 'Must', 1, WHY],
  ]);
  expect(await order(page)).toEqual([
    ['Must', 'C', '1', '20%'],
    ['Must', 'E', '1', '20%'],
    ['Should', 'D', '2', '40%'],
    ['Could', 'B', '1', '20%'],
    ["Won't this time", 'A', '', ''],
  ]);
});

test('AC-40: an option without a group is last', async ({ page }) => {
  await start(page, 'MoSCoW', [
    ['A', '', 1, WHY],
    ['B', "Won't", '', WHY],
  ]);
  expect((await order(page)).at(-1)).toEqual(['No group yet', 'A', '1', '']);
});

test('AC-41: a score without a reason is pointed out', async ({ page }) => {
  await start(page, 'RICE', [
    ['A', 10, 1, '50%', 1, WHY],
    ['B', 1, 1, '50%', 1, ''],
  ]);
  await follow(page, 'Why does B get these scores?', 'Go to B');
  await expect(cell(page, 'Why these scores', 2)).toBeFocused();
  await expectStatus(page, 'Score with no reason');
});

test('AC-42: a ranking with nothing missing is ready', async ({ page }) => {
  const READY = {
    RICE: [
      ['A', 10, 1, '50%', 1, WHY],
      ['B', 1, 1, '50%', 1, WHY],
    ],
    WSJF: [
      ['A', 1, 1, 1, 1, WHY],
      ['B', 2, 2, 2, 2, WHY],
    ],
    MoSCoW: [
      ['A', 'Must', 1, WHY],
      ['B', 'Should', 1, WHY],
    ],
  };
  for (const [index, [words, rows]] of Object.entries(READY).entries()) {
    if (index > 0) await newRanking(page);
    await start(page, words, rows);
    await expect(callout(page)).toHaveCount(0);
    await showList(page);
    await expect(items(page).first()).toHaveText(/Ready$/);
    await items(page).first().click();
  }
});

test('AC-43: the counts follow the options', async ({ page }) => {
  await start(page, 'RICE', [
    ['A', 10, 1, '50%', 1, WHY],
    ['B', 1, 1, '50%', 1, WHY],
  ]);
  await expect(counts(page)).toHaveText(['2 options', '2 scored', '0 gaps']);
  await addButton(page).click();
  await expect(counts(page)).toHaveText(['3 options', '2 scored', '1 gap']);
});

const SAVED = 'aw:prioritization-scorer:v1';
const savedText = (page) =>
  page.evaluate((key) => localStorage.getItem(key), SAVED);
const expectSaved = (page, text) =>
  expect.poll(() => savedText(page)).toContain(text);
const titles = (page) =>
  items(page).locator('span:first-child').allTextContents();

async function openRanking(page, title) {
  await showList(page);
  await items(page).filter({ hasText: title }).click();
  await expect(titleField(page)).toHaveValue(title);
}

test('AC-44: a refresh keeps the work and the open ranking', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await start(page, 'RICE', [['Dark mode', 1200, 2, '80%', 3, WHY]]);
  const before = await options(page);
  await newRanking(page);
  await rename(page, 'Second');
  await openRanking(page, 'Mine');
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(titleField(page)).toHaveValue('Mine');
  await expect(reachCounts(page)).toHaveValue('customers per quarter');
  expect(await options(page)).toEqual(before);
  await showList(page);
  expect(await titles(page)).toEqual(['Second', 'Mine']);
  await expect(alert(page)).toHaveCount(0);
});

test('leaving the page at once loses nothing', async ({ page }) => {
  await paste(page, 'Half typed');
  await cell(page, 'Reach', 1).fill('12');
  await page.reload();
  await expect(cell(page, 'Reach', 1)).toHaveValue('12');
});

test('AC-45: a failed save says so and keeps the work', async ({ page }) => {
  await page.evaluate(() => {
    const { setItem } = Storage.prototype;
    window.repair = () => {
      Storage.prototype.setItem = setItem;
    };
    Storage.prototype.setItem = () => {
      throw new DOMException('Refused', 'SecurityError');
    };
  });
  await paste(page, 'Kept on screen');
  await expect(alert(page)).toContainText('Your work could not be saved.');
  await expect(cell(page, 'Option', 1)).toHaveValue('Kept on screen');
  await page.evaluate(() => window.repair());
  await press(page, 'Try again');
  await expect(alert(page)).toHaveCount(0);
  await expectSaved(page, 'Kept on screen');
});

test('AC-46: a deleted ranking comes back in its place', async ({ page }) => {
  await rename(page, 'Bottom');
  await newRanking(page);
  await rename(page, 'Middle');
  await paste(page, `${A}\n${B}`);
  const before = await options(page);
  await newRanking(page);
  await rename(page, 'Top');
  await openRanking(page, 'Middle');
  await press(page, 'Delete ranking');
  await expect(status(page)).toContainText('Deleted.');
  await expect(list(page)).toBeVisible();
  expect(await titles(page)).toEqual(['Top', 'Bottom']);
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Middle');
  expect(await options(page)).toEqual(before);
  await showList(page);
  expect(await titles(page)).toEqual(['Top', 'Middle', 'Bottom']);
});

test('the only ranking is deleted and brought back by keyboard', async ({
  page,
}) => {
  await rename(page, 'Only one');
  await page.getByRole('button', { name: 'Delete ranking' }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Start your first ranking' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.keyboard.press('Tab');
  await expect(undo(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Only one');
});

test('after the last ranking is deleted, a new one keeps its method', async ({
  page,
}) => {
  await method(page).selectOption('MoSCoW');
  await page.reload();
  await expect(method(page)).toHaveValue('moscow');
  await press(page, 'Delete ranking');
  await press(page, 'Start your first ranking');
  await expect(method(page)).toHaveValue('moscow');
});

test('AC-47: a deleted option comes back in its place', async ({ page }) => {
  await paste(page, `First\n${A}\nLast`);
  const before = await options(page);
  await press(page, 'Delete option 2');
  expect(await names(page)).toEqual(['First', 'Last']);
  await undo(page).click();
  await expect(cell(page, 'Option', 2)).toBeFocused();
  expect(await options(page)).toEqual(before);
});

test('AC-48: a copy is on top, and changes on its own', async ({ page }) => {
  await rename(page, 'Ideas');
  await start(page, 'RICE', [['Dark mode', 1200, 2, '80%', 3, WHY]]);
  const before = await options(page);
  await press(page, 'Duplicate ranking');
  await expect(titleField(page)).toHaveValue('Copy of Ideas');
  expect(await options(page)).toEqual(before);
  await cell(page, 'Option', 1).fill('Changed');
  await cell(page, 'Reach', 1).fill('5');
  await showList(page);
  expect(await titles(page)).toEqual(['Copy of Ideas', 'Ideas']);
  await items(page).last().click();
  await expect(titleField(page)).toHaveValue('Ideas');
  expect(await options(page)).toEqual(before);
});

test('AC-49: in two tabs, either version can be kept', async ({ page }) => {
  await rename(page, 'First tab');
  await expectSaved(page, 'First tab');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).click();
  await rename(other, 'Second tab');
  await expectSaved(other, 'Second tab');
  await expect(alert(page)).toHaveText(
    'Your rankings were changed in another tab.',
  );
  await paste(page, 'Not saved');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(600);
  expect(await savedText(page)).toContain('Second tab');
  await press(page, 'Load the newer rankings');
  await expect(titleField(page)).toHaveValue('Second tab');
  await expect(undo(page)).toHaveCount(0);
  await rename(page, 'Third');
  await expectSaved(page, 'Third');
  await press(other, 'Keep what is here');
  await expectSaved(other, 'Second tab');
});

test('AC-50: work that cannot be read is kept until "Start again"', async ({
  page,
}) => {
  await expectSaved(page, 'Untitled ranking');
  const bad = '{"rankings":[{"id":"a"}],"selectedId":null}';
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAVED, bad],
  );
  await page.reload();
  await expect(alert(page)).toHaveText(
    'Your saved rankings could not be read. They have not been changed.',
  );
  await press(page, 'Start your first ranking');
  await rename(page, 'Someone new');
  await page.waitForTimeout(600);
  expect(await savedText(page)).toBe(bad);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download the saved file'),
  ]);
  expect(await readFile(await file.path(), 'utf8')).toBe(bad);
  await press(page, 'Start again');
  await expectSaved(page, 'Someone new');
});

async function copied(page, name) {
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await press(page, name);
  await expect(status(page)).toContainText('Copied.');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  return text.replaceAll('\r\n', '\n');
}

async function download(page, name) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, name),
  ]);
  const text = await readFile(await file.path(), 'utf8');
  return { name: file.suggestedFilename(), text };
}

async function restoreFile(page, text) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Restore backup'),
  ]);
  await chooser.setFiles({
    name: 'backup.json',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(text),
  });
}

test('AC-51: a ranking is copied as Markdown', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await rename(page, 'Ideas');
  await start(page, 'RICE', [
    ['Search', 100, 1, '50%', 1, WHY],
    ['Dark mode', 1200, 2, '80%', 3, 'In the survey'],
  ]);
  expect(await copied(page, 'Copy as Markdown')).toBe(`## Ideas

Method: RICE. Reach counts: customers per quarter.

- **Search.** Reach: 100. Impact: 1. Confidence: 50%. Effort: 1. Why: Asked for.
- **Dark mode.** Reach: 1200. Impact: 2. Confidence: 80%. Effort: 3. Why: In the survey.

| Rank | Option | Score | How |
|---|---|---|---|
| 1 | Dark mode | 640.0 | 1200 x 2 x 80% / 3 |
| 2 | Search | 50.0 | 100 x 1 x 50% / 1 |
`);
});

test('AC-52: the ranked list is copied as cells, with real numbers', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, 'RICE', [
    ['Search', 100, 1, '50%', 1, WHY],
    ['=1+1', 1200, 2, '80%', 3, 'DEC-1'],
  ]);
  expect(await copied(page, 'Copy ranked list')).toBe(
    [
      'Rank\tOption\tScore\tHow\tWhy',
      "1\t'=1+1\t640.0\t1200 x 2 x 80% / 3\t'DEC-1",
      '2\tSearch\t50.0\t100 x 1 x 50% / 1\tAsked for',
    ].join('\n'),
  );
});

test('AC-53: the CSV has a row for each option of every method', async ({
  page,
}) => {
  await start(page, 'RICE', [['A', 1200, 2, '80%', 3, WHY]]);
  await newRanking(page);
  await start(page, 'WSJF', [['B', 8, 5, 1, 3, WHY]]);
  await newRanking(page);
  await start(page, 'MoSCoW', [['C', 'Must', 5, WHY]]);
  const { name, text } = await download(page, 'Download CSV');
  expect(name).toBe('prioritization-scorer.csv');
  expect(text).toBe(
    [
      '\uFEFFranking,method,reach counts,option,reach,impact,confidence,effort,value,urgency,risk,job size,group,moscow effort,why more than 60%,why,rank,score,missing,ranking number',
      'Untitled ranking,MoSCoW,,C,,,,,,,,,Must,5,,Asked for,,,Add another option. Too many Musts.,1',
      'Untitled ranking,WSJF,,B,,,,,8,5,1,3,,,,Asked for,1,4.666667,Add another option. Start each score at 1.,2',
      'Untitled ranking,RICE,customers per quarter,A,1200,2,80%,3,,,,,,,,Asked for,1,640,Add another option.,3',
      '',
    ].join('\r\n'),
  );
});

test('AC-54: awkward text stays in its own cell of the CSV', async ({
  page,
}) => {
  await start(page, 'RICE', [['a, "b"', 1, 2, '80%', 3, 'LINES']]);
  await showList(page);
  // Fields hold one line, so a line break comes in with a backup.
  const backup = await download(page, 'Download backup');
  await restoreFile(page, backup.text.replace('LINES', 'one\\ntwo'));
  await press(page, 'Replace my rankings');
  await items(page).click();
  const { text } = await download(page, 'Download CSV');
  expect(text).toContain(',"a, ""b""",1,2,80%,3,');
  expect(text).toContain(',"one\ntwo",1,');
});

test('AC-55: a restore asks first, and cancelling changes nothing', async ({
  page,
}) => {
  await rename(page, 'In the backup');
  await paste(page, A);
  const before = await options(page);
  await showList(page);
  const backup = await download(page, 'Download backup');
  expect(backup.name).toMatch(/^rankings-backup-\d{4}-\d\d-\d\d\.json$/);
  await items(page).click();
  await rename(page, 'Changed');
  await newRanking(page);
  await rename(page, 'Newer');
  await showList(page);
  await restoreFile(page, backup.text);
  await expect(alert(page)).toHaveText(
    'Replace your 2 rankings with the one in this backup?',
  );
  await press(page, 'Cancel');
  await expect(alert(page)).toHaveCount(0);
  expect(await titles(page)).toEqual(['Newer', 'Changed']);

  await restoreFile(page, backup.text);
  await press(page, 'Replace my rankings');
  await expect(status(page)).toContainText('Backup restored.');
  await expect.poll(() => titles(page)).toEqual(['In the backup']);
  await expectSaved(page, 'In the backup');
  await page.reload();
  if (isPhone(page)) await items(page).click();
  await expect(cell(page, 'Option', 1)).toBeVisible();
  expect(await options(page)).toEqual(before);
});

test('a backup is restored at once from the first screen', async ({ page }) => {
  await rename(page, 'Moved');
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await items(page).click();
  await press(page, 'Delete ranking');
  await restoreFile(page, text);
  await expect(items(page)).toContainText('Moved');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(alert(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
});

test('AC-56: a file that is not a backup changes nothing', async ({ page }) => {
  await rename(page, 'Mine');
  await showList(page);
  const other = await readFile(
    'src/tools/traceability-matrix/sample.json',
    'utf8',
  );
  for (const text of ['not a backup', '{"rankings":[{"id":1}]}', other]) {
    await restoreFile(page, text);
    await expect(alert(page)).toHaveText(
      'That file could not be read as a backup. Nothing has changed.',
    );
    expect(await titles(page)).toEqual(['Mine']);
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
  }
});

// Given a CSV downloaded from this tool, when I import it into an empty tool, then every ranking matches the original, including the scores of all three methods, commas, quotes, line breaks, text that starts with "=", and two rankings with the same words.
test.fixme('AC-57: to write', async () => {});

// Given an option called "mar2", a reason "DEC-1", an effort "1/2" and a reach "1,000", when I download CSV, save it in Excel and import it, then they are unchanged and every score is the same.
test.fixme('AC-58: to write', async () => {});

// Given a ranking with no options, and one with an empty option between two others, when I download CSV and import it, then both come back the same.
test.fixme('AC-59: to write', async () => {});

// Given text made by "Copy as Markdown" for each method, when I paste it into Import, then the preview shows that ranking, and adding it gives the same order.
test.fixme('AC-60: to write', async () => {});

// Given a reason that contains "Effort:" and ends with a period, when I copy it as Markdown and import it, then it comes back unchanged.
test.fixme('AC-61: to write', async () => {});

// Given I have two rankings, when I import three more, then I have five and the first two are unchanged.
test.fixme('AC-62: to write', async () => {});

// Given the preview is open, when I cancel, then nothing is added.
test.fixme('AC-63: to write', async () => {});

// Given a CSV with no "method" column, when I choose it, then nothing is added and the message names the missing column.
test.fixme('AC-64: to write', async () => {});

// Given a file with one good ranking and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
test.fixme('AC-65: to write', async () => {});

// Given a CSV with a job size of 4, then that ranking is left out, with the row number and the numbers it can be.
test.fixme('AC-66: to write', async () => {});

// Given two rows with the same ranking number but another title or method, then that ranking is left out with the reason.
test.fixme('AC-67: to write', async () => {});

// Given a CSV saved by Excel, with columns in a different order and the confidence as "80%", then it imports correctly.
test.fixme('AC-68: to write', async () => {});

// Given a CSV with text under a column with no heading, when I choose it, then the preview says that text will not be imported.
test.fixme('AC-69: to write', async () => {});

// Given I have just imported three rankings, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
test.fixme('AC-70: to write', async () => {});

// Given I have just imported three rankings and changed one, then Undo is no longer offered.
test.fixme('AC-71: to write', async () => {});

// Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
test.fixme('AC-72: to write', async () => {});

// Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
test.fixme('AC-73: to write', async () => {});

// Given the example inside `SKILL.md`, when it goes through the import code, then it gives one ranking with no errors, and its order is the one the example shows.
test.fixme('AC-74: to write', async () => {});

// Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
test.fixme('AC-75: to write', async () => {});

// Given the row is open, when I choose "Download skill", then I get `rank-options.zip`, and unzipping it on Windows and Mac gives `rank-options/SKILL.md`.
test.fixme('AC-76: to write', async () => {});

// Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
test.fixme('AC-77: to write', async () => {});

// Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.
test.fixme('AC-78: to write', async () => {});

// Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
test.fixme('AC-79: to write', async () => {});

// Given a screen 390px wide, when I open a ranking, then the page does not scroll sideways, and the options and the order scroll inside their own box.
test.fixme('AC-80: to write', async () => {});

// Given no rankings, when I choose "See it with sample rankings", then the tool opens with 12 sample rankings, some "Ready" and some not.
test.fixme('AC-81: to write', async () => {});

// Given I have rankings of my own, when I change or delete a sample, then my own rankings are unchanged.
test.fixme('AC-82: to write', async () => {});

// Given the page with samples is open, when I choose "Go to your own rankings", then I see my own rankings as I left them.
test.fixme('AC-83: to write', async () => {});

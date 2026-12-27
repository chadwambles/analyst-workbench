import { readFile } from 'node:fs/promises';
import { expectItems, showItems } from './frame.js';
import { expect, test } from './test.js';
import {
  expectMenu,
  expectPageEnd,
  expectTabOrder,
  GREEN,
  goToTop,
  headerStops,
  itemStops,
  readFocus,
  unfoldRows,
} from './keyboard.js';
import { unfoldAll } from './reveal.js';

// Every criterion in specs/prioritization-scorer.md has a test here.

const TOOL = '/tools/prioritization-scorer';
const isPhone = (page) => page.viewportSize().width < 700;
// Without room beside the page the list is out of sight. What is in it counts too.
const list = (page) =>
  page.getByRole('list', { name: 'Your rankings', includeHidden: true });
const items = (page) => list(page).getByRole('button', { includeHidden: true });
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
  else await showItems(page);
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
const options = async (page) => {
  await unfoldAll(page);
  return table(page)
    .locator('[data-row]')
    .evaluateAll((rows) =>
      rows.map((row) =>
        [...row.querySelectorAll('textarea, select')].map((one) =>
          one.tagName === 'SELECT' ? one.selectedOptions[0].text : one.value,
        ),
      ),
    );
};
const names = async (page) => (await options(page)).map(([name]) => name);

const addButton = (page) =>
  page
    .getByRole('region', { name: 'Options' })
    .getByRole('button', { name: 'Add an option', exact: true });

async function paste(page, text) {
  await press(page, 'Add several at once');
  const box = field(page, 'Paste options, one per line');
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
  // The fields of a row, also those that wait until it is unfolded.
  const headings = async () => {
    await unfoldAll(page);
    return table(page)
      .locator('[data-row]')
      .first()
      .locator('textarea, select')
      .evaluateAll((all) => all.map((one) => one.ariaLabel.split(', ')[0]));
  };
  const offered = async (label) => {
    await unfoldAll(page);
    return pick(page, label, 1).locator('option').allTextContents();
  };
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
  await expect(table(page).locator('[data-row]')).toHaveCount(200);
  const box = await paste(page, 'One more');
  await expect(alert(page)).toHaveText(
    'That would make 201 options. The limit is 200. Nothing was added.',
  );
  await expect(box).toHaveValue('One more');
  await expect(table(page).locator('[data-row]')).toHaveCount(200);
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
    page.getByText('This ranking is full. The limit is 200 options.'),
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
  await expect(table(page).locator('[data-row]')).toHaveCount(rows.length);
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
    ['1.234', 'A: use up to two decimal places.'],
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
  await follow(
    page,
    'What does reach count, and over how long?',
    'Go to reach',
  );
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
  await expect.poll(() => titles(page)).toEqual(['Second', 'Mine']);
  await expect(alert(page)).toHaveCount(0);
});

test('leaving the page at once loses nothing', async ({ page }) => {
  await paste(page, 'Half typed');
  await cell(page, 'Reach', 1).fill('12');
  await page.reload();
  await expect(cell(page, 'Reach', 1)).toHaveValue('12');
});

test('AC-45: a failed save says so and keeps the work', async ({ page }) => {
  // Its own first save, or the message comes while a button is being pressed.
  await expectSaved(page, 'Untitled ranking');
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
  // In one go, because the tool also tries again by itself.
  await page
    .getByRole('button', { name: 'Try again', exact: true })
    .evaluate((button) => {
      window.repair();
      button.click();
    });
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
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Bottom']);
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Middle');
  expect(await options(page)).toEqual(before);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Middle', 'Bottom']);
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
  await expect.poll(() => titles(page)).toEqual(['Copy of Ideas', 'Ideas']);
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
  await expect.poll(() => titles(page)).toEqual(['Newer', 'Changed']);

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
    await expect.poll(() => titles(page)).toEqual(['Mine']);
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
  }
});

const importPanel = (page) =>
  page.getByRole('region', { name: 'Import rankings' });
const canAdd = (page) => page.getByRole('list', { name: 'Can be added' });
const cannotAdd = (page) => page.getByRole('list', { name: 'Cannot be added' });

async function openImport(page) {
  if (isPhone(page) && (await titleField(page).isVisible())) {
    await showList(page);
  }
  await press(page, 'Import rankings');
  await expect(importPanel(page)).toBeFocused();
}

async function chooseCsv(page, content) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Choose a CSV file'),
  ]);
  await chooser.setFiles({
    name: 'rankings.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(content),
  });
}

async function pasteText(page, text) {
  await field(page, 'Or paste text').fill(text);
  await press(page, 'Preview the text');
}

const THREE = 'ranking,method,option\nOne,RICE,a\nTwo,WSJF,b\nThree,MoSCoW,c\n';

// The saved work, without what an import makes new.
const savedRankings = async (page) =>
  JSON.parse(await savedText(page)).rankings.map((one) => ({
    ...one,
    id: 0,
    updatedAt: 0,
    options: one.options.map((option) => ({ ...option, id: 0 })),
  }));

// Replaces everything with a backup of nothing.
async function empty(page) {
  await showList(page);
  await restoreFile(page, '{"rankings":[],"selectedId":null}');
  await press(page, 'Replace my rankings');
  await expect(items(page)).toHaveCount(0);
}

test('AC-57: an exported CSV comes back with nothing lost', async ({
  page,
}) => {
  await rename(page, 'Twin');
  await start(page, 'RICE', [
    ['=1+1, "quoted"', 1200, 2, '80%', 3, 'LINES'],
    ['B', 5, 1, '50%', 2, WHY],
  ]);
  await method(page).selectOption('WSJF');
  await pick(page, 'Value', 1).selectOption('8');
  await method(page).selectOption('MoSCoW');
  await pick(page, 'Group', 1).selectOption('Must');
  await cell(page, 'Effort', 1).fill('15');
  await press(page, 'Duplicate ranking');
  await rename(page, 'Twin');
  await newRanking(page);
  await rename(page, 'No options');
  await showList(page);
  const backup = await download(page, 'Download backup');
  // Fields hold one line, so a line break comes in with a backup.
  await restoreFile(page, backup.text.replaceAll('LINES', 'one\\ntwo'));
  await press(page, 'Replace my rankings');
  await expectSaved(page, 'one\\ntwo');
  const before = await savedRankings(page);
  expect(before).toHaveLength(3);
  expect(before[1].options[0]).toMatchObject({
    effort: '3',
    value: '8',
    work: '15',
  });
  await items(page).first().click();
  const { text } = await download(page, 'Download CSV');
  await empty(page);
  await openImport(page);
  await chooseCsv(page, text);
  await press(page, 'Add 3 rankings');
  await expect(titleField(page)).toHaveValue('No options');
  await expect.poll(() => savedRankings(page)).toEqual(before);
});

test('AC-58: what Excel would change comes back as typed', async ({ page }) => {
  await rename(page, 'Dates');
  await start(page, 'RICE', [['mar2', 5, 1, '50%', 2, 'DEC-1']]);
  await cell(page, 'Reach', 1).fill('1,000');
  await cell(page, 'Effort', 1).fill('1/2');
  const before = await options(page);
  const { text } = await download(page, 'Download CSV');
  for (const typed of [",'mar2,", `,"'1,000",`, ",'1/2,", ",'DEC-1,"]) {
    expect(text).toContain(typed);
  }
  await press(page, 'Delete ranking');
  await openImport(page);
  await chooseCsv(page, text);
  await press(page, 'Add 1 ranking');
  await expect(titleField(page)).toHaveValue('Dates');
  expect(await options(page)).toEqual(before);
});

test('AC-59: an empty option and an empty ranking both come back', async ({
  page,
}) => {
  await rename(page, 'Gap');
  await start(page, 'RICE', [['First', 5, 1, '50%', 2, WHY]]);
  await addButton(page).click();
  await addButton(page).click();
  await cell(page, 'Option', 3).fill('Last');
  await newRanking(page);
  await rename(page, 'Nothing yet');
  await expectSaved(page, 'Nothing yet');
  const before = await savedRankings(page);
  const { text } = await download(page, 'Download CSV');
  await empty(page);
  await openImport(page);
  await chooseCsv(page, text);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Nothing yetRICE. 0 options. No options yet',
    'GapRICE. 3 options. Finish the options',
  ]);
  await press(page, 'Add 2 rankings');
  await expect.poll(() => savedRankings(page)).toEqual(before);
});

test('AC-60, AC-61: copied Markdown can be pasted in, for each method', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const reason = 'Effort: big. Ends here.';
  for (const [words, ...rows] of [
    ['RICE', ['A', 5, 1, '50%', 2, reason], ['B', 1200, 2, '80%', 3, WHY]],
    ['WSJF', ['A', 1, 2, 3, 5, reason], ['B', 13, 1, 1, 1, WHY]],
    ['MoSCoW', ['A', 'Should', 5, reason], ['B', 'Must', 7.5, WHY]],
  ]) {
    await rename(page, words);
    await start(page, words, rows);
    if (words === 'RICE') await reachCounts(page).fill('Reach: a day.');
    const before = [await options(page), await order(page)];
    const copy = await copied(page, 'Copy as Markdown');
    // So that it can't be taken for the one that comes in.
    await rename(page, 'The first one');
    await openImport(page);
    await pasteText(page, copy);
    await expect(canAdd(page).getByRole('listitem')).toContainText([
      `${words}${words}. 2 options.`,
    ]);
    await press(page, 'Add 1 ranking');
    await expect(status(page)).toContainText('Added 1 ranking.');
    await expect(titleField(page)).toHaveValue(words);
    expect([await options(page), await order(page)]).toEqual(before);
    if (words === 'RICE') {
      await expect(reachCounts(page)).toHaveValue('Reach: a day.');
    }
    await newRanking(page);
  }
});

test('AC-62, AC-70: an import adds to the end, and Undo takes it all back', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await paste(page, A);
  await newRanking(page);
  await rename(page, 'Mine too');
  await expectSaved(page, 'Mine too');
  const before = await savedRankings(page);
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 rankings');
  await expect(status(page)).toContainText('Added 3 rankings.');
  await expect(titleField(page)).toHaveValue('One');
  await showList(page);
  await expect
    .poll(() => titles(page))
    .toEqual(['Mine too', 'Mine', 'One', 'Two', 'Three']);
  await expectSaved(page, 'Three');
  expect((await savedRankings(page)).slice(0, 2)).toEqual(before);
  await undo(page).click();
  await expect.poll(() => titles(page)).toEqual(['Mine too', 'Mine']);
  await expect.poll(() => savedRankings(page)).toEqual(before);
});

test('AC-63: cancelling adds nothing', async ({ page }) => {
  await rename(page, 'Mine');
  await openImport(page);
  await chooseCsv(page, THREE);
  await expect(canAdd(page).getByRole('listitem')).toHaveCount(3);
  await press(page, 'Cancel');
  await expect(importPanel(page)).toHaveCount(0);
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Mine']);
  await expectSaved(page, 'Mine');
  expect(await savedText(page)).not.toContain('Three');
});

test('AC-64: a file that cannot be used says why and adds nothing', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await openImport(page);
  await chooseCsv(page, 'ranking,option\nOne,a\n');
  await expect(alert(page)).toHaveText(
    'The file has no "method" column. Nothing was added.',
  );
  await chooseCsv(page, 'x'.repeat(1024 * 1024 + 1));
  await expect(alert(page)).toContainText('over the limit of 1 MB');
  await pasteText(page, 'just some words');
  await expect(alert(page)).toContainText('No rankings were found.');
  await press(page, 'Cancel');
  await expect.poll(() => titles(page)).toEqual(['Mine']);
});

test('AC-65, AC-66, AC-67: one with a problem is named, and the good one is offered', async ({
  page,
}) => {
  await openImport(page);
  const long = 'x'.repeat(81);
  await chooseCsv(
    page,
    [
      'ranking,method,option,job size,ranking number,owner',
      'Title,WSJF,a,1,1',
      'Other,WSJF,b,1,1',
      'Method,WSJF,a,1,2',
      'Method,RICE,b,1,2',
      `${long},RICE,a,,3`,
      'Size,WSJF,a,4,4',
      'Good,RICE,a,,5',
    ].join('\n'),
  );
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'TitleRows 2 and 3 have the same ranking number, but "ranking" is different.',
    'MethodRows 4 and 5 have the same ranking number, but "method" is different.',
    `${long}The title is 81 characters. The limit is 80.`,
    'SizeRow 7: "4" is not a job size. It can be 1, 2, 3, 5, 8, 13 or 20.',
  ]);
  await expect(importPanel(page)).toContainText(
    'This column was not used: owner.',
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await press(page, 'Add 1 ranking');
  await expect(titleField(page)).toHaveValue('Good');
});

test('AC-68: a file saved by Excel, in another order, is read correctly', async ({
  page,
}) => {
  await openImport(page);
  const text =
    'Confidence;Impact;OPTION;effort;method;ranking;reach\r\n80%;0,5;Jos\u00e9;1.5;rice;Caf\u00e9;1200\r\n0,5;3;B;2;rice;Caf\u00e9;1\r\n';
  await chooseCsv(page, Buffer.from(text, 'latin1'));
  await press(page, 'Add 1 ranking');
  await expect(titleField(page)).toHaveValue('Caf\u00e9');
  expect(await options(page)).toEqual([
    ['Jos\u00e9', '1200', '0.5 Low', '80% Medium', '1.5', ''],
    ['B', '1', '3 Massive', '50% Low', '2', ''],
  ]);
});

test('AC-69: text under a column with no heading is not lost silently', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(page, 'ranking,method,,option\nOne,RICE,lost,a\n');
  await expect(importPanel(page)).toContainText(
    'There is text under a column with no heading. It will not be imported.',
  );
});

test('AC-71: Undo of an import goes away once an imported ranking is changed', async ({
  page,
}) => {
  await rename(page, 'Mine');
  const importThree = async () => {
    await openImport(page);
    await chooseCsv(page, THREE);
    await press(page, 'Add 3 rankings');
    await expect(undo(page)).toBeVisible();
  };
  for (const change of [
    () => titleField(page).fill('typed'),
    () => reachCounts(page).fill('typed'),
    () => method(page).selectOption('WSJF'),
    () => pick(page, 'Impact', 1).selectOption('2 High'),
    async () => {
      await press(page, 'Add several at once');
      await field(page, 'Paste options, one per line').fill('typed');
    },
  ]) {
    await importThree();
    await change();
    await expect(undo(page)).toHaveCount(0);
  }
  // Changing a ranking that was there before leaves it.
  await importThree();
  await openRanking(page, 'Mine');
  await reachCounts(page).fill('still here');
  await undo(page).click();
  await expect(items(page)).toHaveCount(16);
  await expectSaved(page, 'still here');
});

test('rankings can be imported on the first screen, by keyboard alone', async ({
  page,
}) => {
  await press(page, 'Delete ranking');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('button', { name: 'Import rankings' }).focus();
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('## Typed\nMethod: RICE.\n- **A.** Reach: 5.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Add 1 ranking' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Typed');
  await undo(page).click();
  await expect(
    page.getByRole('button', { name: 'Start your first ranking' }),
  ).toBeVisible();
});

test('loading the newer work ends the Undo of an import', async ({ page }) => {
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 rankings');
  await expectSaved(page, 'Three');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).first().click();
  await titleField(other).fill('Newer');
  await expectSaved(other, 'Newer');
  await expect(undo(page)).toBeVisible();
  await press(page, 'Load the newer rankings');
  await expect(titleField(page)).toHaveValue('Newer');
  await expect(undo(page)).toHaveCount(0);
});

test("a phone's back button leaves the import", async ({ page }) => {
  test.skip(!isPhone(page), 'Wider screens add nothing to go back to');
  await showList(page);
  await openImport(page);
  await page.goBack();
  await expect(importPanel(page)).toHaveCount(0);
  await expectItems(page);
});

const AGENT_ROW = 'Like this tool? Here are the agentic instructions.';
const agentText = (page) =>
  page.getByRole('textbox', { name: 'Agent instructions' });

async function openAgent(page) {
  await expect(agentText(page)).toHaveCount(0);
  await page.getByText(AGENT_ROW).click();
  await expect(agentText(page)).toBeVisible();
}

test('AC-72, AC-73, AC-78: the copy and the skill hold the same text, and none of mine', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await rename(page, 'My secret title');
  await paste(page, 'secret option');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  await expect(status(page)).toContainText('Copied.');
  const { name, text } = await download(page, 'Download skill');
  expect(name).toBe('rank-options.zip');
  const file = (
    await readFile('src/tools/prioritization-scorer/SKILL.md', 'utf8')
  ).replaceAll('\r\n', '\n');
  expect(text).toContain(file);
  const [, settings, rest] = file.match(/^(---\n.*?\n---\n\n)(.*)$/s);
  expect(settings).toContain('name: rank-options');
  expect(words).toBe(rest);
  await expect(agentText(page)).toHaveValue(rest);
  expect(words + text).not.toContain('secret');
});

test('AC-74: the instructions pasted into Import give one ranking', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await press(page, 'Delete ranking');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  await press(page, 'Import rankings');
  await pasteText(page, words);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Ideas for the library siteRICE. 3 options. Ready',
  ]);
  await expect(cannotAdd(page)).toHaveCount(0);
  await press(page, 'Add 1 ranking');
  const rows = words
    .match(/^\| \d .*$/gm)
    .map((row) => row.slice(2, -2).split(' | '));
  expect(rows).toHaveLength(3);
  await expect(titleField(page)).toHaveValue('Ideas for the library site');
  expect(await order(page)).toEqual(rows);
});

test('AC-75: a blocked copy says so and selects the text', async ({ page }) => {
  await openAgent(page);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
  });
  await press(page, 'Copy instructions');
  await expect(alert(page)).toContainText('Your browser blocked copying.');
  await expect(agentText(page)).toBeFocused();
  const isAllSelected = await agentText(page).evaluate(
    (box) => box.selectionStart === 0 && box.selectionEnd === box.value.length,
  );
  expect(isAllSelected).toBe(true);
});

test('AC-76, AC-77: the zip holds one folder with a skill agents accept', async ({
  page,
}) => {
  await openAgent(page);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download skill'),
  ]);
  const bytes = await readFile(await file.path());
  // The list of files at the end of the zip.
  const end = bytes.length - 22;
  expect(bytes.readUInt32LE(end)).toBe(0x06054b50);
  expect(bytes.readUInt16LE(end + 10)).toBe(1);
  const entry = bytes.readUInt32LE(end + 16);
  expect(bytes.toString('utf8', entry + 46, end)).toBe('rank-options/SKILL.md');
  expect(bytes.toString('utf8')).toMatch(
    /\nname: [a-z0-9-]{1,64}\r?\ndescription: .{1,200}\r?\n---/,
  );
});

const extraWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('AC-79: Tab reaches everything in the editor, in order, with a full ring', async ({
  page,
}) => {
  const words = {
    RICE: ['Reach', 'Impact', 'Confidence', 'Effort'],
    WSJF: ['Value', 'Urgency', 'Risk', 'Job size'],
    MoSCoW: ['Group', 'Effort'],
  };
  await rename(page, 'Mine');
  await paste(page, 'Dark\nSearch');
  // This also ends the Undo of the paste.
  await cell(page, 'Option', 1).fill('Dark mode');
  await press(page, 'Add several at once');
  for (const [name, parts] of Object.entries(words)) {
    await method(page).selectOption(name);
    if (name === 'MoSCoW') {
      await pick(page, 'Group', 1).selectOption('Must');
      await pick(page, 'Group', 2).selectOption('Should');
      await cell(page, 'Effort', 1).fill('9');
      await cell(page, 'Effort', 2).fill('1');
    }
    const next = name === 'MoSCoW' ? 'Go to the reason' : 'Go to Dark mode';
    const state = name === 'MoSCoW' ? 'Too many Musts' : 'Score every option';
    const stops = await unfoldRows(page, [
      'Method',
      ...({ RICE: ['Reach counts'], MoSCoW: ['Why more than 60%'] }[name] ??
        []),
      ...[1, 2].flatMap((row) => [
        ...['Option', ...parts, 'Why these scores'].map(
          (part) => `${part}, option ${row}`,
        ),
        `Delete option ${row}`,
      ]),
      'Add an option',
      'Add several at once',
      'Paste options, one per line',
      'Add these options',
      'Cancel',
      'The order',
      'Copy ranked list',
      'Options in order',
    ]);
    await goToTop(page);
    await expectTabOrder(page, [
      ...itemStops(page, 'ranking', 'rankings', [`Mine${state}`]),
      'Ranking title',
      'Export',
      'More for this ranking',
      ...stops,
      AGENT_ROW,
      next,
      'Read the guide',
    ]);
    await expectPageEnd(page);
  }
  await expectMenu(page, 'Export', ['Copy as Markdown', 'Download CSV']);
  await expectMenu(page, 'More for this ranking', [
    'Duplicate ranking',
    'Delete ranking',
  ]);
  await showList(page);
  await expectMenu(page, 'More for your rankings', [
    'Import rankings',
    'Download backup',
    'Restore backup',
  ]);
});

test('AC-79: a ready ranking is made, copied and deleted by keyboard alone', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const { keyboard } = page;
  const go = async (name) => {
    await page.getByRole('button', { name, exact: true }).last().focus();
    await keyboard.press('Enter');
  };
  await reachCounts(page).focus();
  await keyboard.type('visits per month');
  await go('Add several at once');
  await keyboard.type('Search\t900\t3\t50%\t4\tAsked for\nDark mode');
  await keyboard.press('Tab');
  await keyboard.press('Enter');
  await cell(page, 'Option', 2).focus();
  await keyboard.press('Tab');
  await keyboard.type('1200');
  await keyboard.press('Tab');
  await keyboard.type('2 H');
  await keyboard.press('Tab');
  await keyboard.type('80');
  await keyboard.press('Tab');
  await keyboard.type('3');
  await keyboard.press('Tab');
  await keyboard.type('In the survey');
  await expect
    .poll(() => order(page))
    .toEqual([
      ['1', 'Dark mode', '640.0', '1200 x 2 x 80% / 3'],
      ['2', 'Search', '337.5', '900 x 3 x 50% / 4'],
    ]);
  await expect(callout(page)).toHaveCount(0);
  await go('Copy ranked list');
  await expect(status(page)).toContainText('Copied.');
  await go('Delete ranking');
  await expect(
    page.getByRole('button', { name: 'Start your first ranking' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await keyboard.press('Control+z');
  await expect(cell(page, 'Option', 2)).toHaveValue('Dark mode');
});

test('the first screen says what the tool does, and Tab reaches all of it', async ({
  page,
}) => {
  await press(page, 'Delete ranking');
  await expectSaved(page, '"rankings":[]');
  await page.evaluate((key) => localStorage.setItem(key, '{'), SAVED);
  await page.reload();
  await expect(alert(page)).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Put your options in order, and show why',
    }),
  ).toBeVisible();
  await expect(
    page.getByText(/^List what you are choosing between/),
  ).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await expect(list(page)).toHaveCount(0);
  await goToTop(page);
  await expectTabOrder(page, [
    ...headerStops(page),
    'Download the saved file',
    'Start again',
    'Start your first ranking',
    'See it with sample rankings',
    'Import rankings',
    'Restore backup',
    AGENT_ROW,
  ]);
  await expectPageEnd(page);
});

test('the agent instructions are used by keyboard', async ({ page }) => {
  await page.getByText(AGENT_ROW).focus();
  await page.keyboard.press('Enter');
  for (const name of [
    'Copy instructions',
    'Download skill',
    'How to add a skill',
    'Agent instructions',
  ]) {
    await page.keyboard.press('Tab');
    expect(await readFocus(page)).toMatchObject({ name, ring: GREEN });
  }
});

test('AC-80: the page does not scroll sideways, and each part has its own scroll', async ({
  page,
}) => {
  const word = 'x'.repeat(120);
  await rename(page, 'x'.repeat(80));
  await reachCounts(page).fill('x'.repeat(60));
  const reach = '1234567890.1234567890';
  await paste(
    page,
    `${word}\t1000000000\t2\t80%\t0.01\t${word}${word}\ny${word.slice(1)}\t${reach.slice(0, 20)}`,
  );
  await openAgent(page);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  for (const name of ['Options', 'The order']) {
    const box = page.getByRole('region', { name }).getByRole('table');
    const sizes = await box.locator('..').evaluate((element) => {
      element.scrollLeft = 1000;
      return {
        hides: element.scrollWidth > element.clientWidth,
        scrolled: element.scrollLeft > 0,
        inside: element.getBoundingClientRect().right <= window.innerWidth,
      };
    });
    expect(sizes.inside).toBe(true);
    // Wider screens have room for all of the order. What has no room in a row of
    // the options waits until it is unfolded.
    if (isPhone(page) || name === 'Options') {
      const scrolls = name === 'The order';
      expect(sizes).toMatchObject({ hides: scrolls, scrolled: scrolls });
    }
  }
  for (const name of ['WSJF', 'MoSCoW']) {
    await method(page).selectOption(name);
    expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  }
});

test("the browser's back button returns to the list, then leaves", async ({
  page,
}) => {
  await rename(page, 'Mine');
  await expectSaved(page, 'Mine');
  await page.goto('/');
  await page.goto(TOOL);
  const item = items(page).filter({ hasText: 'Mine' });
  await item.click();
  await expect(titleField(page)).toBeVisible();
  if (isPhone(page)) {
    await page.goBack();
    await expect(item).toBeFocused();
    await expect(titleField(page)).toBeHidden();
    // The button on the page goes the same way back, so nothing piles up.
    await item.click();
    await showList(page);
  }
  await page.goBack();
  await expect(page).toHaveURL('/');
});

test('a refresh keeps the ranking open, and a new visit starts at the list', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await expectSaved(page, 'Mine');
  await page.reload();
  await expect(titleField(page)).toBeVisible();
  const visit = await page.context().newPage();
  await visit.goto(TOOL);
  await expectItems(visit);
  if (isPhone(page)) await expect(titleField(visit)).toBeHidden();
});

const heading = (page, name) => page.getByRole('heading', { name });

test('the guide opens from the counts at its top, and the work is kept', async ({
  page,
}) => {
  await rename(page, 'Kept');
  await page.getByRole('link', { name: 'Read the guide' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/guide`);
  const title = heading(page, 'Why every score needs a reason');
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  const back = page.getByRole('link', {
    name: 'Back to the prioritization scorer',
  });
  await expect(back).toHaveCount(2);
  await back.last().click();
  await expect(page).toHaveURL(TOOL);
  // The way back is a new visit, so a phone shows the list.
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Kept']);
});

test('"How to add a skill" opens that part of the guide', async ({ page }) => {
  await openAgent(page);
  await page.getByRole('link', { name: 'How to add a skill' }).click();
  const part = heading(page, 'How to add a skill');
  await expect(part).toBeFocused();
  await expect(part).toBeInViewport();
  await expect(page.locator('article li a')).toHaveCount(4);
});

test('the guide ends with a blank template to download by keyboard', async ({
  page,
}) => {
  await page.goto(`${TOOL}/guide`);
  const link = page.getByRole('link', { name: 'Download a blank template' });
  await link.focus();
  // As a separate file, Vercel would replace its name.
  expect(await link.getAttribute('href')).toMatch(/^data:/);
  const downloading = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  const file = await downloading;
  expect(file.suggestedFilename()).toBe('ranking-template.xlsx');
  expect(await readFile(await file.path())).toEqual(
    await readFile('src/tools/prioritization-scorer/template.xlsx'),
  );
});

const NOTE = 'These are sample rankings. Change anything you like.';
const SAMPLE_KEY = 'aw:prioritization-scorer-sample:v1';
const savedSamples = (page) =>
  page.evaluate((key) => localStorage.getItem(key), SAMPLE_KEY);

test('AC-81: the first screen opens the tool with 12 sample rankings', async ({
  page,
}) => {
  await press(page, 'Delete ranking');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('link', { name: 'See it with sample rankings' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/sample`);
  await expect(page.getByText(NOTE)).toBeVisible();
  await expect(items(page)).toHaveCount(12);
  const words = await items(page).allTextContents();
  const ready = words.filter((text) => text.endsWith('Ready')).length;
  expect(ready).toBeGreaterThan(0);
  expect(ready).toBeLessThan(12);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-82, AC-83: samples leave my own rankings alone, and I can go back to them', async ({
  page,
}) => {
  await rename(page, 'My own');
  await paste(page, 'mine');
  await expectSaved(page, '"mine"');
  const mine = await savedText(page);
  await page.goto(`${TOOL}/sample`);
  await items(page).first().click();
  await rename(page, 'Changed sample');
  await expect.poll(() => savedSamples(page)).toContain('Changed sample');
  await press(page, 'Delete ranking');
  await expect(items(page)).toHaveCount(11);
  expect(await savedText(page)).toBe(mine);

  await page.getByRole('link', { name: 'Go to your own rankings' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(TOOL);
  await expect(page.getByText(NOTE)).toHaveCount(0);
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['My own']);
  await items(page).click();
  await expect(cell(page, 'Option', 1)).toHaveValue('mine');
  expect(await savedText(page)).toBe(mine);
});

test('the samples can all be brought back', async ({ page }) => {
  const sample = JSON.parse(
    await readFile('src/tools/prioritization-scorer/sample.json', 'utf8'),
  );
  const one = { rankings: sample.rankings.slice(0, 1), selectedId: null };
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAMPLE_KEY, JSON.stringify(one)],
  );
  await page.goto(`${TOOL}/sample`);
  await items(page).click();
  await press(page, 'Delete ranking');
  await press(page, 'Bring back the sample rankings');
  await expect(items(page)).toHaveCount(12);
  await expect(undo(page)).toHaveCount(0);
  await expect(page.getByRole('main')).toBeFocused();
});

test('writing, exporting, importing and restoring sends nothing to outside hosts', async ({
  page,
  context,
  baseURL,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const hosts = new Set();
  context.on('request', (request) => {
    const { protocol, host } = new URL(request.url());
    if (protocol.startsWith('http')) hosts.add(host);
  });
  for (const address of [`${TOOL}/guide`, `${TOOL}/sample`]) {
    await page.goto(address, { waitUntil: 'networkidle' });
  }
  await items(page).first().click();
  await copied(page, 'Copy as Markdown');
  await copied(page, 'Copy ranked list');
  const csv = await download(page, 'Download CSV');
  await openImport(page);
  await chooseCsv(page, csv.text);
  await press(page, 'Add 12 rankings');
  await expect(titleField(page)).toBeVisible();
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await restoreFile(page, text);
  await press(page, 'Replace my rankings');
  await expect(status(page)).toContainText('Backup restored.');
  await page.waitForLoadState('networkidle');
  expect([...hosts]).toEqual([new URL(baseURL).host]);
});

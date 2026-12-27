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
import { readFields, unfoldAll } from './reveal.js';

// Every criterion in specs/stakeholder-map.md has a test here.

const TOOL = '/tools/stakeholder-map';
const isPhone = (page) => page.viewportSize().width < 700;
// Without room beside the page the list is out of sight. What is in it counts too.
const list = (page) =>
  page.getByRole('list', { name: 'Your maps', includeHidden: true });
const items = (page) => list(page).getByRole('button', { includeHidden: true });
const field = (page, name) => page.getByRole('textbox', { name, exact: true });
const titleField = (page) => field(page, 'Map title');
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) await press(page, 'Back to your maps');
  else await showItems(page);
  await expect(list(page)).toBeVisible();
}

async function newMap(page) {
  await showList(page);
  await press(page, 'New map');
  await expect(titleField(page)).toHaveValue('Untitled map');
}

async function rename(page, title) {
  await titleField(page).fill(title);
  await titleField(page).press('Enter');
}

test.beforeEach(async ({ page }) => {
  await page.goto(TOOL);
  await press(page, 'Start your first map');
  await expect(titleField(page)).toBeVisible();
});

test('AC-1: the first map is created, selected and open', async ({ page }) => {
  await expect(titleField(page)).toHaveValue('Untitled map');
  // On a phone focus lands on the editor, so its keyboard does not pop up.
  await expect(
    isPhone(page)
      ? page.getByRole('region', { name: 'Editor' })
      : titleField(page),
  ).toBeFocused();
  await showList(page);
  await expect(items(page)).toHaveText(['Untitled mapNo people yet']);
  await expect(items(page)).toHaveAttribute('aria-current', 'true');
});

test('AC-2: renaming changes only that map', async ({ page }) => {
  await newMap(page);
  await rename(page, 'Ideas for spring');
  await expect(titleField(page)).toHaveValue('Ideas for spring');
  await showList(page);
  await expect(items(page)).toHaveText([
    'Ideas for springNo people yet',
    'Untitled mapNo people yet',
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
  await expect(titleField(page)).toHaveValue('Untitled map');
});

const table = (page) => page.getByRole('table', { name: 'People' });
const cell = (page, label, row) => field(page, `${label}, person ${row}`);
const pick = (page, label, row) =>
  page.getByRole('combobox', { name: `${label}, person ${row}`, exact: true });
const undo = (page) => page.getByRole('button', { name: 'Undo', exact: true });
const status = (page) => page.getByRole('status');
const alert = (page) => page.getByRole('alert');

// Every person, as the text of their fields.
const people = (page) =>
  readFields(table(page), [
    'Person',
    'Influence',
    'Interest',
    'What you believe',
    'How to test it',
    'Result',
    'What you found',
  ]);
const names = async (page) => (await people(page)).map(([name]) => name);

const addButton = (page) =>
  page
    .getByRole('region', { name: 'People' })
    .getByRole('button', { name: 'Add a person', exact: true });

async function paste(page, text) {
  await press(page, 'Add several at once');
  const box = field(page, 'Paste people, one per line');
  await expect(box).toBeFocused();
  await box.fill(text);
  await press(page, 'Add these people');
  return box;
}

const LEAD = [
  'Head of reception',
  'High',
  'High',
  'Check-in will slow down',
  'Watch two morning shifts',
  'Held up',
  'It took four minutes longer',
];
const FINANCE = [
  'Head of finance',
  'High',
  'Low',
  'They only care about the cost',
  'Ask what would make them say no',
  'Not tested yet',
  '',
];
const lines = (...rows) => rows.map((cells) => cells.join('\t')).join('\n');
const crowd = (count) =>
  Array.from({ length: count }, (_, i) => `Group ${i}`).join('\n');

test('AC-5: a new person goes at the end, ready for their name', async ({
  page,
}) => {
  await paste(page, lines(LEAD));
  await addButton(page).click();
  await expect(cell(page, 'Person', 2)).toBeFocused();
  expect(await people(page)).toEqual([
    LEAD,
    ['', 'Choose', 'Choose', '', '', 'Not tested yet', ''],
  ]);
  const offered = async (label) => {
    await unfoldAll(page);
    return pick(page, label, 2).locator('option').allTextContents();
  };
  expect(await offered('Influence')).toEqual(['Choose', 'High', 'Low']);
  expect(await offered('Interest')).toEqual(['Choose', 'High', 'Low']);
  expect(await offered('Result')).toEqual([
    'Not tested yet',
    'Held up',
    'Was wrong',
    "Can't tell yet",
  ]);
  await expect(
    page.getByText('Write a role, not a name, and nothing you would not say'),
  ).toBeVisible();
});

test('AC-6: rows copied from a spreadsheet keep everything', async ({
  page,
}) => {
  await paste(page, `${lines(LEAD, FINANCE)}\r\nPatients\r\n`);
  expect(await people(page)).toEqual([
    LEAD,
    FINANCE,
    ['Patients', 'Choose', 'Choose', '', '', 'Not tested yet', ''],
  ]);
  await expect(
    page.getByRole('button', { name: 'Add several at once' }),
  ).toBeFocused();
});

test('AC-7: one line that cannot be used adds nothing', async ({ page }) => {
  const text = `${lines(LEAD)}\nPatients\tMedium`;
  const box = await paste(page, text);
  await expect(alert(page)).toHaveText(
    'Line 2: "Medium" is not an influence. It can be High or Low. Nothing was added.',
  );
  await expect(box).toBeFocused();
  await expect(box).toHaveValue(text);
  await expect(table(page)).toHaveCount(0);
});

test('AC-8: a full map refuses a paste, and says why', async ({ page }) => {
  await paste(page, crowd(200));
  await expect(table(page).locator('[data-row]')).toHaveCount(200);
  const box = await paste(page, 'One more');
  await expect(alert(page)).toHaveText(
    'That would make 201 people. The limit is 200. Nothing was added.',
  );
  await expect(box).toHaveValue('One more');
  await expect(table(page).locator('[data-row]')).toHaveCount(200);
});

test('AC-9: a full map takes no new person, and says why', async ({ page }) => {
  await paste(page, crowd(200));
  await expect(addButton(page)).toBeDisabled();
  await expect(
    page.getByText('This map is full. The limit is 200 people.'),
  ).toBeVisible();
  await press(page, 'Delete person 200');
  await expect(undo(page)).toBeVisible();
  await addButton(page).click();
  // The deleted one has no place to come back to.
  await expect(undo(page)).toHaveCount(0);
  await expect(addButton(page)).toBeDisabled();
});

test('AC-10: Undo takes back everyone who was pasted', async ({ page }) => {
  await paste(page, lines(LEAD));
  const before = await people(page);
  await paste(page, 'One\nTwo\nThree');
  await expect(status(page)).toContainText('Added 3 people.');
  await undo(page).click();
  expect(await people(page)).toEqual(before);
});

test('AC-11: Undo of a paste ends when one of its people changes', async ({
  page,
}) => {
  await paste(page, 'Mine');
  await paste(page, 'One\nTwo\nThree');
  await cell(page, 'Person', 1).fill('Changed');
  await expect(undo(page)).toBeVisible();
  await pick(page, 'Influence', 3).selectOption('High');
  await expect(undo(page)).toHaveCount(0);
  expect(await names(page)).toEqual(['Changed', 'One', 'Two', 'Three']);
});

const callout = (page) => page.getByRole('region', { name: 'What is missing' });
const theMap = (page) =>
  page.getByRole('region', { name: 'The map', exact: true });
const group = (page, name) =>
  theMap(page).getByRole('region', { name, exact: true });
const reason = (page) => field(page, 'Why nobody to keep informed');
const counts = (page) =>
  page.getByRole('list', { name: 'Counts' }).getByRole('listitem');
const oldResult = (page, name) =>
  page.getByRole('group', { name: `The result for ${name}` });

const PATIENTS = ['Patients', 'Low', 'High', '', '', 'Not tested yet', ''];
const PRESS = ['Local press', 'Low', 'Low', '', '', 'Not tested yet', ''];

// The people in each group, as the text of each one.
const inGroups = async (page) => {
  const found = {};
  for (const name of [
    'Manage closely',
    'Keep satisfied',
    'Keep informed',
    'Monitor',
  ]) {
    found[name] = await group(page, name).getByRole('listitem').allInnerTexts();
  }
  return found;
};

async function start(page, ...rows) {
  await paste(page, lines(...rows));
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

test('AC-12, AC-16: everyone is in their group, and an empty one says "Nobody"', async ({
  page,
}) => {
  await start(page, PRESS, PATIENTS, FINANCE);
  await expect(group(page, 'Manage closely')).toContainText('Nobody');
  await expect(group(page, 'Manage closely')).toContainText(
    'Decide with them, and talk often.',
  );
  await paste(page, lines(LEAD));
  expect(await inGroups(page)).toEqual({
    'Manage closely': ['Head of reception\nHeld up'],
    'Keep satisfied': ['Head of finance\nNot tested yet'],
    'Keep informed': ['Patients'],
    Monitor: ['Local press'],
  });
  await expect(theMap(page)).not.toContainText('Nobody');
  // High influence is on top, and high interest is on the right.
  test.skip(isPhone(page), 'On a phone they are under each other');
  const place = async (name) => await group(page, name).boundingBox();
  const [closely, satisfied, informed, monitor] = await Promise.all(
    ['Manage closely', 'Keep satisfied', 'Keep informed', 'Monitor'].map(place),
  );
  expect(satisfied.y).toBe(closely.y);
  expect(monitor.y).toBe(informed.y);
  expect(informed.y).toBeGreaterThan(closely.y);
  expect(informed.x).toBe(closely.x);
  expect(monitor.x).toBe(satisfied.x);
  expect(closely.x).toBeGreaterThan(satisfied.x);
});

test('AC-13: changing the influence moves someone, and the list stays put', async ({
  page,
}) => {
  await start(page, PRESS, PATIENTS);
  await pick(page, 'Influence', 1).selectOption('High');
  await expect(group(page, 'Keep satisfied')).toContainText('Local press');
  await expect(group(page, 'Monitor')).toContainText('Nobody');
  expect(await names(page)).toEqual(['Local press', 'Patients']);
});

test('AC-14: someone without an interest is not placed yet', async ({
  page,
}) => {
  await start(page, PATIENTS, ['Night shift', 'High'], ['', 'Low']);
  await expect(
    theMap(page).getByText('Not placed yet: Night shift, Person 3'),
  ).toBeVisible();
  expect(Object.values(await inGroups(page)).flat()).toEqual(['Patients']);
});

test('AC-15: the grid shows how a belief turned out', async ({ page }) => {
  await start(page, FINANCE, PATIENTS);
  await pick(page, 'Result', 1).selectOption('Was wrong');
  await expect(group(page, 'Keep satisfied')).toContainText('Was wrong');
  await pick(page, 'Result', 1).selectOption("Can't tell yet");
  await expect(group(page, 'Keep satisfied')).toContainText("Can't tell yet");
});

test('AC-17: no people, and only one, are not ready', async ({ page }) => {
  await follow(
    page,
    'Who can stop this, and who has to live with it?',
    'Add a person',
  );
  await expect(cell(page, 'Person', 1)).toBeFocused();
  await expect(theMap(page)).toHaveCount(0);
  await cell(page, 'Person', 1).fill('Patients');
  await follow(
    page,
    'One person is not a map yet. Who else does this touch?',
    'Add a person',
  );
  await expect(cell(page, 'Person', 2)).toBeFocused();
  await press(page, 'Delete person 2');
  await expectStatus(page, 'Add another person');
  await items(page).click();
  await press(page, 'Delete person 1');
  await expectStatus(page, 'No people yet');
});

test('AC-18: a person without a name is pointed out', async ({ page }) => {
  await start(page, LEAD, PATIENTS, ['', 'Low', 'Low']);
  await expect(group(page, 'Monitor')).toContainText('Person 3');
  await follow(page, 'Person 3 has no name yet.', 'Go to person 3');
  await expect(cell(page, 'Person', 3)).toBeFocused();
  await expectStatus(page, 'Finish the people');
});

test('AC-19, AC-34: influence is asked about first, then interest', async ({
  page,
}) => {
  await start(page, LEAD, ['Patients']);
  await follow(
    page,
    'Can Patients stop this, or make it happen?',
    'Go to Patients',
  );
  await expect(pick(page, 'Influence', 2)).toBeFocused();
  await pick(page, 'Influence', 2).selectOption('Low');
  await follow(
    page,
    'How much does Patients care, or how much does it change for them?',
    'Go to Patients',
  );
  await expect(pick(page, 'Interest', 2)).toBeFocused();
  await expectStatus(page, 'Place every person');
});

test('AC-20: nobody to keep informed is a question', async ({ page }) => {
  await start(page, LEAD, PRESS);
  await expect(reason(page)).toBeVisible();
  await follow(
    page,
    "Who has to live with this, but can't stop it? Add them. If there is nobody, say why.",
    'Go to the reason',
  );
  await expect(reason(page)).toBeFocused();
  await expectStatus(page, 'Ask who has no say');
});

test('AC-21, AC-22: a reason answers it, and is kept while it is hidden', async ({
  page,
}) => {
  await start(page, LEAD, PRESS);
  await reason(page).fill('Only reception uses it');
  await expect(callout(page)).toHaveCount(0);
  await pick(page, 'Interest', 2).selectOption('High');
  await expect(group(page, 'Keep informed')).toContainText('Local press');
  await expect(reason(page)).toHaveCount(0);
  await pick(page, 'Interest', 2).selectOption('Low');
  await expect(reason(page)).toHaveValue('Only reception uses it');
  await expectStatus(page, 'Ready');
});

test('AC-23: high influence needs a belief, whatever the interest', async ({
  page,
}) => {
  await start(page, PATIENTS, ['Head of finance', 'High', 'High']);
  for (const interest of ['High', 'Low']) {
    await pick(page, 'Interest', 2).selectOption(interest);
    await follow(
      page,
      'What do you believe about Head of finance?',
      'Go to Head of finance',
    );
    await expect(cell(page, 'What you believe', 2)).toBeFocused();
  }
  await expectStatus(page, 'Say what you believe');
});

test('AC-24, AC-28: low influence needs no belief, and nothing has to be tested', async ({
  page,
}) => {
  await start(page, FINANCE, PATIENTS, PRESS);
  await expect(callout(page)).toHaveCount(0);
  await expect(counts(page)).toHaveText([
    '3 people',
    '1 belief',
    '0 tested',
    '0 gaps',
  ]);
  await expectStatus(page, 'Ready');
});

test('AC-25: a test needs a belief, also with low influence', async ({
  page,
}) => {
  await start(page, FINANCE, PATIENTS);
  await cell(page, 'How to test it', 2).fill('Ask ten of them');
  await follow(page, 'What do you believe about Patients?', 'Go to Patients');
  await expect(cell(page, 'What you believe', 2)).toBeFocused();
  await expectStatus(page, 'Say what you believe');
});

test('AC-26: a belief needs a test, also with low influence', async ({
  page,
}) => {
  await start(page, FINANCE, PATIENTS);
  await cell(page, 'What you believe', 2).fill('They will keep calling');
  await follow(
    page,
    'What would show that you are wrong about Patients?',
    'Go to Patients',
  );
  await expect(cell(page, 'How to test it', 2)).toBeFocused();
  await expectStatus(page, 'Say how to test it');
});

test('AC-27: a result and what was found go together', async ({ page }) => {
  await start(page, FINANCE, PATIENTS);
  for (const result of ['Held up', 'Was wrong', "Can't tell yet"]) {
    await pick(page, 'Result', 1).selectOption(result);
    await follow(
      page,
      'What showed you the result for Head of finance?',
      'Go to Head of finance',
    );
    await expect(cell(page, 'What you found', 1)).toBeFocused();
  }
  await cell(page, 'What you found', 1).fill('They asked about training');
  await expect(callout(page)).toHaveCount(0);
  await pick(page, 'Result', 1).selectOption('Not tested yet');
  await follow(
    page,
    'Did your belief about Head of finance hold up?',
    'Go to Head of finance',
  );
  await expect(pick(page, 'Result', 1)).toBeFocused();
  await expectStatus(page, 'Finish the results');
});

test('AC-29: a belief of only spaces is empty', async ({ page }) => {
  await start(page, FINANCE, PATIENTS);
  await cell(page, 'What you believe', 1).fill('   ');
  await expect(callout(page).getByRole('paragraph')).toHaveText(
    'What do you believe about Head of finance?',
  );
});

test("AC-30, AC-31: a result counts as tested, unless I can't tell yet", async ({
  page,
}) => {
  await start(page, LEAD, FINANCE, PATIENTS);
  const shown = (tested, gaps) => [
    '3 people',
    '2 beliefs',
    `${tested} tested`,
    gaps,
  ];
  await expect(counts(page)).toHaveText(shown(1, '0 gaps'));
  await cell(page, 'What you found', 2).fill('They asked about training');
  await pick(page, 'Result', 2).selectOption('Was wrong');
  await expect(counts(page)).toHaveText(shown(2, '0 gaps'));
  await pick(page, 'Result', 2).selectOption("Can't tell yet");
  await expect(counts(page)).toHaveText(shown(1, '0 gaps'));
  await expect(callout(page)).toHaveCount(0);
});

test('AC-32: completing a person takes one gap away', async ({ page }) => {
  await start(page, ['Sponsor', 'High', 'High'], ['', 'Low', 'High']);
  await expect(counts(page).last()).toHaveText('2 gaps');
  await cell(page, 'Person', 2).fill('Patients');
  await expect(counts(page).last()).toHaveText('1 gap');
});

test('AC-33: two people who are not placed are two gaps', async ({ page }) => {
  await start(page, ['Sponsor'], ['Patients']);
  await expect(counts(page).last()).toHaveText('2 gaps');
  await expect(reason(page)).toHaveCount(0);
});

test('AC-35: changing a tested belief keeps the result, and asks', async ({
  page,
}) => {
  await start(page, LEAD, PATIENTS);
  const belief = cell(page, 'What you believe', 1);
  const message = oldResult(page, 'Head of reception');
  await belief.fill('Check-in will be faster');
  await expect(belief).toBeFocused();
  await expect(message).toHaveCount(0);
  await cell(page, 'How to test it', 1).focus();
  await expect(message).toContainText(
    'The result for Head of reception is about what you believed before.',
  );
  await expect(pick(page, 'Result', 1)).toHaveValue('held');
  // The old belief makes the question go away, and so does another result.
  await belief.fill(LEAD[3]);
  await expect(message).toHaveCount(0);
  await belief.fill('Check-in will be faster');
  await expect(message).toHaveCount(0);
  await cell(page, 'How to test it', 1).focus();
  await expect(message).toBeVisible();
  await pick(page, 'Result', 1).selectOption('Was wrong');
  await expect(message).toHaveCount(0);
});

test('a first belief is not taken for a changed one', async ({ page }) => {
  await start(page, [...LEAD.slice(0, 3), '', ...LEAD.slice(4)], PATIENTS);
  await cell(page, 'What you believe', 1).fill('Check-in will be faster');
  await cell(page, 'How to test it', 1).focus();
  await expect(callout(page)).toHaveCount(0);
  await expect(oldResult(page, 'Head of reception')).toHaveCount(0);
});

for (const hasTouch of [false, true]) {
  test.describe(hasTouch ? 'by touch' : 'by mouse', () => {
    test.use({ hasTouch });

    test('a press that leaves a changed belief does not miss its button', async ({
      page,
    }) => {
      await start(page, LEAD, ['Patients', 'Low']);
      await cell(page, 'What you believe', 1).fill('Check-in will be faster');
      const button = callout(page).getByRole('button');
      await (hasTouch ? button.tap() : button.click());
      await expect(pick(page, 'Interest', 2)).toBeFocused();
      await expect(oldResult(page, 'Head of reception')).toBeVisible();
    });
  });
}

test('AC-36: a cleared result comes back with Undo', async ({ page }) => {
  await start(page, LEAD, PATIENTS);
  await cell(page, 'What you believe', 1).fill('Check-in will be faster');
  await cell(page, 'How to test it', 1).focus();
  await press(page, 'Clear the result');
  await expect(pick(page, 'Result', 1)).toBeFocused();
  const after = [...LEAD];
  after[3] = 'Check-in will be faster';
  expect((await people(page))[0]).toEqual([
    ...after.slice(0, 5),
    'Not tested yet',
    '',
  ]);
  await expect(status(page)).toContainText('Cleared.');
  await undo(page).click();
  expect((await people(page))[0]).toEqual(after);
});

test('Undo of a cleared result ends when there is a new one', async ({
  page,
}) => {
  await start(page, LEAD, PATIENTS);
  await cell(page, 'What you believe', 1).fill('Check-in will be faster');
  await cell(page, 'How to test it', 1).focus();
  await press(page, 'Clear the result');
  await cell(page, 'What you found', 1).fill('N');
  await expect(undo(page)).toHaveCount(0);
  await cell(page, 'What you found', 1).fill('');
  await expect(callout(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
});

test('AC-37: a result can be kept after a typing mistake', async ({ page }) => {
  await start(page, LEAD, PATIENTS);
  await cell(page, 'What you believe', 1).fill('Check-in will slow down a bit');
  await cell(page, 'How to test it', 1).focus();
  await press(page, 'Keep the result');
  await expect(oldResult(page, 'Head of reception')).toHaveCount(0);
  await expect(pick(page, 'Result', 1)).toBeFocused();
  expect((await people(page))[0].slice(5)).toEqual(LEAD.slice(5));
});

const SAVED = 'aw:stakeholder-map:v1';
const savedText = (page) =>
  page.evaluate((key) => localStorage.getItem(key), SAVED);
const expectSaved = (page, text) =>
  expect.poll(() => savedText(page)).toContain(text);
const titles = (page) =>
  items(page).locator('span:first-child').allTextContents();

async function openMap(page, title) {
  await showList(page);
  await items(page).filter({ hasText: title }).click();
  await expect(titleField(page)).toHaveValue(title);
}

test('AC-38: a refresh keeps the work and the open map', async ({ page }) => {
  await rename(page, 'Mine');
  await start(page, LEAD, PRESS);
  await reason(page).fill('Only reception uses it');
  const before = await people(page);
  await newMap(page);
  await rename(page, 'Second');
  await openMap(page, 'Mine');
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(titleField(page)).toHaveValue('Mine');
  await expect(reason(page)).toHaveValue('Only reception uses it');
  expect(await people(page)).toEqual(before);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Second', 'Mine']);
  await expect(alert(page)).toHaveCount(0);
});

test('leaving the page at once loses nothing', async ({ page }) => {
  await paste(page, 'Half typed');
  await cell(page, 'What you believe', 1).fill('They');
  await page.reload();
  await expect(cell(page, 'What you believe', 1)).toHaveValue('They');
});

test('AC-39: a failed save says so and keeps the work', async ({ page }) => {
  // Its own first save, or the message comes while a button is being pressed.
  await expectSaved(page, 'Untitled map');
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
  await expect(cell(page, 'Person', 1)).toHaveValue('Kept on screen');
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

test('AC-40: a deleted map comes back in its place', async ({ page }) => {
  await rename(page, 'Bottom');
  await newMap(page);
  await rename(page, 'Middle');
  await paste(page, lines(LEAD, FINANCE));
  const before = await people(page);
  await newMap(page);
  await rename(page, 'Top');
  await openMap(page, 'Middle');
  await press(page, 'Delete map');
  await expect(status(page)).toContainText('Deleted.');
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Bottom']);
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Middle');
  expect(await people(page)).toEqual(before);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Middle', 'Bottom']);
});

test('the only map is deleted and brought back by keyboard', async ({
  page,
}) => {
  await rename(page, 'Only one');
  await page.getByRole('button', { name: 'Delete map' }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Start your first map' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.keyboard.press('Tab');
  await expect(undo(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Only one');
});

test('AC-41: a deleted person comes back in their place', async ({ page }) => {
  await paste(page, `First\n${lines(LEAD)}\nLast`);
  const before = await people(page);
  await press(page, 'Delete person 2');
  expect(await names(page)).toEqual(['First', 'Last']);
  await undo(page).click();
  await expect(cell(page, 'Person', 2)).toBeFocused();
  expect(await people(page)).toEqual(before);
});

test('AC-42: a copy is on top, and changes on its own', async ({ page }) => {
  await rename(page, 'New rota');
  await start(page, LEAD);
  const before = await people(page);
  await press(page, 'Duplicate map');
  await expect(titleField(page)).toHaveValue('Copy of New rota');
  expect(await people(page)).toEqual(before);
  await cell(page, 'Person', 1).fill('Changed');
  await pick(page, 'Influence', 1).selectOption('Low');
  await showList(page);
  await expect
    .poll(() => titles(page))
    .toEqual(['Copy of New rota', 'New rota']);
  await items(page).last().click();
  await expect(titleField(page)).toHaveValue('New rota');
  expect(await people(page)).toEqual(before);
});

test('AC-43: in two tabs, either version can be kept', async ({ page }) => {
  await rename(page, 'First tab');
  await expectSaved(page, 'First tab');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).click();
  await rename(other, 'Second tab');
  await expectSaved(other, 'Second tab');
  await expect(alert(page)).toHaveText(
    'Your maps were changed in another tab.',
  );
  await paste(page, 'Not saved');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(600);
  expect(await savedText(page)).toContain('Second tab');
  await press(page, 'Load the newer maps');
  await expect(titleField(page)).toHaveValue('Second tab');
  await expect(undo(page)).toHaveCount(0);
  await rename(page, 'Third');
  await expectSaved(page, 'Third');
  await press(other, 'Keep what is here');
  await expectSaved(other, 'Second tab');
});

test('newer work from another tab ends the question about an old belief', async ({
  page,
}) => {
  await start(page, LEAD, PATIENTS);
  await cell(page, 'What you believe', 1).fill('Check-in will be faster');
  await cell(page, 'How to test it', 1).focus();
  await expect(oldResult(page, 'Head of reception')).toBeVisible();
  await expectSaved(page, 'Check-in will be faster');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).click();
  await cell(other, 'What you found', 1).fill('It took one minute less');
  await expectSaved(other, 'It took one minute less');
  await press(page, 'Load the newer maps');
  await expect(cell(page, 'What you found', 1)).toHaveValue(
    'It took one minute less',
  );
  await expect(oldResult(page, 'Head of reception')).toHaveCount(0);
});

test('AC-44: work that cannot be read is kept until "Start again"', async ({
  page,
}) => {
  await expectSaved(page, 'Untitled map');
  const bad = '{"maps":[{"id":"a"}],"selectedId":null}';
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAVED, bad],
  );
  await page.reload();
  await expect(alert(page)).toHaveText(
    'Your saved maps could not be read. They have not been changed.',
  );
  await press(page, 'Start your first map');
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

test('AC-45: a map is copied as Markdown', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await rename(page, 'New rota');
  await start(page, PATIENTS, FINANCE, LEAD);
  expect(await copied(page, 'Copy as Markdown')).toBe(`## New rota

- **Patients.** Influence: Low. Interest: High.
- **Head of finance.** Influence: High. Interest: Low. Belief: They only care about the cost. Test: Ask what would make them say no.
- **Head of reception.** Influence: High. Interest: High. Belief: Check-in will slow down. Test: Watch two morning shifts. Result: Held up. Found: It took four minutes longer.

| Group | Person |
|---|---|
| Manage closely | Head of reception |
| Keep satisfied | Head of finance |
| Keep informed | Patients |
`);
});

test('AC-46: the map to share has nothing that I believe', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, FINANCE, LEAD);
  await expect(
    page.getByText('Leaves out what you believe about people.'),
  ).toBeVisible();
  const text = await copied(page, 'Copy the map');
  for (const typed of [...LEAD.slice(3), ...FINANCE.slice(3)].filter(Boolean)) {
    expect(text).not.toContain(typed);
  }
  expect(text).toContain('Head of finance');
});

test('AC-47, AC-48: the map to share is cells, with everyone in it', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, ['=1+1', 'High'], ['', 'Low', 'Low'], LEAD);
  expect(await copied(page, 'Copy the map')).toBe(
    [
      'Group\tPerson\tWhat to do',
      'Manage closely\tHead of reception\tDecide with them, and talk often.',
      'Monitor\tPerson 2\tCheck now and then if anything has changed.',
      "Not placed yet\t'=1+1\t",
    ].join('\n'),
  );
});

test('AC-49: the CSV has a row for each person of every map', async ({
  page,
}) => {
  await start(page, LEAD);
  await newMap(page);
  await rename(page, 'Second');
  await start(page, FINANCE, PRESS);
  await reason(page).fill('Only two teams');
  await newMap(page);
  const { name, text } = await download(page, 'Download CSV');
  expect(name).toBe('stakeholder-map.csv');
  expect(text).toBe(
    [
      '\uFEFFmap,person,influence,interest,belief,test,result,found,why nobody to keep informed,group,missing,map number',
      'Untitled map,,,,,,,,,,No people yet.,1',
      'Second,Head of finance,High,Low,They only care about the cost,Ask what would make them say no,Not tested yet,,Only two teams,Keep satisfied,None,2',
      'Second,Local press,Low,Low,,,Not tested yet,,Only two teams,Monitor,None,2',
      'Untitled map,Head of reception,High,High,Check-in will slow down,Watch two morning shifts,Held up,It took four minutes longer,,Manage closely,Add another person.,3',
      '',
    ].join('\r\n'),
  );
});

test('AC-50: awkward text stays in its own cell of the CSV', async ({
  page,
}) => {
  await start(page, ['a, "b"', 'High', 'Low', 'LINES']);
  await showList(page);
  // Fields hold one line, so a line break comes in with a backup.
  const backup = await download(page, 'Download backup');
  await restoreFile(page, backup.text.replace('LINES', 'one\\ntwo'));
  await press(page, 'Replace my maps');
  await items(page).click();
  const { text } = await download(page, 'Download CSV');
  expect(text).toContain(',"a, ""b""",High,Low,"one\ntwo",');
});

test('AC-51: a restore asks first, and cancelling changes nothing', async ({
  page,
}) => {
  await rename(page, 'In the backup');
  await paste(page, lines(LEAD));
  const before = await people(page);
  await showList(page);
  const backup = await download(page, 'Download backup');
  expect(backup.name).toMatch(/^maps-backup-\d{4}-\d\d-\d\d\.json$/);
  await items(page).click();
  await rename(page, 'Changed');
  await newMap(page);
  await rename(page, 'Newer');
  await showList(page);
  await restoreFile(page, backup.text);
  await expect(alert(page)).toHaveText(
    'Replace your 2 maps with the one in this backup?',
  );
  await press(page, 'Cancel');
  await expect(alert(page)).toHaveCount(0);
  await expect.poll(() => titles(page)).toEqual(['Newer', 'Changed']);

  await restoreFile(page, backup.text);
  await press(page, 'Replace my maps');
  await expect(status(page)).toContainText('Backup restored.');
  await expect.poll(() => titles(page)).toEqual(['In the backup']);
  await expectSaved(page, 'In the backup');
  await page.reload();
  if (isPhone(page)) await items(page).click();
  await expect(cell(page, 'Person', 1)).toBeVisible();
  expect(await people(page)).toEqual(before);
});

test('a backup is restored at once from the first screen', async ({ page }) => {
  await rename(page, 'Moved');
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await items(page).click();
  await press(page, 'Delete map');
  await restoreFile(page, text);
  await expect(items(page)).toContainText('Moved');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(alert(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
});

test('AC-52: a file that is not a backup changes nothing', async ({ page }) => {
  await rename(page, 'Mine');
  await showList(page);
  const other = await readFile(
    'src/tools/traceability-matrix/sample.json',
    'utf8',
  );
  for (const text of ['not a backup', '{"maps":[{"id":1}]}', other]) {
    await restoreFile(page, text);
    await expect(alert(page)).toHaveText(
      'That file could not be read as a backup. Nothing has changed.',
    );
    await expect.poll(() => titles(page)).toEqual(['Mine']);
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
  }
});

const importPanel = (page) => page.getByRole('region', { name: 'Import maps' });
const canAdd = (page) => page.getByRole('list', { name: 'Can be added' });
const cannotAdd = (page) => page.getByRole('list', { name: 'Cannot be added' });

async function openImport(page) {
  if (isPhone(page) && (await titleField(page).isVisible())) {
    await showList(page);
  }
  await press(page, 'Import maps');
  await expect(importPanel(page)).toBeFocused();
}

async function chooseCsv(page, content) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Choose a CSV file'),
  ]);
  await chooser.setFiles({
    name: 'maps.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(content),
  });
}

async function pasteText(page, text) {
  await field(page, 'Or paste text').fill(text);
  await press(page, 'Preview the text');
}

const THREE = 'map,person\nOne,a\nTwo,b\nThree,c\n';

// The saved work, without what an import makes new.
const savedMaps = async (page) =>
  JSON.parse(await savedText(page)).maps.map((one) => ({
    ...one,
    id: 0,
    updatedAt: 0,
    people: one.people.map((person) => ({ ...person, id: 0 })),
  }));

// Replaces everything with a backup of nothing.
async function empty(page) {
  await showList(page);
  await restoreFile(page, '{"maps":[],"selectedId":null}');
  await press(page, 'Replace my maps');
  await expect(items(page)).toHaveCount(0);
}

test('AC-53: an exported CSV comes back with nothing lost', async ({
  page,
}) => {
  await rename(page, 'Twin');
  await start(page, ['=1+1, "quoted"', ...LEAD.slice(1, 6), 'LINES'], PRESS);
  await reason(page).fill("It's only them, really.");
  await press(page, 'Duplicate map');
  await rename(page, 'Twin');
  await showList(page);
  const backup = await download(page, 'Download backup');
  // Fields hold one line, so a line break comes in with a backup.
  await restoreFile(page, backup.text.replaceAll('LINES', 'one\\ntwo'));
  await press(page, 'Replace my maps');
  await expectSaved(page, 'one\\ntwo');
  const before = await savedMaps(page);
  expect(before).toHaveLength(2);
  await items(page).first().click();
  const { text } = await download(page, 'Download CSV');
  await empty(page);
  await openImport(page);
  await chooseCsv(page, text);
  await press(page, 'Add 2 maps');
  await expect(titleField(page)).toHaveValue('Twin');
  await expect.poll(() => savedMaps(page)).toEqual(before);
});

test('AC-54: what Excel would change comes back as typed', async ({ page }) => {
  await rename(page, 'Dates');
  await start(page, ['mar2', 'High', 'High', '1/2', '+3', 'Held up', 'DEC-1']);
  const before = await people(page);
  const { text } = await download(page, 'Download CSV');
  for (const typed of [",'mar2,", ",'1/2,", ",'+3,", ",'DEC-1,"]) {
    expect(text).toContain(typed);
  }
  await press(page, 'Delete map');
  await openImport(page);
  await chooseCsv(page, text);
  await press(page, 'Add 1 map');
  await expect(titleField(page)).toHaveValue('Dates');
  expect(await people(page)).toEqual(before);
});

test('AC-55: an empty person and an empty map both come back', async ({
  page,
}) => {
  await rename(page, 'Gap');
  await start(page, LEAD);
  await addButton(page).click();
  await addButton(page).click();
  await cell(page, 'Person', 3).fill('Last');
  await newMap(page);
  await rename(page, 'Nobody yet');
  await expectSaved(page, 'Nobody yet');
  const before = await savedMaps(page);
  const { text } = await download(page, 'Download CSV');
  await empty(page);
  await openImport(page);
  await chooseCsv(page, text);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Nobody yet0 people. No people yet',
    'Gap3 people. Finish the people',
  ]);
  await press(page, 'Add 2 maps');
  await expect.poll(() => savedMaps(page)).toEqual(before);
});

test('AC-56, AC-57: copied Markdown brings back everything', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await rename(page, 'New rota');
  await start(
    page,
    [...LEAD.slice(0, 3), 'They said: Test: it. Then go.', ...LEAD.slice(4)],
    FINANCE,
  );
  await reason(page).fill('Found: nobody else.');
  // Someone who is not placed yet hides the reason.
  await addButton(page).click();
  await expect(reason(page)).toHaveCount(0);
  const before = [await people(page), await inGroups(page)];
  await expectSaved(page, 'nobody else');
  // The person added last is saved a moment later than the reason.
  await expect
    .poll(async () => (await savedMaps(page))[0].people.length)
    .toBe(3);
  const [saved] = await savedMaps(page);
  const copy = await copied(page, 'Copy as Markdown');
  // So that it can't be taken for the one that comes in.
  await rename(page, 'The first one');
  await openImport(page);
  await pasteText(page, copy);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'New rota3 people. Finish the people',
  ]);
  await press(page, 'Add 1 map');
  await expect(status(page)).toContainText('Added 1 map.');
  await expect(titleField(page)).toHaveValue('New rota');
  expect([await people(page), await inGroups(page)]).toEqual(before);
  await expect.poll(async () => (await savedMaps(page))[1]).toEqual(saved);
});

test('AC-58, AC-68: an import adds to the end, and Undo takes it all back', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await paste(page, lines(LEAD));
  await newMap(page);
  await rename(page, 'Mine too');
  await expectSaved(page, 'Mine too');
  const before = await savedMaps(page);
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 maps');
  await expect(status(page)).toContainText('Added 3 maps.');
  await expect(titleField(page)).toHaveValue('One');
  await showList(page);
  await expect
    .poll(() => titles(page))
    .toEqual(['Mine too', 'Mine', 'One', 'Two', 'Three']);
  await expectSaved(page, 'Three');
  expect((await savedMaps(page)).slice(0, 2)).toEqual(before);
  await undo(page).click();
  await expect.poll(() => titles(page)).toEqual(['Mine too', 'Mine']);
  await expect.poll(() => savedMaps(page)).toEqual(before);
});

test('AC-59: cancelling adds nothing', async ({ page }) => {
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

test('AC-60: a file that cannot be used says why and adds nothing', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await openImport(page);
  await chooseCsv(page, 'map,influence\nOne,High\n');
  await expect(alert(page)).toHaveText(
    'The file has no "person" column. Nothing was added.',
  );
  await chooseCsv(page, 'x'.repeat(1024 * 1024 + 1));
  await expect(alert(page)).toContainText('over the limit of 1 MB');
  await pasteText(page, 'just some words');
  await expect(alert(page)).toContainText('No maps were found.');
  await press(page, 'Cancel');
  await expect.poll(() => titles(page)).toEqual(['Mine']);
});

test('AC-61, AC-62, AC-63, AC-64: one with a problem is named, and the good one is offered', async ({
  page,
}) => {
  await openImport(page);
  const long = 'x'.repeat(81);
  await chooseCsv(
    page,
    [
      'map,person,interest,why nobody to keep informed,map number,owner',
      'Title,a,,,1',
      'Other,b,,,1',
      'Reason,a,,one,2',
      'Reason,b,,two,2',
      `${long},a,,,3`,
      'Words,a,Medium,,4',
      'Comma,a,Low,,5,me,more',
      'Good,a,Low,,6',
      ...Array(201).fill('Crowd,a,,,7'),
    ].join('\n'),
  );
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'TitleRows 2 and 3 have the same map number, but "map" is different.',
    'ReasonRows 4 and 5 have the same map number, but "why nobody to keep informed" is different.',
    `${long}The title is 81 characters. The limit is 80.`,
    'WordsRow 7: "Medium" is not an interest. It can be High or Low.',
    'CommaRow 8 has text after its last column. Put quotes around a text with a comma in it.',
    'CrowdIt has 201 people. The limit is 200.',
  ]);
  await expect(importPanel(page)).toContainText(
    'This column was not used: owner.',
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await press(page, 'Add 1 map');
  await expect(titleField(page)).toHaveValue('Good');
});

test('AC-65: a file saved by Excel, in another order, is read correctly', async ({
  page,
}) => {
  await openImport(page);
  const text =
    "Result;Interest;PERSON;belief;map;influence;found\r\ncan't tell yet;low;Jos\u00e9;x, y;Caf\u00e9;HIGH;z\r\n;;B;;Caf\u00e9;;\r\n";
  await chooseCsv(page, Buffer.from(text, 'latin1'));
  await press(page, 'Add 1 map');
  await expect(titleField(page)).toHaveValue('Caf\u00e9');
  expect(await people(page)).toEqual([
    ['Jos\u00e9', 'High', 'Low', 'x, y', '', "Can't tell yet", 'z'],
    ['B', 'Choose', 'Choose', '', '', 'Not tested yet', ''],
  ]);
});

test('AC-66: text under a column with no heading is not lost silently', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(page, 'map,,person\nOne,lost,a\n');
  await expect(importPanel(page)).toContainText(
    'There is text under a column with no heading. It will not be imported.',
  );
});

test('AC-67: a note after the people is named, and in no field', async ({
  page,
}) => {
  await openImport(page);
  await pasteText(
    page,
    '## One\n- **A.** Influence: Low.\n\nThese are guesses.\n\n## Two\n- **B.** Influence: Low.',
  );
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'OneThis is not part of a map: "These are guesses."',
  ]);
  await press(page, 'Add 1 map');
  await expect(titleField(page)).toHaveValue('Two');
  await expectSaved(page, 'Two');
  expect(await savedText(page)).not.toContain('guesses');
});

test('AC-69: Undo of an import goes away once an imported map is changed', async ({
  page,
}) => {
  await rename(page, 'Mine');
  const importThree = async () => {
    await openImport(page);
    await chooseCsv(page, THREE);
    await press(page, 'Add 3 maps');
    await expect(undo(page)).toBeVisible();
  };
  for (const change of [
    () => titleField(page).fill('typed'),
    () => cell(page, 'What you believe', 1).fill('typed'),
    () => pick(page, 'Interest', 1).selectOption('High'),
    async () => {
      await press(page, 'Add several at once');
      await field(page, 'Paste people, one per line').fill('typed');
    },
  ]) {
    await importThree();
    await change();
    await expect(undo(page)).toHaveCount(0);
  }
  // Changing a map that was there before leaves it.
  await importThree();
  await openMap(page, 'Mine');
  await titleField(page).fill('still here');
  await undo(page).click();
  await expect(items(page)).toHaveCount(13);
  await expectSaved(page, 'still here');
});

test('maps can be imported on the first screen, by keyboard alone', async ({
  page,
}) => {
  await press(page, 'Delete map');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('button', { name: 'Import maps' }).focus();
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('## Typed\n- **A.** Influence: Low.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Add 1 map' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Typed');
  await undo(page).click();
  await expect(
    page.getByRole('button', { name: 'Start your first map' }),
  ).toBeVisible();
});

test('loading the newer work ends the Undo of an import', async ({ page }) => {
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 maps');
  await expectSaved(page, 'Three');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).first().click();
  await titleField(other).fill('Newer');
  await expectSaved(other, 'Newer');
  await expect(undo(page)).toBeVisible();
  await press(page, 'Load the newer maps');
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

test('AC-70, AC-71, AC-77: the copy and the skill hold the same text, and none of mine', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await rename(page, 'My secret title');
  await paste(page, 'secret group');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  const { name, text } = await download(page, 'Download skill');
  expect(name).toBe('map-stakeholders.zip');
  const file = (
    await readFile('src/tools/stakeholder-map/SKILL.md', 'utf8')
  ).replaceAll('\r\n', '\n');
  expect(text).toContain(file);
  const [, settings, rest] = file.match(/^(---\n.*?\n---\n\n)(.*)$/s);
  expect(settings).toContain('name: map-stakeholders');
  expect(words).toBe(rest);
  await expect(agentText(page)).toHaveValue(rest);
  expect(words + text).not.toContain('secret');
});

test('AC-72, AC-73: the instructions pasted into Import give one map, and hold its rules', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await press(page, 'Delete map');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  for (const rule of [
    'Never invent a person, a belief or a result.',
    'Use roles instead of names',
    'nothing about their character, health or private life',
    'Ask me to take out names and private details first',
  ]) {
    expect(words).toContain(rule);
  }
  await press(page, 'Import maps');
  await pasteText(page, words);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Self-service desks at the library4 people. Ready',
  ]);
  await expect(cannotAdd(page)).toHaveCount(0);
  await press(page, 'Add 1 map');
  const rows = words
    .split('```')[1]
    .match(/^\| .* \|$/gm)
    .slice(1)
    .map((row) => row.slice(2, -2).split(' | '));
  expect(rows).toHaveLength(4);
  for (const [name, person] of rows) {
    await expect(group(page, name)).toContainText(person);
  }
});

test('AC-74: a blocked copy says so and selects the text', async ({ page }) => {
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

test('AC-75, AC-76: the zip holds one folder with a skill agents accept', async ({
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
  expect(bytes.toString('utf8', entry + 46, end)).toBe(
    'map-stakeholders/SKILL.md',
  );
  expect(bytes.toString('utf8')).toMatch(
    /\nname: [a-z0-9-]{1,64}\r?\ndescription: .{1,200}\r?\n---/,
  );
});

const extraWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('AC-78: Tab reaches everything in the editor, in order, with a full ring', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await start(page, LEAD, PRESS);
  // This also brings up the question about the old belief.
  await cell(page, 'What you believe', 1).fill('Check-in will be faster');
  await press(page, 'Add several at once');
  await expect(oldResult(page, 'Head of reception')).toBeVisible();
  const next = 'Go to the reason';
  const stops = await unfoldRows(page, [
    'Why nobody to keep informed',
    ...[1, 2].flatMap((row) => [
      ...[
        'Person',
        'Influence',
        'Interest',
        'What you believe',
        'How to test it',
        'Result',
        'What you found',
      ].map((part) => `${part}, person ${row}`),
      `Delete person ${row}`,
    ]),
    'Add a person',
    'Add several at once',
    'Paste people, one per line',
    'Add these people',
    'Cancel',
    'Clear the result',
    'Keep the result',
    'The map',
    'Copy the map',
  ]);
  await goToTop(page);
  await expectTabOrder(page, [
    ...itemStops(page, 'map', 'maps', ['MineAsk who has no say']),
    'Map title',
    'Export',
    'More for this map',
    ...stops,
    AGENT_ROW,
    next,
    'Read the guide',
  ]);
  await expectPageEnd(page);
  await expectMenu(page, 'Export', ['Copy as Markdown', 'Download CSV']);
  await expectMenu(page, 'More for this map', ['Duplicate map', 'Delete map']);
  await showList(page);
  await expectMenu(page, 'More for your maps', [
    'Import maps',
    'Download backup',
    'Restore backup',
  ]);
});

test('AC-78: a ready map is made, copied and deleted by keyboard alone', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const { keyboard } = page;
  const go = async (name) => {
    await page.getByRole('button', { name, exact: true }).last().focus();
    await keyboard.press('Enter');
  };
  await go('Add several at once');
  await keyboard.type('Patients\tLow\tHigh\nHead of reception');
  await keyboard.press('Tab');
  await keyboard.press('Enter');
  // Unfolded, the row also asks what was found.
  await page.getByRole('button', { name: 'Person 2', exact: true }).focus();
  await keyboard.press('Enter');
  await keyboard.press('Tab');
  await expect(cell(page, 'Person', 2)).toBeFocused();
  for (const text of [
    'H',
    'H',
    'Check-in will slow down',
    'Watch two morning shifts',
    'Was',
    'It got faster',
  ]) {
    await keyboard.press('Tab');
    await keyboard.type(text);
  }
  await expect(group(page, 'Manage closely')).toContainText(
    'Head of receptionWas wrong',
  );
  await expect(group(page, 'Keep informed')).toContainText('Patients');
  await expect(callout(page)).toHaveCount(0);
  await go('Copy the map');
  await expect(status(page)).toContainText('Copied.');
  await go('Delete map');
  await expect(
    page.getByRole('button', { name: 'Start your first map' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await keyboard.press('Control+z');
  await expect(cell(page, 'Person', 2)).toHaveValue('Head of reception');
});

test('the first screen says what the tool does, and Tab reaches all of it', async ({
  page,
}) => {
  await press(page, 'Delete map');
  await expectSaved(page, '"maps":[]');
  await page.evaluate((key) => localStorage.setItem(key, '{'), SAVED);
  await page.reload();
  await expect(alert(page)).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Find out what people really think',
    }),
  ).toBeVisible();
  await expect(
    page.getByText(/^Stakeholders are the people your work touches/),
  ).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await expect(list(page)).toHaveCount(0);
  await goToTop(page);
  await expectTabOrder(page, [
    ...headerStops(page),
    'Download the saved file',
    'Start again',
    'Start your first map',
    'See it with sample maps',
    'Import maps',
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

test('AC-79: the page and the people do not scroll sideways', async ({
  page,
}) => {
  const word = 'x'.repeat(120);
  await rename(page, 'x'.repeat(80));
  await paste(
    page,
    lines(
      [word, 'High', 'High', word + word, word + word, 'Held up', word + word],
      [`y${word.slice(1)}`, 'Low', 'Low'],
    ),
  );
  await reason(page).fill(word + word);
  await cell(page, 'What you believe', 1).fill('Changed');
  await reason(page).focus();
  await expect(oldResult(page, word)).toBeVisible();
  await openAgent(page);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  const sizes = await table(page)
    .locator('..')
    .evaluate((element) => {
      element.scrollLeft = 1000;
      return {
        hides: element.scrollWidth > element.clientWidth,
        scrolled: element.scrollLeft > 0,
        inside: element.getBoundingClientRect().right <= window.innerWidth,
      };
    });
  // What has no room in a row waits until it is unfolded.
  expect(sizes).toEqual({ hides: false, scrolled: false, inside: true });
  const names = [
    'Manage closely',
    'Keep satisfied',
    'Keep informed',
    'Monitor',
  ];
  const boxes = [];
  for (const name of names) boxes.push(await group(page, name).boundingBox());
  for (const { x, width } of boxes) {
    expect(x + width).toBeLessThanOrEqual(page.viewportSize().width);
  }
  if (!isPhone(page)) return;
  for (const [i, box] of boxes.slice(1).entries()) {
    expect(box.x).toBe(boxes[i].x);
    expect(box.y).toBeGreaterThanOrEqual(boxes[i].y + boxes[i].height);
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

test('a refresh keeps the map open, and a new visit starts at the list', async ({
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
  const title = heading(page, 'What you think about people is a guess');
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  const back = page.getByRole('link', {
    name: 'Back to the stakeholder map',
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
  expect(file.suggestedFilename()).toBe('map-template.xlsx');
  expect(await readFile(await file.path())).toEqual(
    await readFile('src/tools/stakeholder-map/template.xlsx'),
  );
});

const NOTE = 'These are sample maps. Change anything you like.';
const SAMPLE_KEY = 'aw:stakeholder-map-sample:v1';
const savedSamples = (page) =>
  page.evaluate((key) => localStorage.getItem(key), SAMPLE_KEY);

test('AC-80: the first screen opens the tool with 12 sample maps', async ({
  page,
}) => {
  await press(page, 'Delete map');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('link', { name: 'See it with sample maps' }).focus();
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

test('AC-81, AC-82: samples leave my own maps alone, and I can go back to them', async ({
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
  await press(page, 'Delete map');
  await expect(items(page)).toHaveCount(11);
  expect(await savedText(page)).toBe(mine);

  await page.getByRole('link', { name: 'Go to your own maps' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(TOOL);
  await expect(page.getByText(NOTE)).toHaveCount(0);
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['My own']);
  await items(page).click();
  await expect(cell(page, 'Person', 1)).toHaveValue('mine');
  expect(await savedText(page)).toBe(mine);
});

test('the samples can all be brought back', async ({ page }) => {
  const sample = JSON.parse(
    await readFile('src/tools/stakeholder-map/sample.json', 'utf8'),
  );
  const one = { maps: sample.maps.slice(0, 1), selectedId: null };
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAMPLE_KEY, JSON.stringify(one)],
  );
  await page.goto(`${TOOL}/sample`);
  await items(page).click();
  await press(page, 'Delete map');
  await press(page, 'Bring back the sample maps');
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
  await copied(page, 'Copy the map');
  const csv = await download(page, 'Download CSV');
  await openImport(page);
  await chooseCsv(page, csv.text);
  await press(page, 'Add 12 maps');
  await expect(titleField(page)).toBeVisible();
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await restoreFile(page, text);
  await press(page, 'Replace my maps');
  await expect(status(page)).toContainText('Backup restored.');
  await page.waitForLoadState('networkidle');
  expect([...hosts]).toEqual([new URL(baseURL).host]);
});

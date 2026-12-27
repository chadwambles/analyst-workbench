import { readFile } from 'node:fs/promises';
import { GROUPS, NAMES, SOON } from './names.js';
import { chooseGroup, expectItems, showItems, toolOnHome } from './frame.js';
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
import { readFields } from './reveal.js';

// Every criterion in specs/readout-builder.md has a test here.

const TOOL = '/tools/readout-builder';
const isPhone = (page) => page.viewportSize().width < 700;
// Without room beside the page the list is out of sight. What is in it counts too.
const list = (page) =>
  page.getByRole('list', { name: 'Your readouts', includeHidden: true });
const items = (page) => list(page).getByRole('button', { includeHidden: true });
const field = (page, name) => page.getByRole('textbox', { name, exact: true });
const titleField = (page) => field(page, 'Readout title');
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) await press(page, 'Back to your readouts');
  else await showItems(page);
  await expect(list(page)).toBeVisible();
}

async function newReadout(page) {
  await showList(page);
  await press(page, 'New readout');
  await expect(titleField(page)).toHaveValue('Untitled readout');
}

async function rename(page, title) {
  await titleField(page).fill(title);
  await titleField(page).press('Enter');
}

test.beforeEach(async ({ page }) => {
  await page.goto(TOOL);
  await press(page, 'Start your first readout');
  await expect(titleField(page)).toBeVisible();
});

test('AC-1: the first readout is created, selected and open', async ({
  page,
}) => {
  await expect(titleField(page)).toHaveValue('Untitled readout');
  // On a phone focus lands on the editor, so its keyboard does not pop up.
  await expect(
    isPhone(page)
      ? page.getByRole('region', { name: 'Editor' })
      : titleField(page),
  ).toBeFocused();
  await showList(page);
  await expect(items(page)).toHaveText(['Untitled readoutName the readout']);
  await expect(items(page)).toHaveAttribute('aria-current', 'true');
});

test('AC-2: renaming changes only that readout', async ({ page }) => {
  await newReadout(page);
  await rename(page, 'April status');
  await expect(titleField(page)).toHaveValue('April status');
  await showList(page);
  await expect(items(page)).toHaveText([
    'April statusNo facts yet',
    'Untitled readoutName the readout',
  ]);
});

test('AC-3: a title stops at 80 characters', async ({ page }) => {
  await titleField(page).fill('x'.repeat(80));
  await titleField(page).press('End');
  await titleField(page).pressSequentially('y');
  await expect(titleField(page)).toHaveValue('x'.repeat(80));
});

test('AC-4: clearing the title brings the first one back', async ({ page }) => {
  await rename(page, 'April');
  await expect(titleField(page)).toHaveValue('April');
  await rename(page, '');
  await expect(titleField(page)).toHaveValue('Untitled readout');
});

const table = (page) => page.getByRole('table', { name: 'The facts' });
const rows = (page) => table(page).locator('[data-row]');
const cell = (page, label, row) => field(page, `${label}, fact ${row}`);
const pick = (page, label, row) =>
  page.getByRole('combobox', { name: `${label}, fact ${row}`, exact: true });
const undo = (page) => page.getByRole('button', { name: 'Undo', exact: true });
const status = (page) => page.getByRole('status');
const alert = (page) => page.getByRole('alert');
const FACT = 'Fact';
const KIND = 'Kind';
const WHO = 'Who gets it';
const SPONSOR = 'What it means for the sponsor';
const TEAM = 'What it means for the team';

// Every fact, as the text of its fields without the place.
const facts = (page) =>
  readFields(table(page), [FACT, KIND, WHO, SPONSOR, TEAM]);
const texts = async (page) => (await facts(page)).map(([text]) => text);

const addButton = (page) =>
  page
    .getByRole('region', { name: 'The facts' })
    .getByRole('button', { name: 'Add a fact', exact: true });

async function paste(page, text) {
  await press(page, 'Add several at once');
  const box = field(page, 'Paste facts, one per line');
  await expect(box).toBeFocused();
  await box.fill(text);
  await press(page, 'Add these facts');
  return box;
}

const lines = (...all) => all.map((cells) => cells.join('\t')).join('\n');

async function start(page, ...all) {
  await paste(page, lines(...all));
  await expect(rows(page)).toHaveCount(all.length);
}

const crowd = (count) =>
  Array.from({ length: count }, (_, i) => `Fact ${i}`).join('\n');

const PROBLEM = [
  'Labels fail',
  'Problem',
  'Both',
  'Refunds are late',
  'Test the update',
];
const GOOD = [
  'Refunds are fast',
  'Going well',
  'Both',
  'Fewer calls',
  'Keep the steps',
];

test('AC-5: a new fact is at the end, ready to type in, and goes to both', async ({
  page,
}) => {
  await paste(page, 'First');
  await addButton(page).click();
  await expect(cell(page, FACT, 2)).toBeFocused();
  expect(await facts(page)).toEqual([
    ['First', 'Choose', 'Both', '', ''],
    ['', 'Choose', 'Both', '', ''],
  ]);
  await expect(
    page.getByText(
      'Write what you can show, with a number if you have one. Put the most important fact first.',
    ),
  ).toBeVisible();
  await expect(
    page.getByText('Write a role, not a name. People forward readouts.'),
  ).toBeVisible();
  // A kind can be changed, and not emptied. "Choose" stays, out of sight.
  await pick(page, KIND, 2).selectOption('Problem');
  await expect(pick(page, KIND, 2).locator('option:enabled')).toHaveText([
    'Problem',
    'Going well',
    'Worth knowing',
  ]);
});

test('AC-6: a fact moves to its new place, and keeps the focus', async ({
  page,
}) => {
  await paste(page, 'A\nB\nC');
  await pick(page, 'Place', 3).focus();
  await pick(page, 'Place', 3).selectOption('1');
  await expect(pick(page, 'Place', 1)).toBeFocused();
  expect(await texts(page)).toEqual(['C', 'A', 'B']);
  await expect(pick(page, 'Place', 1)).toHaveValue('1');
});

test('AC-7, AC-8: who gets a fact changes what is asked, and nothing typed is lost', async ({
  page,
}) => {
  await start(page, PROBLEM, ['B']);
  await pick(page, WHO, 1).selectOption('Team only');
  await expect(cell(page, SPONSOR, 1)).toHaveValue('Refunds are late');
  await pick(page, WHO, 1).selectOption('Both');
  expect((await facts(page))[0]).toEqual(PROBLEM);
  await expect(cell(page, SPONSOR, 2)).toBeVisible();
  await pick(page, WHO, 2).selectOption('Team only');
  await expect(cell(page, SPONSOR, 2)).toHaveCount(0);
  await expect(cell(page, TEAM, 2)).toBeVisible();
  await pick(page, WHO, 2).selectOption('Sponsor only');
  await expect(cell(page, TEAM, 2)).toHaveCount(0);
});

test('AC-9, AC-10, AC-11: pasted lines keep their cells, and a plain list works', async ({
  page,
}) => {
  await paste(
    page,
    `${PROBLEM.join('\t')}\r\nB\tworth knowing\tteam\r\nJust words\r\n`,
  );
  expect(await facts(page)).toEqual([
    PROBLEM,
    ['B', 'Worth knowing', 'Team only', '', ''],
    ['Just words', 'Choose', 'Both', '', ''],
  ]);
  await expect(
    page.getByRole('button', { name: 'Add several at once' }),
  ).toBeFocused();
  await paste(page, 'One\nTwo\nThree');
  expect((await facts(page)).slice(3)).toEqual(
    ['One', 'Two', 'Three'].map((text) => [text, 'Choose', 'Both', '', '']),
  );
});

test('AC-10, AC-12: one line that cannot be used adds nothing', async ({
  page,
}) => {
  const text = 'A\nB\tRisk';
  const box = await paste(page, text);
  await expect(alert(page)).toHaveText(
    'Line 2: "Risk" is not a kind. It can be "Problem", "Going well" or "Worth knowing". Nothing was added.',
  );
  await expect(box).toBeFocused();
  await expect(box).toHaveValue(text);
  await box.fill('A\t\t\t\t\tsix');
  await press(page, 'Add these facts');
  await expect(alert(page)).toHaveText(
    'Line 1: There are more than 5 cells. Nothing was added.',
  );
  await expect(table(page)).toHaveCount(0);
});

test('AC-13: 30 facts are the most', async ({ page }) => {
  await paste(page, crowd(30));
  await expect(rows(page)).toHaveCount(30);
  await expect(addButton(page)).toBeDisabled();
  await expect(
    page.getByText(
      'This readout is full. The limit is 30 facts. Split it into two readouts.',
    ),
  ).toBeVisible();
  // So that the message with Undo is not over the box.
  await cell(page, FACT, 1).fill('Fact zero');
  const box = await paste(page, 'One more');
  await expect(alert(page)).toHaveText(
    'That would make 31 facts. The limit is 30. Nothing was added.',
  );
  await expect(box).toHaveValue('One more');
  await expect(rows(page)).toHaveCount(30);
});

test('AC-14: Undo takes back every fact that was pasted', async ({ page }) => {
  await start(page, PROBLEM, GOOD);
  const before = await facts(page);
  await paste(page, 'One\nTwo\nThree');
  await expect(status(page)).toContainText('Added 3 facts.');
  await undo(page).click();
  await expect(rows(page)).toHaveCount(2);
  expect(await facts(page)).toEqual(before);
});

test('AC-15: Undo of a paste ends when one of its facts is used', async ({
  page,
}) => {
  await paste(page, 'Mine\nMine too');
  let count = 2;
  for (const change of [
    () => cell(page, TEAM, count).fill('Test it'),
    () => pick(page, KIND, count).selectOption('Problem'),
    () => pick(page, 'Place', count).selectOption('1'),
  ]) {
    await paste(page, 'One\nTwo\nThree');
    count += 3;
    await expect(rows(page)).toHaveCount(count);
    // Changing one of the others leaves it.
    await cell(page, FACT, 2).fill(`Changed ${count}`);
    await expect(undo(page)).toBeVisible();
    await change();
    await expect(undo(page)).toHaveCount(0);
  }
});

test('Undo right after typing a place does no harm', async ({ page }) => {
  await paste(page, 'Mine\nMine too');
  await paste(page, 'One\nTwo');
  await pick(page, 'Place', 4).focus();
  await page.keyboard.press('1');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(rows(page)).toHaveCount(2);
  await page.waitForTimeout(1500); // For the typed place to finish.
  expect(await texts(page)).toEqual(['Mine', 'Mine too']);
  await page.reload();
  await expect(rows(page)).toHaveCount(2);
  expect(await texts(page)).toEqual(['Mine', 'Mine too']);
});

const need = (page) =>
  page.getByRole('combobox', {
    name: 'What you need from the sponsor',
    exact: true,
  });
const WHAT = 'What exactly?';
const BY = 'By when?';
const LINE = 'Bottom line';
const noProblem = (page) => field(page, 'Why there is no problem');
const oneSided = (page) =>
  field(page, 'Why only one of them hears about a problem');

test('AC-16, AC-17, AC-18: a decision or help asks what and by when', async ({
  page,
}) => {
  await expect(need(page).locator('option:checked')).toHaveText('Choose');
  await expect(field(page, WHAT)).toHaveCount(0);
  await expect(field(page, BY)).toHaveCount(0);
  for (const choice of ['A decision', 'Help with something']) {
    await need(page).selectOption(choice);
    await expect(field(page, WHAT)).toBeVisible();
    await expect(field(page, BY)).toBeVisible();
    await expect(field(page, WHAT)).toHaveAccessibleDescription(
      "The team's version says this too.",
    );
  }
  await expect(field(page, BY)).toHaveAccessibleDescription(
    "Finishes the words 'needed by', such as 'May 20' or 'the end of the month'.",
  );
});

test('AC-19: what I typed about a decision comes back', async ({ page }) => {
  await need(page).selectOption('A decision');
  await field(page, WHAT).fill('Choose a store');
  await field(page, BY).fill('May 20');
  await need(page).selectOption('Nothing right now');
  await expect(field(page, WHAT)).toHaveCount(0);
  await expect(field(page, BY)).toHaveCount(0);
  await need(page).selectOption('A decision');
  await expect(field(page, WHAT)).toHaveValue('Choose a store');
  await expect(field(page, BY)).toHaveValue('May 20');
});

test('AC-20: without a problem it asks why, and keeps the answer', async ({
  page,
}) => {
  await start(page, GOOD, ['B']);
  // Not while a fact still has no kind.
  await expect(noProblem(page)).toHaveCount(0);
  await pick(page, KIND, 2).selectOption('Worth knowing');
  await noProblem(page).fill('It is one small shop');
  await pick(page, KIND, 2).selectOption('Problem');
  await expect(noProblem(page)).toHaveCount(0);
  await pick(page, KIND, 2).selectOption('Going well');
  await expect(noProblem(page)).toHaveValue('It is one small shop');
});

test('AC-21, AC-22: only a problem kept from one of them needs a reason', async ({
  page,
}) => {
  await start(page, PROBLEM, GOOD);
  await pick(page, WHO, 2).selectOption('Team only');
  await expect(pick(page, WHO, 2).locator('option:checked')).toHaveText(
    'Team only',
  );
  await expect(oneSided(page)).toHaveCount(0);
  await pick(page, WHO, 1).selectOption('Team only');
  await expect(oneSided(page)).toBeVisible();
  await pick(page, WHO, 1).selectOption('Both');
  await expect(oneSided(page)).toHaveCount(0);
});

test('AC-23, AC-24: the bottom line is one line, and stops at 240 characters', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => navigator.clipboard.writeText('one\ntwo'));
  await field(page, LINE).focus();
  await page.keyboard.press('ControlOrMeta+v');
  await expect(field(page, LINE)).toHaveValue('one two');
  await field(page, LINE).fill('x'.repeat(240));
  await field(page, LINE).press('End');
  await field(page, LINE).pressSequentially('y');
  await expect(field(page, LINE)).toHaveValue('x'.repeat(240));
});

const DATE = 'As of';
const callout = (page) => page.getByRole('region', { name: 'What is missing' });
const counts = (page) =>
  page.getByRole('list', { name: 'Counts' }).getByRole('listitem');

async function expectStatus(page, words) {
  await showList(page);
  await expect(items(page)).toHaveText([new RegExp(`${words}$`)]);
  if (isPhone(page)) await items(page).click();
}

// Reads the callout, and presses its button.
async function follow(page, message, action) {
  await expect(callout(page).getByRole('paragraph')).toHaveText(message);
  await callout(page)
    .getByRole('button', { name: action, exact: true })
    .click();
}

// A readout with everything in order but its facts.
async function around(page) {
  await rename(page, 'Returns pilot');
  await need(page).selectOption('A decision');
  await field(page, WHAT).fill('Choose three or five stores');
  await field(page, BY).fill('May 20');
  await field(page, LINE).fill('Returns work in three stores');
  await field(page, DATE).fill('May 14, 2027');
}

// The status with these facts, and where the callout goes.
async function expectMissing(page, all, { words, message, action, goes }) {
  await around(page);
  await start(page, ...all);
  await expectStatus(page, words);
  await follow(page, message, action);
  await expect(goes).toBeFocused();
}

const FOR_TEAM = ['Tests fail', 'Problem', 'Team only', '', 'Run them again'];

test('AC-25: no title, then no facts', async ({ page }) => {
  await expectStatus(page, 'Name the readout');
  await follow(page, 'What is this readout about?', 'Name it');
  await expect(titleField(page)).toBeFocused();
  await page.keyboard.type('Returns');
  await expect(titleField(page)).toHaveValue('Returns');
  await titleField(page).press('Enter');
  await expectStatus(page, 'No facts yet');
  await follow(
    page,
    'What do you know now that they should know too?',
    'Add a fact',
  );
  await expect(cell(page, FACT, 1)).toBeFocused();
});

test('AC-26: a fact without words, then without a kind', async ({ page }) => {
  await expectMissing(page, [PROBLEM, ['(no words yet)']], {
    words: 'Finish the facts',
    message: 'Fact 2 has no words yet.',
    action: 'Go to fact 2',
    goes: cell(page, FACT, 2),
  });
  await page.keyboard.type('B');
  await expectStatus(page, 'Finish the facts');
  await follow(
    page,
    'Is fact 2 a problem, going well, or only worth knowing?',
    'Go to fact 2',
  );
  await expect(pick(page, KIND, 2)).toBeFocused();
});

test('AC-27: no problem and no reason', async ({ page }) => {
  await expectMissing(page, [GOOD], {
    words: 'Ask what is going wrong',
    message:
      'Nothing here is a problem. What do you hope nobody asks about? If there is really nothing, say why.',
    action: 'Go to the reason',
    goes: noProblem(page),
  });
  await noProblem(page).fill('It is one small shop');
  await expectStatus(page, 'Ready');
});

test('AC-28: everything goes to the team', async ({ page }) => {
  await expectMissing(page, [FOR_TEAM], {
    words: 'Give both some facts',
    message: 'The sponsor gets no facts. Which one matters to them?',
    action: 'Go to fact 1',
    goes: pick(page, WHO, 1),
  });
});

test('AC-29: a problem that one of them does not hear about', async ({
  page,
}) => {
  await expectMissing(page, [GOOD, FOR_TEAM], {
    words: 'Tell both about the problem',
    message:
      'Only the team hears about fact 2, and it is a problem. Tell the sponsor too, or say why not.',
    action: 'Go to fact 2',
    goes: pick(page, WHO, 2),
  });
  await oneSided(page).fill('It is fixed today');
  await expectStatus(page, 'Ready');
});

test('AC-30: what a fact means is missing for one, then the other', async ({
  page,
}) => {
  await expectMissing(page, [PROBLEM, ['B', 'Going well']], {
    words: 'Say what it means',
    message:
      'What does fact 2 mean for the sponsor? Think of money, dates, customers or risk.',
    action: 'Go to fact 2',
    goes: cell(page, SPONSOR, 2),
  });
  await page.keyboard.type('It saves time');
  await expectStatus(page, 'Say what it means');
  await follow(page, 'What does the team do with fact 2?', 'Go to fact 2');
  await expect(cell(page, TEAM, 2)).toBeFocused();
});

test('AC-31, AC-36: only who gets a fact needs its meaning, and then it is ready', async ({
  page,
}) => {
  await around(page);
  await start(page, PROBLEM, ['B', 'Worth knowing', 'Team', '', 'Read it']);
  await expect(callout(page)).toHaveCount(0);
  await expect(counts(page).last()).toHaveText('0 gaps');
  await expectStatus(page, 'Ready');
});

test('AC-32: the same words for both', async ({ page }) => {
  await expectMissing(
    page,
    [['A', 'Going well', 'Both', 'Costs  more', 'costs more '], PROBLEM],
    {
      words: 'Say what it means',
      message: 'Fact 1 says the same to both. What does the team do with it?',
      action: 'Go to fact 1',
      goes: cell(page, TEAM, 1),
    },
  );
  await pick(page, WHO, 1).selectOption('Team only');
  await expect(callout(page)).toHaveCount(0);
});

test('AC-33, AC-34: the need is asked for until it is complete', async ({
  page,
}) => {
  await rename(page, 'Returns');
  await start(page, PROBLEM);
  const words = 'Say what you need';
  const action = 'Go to what you need';
  await expectStatus(page, words);
  await follow(
    page,
    'What do you need from the sponsor? Nothing is an answer too.',
    action,
  );
  await expect(need(page)).toBeFocused();
  await need(page).selectOption('A decision');
  await follow(page, 'What exactly should the sponsor decide?', action);
  await expect(field(page, WHAT)).toBeFocused();
  await field(page, WHAT).fill('Choose');
  await expectStatus(page, words);
  await follow(page, 'By when do you need it?', action);
  await expect(field(page, BY)).toBeFocused();
  await need(page).selectOption('Nothing right now');
  await expectStatus(page, 'Write the bottom line');
});

test('AC-35, AC-37: the bottom line, then the date, and spaces are neither', async ({
  page,
}) => {
  await rename(page, 'Returns');
  await start(page, PROBLEM);
  await need(page).selectOption('Nothing right now');
  await field(page, LINE).fill('   ');
  await expectStatus(page, 'Write the bottom line');
  await follow(
    page,
    'If they read only one sentence, which one?',
    'Go to the bottom line',
  );
  await expect(field(page, LINE)).toBeFocused();
  await field(page, LINE).fill('It works');
  await expectStatus(page, 'Say when it is from');
  await follow(
    page,
    'When were these facts true? Readouts get forwarded and read later.',
    'Go to the date',
  );
  await expect(field(page, DATE)).toBeFocused();
});

test('AC-38, AC-39: the counts, and one gap for each fact', async ({
  page,
}) => {
  await expect(counts(page)).toHaveText([
    '0 facts',
    '0 problems',
    '0 words for the sponsor',
    '0 words for the team',
    '5 gaps',
  ]);
  await need(page).selectOption('Nothing right now');
  await expect(counts(page).last()).toHaveText('4 gaps');
  // No facts was a gap, and now the empty fact is one.
  await addButton(page).click();
  await expect(counts(page).first()).toHaveText('1 fact');
  await expect(counts(page).last()).toHaveText('4 gaps');
});

const version = (page, reader) =>
  page.getByRole('region', { name: `For the ${reader}`, exact: true });
// The points of a version, under their headings, as [heading, ...points].
const points = (page, reader) =>
  version(page, reader).evaluate((box) =>
    [...box.querySelectorAll('h4')].map((heading) => [
      heading.textContent,
      ...[...heading.parentElement.querySelectorAll('li')].map(
        (point) => point.textContent,
      ),
    ]),
  );

async function copied(page, name, message = 'Copied.') {
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await press(page, name);
  await expect(status(page)).toContainText(message);
  const text = await page.evaluate(() => navigator.clipboard.readText());
  return text.replaceAll('\r\n', '\n');
}
const copyFor = (page, reader) =>
  copied(page, `Copy for the ${reader}`, `Copied for the ${reader}.`);
const allowCopy = (page) =>
  page.context().grantPermissions(['clipboard-read', 'clipboard-write']);

test('AC-40, AC-55: both versions are copied as plain text, and counted', async ({
  page,
}) => {
  await allowCopy(page);
  await around(page);
  await start(page, PROBLEM, GOOD);
  const forSponsor = await copyFor(page, 'sponsor');
  const forTeam = await copyFor(page, 'team');
  expect(forSponsor).toBe(`Returns pilot
As of May 14, 2027

Bottom line: Returns work in three stores.

Decision needed by May 20: Choose three or five stores.

Problems
- Refunds are late. Labels fail.

Going well
- Fewer calls. Refunds are fast.`);
  expect(forTeam).toBe(`Returns pilot
As of May 14, 2027

Bottom line: Returns work in three stores.

Problems
- Labels fail. Test the update.

Going well
- Refunds are fast. Keep the steps.

We asked the sponsor for a decision by May 20: Choose three or five stores.`);
  const words = (text) =>
    text.split(/\s+/).filter((word) => word !== '-').length;
  await expect(counts(page).nth(2)).toHaveText(
    `${words(forSponsor)} words for the sponsor`,
  );
  await expect(counts(page).nth(3)).toHaveText(
    `${words(forTeam)} words for the team`,
  );
});

test('AC-41, AC-42, AC-54: both versions tell the same, each in its own order', async ({
  page,
}) => {
  await around(page);
  await start(page, PROBLEM);
  for (const reader of ['sponsor', 'team']) {
    for (const words of [
      'Returns pilot',
      'As of May 14, 2027',
      'Bottom line: Returns work in three stores.',
    ]) {
      await expect(version(page, reader)).toContainText(words);
    }
  }
  expect(await points(page, 'sponsor')).toEqual([
    ['Problems', 'Refunds are late. Labels fail.'],
  ]);
  expect(await points(page, 'team')).toEqual([
    ['Problems', 'Labels fail. Test the update.'],
  ]);
  await cell(page, FACT, 1).fill('No label works');
  await expect(version(page, 'sponsor')).toContainText('No label works.');
  await expect(version(page, 'team')).toContainText('No label works.');
});

test('AC-43, AC-44, AC-56: nobody sees or copies what is only for the other', async ({
  page,
}) => {
  await allowCopy(page);
  await around(page);
  await start(
    page,
    ['S fact', 'Problem', 'Sponsor', 'S meaning', 'hidden from S'],
    ['T fact', 'Problem', 'Team', 'hidden from T', 'T meaning'],
    ['Shared', 'Going well', 'Both', 'for S', 'for T'],
  );
  await oneSided(page).fill('Secret one');
  // Then another reason is asked for, and the first stays saved.
  await pick(page, KIND, 1).selectOption('Going well');
  await pick(page, KIND, 2).selectOption('Going well');
  await noProblem(page).fill('Secret two');
  await pick(page, KIND, 1).selectOption('Problem');
  await expect(oneSided(page)).toHaveValue('Secret one');
  const seen = {
    sponsor: /T fact|T meaning|for T|hidden|Secret/,
    team: /S fact|S meaning|for S|hidden|Secret/,
  };
  for (const [reader, others] of Object.entries(seen)) {
    await expect(version(page, reader)).toContainText('Shared');
    await expect(version(page, reader)).not.toContainText(others);
    const text = await copyFor(page, reader);
    expect(text).toContain('Shared');
    expect(text).not.toMatch(others);
  }
});

test('AC-45, AC-46, AC-53: problems first, no empty heading, and what is missing says so', async ({
  page,
}) => {
  await start(
    page,
    ['K', 'Worth knowing', 'Both', 's', 't'],
    ['No kind'],
    ['P', 'Problem', 'Both', 's', 't'],
  );
  for (const [reader, order] of [
    ['sponsor', ['s. P.', 's. K.']],
    ['team', ['P. t.', 'K. t.']],
  ]) {
    const all = await points(page, reader);
    expect(all.slice(0, 2)).toEqual([
      ['Problems', order[0]],
      ['Worth knowing', order[1]],
    ]);
    expect(all[2][0]).toBe('No kind yet');
    expect(all[2][1]).toContain('What it means for you: Not given yet');
    await expect(version(page, reader)).toContainText('As of: Not given yet');
    await expect(version(page, reader)).toContainText(
      'Bottom line: Not given yet',
    );
  }
  await cell(page, FACT, 1).fill('');
  await expect(version(page, 'team')).toContainText('Fact: Not given yet');
  await expect(version(page, 'sponsor')).toContainText(
    'What is needed from you: Not given yet',
  );
  await expect(version(page, 'team')).not.toContainText('needed');
  await pick(page, KIND, 2).selectOption('Going well');
  await expect
    .poll(async () => (await points(page, 'team')).map(([words]) => words))
    .toEqual(['Problems', 'Going well', 'Worth knowing']);
});

// The words of a version, and how far down two of them are.
const isAbove = async (page, reader, first, second) => {
  const text = await version(page, reader).innerText();
  expect(text).toContain(first);
  expect(text).toContain(second);
  return text.indexOf(first) < text.indexOf(second);
};

test('AC-47, AC-48, AC-49, AC-51: what is needed is on top for the sponsor and last for the team', async ({
  page,
}) => {
  await around(page);
  await start(page, PROBLEM);
  const decision = 'Decision needed by May 20: Choose three or five stores.';
  const asked =
    'We asked the sponsor for a decision by May 20: Choose three or five stores.';
  expect(await isAbove(page, 'sponsor', decision, 'Problems')).toBe(true);
  expect(await isAbove(page, 'team', 'Problems', asked)).toBe(true);
  await field(page, BY).fill('By May 20.');
  await expect(version(page, 'sponsor')).toContainText(decision);
  await expect(version(page, 'team')).toContainText(asked);
  await need(page).selectOption('Help with something');
  await expect(version(page, 'sponsor')).toContainText(
    'Help needed by May 20: Choose three or five stores.',
  );
  await expect(version(page, 'team')).toContainText(
    'We asked the sponsor for help by May 20: Choose three or five stores.',
  );
  await need(page).selectOption('Nothing right now');
  await expect(version(page, 'sponsor')).toContainText(
    'Nothing needed from you right now.',
  );
  await expect(version(page, 'team')).not.toContainText('asked');
  await expect(version(page, 'sponsor')).not.toContainText('Choose three');
});

test('AC-50: a decision without a date, and one without words', async ({
  page,
}) => {
  await allowCopy(page);
  await around(page);
  await start(page, PROBLEM);
  await field(page, BY).fill('');
  expect(await copyFor(page, 'sponsor')).toContain(
    'Decision needed: Choose three or five stores.',
  );
  expect(await copyFor(page, 'team')).toContain(
    'We asked the sponsor for a decision: Choose three or five stores.',
  );
  await field(page, WHAT).fill('');
  await expect(version(page, 'sponsor')).toContainText(
    'Decision needed: Not given yet',
  );
  expect(await copyFor(page, 'sponsor')).not.toContain('needed');
  expect(await copyFor(page, 'team')).not.toContain('asked');
});

test('AC-52: every sentence ends with one mark', async ({ page }) => {
  await start(
    page,
    ['It works.', 'Problem', 'Both', 'Really?', 'Go on'],
    ['No end', 'Problem', 'Both', 'Wait!', 'Stop.'],
  );
  expect(await points(page, 'sponsor')).toEqual([
    ['Problems', 'Really? It works.', 'Wait! No end.'],
  ]);
  expect(await points(page, 'team')).toEqual([
    ['Problems', 'It works. Go on.', 'No end. Stop.'],
  ]);
});

test("AC-57, AC-58: an unfinished copy has none of the tool's own words", async ({
  page,
}) => {
  await allowCopy(page);
  await start(
    page,
    ['Good fact'],
    ['(no words yet)', 'Problem', 'Both', 'Meaning alone'],
  );
  await expect(version(page, 'sponsor')).toContainText('Untitled readout');
  expect(await copyFor(page, 'sponsor')).toBe('Other facts\n- Good fact.');
  expect(await copyFor(page, 'team')).toBe('Other facts\n- Good fact.');
});

test('AC-59: a version without a fact with words cannot be copied', async ({
  page,
}) => {
  const copyButton = (reader) =>
    page.getByRole('button', { name: `Copy for the ${reader}` });
  const why = (reader) =>
    page.getByText(`Add a fact that the ${reader} gets first.`);
  await expect(copyButton('sponsor')).toBeDisabled();
  await expect(copyButton('team')).toBeDisabled();
  await expect(why('sponsor')).toBeVisible();
  await expect(why('team')).toBeVisible();
  await start(page, ['A', 'Problem', 'Team']);
  await expect(copyButton('team')).toBeEnabled();
  await expect(why('team')).toHaveCount(0);
  await expect(copyButton('sponsor')).toBeDisabled();
  await cell(page, FACT, 1).fill(' ');
  await expect(copyButton('team')).toBeDisabled();
});

test('AC-60: a long word stays inside both versions', async ({ page }) => {
  await start(page, ['x'.repeat(240), 'Problem', 'Both', 's', 't']);
  for (const reader of ['sponsor', 'team']) {
    const sizes = await version(page, reader).evaluate((box) => [
      box.scrollWidth,
      box.clientWidth,
      document.documentElement.scrollWidth,
      window.innerWidth,
    ]);
    expect(sizes[0]).toBeLessThanOrEqual(sizes[1]);
    expect(sizes[2]).toBeLessThanOrEqual(sizes[3]);
    await expect(version(page, reader)).toContainText('x'.repeat(240));
  }
});

test('a blocked copy says so, and what is on screen stays', async ({
  page,
}) => {
  await start(page, PROBLEM);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.resolve();
  });
  await press(page, 'Copy for the team');
  await expect(status(page)).toContainText('Copied for the team.');
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
  });
  await press(page, 'Copy for the team');
  await expect(alert(page)).toHaveText(
    'The version for the team could not be copied. Your browser blocked it.',
  );
  await expect(status(page)).not.toContainText('Copied');
  await press(page, 'Close');
  await expect(alert(page)).toHaveCount(0);
  expect(await facts(page)).toEqual([PROBLEM]);
});

const SAVED = 'aw:readout-builder:v1';
const savedText = (page) =>
  page.evaluate((key) => localStorage.getItem(key), SAVED);
const expectSaved = (page, text) =>
  expect.poll(() => savedText(page)).toContain(text);
const titles = (page) =>
  items(page).locator('span:first-child').allTextContents();

async function openReadout(page, title) {
  await showList(page);
  await items(page).filter({ hasText: title }).click();
  await expect(titleField(page)).toHaveValue(title);
}

test('AC-61: a refresh keeps the work and the open readout', async ({
  page,
}) => {
  await around(page);
  await start(page, GOOD, ['B', 'Problem', 'Team', 'hidden', '']);
  await oneSided(page).fill('It is fixed today');
  await expectSaved(page, 'It is fixed today');
  const before = await savedText(page);
  await newReadout(page);
  await rename(page, 'Second');
  await openReadout(page, 'Returns pilot');
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(titleField(page)).toHaveValue('Returns pilot');
  await expect(oneSided(page)).toHaveValue('It is fixed today');
  await expect(field(page, WHAT)).toHaveValue('Choose three or five stores');
  await expect(field(page, DATE)).toHaveValue('May 14, 2027');
  const [mine] = JSON.parse(before).readouts;
  expect(JSON.parse(await savedText(page)).readouts[1]).toEqual(mine);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Second', 'Returns pilot']);
  await expect(alert(page)).toHaveCount(0);
});

test('leaving the page while typing loses nothing', async ({ page }) => {
  await paste(page, 'Half typed');
  await cell(page, TEAM, 1).fill('Sal');
  await page.reload();
  await expect(cell(page, TEAM, 1)).toHaveValue('Sal');
});

test('AC-62: a failed save says so and keeps the work', async ({ page }) => {
  // Its own first save, or the message comes while a button is being pressed.
  await expectSaved(page, 'Untitled readout');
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
  await expect(cell(page, FACT, 1)).toHaveValue('Kept on screen');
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

test('AC-63: a deleted readout comes back in its place', async ({ page }) => {
  await rename(page, 'Bottom');
  await newReadout(page);
  await rename(page, 'Middle');
  await start(page, PROBLEM, GOOD);
  const before = await facts(page);
  await newReadout(page);
  await rename(page, 'Top');
  await openReadout(page, 'Middle');
  await press(page, 'Delete readout');
  await expect(status(page)).toContainText('Deleted.');
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Bottom']);
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Middle');
  expect(await facts(page)).toEqual(before);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Middle', 'Bottom']);
});

test('the only readout is deleted and brought back by keyboard', async ({
  page,
}) => {
  await rename(page, 'Only one');
  await page.getByRole('button', { name: 'Delete readout' }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Start your first readout' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.keyboard.press('Tab');
  await expect(undo(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Only one');
});

test('AC-63: a deleted fact comes back in its place', async ({ page }) => {
  await paste(page, `First\n${lines(PROBLEM)}\nLast`);
  const before = await facts(page);
  await press(page, 'Delete fact 2');
  expect(await texts(page)).toEqual(['First', 'Last']);
  await undo(page).click();
  await expect(cell(page, FACT, 2)).toBeFocused();
  expect(await facts(page)).toEqual(before);
});

test('AC-64: a full readout has no room for a deleted fact', async ({
  page,
}) => {
  await paste(page, crowd(30));
  await press(page, 'Delete fact 30');
  await expect(undo(page)).toBeVisible();
  await addButton(page).click();
  await expect(rows(page)).toHaveCount(30);
  await expect(undo(page)).toHaveCount(0);
});

test('AC-65: a copy is on top without the reasons, and changes on its own', async ({
  page,
}) => {
  await around(page);
  await start(page, GOOD);
  await noProblem(page).fill('It is one small shop');
  const before = await facts(page);
  await press(page, 'Duplicate readout');
  await expect(titleField(page)).toHaveValue('Copy of Returns pilot');
  expect(await facts(page)).toEqual(before);
  await expect(noProblem(page)).toHaveValue('');
  await expect(field(page, WHAT)).toHaveValue('Choose three or five stores');
  await expect(field(page, LINE)).toHaveValue('Returns work in three stores');
  await cell(page, FACT, 1).fill('Changed');
  await field(page, LINE).fill('Changed too');
  await showList(page);
  await expect
    .poll(() => titles(page))
    .toEqual(['Copy of Returns pilot', 'Returns pilot']);
  await items(page).last().click();
  await expect(titleField(page)).toHaveValue('Returns pilot');
  expect(await facts(page)).toEqual(before);
  await expect(noProblem(page)).toHaveValue('It is one small shop');
  await expect(field(page, LINE)).toHaveValue('Returns work in three stores');
});

test('AC-66: in two tabs, either version can be kept', async ({ page }) => {
  await rename(page, 'First tab');
  await expectSaved(page, 'First tab');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).click();
  await rename(other, 'Second tab');
  await expectSaved(other, 'Second tab');
  await expect(alert(page)).toHaveText(
    'Your readouts were changed in another tab.',
  );
  await paste(page, 'Not saved');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(600);
  expect(await savedText(page)).toContain('Second tab');
  await press(page, 'Load the newer readouts');
  await expect(titleField(page)).toHaveValue('Second tab');
  await expect(undo(page)).toHaveCount(0);
  await rename(page, 'Third');
  await expectSaved(page, 'Third');
  await press(other, 'Keep what is here');
  await expectSaved(other, 'Second tab');
});

test('a deleted fact can come back into newer work, unless it is there', async ({
  page,
}) => {
  await start(page, PROBLEM, GOOD);
  await expectSaved(page, GOOD[0]);
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).click();
  await press(page, 'Delete fact 2');
  await expect(alert(other)).toBeVisible();
  await press(other, 'Keep what is here');
  await press(page, 'Load the newer readouts');
  expect(await texts(page)).toEqual([PROBLEM[0], GOOD[0]]);
  await expect(undo(page)).toHaveCount(0);

  await press(page, 'Delete fact 2');
  await expect(alert(other)).toBeVisible();
  await press(other, 'Load the newer readouts');
  await rename(other, 'Newer');
  await expect(alert(page)).toBeVisible();
  await press(page, 'Load the newer readouts');
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Newer');
  expect(await texts(page)).toEqual([PROBLEM[0], GOOD[0]]);
});

test('AC-67: work that cannot be read is kept until "Start again"', async ({
  page,
}) => {
  await expectSaved(page, 'Untitled readout');
  const bad = '{"readouts":[{"id":"a"}],"selectedId":null}';
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAVED, bad],
  );
  await page.reload();
  await expect(alert(page)).toHaveText(
    'Your saved readouts could not be read. They have not been changed.',
  );
  await press(page, 'Start your first readout');
  await rename(page, 'Something new');
  await page.waitForTimeout(600);
  expect(await savedText(page)).toBe(bad);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download the saved file'),
  ]);
  expect(await readFile(await file.path(), 'utf8')).toBe(bad);
  await press(page, 'Start again');
  await expectSaved(page, 'Something new');
});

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

test('AC-68: a ready readout is copied as Markdown with both meanings', async ({
  page,
}) => {
  await allowCopy(page);
  await around(page);
  await start(page, PROBLEM, GOOD);
  await press(page, 'Export');
  await expect(
    page.getByText('For your own notes. Holds both versions and your reasons.'),
  ).toBeVisible();
  expect(await copied(page, 'Copy as Markdown')).toBe(`## Returns pilot

- **As of:** May 14, 2027
- **Bottom line:** Returns work in three stores
- **Needed from the sponsor:** A decision
- **What exactly:** Choose three or five stores
- **By when:** May 20

1. **Labels fail.** Kind: Problem. Who gets it: Both. For the sponsor: Refunds are late. For the team: Test the update.
2. **Refunds are fast.** Kind: Going well. Who gets it: Both. For the sponsor: Fewer calls. For the team: Keep the steps.
`);
});

test('AC-69: an unfinished copy has the hidden parts, and no empty ones', async ({
  page,
}) => {
  await allowCopy(page);
  await start(page, ['A', 'Going well', 'Both', 'hidden one', 'seen']);
  await need(page).selectOption('A decision');
  await field(page, WHAT).fill('hidden two');
  await noProblem(page).fill('hidden three');
  await need(page).selectOption('Nothing right now');
  await pick(page, WHO, 1).selectOption('Team only');
  await pick(page, KIND, 1).selectOption('Problem');
  await expect(noProblem(page)).toHaveCount(0);
  expect(await copied(page, 'Copy as Markdown')).toBe(`## Untitled readout

- **Needed from the sponsor:** Nothing right now
- **What exactly:** hidden two
- **Why there is no problem:** hidden three

1. **A.** Kind: Problem. Who gets it: Team only. For the sponsor: hidden one. For the team: seen.
`);
});

test('AC-70: the CSV has a row for each fact of every readout', async ({
  page,
}) => {
  await start(page, PROBLEM);
  await newReadout(page);
  await around(page);
  await start(page, PROBLEM, GOOD);
  await newReadout(page);
  const { name, text } = await download(page, 'Download CSV');
  expect(name).toBe('readouts.csv');
  const [heads, ...all] = text.split('\r\n');
  expect(heads).toBe(
    '\uFEFFreadout,fact,kind,who gets it,for the sponsor,for the team,as of,bottom line,needed from the sponsor,what exactly,by when,why there is no problem,why only one hears about a problem,missing,readout number',
  );
  const rest = `"'May 14, 2027",Returns work in three stores,A decision,Choose three or five stores,'May 20,,,,2`;
  expect(all).toEqual([
    'Untitled readout,,,,,,,,,,,,,Name the readout,1',
    `Returns pilot,Labels fail,Problem,Both,Refunds are late,Test the update,${rest}`,
    `Returns pilot,Refunds are fast,Going well,Both,Fewer calls,Keep the steps,${rest}`,
    'Untitled readout,Labels fail,Problem,Both,Refunds are late,Test the update,,,,,,,,Name the readout,3',
    '',
  ]);
});

test('AC-71: awkward text stays in its own cell of the CSV', async ({
  page,
}) => {
  await start(page, ['a, "b"', '', '', '=1+1']);
  const { text } = await download(page, 'Download CSV');
  expect(text).toContain(`,"a, ""b""",,Both,'=1+1,`);
});

test('AC-72: a restore asks first, and cancelling changes nothing', async ({
  page,
}) => {
  await rename(page, 'In the backup');
  await start(page, PROBLEM);
  const before = await facts(page);
  await showList(page);
  const backup = await download(page, 'Download backup');
  expect(backup.name).toMatch(/^readouts-backup-\d{4}-\d\d-\d\d\.json$/);
  await items(page).click();
  await rename(page, 'Changed');
  await newReadout(page);
  await rename(page, 'Newer');
  await showList(page);
  await restoreFile(page, backup.text);
  await expect(alert(page)).toHaveText(
    'Replace your 2 readouts with the one in this backup?',
  );
  await press(page, 'Cancel');
  await expect(alert(page)).toHaveCount(0);
  await expect.poll(() => titles(page)).toEqual(['Newer', 'Changed']);

  await restoreFile(page, backup.text);
  await press(page, 'Replace my readouts');
  await expect(status(page)).toContainText('Backup restored.');
  await expect.poll(() => titles(page)).toEqual(['In the backup']);
  await expectSaved(page, 'In the backup');
  await page.reload();
  if (isPhone(page)) await items(page).click();
  await expect(cell(page, FACT, 1)).toBeVisible();
  expect(await facts(page)).toEqual(before);
});

test('a backup is restored at once from the first screen', async ({ page }) => {
  await rename(page, 'Moved');
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await items(page).click();
  await press(page, 'Delete readout');
  await restoreFile(page, text);
  await expect(items(page)).toContainText('Moved');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(alert(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
});

test('AC-73: a file that is not a backup changes nothing', async ({ page }) => {
  await rename(page, 'Mine');
  await showList(page);
  const other = await readFile('src/tools/stakeholder-map/sample.json', 'utf8');
  for (const text of ['not a backup', '{"readouts":[{"id":1}]}', other]) {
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
  page.getByRole('region', { name: 'Import readouts' });
const canAdd = (page) => page.getByRole('list', { name: 'Can be added' });
const cannotAdd = (page) => page.getByRole('list', { name: 'Cannot be added' });

async function openImport(page) {
  if (isPhone(page) && (await titleField(page).isVisible())) {
    await showList(page);
  }
  await press(page, 'Import readouts');
  await expect(importPanel(page)).toBeFocused();
}

async function chooseCsv(page, content) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Choose a CSV file'),
  ]);
  await chooser.setFiles({
    name: 'readouts.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(content),
  });
}

async function pasteText(page, text) {
  await field(page, 'Or paste text').fill(text);
  await press(page, 'Preview the text');
}

const THREE = 'readout,fact\nOne,a\nTwo,b\nThree,c\n';

// The saved work, without what an import makes new.
const savedReadouts = async (page) =>
  JSON.parse(await savedText(page)).readouts.map((one) => ({
    ...one,
    id: 0,
    updatedAt: 0,
    facts: one.facts.map((fact) => ({ ...fact, id: 0 })),
  }));

// Replaces everything with a backup of nothing.
async function empty(page) {
  await showList(page);
  await restoreFile(page, '{"readouts":[],"selectedId":null}');
  await press(page, 'Replace my readouts');
  await expect(items(page)).toHaveCount(0);
}

test('AC-74: an exported CSV comes back with nothing lost', async ({
  page,
}) => {
  await around(page);
  await rename(page, 'Twin');
  await start(
    page,
    ['=1+1, "quoted"', 'Going well', 'Team', 'hidden, really', "'tis so"],
    GOOD,
    GOOD,
  );
  await noProblem(page).fill('One, small "shop"');
  await pick(page, KIND, 1).selectOption('Problem');
  await oneSided(page).fill('=SUM(A1)');
  await need(page).selectOption('Nothing right now');
  await newReadout(page);
  await rename(page, 'Twin');
  await start(page, PROBLEM);
  await expectSaved(page, 'Labels fail');
  const before = await savedReadouts(page);
  expect(before).toHaveLength(2);
  const { text } = await download(page, 'Download CSV');
  await empty(page);
  await openImport(page);
  await chooseCsv(page, text);
  await press(page, 'Add 2 readouts');
  await expect(titleField(page)).toHaveValue('Twin');
  await expect.poll(() => savedReadouts(page)).toEqual(before);
});

test('AC-75: what Excel would change comes back as typed', async ({ page }) => {
  await around(page);
  await field(page, DATE).fill('14 May');
  await field(page, BY).fill('5/20');
  await start(page, ['007', '', '', 'true', '+3']);
  // With its quotes, because a random id can have 007 in it too.
  await expectSaved(page, '"007"');
  const before = await savedReadouts(page);
  const { text } = await download(page, 'Download CSV');
  for (const typed of ["'14 May", "'5/20", "'007", "'true", "'+3"]) {
    expect(text).toContain(`,${typed},`);
  }
  await empty(page);
  await openImport(page);
  await chooseCsv(page, text);
  await press(page, 'Add 1 readout');
  await expect.poll(() => savedReadouts(page)).toEqual(before);
});

test('AC-76, AC-77, AC-78: a CSV and copied Markdown bring back everything', async ({
  page,
}) => {
  await allowCopy(page);
  await around(page);
  await start(
    page,
    ['It said Kind: this.', 'Problem', 'Team', 'hidden.', 'Who gets it: me?'],
    ['(no words yet)', 'Going well'],
    GOOD,
  );
  await oneSided(page).fill('By when: never.');
  await newReadout(page);
  await rename(page, 'Nothing yet');
  await expectSaved(page, 'Nothing yet');
  const before = await savedReadouts(page);
  const { text } = await download(page, 'Download CSV');
  let copy = await copied(page, 'Copy as Markdown');
  await openReadout(page, 'Returns pilot');
  copy += `\n${await copied(page, 'Copy as Markdown')}`;
  const shown = [
    'Nothing yet0 facts. No facts yet',
    'Returns pilot3 facts. Finish the facts',
  ];
  for (const bring of [
    () => chooseCsv(page, text),
    () => pasteText(page, copy),
  ]) {
    await empty(page);
    await openImport(page);
    await bring();
    await expect(canAdd(page).getByRole('listitem')).toHaveText(shown);
    await press(page, 'Add 2 readouts');
    await expect.poll(() => savedReadouts(page)).toEqual(before);
  }
});

test('AC-79, AC-80, AC-81: a file with less in it, and in other letters', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(page, 'readout,fact\nShort,A\nShort,B\n');
  await press(page, 'Add 1 readout');
  expect(await facts(page)).toEqual([
    ['A', 'Choose', 'Both', '', ''],
    ['B', 'Choose', 'Both', '', ''],
  ]);
  await openImport(page);
  await chooseCsv(
    page,
    'readout,fact,bottom line,kind,who gets it,needed from the sponsor\nOnce,A,It works,PROBLEM,team,decision\nOnce,B,,,,\n',
  );
  await press(page, 'Add 1 readout');
  await expect(titleField(page)).toHaveValue('Once');
  expect(await facts(page)).toEqual([
    ['A', 'Problem', 'Team only', '', ''],
    ['B', 'Choose', 'Both', '', ''],
  ]);
  await expect(field(page, LINE)).toHaveValue('It works');
  await expect(need(page).locator('option:checked')).toHaveText('A decision');
});

test('AC-82, AC-83, AC-84, AC-88, AC-89, AC-93: one with a problem is named, and the good one is offered', async ({
  page,
}) => {
  await openImport(page);
  const long = 'x'.repeat(81);
  await chooseCsv(
    page,
    [
      'readout,fact,kind,bottom line,readout number,owner',
      'Kind,a,Risk,,1',
      'Title,a,,,2',
      'Other,b,,,2',
      'Line,a,,one,3',
      'Line,b,,two,3',
      'Plain,a,,one,',
      'Plain,b,,two,',
      `${long},a,,,4`,
      'Comma,a,,,5,me,more',
      'Good,a,,,6',
      ...Array(31).fill('Long,a,,,7'),
    ].join('\n'),
  );
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'KindRow 2: "Risk" is not a kind. It can be "Problem", "Going well" or "Worth knowing".',
    'TitleRows 3 and 4 have the same readout number, but "readout" is different.',
    'LineRows 5 and 6 have the same readout number, but "bottom line" is different.',
    'PlainRows 7 and 8 have the same title, but "bottom line" is different.',
    `${long}The title is 81 characters. The limit is 80.`,
    'CommaRow 10 has text after its last column. Put quotes around a text with a comma in it.',
    'LongIt has 31 facts. The limit is 30.',
  ]);
  await expect(importPanel(page)).toContainText(
    'This column was not used: owner.',
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await press(page, 'Add 1 readout');
  await expect(titleField(page)).toHaveValue('Good');
});

test('AC-85, AC-95: an import adds to the end, and Undo takes it all back', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await start(page, PROBLEM);
  await newReadout(page);
  await rename(page, 'Mine too');
  await expectSaved(page, 'Mine too');
  const before = await savedReadouts(page);
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 readouts');
  await expect(status(page)).toContainText('Added 3 readouts.');
  await expect(titleField(page)).toHaveValue('One');
  await showList(page);
  await expect
    .poll(() => titles(page))
    .toEqual(['Mine too', 'Mine', 'One', 'Two', 'Three']);
  await expectSaved(page, 'Three');
  expect((await savedReadouts(page)).slice(0, 2)).toEqual(before);
  await undo(page).click();
  await expect.poll(() => titles(page)).toEqual(['Mine too', 'Mine']);
  await expect.poll(() => savedReadouts(page)).toEqual(before);
});

test('AC-86: cancelling adds nothing', async ({ page }) => {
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

test('AC-87, AC-92, AC-93: what cannot be used says why and adds nothing', async ({
  page,
}) => {
  await allowCopy(page);
  await rename(page, 'Mine');
  await start(page, PROBLEM);
  const versions = [
    await copyFor(page, 'sponsor'),
    await copyFor(page, 'team'),
  ];
  await openImport(page);
  await chooseCsv(page, 'readout,kind\nOne,Problem\n');
  await expect(alert(page)).toHaveText(
    'The file has no "fact" column. Nothing was added.',
  );
  await chooseCsv(page, 'x'.repeat(1024 * 1024 + 1));
  await expect(alert(page)).toContainText('over the limit of 1 MB');
  for (const text of versions) {
    await pasteText(page, 'just some words');
    await expect(alert(page)).toContainText('No readouts were found.');
    await pasteText(page, text);
    await expect(alert(page)).toHaveText(
      'This looks like one version. Paste the text from Copy as Markdown, which holds both. Nothing was added.',
    );
  }
  await press(page, 'Cancel');
  await expect.poll(() => titles(page)).toEqual(['Mine']);
});

test('AC-89: text under a column with no heading is not lost silently', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(page, 'readout,,fact\nOne,lost,a\n');
  await expect(importPanel(page)).toContainText(
    'There is text under a column with no heading. It will not be imported.',
  );
});

test('AC-90: a file saved by Excel, in another order, is read correctly', async ({
  page,
}) => {
  await openImport(page);
  const text =
    'KIND;Fact;by when;readout;for the team\r\ngoing well;"x, y\nz";;Caf\u00e9;Jos\u00e9\r\n;B;Friday;Caf\u00e9;\r\n';
  await chooseCsv(page, Buffer.from(text, 'latin1'));
  await press(page, 'Add 1 readout');
  await expect(titleField(page)).toHaveValue('Caf\u00e9');
  expect(await facts(page)).toEqual([
    ['x, y z', 'Going well', 'Both', '', 'Jos\u00e9'],
    ['B', 'Choose', 'Both', '', ''],
  ]);
  await expectSaved(page, '"needBy":"Friday"');
});

test('AC-91, AC-94: a note is named and in no field, and a part is there once', async ({
  page,
}) => {
  await openImport(page);
  await pasteText(
    page,
    `## One
1. **A.** Kind: Problem.

These are guesses.

## Two
- **Bottom line:** one
- **Bottom line:** two

1. **B.**

## Three
1. **C.**`,
  );
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'OneThis is not part of a readout: "These are guesses."',
    'Two"Bottom line:" appears more than once.',
  ]);
  await press(page, 'Add 1 readout');
  await expect(titleField(page)).toHaveValue('Three');
  await expectSaved(page, 'Three');
  expect(await savedText(page)).not.toContain('guesses');
});

test('AC-96: Undo of an import goes away once an imported readout is changed', async ({
  page,
}) => {
  await rename(page, 'Mine');
  const importThree = async () => {
    await openImport(page);
    await chooseCsv(page, THREE);
    await press(page, 'Add 3 readouts');
    await expect(undo(page)).toBeVisible();
  };
  for (const change of [
    () => titleField(page).fill('typed'),
    () => cell(page, TEAM, 1).fill('typed'),
    () => pick(page, KIND, 1).selectOption('Problem'),
    () => need(page).selectOption('A decision'),
    async () => {
      await press(page, 'Add several at once');
      await field(page, 'Paste facts, one per line').fill('typed');
    },
  ]) {
    await importThree();
    await change();
    await expect(undo(page)).toHaveCount(0);
  }
  // Changing a readout that was there before leaves it.
  await importThree();
  await openReadout(page, 'Mine');
  await titleField(page).fill('still here');
  await undo(page).click();
  await expect(items(page)).toHaveCount(16);
  await expectSaved(page, 'still here');
});

test('readouts can be imported on the first screen, by keyboard alone', async ({
  page,
}) => {
  await press(page, 'Delete readout');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('button', { name: 'Import readouts' }).focus();
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('## Typed\n1. **A.** Kind: Problem.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Add 1 readout' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Typed');
  await undo(page).click();
  await expect(
    page.getByRole('button', { name: 'Start your first readout' }),
  ).toBeVisible();
});

test('loading the newer work ends the Undo of an import', async ({ page }) => {
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 readouts');
  await expectSaved(page, 'Three');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).first().click();
  await titleField(other).fill('Newer');
  await expectSaved(other, 'Newer');
  await expect(undo(page)).toBeVisible();
  await press(page, 'Load the newer readouts');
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

test('AC-97, AC-98, AC-104: the copy and the skill hold the same text, and none of mine', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await rename(page, 'My secret title');
  await field(page, LINE).fill('secret line');
  await paste(page, 'secret step');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  const { name, text } = await download(page, 'Download skill');
  expect(name).toBe('shape-readouts.zip');
  const file = (
    await readFile('src/tools/readout-builder/SKILL.md', 'utf8')
  ).replaceAll('\r\n', '\n');
  expect(text).toContain(file);
  const [, settings, rest] = file.match(/^(---\n.*?\n---\n\n)(.*)$/s);
  expect(settings).toContain('name: shape-readouts');
  expect(words).toBe(rest);
  await expect(agentText(page)).toHaveValue(rest);
  expect(words + text).not.toContain('secret');
});

test('AC-99, AC-100: the instructions pasted into Import give one ready readout, and hold its rules', async ({
  page,
}) => {
  await allowCopy(page);
  await press(page, 'Delete readout');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  for (const rule of [
    'Never invent a fact, a number, a date, a need or a reason.',
    'Use roles or teams instead of names',
    'Never make a problem sound smaller for one of the two.',
    'If my notes have no problem, ask what is going wrong.',
    'leave it out of the readout. Put your suggestion under "Please confirm"',
    'Ask me to take out names and private details first',
  ]) {
    expect(words).toContain(rule);
  }
  expect(words).not.toMatch(/best guess/i);
  await press(page, 'Import readouts');
  await pasteText(page, words);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Longer opening hours at the library3 facts. Ready',
  ]);
  await expect(cannotAdd(page)).toHaveCount(0);
  await press(page, 'Add 1 readout');
  await expect(counts(page).nth(1)).toHaveText('1 problem');
  await expect(callout(page)).toHaveCount(0);
});

test('AC-101: a blocked copy says so and selects the text', async ({
  page,
}) => {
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

test('AC-102, AC-103: the zip holds one folder with a skill agents accept', async ({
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
    'shape-readouts/SKILL.md',
  );
  expect(bytes.toString('utf8')).toMatch(
    /\nname: [a-z0-9-]{1,64}\r?\ndescription: .{1,200}\r?\n---/,
  );
});

const extraWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('AC-105: Tab reaches everything in the editor, in order, with a full ring', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await start(page, GOOD, ['B', 'Problem', 'Team']);
  await need(page).selectOption('Help with something');
  await cell(page, FACT, 2).fill('Changed'); // So that there is no Undo.
  await press(page, 'Add several at once');
  const next = 'Go to fact 2';
  const stops = await unfoldRows(page, [
    'Why only one of them hears about a problem',
    ...[1, 2].flatMap((row) => [
      // The second fact is for the team alone.
      ...['Place', FACT, KIND, WHO, ...(row === 1 ? [SPONSOR] : []), TEAM].map(
        (part) => `${part}, fact ${row}`,
      ),
      `Delete fact ${row}`,
    ]),
    'Add a fact',
    'Add several at once',
    'Paste facts, one per line',
    'Add these facts',
    'Cancel',
    'What you need from the sponsor',
    WHAT,
    BY,
    LINE,
    DATE,
    'The two versions',
    'Copy for the sponsor',
    'Copy for the team',
  ]);
  await expect(page.getByLabel(`${SPONSOR}, fact 2`)).toHaveCount(0);
  await goToTop(page);
  await expectTabOrder(page, [
    ...itemStops(page, 'readout', 'readouts', [
      'MineTell both about the problem',
    ]),
    'Readout title',
    'Export',
    'More for this readout',
    ...stops,
    AGENT_ROW,
    next,
    'Read the guide',
  ]);
  await expectPageEnd(page);
  await expectMenu(page, 'Export', ['Copy as Markdown', 'Download CSV']);
  await expectMenu(page, 'More for this readout', [
    'Duplicate readout',
    'Delete readout',
  ]);
  await showList(page);
  await expectMenu(page, 'More for your readouts', [
    'Import readouts',
    'Download backup',
    'Restore backup',
  ]);
});

test('AC-105: a ready readout is made, moved and copied by keyboard alone', async ({
  page,
}) => {
  await allowCopy(page);
  const { keyboard } = page;
  const go = async (name) => {
    await page.getByRole('button', { name, exact: true }).last().focus();
    await keyboard.press('Enter');
  };
  await titleField(page).focus();
  await keyboard.press('ControlOrMeta+a');
  await keyboard.type('Mine');
  await keyboard.press('Enter');
  await go('Add several at once');
  await keyboard.type('One\nTwo');
  await keyboard.press('Tab');
  await keyboard.press('Enter');
  for (const [row, kind] of [
    [1, 'Goi'],
    [2, 'Pro'],
  ]) {
    await cell(page, FACT, row).focus();
    await keyboard.press('Tab');
    await keyboard.type(kind);
    await keyboard.press('Tab');
    await keyboard.press('Tab');
    await keyboard.type('for them');
    await keyboard.press('Tab');
    await keyboard.type('for us');
  }
  await pick(page, 'Place', 2).focus();
  await keyboard.type('1');
  await keyboard.press('Enter');
  await expect(pick(page, 'Place', 1)).toBeFocused();
  await need(page).focus();
  await keyboard.type('Not');
  await keyboard.press('Tab');
  await keyboard.type('It works');
  await keyboard.press('Tab');
  await keyboard.type('14 May');
  expect(await facts(page)).toEqual([
    ['Two', 'Problem', 'Both', 'for them', 'for us'],
    ['One', 'Going well', 'Both', 'for them', 'for us'],
  ]);
  await expect(callout(page)).toHaveCount(0);
  await go('Copy for the team');
  await expect(status(page)).toContainText('Copied for the team.');
  await go('Delete readout');
  await expect(
    page.getByRole('button', { name: 'Start your first readout' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await keyboard.press('ControlOrMeta+z');
  await expect(cell(page, FACT, 1)).toHaveValue('Two');
});

test('the first screen says what the tool does, and Tab reaches all of it', async ({
  page,
}) => {
  await press(page, 'Delete readout');
  await expectSaved(page, '"readouts":[]');
  await page.evaluate((key) => localStorage.setItem(key, '{'), SAVED);
  await page.reload();
  await expect(alert(page)).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Tell both the same story',
    }),
  ).toBeVisible();
  await expect(
    page.getByText(/^A readout is a short update on your work\./),
  ).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await expect(list(page)).toHaveCount(0);
  await goToTop(page);
  await expectTabOrder(page, [
    ...headerStops(page),
    'Download the saved file',
    'Start again',
    'Start your first readout',
    'See it with sample readouts',
    'Import readouts',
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

test('AC-106: the page does not scroll sideways, and both versions are in view', async ({
  page,
}) => {
  const word = 'x'.repeat(240);
  await rename(page, 'x'.repeat(80));
  await start(page, [word, 'Going well', 'Both', word, `${word.slice(1)}y`]);
  await noProblem(page).fill(word);
  await need(page).selectOption('A decision');
  await field(page, WHAT).fill(word);
  await field(page, BY).fill('x'.repeat(60));
  await field(page, LINE).fill(word);
  await field(page, DATE).fill('x'.repeat(60));
  await openAgent(page);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  for (const reader of ['sponsor', 'team']) {
    const inside = await version(page, reader).evaluate((box) => {
      const { left, right } = box.getBoundingClientRect();
      return (
        left >= 0 &&
        right <= window.innerWidth &&
        box.scrollWidth <= box.clientWidth
      );
    });
    expect(inside).toBe(true);
  }
  const inTable = await table(page)
    .locator('..')
    .evaluate((box) => {
      box.scrollLeft = 1000;
      return {
        scrolled: box.scrollLeft > 0,
        inside: box.getBoundingClientRect().right <= window.innerWidth,
      };
    });
  expect(inTable.inside).toBe(true);
  // What has no room in a row waits until it is unfolded.
  expect(inTable.scrolled).toBe(false);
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

test('a refresh keeps the readout open, and a new visit starts at the list', async ({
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
  const title = heading(page, 'Two versions, one story');
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  const back = page.getByRole('link', {
    name: 'Back to the readout builder',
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
  expect(file.suggestedFilename()).toBe('readout-template.xlsx');
  expect(await readFile(await file.path())).toEqual(
    await readFile('src/tools/readout-builder/template.xlsx'),
  );
});

const NOTE = 'These are sample readouts. Change anything you like.';
const SAMPLE_KEY = 'aw:readout-builder-sample:v1';
const savedSamples = (page) =>
  page.evaluate((key) => localStorage.getItem(key), SAMPLE_KEY);

test('AC-107: the first screen opens the tool with 14 sample readouts', async ({
  page,
}) => {
  await press(page, 'Delete readout');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('link', { name: 'See it with sample readouts' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/sample`);
  await expect(page.getByText(NOTE)).toBeVisible();
  await expect(items(page)).toHaveCount(14);
  const words = await items(page).allTextContents();
  const ready = words.filter((text) => text.endsWith('Ready')).length;
  expect(ready).toBeGreaterThan(0);
  expect(ready).toBeLessThan(14);
  for (let index = 0; index < 14; index += 1) {
    if (index > 0 && isPhone(page)) await showList(page);
    await items(page).nth(index).click();
    await expect(version(page, 'team')).toBeVisible();
    expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  }
});

test('AC-108, AC-109: samples leave my own readouts alone, and I can go back to them', async ({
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
  await press(page, 'Delete readout');
  await expect(items(page)).toHaveCount(13);
  expect(await savedText(page)).toBe(mine);

  await page.getByRole('link', { name: 'Go to your own readouts' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(TOOL);
  await expect(page.getByText(NOTE)).toHaveCount(0);
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['My own']);
  await items(page).click();
  await expect(cell(page, FACT, 1)).toHaveValue('mine');
  expect(await savedText(page)).toBe(mine);
});

test('AC-110: the samples can all be brought back', async ({ page }) => {
  const sample = JSON.parse(
    await readFile('src/tools/readout-builder/sample.json', 'utf8'),
  );
  const one = { readouts: sample.readouts.slice(0, 1), selectedId: null };
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAMPLE_KEY, JSON.stringify(one)],
  );
  await page.goto(`${TOOL}/sample`);
  await items(page).click();
  await press(page, 'Delete readout');
  await press(page, 'Bring back the sample readouts');
  await expect(items(page)).toHaveCount(14);
  await expect(undo(page)).toHaveCount(0);
  await expect(page.getByRole('main')).toBeFocused();
});

// The CSV masker waits for the product owner, see specs/csv-masker.md.
test('AC-111: every tool can be opened, apart from the ones that wait', async ({
  page,
}) => {
  await page.goto('/');
  const main = page.getByRole('main');
  const seen = { links: [], soon: [] };
  for (const { name } of GROUPS) {
    await chooseGroup(page, name);
    const items = main.getByRole('list', { name, exact: true });
    const names = (all) => all.map((one) => one.firstChild.textContent);
    seen.links.push(...(await items.getByRole('link').evaluateAll(names)));
    seen.soon.push(
      ...(await items
        .locator('li > div')
        .filter({ hasText: 'Coming soon' })
        .evaluateAll(names)),
    );
    // On a phone a group is a page of its own.
    await page.goto('/');
  }
  expect(seen.links).toEqual(NAMES);
  expect(seen.soon).toEqual(SOON.map(({ name }) => name));
  await (await toolOnHome(page, 'Readout builder')).click();
  await expect(page).toHaveURL(TOOL);
  await expectItems(page);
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
  await copyFor(page, 'sponsor');
  const csv = await download(page, 'Download CSV');
  await openImport(page);
  await chooseCsv(page, csv.text);
  await press(page, 'Add 14 readouts');
  await expect(titleField(page)).toBeVisible();
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await restoreFile(page, text);
  await press(page, 'Replace my readouts');
  await expect(status(page)).toContainText('Backup restored.');
  await page.waitForLoadState('networkidle');
  expect([...hosts]).toEqual([new URL(baseURL).host]);
});

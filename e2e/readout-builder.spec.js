import { expect, test } from '@playwright/test';

// Every criterion in specs/readout-builder.md. When you write one, change test.fixme to
// test and put what it checks after the number.

const TOOL = '/tools/readout-builder';
const isPhone = (page) => page.viewportSize().width < 700;
const list = (page) => page.getByRole('list', { name: 'Your readouts' });
const items = (page) => list(page).getByRole('button');
const field = (page, name) => page.getByRole('textbox', { name, exact: true });
const titleField = (page) => field(page, 'Readout title');
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) await press(page, 'Back to your readouts');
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
const rows = (page) => table(page).locator('tbody tr');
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
  rows(page).evaluateAll((all) =>
    all.map((row) =>
      [...row.querySelectorAll('textarea, select')]
        .map((one) =>
          one.tagName === 'SELECT' ? one.selectedOptions[0].text : one.value,
        )
        .slice(1),
    ),
  );
const texts = async (page) => (await facts(page)).map(([text]) => text);

const addButton = (page) =>
  page
    .getByRole('region', { name: 'The facts' })
    .getByRole('button', { name: 'Add a fact', exact: true });

async function paste(page, text) {
  await press(page, 'Add several at once');
  const box = field(page, 'Paste facts, one on each line');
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
  // A kind can be changed, and not emptied.
  await pick(page, KIND, 2).selectOption('Problem');
  await expect(pick(page, KIND, 2).locator('option')).toHaveText([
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
  const prompt = 'Not in this version';
  await pick(page, WHO, 1).selectOption('Team only');
  await expect(cell(page, SPONSOR, 1)).toHaveValue('Refunds are late');
  await pick(page, WHO, 1).selectOption('Both');
  expect((await facts(page))[0]).toEqual(PROBLEM);
  await expect(cell(page, SPONSOR, 2)).not.toHaveAttribute(
    'placeholder',
    prompt,
  );
  await pick(page, WHO, 2).selectOption('Team only');
  await expect(cell(page, SPONSOR, 2)).toHaveAttribute('placeholder', prompt);
  await expect(cell(page, TEAM, 2)).not.toHaveAttribute('placeholder', prompt);
  await pick(page, WHO, 2).selectOption('Sponsor only');
  await expect(cell(page, TEAM, 2)).toHaveAttribute('placeholder', prompt);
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
      'A readout holds 30 facts at most. Split it into two readouts.',
    ),
  ).toBeVisible();
  // So that the message with Undo is not over the box.
  await cell(page, FACT, 1).fill('Fact zero');
  const box = await paste(page, 'One more');
  await expect(alert(page)).toHaveText(
    'That would make 31 facts. The most is 30. Nothing was added.',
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
    "Finishes the words 'needed by', such as '20 May' or 'the end of the month'.",
  );
});

test('AC-19: what I typed about a decision comes back', async ({ page }) => {
  await need(page).selectOption('A decision');
  await field(page, WHAT).fill('Choose a store');
  await field(page, BY).fill('20 May');
  await need(page).selectOption('Nothing right now');
  await expect(field(page, WHAT)).toHaveCount(0);
  await expect(field(page, BY)).toHaveCount(0);
  await need(page).selectOption('A decision');
  await expect(field(page, WHAT)).toHaveValue('Choose a store');
  await expect(field(page, BY)).toHaveValue('20 May');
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
  await field(page, BY).fill('20 May');
  await field(page, LINE).fill('Returns work in three stores');
  await field(page, DATE).fill('14 May 2027');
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
      'Nothing here is a problem. What would you not like to be asked about? If there is really nothing, say why.',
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

// Given a version, when I copy it and count the words, then the number is the one in the bottom bar.
test.fixme('AC-40: to write', async () => {});

// Given a Ready readout, then both versions show the same title, date and bottom line.
test.fixme('AC-41: to write', async () => {});

// Given a fact for both, then the sponsor's version says what it means first and then the fact, and the team's version says the fact first and then what it means for them.
test.fixme('AC-42: to write', async () => {});

// Given a fact for the team only, then the sponsor's version has neither the fact nor its meanings. Given one for the sponsor only, then the same goes for the team's version.
test.fixme('AC-43: to write', async () => {});

// Given both reasons are filled in, then neither version shows them.
test.fixme('AC-44: to write', async () => {});

// Given facts of all three kinds, with a problem last in the table, then both versions start with "Problems", then "Going well", then "Worth knowing".
test.fixme('AC-45: to write', async () => {});

// Given no fact that is going well, then that heading is left out.
test.fixme('AC-46: to write', async () => {});

// Given a decision with a date, then the sponsor's version asks for it above the facts, and the team's version says under the facts that it was asked for.
test.fixme('AC-47: to write', async () => {});

// Given "Nothing right now", then the sponsor's version says so and the team's version says nothing about it, also when a decision was typed before.
test.fixme('AC-48: to write', async () => {});

// Given help with a date, then the sponsor's version says "Help needed by" and the team's says that help was asked for.
test.fixme('AC-49: to write', async () => {});

// Given a decision without a date, then neither version says "by". Given one without its words, then the copied texts have no line for it.
test.fixme('AC-50: to write', async () => {});

// Given "By 20 May." as the date, then both versions say "by 20 May:".
test.fixme('AC-51: to write', async () => {});

// Given a fact that ends with a period, one that ends with a question mark and one without either, then each ends with one mark.
test.fixme('AC-52: to write', async () => {});

// Given a fact without a kind or a meaning, then it is under "No kind yet", and what is missing says "Not given yet".
test.fixme('AC-53: to write', async () => {});

// Given both versions, when I change a fact, then both follow without another click.
test.fixme('AC-54: to write', async () => {});

// Given a readout, when I choose "Copy for the sponsor", then the clipboard holds the sponsor's version as plain text without Markdown marks, and a confirmation appears. The same goes for the team.
test.fixme('AC-55: to write', async () => {});

// Given a readout with team-only facts, meanings for the team and both reasons, when I copy for the sponsor, then none of them is in the text. The same goes the other way around.
test.fixme('AC-56: to write', async () => {});

// Given an unfinished readout, when I copy a version, then what is missing is left out with its label, and "Not given yet" and "No kind yet" are nowhere in the text.
test.fixme('AC-57: to write', async () => {});

// Given an untitled readout with one good fact without a kind and one meaning without a fact, when I copy a version, then it has no title and not that meaning, and the good fact is under "Other facts".
test.fixme('AC-58: to write', async () => {});

// Given a version without a fact that has words, then its copy button is not available and a line says why.
test.fixme('AC-59: to write', async () => {});

// Given a fact of 240 characters without a space, then all of it is inside both versions.
test.fixme('AC-60: to write', async () => {});

// Given I have filled in a readout, when I refresh the page after one second, then everything is still there and the same readout is open.
test.fixme('AC-61: to write', async () => {});

// Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
test.fixme('AC-62: to write', async () => {});

// Given a readout, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it. The same goes for a fact.
test.fixme('AC-63: to write', async () => {});

// Given I have deleted a fact from a readout of 30, when I add another one, then Undo is no longer offered.
test.fixme('AC-64: to write', async () => {});

// Given a readout, when I duplicate it, then "Copy of" it is at the top with everything except the two reasons, and changing the copy leaves the first as it was.
test.fixme('AC-65: to write', async () => {});

// Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
test.fixme('AC-66: to write', async () => {});

// Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.
test.fixme('AC-67: to write', async () => {});

// Given a Ready readout, when I choose "Copy as Markdown", then the clipboard holds the title, every part and every fact with both meanings, and a confirmation appears.
test.fixme('AC-68: to write', async () => {});

// Given an unfinished readout with hidden parts, when I copy it as Markdown, then the empty parts are left out and the hidden ones are there.
test.fixme('AC-69: to write', async () => {});

// Given three readouts, one of them without facts, when I download CSV, then it has one row per fact and one for the readout without facts, and opens in Excel with the columns in the listed order.
test.fixme('AC-70: to write', async () => {});

// Given text containing a comma and a double quote, when I download CSV, then that cell is intact when opened in Excel.
test.fixme('AC-71: to write', async () => {});

// Given existing readouts, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
test.fixme('AC-72: to write', async () => {});

// Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.
test.fixme('AC-73: to write', async () => {});

// Given a CSV downloaded from this tool, when I import it into an empty tool, then every readout matches the original, including hidden parts, both reasons, commas, quotes, text that starts with "=", and two facts with the same words.
test.fixme('AC-74: to write', async () => {});

// Given "As of" is "14 May", "By when?" is "5/20" and a fact is "007", when I download CSV, save it in Excel and import it, then they are unchanged.
test.fixme('AC-75: to write', async () => {});

// Given a readout without facts, and one with a fact without words between two others, when I export them as CSV or Markdown and import that, then both come back the same.
test.fixme('AC-76: to write', async () => {});

// Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that readout, and adding it gives the same parts and facts in the same order.
test.fixme('AC-77: to write', async () => {});

// Given a fact that contains "Kind:" and ends with a period, when I copy the readout as Markdown and import it, then it comes back unchanged.
test.fixme('AC-78: to write', async () => {});

// Given a CSV with only the columns readout and fact, when I import it, then neighboring rows with the same title are one readout, and its facts go to both and have no kind.
test.fixme('AC-79: to write', async () => {});

// Given a CSV with the bottom line on the first row of a readout only, when I import it, then it is one readout with that bottom line.
test.fixme('AC-80: to write', async () => {});

// Given "PROBLEM", "team" and "decision" in their columns, when I import the CSV, then the fact is a problem for the team only and a decision is needed.
test.fixme('AC-81: to write', async () => {});

// Given a CSV with the kind "Risk", then that readout is left out, with the row number and the words it can be.
test.fixme('AC-82: to write', async () => {});

// Given two rows with the same readout number but another title or another bottom line, then that readout is left out with the reason.
test.fixme('AC-83: to write', async () => {});

// Given two neighboring rows with the same title, no readout number and different bottom lines, then that readout is left out with the reason.
test.fixme('AC-84: to write', async () => {});

// Given I have two readouts, when I import three more, then I have five and the first two are unchanged.
test.fixme('AC-85: to write', async () => {});

// Given the preview is open, when I cancel, then nothing is added.
test.fixme('AC-86: to write', async () => {});

// Given a CSV with no "fact" column, when I choose it, then nothing is added and the message names the missing column.
test.fixme('AC-87: to write', async () => {});

// Given a file with one good readout and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
test.fixme('AC-88: to write', async () => {});

// Given a CSV with a readout of 31 facts, or with text after the last column, then that readout is left out with the reason. Given text under a column with no heading, then the preview says that text will not be imported.
test.fixme('AC-89: to write', async () => {});

// Given a CSV saved by Excel, with columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
test.fixme('AC-90: to write', async () => {});

// Given pasted text with a note after the facts, when I preview it, then the note is named and is not in any field.
test.fixme('AC-91: to write', async () => {});

// Given the copied text of one version, when I paste it into Import, then nothing is added and a message says why.
test.fixme('AC-92: to write', async () => {});

// Given a CSV with a column it does not know, then the preview names it. Given a file over 1 MB, then it is refused.
test.fixme('AC-93: to write', async () => {});

// Given a pasted readout with two lines for "Bottom line", then it is left out with the reason.
test.fixme('AC-94: to write', async () => {});

// Given I have just imported three readouts, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
test.fixme('AC-95: to write', async () => {});

// Given I have just imported three readouts and changed one, then Undo is no longer offered.
test.fixme('AC-96: to write', async () => {});

// Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
test.fixme('AC-97: to write', async () => {});

// Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
test.fixme('AC-98: to write', async () => {});

// Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready readout with no errors and at least one problem.
test.fixme('AC-99: to write', async () => {});

// Given `SKILL.md`, then it says to use roles, never to invent a fact, a number, a date, a need or a reason, never to make a problem sound smaller for one of the two, to ask what is going wrong if there is no problem, to leave a suggested meaning out of the readout and put it under "Please confirm", and to ask for notes without names.
test.fixme('AC-100: to write', async () => {});

// Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
test.fixme('AC-101: to write', async () => {});

// Given the row is open, when I choose "Download skill", then I get `shape-readouts.zip`, and unzipping it on Windows and Mac gives `shape-readouts/SKILL.md`.
test.fixme('AC-102: to write', async () => {});

// Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
test.fixme('AC-103: to write', async () => {});

// Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.
test.fixme('AC-104: to write', async () => {});

// Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button, and move a fact.
test.fixme('AC-105: to write', async () => {});

// Given a screen 390px wide, when I open a readout, then the page does not scroll sideways, the facts scroll inside their own box, and both versions are in view without scrolling sideways.
test.fixme('AC-106: to write', async () => {});

// Given no readouts, when I choose "See it with sample readouts", then the tool opens with 14 sample readouts, some "Ready" and some not. Every status, every kind of fact and every kind of need is there, both reasons are used, and one readout has ten or more facts.
test.fixme('AC-107: to write', async () => {});

// Given I have readouts of my own, when I change or delete a sample, then my own readouts are unchanged.
test.fixme('AC-108: to write', async () => {});

// Given the page with samples is open, when I choose "Go to your own readouts", then I see my own readouts as I left them.
test.fixme('AC-109: to write', async () => {});

// Given I have deleted every sample, when I choose "Bring back the sample readouts", then all 14 are back.
test.fixme('AC-110: to write', async () => {});

// Given the home page and the tool list, then all nine tools can be opened and none says "Coming soon".
test.fixme('AC-111: to write', async () => {});

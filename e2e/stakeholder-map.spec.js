import { expect, test } from '@playwright/test';

// Every criterion in specs/stakeholder-map.md. When you write one, change test.fixme to
// test and put what it checks after the number.

const TOOL = '/tools/stakeholder-map';
const isPhone = (page) => page.viewportSize().width < 700;
const list = (page) => page.getByRole('list', { name: 'Your maps' });
const items = (page) => list(page).getByRole('button');
const field = (page, name) => page.getByRole('textbox', { name, exact: true });
const titleField = (page) => field(page, 'Map title');
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) await press(page, 'Back to your maps');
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
  table(page)
    .locator('tbody tr')
    .evaluateAll((rows) =>
      rows.map((row) =>
        [...row.querySelectorAll('textarea, select')].map((one) =>
          one.tagName === 'SELECT' ? one.selectedOptions[0].text : one.value,
        ),
      ),
    );
const names = async (page) => (await people(page)).map(([name]) => name);

const addButton = (page) =>
  page
    .getByRole('region', { name: 'People' })
    .getByRole('button', { name: 'Add a person', exact: true });

async function paste(page, text) {
  await press(page, 'Add several at once');
  const box = field(page, 'Paste people, one on each line');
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
  const offered = (label) =>
    pick(page, label, 2).locator('option').allTextContents();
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
  await expect(table(page).locator('tbody tr')).toHaveCount(200);
  const box = await paste(page, 'One more');
  await expect(alert(page)).toHaveText(
    'That would make 201 people. The most is 200. Nothing was added.',
  );
  await expect(box).toHaveValue('One more');
  await expect(table(page).locator('tbody tr')).toHaveCount(200);
});

test('AC-9: a full map takes no new person, and says why', async ({ page }) => {
  await paste(page, crowd(200));
  await expect(addButton(page)).toBeDisabled();
  await expect(
    page.getByText('A map has 200 people at most, and this one is full.'),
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

// Given four people with each combination of influence and interest, then each one is in the group of R4.
test.fixme('AC-12: to write', async () => {});

// Given a person in "Monitor", when I change their influence to High, then they are in "Keep satisfied", and the order of the list is the same.
test.fixme('AC-13: to write', async () => {});

// Given a person with an influence but no interest, then they are under the grid after "Not placed yet:", and in none of the groups.
test.fixme('AC-14: to write', async () => {});

// Given a person with a belief, when I set the result to "Was wrong", then the grid says so under their name.
test.fixme('AC-15: to write', async () => {});

// Given a group without people, then it says "Nobody".
test.fixme('AC-16: to write', async () => {});

// Given no people, then the status is "No people yet". Given one named person, then it is "Add another person".
test.fixme('AC-17: to write', async () => {});

// Given a person without a name, then the status is "Finish the people" and the callout names their place in the list.
test.fixme('AC-18: to write', async () => {});

// Given a person without an interest, then the status is "Place every person" and the callout goes to that field.
test.fixme('AC-19: to write', async () => {});

// Given everyone is placed and nobody is in "Keep informed", then the status is "Ask who has no say" and the field for the reason is shown.
test.fixme('AC-20: to write', async () => {});

// Given nobody is in "Keep informed" and nothing else is missing, when I fill in why, then the status is "Ready".
test.fixme('AC-21: to write', async () => {});

// Given a reason for nobody to keep informed, when I add someone to that group and take them out again, then the reason is still there.
test.fixme('AC-22: to write', async () => {});

// Given a person with high influence and no belief, then the status is "Say what you believe", for "Manage closely" and for "Keep satisfied".
test.fixme('AC-23: to write', async () => {});

// Given a person with low influence and no belief, test, result or finding, then nothing is missing for them.
test.fixme('AC-24: to write', async () => {});

// Given a person with low influence who has a test but no belief, then the status is "Say what you believe".
test.fixme('AC-25: to write', async () => {});

// Given a belief without a test, also for a person with low influence, then the status is "Say how to test it".
test.fixme('AC-26: to write', async () => {});

// Given a result without what was found, or the other way around, for each of the three results, then the status is "Finish the results" and the callout goes to the empty one.
test.fixme('AC-27: to write', async () => {});

// Given a map with nothing missing and nothing tested, then the status is "Ready" and no callout is shown.
test.fixme('AC-28: to write', async () => {});

// Given a belief that is only spaces, then it counts as empty.
test.fixme('AC-29: to write', async () => {});

// Given a map with two beliefs, when I give one a result, then the count of tested beliefs goes up by one and the count of beliefs stays the same.
test.fixme('AC-30: to write', async () => {});

// Given a belief with the result "Can't tell yet" and what was found, then nothing is missing for that person, and it does not count as tested.
test.fixme('AC-31: to write', async () => {});

// Given a map with two people who have gaps, when I complete one of them, then the count of gaps goes down by one.
test.fixme('AC-32: to write', async () => {});

// Given two people who are not placed, then there are two gaps, and the question about who has no say is not one of them.
test.fixme('AC-33: to write', async () => {});

// Given a person without an influence and an interest, then the callout asks about influence first.
test.fixme('AC-34: to write', async () => {});

// Given a belief with a result, when I change the belief, then the result is still there and a message offers to clear it.
test.fixme('AC-35: to write', async () => {});

// Given that message, when I choose "Clear the result" and then Undo, then the result and what was found are back.
test.fixme('AC-36: to write', async () => {});

// Given that message, when I choose "Keep the result", then the message is gone, and the result and what was found are unchanged.
test.fixme('AC-37: to write', async () => {});

// Given I have typed people and beliefs, when I refresh the page after one second, then they are still there and the same map is open.
test.fixme('AC-38: to write', async () => {});

// Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
test.fixme('AC-39: to write', async () => {});

// Given a map, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
test.fixme('AC-40: to write', async () => {});

// Given a person between two others, when I delete them and choose Undo, then they return between them with everything about them.
test.fixme('AC-41: to write', async () => {});

// Given a map, when I duplicate it, then "Copy of" it is at the top with the same people, and changing the copy leaves the first as it was.
test.fixme('AC-42: to write', async () => {});

// Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
test.fixme('AC-43: to write', async () => {});

// Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.
test.fixme('AC-44: to write', async () => {});

// Given a map, when I choose "Copy as Markdown", then the clipboard holds the title, every person with everything about them, and the groups, and a confirmation appears.
test.fixme('AC-45: to write', async () => {});

// Given people with beliefs, tests, results and findings, when I choose "Copy the map", then the clipboard holds the groups, the people and what to do, and none of those.
test.fixme('AC-46: to write', async () => {});

// Given people who are not placed or have no name, and an empty group, when I choose "Copy the map", then those people are in it, last or by their place in the list, and the empty group is not.
test.fixme('AC-47: to write', async () => {});

// Given a map, when I choose "Copy the map" and paste into Excel, then every row and column is in its own cell.
test.fixme('AC-48: to write', async () => {});

// Given three maps, when I download CSV, then it has one row per person and opens in Excel with the columns in the listed order.
test.fixme('AC-49: to write', async () => {});

// Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
test.fixme('AC-50: to write', async () => {});

// Given existing maps, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
test.fixme('AC-51: to write', async () => {});

// Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.
test.fixme('AC-52: to write', async () => {});

// Given a CSV downloaded from this tool, when I import it into an empty tool, then every map matches the original, including commas, quotes, line breaks, text that starts with "=", and two maps with the same words.
test.fixme('AC-53: to write', async () => {});

// Given a person called "mar2" and a finding "DEC-1", when I download CSV, save it in Excel and import it, then they are unchanged.
test.fixme('AC-54: to write', async () => {});

// Given a map with no people, and one with an empty person between two others, when I download CSV and import it, then both come back the same.
test.fixme('AC-55: to write', async () => {});

// Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that map, and adding it gives the same people with everything about them, and the reason for nobody to keep informed, also when that field was hidden.
test.fixme('AC-56: to write', async () => {});

// Given a belief that contains "Test:" and ends with a period, when I copy it as Markdown and import it, then it comes back unchanged.
test.fixme('AC-57: to write', async () => {});

// Given I have two maps, when I import three more, then I have five and the first two are unchanged.
test.fixme('AC-58: to write', async () => {});

// Given the preview is open, when I cancel, then nothing is added.
test.fixme('AC-59: to write', async () => {});

// Given a CSV with no "person" column, when I choose it, then nothing is added and the message names the missing column.
test.fixme('AC-60: to write', async () => {});

// Given a file with one good map and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
test.fixme('AC-61: to write', async () => {});

// Given a CSV with the interest "Medium", then that map is left out, with the row number and the words it can be.
test.fixme('AC-62: to write', async () => {});

// Given two rows with the same map number but another title, or another reason for nobody to keep informed, then that map is left out with the reason.
test.fixme('AC-63: to write', async () => {});

// Given a CSV with a map of 201 people, or with text after the last column, then that map is left out with the reason.
test.fixme('AC-64: to write', async () => {});

// Given a CSV saved by Excel, with columns in a different order, then it imports correctly.
test.fixme('AC-65: to write', async () => {});

// Given a CSV with text under a column with no heading, when I choose it, then the preview says that text will not be imported.
test.fixme('AC-66: to write', async () => {});

// Given pasted text with a note after the people, when I preview it, then the note is named and is not in any field.
test.fixme('AC-67: to write', async () => {});

// Given I have just imported three maps, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
test.fixme('AC-68: to write', async () => {});

// Given I have just imported three maps and changed one, then Undo is no longer offered.
test.fixme('AC-69: to write', async () => {});

// Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
test.fixme('AC-70: to write', async () => {});

// Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
test.fixme('AC-71: to write', async () => {});

// Given the example inside `SKILL.md`, when it goes through the import code, then it gives one map with no errors, and its groups are the ones the example shows.
test.fixme('AC-72: to write', async () => {});

// Given `SKILL.md`, then it says to use roles, to leave out character, health and private life, never to invent a person, a belief or a result, and to ask for notes without names.
test.fixme('AC-73: to write', async () => {});

// Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
test.fixme('AC-74: to write', async () => {});

// Given the row is open, when I choose "Download skill", then I get `map-stakeholders.zip`, and unzipping it on Windows and Mac gives `map-stakeholders/SKILL.md`.
test.fixme('AC-75: to write', async () => {});

// Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
test.fixme('AC-76: to write', async () => {});

// Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.
test.fixme('AC-77: to write', async () => {});

// Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
test.fixme('AC-78: to write', async () => {});

// Given a screen 390px wide, when I open a map, then the page does not scroll sideways, the people scroll inside their own box, and the four groups are under each other.
test.fixme('AC-79: to write', async () => {});

// Given no maps, when I choose "See it with sample maps", then the tool opens with 12 sample maps, some "Ready" and some not. Every status, every group and every result is there, and every person is a role or a group.
test.fixme('AC-80: to write', async () => {});

// Given I have maps of my own, when I change or delete a sample, then my own maps are unchanged.
test.fixme('AC-81: to write', async () => {});

// Given the page with samples is open, when I choose "Go to your own maps", then I see my own maps as I left them.
test.fixme('AC-82: to write', async () => {});

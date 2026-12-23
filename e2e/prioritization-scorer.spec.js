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

// Given reach 1200, impact 2, confidence 80% and effort 3, then the score is 640.0 and How says "1200 x 2 x 80% / 3".
test.fixme('AC-16: to write', async () => {});

// Given value 8, urgency 5, risk 1 and job size 3, then the score is 4.7 and How says "(8 + 5 + 1) / 3".
test.fixme('AC-17: to write', async () => {});

// Given three scored options, when I change a score so that the last one is now the highest, then it has rank 1, and the options above keep the order I typed them in.
test.fixme('AC-18: to write', async () => {});

// Given four options where the second and third have exactly equal scores, then the ranks are 1, 2, 2 and 4.
test.fixme('AC-19: to write', async () => {});

// Given two options whose scores look the same when rounded but are not equal, then they have different ranks.
test.fixme('AC-20: to write', async () => {});

// Given reach 0.1 x impact 3 for one option and reach 0.3 x impact 1 for another, with everything else the same, then they share a rank.
test.fixme('AC-21: to write', async () => {});

// Given an option with no effort, then it comes last without a rank, and How says "Effort is missing".
test.fixme('AC-22: to write', async () => {});

// Given an effort of 0, then there is no score, the status is "Fix a number", and the callout says the effort has to be more than 0.
test.fixme('AC-23: to write', async () => {});

// Given a reach of "1,000", then the callout says to type numbers without commas, and what I typed stays.
test.fixme('AC-24: to write', async () => {});

// Given an effort of "lots", "-1", "1.234" or 1000000001, then there is no score and the status is "Fix a number". Given 1000000000 or 1.25, then there is a score.
test.fixme('AC-25: to write', async () => {});

// Given a reach of 0, then it is accepted and the score is 0.
test.fixme('AC-26: to write', async () => {});

// Given a score above 0 that is less than 0.005, then it shows as "under 0.01".
test.fixme('AC-27: to write', async () => {});

// Given no options, then the status is "No options yet". Given one named option, then it is "Add another option".
test.fixme('AC-28: to write', async () => {});

// Given an option without a name, then the status is "Finish the options" and the callout names its number.
test.fixme('AC-29: to write', async () => {});

// Given two options and one of them misses a score, then the status is "Score every option" and the callout goes to that field.
test.fixme('AC-30: to write', async () => {});

// Given every RICE score is filled but not what reach counts, then the status is "Say what reach counts".
test.fixme('AC-31: to write', async () => {});

// Given WSJF where no option has a 1 for urgency, then the status is "Start each score at 1" and the callout asks about urgency.
test.fixme('AC-32: to write', async () => {});

// Given Must, Should and Could with efforts 6, 2 and 2, then the line says "Must 60%, Should 20%, Could 20%." and the status is not "Too many Musts".
test.fixme('AC-33: to write', async () => {});

// Given the Musts take 60.1% of the effort, then the status is "Too many Musts" and the callout and the line above the table both say 61%.
test.fixme('AC-34: to write', async () => {});

// Given the Musts take more than 60% and every option has a reason, when I fill in "Why more than 60%", then the status is "Ready".
test.fixme('AC-35: to write', async () => {});

// Given an option in "Won't this time" with no effort, then no score is missing. Given one with an effort of 5 or "lots", then the shares do not change and no number has to be fixed.
test.fixme('AC-36: to write', async () => {});

// Given every option is in "Won't this time", then the status is "Everything is left out" and no totals are shown.
test.fixme('AC-37: to write', async () => {});

// Given a Must with effort 6 and a Should with none, then the status is "Score every option" and no shares are shown.
test.fixme('AC-38: to write', async () => {});

// Given MoSCoW, when I look at the order, then the options are by group, Must first, and in the order of the list inside each group.
test.fixme('AC-39: to write', async () => {});

// Given a MoSCoW option without a group, then it comes last and says "No group yet".
test.fixme('AC-40: to write', async () => {});

// Given everything is scored but one option has no reason, then the status is "Score with no reason" and the callout names that option.
test.fixme('AC-41: to write', async () => {});

// Given a ranking with nothing missing, then the status is "Ready" and no callout is shown, for each of the three methods.
test.fixme('AC-42: to write', async () => {});

// Given a ranking with two options, when I add one without scores, then the counts for options and gaps go up by one and the count of scored options stays the same.
test.fixme('AC-43: to write', async () => {});

// Given I have typed options and scores, when I refresh the page after one second, then they are still there and the same ranking is open.
test.fixme('AC-44: to write', async () => {});

// Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
test.fixme('AC-45: to write', async () => {});

// Given a ranking, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
test.fixme('AC-46: to write', async () => {});

// Given an option between two others, when I delete it and choose Undo, then it returns between them with its scores.
test.fixme('AC-47: to write', async () => {});

// Given a ranking, when I duplicate it, then "Copy of" it is at the top with the same options, and changing the copy leaves the first as it was.
test.fixme('AC-48: to write', async () => {});

// Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
test.fixme('AC-49: to write', async () => {});

// Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.
test.fixme('AC-50: to write', async () => {});

// Given a RICE ranking, when I choose "Copy as Markdown", then the clipboard holds the title, the method, what reach counts, every option and the order, and a confirmation appears.
test.fixme('AC-51: to write', async () => {});

// Given a ranking, when I choose "Copy ranked list" and paste into Excel, then every row and column is in its own cell, in the order on screen, and the scores are numbers.
test.fixme('AC-52: to write', async () => {});

// Given three rankings, one for each method, when I download CSV, then it has one row per option and opens in Excel with the columns in the listed order.
test.fixme('AC-53: to write', async () => {});

// Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
test.fixme('AC-54: to write', async () => {});

// Given existing rankings, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
test.fixme('AC-55: to write', async () => {});

// Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.
test.fixme('AC-56: to write', async () => {});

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

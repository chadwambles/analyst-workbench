import { expect, test } from '@playwright/test';

// Every criterion in specs/traceability-matrix.md. When you write one, change test.fixme to
// test and put what it checks after the number.

const TOOL = '/tools/traceability-matrix';
const isPhone = (page) => page.viewportSize().width < 700;
const list = (page) => page.getByRole('list', { name: 'Your matrices' });
const titleField = (page) =>
  page.getByRole('textbox', { name: 'Matrix title' });
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) await press(page, 'Back to your matrices');
  await expect(list(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto(TOOL);
  await press(page, 'Start your first matrix');
  await expect(titleField(page)).toBeVisible();
});

test('AC-1: the first matrix is created, selected and open', async ({
  page,
}) => {
  await expect(titleField(page)).toHaveValue('Untitled matrix');
  // On a phone focus lands on the editor, so its keyboard does not pop up.
  await expect(
    isPhone(page)
      ? page.getByRole('region', { name: 'Editor' })
      : titleField(page),
  ).toBeFocused();
  await showList(page);
  const items = list(page).getByRole('button');
  await expect(items).toHaveText(['Untitled matrixNo requirements yet']);
  await expect(items).toHaveAttribute('aria-current', 'true');
});

test('AC-2: only the title of the open matrix changes', async ({ page }) => {
  await titleField(page).fill('First');
  await showList(page);
  await press(page, 'New matrix');
  await titleField(page).fill('Second');
  await titleField(page).fill('Renamed');
  await showList(page);
  const items = list(page).getByRole('button');
  await expect(items).toHaveText([/^Renamed/, /^First/]);
  await items.last().press('Enter');
  await expect(titleField(page)).toHaveValue('First');
  // Also when it is not the one on top.
  await titleField(page).fill('Changed');
  await showList(page);
  await expect(items).toHaveText([/^Renamed/, /^Changed/]);
});

test('AC-3: a title stops at 80 characters', async ({ page }) => {
  const full = 'x'.repeat(80);
  await titleField(page).fill(full);
  await titleField(page).press('End');
  await titleField(page).pressSequentially('y');
  await expect(titleField(page)).toHaveValue(full);
});

test('clearing the title brings "Untitled matrix" back', async ({ page }) => {
  await titleField(page).fill('Mine');
  await titleField(page).fill('');
  await titleField(page).press('Enter');
  await expect(titleField(page)).toHaveValue('Untitled matrix');
});

const table = (page, name) => page.getByRole('table', { name, exact: true });
const cell = (page, name) => page.getByRole('textbox', { name, exact: true });
const values = (page, name, column) =>
  table(page, name)
    .getByRole('textbox', { name: new RegExp(`^${column},`) })
    .evaluateAll((fields) => fields.map(({ value }) => value));
const references = (page, name) => values(page, name, 'Reference');
const undo = (page) => page.getByRole('button', { name: 'Undo', exact: true });
const status = (page) => page.getByRole('status');
const alert = (page) => page.getByRole('alert');

const EXTRA = {
  requirement: ['Requirement', 'Left out because', 'Requirements'],
  story: ['Story', 'For requirement', 'Stories'],
  test: ['Test', 'Checks', 'Tests'],
};

// Adds a row at the end of its list, by the buttons a visitor has.
async function add(page, kind, text = '', extra = '') {
  // The callout may offer the same.
  await page
    .getByRole('region', { name: EXTRA[kind][2], exact: true })
    .getByRole('button', { name: `Add a ${kind}`, exact: true })
    .click();
  const [label, extraLabel] = EXTRA[kind];
  const last = (name) =>
    page
      .getByRole('textbox', { name: new RegExp(`^${name}, ${kind} `) })
      .last();
  await expect(last(label)).toBeFocused();
  if (text) await last(label).fill(text);
  if (extra) await last(extraLabel).fill(extra);
}

async function changeReference(page, row, text) {
  await cell(page, `Reference, ${row}`).fill(text);
  await cell(page, `Reference, ${row}`).press('Enter');
}

async function paste(page, items, text) {
  await press(page, `Add several ${items} at once`);
  const box = page.getByRole('textbox', {
    name: `Paste ${items}, one on each line`,
  });
  await expect(box).toBeFocused();
  await box.fill(text);
  await press(page, `Add these ${items}`);
  return box;
}

test('AC-4: new rows get R1, R2, S1 and T1', async ({ page }) => {
  await add(page, 'requirement');
  await add(page, 'requirement');
  await add(page, 'story');
  await add(page, 'test');
  expect(await references(page, 'Requirements')).toEqual(['R1', 'R2']);
  expect(await references(page, 'Stories')).toEqual(['S1']);
  expect(await references(page, 'Tests')).toEqual(['T1']);
});

test('AC-5: links follow a changed reference', async ({ page }) => {
  await add(page, 'requirement', 'one');
  await add(page, 'story', 'one', 'r1');
  await add(page, 'test', 'one', 'S1, R1');
  await cell(page, 'Reference, requirement 1').fill('REQ-014');
  // Nothing changes until the field is left.
  expect(await values(page, 'Stories', 'For requirement')).toEqual(['r1']);
  await cell(page, 'Reference, requirement 1').press('Tab');
  expect(await values(page, 'Stories', 'For requirement')).toEqual(['REQ-014']);
  expect(await values(page, 'Tests', 'Checks')).toEqual(['S1, REQ-014']);
  await showList(page);
  await expect(list(page).getByRole('button')).toContainText('Ready');
});

test('AC-6: a reference that is already used is refused', async ({ page }) => {
  await add(page, 'requirement');
  await add(page, 'requirement');
  await changeReference(page, 'requirement 2', 'r1');
  expect(await references(page, 'Requirements')).toEqual(['R1', 'R2']);
  await expect(status(page)).toHaveText(
    'R1 is already used, so it is still R2.',
  );
  await changeReference(page, 'requirement 2', 'R5');
  await expect(status(page)).toHaveText('');
});

test('AC-7: an empty reference, or two in one, is refused', async ({
  page,
}) => {
  await add(page, 'requirement');
  await changeReference(page, 'requirement 1', '');
  expect(await references(page, 'Requirements')).toEqual(['R1']);
  await expect(status(page)).toContainText("can't be empty");
  await changeReference(page, 'requirement 1', 'R1, R2');
  expect(await references(page, 'Requirements')).toEqual(['R1']);
  await expect(status(page)).toContainText('comma or semicolon');
});

test('Escape keeps the old reference, and it stops at 20 characters', async ({
  page,
}) => {
  await add(page, 'requirement');
  const reference = cell(page, 'Reference, requirement 1');
  await reference.fill('other');
  await reference.press('Escape');
  await expect(reference).toHaveValue('R1');
  await reference.fill('x'.repeat(20));
  await reference.press('End');
  await reference.pressSequentially('y');
  await reference.press('Enter');
  expect(await references(page, 'Requirements')).toEqual(['x'.repeat(20)]);
});

test('a refused reference does not make the next press miss', async ({
  page,
}) => {
  await add(page, 'requirement');
  await cell(page, 'Reference, requirement 1').fill('');
  await press(page, 'Add a story');
  await expect(status(page)).toContainText("can't be empty");
  expect(await references(page, 'Stories')).toEqual(['S1']);
});

test('AC-8: a new row does not take over the links of a deleted one', async ({
  page,
}) => {
  for (let i = 0; i < 3; i += 1) await add(page, 'requirement', 'one');
  await add(page, 'story', 'one', 'R3');
  await press(page, 'Delete requirement 3');
  await press(page, 'Delete story 1'); // Ends the Undo of the requirement.
  await undo(page).click();
  await add(page, 'requirement');
  expect(await references(page, 'Requirements')).toEqual(['R1', 'R2', 'R4']);
  expect(await values(page, 'Stories', 'For requirement')).toEqual(['R3']);
});

test('AC-9: a pasted list becomes requirements in order', async ({ page }) => {
  await add(page, 'requirement', 'Mine');
  await paste(page, 'requirements', 'First\n- Second\n\nThird\n');
  expect(await references(page, 'Requirements')).toEqual([
    'R1',
    'R2',
    'R3',
    'R4',
  ]);
  expect(await values(page, 'Requirements', 'Requirement')).toEqual([
    'Mine',
    'First',
    'Second',
    'Third',
  ]);
  const button = 'Add several requirements at once';
  await expect(page.getByRole('button', { name: button })).toBeFocused();
});

test('AC-10: rows copied from Excel keep their reference and links', async ({
  page,
}) => {
  const text = 'US-1\tSign in\tR1\r\nUS-2\t"Sign\nout"\t"R1\nR2"\r\n';
  await paste(page, 'stories', text);
  expect(await references(page, 'Stories')).toEqual(['US-1', 'US-2']);
  expect(await values(page, 'Stories', 'Story')).toEqual([
    'Sign in',
    'Sign out',
  ]);
  expect(await values(page, 'Stories', 'For requirement')).toEqual([
    'R1',
    'R1, R2',
  ]);
});

test('AC-11: one line that cannot be used adds nothing', async ({ page }) => {
  await add(page, 'requirement');
  const text = 'New one\nR1\tTaken';
  const box = await paste(page, 'requirements', text);
  await expect(alert(page)).toHaveText(
    'Line 2: R1 is already used. Nothing was added.',
  );
  await expect(box).toHaveValue(text);
  expect(await references(page, 'Requirements')).toEqual(['R1']);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(box).toHaveCount(0);
});

test('text to paste stays when I look at another matrix', async ({ page }) => {
  await press(page, 'Add several stories at once');
  const box = page.getByRole('textbox', { name: /^Paste stories/ });
  await box.fill('Not added yet');
  await press(page, 'Add several stories at once');
  await expect(box).toBeFocused();
  await showList(page);
  await press(page, 'New matrix');
  await expect(box).toHaveCount(0);
  await showList(page);
  await list(page).getByRole('button').last().click();
  await expect(box).toHaveValue('Not added yet');
});

test('AC-12: Undo takes back everything that was pasted', async ({ page }) => {
  await add(page, 'test', 'Mine', 'R1');
  await paste(page, 'tests', 'One\nTwo\nThree');
  await expect(page.getByRole('status')).toContainText('Added 3 tests.');
  await undo(page).click();
  expect(await values(page, 'Tests', 'Test')).toEqual(['Mine']);
  expect(await values(page, 'Tests', 'Checks')).toEqual(['R1']);
});

test('AC-13: Undo of a paste ends when one of its rows changes', async ({
  page,
}) => {
  await add(page, 'requirement', 'Mine');
  await paste(page, 'requirements', 'One\nTwo');
  await cell(page, 'Requirement, requirement 1').fill('Changed');
  await expect(undo(page)).toBeVisible();
  await cell(page, 'Requirement, requirement 3').fill('Two, and more');
  await expect(undo(page)).toHaveCount(0);
  expect(await references(page, 'Requirements')).toHaveLength(3);
});

test('links pasted on separate lines get commas', async ({ page }) => {
  await add(page, 'story', 'one');
  await cell(page, 'For requirement, story 1').fill('R1\nR2');
  expect(await values(page, 'Stories', 'For requirement')).toEqual(['R1,R2']);
});

// Given S1 is for R1 and T1 checks S1, when I look at the matrix, then the row for R1 shows S1, T1 and the gap "None".
test.fixme('AC-14: to write', async () => {});

// Given a requirement with no story and no test, then its gap is "No story or test" and the status is "Requirement not covered".
test.fixme('AC-15: to write', async () => {});

// Given a story with a requirement and no test, then the status is "Story with no test" and not "Ready".
test.fixme('AC-16: to write', async () => {});

// Given a story with no requirement, then it has a row of its own after the requirements, and the status is "Story with no requirement".
test.fixme('AC-17: to write', async () => {});

// Given a test with no link, then it has a row of its own at the end, and the status is "Test that checks nothing".
test.fixme('AC-18: to write', async () => {});

// Given a story that links to "R9", which is not in the matrix, then the status is "Fix a link" and the gap names S1 and R9.
test.fixme('AC-19: to write', async () => {});

// Given S3 links to S1, then the status is "Fix a link" and the gap says S1 is not a requirement.
test.fixme('AC-20: to write', async () => {});

// Given a story with no text, then the status is "Finish the rows" and the gap names that story.
test.fixme('AC-21: to write', async () => {});

// Given a test that checks a requirement directly, and no story for it, then the requirement has no gap.
test.fixme('AC-22: to write', async () => {});

// Given a requirement with two stories, and only one of them tested, then the gap names the other story.
test.fixme('AC-23: to write', async () => {});

// Given a requirement with nothing for it and a reason in "Left out because", then it has no gap, the matrix shows the reason, and the counts show one left out.
test.fixme('AC-24: to write', async () => {});

// Given one story for two requirements, typed as "r1; R2 ,R1", then it shows once in the rows for R1 and R2.
test.fixme('AC-25: to write', async () => {});

// Given every requirement is covered, every story has a requirement and a test, every test checks something and no text is empty, then the status is "Ready" and no callout is shown.
test.fixme('AC-26: to write', async () => {});

// Given the callout says nothing covers R4, when I press "Add a story for R4", then a story linked to R4 is added and its text has focus.
test.fixme('AC-27: to write', async () => {});

// Given a story with no requirement and no test, then the counts show one gap for it and not two.
test.fixme('AC-28: to write', async () => {});

// Given I have typed in all three lists, when I refresh the page after one second, then all of it is still there and the same matrix is selected.
test.fixme('AC-29: to write', async () => {});

// Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
test.fixme('AC-30: to write', async () => {});

// Given a matrix, when I delete it and choose Undo within 8 seconds, then it returns in its original position with all its rows.
test.fixme('AC-31: to write', async () => {});

// Given a requirement with a story, when I delete it, then the story's link is named as a gap, and Undo within 8 seconds brings the requirement back and the gap is gone.
test.fixme('AC-32: to write', async () => {});

// Given I have just deleted R3, when I add a requirement, then it is R4, and Undo still brings R3 back.
test.fixme('AC-33: to write', async () => {});

// Given S1 links to R1 and I have just deleted S1, when I change R1 to "REQ-014" and choose Undo, then S1 comes back linked to "REQ-014".
test.fixme('AC-34: to write', async () => {});

// Given a matrix, when I choose "Copy as Markdown", then the clipboard holds the title, a line for each row and the matrix table, and a confirmation appears.
test.fixme('AC-35: to write', async () => {});

// Given a matrix with a gap, when I choose "Copy table" and paste into Excel, then every row and column of the matrix is in its own cell, with the gap in words.
test.fixme('AC-36: to write', async () => {});

// Given three matrices, when I download CSV, then it has one row per requirement, story and test, and opens in Excel with the columns in the listed order.
test.fixme('AC-37: to write', async () => {});

// Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
test.fixme('AC-38: to write', async () => {});

// Given references 1.1 and 1.10, when I download CSV, save it in Excel and import it, then both references and their links are unchanged.
test.fixme('AC-39: to write', async () => {});

// Given existing matrices, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
test.fixme('AC-40: to write', async () => {});

// Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.
test.fixme('AC-41: to write', async () => {});

// Given a CSV downloaded from this tool, when I import it into an empty tool, then every matrix, row and link matches the original, including commas, quotes, line breaks, text that starts with "=", and two matrices with the same words.
test.fixme('AC-42: to write', async () => {});

// Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that matrix with its rows, and adding it gives the same gaps.
test.fixme('AC-43: to write', async () => {});

// Given a matrix with a row with no text, a requirement left out for a reason, and links typed on separate lines, when I copy it as Markdown and import it, then its rows, links and gaps are the same.
test.fixme('AC-44: to write', async () => {});

// Given a story whose text contains "For:", when I copy it as Markdown and import it, then the text comes back unchanged.
test.fixme('AC-45: to write', async () => {});

// Given I have two matrices, when I import three more, then I have five and the first two are unchanged.
test.fixme('AC-46: to write', async () => {});

// Given the preview is open, when I cancel, then nothing is added.
test.fixme('AC-47: to write', async () => {});

// Given a CSV with no "kind" column, when I choose it, then nothing is added and the message names the missing column.
test.fixme('AC-48: to write', async () => {});

// Given a file with one good matrix and one that uses R1 twice, then the preview offers the good one and says why the other cannot be imported.
test.fixme('AC-49: to write', async () => {});

// Given a file with one good matrix and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
test.fixme('AC-50: to write', async () => {});

// Given a CSV saved by Excel, with columns in a different order and no references, then it imports correctly and every row gets a reference.
test.fixme('AC-51: to write', async () => {});

// Given I have just imported three matrices, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
test.fixme('AC-52: to write', async () => {});

// Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
test.fixme('AC-53: to write', async () => {});

// Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
test.fixme('AC-54: to write', async () => {});

// Given the example inside `SKILL.md`, when it goes through the import code, then it gives one matrix with no errors, and its gaps are the ones the example names.
test.fixme('AC-55: to write', async () => {});

// Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
test.fixme('AC-56: to write', async () => {});

// Given the row is open, when I choose "Download skill", then I get `trace-requirements.zip`, and unzipping it on Windows and Mac gives `trace-requirements/SKILL.md`.
test.fixme('AC-57: to write', async () => {});

// Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
test.fixme('AC-58: to write', async () => {});

// Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.
test.fixme('AC-59: to write', async () => {});

// Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
test.fixme('AC-60: to write', async () => {});

// Given a screen 390px wide, when I open a matrix, then the page does not scroll sideways, and each list and the matrix scroll inside their own box.
test.fixme('AC-61: to write', async () => {});

// Given no matrices, when I choose "See it with sample matrices", then the tool opens with 12 sample matrices, some "Ready" and some not.
test.fixme('AC-62: to write', async () => {});

// Given I have matrices of my own, when I change or delete a sample, then my own matrices are unchanged.
test.fixme('AC-63: to write', async () => {});

// Given the page with samples is open, when I choose "Go to your own matrices", then I see my own matrices as I left them.
test.fixme('AC-64: to write', async () => {});

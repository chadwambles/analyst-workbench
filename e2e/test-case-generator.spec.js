import { expect, test } from '@playwright/test';

// Every criterion in specs/test-case-generator.md. When you write one, change test.fixme to
// test and put what it checks after the number.

const isPhone = (page) => page.viewportSize().width < 700;
const list = (page) => page.getByRole('list', { name: 'Your test sets' });
const titleField = (page) =>
  page.getByRole('textbox', { name: 'Test set title' });
const rule = (page) =>
  page.getByRole('textbox', { name: 'What are you testing?' });

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) {
    await page.getByRole('button', { name: 'Back to your test sets' }).click();
  }
  await expect(list(page)).toBeVisible();
}

// On a phone focus lands on the editor, so the phone keyboard does not pop up.
async function expectReadyToType(page) {
  if (isPhone(page)) {
    await expect(page.getByRole('region', { name: 'Editor' })).toBeFocused();
    // Back, the title, then the rule.
    for (let i = 0; i < 3; i += 1) await page.keyboard.press('Tab');
  }
  await expect(rule(page)).toBeFocused();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/tools/test-case-generator');
  await page.getByRole('button', { name: 'Write your first test set' }).click();
  await expect(titleField(page)).toBeVisible();
});

test('AC-1: the first test set is created, selected and open', async ({
  page,
}) => {
  await expect(titleField(page)).toHaveValue('Untitled test set');
  await expectReadyToType(page);
  await showList(page);
  const sets = list(page).getByRole('button');
  await expect(sets).toHaveCount(1);
  await expect(sets).toHaveAttribute('aria-current', 'true');
  await expect(sets).toContainText('Untitled test set');
  await expect(sets).toContainText('Say what you are testing');
});

test('AC-2: the title follows the first six words of the rule', async ({
  page,
}) => {
  await rule(page).fill('Members can borrow 1 to 5 books at once');
  await expect(titleField(page)).toHaveValue('Members can borrow 1 to 5');
  await showList(page);
  await expect(list(page).getByRole('button')).toContainText(
    /^Members can borrow 1 to 5No cases yet$/,
  );
});

test('AC-3: a title I chose stays when the rule changes', async ({ page }) => {
  await titleField(page).fill('Loans');
  await rule(page).fill('Members can borrow 1 to 5 books');
  await expect(titleField(page)).toHaveValue('Loans');
  // Clearing it makes it follow the rule again.
  await titleField(page).fill('');
  await titleField(page).press('Enter');
  await expect(titleField(page)).toHaveValue('Members can borrow 1 to 5');
});

test('AC-4: a title stops at 80 characters', async ({ page }) => {
  const full = 'x'.repeat(80);
  await titleField(page).fill(full);
  await titleField(page).press('End');
  await titleField(page).pressSequentially('y');
  await expect(titleField(page)).toHaveValue(full);
});

test('new test sets go on top, and choosing one opens it', async ({ page }) => {
  await rule(page).fill('First');
  await showList(page);
  await page.getByRole('button', { name: 'New test set' }).click();
  await expectReadyToType(page);
  await rule(page).fill('Second');
  await showList(page);
  const sets = list(page).getByRole('button');
  await expect(sets).toHaveText([/^Second/, /^First/]);
  await expect(sets.first()).toHaveAttribute('aria-current', 'true');
  await sets.last().press('Enter');
  await expect(rule(page)).toHaveValue('First');
  await expect(titleField(page)).toHaveValue('First');
});

test('the page of samples has 12 sets and no sideways scroll', async ({
  page,
}) => {
  await page.goto('/tools/test-case-generator/sample');
  await expect(list(page).getByRole('button')).toHaveCount(12);
  const extra = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
  expect(await extra()).toBeLessThanOrEqual(0);
  await list(page).getByRole('button').nth(1).click();
  await expect(rule(page)).not.toHaveValue('');
  expect(await extra()).toBeLessThanOrEqual(0);
});

const field = (page, name) => page.getByRole('textbox', { name, exact: true });
const limitBox = (page) =>
  page.getByRole('checkbox', { name: 'This check has a limit' });
const draftButton = (page) =>
  page.getByRole('button', { name: 'Draft the cases' });
const draftRow = (page) => page.getByText('Draft more cases', { exact: true });
const toast = (page) => page.getByRole('status');
const caseRows = (page) =>
  page.getByRole('table', { name: 'Test cases' }).locator('tbody tr');

async function fillCheck(page, limit) {
  await field(page, 'Set up').fill('a member');
  await field(page, 'Steps').fill('they borrow books');
  await field(page, 'Expected result').fill('it is recorded');
  if (limit) await fillLimit(page, { name: 'number of books', ...limit });
}

async function fillLimit(page, { name, lowest, highest, step }) {
  await limitBox(page).check();
  const texts = {
    'What is limited': name,
    'Lowest allowed': lowest,
    'Highest allowed': highest,
    'Smallest step': step,
  };
  for (const [label, text] of Object.entries(texts)) {
    if (text !== undefined) await field(page, label).fill(text);
  }
}

// The kind, test data and expected result of every case.
const readCases = (page) =>
  caseRows(page).evaluateAll((rows) =>
    rows.map(({ cells }) => [0, 3, 4].map((at) => cells[at].textContent)),
  );
const valuesOf = async (page) =>
  (await readCases(page))
    .filter(([kind]) => kind === 'Boundary')
    .map(([, data]) => data.replace('number of books: ', ''));

const INSTEAD = 'what should happen instead?';

test('AC-5: a check without a limit gives a positive and a negative case', async ({
  page,
}) => {
  await fillCheck(page);
  await draftButton(page).click();
  await expect(toast(page)).toContainText('Added 2 cases.');
  await expect(caseRows(page)).toHaveText([
    'Positivea memberthey borrow booksit is recorded',
    `Negativewhat should make it fail?they borrow books${INSTEAD}`,
  ]);
  // The form is now a closed row, and focus is on it.
  await expect(draftRow(page)).toBeFocused();
  await expect(draftButton(page)).toBeHidden();
});

test('AC-6, AC-7: a limit gives the values at it and just outside it', async ({
  page,
}) => {
  await fillCheck(page, { lowest: '1', highest: '5' });
  await draftButton(page).click();
  await expect(caseRows(page)).toHaveCount(6);
  expect(await readCases(page)).toEqual([
    ['Positive', '', 'it is recorded'],
    ['Negative', '', INSTEAD],
    ['Boundary', 'number of books: 1', 'it is recorded'],
    ['Boundary', 'number of books: 0', INSTEAD],
    ['Boundary', 'number of books: 5', 'it is recorded'],
    ['Boundary', 'number of books: 6', INSTEAD],
  ]);
});

test('AC-8: drafting waits for the expected result', async ({ page }) => {
  await fillCheck(page);
  await field(page, 'Expected result').fill(' ');
  await expect(draftButton(page)).toBeDisabled();
  await expect(draftButton(page)).toHaveAccessibleDescription(
    'Fill in the expected result first.',
  );
  await field(page, 'Expected result').fill('it is recorded');
  await expect(draftButton(page)).toBeEnabled();
});

for (const [name, limit, label, words] of [
  [
    'AC-9: a lowest above the highest',
    { lowest: '5', highest: '1' },
    'Lowest allowed',
    'The lowest is more than the highest.',
  ],
  [
    'AC-10: a limit in words',
    { highest: 'five' },
    'Highest allowed',
    'This has to be a number, such as 5.',
  ],
  [
    'a number with commas',
    { highest: '1,000' },
    'Highest allowed',
    'Type the number without commas, such as 1000.',
  ],
  [
    'a ticked limit with nothing in it',
    { name: '' },
    'What is limited',
    'Say what is limited, such as number of books.',
  ],
]) {
  test(`${name} drafts nothing and says why`, async ({ page }) => {
    await fillCheck(page, limit);
    await draftButton(page).click();
    const wrong = field(page, label);
    await expect(wrong).toBeFocused();
    await expect(wrong).toHaveAccessibleDescription(words);
    await expect(caseRows(page)).toHaveCount(0);
    await wrong.fill('1');
    await expect(page.getByText(words)).toHaveCount(0);
  });
}

test('AC-9, AC-10: Enter in a limit field drafts too, with the same refusals', async ({
  page,
}) => {
  await fillCheck(page, { lowest: '5', highest: '1' });
  await field(page, 'Lowest allowed').press('Enter');
  await expect(page.getByRole('alert')).toHaveText(
    'The lowest is more than the highest.',
  );
  await field(page, 'Lowest allowed').fill('five');
  await field(page, 'Lowest allowed').press('Enter');
  await expect(page.getByRole('alert')).toHaveText(
    'This has to be a number, such as 5.',
  );
  await expect(caseRows(page)).toHaveCount(0);
  await field(page, 'Lowest allowed').fill('1');
  await field(page, 'Lowest allowed').press('Enter');
  await expect(caseRows(page)).toHaveCount(5);
});

test('AC-11: only a highest, in small steps', async ({ page }) => {
  await fillCheck(page, { highest: '5', step: '0.1' });
  await draftButton(page).click();
  await expect(caseRows(page)).toHaveCount(4);
  expect(await valuesOf(page)).toEqual(['5', '5.1']);
});

test('AC-12: the same lowest and highest', async ({ page }) => {
  await fillCheck(page, { lowest: '3', highest: '3' });
  await draftButton(page).click();
  await expect(caseRows(page)).toHaveCount(5);
  expect(await valuesOf(page)).toEqual(['3', '2', '4']);
});

test('AC-13: drafting again adds nothing and says so', async ({ page }) => {
  await fillCheck(page, { lowest: '1', highest: '5' });
  await draftButton(page).click();
  await expect(caseRows(page)).toHaveCount(6);
  await draftRow(page).press('Enter');
  await expect(field(page, 'Highest allowed')).toHaveValue('5');
  await draftButton(page).click();
  await expect(toast(page)).toContainText(
    'Nothing was added. These cases are already there.',
  );
  await expect(caseRows(page)).toHaveCount(6);
  await expect(draftButton(page)).toBeFocused();
});

test('AC-14: Undo takes back the last draft only', async ({ page }) => {
  await fillCheck(page);
  await draftButton(page).click();
  await expect(caseRows(page)).toHaveCount(2);
  const before = await caseRows(page).allTextContents();
  await draftRow(page).click();
  await fillLimit(page, { name: 'number of books', highest: '5' });
  await draftButton(page).click();
  await expect(toast(page)).toContainText(
    'Added 2 cases. 2 were already there.',
  );
  await expect(caseRows(page)).toHaveCount(4);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(caseRows(page)).toHaveText(before);
});

test('AC-52: names a finished case that may not fit the new limit', async ({
  page,
}) => {
  // This sample refuses 31 percent.
  await page.goto('/tools/test-case-generator/sample');
  await list(page).getByRole('button', { name: 'Discount codes' }).click();
  const before = await caseRows(page).allTextContents();
  await draftRow(page).click();
  await field(page, 'Highest allowed').fill('31');
  await draftButton(page).click();
  const message = page.getByRole('alert');
  await expect(message).toHaveText(
    'Check this case. It may not fit the new limit: percent off: 31.',
  );
  await expect(caseRows(page)).toHaveCount(before.length + 1);
  expect((await caseRows(page).allTextContents()).slice(0, -1)).toEqual(before);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(message).toHaveCount(0);
});

test('the message about a new limit stays with its set', async ({ page }) => {
  await page.goto('/tools/test-case-generator/sample');
  const open = (name) => list(page).getByRole('button', { name }).click();
  const message = page.getByRole('alert');
  // Another expected result is not another limit.
  await open('Discount codes');
  await draftRow(page).click();
  await field(page, 'Expected result').fill('the total drops');
  await draftButton(page).click();
  await expect(toast(page)).toContainText('Nothing was added.');
  await expect(message).toHaveCount(0);
  await field(page, 'Highest allowed').fill('31');
  await draftButton(page).click();
  await expect(message).toContainText('percent off: 31.');
  // Drafting in another set, and undoing it, leaves the message alone.
  await showList(page);
  await open('Volunteers');
  await draftButton(page).click();
  await expect(caseRows(page)).toHaveCount(4);
  await expect(message).toHaveCount(0);
  await showList(page);
  await open('Discount codes');
  await expect(message).toContainText('percent off: 31.');
  // Undo goes back to the set it is about.
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(titleField(page)).toHaveValue(/^Volunteers/);
  await expect(caseRows(page)).toHaveCount(0);
  await showList(page);
  await open('Discount codes');
  await expect(message).toContainText('percent off: 31.');
  await expect(caseRows(page)).toHaveCount(7);
});

test('Ctrl+Z brings back a limit, until another one is typed', async ({
  page,
}) => {
  await fillCheck(page, { highest: '5' });
  await limitBox(page).uncheck();
  await page.keyboard.press('Control+z');
  await expect(field(page, 'Highest allowed')).toHaveValue('5');
  await limitBox(page).uncheck();
  await limitBox(page).check();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await field(page, 'Highest allowed').fill('9');
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await expect(field(page, 'Highest allowed')).toHaveValue('9');
});

test('unticking puts the smallest step back to 1', async ({ page }) => {
  await limitBox(page).check();
  await field(page, 'Smallest step').fill('0.5');
  await limitBox(page).uncheck();
  await limitBox(page).check();
  await expect(field(page, 'Smallest step')).toHaveValue('1');
});

test('unticking the limit empties it, and Undo brings it back', async ({
  page,
}) => {
  await fillCheck(page, { lowest: '1', highest: '5', step: '0.5' });
  await limitBox(page).uncheck();
  await expect(field(page, 'Highest allowed')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(limitBox(page)).toBeChecked();
  await expect(field(page, 'What is limited')).toHaveValue('number of books');
  await expect(field(page, 'Smallest step')).toHaveValue('0.5');
  // Emptying the fields by hand does not close them.
  for (const name of ['What is limited', 'Lowest allowed', 'Highest allowed']) {
    await field(page, name).fill('');
  }
  await expect(field(page, 'Highest allowed')).toBeFocused();
});

test('the form and the cases fit the page', async ({ page }) => {
  await fillCheck(page, { lowest: '1', highest: '5' });
  await field(page, 'Set up').fill('word '.repeat(48));
  const extra = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
  expect(await extra()).toBeLessThanOrEqual(0);
  await draftButton(page).click();
  await expect(caseRows(page)).toHaveCount(6);
  expect(await extra()).toBeLessThanOrEqual(0);
});

// Given a rule and one positive case, when I look at the list, then the status is "No negative case yet".
test.fixme('AC-15: to write', async () => {});

// Given a rule, a positive and a negative case, then the status is "No boundary case yet".
test.fixme('AC-16: to write', async () => {});

// Given one case of each kind, and one with no expected result, then the status is "Finish the cases" and not "Ready".
test.fixme('AC-17: to write', async () => {});

// Given a rule and one complete case of each kind, then the status is "Ready" and no callout is shown.
test.fixme('AC-18: to write', async () => {});

// Given a complete case with no test data, then it counts as complete.
test.fixme('AC-19: to write', async () => {});

// Given the callout says a boundary case is missing, when I press its button, then an empty boundary case is added and its set up has focus.
test.fixme('AC-20: to write', async () => {});

// Given a case, when I change its kind, then the status and counts update at once.
test.fixme('AC-21: to write', async () => {});

// Given I have typed in the rule, the form and a case, when I refresh the page after one second, then all of it is still there and the same set is selected.
test.fixme('AC-22: to write', async () => {});

// Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
test.fixme('AC-23: to write', async () => {});

// Given a test set, when I delete it and choose Undo within 8 seconds, then it returns in its original position with all its cases.
test.fixme('AC-24: to write', async () => {});

// Given a Ready set, when I choose "Copy as Markdown", then the clipboard holds the title, the rule and one line per case, and a confirmation appears.
test.fixme('AC-25: to write', async () => {});

// Given a set with one case that is not complete, when I copy as Markdown, then that case is left out.
test.fixme('AC-26: to write', async () => {});

// Given three sets, when I download CSV, then it has one row per case and opens in Excel with the columns in the listed order.
test.fixme('AC-27: to write', async () => {});

// Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
test.fixme('AC-28: to write', async () => {});

// Given existing sets, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
test.fixme('AC-29: to write', async () => {});

// Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.
test.fixme('AC-30: to write', async () => {});

// Given a CSV downloaded from this tool, when I import it into an empty tool, then every set and case matches the original, including commas, quotes, line breaks, text that starts with "=", and two sets with the same words.
test.fixme('AC-31: to write', async () => {});

// Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that set with its cases.
test.fixme('AC-32: to write', async () => {});

// Given a case whose steps contain "Expected:", when I copy it as Markdown and import it, then the steps come back unchanged.
test.fixme('AC-33: to write', async () => {});

// Given I have two sets, when I import three more, then I have five and the first two are unchanged.
test.fixme('AC-34: to write', async () => {});

// Given the preview is open, when I cancel, then nothing is added.
test.fixme('AC-35: to write', async () => {});

// Given a CSV with no "kind" column, when I choose it, then nothing is added and the message names the missing column.
test.fixme('AC-36: to write', async () => {});

// Given a file with one good set and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
test.fixme('AC-37: to write', async () => {});

// Given a CSV saved by Excel, with columns in a different order, then it imports correctly.
test.fixme('AC-38: to write', async () => {});

// Given I have just imported three sets, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
test.fixme('AC-39: to write', async () => {});

// Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
test.fixme('AC-40: to write', async () => {});

// Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
test.fixme('AC-41: to write', async () => {});

// Given the example inside `SKILL.md`, when it goes through the import code, then it gives one test set with the status "Ready" and no errors.
test.fixme('AC-42: to write', async () => {});

// Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
test.fixme('AC-43: to write', async () => {});

// Given the row is open, when I choose "Download skill", then I get `write-test-cases.zip`, and unzipping it on Windows and Mac gives `write-test-cases/SKILL.md`.
test.fixme('AC-44: to write', async () => {});

// Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
test.fixme('AC-45: to write', async () => {});

// Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.
test.fixme('AC-46: to write', async () => {});

// Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
test.fixme('AC-47: to write', async () => {});

// Given a screen 390px wide, when I open a test set, then the page does not scroll sideways and the cases table scrolls inside its own box.
test.fixme('AC-48: to write', async () => {});

// Given no test sets, when I choose "See it with sample test sets", then the tool opens with 12 sample test sets, some "Ready" and some not.
test.fixme('AC-49: to write', async () => {});

// Given I have test sets of my own, when I change or delete a sample, then my own test sets are unchanged.
test.fixme('AC-50: to write', async () => {});

// Given the page with samples is open, when I choose "Go to your own test sets", then I see my own test sets as I left them.
test.fixme('AC-51: to write', async () => {});

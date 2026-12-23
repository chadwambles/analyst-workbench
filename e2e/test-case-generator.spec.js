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

// Given a check with set up, steps and expected result, and no limit, when I choose "Draft the cases", then I get one positive case as written and one negative case with an empty set up and expected result.
test.fixme('AC-5: to write', async () => {});

// Given the same check with "number of books" from 1 to 5, when I draft the cases, then I also get boundary cases for 1, 0, 5 and 6, in that order.
test.fixme('AC-6: to write', async () => {});

// Given those cases, when I look at 0 and 6, then their expected result is empty and asks "what should happen instead?".
test.fixme('AC-7: to write', async () => {});

// Given a check with no expected result, when I look at the form, then "Draft the cases" is not available.
test.fixme('AC-8: to write', async () => {});

// Given a lowest of 5 and a highest of 1, when I draft the cases, then nothing is added and a message says the lowest is more than the highest.
test.fixme('AC-9: to write', async () => {});

// Given a limit of "five", when I draft the cases, then nothing is added and a message says it has to be a number.
test.fixme('AC-10: to write', async () => {});

// Given a highest of 5 and a smallest step of 0.1, and no lowest, when I draft the cases, then the boundary cases are 5 and 5.1 only.
test.fixme('AC-11: to write', async () => {});

// Given a lowest and a highest of 3, when I draft the cases, then the boundary cases are 3, 2 and 4.
test.fixme('AC-12: to write', async () => {});

// Given I have already drafted a check, when I draft it again without changes, then nothing is added twice and a message says so.
test.fixme('AC-13: to write', async () => {});

// Given I have just drafted cases, when I choose Undo within 8 seconds, then all of them are removed and the cases I had before are unchanged.
test.fixme('AC-14: to write', async () => {});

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

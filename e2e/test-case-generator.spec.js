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
import { readFields } from './reveal.js';

// Every criterion in specs/test-case-generator.md.

const isPhone = (page) => page.viewportSize().width < 700;
// Without room beside the page the list is out of sight. What is in it counts too.
const list = (page) =>
  page.getByRole('list', { name: 'Your test sets', includeHidden: true });
const titleField = (page) =>
  page.getByRole('textbox', { name: 'Test set title' });
const rule = (page) =>
  page.getByRole('textbox', { name: 'What are you testing?' });

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) {
    await page.getByRole('button', { name: 'Back to your test sets' }).click();
  } else await showItems(page);
  await expect(list(page)).toBeVisible();
}

// On a phone focus lands on the editor, so the phone keyboard does not pop up.
async function expectReadyToType(page) {
  if (isPhone(page)) {
    await expect(page.getByRole('region', { name: 'Editor' })).toBeFocused();
    // Back, the title, two export buttons, then the rule.
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('Tab');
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
  const sets = list(page).getByRole('button', { includeHidden: true });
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
  await expect(
    list(page).getByRole('button', { includeHidden: true }),
  ).toContainText(/^Members can borrow 1 to 5No cases yet$/);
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
  const sets = list(page).getByRole('button', { includeHidden: true });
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
  await expect(
    list(page).getByRole('button', { includeHidden: true }),
  ).toHaveCount(12);
  const extra = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
  expect(await extra()).toBeLessThanOrEqual(0);
  await list(page).getByRole('button', { includeHidden: true }).nth(1).click();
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
  page.getByRole('table', { name: 'Test cases' }).locator('[data-row]');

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

// The words in every cell. An empty one gives what it asks, in brackets.
const readRows = (page) =>
  readFields(
    page.getByRole('table', { name: 'Test cases' }),
    ['Kind', 'Set up', 'Steps', 'Test data', 'Expected result'],
    { withPrompts: true },
  );
// The kind, test data and expected result of every case.
const readCases = async (page) =>
  (await readRows(page)).map(([kind, , , data, expected]) => [
    kind,
    data,
    expected,
  ]);
const valuesOf = async (page) =>
  (await readCases(page))
    .filter(([kind]) => kind === 'Boundary')
    .map(([, data]) => data.replace('number of books: ', ''));

const INSTEAD = '(what should happen instead?)';
const NONE = '(optional)';

test('AC-5: a check without a limit gives a positive and a negative case', async ({
  page,
}) => {
  await fillCheck(page);
  await draftButton(page).click();
  await expect(toast(page)).toContainText('Added 2 cases.');
  expect(await readRows(page)).toEqual([
    ['Positive', 'a member', 'they borrow books', NONE, 'it is recorded'],
    [
      'Negative',
      '(what should make it fail?)',
      'they borrow books',
      NONE,
      INSTEAD,
    ],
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
    ['Positive', NONE, 'it is recorded'],
    ['Negative', NONE, INSTEAD],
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
    'The lowest is higher than the highest.',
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
    'The lowest is higher than the highest.',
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
  const before = await readRows(page);
  await draftRow(page).click();
  await fillLimit(page, { name: 'number of books', highest: '5' });
  await draftButton(page).click();
  await expect(toast(page)).toContainText(
    'Added 2 cases. 2 were already there.',
  );
  await expect(caseRows(page)).toHaveCount(4);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(caseRows(page)).toHaveCount(2);
  expect(await readRows(page)).toEqual(before);
});

test('AC-52: names a finished case that may not fit the new limit', async ({
  page,
}) => {
  // This sample refuses 31 percent.
  await page.goto('/tools/test-case-generator/sample');
  await list(page).getByRole('button', { name: 'Discount codes' }).click();
  const before = await readRows(page);
  await draftRow(page).click();
  await field(page, 'Highest allowed').fill('31');
  await draftButton(page).click();
  const message = page.getByRole('alert');
  await expect(message).toHaveText(
    'Check this case. It may not fit the new limit: percent off: 31.',
  );
  await expect(caseRows(page)).toHaveCount(before.length + 1);
  expect((await readRows(page)).slice(0, -1)).toEqual(before);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(message).toHaveCount(0);
});

test('the message about a new limit stays with its set', async ({ page }) => {
  await page.goto('/tools/test-case-generator/sample');
  const open = (name) =>
    list(page).getByRole('button', { name, includeHidden: true }).click();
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

const cell = (page, column, row) =>
  page.getByRole('textbox', { name: `${column}, case ${row}`, exact: true });
const kind = (page, row) =>
  page.getByRole('combobox', { name: `Kind, case ${row}`, exact: true });
const callout = (page) => page.getByRole('region', { name: 'What is missing' });
const counts = (page) =>
  page.getByRole('list', { name: 'Counts' }).getByRole('listitem');

async function addCase(page, words, expected = 'c') {
  await page.getByRole('button', { name: 'Add a case' }).click();
  const row = await caseRows(page).count();
  await kind(page, row).selectOption({ label: words });
  await cell(page, 'Set up', row).fill('a');
  await cell(page, 'Steps', row).fill('b');
  await cell(page, 'Expected result', row).fill(expected);
}

// The status is in the list, which the editor covers on a phone.
async function expectStatus(page, words) {
  const item = page.locator('[aria-current="true"]', { hasText: words });
  await expect(item).toHaveCount(1);
}

test('AC-15, AC-16, AC-18, AC-19: the status follows the cases', async ({
  page,
}) => {
  await rule(page).fill('A rule');
  await expectStatus(page, 'No cases yet');
  await addCase(page, 'Positive');
  await expectStatus(page, 'No negative case yet');
  await addCase(page, 'Negative');
  await expectStatus(page, 'No boundary case yet');
  await expect(callout(page)).toContainText(
    'No case tests where the line sits.',
  );
  await addCase(page, 'Boundary');
  // None of them has test data.
  await expectStatus(page, 'Ready');
  await expect(callout(page)).toHaveCount(0);
  await expect(counts(page)).toHaveText([
    '3 cases',
    '1 positive',
    '1 negative',
    '1 boundary',
    '0 to finish',
  ]);
});

test('AC-17: a case with no expected result holds back Ready', async ({
  page,
}) => {
  await rule(page).fill('A rule');
  await addCase(page, 'Positive');
  await addCase(page, 'Negative');
  await addCase(page, 'Boundary');
  await addCase(page, 'Boundary', '');
  await expectStatus(page, 'Finish the cases');
  await expect(callout(page)).toContainText('1 case still needs finishing.');
  await expect(counts(page).last()).toHaveText('1 to finish');
  await callout(page).getByRole('button').click();
  await expect(cell(page, 'Expected result', 4)).toBeFocused();
  await page.keyboard.type('done');
  await expectStatus(page, 'Ready');
});

test('AC-20: the callout adds the boundary case that is missing', async ({
  page,
}) => {
  await rule(page).fill('A rule');
  await addCase(page, 'Positive');
  await addCase(page, 'Negative');
  await page.getByRole('button', { name: 'Add a boundary case' }).click();
  await expect(caseRows(page)).toHaveCount(3);
  await expect(cell(page, 'Set up', 3)).toBeFocused();
  expect((await readRows(page))[2]).toEqual([
    'Boundary',
    '(set up?)',
    '(steps?)',
    NONE,
    INSTEAD,
  ]);
});

test('the callout adds the kind it asks for, not the first one missing', async ({
  page,
}) => {
  await rule(page).fill('A rule');
  await addCase(page, 'Boundary');
  await page.getByRole('button', { name: 'Add a negative case' }).click();
  await expect(kind(page, 2)).toHaveValue('negative');
});

test('AC-21: changing the kind updates the status and counts at once', async ({
  page,
}) => {
  await rule(page).fill('A rule');
  await addCase(page, 'Positive');
  await expectStatus(page, 'No negative case yet');
  await kind(page, 1).selectOption({ label: 'Negative' });
  await expectStatus(page, 'No positive case yet');
  await expect(counts(page)).toHaveText([
    '1 case',
    '0 positive',
    '1 negative',
    '0 boundary',
    '0 to finish',
  ]);
});

test('the callout leads by keyboard from the rule to a ready set', async ({
  page,
}) => {
  const go = async (name) => {
    await callout(page).getByRole('button', { name }).focus();
    await page.keyboard.press('Enter');
  };
  await go('Write the rule');
  await expect(rule(page)).toBeFocused();
  await page.keyboard.type('Members can borrow up to 5 books');
  await go('Go to the check');
  await expect(field(page, 'Set up')).toBeFocused();
  for (const text of ['a member', 'they borrow books', 'it is recorded']) {
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
  }
  await fillLimit(page, { name: 'books', highest: '5' });
  await go('Go to the check');
  await expect(draftButton(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(caseRows(page)).toHaveCount(4);
  // The focus moves a moment after the cases appear.
  await expect(draftRow(page)).toBeFocused();
  for (const text of ['a late book', 'it is refused', 'it is refused']) {
    await go('Finish the next case');
    await page.keyboard.type(text);
  }
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('the message about a new limit goes once its case is changed', async ({
  page,
}) => {
  await page.goto('/tools/test-case-generator/sample');
  await list(page).getByRole('button', { name: 'Discount codes' }).click();
  await draftRow(page).click();
  await field(page, 'Highest allowed').fill('31');
  await draftButton(page).click();
  await expect(page.getByRole('alert')).toContainText('percent off: 31.');
  await cell(page, 'Expected result', 2).fill('something else');
  await expect(page.getByRole('alert')).toBeVisible();
  // Looking at the case, or changing it back, is not a change.
  await cell(page, 'Expected result', 6).focus();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alert')).toBeVisible();
  // A second Escape closes the row, where that is unfolded to type in it.
  await cell(page, 'Expected result', 6).focus();
  await page.keyboard.type('x');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alert')).toBeVisible();
  await cell(page, 'Expected result', 6).fill('the total goes down');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('a case just added does not take the focus when its set opens again', async ({
  page,
}) => {
  await page.goto('/tools/test-case-generator/sample');
  const open = (name) =>
    list(page).getByRole('button', { name, includeHidden: true }).click();
  await open('Late buses');
  await page.getByRole('button', { name: 'Add a case' }).click();
  await expect(cell(page, 'Set up', 2)).toBeFocused();
  await showList(page);
  await open('Returns');
  await showList(page);
  await open('Late buses');
  await expect(cell(page, 'Set up', 2)).toBeVisible();
  await expect(cell(page, 'Set up', 2)).not.toBeFocused();
});

const TOOL = '/tools/test-case-generator';
const KEY = 'aw:test-case-generator:v1';
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();
const undo = (page) => page.getByRole('button', { name: 'Undo', exact: true });
const notice = (page) => page.getByRole('alert');
const savedText = (page, key = KEY) =>
  page.evaluate((name) => localStorage.getItem(name), key);
const expectSaved = (page, text, key) =>
  expect.poll(() => savedText(page, key)).toContain(text);
const titles = (page) =>
  list(page)
    .getByRole('button', { includeHidden: true })
    .evaluateAll((items) => items.map((item) => item.firstChild.textContent));

async function newSet(page, title) {
  await showList(page);
  await press(page, 'New test set');
  await titleField(page).fill(title);
  await titleField(page).press('Enter');
}

test('AC-22: a refresh keeps the rule, the form, a case and the open set', async ({
  page,
}) => {
  await rule(page).fill('Members can borrow 1 to 5 books');
  await fillCheck(page, { highest: '5' });
  await addCase(page, 'Negative', 'it is refused');
  const before = await readRows(page);
  await newSet(page, 'Second');
  await showList(page);
  await list(page).getByRole('button', { name: 'Members' }).click();
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(rule(page)).toHaveValue('Members can borrow 1 to 5 books');
  expect(await readRows(page)).toEqual(before);
  await draftRow(page).click();
  await expect(field(page, 'Steps')).toHaveValue('they borrow books');
  await expect(field(page, 'Highest allowed')).toHaveValue('5');
  await showList(page);
  await expect
    .poll(() => titles(page))
    .toEqual(['Second', 'Members can borrow 1 to 5']);
  await expect(notice(page)).toHaveCount(0);
});

test('leaving the page at once loses nothing', async ({ page }) => {
  await rule(page).fill('Half typed');
  await page.reload();
  await expect(rule(page)).toHaveValue('Half typed');
});

for (const [name, words] of [
  ['SecurityError', 'blocking storage'],
  ['QuotaExceededError', 'storage is full'],
]) {
  test(`AC-23: a failed save says so and keeps the work: ${name}`, async ({
    page,
  }) => {
    await page.evaluate((error) => {
      const { setItem } = Storage.prototype;
      window.repair = () => {
        Storage.prototype.setItem = setItem;
      };
      Storage.prototype.setItem = () => {
        throw new DOMException('Refused', error);
      };
    }, name);
    await rule(page).fill('Kept on screen');
    await expect(notice(page)).toContainText('Your work could not be saved.');
    await expect(notice(page)).toContainText(words);
    await expect(rule(page)).toHaveValue('Kept on screen');
    // In one go, because the tool also tries again by itself.
    await page
      .getByRole('button', { name: 'Try again', exact: true })
      .evaluate((button) => {
        window.repair();
        button.click();
      });
    await expect(notice(page)).toHaveCount(0);
    await expectSaved(page, 'Kept on screen');
  });
}

for (const [name, bad] of [
  ['broken text', '{"sets":[{"ti'],
  ['the wrong shape', '{"sets":[{"id":"a"}],"selectedId":null}'],
]) {
  test(`unreadable work is kept until "Start again": ${name}`, async ({
    page,
  }) => {
    await expectSaved(page, 'Untitled test set');
    await page.evaluate(
      ([key, text]) => localStorage.setItem(key, text),
      [KEY, bad],
    );
    await page.reload();
    await expect(notice(page)).toHaveText(
      'Your saved test sets could not be read. They have not been changed.',
    );
    await press(page, 'Write your first test set');
    await rule(page).fill('someone new');
    await page.waitForTimeout(600);
    expect(await savedText(page)).toBe(bad);
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      press(page, 'Download the saved file'),
    ]);
    expect(file.suggestedFilename()).toBe('test-case-generator-saved.txt');
    expect(await readFile(await file.path(), 'utf8')).toBe(bad);
    await press(page, 'Start again');
    await expectSaved(page, 'someone new');
  });
}

test('two tabs: this one stops saving, and either version can be kept', async ({
  page,
}) => {
  await rule(page).fill('first tab');
  await expectSaved(page, 'first tab');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other))
    await list(other).getByRole('button', { includeHidden: true }).click();
  await rule(other).fill('second tab');
  await expectSaved(other, 'second tab');
  await expect(notice(page)).toHaveText(
    'Your test sets were changed in another tab.',
  );
  await rule(page).fill('not saved');
  await page.waitForTimeout(600);
  expect(await savedText(page)).toContain('second tab');
  await press(page, 'Load the newer test sets');
  await expect(rule(page)).toHaveValue('second tab');
  await rule(page).fill('third');
  await expectSaved(page, 'third');
  await press(other, 'Keep what is here');
  await expectSaved(other, 'second tab');
});

test('AC-24: a deleted set comes back in its place with its cases', async ({
  page,
}) => {
  await titleField(page).fill('Bottom');
  await newSet(page, 'Middle');
  await addCase(page, 'Positive');
  await addCase(page, 'Boundary', 'the last one');
  const before = await readRows(page);
  await newSet(page, 'Top');
  await showList(page);
  await list(page).getByRole('button', { name: 'Middle' }).click();
  await press(page, 'Delete test set');
  await expect(toast(page)).toContainText('Deleted.');
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Bottom']);
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Middle');
  expect(await readRows(page)).toEqual(before);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Middle', 'Bottom']);
});

test('deleting the only set shows the first screen, and Undo returns', async ({
  page,
}) => {
  await titleField(page).fill('Only one');
  await press(page, 'Delete test set');
  await expect(
    page.getByRole('button', { name: 'Write your first test set' }),
  ).toBeVisible();
  await undo(page).click();
  await expect(titleField(page)).toBeVisible();
  await expect(titleField(page)).toHaveValue('Only one');
});

test('a deleted case comes back in its place, and later edits stay', async ({
  page,
}) => {
  await addCase(page, 'Positive', 'first');
  await addCase(page, 'Negative', 'second');
  await press(page, 'Delete case 1');
  await expect(caseRows(page)).toHaveCount(1);
  await expect(
    page.getByRole('button', { name: /^Case 1(,|$)/ }),
  ).toBeFocused();
  await rule(page).fill('typed later');
  await undo(page).click();
  await expect(caseRows(page)).toHaveCount(2);
  await expect(cell(page, 'Expected result', 1)).toHaveValue('first');
  await expect(cell(page, 'Set up', 1)).toBeFocused();
  await expect(rule(page)).toHaveValue('typed later');
});

test('a set is deleted and brought back by keyboard', async ({ page }) => {
  await titleField(page).fill('First');
  await newSet(page, 'Second');
  await page.getByRole('button', { name: 'Delete test set' }).focus();
  await page.keyboard.press('Enter');
  await expect(undo(page)).toBeVisible();
  if (isPhone(page)) {
    // Focus went back to where the editor was opened from. After it come the menu,
    // one test set and the three links at the bottom.
    await expect(
      page.getByRole('button', { name: 'New test set' }),
    ).toBeFocused();
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('Tab');
  }
  await page.keyboard.press('Tab');
  await expect(undo(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Second');
});

test('Undo of a draft goes away once a drafted case is changed', async ({
  page,
}) => {
  await addCase(page, 'Positive', 'mine');
  await draftRow(page).click();
  await fillCheck(page);
  await draftButton(page).click();
  await expect(caseRows(page)).toHaveCount(3);
  // Another case, or only looking at a drafted one, changes nothing.
  await cell(page, 'Expected result', 1).fill('still mine');
  await cell(page, 'Set up', 3).focus();
  await page.keyboard.press('Escape');
  await expect(undo(page)).toBeVisible();
  await cell(page, 'Set up', 3).focus();
  await page.keyboard.type('a late book');
  await expect(undo(page)).toHaveCount(0);
  await expect(caseRows(page)).toHaveCount(3);
  await expect(cell(page, 'Set up', 3)).toHaveValue('a late book');
});

test('Undo of a draft goes away once the kind of a drafted case is changed', async ({
  page,
}) => {
  await fillCheck(page);
  await draftButton(page).click();
  await expect(undo(page)).toBeVisible();
  await kind(page, 2).selectOption({ label: 'Boundary' });
  await expect(undo(page)).toHaveCount(0);
  await expect(caseRows(page)).toHaveCount(2);
});

// Another tab changes the last case of the first test set.
const changeElsewhere = (page, text) =>
  page.evaluate(
    ([key, words]) => {
      const data = JSON.parse(localStorage.getItem(key));
      data.sets[0].cases.at(-1).expected = words;
      const oldValue = localStorage.getItem(key);
      const newValue = JSON.stringify(data);
      localStorage.setItem(key, newValue);
      // What the browser sends when another tab saves.
      window.dispatchEvent(
        new StorageEvent('storage', {
          key,
          oldValue,
          newValue,
          storageArea: localStorage,
        }),
      );
    },
    [KEY, text],
  );

test('loading the newer work ends the Undo of a draft, not of a delete', async ({
  page,
}) => {
  await fillCheck(page);
  await draftButton(page).click();
  await expectSaved(page, '"negative"');
  await changeElsewhere(page, 'from the other tab');
  await press(page, 'Load the newer test sets');
  await expect(cell(page, 'Expected result', 2)).toHaveValue(
    'from the other tab',
  );
  await expect(undo(page)).toHaveCount(0);

  await press(page, 'Delete case 1');
  await expect.poll(() => savedText(page)).not.toContain('"positive"');
  await changeElsewhere(page, 'once more');
  await press(page, 'Load the newer test sets');
  await undo(page).click();
  await expect(caseRows(page)).toHaveCount(2);
  await expect(cell(page, 'Expected result', 2)).toHaveValue('once more');
});

test('duplicating copies the set and opens the copy', async ({ page }) => {
  await rule(page).fill('Loans');
  await addCase(page, 'Negative', 'refused');
  await press(page, 'Duplicate test set');
  await expect(titleField(page)).toHaveValue('Copy of Loans');
  await expect(titleField(page)).toBeFocused();
  await cell(page, 'Expected result', 1).fill('changed');
  await rule(page).fill('Something else');
  await expect(titleField(page)).toHaveValue('Copy of Loans');
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Copy of Loans', 'Loans']);
  await list(page).getByRole('button', { includeHidden: true }).nth(1).click();
  await expect(rule(page)).toHaveValue('Loans');
  await expect(cell(page, 'Expected result', 1)).toHaveValue('refused');
});

test('samples are saved apart, and can all be brought back', async ({
  page,
}) => {
  await rule(page).fill('My own');
  await expectSaved(page, 'My own');
  const mine = await savedText(page);
  const sampleKey = 'aw:test-case-generator-sample:v1';
  const sample = JSON.parse(
    await readFile('src/tools/test-case-generator/sample.json', 'utf8'),
  );
  const one = { sets: sample.sets.slice(0, 1), selectedId: null };
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [sampleKey, JSON.stringify(one)],
  );
  await page.goto(`${TOOL}/sample`);
  await list(page).getByRole('button', { includeHidden: true }).click();
  await rule(page).fill('Changed sample');
  await expectSaved(page, 'Changed sample', sampleKey);
  await press(page, 'Delete test set');
  await press(page, 'Bring back the sample test sets');
  await expect(
    list(page).getByRole('button', { includeHidden: true }),
  ).toHaveCount(12);
  await expect(undo(page)).toHaveCount(0);
  await expect(page.getByRole('main')).toBeFocused();
  await list(page).getByRole('button', { name: 'Late buses' }).click();
  await rule(page).fill('Kept after a refresh');
  await expectSaved(page, 'Kept after a refresh', sampleKey);
  await page.reload();
  await expect(rule(page)).toHaveValue('Kept after a refresh');
  expect(await savedText(page)).toBe(mine);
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

async function copied(page) {
  await press(page, 'Copy as Markdown');
  await expect(toast(page)).toContainText('Copied.');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  return text.replaceAll('\r\n', '\n');
}

test('AC-25, AC-26: copying gives the complete cases and says what is left out', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await rule(page).fill('A rule');
  await addCase(page, 'Positive', 'it works');
  await addCase(page, 'Negative', 'it is refused');
  await addCase(page, 'Boundary', 'it just works');
  await cell(page, 'Test data', 3).fill('books: 5');
  await expectStatus(page, 'Ready');
  const ready = `## A rule

Rule: A rule

- **Positive.** Set up: a. Steps: b. Expected: it works.
- **Negative.** Set up: a. Steps: b. Expected: it is refused.
- **Boundary.** Set up: a. Steps: b. Test data: books: 5. Expected: it just works.
`;
  expect(await copied(page)).toBe(ready);
  await expect(toast(page)).not.toContainText('left out');
  await addCase(page, 'Boundary', '');
  await page.evaluate(() => navigator.clipboard.writeText(''));
  expect(await copied(page)).toBe(ready);
  await expect(toast(page)).toContainText(
    'Copied. 1 unfinished case was left out.',
  );
});

test('a blocked copy says so, and closes', async ({ page }) => {
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
  });
  await press(page, 'Copy as Markdown');
  await expect(notice(page)).toContainText('could not be copied');
  await press(page, 'Close');
  await expect(notice(page)).toHaveCount(0);
});

test('AC-27, AC-28: the CSV has every case and keeps awkward text', async ({
  page,
}) => {
  await rule(page).fill('No cases');
  await newSet(page, 'Awkward');
  await rule(page).fill('=1+1');
  await addCase(page, 'Positive', 'a, "b"');
  await cell(page, 'Test data', 1).fill('+3');
  await addCase(page, 'Negative', '');
  await newSet(page, 'Third');
  await addCase(page, 'Boundary');
  const { name, text } = await download(page, 'Download CSV');
  expect(name).toBe('test-cases.csv');
  expect(text).toBe(
    [
      '\uFEFFtest set,rule,kind,set up,steps,test data,expected result,status,set number',
      'Third,,Boundary,a,b,,c,Say what you are testing,1',
      `Awkward,'=1+1,Positive,a,b,+3,"a, ""b""",No boundary case yet,2`,
      "Awkward,'=1+1,Negative,a,b,,,incomplete,2",
      'No cases,No cases,,,,,,No cases yet,3',
      '',
    ].join('\r\n'),
  );
});

test('AC-29: a restore asks first, and cancelling changes nothing', async ({
  page,
}) => {
  await rule(page).fill('In the backup');
  await fillCheck(page, { highest: '5' });
  await draftButton(page).click();
  await expect(caseRows(page)).toHaveCount(4);
  await showList(page);
  const backup = await download(page, 'Download backup');
  expect(backup.name).toMatch(/^test-sets-backup-\d{4}-\d\d-\d\d\.json$/);

  await list(page).getByRole('button', { includeHidden: true }).click();
  await titleField(page).fill('Changed');
  await newSet(page, 'Newer');
  await showList(page);
  await restoreFile(page, backup.text);
  await expect(notice(page)).toHaveText(
    'Replace your 2 test sets with the one in this backup?',
  );
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Replace my test sets' }),
  ).toBeFocused();
  await press(page, 'Cancel');
  await expect(notice(page)).toHaveCount(0);
  await expect.poll(() => titles(page)).toEqual(['Newer', 'Changed']);

  await restoreFile(page, backup.text);
  await press(page, 'Replace my test sets');
  await expect(toast(page)).toContainText('Backup restored.');
  await expect(undo(page)).toHaveCount(0);
  await expect.poll(() => titles(page)).toEqual(['In the backup']);
  await expectSaved(page, 'In the backup');
  await page.reload();
  if (isPhone(page))
    await list(page).getByRole('button', { includeHidden: true }).click();
  await expect(caseRows(page)).toHaveCount(4);
  await draftRow(page).click();
  await expect(field(page, 'Highest allowed')).toHaveValue('5');
});

test('a backup is restored at once from the first screen', async ({ page }) => {
  await rule(page).fill('Moved');
  await showList(page);
  const { text } = await download(page, 'Download backup');
  if (isPhone(page))
    await list(page).getByRole('button', { includeHidden: true }).click();
  await press(page, 'Delete test set');
  await restoreFile(page, text);
  await expect(
    list(page).getByRole('button', { includeHidden: true }),
  ).toContainText('Moved');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(notice(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
  await expectItems(page);
});

test('deleting the last test set ends the question about a backup', async ({
  page,
}) => {
  await rule(page).fill('Only one');
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await restoreFile(page, text);
  await expect(notice(page)).toBeVisible();
  if (isPhone(page))
    await list(page).getByRole('button', { includeHidden: true }).click();
  await press(page, 'Delete test set');
  await expect(notice(page)).toHaveCount(0);
});

test('AC-28: a line break stays in its cell', async ({ page }) => {
  // Fields hold one line, so it comes in with a backup.
  await rule(page).fill('Two lines');
  await addCase(page, 'Positive', 'one two');
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await restoreFile(page, text.replace('one two', 'one\\ntwo'));
  await press(page, 'Replace my test sets');
  if (isPhone(page))
    await list(page).getByRole('button', { includeHidden: true }).click();
  const csv = await download(page, 'Download CSV');
  expect(csv.text).toContain(',a,b,,"one\ntwo",');
});

test('AC-30: a file that is not a backup changes nothing', async ({ page }) => {
  await rule(page).fill('Mine');
  await showList(page);
  const stories = await readFile(
    'src/tools/user-story-writer/sample.json',
    'utf8',
  );
  for (const text of ['not a backup', '{"sets":[{"id":1}]}', stories]) {
    await restoreFile(page, text);
    await expect(notice(page)).toHaveText(
      'That file could not be read as a backup. Nothing has changed.',
    );
    await expect.poll(() => titles(page)).toEqual(['Mine']);
    await press(page, 'Close');
    await expect(notice(page)).toHaveCount(0);
  }
});

const importPanel = (page) =>
  page.getByRole('region', { name: 'Import test sets' });
const canAdd = (page) => page.getByRole('list', { name: 'Can be added' });
const cannotAdd = (page) => page.getByRole('list', { name: 'Cannot be added' });

async function openImport(page) {
  if (isPhone(page) && !(await list(page).isVisible())) await showList(page);
  await press(page, 'Import test sets');
  await expect(importPanel(page)).toBeFocused();
}

async function chooseCsv(page, content) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Choose a CSV file'),
  ]);
  await chooser.setFiles({
    name: 'cases.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(content),
  });
}

async function pasteSets(page, text) {
  await page.getByRole('textbox', { name: 'Or paste text' }).fill(text);
  await press(page, 'Preview the text');
}

const THREE =
  'test set,kind,set up\nOne,positive,a\nTwo,negative,b\nThree,boundary,c\n';

// The saved work, without what an import makes new.
const savedSets = async (page) =>
  JSON.parse(await savedText(page)).sets.map((item) => ({
    ...item,
    id: 0,
    updatedAt: 0,
    renamed: 0,
    cases: item.cases.map((one) => ({ ...one, id: 0 })),
  }));

test('AC-31: an exported CSV comes back with nothing lost', async ({
  page,
}) => {
  await rule(page).fill('=1+1, "quoted"');
  await addCase(page, 'Positive', 'a, "b"');
  await cell(page, 'Test data', 1).fill('=2');
  await addCase(page, 'Negative', '');
  await cell(page, 'Steps', 2).fill('LINES');
  await titleField(page).fill('Twin');
  await titleField(page).press('Enter');
  await press(page, 'Duplicate test set');
  await titleField(page).fill('Twin');
  await titleField(page).press('Enter');
  await newSet(page, 'No cases');
  await showList(page);
  const backup = await download(page, 'Download backup');
  // Fields hold one line, so a line break comes in with a backup.
  await restoreFile(page, backup.text.replaceAll('LINES', 'one\\ntwo'));
  await press(page, 'Replace my test sets');
  await expectSaved(page, 'one\\ntwo');
  const before = await savedSets(page);
  expect(before).toHaveLength(3);
  if (isPhone(page))
    await list(page)
      .getByRole('button', { includeHidden: true })
      .first()
      .click();
  const { text } = await download(page, 'Download CSV');

  for (let left = 3; left > 0; left -= 1) {
    if (isPhone(page) && left < 3) {
      await list(page)
        .getByRole('button', { includeHidden: true })
        .first()
        .click();
    }
    await press(page, 'Delete test set');
    // On a phone the editor is still closing. In between, the menu is in the sidebar.
    await expect(
      list(page).getByRole('button', { includeHidden: true }),
    ).toHaveCount(left - 1);
    if (left > 1) await expectItems(page);
    else
      await expect(
        page.getByRole('button', { name: 'Import test sets', exact: true }),
      ).toBeVisible();
  }
  await press(page, 'Import test sets');
  await chooseCsv(page, text);
  await press(page, 'Add 3 test sets');
  await expect(titleField(page)).toHaveValue('No cases');
  await expect.poll(() => savedSets(page)).toEqual(before);
});

test('AC-32, AC-33: copied Markdown can be pasted in', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const steps = 'Check "Expected:" shows. Steps: 2.';
  await rule(page).fill('A rule.');
  await addCase(page, 'Positive', 'it works.');
  await cell(page, 'Steps', 1).fill(steps);
  await addCase(page, 'Boundary', 'refused');
  await cell(page, 'Test data', 2).fill('books: 5');
  const text = await copied(page);
  await openImport(page);
  await pasteSets(page, text);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'A rule.2 cases. No negative case yet',
  ]);
  await press(page, 'Add 1 test set');
  await expect(rule(page)).toHaveValue('A rule.');
  await expect(cell(page, 'Steps', 1)).toHaveValue(steps);
  await expect(cell(page, 'Expected result', 1)).toHaveValue('it works.');
  await expect(cell(page, 'Test data', 2)).toHaveValue('books: 5');
  await expect(kind(page, 2)).toHaveValue('boundary');
});

test('AC-34, AC-39: an import adds to the end, and Undo takes it all back', async ({
  page,
}) => {
  await rule(page).fill('Mine');
  await newSet(page, 'Mine too');
  await expectSaved(page, 'Mine too');
  const before = await savedSets(page);
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 test sets');
  await expect(toast(page)).toContainText('Added 3 test sets.');
  await expect(titleField(page)).toHaveValue('One');
  await showList(page);
  await expect
    .poll(() => titles(page))
    .toEqual(['Mine too', 'Mine', 'One', 'Two', 'Three']);
  await expectSaved(page, 'Three');
  expect((await savedSets(page)).slice(0, 2)).toEqual(before);
  await undo(page).click();
  await expect.poll(() => titles(page)).toEqual(['Mine too', 'Mine']);
  await expect.poll(() => savedSets(page)).toEqual(before);
});

test('AC-35: cancelling adds nothing', async ({ page }) => {
  await rule(page).fill('Mine');
  await openImport(page);
  await chooseCsv(page, THREE);
  await expect(canAdd(page).getByRole('listitem')).toHaveCount(3);
  await press(page, 'Choose something else');
  await expect(importPanel(page)).toBeFocused();
  await chooseCsv(page, THREE);
  await press(page, 'Cancel');
  await expect(importPanel(page)).toHaveCount(0);
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Mine']);
  expect(await savedText(page)).not.toContain('Three');
});

test('AC-36: a file that cannot be used says why and adds nothing', async ({
  page,
}) => {
  await rule(page).fill('Mine');
  await openImport(page);
  await chooseCsv(page, 'test set,set up\nOne,a\n');
  await expect(notice(page)).toHaveText(
    'The file has no "kind" column. Nothing was added.',
  );
  await chooseCsv(page, 'story,kind,given\nOne,allow,a\n');
  await expect(notice(page)).toContainText('no "test set" column');
  await chooseCsv(page, 'x'.repeat(1024 * 1024 + 1));
  await expect(notice(page)).toContainText('over the limit of 1 MB');
  await pasteSets(page, 'just some words');
  await expect(notice(page)).toContainText('No test sets were found.');
  await press(page, 'Cancel');
  await expect.poll(() => titles(page)).toEqual(['Mine']);
});

test('columns that are not recognized are named', async ({ page }) => {
  await openImport(page);
  await chooseCsv(page, 'test set,kind,expected,data\nOne,positive,a,b\n');
  await expect(importPanel(page)).toContainText(
    'These columns were not used: expected, data.',
  );
  await press(page, 'Choose something else');
  await chooseCsv(page, THREE);
  await expect(canAdd(page)).toBeVisible();
  await expect(importPanel(page)).not.toContainText('not used');
});

test('AC-37: a set that is too long is named, and the good one is offered', async ({
  page,
}) => {
  await openImport(page);
  const long = 'x'.repeat(81);
  await chooseCsv(page, `test set,kind\n${long},positive\nGood,positive\n`);
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    `${long}The title is 81 characters. The limit is 80.`,
  ]);
  await expect(canAdd(page).getByRole('listitem')).toHaveCount(1);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await press(page, 'Add 1 test set');
  await expect(titleField(page)).toHaveValue('Good');
});

test('AC-53: a row with text after its last column is named, and the rest is offered', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(
    page,
    'test set,kind,expected result\nOne,positive,no, because\nGood,positive,yes\n',
  );
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'OneRow 2 has text after its last column. Put quotes around a text with a comma in it.',
  ]);
  await expect(canAdd(page).getByRole('listitem')).toHaveCount(1);
  await press(page, 'Add 1 test set');
  await expect(titleField(page)).toHaveValue('Good');
});

test('AC-38: a file saved by Excel, in another order, is read correctly', async ({
  page,
}) => {
  await openImport(page);
  const text =
    'Kind;Expected result;TEST SET;rule\r\nNegative;no;Caf\u00e9;Jos\u00e9\r\n';
  await chooseCsv(page, Buffer.from(text, 'latin1'));
  await press(page, 'Add 1 test set');
  await expect(titleField(page)).toHaveValue('Caf\u00e9');
  await expect(rule(page)).toHaveValue('Jos\u00e9');
  await expect(cell(page, 'Expected result', 1)).toHaveValue('no');
  await expect(kind(page, 1)).toHaveValue('negative');
});

test('test sets can be imported on the first screen, by keyboard alone', async ({
  page,
}) => {
  await press(page, 'Delete test set');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('button', { name: 'Import test sets' }).focus();
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('## Typed\nRule: It works');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Add 1 test set' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Typed');
  await undo(page).click();
  await expect(
    page.getByRole('button', { name: 'Write your first test set' }),
  ).toBeVisible();
});

test('Undo of an import goes away once an imported set is changed', async ({
  page,
}) => {
  await rule(page).fill('Mine');
  const importThree = async () => {
    await openImport(page);
    await chooseCsv(page, THREE);
    await press(page, 'Add 3 test sets');
    await expect(undo(page)).toBeVisible();
  };
  const changes = [
    () => rule(page).fill('typed'),
    () => titleField(page).fill('typed'),
    () => cell(page, 'Steps', 1).fill('typed'),
    () => kind(page, 1).selectOption({ label: 'Boundary' }),
    () => press(page, 'Add a case'),
  ];
  for (const change of changes) {
    await importThree();
    await change();
    await titleField(page).press('Enter');
    await expect(undo(page)).toHaveCount(0);
  }
  // Changing a set that was there before leaves it.
  await importThree();
  await showList(page);
  await list(page).getByRole('button', { name: 'Mine' }).click();
  await rule(page).fill('Mine, changed');
  await undo(page).click();
  await expect(
    list(page).getByRole('button', { includeHidden: true }),
  ).toHaveCount(16);
  await expectItems(page);
  expect((await titles(page))[0]).toBe('Mine, changed');
});

test('loading the newer work ends the Undo of an import', async ({ page }) => {
  await press(page, 'Delete test set');
  await press(page, 'Import test sets');
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 test sets');
  await expectSaved(page, 'Three');
  await expect(undo(page)).toBeVisible();
  await changeElsewhere(page, 'from the other tab');
  await press(page, 'Load the newer test sets');
  await expect(undo(page)).toHaveCount(0);
  await expect(cell(page, 'Expected result', 1)).toHaveValue(
    'from the other tab',
  );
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

async function copyInstructions(page, context) {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await press(page, 'Copy instructions');
  await expect(toast(page)).toContainText('Copied.');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  return text.replaceAll('\r\n', '\n');
}

test('AC-40, AC-41, AC-46: the copy and the skill hold the same text, and none of mine', async ({
  page,
  context,
}) => {
  await rule(page).fill('My secret rule');
  await addCase(page, 'Positive', 'my secret result');
  await openAgent(page);
  const words = await copyInstructions(page, context);
  const { name, text } = await download(page, 'Download skill');
  expect(name).toBe('write-test-cases.zip');
  const file = (
    await readFile('src/tools/test-case-generator/SKILL.md', 'utf8')
  ).replaceAll('\r\n', '\n');
  expect(text).toContain(file);
  const [, settings, rest] = file.match(/^(---\n.*?\n---\n\n)(.*)$/s);
  expect(settings).toContain('name: write-test-cases');
  expect(words).toBe(rest);
  await expect(agentText(page)).toHaveValue(rest);
  expect(words + text).not.toContain('secret');
});

test('AC-42: the instructions pasted into Import give one ready set', async ({
  page,
  context,
}) => {
  await press(page, 'Delete test set');
  await openAgent(page);
  const words = await copyInstructions(page, context);
  await press(page, 'Import test sets');
  await pasteSets(page, words);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Borrowing limit6 cases. Ready',
  ]);
  await expect(cannotAdd(page)).toHaveCount(0);
});

test('AC-43: a blocked copy says so and selects the text', async ({ page }) => {
  await openAgent(page);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
  });
  await press(page, 'Copy instructions');
  await expect(notice(page)).toContainText('Your browser blocked copying.');
  await expect(agentText(page)).toBeFocused();
  const isAllSelected = await agentText(page).evaluate(
    (box) => box.selectionStart === 0 && box.selectionEnd === box.value.length,
  );
  expect(isAllSelected).toBe(true);
});

test('AC-44, AC-45: the zip holds one folder with a skill agents accept', async ({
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
    'write-test-cases/SKILL.md',
  );
  expect(bytes.toString('utf8')).toMatch(
    /\nname: [a-z0-9-]{1,64}\r?\ndescription: .{1,200}\r?\n---/,
  );
});

const titleStops = [
  'Test set title',
  'Export',
  'More for this test set',
  'What are you testing?',
];
const formStops = [
  'Set up',
  'Steps',
  'Expected result',
  'This check has a limit',
  'What is limited',
  'Lowest allowed',
  'Highest allowed',
  'Smallest step',
  'Draft the cases',
];
const caseStops = (row) => [
  `Kind, case ${row}`,
  `Set up, case ${row}`,
  `Steps, case ${row}`,
  `Test data, case ${row}`,
  `Expected result, case ${row}`,
  `Delete case ${row}`,
];

test('AC-47: Tab reaches everything in the editor, in order, with a full ring', async ({
  page,
}) => {
  await rule(page).fill('Mine');
  await addCase(page, 'Positive', 'some longer words in here');
  await addCase(page, 'Negative', '');
  await addCase(page, 'Boundary');
  await press(page, 'Delete case 3');
  const stops = await unfoldRows(page, [
    'Draft more cases',
    ...caseStops(1),
    ...caseStops(2),
    'Add a case',
  ]);
  await goToTop(page);
  await expectTabOrder(page, [
    ...itemStops(page, 'test set', 'test sets', ['MineNo boundary case yet']),
    ...titleStops,
    ...stops,
    AGENT_ROW,
    'Add a boundary case',
    'Read the guide',
    'Undo',
  ]);
  // Undo is last.
  await expectPageEnd(page);
  await expectMenu(page, 'Export', ['Copy as Markdown', 'Download CSV']);
  await expectMenu(page, 'More for this test set', [
    'Duplicate test set',
    'Delete test set',
  ]);
  await showList(page);
  await expectMenu(page, 'More for your test sets', [
    'Import test sets',
    'Download backup',
    'Restore backup',
  ]);
});

test('AC-47: Tab reaches every field of the drafting form', async ({
  page,
}) => {
  await rule(page).fill('Mine');
  await fillCheck(page, { lowest: '1' });
  await goToTop(page);
  await expectTabOrder(page, [
    ...itemStops(page, 'test set', 'test sets', ['MineNo cases yet']),
    ...titleStops,
    ...formStops,
    'Add a case',
    AGENT_ROW,
    'Go to the check',
    'Read the guide',
  ]);
});

test('AC-47: Tab goes through the drafting form once it is a row', async ({
  page,
}) => {
  await rule(page).fill('Mine');
  await addCase(page, 'Positive');
  await draftRow(page).click();
  await fillCheck(page, { lowest: '1' });
  const stops = await unfoldRows(page, [...caseStops(1), 'Add a case']);
  await draftRow(page).focus();
  await expectTabOrder(page, [...formStops, ...stops]);
});

test('AC-47: a ready set is written, copied and deleted by keyboard alone', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { keyboard } = page;
  const tab = async (times = 1) => {
    for (let i = 0; i < times; i += 1) await keyboard.press('Tab');
  };
  await rule(page).focus();
  await keyboard.type('Members can borrow up to 5 books');
  await tab();
  await keyboard.type('a member');
  await tab();
  await keyboard.type('they borrow books');
  await tab();
  await keyboard.type('it is recorded');
  await tab();
  await keyboard.press('Space');
  await tab();
  await keyboard.type('books');
  await tab(2);
  await keyboard.type('5');
  await keyboard.press('Enter');
  await expect(caseRows(page)).toHaveCount(4);
  await expect(draftRow(page)).toBeFocused();

  // The callout leads through what is still empty.
  const next = page.getByRole('button', { name: 'Finish the next case' });
  for (const [column, row] of [
    ['Set up', 2],
    ['Expected result', 2],
    ['Expected result', 4],
  ]) {
    await next.focus();
    await keyboard.press('Enter');
    await expect(cell(page, column, row)).toBeFocused();
    await keyboard.type('filled in');
  }
  await expectStatus(page, 'Ready');
  await page.getByRole('button', { name: 'Copy as Markdown' }).focus();
  await keyboard.press('Enter');
  await expect(toast(page)).toContainText('Copied.');
  await page.getByRole('button', { name: 'Delete test set' }).focus();
  await keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Write your first test set' }),
  ).toBeVisible();
  await keyboard.press('Control+z');
  await expect(caseRows(page)).toHaveCount(4);
});

const firstScreen = [
  'Write your first test set',
  'See it with sample test sets',
  'Import test sets',
  'Restore backup',
  AGENT_ROW,
];

test('the first screen says what the tool does, and Tab reaches all of it', async ({
  page,
}) => {
  await press(page, 'Delete test set');
  await expectSaved(page, '"sets":[]');
  await page.evaluate((key) => localStorage.setItem(key, '{'), KEY);
  await page.reload();
  await expect(notice(page)).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Write the test cases that prove a rule',
    }),
  ).toBeVisible();
  await expect(page.getByText(/^Turn one rule into the test/)).toBeVisible();
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
  await expect(list(page)).toHaveCount(0);
  await goToTop(page);
  await expectTabOrder(page, [
    ...headerStops(page),
    'Download the saved file',
    'Start again',
    ...firstScreen,
  ]);
  await expectPageEnd(page);
});

test('AC-48: the page does not scroll sideways, and the table has its own scroll', async ({
  page,
}) => {
  const word = 'x'.repeat(80);
  await rule(page).fill(word);
  await fillCheck(page, { lowest: '1', highest: '5' });
  await addCase(page, 'Positive', word);
  await cell(page, 'Test data', 1).fill(word);
  await openAgent(page);
  const extra = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
  expect(await extra()).toBeLessThanOrEqual(0);
  await draftRow(page).click();
  await expect(field(page, 'Highest allowed')).toBeVisible();
  expect(await extra()).toBeLessThanOrEqual(0);
  if (!isPhone(page)) return;
  const box = page.getByRole('table', { name: 'Test cases' }).locator('..');
  const sizes = await box.evaluate((element) => {
    element.scrollLeft = 1000;
    return {
      hides: element.scrollWidth > element.clientWidth,
      scrolled: element.scrollLeft > 0,
      inside: element.getBoundingClientRect().right <= window.innerWidth,
    };
  });
  // What has no room in a row waits until it is unfolded.
  expect(sizes).toEqual({ hides: false, scrolled: false, inside: true });
  expect(await extra()).toBeLessThanOrEqual(0);
});

test('AC-48: a long limit name wraps in the message about a new limit', async ({
  page,
}) => {
  await fillCheck(page, { name: 'x'.repeat(80), highest: '5' });
  await draftButton(page).click();
  await cell(page, 'Expected result', 4).fill('refused');
  await draftRow(page).click();
  await field(page, 'Highest allowed').fill('6');
  await draftButton(page).click();
  await expect(notice(page)).toContainText('may not fit the new limit');
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
});

test("the browser's back button returns to the list, then leaves", async ({
  page,
}) => {
  await rule(page).fill('Mine');
  await expectSaved(page, 'Mine');
  await page.goto('/');
  await page.goto(TOOL);
  const item = list(page).getByRole('button', { name: 'Mine' });
  await item.click();
  await expect(rule(page)).toBeVisible();
  if (isPhone(page)) {
    await page.goBack();
    await expect(item).toBeFocused();
    await expect(rule(page)).toBeHidden();
    // The button on the page goes the same way back, so nothing piles up.
    await item.click();
    await showList(page);
  }
  await page.goBack();
  await expect(page).toHaveURL('/');
});

test('a refresh keeps the set open, and a new visit starts at the list', async ({
  page,
}) => {
  await rule(page).fill('Mine');
  await expectSaved(page, 'Mine');
  await page.reload();
  await expect(rule(page)).toBeVisible();
  await expect(rule(page)).toHaveValue('Mine');
  const visit = await page.context().newPage();
  await visit.goto(TOOL);
  await expectItems(visit);
  if (isPhone(page)) await expect(rule(visit)).toBeHidden();
});

const heading = (page, name) => page.getByRole('heading', { name });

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

test('the guide opens from the counts at its top, and the work is kept', async ({
  page,
}) => {
  await rule(page).fill('Kept');
  await page.getByRole('link', { name: 'Read the guide' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/guide`);
  const title = heading(page, 'Why every limit needs a test on each side');
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
  const back = page.getByRole('link', {
    name: 'Back to the test case generator',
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
  for (const link of await page.locator('article li a').all()) {
    expect(await link.getAttribute('href')).toMatch(/^https:\/\//);
  }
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
  expect(file.suggestedFilename()).toBe('test-case-template.xlsx');
  expect(await readFile(await file.path())).toEqual(
    await readFile('src/tools/test-case-generator/template.xlsx'),
  );
});

const NOTE = 'These are sample test sets. Change anything you like.';

test('AC-49: the first screen opens the tool with 12 sample test sets', async ({
  page,
}) => {
  await press(page, 'Delete test set');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page
    .getByRole('link', { name: 'See it with sample test sets' })
    .focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/sample`);
  await expect(page.getByText(NOTE)).toBeVisible();
  const items = list(page).getByRole('button', { includeHidden: true });
  await expect(items).toHaveCount(12);
  const words = await items.allTextContents();
  const ready = words.filter((text) => text.endsWith('Ready')).length;
  expect(ready).toBeGreaterThan(0);
  expect(ready).toBeLessThan(12);
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
});

test('AC-50, AC-51: samples keep their edits and leave my own test sets alone', async ({
  page,
}) => {
  await rule(page).fill('My own');
  await addCase(page, 'Positive', 'mine');
  await expectSaved(page, '"mine"');
  const mine = await savedText(page);
  await page.goto(`${TOOL}/sample`);
  await list(page).getByRole('button', { includeHidden: true }).first().click();
  await rule(page).fill('Changed sample');
  await expectSaved(page, 'Changed sample', 'aw:test-case-generator-sample:v1');
  await press(page, 'Delete test set');
  await expect(
    list(page).getByRole('button', { includeHidden: true }),
  ).toHaveCount(11);
  expect(await savedText(page)).toBe(mine);

  await page.getByRole('link', { name: 'Go to your own test sets' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(TOOL);
  await expect(page.getByText(NOTE)).toHaveCount(0);
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['My own']);
  await list(page).getByRole('button', { includeHidden: true }).click();
  await expect(cell(page, 'Expected result', 1)).toHaveValue('mine');
  expect(await savedText(page)).toBe(mine);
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
  await list(page).getByRole('button', { includeHidden: true }).first().click();
  await press(page, 'Copy as Markdown');
  await expect(page.getByRole('status')).toContainText('Copied.');
  const csv = await download(page, 'Download CSV');
  await openImport(page);
  await chooseCsv(page, csv.text);
  await press(page, 'Add 12 test sets');
  await expect(titleField(page)).toBeVisible();
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await restoreFile(page, text);
  await press(page, 'Replace my test sets');
  await expect(page.getByRole('status')).toContainText('Backup restored.');
  await page.waitForLoadState('networkidle');
  expect([...hosts]).toEqual([new URL(baseURL).host]);
});

test('text under a column with no heading is not lost silently', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(page, 'test set,kind,,test data\nOne,positive,lost,a\n');
  await expect(canAdd(page).getByRole('listitem')).toHaveCount(1);
  await expect(importPanel(page)).toContainText(
    'There is text under a column with no heading. It will not be imported.',
  );
});

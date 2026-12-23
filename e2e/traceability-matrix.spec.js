import { readFile } from 'node:fs/promises';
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

const matrixRows = (page) => table(page, 'The matrix').locator('tbody tr');
const rowsOf = (page) =>
  matrixRows(page).evaluateAll((rows) =>
    rows.map((row) =>
      [...row.cells].map((one) => one.innerText.replace(/\s+/g, ' ').trim()),
    ),
  );
const callout = (page) => page.getByRole('region', { name: 'What is missing' });

async function expectStatus(page, status) {
  await showList(page);
  await expect(list(page).getByRole('button')).toHaveText([
    new RegExp(`${status}$`),
  ]);
}

test('AC-14: a covered and tested requirement has the gap "None"', async ({
  page,
}) => {
  await expect(table(page, 'The matrix')).toHaveCount(0);
  await add(page, 'requirement', 'Book online');
  await add(page, 'story', 'Book', 'R1');
  await add(page, 'test', 'Books once', 'S1');
  expect(await rowsOf(page)).toEqual([['R1 Book online', 'S1', 'T1', 'None']]);
});

test('AC-15: a requirement with nothing for it is a gap', async ({ page }) => {
  await add(page, 'requirement', 'Book online');
  expect(await rowsOf(page)).toEqual([
    ['R1 Book online', '', '', 'No story or test'],
  ]);
  await expectStatus(page, 'Requirement not covered');
});

test('AC-16: a story without a test is a gap', async ({ page }) => {
  await add(page, 'requirement', 'one');
  await add(page, 'story', 'one', 'R1');
  expect(await rowsOf(page)).toEqual([['R1 one', 'S1', '', 'S1 has no test']]);
  await expectStatus(page, 'Story with no test');
});

test('AC-17: a story nobody asked for has its own row', async ({ page }) => {
  await add(page, 'requirement', 'one', 'Later');
  await add(page, 'story', 'one');
  await add(page, 'test', 'one', 'S1');
  expect(await rowsOf(page)).toEqual([
    ['R1 one', '', '', 'Left out: Later'],
    ['No requirement', 'S1', 'T1', 'S1 has no requirement'],
  ]);
  await expectStatus(page, 'Story with no requirement');
});

test('AC-18: a test that checks nothing comes last', async ({ page }) => {
  await add(page, 'requirement', 'one');
  await add(page, 'test', 'one');
  await add(page, 'test', 'two', 'R1');
  expect(await rowsOf(page)).toEqual([
    ['R1 one', '', 'T2', 'None'],
    ['No requirement', '', 'T1', 'T1 checks nothing'],
  ]);
  await expectStatus(page, 'Test that checks nothing');
});

test('AC-19: a link to something that is not there is named', async ({
  page,
}) => {
  await add(page, 'requirement', 'one');
  await add(page, 'story', 'one', 'R9');
  const gap = 'S1 points to R9, which is not in this matrix';
  await expect(matrixRows(page).last()).toContainText(gap);
  await expect(callout(page)).toContainText(`${gap}.`);
  await callout(page).getByRole('button', { name: 'Go to the link' }).click();
  await expect(cell(page, 'For requirement, story 1')).toBeFocused();
  await expectStatus(page, 'Fix a link');
});

test('AC-20: a link to the wrong kind of row is named', async ({ page }) => {
  await add(page, 'requirement', 'one');
  await add(page, 'story', 'one', 'R1');
  await add(page, 'story', 'two', 'S1');
  await expect(matrixRows(page).last()).toContainText(
    'S2 points to S1, which is not a requirement',
  );
  await expectStatus(page, 'Fix a link');
});

test('AC-21: a row without text is named', async ({ page }) => {
  await add(page, 'requirement', 'one');
  await add(page, 'story', '', 'R1');
  await expect(matrixRows(page).first()).toContainText('S1 has no text');
  await callout(page).getByRole('button', { name: 'Go to S1' }).click();
  await expect(cell(page, 'Story, story 1')).toBeFocused();
  await expectStatus(page, 'Finish the rows');
});

test('AC-22: a test alone covers a requirement', async ({ page }) => {
  await add(page, 'requirement', 'Fast');
  await add(page, 'test', 'Two seconds', 'R1');
  expect(await rowsOf(page)).toEqual([['R1 Fast', '', 'T1', 'None']]);
  await expectStatus(page, 'Ready');
});

test('AC-23: the gap names the one story that is not tested', async ({
  page,
}) => {
  await add(page, 'requirement', 'one');
  await add(page, 'story', 'one', 'R1');
  await add(page, 'story', 'two', 'R1');
  await add(page, 'test', 'one', 'S1');
  expect(await rowsOf(page)).toEqual([
    ['R1 one', 'S1, S2', 'T1', 'S2 has no test'],
  ]);
});

const counts = (page) =>
  page.getByRole('list', { name: 'Counts' }).getByRole('listitem');

test('AC-24: a requirement left out for a reason is no gap', async ({
  page,
}) => {
  await add(page, 'requirement', 'Invite a friend', 'Moved to release 2');
  expect(await rowsOf(page)).toEqual([
    ['R1 Invite a friend', '', '', 'Left out: Moved to release 2'],
  ]);
  await expect(counts(page)).toHaveText([
    '1 requirement',
    '0 stories',
    '0 tests',
    '1 left out',
    '0 gaps',
  ]);
  await expectStatus(page, 'Ready');
});

test('AC-25: a story for two requirements shows once in each', async ({
  page,
}) => {
  await add(page, 'requirement', 'one');
  await add(page, 'requirement', 'two');
  await add(page, 'story', 'one', 'r1; R2 ,R1');
  expect((await rowsOf(page)).map(([, stories]) => stories)).toEqual([
    'S1',
    'S1',
  ]);
});

test('AC-26, AC-27: the callout leads by keyboard to a ready matrix', async ({
  page,
}) => {
  const go = async (name) => {
    await callout(page).getByRole('button', { name, exact: true }).focus();
    await page.keyboard.press('Enter');
  };
  await go('Add a requirement');
  await expect(cell(page, 'Requirement, requirement 1')).toBeFocused();
  await page.keyboard.type('Book online');
  await changeReference(page, 'requirement 1', 'R4');
  await expect(callout(page)).toContainText('Nothing covers R4 yet.');
  await go('Add a story for R4');
  await expect(cell(page, 'Story, story 1')).toBeFocused();
  await expect(cell(page, 'For requirement, story 1')).toHaveValue('R4');
  await page.keyboard.type('Book a class');
  await go('Add a test for S1');
  await expect(cell(page, 'Test, test 1')).toBeFocused();
  await page.keyboard.type('Books once');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-28: a story with two problems is one gap', async ({ page }) => {
  await add(page, 'requirement', 'one', 'Later');
  await add(page, 'story', 'one');
  await expect(matrixRows(page).last()).toContainText('S1 has no requirement');
  await expect(matrixRows(page).last()).toContainText('S1 has no test');
  await expect(counts(page).last()).toHaveText('1 gap');
});

const KEY = 'aw:traceability-matrix:v1';
const SAMPLE_KEY = 'aw:traceability-matrix-sample:v1';
const savedText = (page, key = KEY) =>
  page.evaluate((name) => localStorage.getItem(name), key);
const expectSaved = (page, text, key) =>
  expect.poll(() => savedText(page, key)).toContain(text);
const titles = (page) =>
  list(page)
    .getByRole('button')
    .evaluateAll((items) => items.map((item) => item.firstChild.textContent));

async function newMatrix(page, title) {
  await showList(page);
  await press(page, 'New matrix');
  await titleField(page).fill(title);
  await titleField(page).press('Enter');
}

async function openMatrix(page, title) {
  await showList(page);
  await list(page).getByRole('button', { name: title }).click();
}

test('AC-29: a refresh keeps all three lists and the open matrix', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await add(page, 'requirement', 'one', 'Later');
  await add(page, 'story', 'two', 'R1');
  await add(page, 'test', 'three', 'S1');
  const before = await rowsOf(page);
  await newMatrix(page, 'Second');
  await openMatrix(page, 'Mine');
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(titleField(page)).toHaveValue('Mine');
  expect(await rowsOf(page)).toEqual(before);
  await expect(cell(page, 'Left out because, requirement 1')).toHaveValue(
    'Later',
  );
  await expect(cell(page, 'Checks, test 1')).toHaveValue('S1');
  await showList(page);
  expect(await titles(page)).toEqual(['Second', 'Mine']);
  await expect(alert(page)).toHaveCount(0);
});

test('leaving the page at once loses nothing', async ({ page }) => {
  await add(page, 'requirement', 'Half typed');
  await page.reload();
  await expect(cell(page, 'Requirement, requirement 1')).toHaveValue(
    'Half typed',
  );
});

for (const [name, words] of [
  ['SecurityError', 'blocking storage'],
  ['QuotaExceededError', 'storage is full'],
]) {
  test(`AC-30: a failed save says so and keeps the work: ${name}`, async ({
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
    await add(page, 'requirement', 'Kept on screen');
    await expect(alert(page)).toContainText('Your work could not be saved.');
    await expect(alert(page)).toContainText(words);
    await expect(cell(page, 'Requirement, requirement 1')).toHaveValue(
      'Kept on screen',
    );
    await page.evaluate(() => window.repair());
    await press(page, 'Try again');
    await expect(alert(page)).toHaveCount(0);
    await expectSaved(page, 'Kept on screen');
  });
}

for (const [name, bad] of [
  ['broken text', '{"matrices":[{"ti'],
  ['the wrong shape', '{"matrices":[{"id":"a"}],"selectedId":null}'],
]) {
  test(`unreadable work is kept until "Start again": ${name}`, async ({
    page,
  }) => {
    await expectSaved(page, 'Untitled matrix');
    await page.evaluate(
      ([key, text]) => localStorage.setItem(key, text),
      [KEY, bad],
    );
    await page.reload();
    await expect(alert(page)).toHaveText(
      'Your saved matrices could not be read. They have not been changed.',
    );
    await press(page, 'Start your first matrix');
    await titleField(page).fill('someone new');
    await page.waitForTimeout(600);
    expect(await savedText(page)).toBe(bad);
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      press(page, 'Download the saved file'),
    ]);
    expect(await readFile(await file.path(), 'utf8')).toBe(bad);
    await press(page, 'Start again');
    await expectSaved(page, 'someone new');
  });
}

test('two tabs: either version can be kept, and a paste is then kept too', async ({
  page,
}) => {
  await titleField(page).fill('first tab');
  await expectSaved(page, 'first tab');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await list(other).getByRole('button').click();
  await titleField(other).fill('second tab');
  await expectSaved(other, 'second tab');
  await expect(alert(page)).toHaveText(
    'Your matrices were changed in another tab.',
  );
  await paste(page, 'requirements', 'not saved');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(600);
  expect(await savedText(page)).toContain('second tab');
  await press(page, 'Load the newer matrices');
  await expect(titleField(page)).toHaveValue('second tab');
  await expect(undo(page)).toHaveCount(0);
  await titleField(page).fill('third');
  await expectSaved(page, 'third');
  await press(other, 'Keep what is here');
  await expectSaved(other, 'second tab');
});

test('loading the newer work keeps the Undo of a delete that still fits', async ({
  page,
}) => {
  await titleField(page).fill('First');
  await add(page, 'requirement', 'one');
  await expectSaved(page, 'one');
  const other = await page.context().newPage();
  const change = async (title) => {
    await other.goto(TOOL);
    // A refresh on a phone keeps the matrix open.
    await expect(
      list(other).or(titleField(other)).filter({ visible: true }).first(),
    ).toBeVisible();
    if (await list(other).isVisible()) {
      await list(other).getByRole('button').click();
    }
    if (title) await titleField(other).fill(title);
    else await press(other, 'Delete matrix');
    await expectSaved(other, title ?? '"matrices":[]');
  };
  await press(page, 'Delete requirement 1');
  await expect.poll(() => savedText(page)).not.toContain('one');
  await change('Newer');
  await press(page, 'Load the newer matrices');
  await expect(titleField(page)).toHaveValue('Newer');
  await undo(page).click();
  await expect(cell(page, 'Requirement, requirement 1')).toHaveValue('one');
  await expectSaved(page, 'one');

  await press(page, 'Delete requirement 1');
  await expect.poll(() => savedText(page)).not.toContain('one');
  await change();
  await press(page, 'Load the newer matrices');
  await expect(
    page.getByRole('button', { name: 'Start your first matrix' }),
  ).toBeVisible();
  await expect(undo(page)).toHaveCount(0);
});

test('AC-31: a deleted matrix comes back in its place with its rows', async ({
  page,
}) => {
  await titleField(page).fill('Bottom');
  await newMatrix(page, 'Middle');
  await add(page, 'requirement', 'one');
  await add(page, 'story', 'two', 'R1');
  const before = await rowsOf(page);
  await newMatrix(page, 'Top');
  await openMatrix(page, 'Middle');
  await press(page, 'Delete matrix');
  await expect(status(page)).toContainText('Deleted.');
  await expect(list(page)).toBeVisible();
  expect(await titles(page)).toEqual(['Top', 'Bottom']);
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Middle');
  expect(await rowsOf(page)).toEqual(before);
  await showList(page);
  expect(await titles(page)).toEqual(['Top', 'Middle', 'Bottom']);
});

test('the only matrix is deleted and brought back by keyboard', async ({
  page,
}) => {
  await titleField(page).fill('Only one');
  await page.getByRole('button', { name: 'Delete matrix' }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Start your first matrix' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.keyboard.press('Tab');
  await expect(undo(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Only one');
});

test('an open paste box does not take the focus after a delete', async ({
  page,
}) => {
  await titleField(page).fill('Below');
  await press(page, 'Add several stories at once');
  await newMatrix(page, 'Above');
  await press(page, 'Delete matrix');
  await expect(status(page)).toContainText('Deleted.');
  await page.waitForTimeout(200); // Long enough for a box to take it.
  await expect(page.locator('[data-paste]:focus')).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(titleField(page)).toHaveValue('Above');
});

test('AC-32: a deleted requirement leaves a gap until Undo', async ({
  page,
}) => {
  await add(page, 'requirement', 'one');
  await add(page, 'story', 'one', 'R1');
  await add(page, 'test', 'one', 'S1');
  await press(page, 'Delete requirement 1');
  await expect(matrixRows(page)).toContainText(
    'S1 points to R1, which is not in this matrix',
  );
  await undo(page).click();
  expect(await rowsOf(page)).toEqual([['R1 one', 'S1', 'T1', 'None']]);
  await expect(cell(page, 'Requirement, requirement 1')).toBeFocused();
});

test('AC-33: a row added after a delete leaves its number free', async ({
  page,
}) => {
  for (const text of ['one', 'two', 'three']) {
    await add(page, 'requirement', text);
  }
  await press(page, 'Delete requirement 3');
  await add(page, 'requirement', 'four');
  expect(await references(page, 'Requirements')).toEqual(['R1', 'R2', 'R4']);
  await undo(page).click();
  expect(await references(page, 'Requirements')).toEqual([
    'R1',
    'R2',
    'R3',
    'R4',
  ]);
  expect(await values(page, 'Requirements', 'Requirement')).toEqual([
    'one',
    'two',
    'three',
    'four',
  ]);
});

test('AC-34: a deleted story follows a changed reference', async ({ page }) => {
  await add(page, 'requirement', 'one');
  await add(page, 'story', 'one', 'R1');
  await press(page, 'Delete story 1');
  await changeReference(page, 'requirement 1', 'REQ-014');
  await undo(page).click();
  await expect(cell(page, 'For requirement, story 1')).toHaveValue('REQ-014');
});

test('a copy has the same rows and can be changed on its own', async ({
  page,
}) => {
  await titleField(page).fill('First');
  await add(page, 'requirement', 'one');
  await press(page, 'Duplicate matrix');
  await expect(titleField(page)).toHaveValue('Copy of First');
  await cell(page, 'Requirement, requirement 1').fill('changed');
  await showList(page);
  expect(await titles(page)).toEqual(['Copy of First', 'First']);
  await list(page).getByRole('button').last().click();
  await expect(cell(page, 'Requirement, requirement 1')).toHaveValue('one');
});

test('samples are saved apart, and can all be brought back', async ({
  page,
}) => {
  await titleField(page).fill('My own');
  await expectSaved(page, 'My own');
  const mine = await savedText(page);
  const sample = JSON.parse(
    await readFile('src/tools/traceability-matrix/sample.json', 'utf8'),
  );
  const one = { matrices: sample.matrices.slice(0, 1), selectedId: null };
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAMPLE_KEY, JSON.stringify(one)],
  );
  await page.goto(`${TOOL}/sample`);
  await list(page).getByRole('button').click();
  await press(page, 'Delete matrix');
  await press(page, 'Bring back the sample matrices');
  await expect(list(page).getByRole('button')).toHaveCount(12);
  await expect(undo(page)).toHaveCount(0);
  await expect(page.getByRole('main')).toBeFocused();
  await list(page).getByRole('button', { name: 'Library loans' }).click();
  await titleField(page).fill('Kept after a refresh');
  await expectSaved(page, 'Kept after a refresh', SAMPLE_KEY);
  await page.reload();
  await expect(titleField(page)).toHaveValue('Kept after a refresh');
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

async function copied(page, name) {
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await press(page, name);
  await expect(status(page)).toContainText('Copied.');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  return text.replaceAll('\r\n', '\n');
}

test('AC-35, AC-36: the matrix is copied as Markdown, and as a table', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await titleField(page).fill('Release 1');
  await add(page, 'requirement', 'Book online');
  await add(page, 'requirement', 'Invite a friend');
  await add(page, 'story', 'Book a class', 'R1');
  await add(page, 'test', 'Books once', 'S1');
  expect(await copied(page, 'Copy as Markdown')).toBe(`## Release 1

- **Requirement R1.** Book online.
- **Requirement R2.** Invite a friend.
- **Story S1.** Book a class. For: R1
- **Test T1.** Books once. Checks: S1

| Requirement | Stories | Tests | Gap |
|---|---|---|---|
| R1 Book online | S1 | T1 | None |
| R2 Invite a friend |  |  | No story or test |
`);
  expect(await copied(page, 'Copy table')).toBe(
    [
      'Requirement\tStories\tTests\tGap',
      'R1 Book online\tS1\tT1\tNone',
      'R2 Invite a friend\t\t\tNo story or test',
    ].join('\n'),
  );
});

test('a blocked copy says so, and closes', async ({ page }) => {
  await add(page, 'requirement', 'one');
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
  });
  for (const [name, what] of [
    ['Copy as Markdown', 'matrix'],
    ['Copy table', 'table'],
  ]) {
    await press(page, name);
    await expect(alert(page)).toContainText(
      `The ${what} could not be copied. Your browser blocked it.`,
    );
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
  }
});

test('AC-37, AC-38, AC-39: the CSV has every row and keeps awkward text', async ({
  page,
}) => {
  await titleField(page).fill('No rows');
  await newMatrix(page, 'Awkward');
  await add(page, 'requirement', 'a, "b"');
  await add(page, 'requirement', '=1+1', 'Later');
  await changeReference(page, 'requirement 1', '1.1');
  await changeReference(page, 'requirement 2', '1.10');
  await add(page, 'story', 'LINES', '1.10, 1.1');
  await newMatrix(page, 'Third');
  await add(page, 'test', 'one');
  await showList(page);
  // Fields hold one line, so a line break comes in with a backup.
  const backup = await download(page, 'Download backup');
  await restoreFile(page, backup.text.replace('LINES', 'one\\ntwo'));
  await press(page, 'Replace my matrices');
  await list(page).getByRole('button', { name: 'Awkward' }).click();
  const { name, text } = await download(page, 'Download CSV');
  expect(name).toBe('traceability-matrix.csv');
  expect(text).toBe(
    [
      '\uFEFFmatrix,kind,reference,text,links to,left out because,gap,matrix number',
      'Third,test,T1,one,,,T1 checks nothing,1',
      `Awkward,requirement,'1.1,"a, ""b""",,,None,2`,
      "Awkward,requirement,'1.10,'=1+1,,Later,None,2",
      `Awkward,story,S1,"one\ntwo","'1.10, 1.1",,S1 has no test,2`,
      'No rows,,,,,,,3',
      '',
    ].join('\r\n'),
  );
});

test('AC-40: a restore asks first, and cancelling changes nothing', async ({
  page,
}) => {
  await titleField(page).fill('In the backup');
  await add(page, 'requirement', 'one', 'Later');
  await showList(page);
  const backup = await download(page, 'Download backup');
  expect(backup.name).toMatch(/^matrices-backup-\d{4}-\d\d-\d\d\.json$/);
  await list(page).getByRole('button').click();
  await titleField(page).fill('Changed');
  await newMatrix(page, 'Newer');
  await showList(page);
  await restoreFile(page, backup.text);
  await expect(alert(page)).toHaveText(
    'Replace your 2 matrices with the one in this backup?',
  );
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Replace my matrices' }),
  ).toBeFocused();
  await press(page, 'Cancel');
  await expect(alert(page)).toHaveCount(0);
  expect(await titles(page)).toEqual(['Newer', 'Changed']);

  await restoreFile(page, backup.text);
  await press(page, 'Replace my matrices');
  await expect(status(page)).toContainText('Backup restored.');
  await expect.poll(() => titles(page)).toEqual(['In the backup']);
  await expectSaved(page, 'In the backup');
  await page.reload();
  if (isPhone(page)) await list(page).getByRole('button').click();
  await expect(cell(page, 'Left out because, requirement 1')).toHaveValue(
    'Later',
  );
});

test('a backup is restored at once from the first screen', async ({ page }) => {
  await titleField(page).fill('Moved');
  await showList(page);
  const { text } = await download(page, 'Download backup');
  // Deleting the last matrix also ends a question about a backup.
  await restoreFile(page, text);
  await expect(alert(page)).toBeVisible();
  if (isPhone(page)) await list(page).getByRole('button').click();
  await press(page, 'Delete matrix');
  await expect(alert(page)).toHaveCount(0);
  await restoreFile(page, text);
  await expect(list(page).getByRole('button')).toContainText('Moved');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(alert(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
});

test('AC-41: a file that is not a backup changes nothing', async ({ page }) => {
  await titleField(page).fill('Mine');
  await showList(page);
  const sets = await readFile(
    'src/tools/test-case-generator/sample.json',
    'utf8',
  );
  for (const text of ['not a backup', '{"matrices":[{"id":1}]}', sets]) {
    await restoreFile(page, text);
    await expect(alert(page)).toHaveText(
      'That file could not be read as a backup. Nothing has changed.',
    );
    expect(await titles(page)).toEqual(['Mine']);
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
  }
});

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

import { readFile } from 'node:fs/promises';
import { expectItems, showItems } from './frame.js';
import { unfoldAll } from './reveal.js';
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

// Every criterion in specs/traceability-matrix.md.

const TOOL = '/tools/traceability-matrix';
const isPhone = (page) => page.viewportSize().width < 700;
// Without room beside the page the list is out of sight. What is in it counts too.
const list = (page) =>
  page.getByRole('list', { name: 'Your matrices', includeHidden: true });
const titleField = (page) =>
  page.getByRole('textbox', { name: 'Matrix title' });
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) await press(page, 'Back to your matrices');
  else await showItems(page);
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
  const items = list(page).getByRole('button', { includeHidden: true });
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
  const items = list(page).getByRole('button', { includeHidden: true });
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
async function values(page, name, column) {
  // Only a phone hides these columns in its rows.
  if (isPhone(page)) await unfoldAll(page);
  return table(page, name)
    .getByRole('textbox', { name: new RegExp(`^${column},`) })
    .evaluateAll((fields) => fields.map(({ value }) => value));
}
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
  const box = page.getByRole('region', { name: EXTRA[kind][2], exact: true });
  const count = await box.locator('[data-row]').count();
  await box.getByRole('button', { name: `Add a ${kind}`, exact: true }).click();
  const [label, extraLabel] = EXTRA[kind];
  const last = (name) => cell(page, `${name}, ${kind} ${count + 1}`);
  await expect(last(label)).toBeFocused();
  if (text) await last(label).fill(text);
  if (extra) await last(extraLabel).fill(extra);
}

async function changeReference(page, row, text) {
  await cell(page, `Reference, ${row}`).fill(text);
  await cell(page, `Reference, ${row}`).press('Enter');
}

async function paste(page, items, text) {
  await press(page, `Add several at once, ${items}`);
  const box = page.getByRole('textbox', {
    name: `Paste ${items}, one per line`,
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
  await expect(
    list(page).getByRole('button', { includeHidden: true }),
  ).toContainText('Ready');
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
  const button = 'Add several at once, requirements';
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
  await expect(page.getByRole('textbox', { name: /^Paste/ })).toBeFocused();
  await expect(box).toHaveValue(text);
  expect(await references(page, 'Requirements')).toEqual(['R1']);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(box).toHaveCount(0);
});

test('text to paste stays when I look at another matrix', async ({ page }) => {
  await press(page, 'Add several at once, stories');
  const box = page.getByRole('textbox', { name: /^Paste stories/ });
  await box.fill('Not added yet');
  await press(page, 'Add several at once, stories');
  await expect(box).toBeFocused();
  await showList(page);
  await press(page, 'New matrix');
  await expect(box).toHaveCount(0);
  await showList(page);
  await list(page).getByRole('button', { includeHidden: true }).last().click();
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
  await expect(
    list(page).getByRole('button', { includeHidden: true }),
  ).toHaveText([new RegExp(`${status}$`)]);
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
    .getByRole('button', { includeHidden: true })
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
  await expect.poll(() => titles(page)).toEqual(['Second', 'Mine']);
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
    // Or the message comes while the button is pressed, and moves it away.
    await expectSaved(page, 'Untitled matrix');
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
  if (isPhone(other))
    await list(other).getByRole('button', { includeHidden: true }).click();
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
      await list(other).getByRole('button', { includeHidden: true }).click();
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
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Bottom']);
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Middle');
  expect(await rowsOf(page)).toEqual(before);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Middle', 'Bottom']);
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
  await press(page, 'Add several at once, stories');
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
  await expect.poll(() => titles(page)).toEqual(['Copy of First', 'First']);
  await list(page).getByRole('button', { includeHidden: true }).last().click();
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
  await list(page).getByRole('button', { includeHidden: true }).click();
  await press(page, 'Delete matrix');
  await press(page, 'Bring back the sample matrices');
  await expect(
    list(page).getByRole('button', { includeHidden: true }),
  ).toHaveCount(12);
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
  await list(page).getByRole('button', { includeHidden: true }).click();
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
  await expect.poll(() => titles(page)).toEqual(['Newer', 'Changed']);

  await restoreFile(page, backup.text);
  await press(page, 'Replace my matrices');
  await expect(status(page)).toContainText('Backup restored.');
  await expect.poll(() => titles(page)).toEqual(['In the backup']);
  await expectSaved(page, 'In the backup');
  await page.reload();
  if (isPhone(page))
    await list(page).getByRole('button', { includeHidden: true }).click();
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
  if (isPhone(page))
    await list(page).getByRole('button', { includeHidden: true }).click();
  await press(page, 'Delete matrix');
  await expect(alert(page)).toHaveCount(0);
  await restoreFile(page, text);
  await expect(
    list(page).getByRole('button', { includeHidden: true }),
  ).toContainText('Moved');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(alert(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
  await expectItems(page);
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
    await expect.poll(() => titles(page)).toEqual(['Mine']);
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
  }
});

const importPanel = (page) =>
  page.getByRole('region', { name: 'Import matrices' });
const canAdd = (page) => page.getByRole('list', { name: 'Can be added' });
const cannotAdd = (page) => page.getByRole('list', { name: 'Cannot be added' });
const startButton = (page) =>
  page.getByRole('button', { name: 'Start your first matrix' });

async function openImport(page) {
  if (isPhone(page) && !(await list(page).isVisible())) await showList(page);
  await press(page, 'Import matrices');
  await expect(importPanel(page)).toBeFocused();
}

async function chooseCsv(page, content) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Choose a CSV file'),
  ]);
  await chooser.setFiles({
    name: 'matrix.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(content),
  });
}

async function pasteText(page, text) {
  await page.getByRole('textbox', { name: 'Or paste text' }).fill(text);
  await press(page, 'Preview the text');
}

const THREE =
  'matrix,kind,text\nOne,requirement,a\nTwo,story,b\nThree,test,c\n';

// The saved work, without what an import makes new.
const savedMatrices = async (page) =>
  JSON.parse(await savedText(page)).matrices.map((matrix) => {
    const clean = (rows) => rows.map((row) => ({ ...row, id: 0 }));
    return {
      ...matrix,
      id: 0,
      updatedAt: 0,
      requirements: clean(matrix.requirements),
      stories: clean(matrix.stories),
      tests: clean(matrix.tests),
    };
  });

test('AC-39, AC-42: an exported CSV comes back with nothing lost', async ({
  page,
}) => {
  await titleField(page).fill('Twin');
  await add(page, 'requirement', '=1+1, "quoted"');
  await add(page, 'requirement', 'LINES', 'Later, "maybe"');
  await changeReference(page, 'requirement 1', '1.1');
  await changeReference(page, 'requirement 2', '1.10');
  await add(page, 'story', 'one', '1.10; 1.1');
  await press(page, 'Duplicate matrix');
  await titleField(page).fill('Twin');
  await titleField(page).press('Enter');
  await newMatrix(page, 'No rows');
  await showList(page);
  const backup = await download(page, 'Download backup');
  // Fields hold one line, so a line break comes in with a backup.
  await restoreFile(page, backup.text.replaceAll('LINES', 'one\\ntwo'));
  await press(page, 'Replace my matrices');
  await expectSaved(page, 'one\\ntwo');
  const before = await savedMatrices(page);
  expect(before).toHaveLength(3);
  if (isPhone(page))
    await list(page)
      .getByRole('button', { includeHidden: true })
      .first()
      .click();
  const { text } = await download(page, 'Download CSV');

  await showList(page);
  await restoreFile(page, '{"matrices":[],"selectedId":null}');
  await press(page, 'Replace my matrices');
  await press(page, 'Import matrices');
  await chooseCsv(page, text);
  await press(page, 'Add 3 matrices');
  await expect(titleField(page)).toHaveValue('No rows');
  await expect.poll(() => savedMatrices(page)).toEqual(before);
});

test('AC-65: references that Excel takes for dates come back as typed', async ({
  page,
}) => {
  await titleField(page).fill('Dates');
  await add(page, 'requirement', 'one');
  await add(page, 'requirement', 'two');
  await changeReference(page, 'requirement 1', 'DEC-1');
  await changeReference(page, 'requirement 2', 'MAR2');
  await add(page, 'story', 'three', 'DEC-1');
  await add(page, 'story', 'four', 'MAR2');
  const before = await rowsOf(page);
  const { text } = await download(page, 'Download CSV');
  expect(text.match(/'DEC-1/g)).toHaveLength(2);
  expect(text.match(/'MAR2/g)).toHaveLength(2);
  await press(page, 'Delete matrix');
  await press(page, 'Import matrices');
  await chooseCsv(page, text);
  await press(page, 'Add 1 matrix');
  await expect(titleField(page)).toHaveValue('Dates');
  expect(await rowsOf(page)).toEqual(before);
});

test('AC-43, AC-44, AC-45: copied Markdown can be pasted in', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const text = 'Search. For: R9 and Checks: S1.';
  await titleField(page).fill('Release 1');
  await add(page, 'requirement', 'Book online');
  await add(page, 'requirement', 'Invite a friend', 'Left out because: later.');
  await add(page, 'story', text, 'R1');
  await cell(page, 'For requirement, story 1').fill('R1\nR2');
  await add(page, 'story', '', 'R1');
  const before = await rowsOf(page);
  const copy = await copied(page, 'Copy as Markdown');
  await press(page, 'Delete matrix');
  await press(page, 'Import matrices');
  await pasteText(page, copy);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Release 12 requirements, 2 stories, 0 tests. Finish the rows',
  ]);
  await press(page, 'Add 1 matrix');
  await expect(titleField(page)).toHaveValue('Release 1');
  expect(await rowsOf(page)).toEqual(before);
  expect(await values(page, 'Stories', 'Story')).toEqual([text, '']);
  expect(await values(page, 'Stories', 'For requirement')).toEqual([
    'R1, R2',
    'R1',
  ]);
  await expect(cell(page, 'Left out because, requirement 2')).toHaveValue(
    'Left out because: later.',
  );
});

test('AC-46, AC-52: an import adds to the end, and Undo takes it all back', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await newMatrix(page, 'Mine too');
  await expectSaved(page, 'Mine too');
  const before = await savedMatrices(page);
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 matrices');
  await expect(status(page)).toContainText('Added 3 matrices.');
  await expect(titleField(page)).toHaveValue('One');
  await showList(page);
  await expect
    .poll(() => titles(page))
    .toEqual(['Mine too', 'Mine', 'One', 'Two', 'Three']);
  await expectSaved(page, 'Three');
  expect((await savedMatrices(page)).slice(0, 2)).toEqual(before);
  await undo(page).click();
  await expect.poll(() => titles(page)).toEqual(['Mine too', 'Mine']);
  await expect.poll(() => savedMatrices(page)).toEqual(before);
});

test('AC-47: cancelling adds nothing', async ({ page }) => {
  await titleField(page).fill('Mine');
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

test('AC-48: a file that cannot be used says why and adds nothing', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await openImport(page);
  await chooseCsv(page, 'matrix,text\nOne,a\n');
  await expect(alert(page)).toHaveText(
    'The file has no "kind" column. Nothing was added.',
  );
  await chooseCsv(page, 'story,kind,given\nOne,allow,a\n');
  await expect(alert(page)).toContainText('no "matrix" or "text" column');
  await chooseCsv(page, 'x'.repeat(1024 * 1024 + 1));
  await expect(alert(page)).toContainText('over the limit of 1 MB');
  await pasteText(page, 'just some words');
  await expect(alert(page)).toContainText('No matrices were found.');
  await press(page, 'Cancel');
  await expect.poll(() => titles(page)).toEqual(['Mine']);
});

test('AC-49, AC-50: one with a problem is named, and the good one is offered', async ({
  page,
}) => {
  await openImport(page);
  const long = 'x'.repeat(81);
  await chooseCsv(
    page,
    `matrix,kind,reference,text,owner\nTwice,requirement,R1,a\nTwice,story,r1,b\n${long},test,T1,c\nGood,test,T1,c\n`,
  );
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'Twicer1 is used twice.',
    `${long}The title is 81 characters. The limit is 80.`,
  ]);
  await expect(canAdd(page).getByRole('listitem')).toHaveCount(1);
  await expect(importPanel(page)).toContainText(
    'This column was not used: owner.',
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await press(page, 'Add 1 matrix');
  await expect(titleField(page)).toHaveValue('Good');
});

test('AC-51: a file saved by Excel, in another order, is read correctly', async ({
  page,
}) => {
  await openImport(page);
  const text =
    'Links to;Kind;TEXT;matrix\r\n;Requirement;Jos\u00e9;Caf\u00e9\r\nR1;Story;Men\u00fc;Caf\u00e9\r\n';
  await chooseCsv(page, Buffer.from(text, 'latin1'));
  await press(page, 'Add 1 matrix');
  await expect(titleField(page)).toHaveValue('Caf\u00e9');
  expect(await rowsOf(page)).toEqual([
    ['R1 Jos\u00e9', 'S1', '', 'S1 has no test'],
  ]);
  expect(await values(page, 'Stories', 'Story')).toEqual(['Men\u00fc']);
});

test('matrices can be imported on the first screen, by keyboard alone', async ({
  page,
}) => {
  await press(page, 'Delete matrix');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('button', { name: 'Import matrices' }).focus();
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('## Typed\n- Requirement R1. It works');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Add 1 matrix' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Typed');
  await undo(page).click();
  await expect(startButton(page)).toBeVisible();
});

test('Undo of an import goes away once an imported matrix is changed', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  const importThree = async () => {
    await openImport(page);
    await chooseCsv(page, THREE);
    await press(page, 'Add 3 matrices');
    await expect(undo(page)).toBeVisible();
  };
  const changes = [
    () => titleField(page).fill('typed'),
    () => cell(page, 'Requirement, requirement 1').fill('typed'),
    () => changeReference(page, 'requirement 1', 'R7'),
    () => add(page, 'story'),
    () => press(page, 'Add several at once, tests'),
  ];
  for (const change of changes) {
    await importThree();
    await change();
    await titleField(page).press('Enter');
    await expect(undo(page)).toHaveCount(0);
  }
  // Changing a matrix that was there before leaves it.
  await importThree();
  await openMatrix(page, 'Mine');
  await add(page, 'requirement', 'still here');
  await undo(page).click();
  await expect(
    list(page).getByRole('button', { includeHidden: true }),
  ).toHaveCount(16);
  await expectSaved(page, 'still here');
  await expectItems(page);
});

test('loading the newer work ends the Undo of an import', async ({ page }) => {
  await press(page, 'Delete matrix');
  await press(page, 'Import matrices');
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 matrices');
  await expectSaved(page, 'Three');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other))
    await list(other)
      .getByRole('button', { includeHidden: true })
      .first()
      .click();
  await titleField(other).fill('Newer');
  await expectSaved(other, 'Newer');
  await expect(undo(page)).toBeVisible();
  await press(page, 'Load the newer matrices');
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

test('AC-53, AC-54, AC-59: the copy and the skill hold the same text, and none of mine', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await titleField(page).fill('My secret title');
  await add(page, 'requirement', 'My secret requirement');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  const { name, text } = await download(page, 'Download skill');
  expect(name).toBe('trace-requirements.zip');
  const file = (
    await readFile('src/tools/traceability-matrix/SKILL.md', 'utf8')
  ).replaceAll('\r\n', '\n');
  expect(text).toContain(file);
  const [, settings, rest] = file.match(/^(---\n.*?\n---\n\n)(.*)$/s);
  expect(settings).toContain('name: trace-requirements');
  expect(words).toBe(rest);
  await expect(agentText(page)).toHaveValue(rest);
  expect(words + text).not.toContain('secret');
});

test('AC-55: the instructions pasted into Import give one matrix', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await press(page, 'Delete matrix');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  await press(page, 'Import matrices');
  await pasteText(page, words);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Library app, release 14 requirements, 3 stories, 2 tests. Requirement not covered',
  ]);
  await expect(cannotAdd(page)).toHaveCount(0);
});

test('AC-56: a blocked copy says so and selects the text', async ({ page }) => {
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

test('AC-57, AC-58: the zip holds one folder with a skill agents accept', async ({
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
    'trace-requirements/SKILL.md',
  );
  expect(bytes.toString('utf8')).toMatch(
    /\nname: [a-z0-9-]{1,64}\r?\ndescription: .{1,200}\r?\n---/,
  );
});

const rowStops = (kind, count) => {
  const [text, extra, items] = EXTRA[kind];
  const rows = Array.from({ length: count }, (_, index) => [
    `Reference, ${kind} ${index + 1}`,
    `${text}, ${kind} ${index + 1}`,
    `${extra}, ${kind} ${index + 1}`,
    `Delete ${kind} ${index + 1}`,
  ]);
  return [
    ...rows.flat(),
    `Add a ${kind}`,
    `Add several at once, ${items.toLowerCase()}`,
  ];
};

test('AC-60: Tab reaches everything in the editor, in order, with a full ring', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await add(page, 'requirement', 'some longer words in here');
  await add(page, 'requirement');
  await add(page, 'story', 'one', 'R1');
  await add(page, 'test', 'one', 'S1');
  await press(page, 'Add several at once, stories');
  await cell(page, 'Requirement, requirement 2').fill('two');
  const stops = await unfoldRows(page, [
    ...rowStops('requirement', 2),
    ...rowStops('story', 1),
    'Paste stories, one per line',
    'Add these stories',
    'Cancel',
    ...rowStops('test', 1),
    'The matrix',
    'Copy table',
    // The table can scroll, so the keyboard has to reach it.
    'The matrix',
  ]);
  await goToTop(page);
  await expectTabOrder(page, [
    ...itemStops(page, 'matrix', 'matrices', ['MineRequirement not covered']),
    'Matrix title',
    'Export',
    'More for this matrix',
    ...stops,
    AGENT_ROW,
    'Add a story for R2',
    'Read the guide',
  ]);
  await expectPageEnd(page);
  await expectMenu(page, 'Export', ['Copy as Markdown', 'Download CSV']);
  await expectMenu(page, 'More for this matrix', [
    'Duplicate matrix',
    'Delete matrix',
  ]);
  await showList(page);
  await expectMenu(page, 'More for your matrices', [
    'Import matrices',
    'Download backup',
    'Restore backup',
  ]);
});

test('AC-60: a ready matrix is made, copied and deleted by keyboard alone', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { keyboard } = page;
  const go = async (name) => {
    await page.getByRole('button', { name, exact: true }).last().focus();
    await keyboard.press('Enter');
  };
  await go('Add several at once, requirements');
  await keyboard.type('Book online\nInvite a friend');
  await keyboard.press('Tab');
  await keyboard.press('Enter');
  await expect(cell(page, 'Requirement, requirement 1')).toBeVisible();
  await cell(page, 'Left out because, requirement 2').focus();
  await keyboard.type('Later');
  await go('Add a story for R1');
  await keyboard.type('Book a class');
  await go('Add a test for S1');
  await keyboard.type('Books once');
  await expectStatus(page, 'Ready');
  if (isPhone(page))
    await list(page)
      .getByRole('button', { includeHidden: true })
      .press('Enter');
  await go('Copy table');
  await expect(status(page)).toContainText('Copied.');
  await go('Delete matrix');
  await expect(startButton(page)).toBeVisible();
  await keyboard.press('Control+z');
  await expect(matrixRows(page)).toHaveCount(2);
});

test('the first screen says what the tool does, and Tab reaches all of it', async ({
  page,
}) => {
  await press(page, 'Delete matrix');
  await expectSaved(page, '"matrices":[]');
  await page.evaluate((key) => localStorage.setItem(key, '{'), KEY);
  await page.reload();
  await expect(alert(page)).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Show that everything asked for is built and tested',
    }),
  ).toBeVisible();
  await expect(
    page.getByText(/^List your requirements, stories/),
  ).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await expect(list(page)).toHaveCount(0);
  await goToTop(page);
  await expectTabOrder(page, [
    ...headerStops(page),
    'Download the saved file',
    'Start again',
    'Start your first matrix',
    'See it with sample matrices',
    'Import matrices',
    'Restore backup',
    AGENT_ROW,
  ]);
  await expectPageEnd(page);
});

const extraWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('AC-61: the page does not scroll sideways, and each table has its own scroll', async ({
  page,
}) => {
  const word = 'x'.repeat(200);
  await titleField(page).fill('x'.repeat(80));
  await add(page, 'requirement', word, word);
  await changeReference(page, 'requirement 1', 'R'.repeat(20));
  await add(page, 'story', word, word);
  await add(page, 'test', word, word);
  await changeReference(page, 'test 1', 'R'.repeat(20));
  await paste(page, 'stories', word.repeat(2));
  await expect(alert(page)).toBeVisible();
  await openAgent(page);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  if (!isPhone(page)) return;
  for (const name of ['Requirements', 'Stories', 'Tests', 'The matrix']) {
    const sizes = await table(page, name)
      .locator('..')
      .evaluate((element) => {
        element.scrollLeft = 1000;
        return {
          hides: element.scrollWidth > element.clientWidth,
          scrolled: element.scrollLeft > 0,
          inside: element.getBoundingClientRect().right <= window.innerWidth,
        };
      });
    // The rows of the lists never scroll. They are under each other here.
    const scrolls = name === 'The matrix';
    expect(sizes, name).toEqual({
      hides: scrolls,
      scrolled: scrolls,
      inside: true,
    });
  }
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test("the browser's back button returns to the list, then leaves", async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await expectSaved(page, 'Mine');
  await page.goto('/');
  await page.goto(TOOL);
  const item = list(page).getByRole('button', { name: 'Mine' });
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

test('a refresh keeps the matrix open, and a new visit starts at the list', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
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
  await titleField(page).fill('Kept');
  await page.getByRole('link', { name: 'Read the guide' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/guide`);
  const title = heading(page, 'Why every story needs someone who asked for it');
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  const back = page.getByRole('link', {
    name: 'Back to the traceability matrix',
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
  expect(file.suggestedFilename()).toBe('matrix-template.xlsx');
  expect(await readFile(await file.path())).toEqual(
    await readFile('src/tools/traceability-matrix/template.xlsx'),
  );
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
  await copied(page, 'Copy as Markdown');
  await copied(page, 'Copy table');
  const csv = await download(page, 'Download CSV');
  await openImport(page);
  await chooseCsv(page, csv.text);
  await press(page, 'Add 12 matrices');
  await expect(titleField(page)).toBeVisible();
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await restoreFile(page, text);
  await press(page, 'Replace my matrices');
  await expect(status(page)).toContainText('Backup restored.');
  await page.waitForLoadState('networkidle');
  expect([...hosts]).toEqual([new URL(baseURL).host]);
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

const NOTE = 'These are sample matrices. Change anything you like.';

test('AC-62: the first screen opens the tool with 12 sample matrices', async ({
  page,
}) => {
  await press(page, 'Delete matrix');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('link', { name: 'See it with sample matrices' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/sample`);
  await expect(page.getByText(NOTE)).toBeVisible();
  const items = list(page).getByRole('button', { includeHidden: true });
  await expect(items).toHaveCount(12);
  const words = await items.allTextContents();
  const ready = words.filter((text) => text.endsWith('Ready')).length;
  expect(ready).toBeGreaterThan(0);
  expect(ready).toBeLessThan(12);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-63, AC-64: samples leave my own matrices alone, and I can go back to them', async ({
  page,
}) => {
  await titleField(page).fill('My own');
  await add(page, 'requirement', 'mine');
  await expectSaved(page, '"mine"');
  const mine = await savedText(page);
  await page.goto(`${TOOL}/sample`);
  await list(page).getByRole('button', { includeHidden: true }).first().click();
  await titleField(page).fill('Changed sample');
  await expectSaved(page, 'Changed sample', SAMPLE_KEY);
  await press(page, 'Delete matrix');
  await expect(
    list(page).getByRole('button', { includeHidden: true }),
  ).toHaveCount(11);
  expect(await savedText(page)).toBe(mine);

  await page.getByRole('link', { name: 'Go to your own matrices' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(TOOL);
  await expect(page.getByText(NOTE)).toHaveCount(0);
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['My own']);
  await list(page).getByRole('button', { includeHidden: true }).click();
  await expect(cell(page, 'Requirement, requirement 1')).toHaveValue('mine');
  expect(await savedText(page)).toBe(mine);
});

test('text under a column with no heading is not lost silently', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(page, 'matrix,kind,,text\nOne,story,lost,a\n');
  await expect(canAdd(page).getByRole('listitem')).toHaveCount(1);
  await expect(importPanel(page)).toContainText(
    'There is text under a column with no heading. It will not be imported.',
  );
});

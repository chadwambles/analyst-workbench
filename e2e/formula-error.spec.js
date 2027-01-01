import { readFileSync } from 'node:fs';
import { CAUSES, causesOf, ERRORS } from '../src/tools/formula-error/causes.js';
import { sheet, STATUS } from '../src/tools/formula-error/logic.js';
import { expectOpen, LIVE } from './live.js';
import {
  callout,
  choice,
  copied,
  download,
  extraWidth,
  field,
  isPhone,
  press,
  status,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/formula-error.md has a test here or in the tool's own folder.
// What works the same in every tool of this kind is checked by sheet.js.

const PRICE = '=VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE)';
const GOOD = readFileSync('src/tools/formula-error/SKILL.md', 'utf8').match(
  /````\w*\n(## [\s\S]*?\n)````/,
)[1];
const FIRST = CAUSES['not-in-list'];
const SECOND = CAUSES['other-cell'];
const THIRD = CAUSES['number-or-text'];

const box = (page) => field(page, 'Formula');
const tool = toolFor(sheet, {
  id: 'formula-error',
  titleLabel: 'Name of the error',
  status: STATUS.choose,
  statuses: Object.values(STATUS),
  main: 'formula',
  filled: '#N/A',
  cell: box,
  good: { title: 'Price is missing for new products', text: GOOD },
  csv: {
    name: 'formula-errors.csv',
    header:
      'name,for,error,in cell,formula,checked,was it,what you saw,the cause,what fixed it,missing,error number',
    items: [
      {
        title: 'Total, all',
        error: 'div0',
        rows: ['=E2/F2'],
        cause: 'F2 is "empty"',
        checks: [{ id: 'k', cause: 'divide', result: 'yes', note: '007' }],
      },
    ],
    lines: [
      `Nothing in it,Excel,,,,,,,,,${STATUS.choose},1`,
      `"Total, all",Excel,#DIV/0!,,'=E2/F2,${CAUSES.divide},Yes,'007,"F2 is ""empty""",,${STATUS.fix},2`,
    ],
  },
  skill: 'find-formula-error',
  mustSay: [
    'Ask for the error as the cell shows it, the formula',
    'Give the likely causes for this formula',
    'each with one thing to check',
    "You can't see the cells",
    'Never suggest IFERROR as the fix',
    'Ask for the cause in my own words before anything else',
  ],
  example: { title: 'Price is missing for new products', detail: '2 checks.' },
  stops: [
    'Error',
    'For',
    'Copy the formula',
    'Formula',
    'Likely causes',
    `${FIRST} Not this`,
    SECOND,
    `${THIRD} This was it`,
    CAUSES.space,
    CAUSES['first-column'],
    CAUSES.sign,
    'The cause',
    'What fixed it',
  ],
  heading: 'What does #N/A want from me?',
  text: "Choose the error you see and paste the formula. You get the likely causes for that formula, with one thing to check for each. Then write down what it was. The tool can't see your cells, and it never hides an error for you.",
  samples: 14,
});
const { check } = tool;

const part = (page, name) => page.getByRole('region', { name, exact: true });
const causes = (page) => part(page, 'Likely causes');
const line = (page, name) =>
  causes(page).locator('button[data-place^="cause-"]', { hasText: name });
const lines = (page) => causes(page).locator('button[data-place^="cause-"]');
const marks = (page) => page.locator('[data-mark]').allTextContents();
const answer = (page, words, name) => press(page, `${words}, ${name}`);
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);

async function startError(page, error, formula, more = {}) {
  await tool.start(page, [{ title: 'Mine', error, rows: [formula], ...more }]);
}
async function expectStatus(page, words) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${words}`]);
  await tool.open(page, 'Mine');
}

test('AC-1: the first error is made, open, and ready for its title', ({
  page,
}) => check.first(page));
test('AC-2: a new error goes to the top', ({ page }) => check.newOnTop(page));
test('AC-3: a deleted error comes back in its place', ({ page }) =>
  check.deleteItem(page));
test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));
test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: each error shows its words and its causes', async ({ page }) => {
  await startError(page, '', '=VLOOKUP(A2,B2:C9,2,FALSE)/D2');
  await expect(
    page.getByText(
      'Choose the error you see, and read here what to check first.',
    ),
  ).toBeVisible();
  const list = choice(page, 'Error');
  await expect(list.getByRole('option', { includeHidden: true })).toHaveCount(
    Object.keys(ERRORS).length + 1,
  );
  for (const [error, { words }] of Object.entries(ERRORS)) {
    await list.selectOption(error);
    await expect(part(page, 'What you see')).toContainText(`${words}.`);
    await expect(causes(page)).not.toContainText('Choose the error');
    // This formula has a cause for most of them, and the screen shows those of the tool.
    const all = causesOf({
      program: 'excel',
      error,
      formula: '=VLOOKUP(A2,B2:C9,2,FALSE)/D2',
    });
    await expect(lines(page)).toHaveCount(all.length);
    if (all.length > 0)
      await expect(lines(page).first()).toContainText(all[0].name);
  }
});

test('AC-7: an error of the other program is explained, and nothing is lost', async ({
  page,
}) => {
  await startError(page, 'spill', '=UNIQUE(A2:A9)');
  const words = "Google Sheets doesn't show #SPILL!.";
  const shown = await lines(page).count();
  expect(shown).toBeGreaterThan(0);
  await expect(page.getByText(words)).toHaveCount(0);
  await choice(page, 'For').selectOption({ label: 'Google Sheets' });
  await expect(part(page, 'What you see')).toContainText(words);
  await expect(choice(page, 'Error')).toHaveValue('spill');
  await expect(box(page)).toHaveValue('=UNIQUE(A2:A9)');
  await expect(lines(page)).toHaveCount(shown);
});

test("AC-8: the page says that it can't see the cells", async ({ page }) => {
  await startError(page, '', '');
  await expect(
    page.getByText(
      "The tool can't see your cells. It only knows the formula, so it tells you where to look.",
    ),
  ).toBeVisible();
});

test('AC-9: the first cause names the cell and the range of my formula', async ({
  page,
}) => {
  await startError(page, 'na', '');
  await expect(
    page.getByText('Paste the formula, and read here what to check first.'),
  ).toBeVisible();
  await box(page).fill(PRICE);
  await expect(lines(page).first()).toContainText(FIRST);
  await expect(lines(page).first()).toHaveAttribute('aria-expanded', 'true');
  await expect(lines(page).nth(1)).toHaveAttribute('aria-expanded', 'false');
  await expect(causes(page)).toContainText(
    'Is the value of A2 really in the first column of Prices!$A$2:$C$90?',
  );
});

test('AC-10: without a lookup, nothing is said about one', async ({ page }) => {
  await startError(page, 'na', '=A2+B2');
  await expect(line(page, SECOND)).toBeVisible();
  await expect(causes(page)).not.toContainText(/list|lookup/i);
});

test('AC-11, AC-12: the numbers of columns and rows are counted', async ({
  page,
}) => {
  await startError(page, 'ref', '=VLOOKUP(D2,Staff!$A$2:$B$60,3,FALSE)');
  await expect(causes(page)).toContainText(
    'The range has 2 columns, and the formula asks for column 3.',
  );
  await choice(page, 'Error').selectOption('value');
  await box(page).fill('=SUMIFS(C2:C10,A2:A11,"North")');
  await expect(causes(page)).toContainText(
    'C2:C10 has 9 rows and A2:A11 has 10 rows.',
  );
});

test('AC-13, AC-15: a formula that stops halfway still has its causes', async ({
  page,
}) => {
  await startError(page, 'name', '=SUMM(B2:B40)');
  await expect(lines(page).first()).toContainText(CAUSES.misspelled);
  await box(page).fill('=IF(A2=\u201cyes\u201d,1,0)');
  await expect(lines(page).first()).toContainText(CAUSES.curly);
  await choice(page, 'Error').selectOption('na');
  await box(page).fill('=VLOOKUP(A2,B2:C9,2,FALSE');
  await expect(part(page, 'The formula').getByRole('alert')).toContainText(
    /character 9.*The causes may not all fit\./,
  );
  await expect(lines(page)).not.toHaveCount(0);
});

test('AC-14: the cell of a circular reference is looked for in the ranges', async ({
  page,
}) => {
  await startError(page, 'na', '=SUM(D2:D20)');
  await expect(field(page, 'In cell')).toHaveCount(0);
  await choice(page, 'Error').selectOption('circular');
  await field(page, 'In cell').fill('D20');
  await expect(causes(page)).toContainText('D20 is in D2:D20');
  await field(page, 'In cell').fill('D21');
  await expect(causes(page)).toContainText("D21 isn't in a range");
  await field(page, 'In cell').fill('here');
  await field(page, 'In cell').blur();
  await expect(page.getByText('Write one cell, such as D10.')).toBeVisible();
});

// AC-16 is tested in causes.test.js, with two formulas for every row.
test('AC-16: a cause shows its place in the formula, and only when it has one', async ({
  page,
}) => {
  await startError(page, 'na', PRICE);
  await press(page, `Show in the formula, ${FIRST}`);
  expect(await marks(page)).toEqual(['A2', 'Prices!$A$2:$C$90']);
  await press(page, `Show in the formula, ${FIRST}`);
  expect(await marks(page)).toEqual([]);
  await causes(page).getByText('Is the value of A2 really in').click();
  expect(await marks(page)).toHaveLength(2);
  await line(page, FIRST).click();
  expect(await marks(page)).toEqual([]);
  await line(page, FIRST).click();
  expect(await marks(page)).toHaveLength(2);
  await box(page).fill('=A2/B2');
  expect(await marks(page)).toEqual([]);
});

test('AC-17: "Not this" goes on to the next cause', async ({ page }) => {
  await startError(page, 'na', PRICE);
  await expectCounts(page, ['6 causes', '0 checked']);
  await answer(page, 'Not this', FIRST);
  await expectCounts(page, ['6 causes', '1 checked']);
  await expect(line(page, FIRST)).toHaveAccessibleName(`${FIRST} Not this`);
  await expect(line(page, FIRST)).toHaveAttribute('aria-expanded', 'false');
  await expect(line(page, SECOND)).toBeFocused();
  await expect(line(page, SECOND)).toHaveAttribute('aria-expanded', 'true');
  await expect(line(page, SECOND)).toHaveAccessibleDescription(/same error/);
  await expect(callout(page)).toContainText('show the same error?');
  // What was seen can still be written down, until the next answer.
  const saw = field(page, `What you saw, ${FIRST}`);
  await saw.fill('Ctrl+F finds it');
  await answer(page, 'Not this', SECOND);
  await expect(saw).toHaveCount(0);
  await expect(causes(page)).toContainText('What you saw: Ctrl+F finds it');
  await causes(page).getByText('What you saw: Ctrl+F finds it').click();
  await expect(saw).toBeFocused();
});

test('AC-17: a backup from before an answer takes its place', async ({
  page,
}) => {
  test.skip(
    page.viewportSize().width < 1000,
    'There the list, with its backup, covers the error',
  );
  await startError(page, 'na', PRICE);
  const { text } = await download(page, 'Download backup');
  await answer(page, 'Not this', FIRST);
  await expect(field(page, `What you saw, ${FIRST}`)).toBeVisible();
  await tool.restore(page, text);
  await press(page, 'Replace my errors');
  await expectCounts(page, ['6 causes', '0 checked']);
  await expect(line(page, FIRST)).toBeVisible();
});

test('"The cause" stays empty when only the note changes', async ({ page }) => {
  await startError(page, 'na', PRICE);
  await answer(page, 'This is it', FIRST);
  await field(page, 'The cause').fill('');
  await field(page, `What you saw, ${FIRST}`).fill('x');
  await expect(field(page, 'The cause')).toHaveValue('');
});

test('AC-17: an answer can be taken back, and a note with it comes back too', async ({
  page,
}) => {
  await startError(page, 'na', PRICE);
  await answer(page, 'Not this', FIRST);
  await answer(page, 'Undo this answer', FIRST);
  await expect(line(page, FIRST)).toBeFocused();
  await expect(line(page, FIRST)).toHaveAttribute('aria-expanded', 'true');
  await expectCounts(page, ['6 causes', '0 checked']);
  await answer(page, 'Not this', FIRST);
  await field(page, `What you saw, ${FIRST}`).fill('It is there');
  await answer(page, 'Undo this answer', FIRST);
  await expect(status(page)).toContainText('Answer taken away.');
  await undo(page).click();
  await expectCounts(page, ['6 causes', '1 checked']);
  await expect(causes(page)).toContainText('It is there');
});

test('with 20 answers, one that does not fit makes room, says so, and comes back', async ({
  page,
}) => {
  await startError(page, 'na', PRICE);
  const now = causesOf({ program: 'excel', error: 'na', formula: PRICE });
  const others = Object.keys(CAUSES)
    .filter((id) => now.every((one) => one.id !== id))
    .slice(0, 20);
  await page.evaluate((ids) => {
    const key = 'aw:formula-error:v1';
    const work = JSON.parse(localStorage.getItem(key));
    work.errors[0].checks = ids.map((cause, index) => ({
      id: `c${index}`,
      cause,
      result: 'no',
      note: `Note ${index}`,
    }));
    localStorage.setItem(key, JSON.stringify(work));
  }, others);
  await page.reload();
  const saved = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('aw:formula-error:v1')).errors[0]
          .checks,
    );
  const before = await saved();
  expect(before).toHaveLength(20);
  await answer(page, 'Not this', FIRST);
  await expect(status(page)).toContainText(
    `There is room for 20 answers. "${CAUSES[others[0]]}" is taken away.`,
  );
  await expect(async () =>
    expect((await saved()).at(-1).cause).toBe('not-in-list'),
  ).toPass();
  await undo(page).click();
  await expect(async () => expect(await saved()).toEqual(before)).toPass();
});

test('AC-18: "This is it" fills in the cause, and I can change it', async ({
  page,
}) => {
  await startError(page, 'na', PRICE);
  await line(page, THIRD).click();
  await answer(page, 'This is it', THIRD);
  await expect(field(page, 'The cause')).toHaveValue(THIRD);
  await expect(line(page, THIRD)).toBeFocused();
  await expect(line(page, THIRD)).toHaveAttribute('aria-expanded', 'true');
  await expect(callout(page)).toContainText('What did you change?');
  await field(page, 'The cause').fill('The export makes text of the IDs');
  await answer(page, 'Undo this answer', THIRD);
  await expect(field(page, 'The cause')).toHaveValue(
    'The export makes text of the IDs',
  );
});

test('AC-19: when none was it, the tool says how to look further', async ({
  page,
}) => {
  await startError(page, 'div0', '=E2/F2');
  await answer(page, 'Not this', CAUSES.divide);
  await answer(page, 'Not this', SECOND);
  await expect(line(page, SECOND)).toBeFocused();
  await expect(page.getByText('All 2 causes are checked.')).toBeAttached();
  await expect(callout(page)).toContainText(
    'None of these was it. Calculate a part of the formula at a time',
  );
  await press(page, 'Go to "The cause"');
  await expect(field(page, 'The cause')).toBeFocused();
  await expectStatus(page, STATUS.further);
});

test('AC-20: before the cause is known, IFERROR and IFNA are nowhere', async ({
  page,
}) => {
  await startError(page, 'na', PRICE);
  const words = () =>
    page.evaluate(() => {
      const main = document.querySelector('main').cloneNode(true);
      main
        .querySelectorAll('textarea[readonly]')
        .forEach((one) => one.remove());
      return main.textContent;
    });
  for (const [error, formula] of [
    ['na', PRICE],
    ['div0', '=AVERAGE(B2:B9)/C2'],
    ['value', '=A2+B2'],
  ]) {
    await choice(page, 'Error').selectOption(error);
    await box(page).fill(formula);
    await expect(line(page, SECOND)).toBeVisible();
    for (const one of await lines(page).all())
      if ((await one.getAttribute('aria-expanded')) === 'false')
        await one.click();
    expect(await words()).not.toMatch(/IFERROR|IFNA/);
  }
});

test('AC-21: with a cause, the page says what IFNA and IFERROR hide', async ({
  page,
}) => {
  await startError(page, 'na', PRICE);
  await field(page, 'The cause').fill('Not in the list yet');
  await expect(part(page, 'What it was')).toContainText(
    'IFNA can show something else. It hides only #N/A. IFERROR hides every error',
  );
  await choice(page, 'Error').selectOption('div0');
  await box(page).fill('=E2/F2');
  await expect(part(page, 'What it was')).toContainText('=IF(F2=0,"",E2/F2)');
});

test('AC-22: with IFERROR in the formula, it says to take it away', async ({
  page,
}) => {
  await startError(page, 'na', `=IFERROR(${PRICE.slice(1)},NA())`);
  await expect(
    causes(page).getByText(
      'IFERROR in this formula can hide the real error. Take it away while you look.',
    ),
  ).toBeVisible();
});

test('AC-23: answers stay with the causes that still apply', async ({
  page,
}) => {
  await startError(page, 'na', PRICE);
  await answer(page, 'Not this', FIRST);
  await box(page).fill('=MATCH(B2,D2:D9,0)');
  await expect(causes(page)).toContainText('B2');
  await expect(line(page, FIRST)).toHaveAccessibleName(`${FIRST} Not this`);
  await box(page).fill('=B2+C2');
  await expect(line(page, FIRST)).toHaveCount(0);
  await box(page).fill(PRICE);
  await expect(line(page, FIRST)).toHaveAccessibleName(`${FIRST} Not this`);
});

test('AC-24: each status has its question, and its button goes there', async ({
  page,
}) => {
  await startError(page, '', '');
  await expect(callout(page)).toContainText(
    'Which error do you see in the cell?',
  );
  await press(page, 'Go to "What you see"');
  await expect(choice(page, 'Error')).toBeFocused();
  await expectStatus(page, STATUS.choose);
  await choice(page, 'Error').selectOption('na');
  await expect(callout(page)).toContainText(
    'Paste the formula of that cell. Then the causes fit this formula.',
  );
  await press(page, 'Go to "Formula"');
  await expect(box(page)).toBeFocused();
  await expectStatus(page, STATUS.paste);
  await box(page).fill(PRICE);
  await expect(callout(page)).toContainText(
    'Check first: is the value of A2 really in',
  );
  // Also when it was folded.
  await line(page, FIRST).click();
  await press(page, 'Go to that check');
  await expect(line(page, FIRST)).toBeFocused();
  await expect(line(page, FIRST)).toHaveAttribute('aria-expanded', 'true');
  expect(await marks(page)).toEqual(['A2', 'Prices!$A$2:$C$90']);
  await expectStatus(page, STATUS.check);
  await answer(page, 'This is it', FIRST);
  await field(page, 'The cause').fill('');
  await expect(callout(page)).toContainText('You found it. Write it down');
  await press(page, 'Go to "The cause"');
  await expect(field(page, 'The cause')).toBeFocused();
  await expectStatus(page, STATUS.cause);
  await field(page, 'The cause').fill('Not in the list yet');
  await press(page, 'Go to "What fixed it"');
  await expect(field(page, 'What fixed it')).toBeFocused();
  await expectStatus(page, STATUS.fix);
});

test('AC-25: with everything there, it is solved and no callout shows', async ({
  page,
}) => {
  await tool.startGood(page);
  await expect(callout(page)).toHaveCount(0);
  await expectCounts(page, ['6 causes', '2 checked']);
  // A solved one opens with every cause folded.
  for (const one of await lines(page).all())
    await expect(one).toHaveAttribute('aria-expanded', 'false');
});

test('without a formula, ##### has its causes, and a formula nobody knows has none', async ({
  page,
}) => {
  await startError(page, 'hashes', '');
  await expect(lines(page)).toHaveCount(2);
  await expect(page.getByText('Not needed for #####.')).toBeVisible();
  await choice(page, 'Error').selectOption('value');
  await box(page).fill('=TODAY()');
  await expect(causes(page)).toContainText(
    'The tool knows no cause that fits this formula.',
  );
  await expect(field(page, 'The cause')).toBeVisible();
});

test('The formula can be copied as it is', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startError(page, 'na', PRICE);
  expect(await copied(page, 'Copy the formula')).toBe(PRICE);
});

test('AC-26: a refresh keeps the work and the open error', ({ page }) =>
  check.refresh(page));
test('AC-27: when saving fails, a message says so', ({ page }) =>
  check.failedSave(page));
test('AC-28: a change in another tab is never saved over', ({ page }) =>
  check.twoTabs(page));
test('AC-29: saved work that cannot be read is left alone', ({ page }) =>
  check.damaged(page));
test('AC-30: Copy as Markdown gives the layout of the spec', ({ page }) =>
  check.markdown(page));
test('AC-31: the CSV has its columns in order', ({ page }) => check.csv(page));
test('AC-32: a cell with a comma, quotes and "=" stays one cell', ({ page }) =>
  check.csvCell(page));
test('AC-33: a backup asks before it replaces anything', ({ page }) =>
  check.restore(page));
test('AC-34: a file that is no backup changes nothing', ({ page }) =>
  check.badBackup(page));
test('AC-35: a downloaded CSV comes back whole', ({ page }) =>
  check.csvBack(page));
test('AC-36: copied Markdown comes back whole', ({ page }) =>
  check.markdownBack(page));
test('AC-37: import adds, and Undo takes only that back', ({ page }) =>
  check.importAdds(page));
test('AC-38: cancelling an import adds nothing', ({ page }) =>
  check.cancelImport(page));
test('AC-39: a file without the column is refused', ({ page }) =>
  check.wrongFile(page));
test('AC-40: one bad error leaves the good one', ({ page }) =>
  check.oneBad(page));
test('AC-41: a file saved by Excel imports', ({ page }) =>
  check.excelFile(page));
test('AC-42: text outside the columns is named', ({ page }) =>
  check.strayText(page));
test('AC-43: a note under the error is named', ({ page }) =>
  check.strayNote(page));
test('AC-44: after a change, Undo of an import is gone', ({ page }) =>
  check.undoGone(page));
test('AC-45: the instructions are the skill without its settings', ({ page }) =>
  check.copySkill(page));
test('AC-46: none of my work is in the skill', ({ page }) =>
  check.noWorkInSkill(page));
test('AC-47: the example in the skill imports', ({ page }) =>
  check.skillExample(page));
test('AC-48: the skill says what the tool does', ({ page }) =>
  check.skillRules(page));
test('AC-49: when copying is blocked, the text is selected', ({ page }) =>
  check.blockedCopy(page));
test('AC-50: the skill is one file in a zip', ({ page }) => check.zip(page));
test('AC-51: Tab reaches everything', ({ page }) => check.tabOrder(page));
test('AC-52: everything works with only a keyboard', ({ page }) =>
  check.keyboard(page));
test('AC-53: the longest texts never scroll the page sideways', ({ page }) =>
  check.narrow(page));

test('AC-51: the causes work with only a keyboard', async ({ page }) => {
  await startError(page, 'na', PRICE);
  await line(page, FIRST).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(line(page, SECOND)).toBeFocused();
  // A second Enter answers nothing: it folds the next one.
  await page.keyboard.press('Enter');
  await expectCounts(page, ['6 causes', '1 checked']);
  await expect(line(page, SECOND)).toHaveAttribute('aria-expanded', 'false');
});

test('AC-53: neither do long texts in every field of a cause', async ({
  page,
}) => {
  const long = 'x'.repeat(300);
  await startError(page, 'name', `=${long}(${long},"${long}")`, {
    cause: long,
    fix: long,
    checks: [
      { id: 'a', cause: 'misspelled', result: 'no', note: long.slice(100) },
      { id: 'b', cause: 'add-in', result: 'yes', note: long.slice(100) },
    ],
  });
  await expect(lines(page).first()).toBeVisible();
  for (const one of await lines(page).all())
    if ((await one.getAttribute('aria-expanded')) === 'false')
      await one.click();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-17: all of the next cause comes into view, not only its line', async ({
  page,
}) => {
  await startError(page, 'na', PRICE);
  for (const name of [FIRST, SECOND, THIRD]) {
    const button = causes(page).getByRole('button', {
      name: `Not this, ${name}`,
    });
    // As low on the screen as it can be: right above the bar.
    await button.evaluate((one) => one.scrollIntoView({ block: 'end' }));
    await answer(page, 'Not this', name);
    const next = page.locator('[data-whole]').filter({
      has: page.getByRole('button', { name: /^Not this/ }),
    });
    await expect(next).toHaveCount(1);
    const room = await page.evaluate(() => {
      const open = [...document.querySelectorAll('[data-whole]')].find((one) =>
        one.querySelector("[aria-label^='Not this']"),
      );
      const { top, bottom, left } = open.getBoundingClientRect();
      const at = (y) => open.contains(document.elementFromPoint(left + 8, y));
      return [at(top + 4), at(bottom - 4)];
    });
    expect(room).toEqual([true, true]);
  }
});

test('AC-51: on a phone, what Tab reaches is never under the formula', async ({
  page,
}) => {
  test.skip(!isPhone(page), 'The formula stays on top only there');
  await startError(page, 'na', PRICE);
  await lines(page).last().focus();
  for (let count = 0; count < 8; count += 1) {
    await page.keyboard.press('Shift+Tab');
    const isCovered = await page.evaluate(() => {
      const own = document.activeElement.getBoundingClientRect();
      const top = document.querySelector('[data-stays]');
      return (
        !top.contains(document.activeElement) &&
        own.top < top.getBoundingClientRect().bottom - 1 &&
        own.bottom > top.getBoundingClientRect().top
      );
    });
    expect(isCovered).toBe(false);
  }
});

test('AC-58: ranges of other sizes give #N/A for XLOOKUP in Google Sheets', async ({
  page,
}) => {
  await startError(page, 'na', '=XLOOKUP("x",A2:A9,B2:B8)');
  await expect(line(page, CAUSES.sizes)).toHaveCount(0);
  await choice(page, 'For').selectOption({ label: 'Google Sheets' });
  await expect(line(page, CAUSES.sizes)).toHaveCount(1);
  await choice(page, 'Error').selectOption('value');
  await expect(line(page, CAUSES.sizes)).toHaveCount(0);
  await choice(page, 'For').selectOption({ label: 'Excel' });
  await expect(line(page, CAUSES.sizes)).toHaveCount(1);
});

test('AC-59: the percentile that needs 19 numbers says so first', async ({
  page,
}) => {
  await startError(page, 'num', '=PERCENTILE.EXC(A2:A9,0.05)');
  await expect(lines(page).first()).toContainText(CAUSES['too-few']);
  await expect(causes(page)).toContainText(
    'How many numbers are in A2:A9? For 0.05 it needs at least 19.',
  );
});

// spreadsheets.spec.js looks through every file of the live site.
// The same work on a build like the live one. What works the same everywhere is tested
// above, on a preview.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  test('AC-57: everything of this tool is there', ({ page }) =>
    expectOpen(page, {
      id: 'formula-error',
      name: 'Formula error helper',
      need: 'vlookup not working',
    }));
  test('AC-54: no cause names a tool that waits', async ({ page }) => {
    await startError(page, 'value', '=A2+1');
    await line(page, CAUSES['date-text']).click();
    await expect(causes(page)).toContainText('make it a real date.');
    await expect(causes(page)).not.toContainText('fixer');
  });
  test('AC-57: the samples open', ({ page }) => check.samples(page));
  test('AC-57: a CSV comes back whole', ({ page }) => check.csvBack(page));
  test('AC-57: copied Markdown comes back whole', ({ page }) =>
    check.markdownBack(page));
  test('AC-57: import adds, and Undo takes only that back', ({ page }) =>
    check.importAdds(page));
  test('AC-57: the example in the skill imports', ({ page }) =>
    check.skillExample(page));
  test('AC-57: everything works with only a keyboard', ({ page }) =>
    check.keyboard(page));
  test('AC-57: the longest texts never scroll the page sideways', ({ page }) =>
    check.narrow(page));
});

test('AC-55: the samples show every status', ({ page }) => check.samples(page));
test('AC-56: samples and own errors stay apart', ({ page }) =>
  check.ownApart(page));

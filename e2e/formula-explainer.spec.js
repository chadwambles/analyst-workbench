import { readFileSync } from 'node:fs';
import { sheet, STATUS } from '../src/tools/formula-explainer/logic.js';
import { TRAPS } from '../src/tools/formula-explainer/traps.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  field,
  isPhone,
  press,
  toolFor,
} from './sheet.js';
import { expectOpen, LIVE } from './live.js';
import { expect, test } from './test.js';

// Every criterion in specs/formula-explainer.md has a test here or in the tool's own
// folder. What works the same in every tool of this kind is checked by sheet.js.

const PRICE = '=IFERROR(VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE),"not found")';
const LOOKUP = 'VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE)';
// The example under "Exports" in the spec, with the words of the step as they are now.
const GOOD = readFileSync('src/tools/formula-explainer/SKILL.md', 'utf8').match(
  /````\w*\n(## [\s\S]*?\n)````/,
)[1];

const box = (page) => field(page, 'Formula');
const tool = toolFor(sheet, {
  id: 'formula-explainer',
  titleLabel: 'Name of the formula',
  status: STATUS.empty,
  statuses: Object.values(STATUS),
  main: 'formula',
  cell: box,
  good: { title: 'Price of a product', text: GOOD },
  csv: {
    name: 'formulas.csv',
    header:
      "name,for,version,copy it,formula,trap,part,why that's fine,found,missing,formula number",
    items: [
      {
        title: 'Total, all',
        copied: 'down',
        rows: ['=IFERROR(SUM(B2:B9)/C2,"")'],
        keeps: [
          {
            id: 'k',
            trap: 'hides',
            part: 'IFERROR(SUM(B2:B9)/C2,"")',
            why: '007',
          },
        ],
      },
    ],
    lines: [
      `Nothing in it,Excel,Microsoft 365,,,,,,,${STATUS.empty},1`,
      `"Total, all",Excel,Microsoft 365,Down,"'=IFERROR(SUM(B2:B9)/C2,"""")",It hides every error,"IFERROR(SUM(B2:B9)/C2,"""")",'007,It hides every error,,2`,
    ],
  },
  skill: 'explain-formula',
  mustSay: [
    ...TRAPS.filter(({ id }) => id !== 'unknown').map(({ name }) => name),
    'from the inside out',
    'name it and say so',
    'Never guess',
    'Never call a formula correct or safe because you found nothing',
  ],
  example: { title: 'Price of a product', detail: '2 reasons.' },
  stops: [
    'Copy the formula',
    'Formula',
    'For',
    'Version',
    'Will you copy it to other cells?',
    'What it does',
    `Step 1 ${LOOKUP}`,
    'Step 2 IFERROR(step 1, "not found")',
    'What was found',
    "Why that's fine, It hides every error, IFERROR",
    "Why that's fine, The column number is typed in, VLOOKUP",
  ],
  heading: 'What does this formula do?',
  text: "Paste a formula from Excel or Google Sheets. The tool explains it step by step in plain words, and points to traps such as a lookup that takes a near match. It never calculates the formula, it can't see your cells, and it isn't AI.",
  samples: 14,
});
const { check } = tool;

const part = (page, name) => page.getByRole('region', { name, exact: true });
const steps = (page) =>
  part(page, 'What it does').getByRole('list').getByRole('button');
const found = (page) => part(page, 'What was found');
const marks = (page) => page.locator('[data-mark]').allTextContents();
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);

async function startFormula(page, formula, more = {}) {
  await tool.start(page, [{ title: 'Mine', rows: [formula], ...more }]);
}
async function expectStatus(page, words) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${words}`]);
  await tool.open(page, 'Mine');
}

test('AC-1: the first formula is made, open, and ready for its title', ({
  page,
}) => check.first(page));
test('AC-2: a new formula goes to the top', ({ page }) => check.newOnTop(page));
test('AC-3: a deleted formula comes back in its place', ({ page }) =>
  check.deleteItem(page));
test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));
test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a pasted formula is explained when the typing rests', async ({
  page,
}) => {
  await startFormula(page, '');
  await expect(
    page.getByText('Paste a formula, and read here what it does.'),
  ).toBeVisible();
  await box(page).fill(PRICE.replace(',FALSE', ',\n  FALSE'));
  await expect(steps(page)).toHaveCount(2);
  await expect(part(page, 'What it does')).toContainText(
    'Looks for the value of A2 in the first column of Prices!$A$2:$C$90, and gives what is in column 3 of the first row where it finds it, and gives "not found" when there is an error.',
  );
});

test('AC-10, AC-30: what is wrong is named with its place, and nothing is explained', async ({
  page,
}) => {
  await startFormula(page, '=SUM(A1:A9');
  await expect(callout(page)).toContainText('character 5');
  await expect(steps(page)).toHaveCount(0);
  await expect(found(page)).toHaveCount(0);
  await expect(
    page.getByText('Nothing is explained until the formula can be read.'),
  ).toBeVisible();
  await expect(box(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(box(page)).toHaveAccessibleDescription(/character 5/);
  await press(page, 'Show it');
  await expect(box(page)).toBeFocused();
  expect(await box(page).evaluate((own) => own.selectionStart)).toBe(4);
  await expectStatus(page, STATUS.open);
});

test('AC-11: 8,192 characters fit, and one more leaves the box as it was', async ({
  page,
}) => {
  const long = (count) => `=${'1+'.repeat(count / 2 - 1)}1`;
  const most = `${long(8192)}`.padEnd(8192, '1');
  await startFormula(page, '=1');
  await box(page).fill(`${most}1`);
  const words = page.getByText(
    "That's too long. The tool reads up to 8,192 characters, as Excel does.",
  );
  await expect(words).toBeVisible();
  await expect(box(page)).toHaveValue('=1');
  await box(page).fill(most);
  await expect(box(page)).toHaveValue(most);
  await expect(words).toHaveCount(0);
});

test('AC-13: several formulas at once are named under the box', async ({
  page,
}) => {
  await startFormula(page, '');
  await box(page).fill('=A1\n=B1\n=C1');
  await expect(part(page, 'The formula').getByRole('alert')).toHaveText(
    'These are 3 formulas. Paste one at a time, or import them as a list.',
  );
  await expect(steps(page)).toHaveCount(0);
});

test('AC-16: a step marks its part, by mouse, by its words and by keyboard', async ({
  page,
}) => {
  await startFormula(page, PRICE);
  const first = steps(page).first();
  await first.click();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  expect(await marks(page)).toEqual([LOOKUP]);
  await expect(
    page.getByText('Marked in the formula, characters 10 to 46.'),
  ).toBeAttached();
  await first.click();
  expect(await marks(page)).toEqual([]);
  await part(page, 'What it does')
    .getByText('Otherwise it gives the answer of step 1.')
    .click();
  expect((await marks(page)).join('')).toBe(PRICE.slice(1));
  await first.focus();
  await page.keyboard.press('Enter');
  expect(await marks(page)).toEqual([LOOKUP]);
  // A change to the formula takes the mark away.
  await box(page).fill('=A2');
  expect(await marks(page)).toEqual([]);
});

test('AC-16: the same step in two places marks both', async ({ page }) => {
  await startFormula(page, '=IF(SUM(B2:B9)>5,SUM(B2:B9),0)');
  await steps(page).first().click();
  expect(await marks(page)).toEqual(['SUM(B2:B9)', 'SUM(B2:B9)']);
  await expect(page.getByText(/^Marked in 2 places in the/)).toBeAttached();
});

test('AC-16: a marked part far down a long formula comes into view in its box', async ({
  page,
}) => {
  const long = Array.from({ length: 90 }, (_, i) => `LEN(A${i + 1})`);
  await startFormula(page, `=${long.join('+')}`);
  await steps(page).nth(57).click();
  const isInView = () =>
    page.locator('[data-mark]').evaluate((mark) => {
      const own = mark.getBoundingClientRect();
      const around = mark.closest('[data-ring]').getBoundingClientRect();
      return own.top >= around.top && own.bottom <= around.bottom;
    });
  expect(await isInView()).toBe(true);
  // The box itself shows too, also with the steps far below it.
  await expect(box(page)).toBeInViewport();
});

// Types each formula, and compares what is said and found.
async function expectEach(page, cases, more) {
  await startFormula(page, '', { copied: 'no', ...more });
  for (const [formula, { says = [], finds = [], count }] of cases) {
    await box(page).fill(formula);
    if (count !== undefined) await expect(steps(page)).toHaveCount(count);
    for (const words of says)
      await expect(part(page, 'What it does')).toContainText(words);
    await expect(found(page).getByRole('heading', { level: 3 })).toHaveText(
      finds,
    );
  }
}
const NAMES = Object.fromEntries(TRAPS.map(({ id, name }) => [id, name]));

test('AC-7, AC-8, AC-9, AC-14: every way of writing is read', ({ page }) =>
  expectEach(page, [
    [
      '=IF(A1>1;"a";"b")',
      { count: 2, says: ['Gives "a" when A1 is more than 1'] },
    ],
    ['=ROUND(1,5;0)', { count: 1, says: ['1,5'] }],
    [
      "=SUM($A$1,B:B,3:3,'My sheet'!C1:C9,Sales[Amount],total)",
      {
        count: 1,
        says: ["$A$1, B:B, 3:3, 'My sheet'!C1:C9, Sales[Amount] and total"],
      },
    ],
    ['=LET(x,A1*2,x+1)', { count: 3, says: ['x'] }],
    ['=-2^2', { says: ['Puts the minus in front of 2 first.'] }],
  ]));

test('AC-15, AC-17: each step says what it does, and uses the earlier ones', ({
  page,
}) =>
  expectEach(page, [
    [
      '=ROUND(SUM(B2:B9),2)',
      {
        count: 2,
        says: ['Adds up B2:B9', 'Rounds the answer of step 1 to 2 decimals'],
      },
    ],
  ]));

test('AC-12: a long formula with an error at its end is named at once', async ({
  page,
}) => {
  await startFormula(page, '');
  await box(page).fill(`=${'1+'.repeat(4094)}(`);
  await expect(callout(page)).toContainText(/character 8,?190/);
});

test('AC-18: a very long name leaves room for the rest of the page', async ({
  page,
}) => {
  await startFormula(page, `=${'x'.repeat(4000)}(B2)`);
  await expect(callout(page)).toContainText('...');
  const { height } = await page.locator('[data-next]').boundingBox();
  expect(height).toBeLessThan(isPhone(page) ? 260 : 120);
});

test('AC-10: the box stays where it is while somebody types in it', async ({
  page,
}) => {
  await startFormula(
    page,
    `=SUM(${'ABS(A1+B1),'.repeat(3)}ROUND(MAX(C1:C9)/MIN(D1:D9),2)+LEN(E1)+LEN(F1)+LEN(G1)+LEN(H1))`,
  );
  await expect(steps(page).first()).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 600));
  await box(page).evaluate((own) => own.focus({ preventScroll: true }));
  const top = () =>
    box(page).evaluate((own) => own.getBoundingClientRect().top);
  const before = await top();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type('(');
  await expect(steps(page)).toHaveCount(0);
  expect(Math.abs((await top()) - before)).toBeLessThan(3);
  // And there is nothing to scroll in it.
  const extra = await page
    .locator('[data-ring]:has([data-from])')
    .evaluate((own) => own.scrollHeight - own.clientHeight);
  expect(extra).toBeLessThanOrEqual(isPhone(page) ? 200 : 0);
});

test('AC-19: a misspelled function gets a question', async ({ page }) => {
  await startFormula(page, '=VLOKUP(A2,B:C,2,FALSE)');
  await expect(part(page, 'What it does')).toContainText(
    'Did you mean VLOOKUP?',
  );
});

test('AC-21, AC-22, AC-23: traps are found, and what looks like them is not', ({
  page,
}) =>
  expectEach(page, [
    ['=MATCH(A2,$B$2:$B$9)', { finds: [NAMES.near] }],
    ['=MATCH(A2,$B$2:$B$9,0)', { finds: [] }],
    ['=XLOOKUP(A2,$B$2:$B$9,$C$2:$C$9)', { finds: [] }],
    ['=XLOOKUP(A2,$B$2:$B$9,$C$2:$C$9,,-1)', { finds: [NAMES.near] }],
    ['=IF(A1>50,"middle",IF(A1>90,"top","low"))', { finds: [NAMES.never] }],
    ['=IF(A1>50,IF(A1>90,"top","middle"),"low")', { finds: [] }],
    ['=IF(B2="5",1,2)', { finds: [NAMES.quotes] }],
    ['=A2/B2', { finds: [NAMES.zero] }],
    ['=IF(B2=0,"free","paid")', { finds: [NAMES.empty] }],
    ['=COUNTIF(B2:B9,"a*")', { finds: [NAMES.signs] }],
    ['=NOW()', { finds: [NAMES.always] }],
  ]));

test('AC-28: the explanation never calls a formula correct, right or safe', async ({
  page,
}) => {
  await startFormula(page, '');
  for (const [formula, step] of [
    [PRICE, `Step 1 ${LOOKUP}`],
    ['=SUM(B2:B9)', 'Step 1 SUM(B2:B9)'],
    ['=IF(A1>1,"a","b")', 'Step 1 A1>1'],
  ]) {
    await box(page).fill(formula);
    await expect(steps(page).first()).toHaveAccessibleName(step);
    await expect(part(page, 'What it does')).not.toContainText(
      /\b(correct|right|safe)\b/i,
    );
  }
});

test('AC-18: a function that is not known is named, and not explained', async ({
  page,
}) => {
  await startFormula(page, '=TAXRATE(B2)');
  await expect(callout(page)).toContainText("The tool doesn't know TAXRATE");
  await press(page, 'Go to TAXRATE');
  await expect(
    field(page, "Why that's fine, The tool doesn't know TAXRATE, TAXRATE"),
  ).toBeFocused();
  expect(await marks(page)).toEqual(['TAXRATE(B2)']);
  await page.keyboard.type('It is ours');
  await page.keyboard.press('Tab');
  await expectStatus(page, STATUS.ready);
});

test('AC-20: 60 steps show, and one button shows the rest', async ({
  page,
}) => {
  const formula = `=SUM(${Array.from({ length: 73 }, (_, i) => `ABS(A${i + 1})`).join(',')})`;
  await startFormula(page, formula);
  await expect(steps(page)).toHaveCount(60);
  await press(page, 'Show the other 14 steps');
  await expect(steps(page)).toHaveCount(74);
  await expect(steps(page).nth(60)).toBeFocused();
});

test('AC-24, AC-25: the program, its version and copying change what is found', async ({
  page,
}) => {
  await startFormula(page, '=XLOOKUP(A2,F2:F9,G2:G9)');
  await expect(callout(page)).toContainText('F2:F9 moves along with it');
  await press(page, 'Go to "Will you copy it"');
  const copy = choice(page, 'Will you copy it to other cells?');
  await expect(copy).toBeFocused();
  await expect(found(page)).toContainText('Nothing was found so far.');
  await copy.selectOption({ label: 'Down' });
  await expect(found(page)).toContainText('F2:F9');
  await copy.selectOption({ label: 'No' });
  await expect(callout(page)).toHaveCount(0);
  await choice(page, 'Version').selectOption({ label: 'Excel 2019' });
  await expect(found(page)).toContainText("It isn't in your program");
  await choice(page, 'For').selectOption({ label: 'Google Sheets' });
  await expect(choice(page, 'Version')).toHaveCount(0);
  await expect(callout(page)).toHaveCount(0);
});

test('AC-26: a reason closes a finding, and stays when another part changes', async ({
  page,
}) => {
  await startFormula(page, '=TODAY()-B2', { copied: 'no' });
  await expectCounts(page, ['2 steps', '1 to look at', '0 kept']);
  const why = field(
    page,
    "Why that's fine, It recalculates all the time, TODAY",
  );
  await press(page, 'Go to TODAY');
  await expect(why).toBeFocused();
  await why.fill('It has to be the days until now');
  await expectCounts(page, ['2 steps', '0 to look at', '1 kept']);
  await expect(callout(page)).toHaveCount(0);
  await box(page).fill('=TODAY()-C2');
  await expect(why).toHaveValue('It has to be the days until now');
  await expectCounts(page, ['2 steps', '0 to look at', '1 kept']);
});

test("AC-27: nothing found doesn't mean that the formula is correct", async ({
  page,
}) => {
  await startFormula(page, '=SUM(B2:B9)');
  await expect(
    found(page).getByText(
      "The tool found none of its 11 traps. That doesn't mean the formula is correct.",
      { exact: true },
    ),
  ).toBeVisible();
});

test('AC-31: with everything there, no callout shows', async ({ page }) => {
  await tool.startGood(page);
  await expect(callout(page)).toHaveCount(0);
  await expectCounts(page, ['2 steps', '0 to look at', '2 kept']);
});

test('The formula can be copied as it is', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startFormula(page, PRICE);
  expect(await copied(page, 'Copy the formula')).toBe(PRICE);
});

test('AC-32: a refresh keeps the work and the open formula', ({ page }) =>
  check.refresh(page));
test('AC-33: when saving fails, a message says so', ({ page }) =>
  check.failedSave(page));
test('AC-34: a change in another tab is never saved over', ({ page }) =>
  check.twoTabs(page));
test('AC-35: saved work that cannot be read is left alone', ({ page }) =>
  check.damaged(page));
test('AC-36: Copy as Markdown gives the layout of the spec', ({ page }) =>
  check.markdown(page));
test('AC-37: the CSV has its columns in order', ({ page }) => check.csv(page));
test('AC-38: a cell with a comma, quotes and "=" stays one cell', ({ page }) =>
  check.csvCell(page));
test('AC-39: a backup asks before it replaces anything', ({ page }) =>
  check.restore(page));
test('AC-40: a file that is no backup changes nothing', ({ page }) =>
  check.badBackup(page));
test('AC-41: a downloaded CSV comes back whole', ({ page }) =>
  check.csvBack(page));
test('AC-42: copied Markdown comes back whole', ({ page }) =>
  check.markdownBack(page));
test('AC-43: import adds, and Undo takes only that back', ({ page }) =>
  check.importAdds(page));
test('AC-44: cancelling an import adds nothing', ({ page }) =>
  check.cancelImport(page));
test('AC-45: a file without the column is refused', ({ page }) =>
  check.wrongFile(page));
test('AC-46: one bad formula leaves the good one', ({ page }) =>
  check.oneBad(page));
test('AC-47: a file saved by Excel imports', ({ page }) =>
  check.excelFile(page));
test('AC-48: text outside the columns is named', ({ page }) =>
  check.strayText(page));
test('AC-49: a note under the formula is named', ({ page }) =>
  check.strayNote(page));
test('AC-50: after a change, Undo of an import is gone', ({ page }) =>
  check.undoGone(page));
test('AC-51: the instructions are the skill without its settings', ({ page }) =>
  check.copySkill(page));
test('AC-52: none of my work is in the skill', ({ page }) =>
  check.noWorkInSkill(page));
test('AC-53: the example in the skill imports', ({ page }) =>
  check.skillExample(page));
test('AC-54: the skill says what the tool does', ({ page }) =>
  check.skillRules(page));
test('AC-55: when copying is blocked, the text is selected', ({ page }) =>
  check.blockedCopy(page));
test('AC-56: the skill is one file in a zip', ({ page }) => check.zip(page));
test('AC-57: Tab reaches everything', ({ page }) => check.tabOrder(page));
test('AC-58: everything works with only a keyboard', ({ page }) =>
  check.keyboard(page));
test('AC-59: the longest texts never scroll the page sideways', ({ page }) =>
  check.narrow(page));

test('AC-59: neither do a long name, a long text and a long reason', async ({
  page,
}) => {
  const long = 'x'.repeat(500);
  await startFormula(page, `=IFERROR(${long}("${long}")/${long},"")`);
  await expect(steps(page)).toHaveCount(3);
  for (const field of await found(page).getByRole('textbox').all())
    await field.fill('x'.repeat(200));
  await steps(page).first().click();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-30: without a formula, the button goes to the box', async ({
  page,
}) => {
  await startFormula(page, '');
  await press(page, 'Go to "Formula"');
  await expect(box(page)).toBeFocused();
});

test('AC-25: while somebody types on, what was found stays as it was', async ({
  page,
}) => {
  await startFormula(page, '=SUM(A1:A9)/C2');
  await expect(found(page).getByRole('textbox')).toHaveCount(1);
  await box(page).focus();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type('+VLOOKUP(A2');
  // At once, before the typing rests.
  expect(await found(page).getByRole('textbox').count()).toBe(1);
  await expect(found(page)).toHaveCount(0);
});

test('AC-57: a press on something below works with the cursor in the box', async ({
  page,
}) => {
  test.skip(isPhone(page), 'The bar is over the page there');
  await startFormula(page, '=1');
  const row = page.getByText('Like this tool?', { exact: false }).first();
  await box(page).focus();
  await row.scrollIntoViewIfNeeded();
  const { x, y, height } = await row.boundingBox();
  await page.mouse.move(x + 20, y + height / 2);
  await page.mouse.down();
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect(
    page.getByRole('button', { name: 'Copy instructions' }),
  ).toBeVisible();
});

test('a step that is pressed right after the box was emptied does nothing', async ({
  page,
}) => {
  await startFormula(page, '=SUM(A1:A9)');
  await expect(steps(page)).toHaveCount(1);
  await page.evaluate(() => {
    const area = document.querySelector('[data-field-id$="-formula"]');
    const { set } = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      'value',
    );
    set.call(area, '');
    area.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('ol button').click();
  });
  await expect(box(page)).toHaveValue('');
  expect(await marks(page)).toEqual([]);
});
test('AC-61: the samples show every status', ({ page }) => check.samples(page));
test('AC-62: samples and own formulas stay apart', ({ page }) =>
  check.ownApart(page));

test('AC-57: on a phone, what Tab reaches is never under the formula', async ({
  page,
}) => {
  test.skip(!isPhone(page), 'The formula stays on top only there');
  await startFormula(page, PRICE);
  await found(page).getByRole('textbox').last().focus();
  for (let count = 0; count < 4; count += 1) {
    await page.keyboard.press('Shift+Tab');
    const isCovered = await page.evaluate(() => {
      const own = document.activeElement.getBoundingClientRect();
      const top = document.querySelector('[data-stays]');
      return (
        !top.contains(document.activeElement) &&
        own.top < top.getBoundingClientRect().bottom - 1
      );
    });
    expect(isCovered).toBe(false);
  }
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

// The words of all 120 questions are checked in the tool's own folder. Here a few of the
// closed ones go through the page: they were written before the code, and kept out of sight.
const CLOSED = JSON.parse(
  readFileSync('src/tools/formula-explainer/accuracy/closed.json', 'utf8'),
);
for (const { id, formula, order } of CLOSED.filter((one) =>
  ['c1', 'c2', 'c4'].includes(one.id),
))
  test(`AC-29: closed question ${id} shows its steps in order`, async ({
    page,
  }) => {
    await startFormula(page, formula);
    // The steps with a function, from the inside out.
    const names = (await steps(page).allInnerTexts())
      .map((text) => order.find((name) => text.includes(`${name}(`)))
      .filter(Boolean);
    expect(names).toEqual(order);
  });

test('Copying says how many traps are left out', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startFormula(page, '=VLOOKUP(A2,Prices!$A$2:$C$90,3)');
  await copied(page, 'Copy as Markdown');
  await expect(page.getByRole('status').first()).toContainText(
    "2 traps aren't in it, because they have no reason yet.",
  );
});

// What Google Sheets gives was tried there. See inSheets.test.js.
const inSheets = (page) =>
  choice(page, 'For').selectOption({ label: 'Google Sheets' });

test('AC-64: two powers in a row go from the right in Google Sheets', async ({
  page,
}) => {
  await startFormula(page, '=2^3^2');
  await expect(steps(page).first()).toHaveText('Step 1 2^3');
  await inSheets(page);
  await expect(steps(page).first()).toHaveText('Step 1 3^2');
});

test('AC-65: SUMIFS with a list takes one value in Google Sheets', async ({
  page,
}) => {
  const only =
    'In Google Sheets only the first value between the braces counts, also with ARRAYFORMULA.';
  await startFormula(page, '=SUM(SUMIFS(C2:C9,A2:A9,{"x","y"}))');
  await expect(part(page, 'What it does')).not.toContainText(only);
  await inSheets(page);
  await expect(part(page, 'What it does')).toContainText(only);
});

test('AC-66: the text of a Google Sheets formula has no version of Excel', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startFormula(page, '=SUM(A2:A9)');
  expect(await copied(page, 'Copy as Markdown')).toContain('Microsoft 365');
  await inSheets(page);
  const text = await copied(page, 'Copy as Markdown');
  expect(text).toContain('**For:** Google Sheets');
  expect(text).not.toMatch(/Version|Microsoft/);
});

// The same work on a build like the live one. What works the same everywhere is tested
// above, on a preview.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  test('AC-63: everything of this tool is there', ({ page }) =>
    expectOpen(page, {
      id: 'formula-explainer',
      name: 'Formula explainer',
      need: 'understand a formula',
    }));
  test('AC-60: what the other tools do finds them too', async ({ page }) => {
    await page.goto('/');
    const need = page.getByRole('textbox', { name: 'What do you need to do?' });
    for (const [words, name] of [
      ['pivot table', 'Pivot planner'],
      ['excel to sql', 'Formula converter'],
      ['text to number', 'Date and number fixer'],
      ['hidden sheets', 'Workbook checker'],
    ]) {
      await need.fill(words);
      await expect(
        page
          .getByRole('main')
          .getByRole('list', { name: 'Matching tools' })
          .getByRole('link', { name }),
      ).toBeVisible();
    }
  });
  test('AC-63: the samples open', ({ page }) => check.samples(page));
  test('AC-63: a CSV comes back whole', ({ page }) => check.csvBack(page));
  test('AC-63: copied Markdown comes back whole', ({ page }) =>
    check.markdownBack(page));
  test('AC-63: import adds, and Undo takes only that back', ({ page }) =>
    check.importAdds(page));
  test('AC-63: the example in the skill imports', ({ page }) =>
    check.skillExample(page));
  test('AC-63: everything works with only a keyboard', ({ page }) =>
    check.keyboard(page));
  test('AC-63: the longest texts never scroll the page sideways', ({ page }) =>
    check.narrow(page));
});

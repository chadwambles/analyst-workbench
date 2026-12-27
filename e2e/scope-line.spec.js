import { sheet } from '../src/tools/scope-line/logic.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  field,
  press,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/scope-line.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Online ordering

| What it is | In or out | Why | Who agreed | Who was told | Decide by | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Order and pay on the website | In | Most customers ask for it | Head of sales |  |  |  |  |
| Refunds in the app | Out | The stores do them | Head of sales | Store managers |  |  |  |
| Delivery on Sundays | Out for now | No drivers until fall | Head of delivery | Customer service |  |  |  |
| Gift cards | Undecided | We don't know the cost yet | Head of sales |  | June 12 |  |  |
`;

const tool = toolFor(sheet, {
  id: 'scope-line',
  titleLabel: 'Name of the project',
  status: 'Add an item',
  statuses: [
    'Add an item',
    'Name every item',
    "Say if it's in or out",
    'Choose one side',
    "Say why it's out",
    'Say who agreed',
    'Say who decides',
    "Say when you'll decide",
    "Tell someone it's out",
    'Say what is out',
    'Ready',
  ],
  table: 'items',
  label: 'What it is',
  other: { part: 'who', value: 'Head of sales' },
  good: { title: 'Online ordering', text: GOOD },
  csv: {
    name: 'scopes.csv',
    header:
      'scope,why nothing is out,row,what it is,in or out,why,who agreed,who was told,decide by,keep it because,found,missing,scope number',
    items: [
      {
        title: 'Shop',
        all: 'They asked for everything, twice',
        rows: [
          {
            thing: 'Refunds',
            side: 'in',
            who: 'Head of sales',
            by: 'June 12',
          },
          {
            thing: 'the refunds.',
            side: 'out',
            why: 'The stores do them',
            told: 'Store managers',
            keep: 'Only in the app, for now',
          },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,Add an item,1',
      `Shop,"They asked for everything, twice",1,Refunds,In,,Head of sales,,'June 12,,,Say who agreed,2`,
      'Shop,"They asked for everything, twice",2,the refunds.,Out,The stores do them,,Store managers,,"Only in the app, for now",On two sides,Say who agreed,2',
    ],
  },
  skill: 'draw-the-scope-line',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never decide what is in or out for me',
    "what people might expect that they won't get",
    'who agreed',
    'who was told',
    'Ask for a date for everything that is undecided',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Online ordering', detail: '4 items.' },
  stops: [
    ...[1, 2, 3, 4].flatMap((number) => [
      `What it is, item ${number}`,
      `In or out, item ${number}`,
      `Why, item ${number}`,
      `Who agreed, item ${number}`,
      `Who was told, item ${number}`,
      `Decide by, item ${number}`,
      `Keep it because, item ${number}`,
      `Delete item ${number}`,
    ]),
    'Add an item',
    'Add several at once',
    'What was found',
    'The scope',
    'Copy scope',
    'Copy as plain text',
  ],
  absent: [
    'Who was told, item 1',
    'Decide by, item 1',
    'Decide by, item 2',
    'Decide by, item 3',
    'Who was told, item 4',
  ],
  heading: 'What will this project not do?',
  text: 'Say what is in, what is out and what is undecided, with a reason and who agreed. The tool points out what is out without anyone being told, what is undecided with no date, what is listed as both in and out, and a list where nothing is out.',
  samples: 17,
});
const { check } = tool;

test('AC-1: the first scope is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new scope goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted scope comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new item is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted item comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a scope with 100 items is full, and says so', ({ page }) =>
  check.full(page));

const PAY = {
  thing: 'Pay by card',
  side: 'in',
  why: 'Most customers ask for it',
  who: 'Head of sales',
};
const REFUND = {
  thing: 'Refunds in the app',
  side: 'out',
  why: 'The stores do them',
  who: 'Head of sales',
  told: 'Store managers',
};
const SUNDAY = {
  thing: 'Delivery on Sundays',
  side: 'later',
  why: 'No drivers until fall',
  who: 'Head of delivery',
  told: 'Customer service',
};
const GIFT = {
  thing: 'Gift cards',
  side: 'open',
  why: "We don't know the cost",
  who: 'Head of sales',
  by: 'June 12',
};
const REASON = 'Two teams mean two things';
const NOTHING = 'Nothing is listed as both in and out.';
const TEXT_ONLY =
  'This only compares the text. "Refunds" and "Money back" look like two different things to it.';
const NO_OUT = 'Why nothing is out';

const startItems = (page, rows, fields = {}) =>
  tool.start(page, [{ title: 'Mine', ...fields, rows }]);
async function settle(box, text) {
  await box.fill(text);
  await box.press('Tab');
}
const type = (page, number, label, text) =>
  settle(tool.cell(page, number, label), text);
const side = (page, number) => choice(page, `In or out, item ${number}`);
const choose = (page, number, label) =>
  side(page, number).selectOption({ label });
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}
async function expectReady(page) {
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
}
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
const region = (page, name) => page.getByRole('region', { name, exact: true });
const found = (page) => region(page, 'What was found');
const theScope = (page) => region(page, 'The scope');

// How the parts are set apart is not in the spec, so spaces do not count.
const withoutSpaces = (text) => text.replace(/\s+/g, '');
// All that the list says: [[number, text, ...lines]].
const expectFound = (page, all) =>
  expect
    .poll(async () =>
      (await found(page).getByRole('listitem').allTextContents()).map(
        withoutSpaces,
      ),
    )
    .toEqual(all.map((parts) => withoutSpaces(parts.join(''))));

test('AC-11: an item needs text, and then a side', async ({ page }) => {
  await startItems(page, [PAY, { ...REFUND, thing: '   ', side: '' }]);
  await expectCallout(page, 'Item 2 has no text. What is it about?');
  await expectStatus(page, 'Name every item');
  await pressCallout(page, 'Go to item 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'What it is', 'Refunds in the app');

  await expectCallout(
    page,
    'Is "Refunds in the app" in or out? If you don\'t know yet, choose "Undecided".',
  );
  await expectStatus(page, "Say if it's in or out");
  await pressCallout(page, 'Go to item 2');
  await expect(side(page, 2)).toBeFocused();
  await expect(side(page, 2).locator('option')).toHaveText([
    'Choose',
    'In',
    'Out',
    'Out for now',
    'Undecided',
  ]);
  await choose(page, 2, 'Out');
  await expectReady(page);
  await choose(page, 2, 'Choose');
  await expectStatus(page, "Say if it's in or out");
});

test('AC-12: the same thing in and out has to be one of them', async ({
  page,
}) => {
  await startItems(page, [
    { ...PAY, thing: 'Refunds' },
    { ...REFUND, thing: 'the refunds.' },
  ]);
  await expectCallout(
    page,
    '"the refunds." is out here, but in under item 1. Which one is right? Change the other. If both are right, say why under "Keep it because".',
  );
  await expectStatus(page, 'Choose one side');
  await pressCallout(page, 'Go to item 2');
  await expect(side(page, 2)).toBeFocused();
  // Now everything is in.
  await choose(page, 2, 'In');
  await expectStatus(page, 'Say what is out');
});

test('AC-13: a reason closes it, and the line stays', async ({ page }) => {
  await startItems(page, [
    { ...PAY, thing: 'Refunds' },
    { ...REFUND, thing: 'the refunds.' },
  ]);
  await type(page, 2, 'Keep it because', '   ');
  await expectStatus(page, 'Choose one side');
  await type(page, 2, 'Keep it because', REASON);
  await expectReady(page);
  await expectCounts(page, ['1 in', '1 out', '0 undecided', '0 to change']);
  await expectFound(page, [
    [
      2,
      'the refunds.',
      "It's out here, but in under item 1.",
      `Kept: ${REASON}`,
    ],
  ]);
});

test('AC-14: twice on one side, or without a side, is not found', async ({
  page,
}) => {
  await startItems(page, [PAY, REFUND, REFUND]);
  await expect(found(page).getByText(NOTHING, { exact: true })).toBeVisible();
  await expectReady(page);
  await choose(page, 3, 'Choose');
  await expectStatus(page, "Say if it's in or out");
  await expect(found(page).getByText(NOTHING, { exact: true })).toBeVisible();
});

test('AC-15: only what is out needs a reason', async ({ page }) => {
  await startItems(page, [
    { ...PAY, why: '' },
    { ...REFUND, why: '' },
    { ...GIFT, why: '' },
  ]);
  await expectCallout(
    page,
    'Why is "Refunds in the app" out? Someone will ask.',
  );
  await expectStatus(page, "Say why it's out");
  await pressCallout(page, 'Go to item 2');
  await expect(tool.cell(page, 2, 'Why')).toBeFocused();
  await choose(page, 2, 'Out for now');
  await expectStatus(page, "Say why it's out");
  await type(page, 2, 'Why', 'The stores do them');
  await expectReady(page);
});

test('AC-16: it asks who agreed, or who decides', async ({ page }) => {
  await startItems(page, [PAY, { ...REFUND, who: ' ' }, { ...GIFT, who: '' }]);
  await expectCallout(page, 'Who agreed that "Refunds in the app" is out?');
  await expectStatus(page, 'Say who agreed');
  await pressCallout(page, 'Go to item 2');
  await expect(tool.cell(page, 2, 'Who agreed')).toBeFocused();
  await type(page, 2, 'Who agreed', 'Head of sales');

  await expectCallout(page, 'Who decides on "Gift cards"?');
  await expectStatus(page, 'Say who decides');
  await pressCallout(page, 'Go to item 3');
  await expect(tool.cell(page, 3, 'Who agreed')).toBeFocused();
  await type(page, 3, 'Who agreed', 'Head of sales');
  await expectReady(page);
});

test('AC-17: what is undecided needs a day', async ({ page }) => {
  await startItems(page, [REFUND, { ...GIFT, by: '' }]);
  const message =
    'When do you need a decision on "Gift cards"? Write a date, such as June 12.';
  await expectCallout(page, message);
  await pressCallout(page, 'Go to item 2');
  await expect(tool.cell(page, 2, 'Decide by')).toBeFocused();
  for (const [bad, good] of [
    ['soon', 'next Friday'],
    ['TBD', 'June 12'],
  ]) {
    await type(page, 2, 'Decide by', bad);
    await expectCallout(page, message);
    await expectStatus(page, "Say when you'll decide");
    await type(page, 2, 'Decide by', good);
    await expectReady(page);
  }
});

test('AC-18: someone has to hear that it is out', async ({ page }) => {
  await startItems(page, [PAY, { ...REFUND, told: '' }]);
  const message =
    'Who expects "Refunds in the app"? Tell them it\'s out, and write down who you told. If nobody expects it, write "Nobody expects it".';
  await expectCallout(page, message);
  await pressCallout(page, 'Go to item 2');
  await expect(tool.cell(page, 2, 'Who was told')).toBeFocused();
  for (const [bad, good] of [
    ['not yet', 'Store managers'],
    ['Nobody', 'Nobody expects it'],
  ]) {
    await type(page, 2, 'Who was told', bad);
    await expectCallout(page, message);
    await expectStatus(page, "Tell someone it's out");
    await type(page, 2, 'Who was told', good);
    await expectReady(page);
  }
});

test('AC-19: what is in needs no day, and nobody to tell', async ({ page }) => {
  await startItems(page, [PAY, REFUND]);
  await expectReady(page);
  // These show only for what is out or undecided. What is in them stays in view.
  await side(page, 1).selectOption('out');
  await type(page, 1, 'Who was told', 'nobody');
  await side(page, 1).selectOption('open');
  await type(page, 1, 'Decide by', 'soon');
  await side(page, 1).selectOption('in');
  await expect(tool.cell(page, 1, 'Who was told')).toHaveValue('nobody');
  await expectReady(page);
});

test('AC-20: when everything is in, the button adds one that is out', async ({
  page,
}) => {
  await startItems(page, [PAY]);
  await expectCallout(
    page,
    'Nothing is out so far. What might people expect that they won\'t get? If nothing is out, say why under "Why nothing is out".',
  );
  await expectStatus(page, 'Say what is out');
  await pressCallout(page, 'Add an item');
  await expect(tool.cell(page, 2)).toBeFocused();
  await expect(side(page, 2)).toHaveValue('out');
});

test('AC-21: nothing out is fine with a reason', async ({ page }) => {
  await startItems(page, [PAY]);
  await settle(field(page, NO_OUT), '   ');
  await expectStatus(page, 'Say what is out');
  await settle(field(page, NO_OUT), 'They asked for all of it');
  await expectReady(page);

  await startItems(page, [PAY, SUNDAY]);
  await expect(tool.cell(page, 2)).toBeVisible();
  await expect(field(page, NO_OUT)).toHaveCount(0);

  // What was typed never goes out of sight.
  await startItems(page, [PAY, SUNDAY], { all: 'It was small' });
  await expect(field(page, NO_OUT)).toHaveValue('It was small');
});

test('AC-22: with only undecided items, it does not ask what is out', async ({
  page,
}) => {
  await startItems(page, [GIFT]);
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(field(page, NO_OUT)).toHaveCount(0);
  await expectReady(page);
});

test('AC-23: each item on two sides has a line', async ({ page }) => {
  await startItems(page, [
    PAY,
    REFUND,
    { ...REFUND, thing: 'pay by card' },
    { ...SUNDAY, thing: 'Pay by card!' },
    { ...GIFT, thing: 'Pay by card' },
  ]);
  await expectFound(page, [
    [3, 'pay by card', "It's out here, but in under item 1."],
    [4, 'Pay by card!', "It's out for now here, but in under item 1."],
    [5, 'Pay by card', "It's undecided here, but in under item 1."],
  ]);
  await expect(found(page).getByText(TEXT_ONLY, { exact: true })).toBeVisible();
  await expect(found(page).getByText(NOTHING, { exact: true })).toHaveCount(0);
});

test('AC-23: when nothing is on two sides, it says so', async ({ page }) => {
  await startItems(page, [PAY, { ...REFUND, side: '' }]);
  await expect(tool.cell(page, 2)).toBeVisible();
  await expect(found(page)).toHaveCount(0);
  await choose(page, 2, 'Out');
  await expect(found(page).getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(found(page).getByText(TEXT_ONLY, { exact: true })).toBeVisible();
  await type(page, 1, 'What it is', '  ');
  await expect(found(page)).toHaveCount(0);
});

const PAY_LINE =
  'Pay by card. Why: Most customers ask for it. Agreed by: Head of sales.';
const REFUND_LINE =
  'Refunds in the app. Why: The stores do them. Agreed by: Head of sales. Told: Store managers.';
const SUNDAY_LINE =
  'Delivery on Sundays. Why: No drivers until fall. Agreed by: Head of delivery. Told: Customer service.';
const GIFT_LINE =
  "Gift cards. Why: We don't know the cost. Who decides: Head of sales. Decide by: June 12.";

test('AC-24: the scope has the four sides in order', async ({ page }) => {
  await startItems(page, [GIFT, SUNDAY, REFUND, PAY]);
  for (const name of ['In', 'Out', 'Out for now', 'Undecided']) {
    await expect(
      theScope(page).getByRole('heading', { name, exact: true }),
    ).toBeVisible();
  }
  await expect(theScope(page)).toContainText('Mine');
  await expect(theScope(page).getByRole('listitem')).toHaveText([
    PAY_LINE,
    REFUND_LINE,
    SUNDAY_LINE,
    GIFT_LINE,
  ]);
  await expect(theScope(page)).not.toContainText(NO_OUT);
});

test('AC-25: what is empty is not in the scope, and neither are its words', async ({
  page,
}) => {
  await startItems(page, [
    { ...GIFT, by: 'soon', why: '' },
    { ...REFUND, who: ' ', told: 'Not yet' },
    { ...PAY, side: '' },
  ]);
  await expect(theScope(page).getByRole('listitem')).toHaveText([
    'Refunds in the app. Why: The stores do them.',
    'Gift cards. Who decides: Head of sales.',
  ]);
  await expect(theScope(page)).not.toContainText('Pay by card');
  await expect(
    theScope(page).getByRole('heading', { name: 'In', exact: true }),
  ).toHaveCount(0);
  const line = theScope(page).getByText(
    "1 item isn't marked in or out yet, so it isn't shown here.",
    { exact: true },
  );
  await expect(line).toBeVisible();
  await choose(page, 3, 'In');
  await expect(theScope(page)).toContainText(PAY_LINE);
  await expect(line).toHaveCount(0);
  await choose(page, 3, 'Choose');
  await type(page, 1, 'What it is', ' ');
  await type(page, 2, 'What it is', ' ');
  await expect(theScope(page)).toHaveCount(0);
});

test('R13: the scope says why nothing is out', async ({ page }) => {
  await startItems(page, [GIFT, PAY], { all: 'They asked for all of it.' });
  await expect(theScope(page)).toContainText(
    /Pay by card.*Why nothing is out.*They asked for all of it\..*Gift cards/s,
  );
});

test('AC-26: the scope is copied in two ways', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startItems(page, [PAY, REFUND]);
  expect(await copied(page, 'Copy scope')).toBe(`# Mine

## In

- ${PAY_LINE}

## Out

- ${REFUND_LINE}
`);
  // "Copied." can still be there from the first, so this waits for the text.
  await press(page, 'Copy as plain text');
  await expect.poll(async () => {
    const text = await page.evaluate(() => navigator.clipboard.readText());
    return text.replaceAll('\r\n', '\n').trimEnd();
  }).toBe(`Mine

In
- ${PAY_LINE}

Out
- ${REFUND_LINE}`);
});

test('AC-27: a complete scope is ready, with nothing to change', async ({
  page,
}) => {
  await startItems(page, [PAY, REFUND, SUNDAY, { ...GIFT, by: '' }]);
  await expectCounts(page, ['1 in', '2 out', '1 undecided', '1 to change']);
  await type(page, 4, 'Decide by', 'June 12');
  await expectCounts(page, ['1 in', '2 out', '1 undecided', '0 to change']);
  await expectReady(page);
});

test('AC-28: a refresh keeps the work and the open scope', ({ page }) =>
  check.refresh(page));

test('AC-29: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-30: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-31: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-32: a ready scope is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-33: the CSV has a row for each item', ({ page }) => check.csv(page));

test('AC-34: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-35: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-36: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-37: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-38: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-39: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-40: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-41: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-42: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-43: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-44: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-45: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-46: Undo of an import goes away once an imported scope is changed', ({
  page,
}) => check.undoGone(page));

test('AC-47: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-48: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-49: the instructions pasted into Import give one ready scope', ({
  page,
}) => check.skillExample(page));

test('AC-50: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-51: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-52: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-53: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-54: a scope is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-55: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-55: long words in what was found and the scope do not widen the page', async ({
  page,
}) => {
  const long = 'x'.repeat(200);
  const row = { thing: long, why: long, who: 'x'.repeat(80), keep: long };
  await startItems(page, [
    { ...row, side: 'in' },
    { ...row, side: 'out', told: 'x'.repeat(80) },
    { ...row, side: 'open', by: 'x'.repeat(40) },
  ]);
  await expect(found(page)).toContainText(`Kept: ${long}`);
  await expect(theScope(page)).toContainText(long);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-56: the samples show every status', ({ page }) => check.samples(page));

test('AC-57: changing a sample leaves my own scopes alone', ({ page }) =>
  check.ownApart(page));

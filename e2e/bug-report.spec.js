import { sheet } from '../src/tools/bug-report/logic.js';
import { callout, choice, copied, field, press, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/bug-report.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Order disappears after paying

- **What happened:** The page shows "Error 500", and the order is not in my list
- **What you expected:** The order shows at the top of my list
- **Where:** Checkout, step 2
- **Version and device:** Version 4.2, iPhone 13, Safari
- **How often:** Every time

| Step | Keep it because | Found |
| --- | --- | --- |
| Put one mug in the cart |  |  |
| Choose "Pay later" |  |  |
| Press "Place order" |  |  |
`;

const tool = toolFor(sheet, {
  id: 'bug-report',
  titleLabel: 'Name of the report',
  status: 'Add a step',
  statuses: [
    'Take out private details',
    'Add a step',
    'Write every step',
    'Say what happened',
    'Say what you saw',
    'Split the report',
    'Say what you expected',
    'Make every step clear',
    'Say where',
    'Say which version',
    'Say how often',
    'Ready',
  ],
  table: 'steps',
  label: 'Step',
  other: { part: 'keep', value: 'Any product will do' },
  good: { title: 'Order disappears after paying', text: GOOD },
  csv: {
    name: 'bug-reports.csv',
    header:
      'report,what happened,what you expected,where,version and device,how often,anything else,why it can stay as it is,row,step,keep it because,found,missing,report number',
    items: [
      {
        title: 'Shop',
        happened: 'The page stays white, all of it',
        expected: 'The list',
        place: 'Checkout',
        version: '4.2',
        often: 'always',
        extra: 'It worked last week',
        rows: ['Log in as usual', '007'],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,,Add a step,1',
      `Shop,"The page stays white, all of it",The list,Checkout,'4.2,Every time,It worked last week,,1,Log in as usual,,"Not clear: ""as usual""",Make every step clear,2`,
      `Shop,"The page stays white, all of it",The list,Checkout,'4.2,Every time,It worked last week,,2,'007,,,Make every step clear,2`,
    ],
  },
  skill: 'write-bug-report',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never make up a step, a version or a result',
    'what I saw',
    'passwords and email addresses',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Order disappears after paying', detail: '3 steps.' },
  stops: [
    'What happened',
    'What you expected',
    'Where',
    'Version and device',
    'How often',
    'Anything else',
    'Why it can stay as it is',
    ...[1, 2, 3].flatMap((number) => [
      `Step, step ${number}`,
      `Keep it because, step ${number}`,
      `Delete step ${number}`,
    ]),
    'Add a step',
    'Add several at once',
    'What was found',
    'The report',
    'Copy report',
    'Copy as plain text',
  ],
  heading: 'Can someone else see the same bug?',
  text: 'Write what you did, what you expected and what happened. The tool flags "it doesn\'t work", steps nobody could follow, two bugs in one, and private details that should not be in a ticket.',
  samples: 14,
});
const { check } = tool;

test('AC-1: the first report is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new report goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted report comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new step is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted step comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a report with 50 steps is full, and says so', ({ page }) =>
  check.full(page));

const NOT_AI =
  'This check looks for certain words. It isn\'t AI. It can miss things, including private details, and it can be wrong. If a finding is wrong, write why under "Keep it because" for a step, or under "Why it can stay as it is" for the rest.';
const NOTHING =
  'Nothing flagged in what you wrote. Follow your own steps once more, from the start.';
const WARNING =
  'There may be a private detail in this report. Check it before you send it.';
const REASON = 'It happens with any product';
const HIDDEN = 'Text with a private detail';
const CART = 'Put one mug in the cart';
const ORDER = 'Press "Place order"';
const USUAL = 'Log in as usual';
const NOT_CLEAR =
  'Someone else can\'t follow this: "as usual". What exactly did you do?';
const WHITE = 'The page stays white, and the order is not in my list';
const DONE = {
  happened: WHITE,
  expected: 'The order shows at the top of my list',
  place: 'Checkout, step 2',
  version: 'Version 4.2, iPhone 13, Safari',
  often: 'always',
};

// A report with these steps, complete apart from the fields given.
const startReport = (page, fields = {}, rows = [CART]) =>
  tool.start(page, [{ title: 'Mine', ...DONE, ...fields, rows }]);
async function settle(box, text) {
  await box.fill(text);
  await box.press('Tab');
}
const type = (page, number, label, text) =>
  settle(tool.cell(page, number, label), text);
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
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

const whatWasFound = (page) =>
  page.getByRole('region', { name: 'What was found', exact: true });
// All that the list says: [[number or field, text, ...lines]]. How the parts are
// set apart is not in the spec, so spaces do not count.
const expectFound = (page, all) =>
  expect
    .poll(async () => {
      const texts = await page
        .getByRole('list', { name: 'Things found in this report' })
        .getByRole('listitem')
        .allTextContents();
      return texts.map((text) =>
        text.replace(/\s+/g, '').replace(/^(?:Step)?(\d+)[.:]?/, '$1'),
      );
    })
    .toEqual(all.map((parts) => parts.join('').replace(/\s+/g, '')));

const theReport = (page) =>
  page.getByRole('region', { name: 'The report', exact: true });
const allowCopying = (page) =>
  page.context().grantPermissions(['clipboard-read', 'clipboard-write']);

test('AC-11: a step with only spaces has no text', async ({ page }) => {
  await startReport(page, {}, [CART, '   ']);
  await expectCallout(page, 'Step 2 has no text. What did you do?');
  await expectStatus(page, 'Write every step');
  await press(page, 'Go to step 2');
  await expect(tool.cell(page, 2)).toBeFocused();
});

test('AC-12: "Log in as usual" is not clear, and "as usual" is named', async ({
  page,
}) => {
  await startReport(page, {}, [CART, USUAL]);
  await expectCallout(page, 'Step 2 says "as usual". What exactly did you do?');
  await expectStatus(page, 'Make every step clear');
  await press(page, 'Go to step 2');
  await expect(tool.cell(page, 2)).toBeFocused();
});

test('AC-13: "Choose usual delivery" is clear', async ({ page }) => {
  await startReport(page, {}, ['Choose usual delivery']);
  await expect(whatWasFound(page).getByText(NOTHING)).toBeVisible();
  await expectReady(page);
});

test('AC-14: with a reason a step no longer counts, and still shows', async ({
  page,
}) => {
  await startReport(page, {}, [USUAL]);
  await expectCounts(page, ['1 step', '1 to change']);
  await type(page, 1, 'Keep it because', '   ');
  await expectCounts(page, ['1 step', '1 to change']);
  await type(page, 1, 'Keep it because', REASON);
  await expectCounts(page, ['1 step', '0 to change']);
  await expectFound(page, [[1, USUAL, NOT_CLEAR, `Kept: ${REASON}`]]);
  await expectReady(page);
});

test('AC-15: what happened has to be said', async ({ page }) => {
  await startReport(page, { happened: '' });
  await expectCallout(page, 'What did you see?');
  await expectStatus(page, 'Say what happened');
  await press(page, 'Go to "What happened"');
  await expect(field(page, 'What happened')).toBeFocused();
  await settle(field(page, 'What happened'), WHITE);
  await expectReady(page);
});

test('AC-16: "The button doesn\'t work" says only that it failed', async ({
  page,
}) => {
  await startReport(page, { happened: "The button doesn't work" });
  // The spec writes these words with a capital at the start of the callout.
  await expect(callout(page)).toContainText(
    /"doesn't work" can mean many things\. What did you see on the screen\?/i,
  );
  await expectStatus(page, 'Say what you saw');
  await press(page, 'Go to "What happened"');
  await expect(field(page, 'What happened')).toBeFocused();
});

test('AC-17: an error with its words in quotes is fine, and without them it is not', async ({
  page,
}) => {
  await startReport(page, { happened: 'It shows an error: "Card refused"' });
  await expectReady(page);
  await settle(field(page, 'What happened'), 'It shows an error');
  await expectStatus(page, 'Say what you saw');
});

test('AC-18: "also" sounds like two bugs', async ({ page }) => {
  await startReport(page, {
    happened: 'The page is blank for a minute. The logo is also gone.',
  });
  await expectCallout(
    page,
    '"What happened" says "also". If that is another bug, write a report for each.',
  );
  await expectStatus(page, 'Split the report');
  await press(page, 'Go to "What happened"');
  await expect(field(page, 'What happened')).toBeFocused();
});

test('AC-19: with a reason what happened can stay, and still shows', async ({
  page,
}) => {
  const happened = 'The logo is also gone';
  await startReport(page, { happened });
  await expectStatus(page, 'Split the report');
  await settle(field(page, 'Why it can stay as it is'), REASON);
  await expectFound(page, [
    [
      'What happened',
      happened,
      'This may be two bugs: "also". If it is, write a report for each.',
      `Kept: ${REASON}`,
    ],
  ]);
  await expectReady(page);
});

test('AC-20: what you expected has to be said, and be something else', async ({
  page,
}) => {
  await startReport(page, { expected: '' });
  const expected = field(page, 'What you expected');
  await expectCallout(page, 'What did you expect to see?');
  await expectStatus(page, 'Say what you expected');
  await press(page, 'Go to "What you expected"');
  await expect(expected).toBeFocused();
  await settle(expected, WHITE.toUpperCase());
  await expectCallout(
    page,
    'What you expected is the same as what happened. What should have been different?',
  );
  await expectStatus(page, 'Say what you expected');
  await press(page, 'Go to "What you expected"');
  await expect(expected).toBeFocused();
  await settle(expected, DONE.expected);
  await expectReady(page);
});

test('AC-21: where, which version and how often are asked for in that order', async ({
  page,
}) => {
  await startReport(page, { place: '', version: '', often: '' });
  await expectCallout(page, 'Which page or screen were you on?');
  await expectStatus(page, 'Say where');
  await press(page, 'Go to "Where"');
  await expect(field(page, 'Where')).toBeFocused();
  await settle(field(page, 'Where'), DONE.place);

  await expectCallout(
    page,
    'Which version were you using, and on which device or browser?',
  );
  await expectStatus(page, 'Say which version');
  await press(page, 'Go to "Version and device"');
  await expect(field(page, 'Version and device')).toBeFocused();
  await settle(field(page, 'Version and device'), DONE.version);

  const often = choice(page, 'How often');
  await expectCallout(page, 'Does it happen every time?');
  await expectStatus(page, 'Say how often');
  await press(page, 'Go to "How often"');
  await expect(often).toBeFocused();
  await expect(often.locator('option')).toHaveText([
    'Choose',
    'Every time',
    'Sometimes',
    'Only once',
  ]);
  await often.selectOption({ label: 'Sometimes' });
  await expectReady(page);
  await often.selectOption({ label: 'Choose' });
  await expectStatus(page, 'Say how often');
});

test('AC-22: an email address is flagged and never repeated', async ({
  page,
}) => {
  await startReport(page, { extra: 'Ask sam@shop.com' });
  await expectCallout(
    page,
    '"Anything else" has an email address in it. Take it out before you send this to anyone.',
  );
  await expectFound(page, [
    [
      'Anything else',
      HIDDEN,
      'Private detail: an email address. Take it out before you send this.',
    ],
  ]);
  await expect(callout(page)).not.toContainText('sam@');
  await expect(whatWasFound(page)).not.toContainText('sam@');
  await expectStatus(page, 'Take out private details');
  await callout(page).getByRole('button').click();
  await expect(field(page, 'Anything else')).toBeFocused();
});

test('AC-23: a made-up address and a wrong password are not private', async ({
  page,
}) => {
  await startReport(page, { extra: 'I am sam@example.com' }, [
    'Wait until it says that the password is wrong',
  ]);
  await expect(whatWasFound(page).getByText(NOTHING)).toBeVisible();
  await expectReady(page);
});

test('AC-24: a password in a step is flagged, and the report warns', async ({
  page,
}) => {
  await allowCopying(page);
  await startReport(page, {}, [CART, 'Log in with password: blue42']);
  await expectCallout(
    page,
    'Step 2 has a password in it. Take it out before you send this to anyone.',
  );
  await expect(callout(page)).not.toContainText('blue42');
  await expect(page.getByText(WARNING, { exact: true })).toBeVisible();
  // It can still be copied.
  expect(await copied(page, 'Copy report')).toContain('blue42');
  await expectStatus(page, 'Take out private details');
  await press(page, 'Go to step 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'Keep it because', 'It is a made-up one');
  // One reason can stand beside several texts, so this stays.
  await expect(page.getByText(WARNING, { exact: true })).toBeVisible();
  await expectReady(page);
});

test('AC-25: 16 digits are private only when they can be a card number', async ({
  page,
}) => {
  // From the right, every second digit is doubled: eight times 2 + 8 = 80. With a
  // 1 at the end it is 79.
  await startReport(page, {}, ['Pay with 4242 4242 4242 4242']);
  await expectCallout(
    page,
    'Step 1 has a card number in it. Take it out before you send this to anyone.',
  );
  await expectStatus(page, 'Take out private details');
  await type(page, 1, 'Step', 'Pay with 4242 4242 4242 4241');
  await expectReady(page);
});

test('AC-26: a finding in a field comes first, and a step has its number', async ({
  page,
}) => {
  const happened = "The button doesn't work";
  await startReport(page, { happened }, [CART, USUAL]);
  await expectFound(page, [
    [
      'What happened',
      happened,
      'Says only that it failed: "doesn\'t work". What did you see?',
    ],
    [2, USUAL, NOT_CLEAR],
  ]);
});

test('AC-27: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  const part = whatWasFound(page);
  await startReport(page, { happened: '' }, ['   ']);
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(part).toHaveCount(0);

  await type(page, 1, 'Step', CART);
  await expect(part.getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();

  await type(page, 1, 'Step', USUAL);
  await expectFound(page, [[1, USUAL, NOT_CLEAR]]);
  await expect(part.getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();
});

test('AC-28: the report has its parts in order, and is copied in two ways', async ({
  page,
}) => {
  await allowCopying(page);
  await startReport(page, { extra: 'It worked last week' }, [CART, ORDER]);
  await expect(theReport(page).locator('ol > li')).toHaveText([CART, ORDER]);
  await expect(theReport(page)).toContainText(
    /Mine.*Steps.*What I expected.*The order shows at the top of my list.*What happened.*The page stays white.*Where.*Checkout, step 2.*Version and device.*Version 4\.2.*How often.*Every time.*Anything else.*It worked last week/s,
  );
  expect(await copied(page, 'Copy report')).toBe(`# Mine

## Steps

1. ${CART}
2. ${ORDER}

## What I expected

${DONE.expected}

## What happened

${WHITE}

- **Where:** Checkout, step 2
- **Version and device:** Version 4.2, iPhone 13, Safari
- **How often:** Every time
- **Anything else:** It worked last week
`);

  // "Copied." can still be there from the first, so this waits for the text.
  await press(page, 'Copy as plain text');
  await expect.poll(async () => {
    const text = await page.evaluate(() => navigator.clipboard.readText());
    return text.replaceAll('\r\n', '\n').trimEnd();
  }).toBe(`Mine

Steps
1. ${CART}
2. ${ORDER}

What I expected
${DONE.expected}

What happened
${WHITE}

Where: Checkout, step 2
Version and device: Version 4.2, iPhone 13, Safari
How often: Every time
Anything else: It worked last week`);
});

test('AC-29: what is empty is not in the report, and neither are reasons', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine', reason: REASON, rows: ['  '] }]);
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(theReport(page)).toHaveCount(0);

  await type(page, 1, 'Step', CART);
  await type(page, 1, 'Keep it because', REASON);
  await expect(theReport(page).locator('ol > li')).toHaveText([CART]);
  for (const words of [
    'What I expected',
    'What happened',
    'Where',
    'Version and device',
    'How often',
    'Anything else',
    REASON,
  ]) {
    await expect(theReport(page)).not.toContainText(words);
  }
});

test('AC-30: a complete report is ready, with nothing to change', async ({
  page,
}) => {
  await startReport(page, {}, [CART, '']);
  await expectCounts(page, ['2 steps', '1 to change']);
  await type(page, 2, 'Step', ORDER);
  await expectCounts(page, ['2 steps', '0 to change']);
  await expectReady(page);
});

test('R7: there is a hint above the fields and one above the steps', async ({
  page,
}) => {
  await startReport(page);
  await expect(
    page
      .getByRole('region', { name: 'About this bug', exact: true })
      .getByText(
        "Leave out passwords, and real people's names and email addresses. Everyone who can open the ticket will see them.",
      ),
  ).toBeVisible();
  await expect(
    page.getByText(
      'Write each thing you did on its own row, so that someone who has never seen this page can do the same.',
    ),
  ).toBeVisible();
});

test('R8: a private detail in the name is flagged, and the button goes to it', async ({
  page,
}) => {
  await startReport(page);
  await tool.rename(page, 'My password is blue42');
  await expectCallout(
    page,
    '"Name of the report" has a password in it. Take it out before you send this to anyone.',
  );
  await press(page, 'Go to "Name of the report"');
  await expect(tool.title(page)).toBeFocused();
});

test('AC-31: a refresh keeps the work and the open report', ({ page }) =>
  check.refresh(page));

test('AC-32: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-33: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-34: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-35: a ready report is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-36: the CSV has a row for each step', ({ page }) => check.csv(page));

test('AC-37: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-38: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-39: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-40: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-41: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-42: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-43: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-44: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-45: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-46: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-47: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-48: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-49: Undo of an import goes away once an imported report is changed', ({
  page,
}) => check.undoGone(page));

test('AC-50: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-51: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-52: the instructions pasted into Import give one ready report', ({
  page,
}) => check.skillExample(page));

test('AC-53: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-54: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-55: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-56: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-57: a report is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-58: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-59: the samples show every status', ({ page }) => check.samples(page));

test('AC-60: changing a sample leaves my own reports alone', ({ page }) =>
  check.ownApart(page));

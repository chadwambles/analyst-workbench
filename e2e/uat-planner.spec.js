import { sheet } from '../src/tools/uat-planner/logic.js';
import { callout, choice, copied, field, press, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/uat-planner.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## New checkout in the stores

- **Test days:** 4
- **Hours a day:** 2
- **When we are done:** Every test is done, and no open problem stops a sale
- **Who signs off:** Store manager

| What gets tested | Who tests it | Who the tester is | When | Test data | Tests | Minutes for one test | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sell with cash and card | Cashier | Will use it at work | Monday and Tuesday | A test card, and $100 in coins and bills | 20 | 10 |  |  |
| Refund an order | Cashier | Will use it at work | Wednesday | Ten orders from last week | 12 | 15 |  |  |
| Close the day | Shift lead | Will use it at work | Thursday evening | A full day of test sales | 2 | 45 |  |  |
`;

const tool = toolFor(sheet, {
  id: 'uat-planner',
  titleLabel: 'Name of the test plan',
  status: 'Add an area',
  statuses: [
    'Add an area',
    'Name every area',
    'Say who tests it',
    'Say who the tester is',
    'Find another tester',
    'Find a real user',
    'Say when',
    'Say which data',
    'Say how many tests',
    'Say how long a test takes',
    'Say how many days',
    'Say how many hours',
    'Make it fit',
    'Say when you are done',
    'Say who signs off',
    'Ready',
  ],
  table: 'areas',
  label: 'What gets tested',
  other: { part: 'who', value: 'Cashier' },
  good: { title: 'New checkout in the stores', text: GOOD },
  csv: {
    name: 'test-plans.csv',
    header:
      'test plan,test days,hours a day,when we are done,who signs off,why it still fits,row,what gets tested,who tests it,who the tester is,when,test data,tests,minutes for one test,keep it because,found,missing,test plan number',
    items: [
      {
        title: 'Shop',
        days: '4',
        hours: '2.5',
        done: 'Every test is done, and nothing is open',
        signer: 'Owner',
        rows: [
          {
            area: 'Refund an order',
            who: 'Developer',
            link: 'built',
            day: 'Day 2',
            data: '007',
            tests: '12',
            minutes: '15',
            keep: 'Nobody else has the key, yet',
          },
          { area: 'Close the day', who: 'Consultant', link: 'other' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,,,,,,Add an area,1',
      `Shop,4,2.5,"Every test is done, and nothing is open",Owner,,1,Refund an order,Developer,Helped build it,Day 2,'007,12,15,"Nobody else has the key, yet",Helped build it,Find a real user,2`,
      'Shop,4,2.5,"Every test is done, and nothing is open",Owner,,2,Close the day,Consultant,Someone else,,,,,,No real user,Find a real user,2',
    ],
  },
  skill: 'plan-uat',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never make up a tester, a number of tests or how long one takes',
    'who will use it at work',
    'Use roles, not the names of people',
    'Add up the time for each tester',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'New checkout in the stores', detail: '3 areas.' },
  stops: [
    'Test days',
    'Hours a day',
    'When we are done',
    'Who signs off',
    'Why it still fits',
    ...[1, 2, 3].flatMap((number) => [
      `What gets tested, area ${number}`,
      `Who tests it, area ${number}`,
      `Who the tester is, area ${number}`,
      `When, area ${number}`,
      `Test data, area ${number}`,
      `Tests, area ${number}`,
      `Minutes for one test, area ${number}`,
      `Keep it because, area ${number}`,
      `Delete area ${number}`,
    ]),
    'Add an area',
    'Add several at once',
    'What was found',
    'The time',
    'The time, scrolls',
    'The plan',
    'Copy plan',
    'Copy as plain text',
  ],
  heading: 'Who will try it before everyone has to use it?',
  text: 'Plan your user acceptance testing (UAT): what gets tested, by whom, when and with what data. The tool adds up the time. It flags areas no real user tests, testers who helped build it, and plans that need more time than you have.',
  samples: 19,
});
const { check } = tool;

test('AC-1: the first test plan is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new test plan goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted test plan comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new area is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted area comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a test plan with 100 areas is full, and says so', ({ page }) =>
  check.full(page));

const REASON = 'Nobody else has the key';
const NO_USER = 'No one who will use it at work is testing this.';
const ALL_REAL = 'Someone who will use it tests every area.';
const TIME_NOTE =
  'This counts each test once. Leave extra time to test again after a fix. If several people share a role, give each one a row and a name of their own, such as Cashier 1 and Cashier 2.';
const TIME_HEADINGS = ['Tester', 'Tests', 'Time they need', 'Time they have'];
const REFUND = {
  area: 'Refund an order',
  who: 'Cashier',
  link: 'user',
  day: 'Tuesday morning',
  data: 'Ten orders from last week',
  tests: '12',
  minutes: '15',
};
const SELL = {
  ...REFUND,
  area: 'Sell with cash and card',
  day: 'Monday',
  data: 'A test card',
  tests: '20',
  minutes: '10',
};
const CLOSE = {
  area: 'Close the day',
  who: 'Shift lead',
  link: 'user',
  day: 'Thursday evening',
  data: 'A full day of test sales',
  tests: '2',
  minutes: '45',
};
const BUILT = { ...REFUND, who: 'Developer', link: 'built' };
const OTHER = { ...REFUND, who: 'Consultant', link: 'other' };
// 4 days of 2 hours is 8 hours.
const DONE = {
  days: '4',
  hours: '2',
  done: 'Every test is done.',
  signer: 'Store manager',
};

// A test plan that is complete apart from what is given.
const startAreas = (page, rows, fields = {}) =>
  tool.start(page, [{ title: 'Mine', ...DONE, ...fields, rows }]);
async function settle(box, text) {
  await box.fill(text);
  await box.press('Tab');
}
const type = (page, number, label, text) =>
  settle(tool.cell(page, number, label), text);
const link = (page, number) =>
  choice(page, `Who the tester is, area ${number}`);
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

// How the parts are set apart is not in the spec, so spaces do not count.
const withoutSpaces = (text) => text.replace(/\s+/g, '');
const expectTexts = (all, texts) =>
  expect
    .poll(async () => (await all.allTextContents()).map(withoutSpaces))
    .toEqual(texts.map((parts) => withoutSpaces(parts.join(''))));
// All that the list says: [[number, name, ...lines]].
const expectFound = (page, all) =>
  expectTexts(
    page
      .getByRole('list', { name: 'Areas with something found' })
      .getByRole('listitem'),
    all,
  );
// The rows under the headings of "The time": [[tester, tests, need, have]].
const expectTimes = (page, rows) =>
  expectTexts(region(page, 'The time').getByRole('row'), [
    TIME_HEADINGS,
    ...rows,
  ]);

test('AC-11: an area needs a name, and then a tester', async ({ page }) => {
  await startAreas(page, [SELL, { ...REFUND, area: '   ', who: '' }]);
  await expectCallout(page, 'Area 2 has no name. What gets tested?');
  await expectStatus(page, 'Name every area');
  await pressCallout(page, 'Go to area 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'What gets tested', 'Refund an order');

  await expectCallout(page, 'Who tests "Refund an order"?');
  await expectStatus(page, 'Say who tests it');
  await pressCallout(page, 'Go to area 2');
  await expect(tool.cell(page, 2, 'Who tests it')).toBeFocused();
  await type(page, 2, 'Who tests it', 'Cashier');
  await expectReady(page);
});

test('AC-12: it asks who the tester is, by name', async ({ page }) => {
  await startAreas(page, [{ ...REFUND, link: '' }]);
  await expect(link(page, 1).locator('option')).toHaveText([
    'Choose',
    'Will use it at work',
    'Helped build it',
    'Someone else',
  ]);
  await expectCallout(
    page,
    'Will "Cashier" use this at work, or did they help build it?',
  );
  await expectStatus(page, 'Say who the tester is');
  await pressCallout(page, 'Go to area 1');
  await expect(link(page, 1)).toBeFocused();
  await link(page, 1).selectOption({ label: 'Will use it at work' });
  await expectReady(page);
  await link(page, 1).selectOption({ label: 'Choose' });
  await expectStatus(page, 'Say who the tester is');
});

test('AC-13: who helped build it needs a reason, or another tester', async ({
  page,
}) => {
  await startAreas(page, [SELL, BUILT]);
  await expectCallout(
    page,
    '"Developer" helped build "Refund an order". Who else can test it?',
  );
  await expectStatus(page, 'Find another tester');
  await pressCallout(page, 'Go to area 2');
  await expect(tool.cell(page, 2, 'Who tests it')).toBeFocused();
  await type(page, 2, 'Keep it because', '   ');
  await expectStatus(page, 'Find another tester');
  await type(page, 2, 'Keep it because', REASON);
  await expectCounts(page, ['2 areas', '2 testers', '0 to change']);
  await expectReady(page);
});

test('AC-14: an area that only someone else tests needs a real user', async ({
  page,
}) => {
  await startAreas(page, [SELL, OTHER]);
  await expectCallout(
    page,
    'Nobody who will do "Refund an order" at work is testing it. Who can?',
  );
  await expectStatus(page, 'Find a real user');
  await pressCallout(page, 'Go to area 2');
  await expect(tool.cell(page, 2, 'Who tests it')).toBeFocused();
});

test('AC-15: someone else can test beside a real user', async ({ page }) => {
  await startAreas(page, [OTHER, { ...REFUND, area: 'refund AN order' }]);
  await expect(region(page, 'What was found')).toContainText(ALL_REAL);
  await expectReady(page);
});

test('AC-16: an area needs a day, and then data', async ({ page }) => {
  await startAreas(page, [{ ...REFUND, day: '  ', data: '' }]);
  await expectCallout(page, 'When does "Cashier" test "Refund an order"?');
  await expectStatus(page, 'Say when');
  await pressCallout(page, 'Go to area 1');
  await expect(tool.cell(page, 1, 'When')).toBeFocused();
  await type(page, 1, 'When', 'Day 2');

  await expectCallout(
    page,
    'What does "Cashier" need to test "Refund an order"? Think of accounts, orders and dates.',
  );
  await expectStatus(page, 'Say which data');
  await pressCallout(page, 'Go to area 1');
  await expect(tool.cell(page, 1, 'Test data')).toBeFocused();
  await type(page, 1, 'Test data', 'Ten orders');
  await expectReady(page);
});

test('AC-17: tests and minutes are whole numbers within their limits', async ({
  page,
}) => {
  await startAreas(page, [REFUND]);
  for (const [label, good, status, message, all] of [
    [
      'Tests',
      '12',
      'Say how many tests',
      'How many tests are there for "Refund an order"? Use a whole number from 1 to 500.',
      ['0', '501', 'ten', '2.5'],
    ],
    [
      'Minutes for one test',
      '15',
      'Say how long a test takes',
      'How many minutes does one test of "Refund an order" take? Use a whole number from 1 to 480.',
      ['0', '481'],
    ],
  ]) {
    for (const bad of all) {
      await type(page, 1, label, bad);
      await expectCallout(page, message);
    }
    await expectStatus(page, status);
    await pressCallout(page, 'Go to area 1');
    await expect(tool.cell(page, 1, label)).toBeFocused();
    await type(page, 1, label, good);
    await expectReady(page);
  }
});

test('AC-18: test days and hours a day have to be possible', async ({
  page,
}) => {
  await startAreas(page, [REFUND]);
  for (const [label, good, status, message, all] of [
    [
      'Test days',
      '4',
      'Say how many days',
      'How many days do you have for testing? Use a whole number from 1 to 60.',
      ['0', '61'],
    ],
    [
      'Hours a day',
      '2.5',
      'Say how many hours',
      'How many hours a day can one person test? Use a number from 0.5 to 12, such as 2 or 1.25.',
      ['13'],
    ],
  ]) {
    for (const bad of all) {
      await settle(field(page, label), bad);
      await expectCallout(page, message);
    }
    await expectStatus(page, status);
    await pressCallout(page, `Go to "${label}"`);
    await expect(field(page, label)).toBeFocused();
    await settle(field(page, label), good);
    await expectReady(page);
  }
});

test('AC-19: a tester with more to do than there is time for is named', async ({
  page,
}) => {
  // 12 x 30 + 12 x 30 = 720 minutes is 12 hours.
  const half = { tests: '12', minutes: '30' };
  await startAreas(page, [
    { ...SELL, ...half },
    { ...REFUND, ...half },
  ]);
  await expectCallout(
    page,
    '"Cashier" has 12 hours of tests, and 8 hours to do them. Cut some tests, add a tester or add days. If it does fit, say why under "Why it still fits".',
  );
  await expectTimes(page, [['Cashier', '24', '12 hours, too much', '8 hours']]);
  await expectStatus(page, 'Make it fit');
  await pressCallout(page, 'Go to "Test days"');
  await expect(field(page, 'Test days')).toBeFocused();
});

test('AC-20: exactly enough time fits, and a minute more does not', async ({
  page,
}) => {
  // 31 x 15 + 1 x 15 = 480 minutes is 8 hours.
  await startAreas(page, [
    { ...REFUND, tests: '31' },
    { ...SELL, tests: '1', minutes: '15' },
  ]);
  await expectTimes(page, [['Cashier', '32', '8 hours', '8 hours']]);
  await expectReady(page);

  await type(page, 2, 'Minutes for one test', '16');
  await expectCallout(
    page,
    '"Cashier" has 8 hours 1 minute of tests, and 8 hours to do them. Cut some tests, add a tester or add days. If it does fit, say why under "Why it still fits".',
  );
  await expectTimes(page, [
    ['Cashier', '32', '8 hours 1 minute, too much', '8 hours'],
  ]);
  await expectStatus(page, 'Make it fit');
});

test('AC-21: with a reason it can be too much, and still says so', async ({
  page,
}) => {
  await startAreas(page, [{ ...REFUND, tests: '48' }], { done: '' });
  await settle(field(page, 'Why it still fits'), '   ');
  await expectStatus(page, 'Make it fit');
  await settle(field(page, 'Why it still fits'), 'They stay late twice');
  await expectStatus(page, 'Say when you are done');
  // 48 x 15 = 720 minutes is 12 hours.
  await expectTimes(page, [['Cashier', '48', '12 hours, too much', '8 hours']]);
});

test('AC-22: each tester has a row with their time', async ({ page }) => {
  // 20 x 10 + 12 x 15 = 380 minutes is 6.33 hours. 2 x 45 = 90 minutes.
  await startAreas(page, [SELL, CLOSE, { ...REFUND, who: 'CASHIER' }]);
  await expectTimes(page, [
    ['Cashier', '32', '6 hours 20 minutes', '8 hours'],
    ['Shift lead', '2', '1 hour 30 minutes', '8 hours'],
  ]);
  await expect(
    region(page, 'The time').getByText(TIME_NOTE, { exact: true }),
  ).toBeVisible();

  await settle(field(page, 'Test days'), '');
  await expectTimes(page, [
    ['Cashier', '32', '6 hours 20 minutes'],
    ['Shift lead', '2', '1 hour 30 minutes'],
  ]);
});

test('R11: without a tester with good numbers there is no time', async ({
  page,
}) => {
  await startAreas(page, [{ ...REFUND, tests: '0' }]);
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(region(page, 'The time')).toHaveCount(0);
  await type(page, 1, 'Tests', '4');
  await expectTimes(page, [['Cashier', '4', '1 hour', '8 hours']]);
});

test('AC-23: it asks when you are done, and then who signs off', async ({
  page,
}) => {
  await startAreas(page, [REFUND], { done: '  ', signer: '' });
  await expectCallout(
    page,
    'What has to be true before this can go live? Decide that before you start testing.',
  );
  await expectStatus(page, 'Say when you are done');
  await pressCallout(page, 'Go to "When we are done"');
  await expect(field(page, 'When we are done')).toBeFocused();
  await settle(field(page, 'When we are done'), 'Every test is done');

  await expectCallout(
    page,
    'Who makes the final call to go live? Name one person or role.',
  );
  await expectStatus(page, 'Say who signs off');
  await pressCallout(page, 'Go to "Who signs off"');
  await expect(field(page, 'Who signs off')).toBeFocused();
  await settle(field(page, 'Who signs off'), 'Store manager');
  await expectReady(page);
});

test('AC-24: each finding has a line, also with a reason', async ({ page }) => {
  await startAreas(page, [
    SELL,
    { ...BUILT, keep: REASON },
    { ...OTHER, area: 'Close the day' },
  ]);
  await expectFound(page, [
    [
      2,
      'Refund an order',
      'Developer helped build it. Who else can test it?',
      `Kept: ${REASON}`,
    ],
    [3, 'Close the day', NO_USER],
  ]);
  await expect(region(page, 'What was found')).not.toContainText(ALL_REAL);
});

test('AC-25: the page says so when every area has a real user', async ({
  page,
}) => {
  const found = region(page, 'What was found');
  await startAreas(page, [{ ...REFUND, link: '' }]);
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(found).toHaveCount(0);
  await link(page, 1).selectOption({ label: 'Will use it at work' });
  await expect(found.getByText(ALL_REAL, { exact: true })).toBeVisible();
  await expect(found).not.toContainText("It isn't AI");
  await page.getByRole('button', { name: 'Add an area', exact: true }).click();
  await expect(found.getByText(ALL_REAL, { exact: true })).toHaveCount(0);
  await expect(
    found.getByText(
      "Nothing found so far. Some areas don't say who the tester is.",
      { exact: true },
    ),
  ).toBeVisible();
  await link(page, 2).selectOption({ label: 'Will use it at work' });
  await expect(found.getByText(ALL_REAL, { exact: true })).toBeVisible();
  await type(page, 1, 'What gets tested', '  ');
  await expect(found).toHaveCount(0);
});

const REFUND_LINE =
  'Tuesday morning: Refund an order. 12 tests, about 15 minutes each. What you need: Ten orders from last week.';
const SELL_LINE =
  'Monday: Sell with cash and card. 20 tests, about 10 minutes each. What you need: A test card.';
const CLOSE_LINE =
  'Thursday evening: Close the day. 2 tests, about 45 minutes each. What you need: A full day of test sales.';
const thePlan = (page) => region(page, 'The plan');
// The areas of the tester at this place, counted from 0.
const areasOf = (page, tester) =>
  thePlan(page).locator('ul').nth(tester).locator('li');

test('AC-26: the plan has each tester once, with their areas', async ({
  page,
}) => {
  await startAreas(page, [SELL, CLOSE, { ...REFUND, who: 'CASHIER' }]);
  await expect(thePlan(page)).toContainText(
    /Mine.*When we are done: Every test is done\..*Who signs off: Store manager.*Cashier.*Shift lead/s,
  );
  await expect(
    thePlan(page).getByRole('heading', { name: 'Cashier' }),
  ).toHaveCount(1);
  await expect(areasOf(page, 0)).toHaveText([SELL_LINE, REFUND_LINE]);
  await expect(areasOf(page, 1)).toHaveText([CLOSE_LINE]);
  await expect(thePlan(page)).not.toContainText('No tester yet');
});

test('AC-27: what is empty is not in the plan, and neither are its words', async ({
  page,
}) => {
  await startAreas(page, [{ area: 'Refund an order' }, CLOSE], {
    done: '',
    signer: ' ',
  });
  await expect(
    thePlan(page).getByRole('heading', { name: 'No tester yet' }),
  ).toBeVisible();
  // It comes last, after the tester of area 2.
  await expect(areasOf(page, 0)).toHaveText([CLOSE_LINE]);
  await expect(areasOf(page, 1)).toHaveText(['Refund an order.']);
  await expect(thePlan(page)).not.toContainText('When we are done');
  await expect(thePlan(page)).not.toContainText('Who signs off');
  await type(page, 1, 'What gets tested', ' ');
  await type(page, 2, 'What gets tested', ' ');
  await expect(thePlan(page)).toHaveCount(0);
});

test('AC-28: the plan is copied in two ways', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startAreas(page, [REFUND, CLOSE]);
  expect(await copied(page, 'Copy plan')).toBe(`# Mine

- **When we are done:** Every test is done.
- **Who signs off:** Store manager

## Cashier

- ${REFUND_LINE}

## Shift lead

- ${CLOSE_LINE}
`);
  // "Copied." can still be there from the first, so this waits for the text.
  await press(page, 'Copy as plain text');
  await expect.poll(async () => {
    const text = await page.evaluate(() => navigator.clipboard.readText());
    return text.replaceAll('\r\n', '\n').trimEnd();
  }).toBe(`Mine

When we are done: Every test is done.
Who signs off: Store manager

Cashier
- ${REFUND_LINE}

Shift lead
- ${CLOSE_LINE}`);
});

test('AC-29: a complete test plan is ready, with nothing to change', async ({
  page,
}) => {
  await startAreas(page, [REFUND, { ...CLOSE, data: '' }]);
  await expectCounts(page, ['2 areas', '2 testers', '1 to change']);
  await type(page, 2, 'Test data', CLOSE.data);
  await expectCounts(page, ['2 areas', '2 testers', '0 to change']);
  await expectReady(page);
});

test('AC-30: a refresh keeps the work and the open test plan', ({ page }) =>
  check.refresh(page));

test('AC-31: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-32: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-33: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-34: a ready test plan is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-35: the CSV has a row for each area', ({ page }) => check.csv(page));

test('AC-36: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-37: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-38: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-39: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-40: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-41: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-42: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-43: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-44: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-45: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-46: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-47: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-48: Undo of an import goes away once an imported test plan is changed', ({
  page,
}) => check.undoGone(page));

test('AC-49: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-50: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-51: the instructions pasted into Import give one ready test plan', ({
  page,
}) => check.skillExample(page));

test('AC-52: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-53: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-54: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-55: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-56: a test plan is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-57: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-58: the samples show every status', ({ page }) => check.samples(page));

test('AC-59: changing a sample leaves my own test plans alone', ({ page }) =>
  check.ownApart(page));

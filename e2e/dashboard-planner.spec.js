import { sheet } from '../src/tools/dashboard-planner/logic.js';
import { callout, choice, copied, field, press, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/dashboard-planner.md has a test here. What works the
// same in every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Packing floor

- **Chart limit:** 8

| Question | Who asks | How often | What they do when it changes | Source | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- |
| How many orders are waiting right now? | Shift lead | Every day | Calls in one more packer | Order system |  |  |
| Which products come back most? | Buyer | Every month | Asks the supplier for a better box | Returns list |  |  |
`;

const tool = toolFor(sheet, {
  id: 'dashboard-planner',
  titleLabel: 'Name of the dashboard',
  status: 'Add a chart',
  statuses: [
    'Add a chart',
    'Write every question',
    'Say who asks',
    'Say what they will do',
    'Find the action',
    'Remove the duplicate',
    'Name the source',
    'Say how often',
    'Fix the limit',
    'Take some charts off',
    'Ready',
  ],
  table: 'charts',
  label: 'Question',
  other: { part: 'who', value: 'Shift lead' },
  good: { title: 'Packing floor', text: GOOD },
  csv: {
    name: 'dashboards.csv',
    header:
      'dashboard,chart limit,why you need more,row,question,who asks,how often,what they do when it changes,source,keep it because,found,missing,dashboard number',
    items: [
      {
        title: 'Shop',
        most: '12',
        full: 'It hangs on the wall, high up',
        rows: [
          {
            question: 'How many orders are late?',
            who: 'Owner',
            often: 'daily',
            act: 'Calls Ann',
            source: '007',
          },
          {
            question: 'Number of late orders',
            who: 'Owner',
            act: 'keep an eye on it',
          },
        ],
      },
    ],
    lines: [
      'Nothing in it,8,,,,,,,,,,Add a chart,1',
      `Shop,12,"It hangs on the wall, high up",1,How many orders are late?,Owner,Every day,Calls Ann,'007,,,Find the action,2`,
      'Shop,12,"It hangs on the wall, high up",2,Number of late orders,Owner,,keep an eye on it,,,"Nobody acts on it: ""keep an eye""; Same question as chart 1",Find the action,2',
    ],
  },
  skill: 'plan-dashboard',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never make up a reader, an action or a source',
    'what someone does when the number changes',
    'type of chart',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Packing floor', detail: '2 charts.' },
  stops: [
    'Chart limit',
    'Why you need more',
    ...[1, 2].flatMap((number) => [
      `Question, chart ${number}`,
      `Who asks, chart ${number}`,
      `How often, chart ${number}`,
      `What they do when it changes, chart ${number}`,
      `Source, chart ${number}`,
      `Keep it because, chart ${number}`,
      `Delete chart ${number}`,
    ]),
    'Add a chart',
    'Add several at once',
    'What was found',
    'The plan',
    'Copy plan',
  ],
  heading: 'What will people do with your dashboard?',
  text: 'Write each chart as a question, with who asks it and what they do when the number changes. The tool flags charts nobody would act on, charts that ask the same question, and pages that are too full.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first dashboard is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new dashboard goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted dashboard comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new chart is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted chart comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a dashboard with 50 charts is full, and says so', ({ page }) =>
  check.full(page));

const NOT_AI = `This check compares words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".`;
const NOTHING =
  'No problems found. Ask the people who use each chart what they did the last time the number changed.';
const REASON = 'The law requires it on the wall';
const ACT = 'What they do when it changes';
const LIMIT = 'Chart limit';
const SAME = 'Asks the same question as chart 1.';
const noAction = (words) =>
  `Nobody acts on it: "${words}". What does someone do differently?`;
const WAIT = {
  question: 'How many orders are waiting right now?',
  who: 'Shift lead',
  often: 'daily',
  act: 'Calls in one more packer',
  source: 'Order system',
};
const BACK = {
  question: 'Which products come back most?',
  who: 'Buyer',
  often: 'monthly',
  act: 'Asks the supplier for a better box',
  source: 'Returns list',
};
const LATE = { ...WAIT, question: 'How many orders are late?' };
// Finished charts, each with another question.
const many = (number) =>
  Array.from({ length: number }, (_, index) => ({
    ...WAIT,
    question: `How late is line ${index + 1}?`,
  }));

const startCharts = (page, ...rows) =>
  tool.start(page, [{ title: 'Mine', rows }]);
async function settle(box, text) {
  await box.fill(text);
  await box.press('Tab');
}
const type = (page, number, label, text) =>
  settle(tool.cell(page, number, label), text);
const often = (page, number) => choice(page, `How often, chart ${number}`);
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
// All that the list says: [[number, question, ...lines]]. How the parts are set
// apart is not in the spec, so spaces do not count.
const expectFound = (page, all) =>
  expect
    .poll(async () => {
      const texts = await page
        .getByRole('list', { name: 'Charts with something found' })
        .getByRole('listitem')
        .allTextContents();
      return texts.map((text) =>
        text.replace(/\s+/g, '').replace(/^(?:Chart)?(\d+)[.:]?/, '$1'),
      );
    })
    .toEqual(all.map((parts) => parts.join('').replace(/\s+/g, '')));

const thePlan = (page) =>
  page.getByRole('region', { name: 'The plan', exact: true });
// The charts of the reader at this place, counted from 0.
const chartsOf = (page, reader) =>
  thePlan(page).locator('ol').nth(reader).locator('li');
const WAIT_LINE =
  'How many orders are waiting right now? Every day. When it changes: Calls in one more packer.';
const BACK_LINE =
  'Which products come back most? Every month. When it changes: Asks the supplier for a better box.';
const LATE_LINE =
  'How many orders are late? Every day. When it changes: Calls in one more packer.';

test('AC-11: a chart with only spaces has no question', async ({ page }) => {
  await startCharts(page, WAIT, { ...BACK, question: '   ' });
  await expectCallout(page, 'Chart 2 has no question. What should it answer?');
  await expectStatus(page, 'Write every question');
  await press(page, 'Go to chart 2');
  await expect(tool.cell(page, 2)).toBeFocused();
});

test('AC-12: a chart needs somebody who asks, and then what they do', async ({
  page,
}) => {
  await startCharts(page, WAIT, { ...BACK, who: '', act: '' });
  await expectCallout(page, 'Who asks the question in chart 2?');
  await expectStatus(page, 'Say who asks');
  await press(page, 'Go to chart 2');
  await expect(tool.cell(page, 2, 'Who asks')).toBeFocused();
  await type(page, 2, 'Who asks', 'Buyer');

  await expectCallout(
    page,
    'Chart 2 is for "Buyer". What do they do when the number changes? If the answer is nothing, delete the chart, or write "Nothing" and say under "Keep it because" why it stays.',
  );
  await expectStatus(page, 'Say what they will do');
  await press(page, 'Go to chart 2');
  await expect(tool.cell(page, 2, ACT)).toBeFocused();
  await type(page, 2, ACT, BACK.act);
  await expectReady(page);
});

test('AC-13: "Keep an eye on it" and "Nothing" are no actions', async ({
  page,
}) => {
  await startCharts(page, { ...WAIT, act: 'Keep an eye on it' });
  await expectCallout(
    page,
    'Chart 1 says "Keep an eye". What does someone do differently when the number changes?',
  );
  await expectStatus(page, 'Find the action');
  await press(page, 'Go to chart 1');
  await expect(tool.cell(page, 1, ACT)).toBeFocused();
  await type(page, 1, ACT, 'Nothing');
  await expectCallout(
    page,
    'Chart 1 says "Nothing". What does someone do differently when the number changes?',
  );
  await expectStatus(page, 'Find the action');
});

test('AC-14: watching and then doing something is an action', async ({
  page,
}) => {
  await startCharts(page, {
    ...WAIT,
    act: 'Monitors the queue and calls in one more packer',
  });
  await expect(whatWasFound(page).getByText(NOTHING)).toBeVisible();
  await expectReady(page);
});

test('AC-15: the same question in other words is a duplicate', async ({
  page,
}) => {
  await startCharts(page, LATE, BACK, {
    ...WAIT,
    question: 'Number of late orders',
  });
  await expectCallout(
    page,
    'Charts 1 and 3 seem to ask the same question. Can one chart serve everyone who asks it?',
  );
  await expectStatus(page, 'Remove the duplicate');
  await press(page, 'Go to chart 3');
  await expect(tool.cell(page, 3)).toBeFocused();
});

test('AC-16: late and lost orders are two questions', async ({ page }) => {
  await startCharts(page, LATE, {
    ...LATE,
    question: 'How many orders are lost?',
  });
  await expectReady(page);
});

test('AC-17: a chart needs a source, and then how often', async ({ page }) => {
  await startCharts(page, { ...WAIT, source: '', often: '' });
  await expect(often(page, 1).locator('option')).toHaveText([
    'Choose',
    'Every day',
    'Every week',
    'Every month',
    'Every quarter',
    'Less often',
  ]);
  await expectCallout(page, 'Where does the number in chart 1 come from?');
  await expectStatus(page, 'Name the source');
  await press(page, 'Go to chart 1');
  await expect(tool.cell(page, 1, 'Source')).toBeFocused();
  await type(page, 1, 'Source', 'Order system');

  await expectCallout(page, 'How often does someone look at chart 1?');
  await expectStatus(page, 'Say how often');
  await press(page, 'Go to chart 1');
  await expect(often(page, 1)).toBeFocused();
  await often(page, 1).selectOption({ label: 'Every week' });
  await expectReady(page);
  await often(page, 1).selectOption({ label: 'Choose' });
  await expectStatus(page, 'Say how often');
});

test('AC-18: with a reason a finding no longer counts, and still shows', async ({
  page,
}) => {
  await startCharts(page, { ...WAIT, act: 'FYI' });
  await expectCounts(page, ['1 chart', '1 reader', '1 to change']);
  await type(page, 1, 'Keep it because', '   ');
  await expectCounts(page, ['1 chart', '1 reader', '1 to change']);
  await type(page, 1, 'Keep it because', REASON);
  await expectCounts(page, ['1 chart', '1 reader', '0 to change']);
  await expectFound(page, [
    [1, WAIT.question, noAction('FYI'), `Kept: ${REASON}`],
  ]);
  await expectReady(page);
});

test('AC-19: a new dashboard has a limit of 8, as a rule of thumb', async ({
  page,
}) => {
  await page.goto(tool.path);
  await press(page, 'Start your first dashboard');
  await expect(field(page, LIMIT)).toHaveValue('8');
  await expect(
    page.getByRole('region', { name: 'About this dashboard', exact: true }),
  ).toContainText(/rule of thumb/i);
});

test('AC-20: 8 charts fit, and with a ninth it says how many can go', async ({
  page,
}) => {
  await startCharts(page, ...many(9));
  await expectCallout(
    page,
    'There are 9 charts, and the limit is 8. Which one can go, or move to a page of its own?',
  );
  await expectStatus(page, 'Take some charts off');
  await press(page, 'Go to the limit');
  await expect(field(page, LIMIT)).toBeFocused();
  await press(page, 'Delete chart 9');
  await expectReady(page);
});

test('AC-21: with a reason there can be more', async ({ page }) => {
  await startCharts(page, ...many(9));
  await settle(field(page, 'Why you need more'), '   ');
  await expectStatus(page, 'Take some charts off');
  await settle(
    field(page, 'Why you need more'),
    'Operators need every tank in view',
  );
  await expectReady(page);
});

test('AC-22: the limit is a whole number from 1 to 50', async ({ page }) => {
  await startCharts(page, WAIT);
  for (const limit of ['0', '51', 'ten', '120']) {
    await settle(field(page, LIMIT), limit);
    await expectCallout(
      page,
      '"Chart limit" has to be a whole number from 1 to 50.',
    );
    await expectStatus(page, 'Fix the limit');
    await press(page, 'Go to the limit');
    await expect(field(page, LIMIT)).toBeFocused();
    await settle(field(page, LIMIT), '50');
    await expect(callout(page)).toHaveCount(0);
  }
  await settle(field(page, LIMIT), '1');
  await expectReady(page);
});

test('AC-23: each finding has a line of its own', async ({ page }) => {
  const question = 'Number of late orders';
  await startCharts(page, LATE, {
    ...BACK,
    question,
    act: 'Keep an eye on it',
  });
  await expectFound(page, [[2, question, noAction('Keep an eye'), SAME]]);
});

test('AC-24: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  const part = whatWasFound(page);
  await startCharts(page, { ...WAIT, question: '   ' });
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(part).toHaveCount(0);

  await type(page, 1, 'Question', WAIT.question);
  await expect(part.getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();

  await type(page, 1, ACT, 'FYI');
  await expectFound(page, [[1, WAIT.question, noAction('FYI')]]);
  await expect(part.getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();
});

test('AC-25: the plan has each reader once, with their charts', async ({
  page,
}) => {
  await startCharts(page, WAIT, BACK, { ...LATE, who: 'shift LEAD' });
  await expect(thePlan(page)).toContainText('Mine');
  await expect
    .poll(async () => {
      const all = await thePlan(page).getByRole('heading').allTextContents();
      return all.filter((name) => /^(shift lead|buyer)$/i.test(name));
    })
    .toEqual(['Shift lead', 'Buyer']);
  await expect(chartsOf(page, 0)).toHaveText([WAIT_LINE, LATE_LINE]);
  await expect(chartsOf(page, 1)).toHaveText([BACK_LINE]);
});

test('AC-26: the plan says which charts come from each source', async ({
  page,
}) => {
  await startCharts(page, WAIT, BACK, { ...LATE, source: 'order SYSTEM' });
  await expect(thePlan(page)).toContainText('Where the numbers come from');
  await expect(thePlan(page)).toContainText(
    `Order system: ${WAIT.question} ${LATE.question}`,
  );
  await expect(thePlan(page)).toContainText(`Returns list: ${BACK.question}`);
  await expect(thePlan(page)).not.toContainText('No source yet');
  await expect(thePlan(page)).not.toContainText('No reader yet');
});

test('AC-27: the plan has charts without a reader or a source too', async ({
  page,
}) => {
  await startCharts(page, { ...LATE, who: '' }, { ...BACK, source: '' });
  await expect(
    thePlan(page).getByRole('heading', { name: 'No reader yet' }),
  ).toBeVisible();
  // They come last, after the reader of chart 2.
  await expect(chartsOf(page, 0)).toHaveText([BACK_LINE]);
  await expect(chartsOf(page, 1)).toHaveText([LATE_LINE]);
  await expect(thePlan(page)).toContainText(`No source yet: ${BACK.question}`);
});

test('AC-28: the plan is copied as Markdown', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startCharts(page, WAIT, BACK, { ...LATE, who: '', source: '' });
  expect(await copied(page, 'Copy plan')).toBe(`# Mine

## Shift lead

1. ${WAIT_LINE}

## Buyer

1. ${BACK_LINE}

## No reader yet

1. ${LATE_LINE}

## Where the numbers come from

- Order system: ${WAIT.question}
- Returns list: ${BACK.question}
- No source yet: ${LATE.question}
`);
});

test('AC-29: a complete dashboard is ready, with nothing to change', async ({
  page,
}) => {
  await startCharts(page, WAIT, { ...BACK, question: '' });
  await expectCounts(page, ['2 charts', '2 readers', '1 to change']);
  await type(page, 2, 'Question', BACK.question);
  await expectCounts(page, ['2 charts', '2 readers', '0 to change']);
  await expectReady(page);
});

test('AC-30: a refresh keeps the work and the open dashboard', ({ page }) =>
  check.refresh(page));

test('AC-31: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-32: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-33: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-34: a ready dashboard is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-35: the CSV has a row for each chart', ({ page }) => check.csv(page));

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

test('AC-48: Undo of an import goes away once an imported dashboard is changed', ({
  page,
}) => check.undoGone(page));

test('AC-49: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-50: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-51: the instructions pasted into Import give one ready dashboard', ({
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

test('AC-56: a dashboard is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-57: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-58: the samples show every status', ({ page }) => check.samples(page));

test('AC-59: changing a sample leaves my own dashboards alone', ({ page }) =>
  check.ownApart(page));

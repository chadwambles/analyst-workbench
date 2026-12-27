import { sheet } from '../src/tools/capacity-planner/logic.js';
import {
  JUNE,
  JUNE_COPY,
  JUNE_PLAIN,
  JUNE_TEXT,
  planOf,
} from '../src/tools/capacity-planner/testPlan.js';
import {
  callout,
  choice,
  copied,
  field,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/capacity-planner.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

const tool = toolFor(sheet, {
  id: 'capacity-planner',
  titleLabel: 'Name of the capacity plan',
  status: 'Say how many workdays',
  statuses: [
    'Say how many workdays',
    'Say how long a workday is',
    'Leave room for surprises',
    'Add a person',
    'Name everyone',
    'Say how many days off',
    'Fill in meetings and duties',
    'Check who has no time',
    'Leave more room',
    'Add a task',
    'Name every task',
    'Give every task a size',
    'Say if someone else can do it',
    "Don't depend on one person",
    'Plan less',
    'Ready',
  ],
  table: 'people',
  label: 'Who',
  other: { part: 'off', value: '2' },
  good: { title: JUNE.title, text: JUNE_TEXT },
  csv: {
    name: 'capacity-plans.csv',
    header:
      'capacity plan,workdays,hours in a workday,room for surprises,why so little room,why someone has no time,why it still fits,why one person is fine,row,who,days off,meetings,other duties,task,size in days,who does it,can someone else do it,left for work,missing,capacity plan number',
    items: [
      planOf(
        { title: 'Shop', low: 'Quiet, for once' },
        ['Tester, senior', { who: '007', off: '' }],
        [{ task: 'Test "Pay"', size: '2.5', person: 1, backup: 'no' }],
      ),
    ],
    lines: [
      `Nothing in it${','.repeat(18)}Say how many workdays,1`,
      'Shop,10,8,20,"Quiet, for once",,,,person 1,"Tester, senior",2,5,3,,,,,5.1,Say how many days off,2',
      // The apostrophe keeps Excel from reading a number.
      `Shop,10,8,20,"Quiet, for once",,,,person 2,'007,,5,3,,,,,,Say how many days off,2`,
      `Shop,10,8,20,"Quiet, for once",,,,task 1,,,,,"Test ""Pay""",2.5,"'1. Tester, senior","No, only this person",,Say how many days off,2`,
    ],
  },
  skill: 'plan-capacity',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never make up a number',
    'Use roles, not the names of people',
    'Show me the math',
    'Never plan someone for all of their time',
    'if someone else can do it',
  ],
  // The example under "Exports" in the spec.
  example: { title: JUNE.title, detail: '3 people, 4 tasks.' },
  stops: [
    'Workdays',
    'Hours in a workday',
    'Room for surprises',
    'Why so little room',
    'Why someone has no time',
    'Why it still fits',
    'Why one person is fine',
    ...[1, 2, 3].flatMap((number) => [
      `Who, person ${number}`,
      `Days off, person ${number}`,
      `Meetings, person ${number}`,
      `Other duties, person ${number}`,
      `Delete person ${number}`,
    ]),
    'Add a person',
    'Add several at once, people',
    ...[1, 2, 3, 4].flatMap((number) => [
      `Task, task ${number}`,
      `Size in days, task ${number}`,
      `Who does it, task ${number}`,
      `Can someone else do it, task ${number}`,
      `Delete task ${number}`,
    ]),
    'Add a task',
    'Add several at once, tasks',
    'Where the days go',
    'Where the days go, scrolls',
    'The plan',
    'Copy plan',
    'Copy as plain text',
  ],
  absent: [
    'Why so little room',
    'Why someone has no time',
    'Why it still fits',
    'Why one person is fine',
    // Anyone can do that one.
    'Can someone else do it, task 4',
  ],
  heading: 'How much can the team really take on?',
  text: 'Plan the next two weeks, a month or a quarter. List who is on the team, with days off, meetings and other duties. The tool shows how many days are left for work, step by step. Then list the tasks. It flags a plan that is too full, too little room for surprises, and work that only one person can do.',
  samples: 21,
});
const { check } = tool;

test('AC-1: the first capacity plan is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new capacity plan goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted capacity plan comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new person is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted person comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a capacity plan with 50 people is full, and says so', ({ page }) =>
  check.full(page));

const REASON = 'We talked about it';
const ONLY = { person: 2, backup: 'no' };
const YES = { person: 2, backup: 'yes' };
const ROUNDED =
  'Each number is rounded to one decimal place before the next step, so you can check the math. Days off come first, then meetings and duties, then room for surprises.';

// Opens a capacity plan called "Mine". See planOf in testPlan.js.
const startPlan = (page, ...parts) => tool.start(page, [planOf(...parts)]);
async function type(page, name, text) {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
}
const choose = (page, name, label) =>
  choice(page, name).selectOption({ label });
const expectChosen = (page, name, words) =>
  expect(choice(page, name).locator('option:checked')).toHaveText(words);
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
// The button in the callout goes to this field.
async function expectGoTo(page, name, box) {
  await callout(page).getByRole('button', { name, exact: true }).click();
  await expect(box).toBeFocused();
}
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}
async function expectReady(page) {
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
}
const region = (page, name) => page.getByRole('region', { name, exact: true });
const daysTable = (page) =>
  page.getByRole('table', { name: 'Where the days go', exact: true });
// The rows of the table, with its headings first.
const daysRows = (page) =>
  daysTable(page)
    .locator('tr')
    .evaluateAll((lines) =>
      lines.map((line) =>
        [...line.querySelectorAll('th, td')].map((cell) =>
          cell.textContent.trim(),
        ),
      ),
    );
const expectDays = (page, rows) =>
  expect
    .poll(() => daysRows(page))
    .toEqual([
      [
        'Who',
        'Workdays',
        'Days off',
        'Meetings and duties',
        'Room for surprises',
        'Left for work',
        'Planned',
      ],
      ...rows,
    ]);
// Only "Who" and "Planned".
const expectPlanned = (page, rows) =>
  expect
    .poll(async () =>
      (await daysRows(page)).slice(1).map((cells) => [cells[0], cells.at(-1)]),
    )
    .toEqual(rows);

test('AC-11: workdays go from 1 to 130, and hours from 1 to 12', async ({
  page,
}) => {
  await startPlan(page, { days: '0' });
  await expectCallout(
    page,
    'How many workdays are in this period? Use a whole number from 1 to 130. Two weeks is 10.',
  );
  await expectGoTo(page, 'Go to "Workdays"', field(page, 'Workdays'));
  for (const days of ['0', '131']) {
    await type(page, 'Workdays', days);
    await expectStatus(page, 'Say how many workdays');
  }
  await type(page, 'Workdays', '10');
  await expectReady(page);

  for (const hours of ['0', '13']) {
    await type(page, 'Hours in a workday', hours);
    await expectStatus(page, 'Say how long a workday is');
  }
  await expectCallout(
    page,
    'How many hours are in a workday? Use a number from 1 to 12, such as 8 or 7.5.',
  );
  const hours = field(page, 'Hours in a workday');
  await expectGoTo(page, 'Go to "Hours in a workday"', hours);
  await type(page, 'Hours in a workday', '8');
  await expectReady(page);
});

test('AC-12: there has to be room for surprises', async ({ page }) => {
  await startPlan(page, { spare: '' });
  await expectCallout(
    page,
    'How much time do you keep free for sick days, bugs and questions? Use a percentage from 5 to 60. Many teams start with 20.',
  );
  await expectStatus(page, 'Leave room for surprises');
  const spare = field(page, 'Room for surprises');
  await expectGoTo(page, 'Go to "Room for surprises"', spare);
  await type(page, 'Room for surprises', '4');
  await expectStatus(page, 'Leave room for surprises');
  await type(page, 'Room for surprises', '20');
  await expectReady(page);
});

test('AC-13: 5 percent needs a reason, once the team is filled in', async ({
  page,
}) => {
  await startPlan(page, { spare: '5' }, ['Developer', { off: '' }]);
  await expectStatus(page, 'Say how many days off');
  await type(page, 'Days off, person 2', '2');
  await expectCallout(
    page,
    'You keep only 5 percent free. What happens when someone is sick for a day? Leave more room, or say why this is enough under "Why so little room".',
  );
  await expectStatus(page, 'Leave more room');
  const spare = field(page, 'Room for surprises');
  await expectGoTo(page, 'Go to "Room for surprises"', spare);
  await type(page, 'Why so little room', REASON);
  await expectReady(page);
});

test('AC-14: a person needs a role, and then days off, which can be 0', async ({
  page,
}) => {
  await startPlan(page, {}, ['Developer', { who: '   ', off: '' }]);
  await expectCallout(page, 'Person 2 has no role. What do they do?');
  await expectStatus(page, 'Name everyone');
  await expectGoTo(page, 'Go to person 2', tool.cell(page, 2));
  await type(page, 'Who, person 2', 'Tester');

  await expectCallout(
    page,
    'How many days off does "Tester" have? Use a number from 0 to 10. Count holidays, and the days a part-time person doesn\'t work.',
  );
  await expectStatus(page, 'Say how many days off');
  await expectGoTo(page, 'Go to person 2', field(page, 'Days off, person 2'));
  await type(page, 'Days off, person 2', '0');
  await expectReady(page);
});

test('AC-15: days off can be all workdays at most', async ({ page }) => {
  await startPlan(page, { days: '21' }, ['Developer', { off: '22' }]);
  await expectCallout(
    page,
    'How many days off does "Tester" have? Use a number from 0 to 21. Count holidays, and the days a part-time person doesn\'t work.',
  );
  await expectStatus(page, 'Say how many days off');
});

test('AC-16: meetings need a number, and other duties can be empty', async ({
  page,
}) => {
  await startPlan(page, {}, ['Developer', { meetings: '', duties: '' }]);
  await expectCallout(
    page,
    'How many hours a week does "Tester" spend in meetings? Use a number from 0 to 60.',
  );
  await expectStatus(page, 'Fill in meetings and duties');
  await expectGoTo(page, 'Go to person 2', field(page, 'Meetings, person 2'));
  await type(page, 'Meetings, person 2', '5');
  await expectReady(page);

  await type(page, 'Other duties, person 2', '61');
  await expectCallout(
    page,
    'How many hours a week does "Tester" spend on other duties? Use a number from 0 to 60, or leave it empty.',
  );
  const duties = field(page, 'Other duties, person 2');
  await expectGoTo(page, 'Go to person 2', duties);
});

test('AC-17: someone with all days off has no time', async ({ page }) => {
  await startPlan(page, {}, ['Developer', { off: '10' }]);
  await expectCallout(
    page,
    '"Tester" has no time left for work. Check the days off and the hours. If it\'s right, say why under "Why someone has no time".',
  );
  await expectStatus(page, 'Check who has no time');
  await expectGoTo(page, 'Go to person 2', field(page, 'Days off, person 2'));
  await type(page, 'Why someone has no time', 'On leave');
  await expectReady(page);
});

test('AC-18: the days show each step of the sum', async ({ page }) => {
  await startPlan(page, {}, ['Tester'], [{ person: 1, backup: 'yes' }]);
  // 8 x 8 / 40 = 1.6. 6.4 x 0.2 = 1.28, so 1.3. 8 - 1.6 - 1.3 = 5.1.
  const steps = ['10', '2', '1.6', '1.3', '5.1', '1'];
  await expectDays(page, [
    ['Tester', ...steps],
    ['Total', ...steps],
  ]);
  await expect(
    region(page, 'Where the days go').getByText(ROUNDED, { exact: true }),
  ).toBeVisible();
});

test('AC-19: the example has 17.9 days left for work, and 15 planned', async ({
  page,
}) => {
  await tool.start(page, [JUNE]);
  await expectDays(page, [
    ['Developer 1', '10', '0', '1.3', '1.7', '7', '6'],
    ['Developer 2', '10', '2', '1.6', '1.3', '5.1', '4'],
    ['Tester', '10', '1', '1.8', '1.4', '5.8', '3'],
    ['Anyone on the team', '', '', '', '', '', '2'],
    ['Total', '30', '3', '4.7', '4.4', '17.9', '15'],
  ]);
});

test('AC-20: a person whose numbers are not good yet is not in the days', async ({
  page,
}) => {
  const names = async () => (await daysRows(page)).slice(1).map(([who]) => who);
  await startPlan(page, {}, ['Developer', { off: '' }, 'Designer'], []);
  await expect.poll(names).toEqual(['Developer', 'Designer', 'Total']);
  await type(page, 'Days off, person 2', '2');
  await expect
    .poll(names)
    .toEqual(['Developer', 'Tester', 'Designer', 'Total']);
  await type(page, 'Workdays', '');
  await expect(daysTable(page)).toHaveCount(0);
});

test('AC-21: a task needs text, and then a size', async ({ page }) => {
  await startPlan(page, {}, undefined, [
    'New receipt',
    { task: ' ', size: '' },
  ]);
  await expectCallout(page, 'Task 2 has no text. What has to be done?');
  await expectStatus(page, 'Name every task');
  await expectGoTo(page, 'Go to task 2', field(page, 'Task, task 2'));
  await type(page, 'Task, task 2', 'Refund screen');

  await expectCallout(
    page,
    'How many days of work is "Refund screen"? Use a number from 0.1 to 500. A guess is fine.',
  );
  await expectStatus(page, 'Give every task a size');
  await expectGoTo(page, 'Go to task 2', field(page, 'Size in days, task 2'));
  await type(page, 'Size in days, task 2', '1');
  await expectReady(page);
});

test('AC-22: a task with a person asks who else can do it', async ({
  page,
}) => {
  await startPlan(page);
  await expectChosen(page, 'Who does it, task 1', 'Anyone on the team');
  await expectReady(page);
  await choose(page, 'Who does it, task 1', '2. Tester');
  await expectCallout(
    page,
    'If "Tester" is out, can someone else do "Refund screen"?',
  );
  await expectStatus(page, 'Say if someone else can do it');
  const backup = choice(page, 'Can someone else do it, task 1');
  await expectGoTo(page, 'Go to task 1', backup);
  await choose(page, 'Can someone else do it, task 1', 'Yes');
  await expectReady(page);
});

test('AC-23: more than the team has is too much', async ({ page }) => {
  await startPlan(page, {}, undefined, [{ size: '12' }]);
  // 5.1 + 5.1 = 10.2
  await expectCallout(
    page,
    '12 days are planned, but only 10.2 are left for work. What can wait? If it does fit, say why under "Why it still fits".',
  );
  await expect
    .poll(async () => (await daysRows(page)).at(-1))
    .toEqual(['Total', '20', '4', '3.2', '2.6', '10.2', '12, too much']);
  await expectStatus(page, 'Plan less');
  const tight = field(page, 'Why it still fits');
  await expectGoTo(page, 'Go to "Why it still fits"', tight);
});

test('AC-24: exactly as much as there is fits', async ({ page }) => {
  await startPlan(page, {}, undefined, [{ size: '10.2' }]);
  await expect
    .poll(async () => (await daysRows(page)).at(-1).at(-1))
    .toBe('10.2');
  await expectReady(page);
  await type(page, 'Size in days, task 1', '10.3');
  await expectStatus(page, 'Plan less');
});

test('AC-25: too much for one person names that person', async ({ page }) => {
  await startPlan(page, {}, undefined, [
    { ...YES, size: '6' },
    { person: 1, backup: 'yes', size: '1' },
  ]);
  await expectCallout(
    page,
    '"Tester" has 6 days of tasks, but only 5.1 days left for work. What can wait, or who can take over? If it does fit, say why under "Why it still fits".',
  );
  await expectPlanned(page, [
    ['Developer', '1'],
    ['Tester', '6, too much'],
    ['Total', '7'],
  ]);
  await expectStatus(page, 'Plan less');
});

test('AC-26: with a reason it may be too much, and the days still say so', async ({
  page,
}) => {
  const task = { person: 1, backup: 'yes', size: '9' };
  await startPlan(page, {}, ['Tester'], [task]);
  await expectStatus(page, 'Plan less');
  await type(page, 'Why it still fits', REASON);
  await expectReady(page);
  await expectPlanned(page, [
    ['Tester', '9, too much'],
    ['Total', '9, too much'],
  ]);
});

test('AC-27: half of the days for one person is too much to depend on', async ({
  page,
}) => {
  const line =
    '2 of the 4 planned days are for tasks that only "Tester" can do.';
  const shown = region(page, 'Where the days go').getByText(line, {
    exact: true,
  });
  await startPlan(page, {}, undefined, [
    { ...ONLY, size: '2' },
    { task: 'New receipt', size: '2' },
  ]);
  await expectCallout(
    page,
    `${line} Who can learn it, or what can wait? If it's fine, say why under "Why one person is fine".`,
  );
  await expect(shown).toBeVisible();
  await expectStatus(page, "Don't depend on one person");
  const alone = field(page, 'Why one person is fine');
  await expectGoTo(page, 'Go to "Why one person is fine"', alone);
  await type(page, 'Why one person is fine', REASON);
  await expectReady(page);
  await expect(shown).toBeVisible();

  await type(page, 'Why one person is fine', '');
  await expectStatus(page, "Don't depend on one person");
  // In a team of one there is nobody else.
  await press(page, 'Delete person 1');
  await expectReady(page);
  await expect(shown).toHaveCount(0);
});

test('AC-28: the task of a deleted person is for anyone, until Undo', async ({
  page,
}) => {
  await startPlan(page, {}, undefined, [YES]);
  await press(page, 'Delete person 2');
  await expect(tool.cell(page, 2)).toHaveCount(0);
  await expectChosen(page, 'Who does it, task 1', 'Anyone on the team');
  await undo(page).click();
  await expect(tool.cell(page, 2)).toHaveValue('Tester');
  await expectChosen(page, 'Who does it, task 1', '2. Tester');
});

test('AC-29: the plan has the days, the tasks for each person and the room', async ({
  page,
}) => {
  const plan = region(page, 'The plan');
  await tool.start(page, [JUNE]);
  await expect(plan).toContainText(
    /Two weeks in June.*We have 17\.9 days for work, and 15 are planned\..*Developer 1: 7 days.*Developer 2: 5\.1 days.*Tester: 5\.8 days.*Anyone on the team.*Room for surprises.*20 percent of the time stays free\./s,
  );
  await expect(plan.getByRole('listitem')).toHaveText([
    'Refund screen: 6 days.',
    'New receipt: 4 days.',
    'Test the refunds: 3 days. Nobody else can do it.',
    'Clean up old orders: 2 days.',
  ]);
});

test('AC-30: the plan is copied in two ways', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await tool.start(page, [JUNE]);
  expect(await copied(page, 'Copy plan')).toMatch(JUNE_COPY);
  // "Copied." can still be there from the first, so this waits for the text.
  await press(page, 'Copy as plain text');
  await expect
    .poll(async () => {
      const text = await page.evaluate(() => navigator.clipboard.readText());
      return text.replaceAll('\r\n', '\n');
    })
    .toMatch(JUNE_PLAIN);
});

test('AC-31: a complete capacity plan is ready, with nothing to change', async ({
  page,
}) => {
  await startPlan(page, {}, undefined, [{ size: '' }]);
  const counts = page
    .getByRole('list', { name: 'Counts' })
    .getByRole('listitem');
  const before = ['2 people', '1 task', '10.2 days left for work'];
  await expect(counts).toHaveText([...before, '1 to change']);
  await type(page, 'Size in days, task 1', '1');
  await expect(counts).toHaveText([...before, '0 to change']);
  await expectReady(page);
});

test('AC-32: a refresh keeps the work and the open capacity plan', ({ page }) =>
  check.refresh(page));

test('AC-33: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-34: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-35: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-36: a ready capacity plan is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-37: the CSV has a row for each person', ({ page }) => check.csv(page));

test('AC-38: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-39: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-40: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-41: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-42: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-43: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-44: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-45: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-46: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-47: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-48: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-49: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-50: Undo of an import goes away once an imported capacity plan is changed', ({
  page,
}) => check.undoGone(page));

test('AC-51: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-52: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-53: the instructions pasted into Import give one ready capacity plan', ({
  page,
}) => check.skillExample(page));

test('AC-54: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-55: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-56: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-57: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-58: a capacity plan is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-59: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-60: the samples show every status', ({ page }) => check.samples(page));

test('AC-61: changing a sample leaves my own capacity plans alone', ({
  page,
}) => check.ownApart(page));

import { sheet } from '../src/tools/raci-checker/logic.js';
import {
  answeredBy,
  chartOf,
  REPORT,
} from '../src/tools/raci-checker/testChart.js';
import {
  alert,
  callout,
  copied,
  extraWidth,
  field,
  press,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/raci-checker.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

const GOOD = `## Yearly report

### Roles

| Role | Keep it because | Found |
| --- | --- | --- |
| Manager |  |  |
| Editor |  |  |
| Designer |  |  |

### Tasks

| Task | Does it | Answers for it | Asked first | Told after | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- |
| Collect the numbers | Editor | Manager |  | Designer |  |  |
| Write the text | Editor | Editor | Manager |  |  |  |
| Lay out the pages | Designer | Editor |  | Manager |  |  |
`;

const shop = chartOf(
  ['Manager, day', ['Editor', 'New here, from May']],
  [
    ['Pay, then check', 'Editor', 'Editor', '', '', 'Ask, first'],
    ['007', 'Editor'],
  ],
);

const tool = toolFor(sheet, {
  id: 'raci-checker',
  titleLabel: 'Name of the chart',
  status: 'Add a role',
  statuses: [
    'Add a role',
    'Name every role',
    'Remove the duplicate',
    'Add a task',
    'Name every task',
    'Add the missing role',
    'Say who answers for it',
    'Choose one to answer for it',
    'Say who does it',
    'Give every role a task',
    'Share the load',
    'Ready',
  ],
  table: 'tasks',
  label: 'Task',
  other: { part: 'asked', value: 'Editor, Designer' },
  good: { title: 'Yearly report', text: GOOD },
  csv: {
    name: 'raci.csv',
    header:
      'chart,row,role,keep it because,task,does it,answers for it,asked first,told after,found,missing,chart number',
    items: [{ title: 'Shop', roles: shop.roles, tasks: shop.tasks }],
    lines: [
      'Nothing in it,,,,,,,,,,Add a role,1',
      'Shop,role 1,"Manager, day",,,,,,,Nothing to do.,Name every role,2',
      'Shop,role 2,Editor,"New here, from May",,,,,,,Name every role,2',
      'Shop,task 1,,"Ask, first","Pay, then check",Editor,Editor,,,,Name every role,2',
      "Shop,task 2,,,'007,Editor,,,,Nobody answers for it.,Name every role,2",
    ],
  },
  skill: 'check-raci',
  mustSay: [
    'Never guess who answers for a task.',
    'Give each task exactly one role that answers for it.',
    'Use roles, not the names of people.',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Yearly report', detail: '3 roles, 3 tasks.' },
  stops: [
    ...[1, 2, 3].flatMap((role) => [
      `Role, role ${role}`,
      `Keep it because, role ${role}`,
      `Delete role ${role}`,
    ]),
    'Add a role',
    'Add several at once, roles',
    ...[1, 2, 3].flatMap((task) => [
      `Task, task ${task}`,
      `Does it, task ${task}`,
      `Answers for it, task ${task}`,
      `Asked first, task ${task}`,
      `Told after, task ${task}`,
      `Keep it because, task ${task}`,
      `Delete task ${task}`,
    ]),
    'Add a task',
    'Add several at once, tasks',
    'The whole chart',
    'Copy table',
    // It can scroll, so the keyboard has to reach it.
    'The whole chart, scrolls',
    'What was found',
  ],
  heading: 'Who answers for it?',
  text: 'Make a RACI chart: list the roles and the tasks, then say who does each task and who answers for it. The tool finds tasks with nobody in charge or two people in charge, and roles with too much or nothing to do.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first chart is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new chart goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted chart comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new task is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted task comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a chart with 100 tasks is full, and says so', ({ page }) =>
  check.full(page));

const BOTH = ['Manager', 'Editor'];
const FINE = ['Collect the numbers', 'Editor', 'Manager'];
const WRITE = 'Write the report';

// The chart called "Mine". See chartOf for roles and tasks.
const startChart = (page, { roles, tasks }) =>
  tool.start(page, [{ title: 'Mine', roles, tasks }]);
const type = async (page, name, text) => {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
};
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

const wholeChart = (page) =>
  page.getByRole('region', { name: 'The whole chart', exact: true });
const chartRows = (page) =>
  wholeChart(page)
    .getByRole('table', { name: 'The whole chart', exact: true })
    .getByRole('row');
// The table as it is on the screen: [[cell, ...], ...].
const expectChart = (page, lines) =>
  expect
    .poll(() =>
      chartRows(page).evaluateAll((rows) =>
        rows.map((row) =>
          [...row.querySelectorAll('th, td')].map((cell) =>
            cell.textContent.trim().replace(/\s+/g, ' '),
          ),
        ),
      ),
    )
    .toEqual(lines);

const whatWasFound = (page) =>
  page.getByRole('region', { name: 'What was found', exact: true });
const foundItems = (page) =>
  whatWasFound(page)
    .getByRole('list', { name: 'Tasks and roles with problems' })
    .getByRole('listitem');
// all: the texts of each one that is found, in order.
async function expectFound(page, all) {
  await expect(foundItems(page)).toHaveCount(all.length);
  for (const [index, texts] of all.entries()) {
    for (const text of texts) {
      await expect(foundItems(page).nth(index)).toContainText(text);
    }
  }
}
const NOTHING =
  'No problems found. Now show the chart to everyone in it and ask if they agree.';

test('AC-11: a new role is at the end, ready to type in', async ({ page }) => {
  await startChart(page, REPORT);
  await press(page, 'Add a role');
  await expect(field(page, 'Role, role 4')).toBeFocused();
  await page.keyboard.type('Printer');
  await page.keyboard.press('Tab');
  await tool.expectSaved(page, 'Printer');
  const [{ roles }] = await tool.savedWork(page);
  expect(roles.map(({ name }) => name)).toEqual([
    'Manager',
    'Editor',
    'Designer',
    'Printer',
  ]);
});

test('AC-12: the same role in other letter case is a duplicate', async ({
  page,
}) => {
  await startChart(page, chartOf(['Manager', 'Editor', 'MANAGER'], [FINE]));
  await expectCallout(page, 'Roles 1 and 3 are the same. Which one stays?');
  await expectStatus(page, 'Remove the duplicate');
  await pressCallout(page, 'Go to role 3');
  await expect(field(page, 'Role, role 3')).toBeFocused();
  await press(page, 'Delete role 3');
  await expectReady(page);
});

test('AC-13: a role in no task is asked about, until there is a reason', async ({
  page,
}) => {
  await startChart(page, chartOf([...BOTH, 'Designer'], [FINE]));
  await expectCallout(
    page,
    '"Designer" has nothing to do. Why are they on the chart?',
  );
  await expectStatus(page, 'Give every role a task');
  await pressCallout(page, 'Go to role 3');
  await expect(field(page, 'Role, role 3')).toBeFocused();
  await type(page, 'Keep it because, role 3', 'They join in May');
  await expectReady(page);
});

test('AC-14: a role that answers for 5 of 6 tasks has too much, and 4 of 5 is fine', async ({
  page,
}) => {
  const answers = [...Array(5).fill('Manager'), 'Editor'];
  await startChart(page, chartOf(BOTH, answeredBy(answers)));
  await expectCallout(
    page,
    '"Manager" answers for 5 of the 6 tasks. What happens when they are away?',
  );
  await expectStatus(page, 'Share the load');
  await pressCallout(page, 'Go to role 1');
  await expect(field(page, 'Role, role 1')).toBeFocused();
  await press(page, 'Delete task 1');
  await expectReady(page);
});

test('AC-15: a role that answers for all of 4 tasks is fine', async ({
  page,
}) => {
  await startChart(page, chartOf(BOTH, answeredBy(Array(4).fill('Manager'))));
  await expect(field(page, 'Task, task 4')).toHaveValue('Task 4');
  await expectReady(page);
});

test('AC-16: a task nobody answers for is asked about, also with a reason', async ({
  page,
}) => {
  const message = 'If "Write the report" goes wrong, who answers for it?';
  await startChart(page, chartOf(BOTH, [FINE, [WRITE, 'Editor']]));
  await expectCallout(page, message);
  await type(page, 'Keep it because, task 2', 'We like it so');
  await expectCallout(page, message);
  await expectStatus(page, 'Say who answers for it');
  await pressCallout(page, 'Go to task 2');
  await expect(field(page, 'Answers for it, task 2')).toBeFocused();
  await type(page, 'Answers for it, task 2', 'Manager');
  await expectReady(page);
});

test('AC-17: a task that two roles answer for needs a reason', async ({
  page,
}) => {
  await startChart(
    page,
    chartOf(BOTH, [FINE, [WRITE, 'Editor', 'Manager, Editor']]),
  );
  await expectCallout(
    page,
    'Two roles answer for "Write the report". Who has the final say?',
  );
  await expectStatus(page, 'Choose one to answer for it');
  await pressCallout(page, 'Go to task 2');
  await expect(field(page, 'Answers for it, task 2')).toBeFocused();
  await type(
    page,
    'Keep it because, task 2',
    'The law asks for two signatures',
  );
  await expectReady(page);
});

test('AC-18: a task nobody does is asked about', async ({ page }) => {
  await startChart(page, chartOf(BOTH, [FINE, [WRITE, '', 'Manager']]));
  await expectCallout(page, 'Who does "Write the report"?');
  await expectStatus(page, 'Say who does it');
  await pressCallout(page, 'Go to task 2');
  await expect(field(page, 'Does it, task 2')).toBeFocused();
  await type(page, 'Does it, task 2', 'Editor');
  await expectReady(page);
});

test('AC-19: roles are found in any letter case, and an empty part is skipped', async ({
  page,
}) => {
  await startChart(
    page,
    chartOf(['Editor', 'Designer'], [['A', '', 'Editor']]),
  );
  await type(page, 'Does it, task 1', 'editor , DESIGNER,');
  await expectChart(page, [
    ['Task', 'Editor', 'Designer'],
    ['A', 'R, A', 'R'],
  ]);
  // It stays as it was typed.
  await expect(field(page, 'Does it, task 1')).toHaveValue(
    'editor , DESIGNER,',
  );
  await expectReady(page);
});

test('AC-20: the callout adds a role that is not in the list', async ({
  page,
}) => {
  await startChart(
    page,
    chartOf(['Manager'], [['Plan it', 'Manager', 'Manager'], FINE]),
  );
  await expectCallout(
    page,
    '"Editor" is in task 2, but not in your roles. Is it a new role, or a typo?',
  );
  await expectStatus(page, 'Add the missing role');
  await pressCallout(page, 'Add "Editor"');
  await expect(field(page, 'Role, role 2')).toHaveValue('Editor');
  await expect(field(page, 'Role, role 3')).toHaveCount(0);
  await expectReady(page);
});

test('AC-21: with 20 roles the callout says that no more can be added', async ({
  page,
}) => {
  const roles = Array.from({ length: 20 }, (_, index) => `Role ${index + 1}`);
  await startChart(page, chartOf(roles, [['A', 'Editor', 'Role 1']]));
  await pressCallout(page, 'Add "Editor"');
  await expect(alert(page)).toContainText('No more can be added.');
  // It answers a press, so it is where the visitor goes on.
  await expect(alert(page).locator('..')).toBeFocused();
  await expect(field(page, 'Role, role 20')).toHaveValue('Role 20');
  await expect(field(page, 'Role, role 21')).toHaveCount(0);
  await expect(
    page.getByText('This is full. The limit is 20 roles.'),
  ).toBeVisible();
});

test('AC-22: one role can do a task and answer for it', async ({ page }) => {
  await startChart(page, chartOf(['Editor'], [[WRITE, 'Editor', 'Editor']]));
  await expect(whatWasFound(page)).toContainText(NOTHING);
  await expect(foundItems(page)).toHaveCount(0);
  await expectReady(page);
});

test('R8: a role with another name leaves the tasks, and the old name is asked about', async ({
  page,
}) => {
  await startChart(page, REPORT);
  await type(page, 'Role, role 2', 'Writer');
  await expectCallout(
    page,
    '"Editor" is in task 1, but not in your roles. Is it a new role, or a typo?',
  );
  await expect(field(page, 'Does it, task 1')).toHaveValue('Editor');
});

test('R8: a name that is too long for a role goes to the task', async ({
  page,
}) => {
  const long = 'x'.repeat(61);
  await startChart(page, chartOf(BOTH, [FINE, [WRITE, 'Editor', long]]));
  await expectCallout(
    page,
    'Task 2 has a role name that is too long. Is there a comma missing?',
  );
  await pressCallout(page, 'Go to task 2');
  await expect(field(page, 'Answers for it, task 2')).toBeFocused();
});

test('AC-23: the whole chart has a column for each role, with its letters', async ({
  page,
}) => {
  await startChart(page, REPORT);
  await expect(wholeChart(page)).toContainText(
    'R: does it. A: answers for it. C: asked first. I: told after.',
  );
  await expectChart(page, [
    ['Task', 'Manager', 'Editor', 'Designer'],
    ['Collect the numbers', 'A', 'R', 'I'],
    ['Write the text', 'C', 'R, A', ''],
    ['Lay out the pages', 'I', 'A', 'R'],
  ]);
  await type(page, 'Told after, task 2', 'Designer, Manager');
  await expectChart(page, [
    ['Task', 'Manager', 'Editor', 'Designer'],
    ['Collect the numbers', 'A', 'R', 'I'],
    ['Write the text', 'C, I', 'R, A', 'I'],
    ['Lay out the pages', 'I', 'A', 'R'],
  ]);
});

test('AC-24: a row without somebody who answers or does it has a warning', async ({
  page,
}) => {
  await startChart(
    page,
    chartOf(BOTH, [
      FINE,
      [WRITE, 'Editor'],
      ['Print it', '', 'Manager'],
      ['Send it'],
    ]),
  );
  const first = (number) =>
    chartRows(page).nth(number).locator('th, td').first();
  const ANSWERS = 'Nobody answers for it';
  const DOES = 'Nobody does it';
  await expect(first(1)).toHaveText('Collect the numbers');
  await expect(first(2)).toContainText(WRITE);
  await expect(first(2)).toContainText(ANSWERS);
  await expect(first(2)).not.toContainText(DOES);
  await expect(first(3)).toContainText(DOES);
  await expect(first(3)).not.toContainText(ANSWERS);
  await expect(first(4)).toContainText(ANSWERS);
  await expect(first(4)).toContainText(DOES);
});

test('AC-25: the whole chart is copied as a Markdown table', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startChart(page, REPORT);
  const text = await copied(page, 'Copy table');
  expect(text.trimEnd().split('\n')).toEqual([
    '| Task | Manager | Editor | Designer |',
    '| --- | --- | --- | --- |',
    '| Collect the numbers | A | R | I |',
    '| Write the text | C | R, A |  |',
    '| Lay out the pages | I | A | R |',
  ]);
});

test('AC-26: each problem shows with its row, the tasks first', async ({
  page,
}) => {
  await startChart(
    page,
    chartOf(
      [...BOTH, 'Intern'],
      [
        ['Plan it', 'Editor', 'Manager'],
        [WRITE, '', 'Manager', 'Writer'],
        ['Sign it', 'Editor', 'Manager, Editor'],
        ['Print it', 'Editor', 'Manager'],
        ['Send it', 'Editor', 'Manager'],
        ['Save it', 'Editor', 'Editor'],
      ],
    ),
  );
  await expectFound(page, [
    ['2', WRITE, 'Not in your roles: "Writer".', 'Nobody does it.'],
    ['3', 'Sign it', 'Two roles answer for it: Manager, Editor.'],
    ['1', 'Manager', 'Answers for 5 of the 6 tasks.'],
    ['3', 'Intern', 'Nothing to do.'],
  ]);
  await expect(whatWasFound(page)).not.toContainText(NOTHING);
  await expectCounts(page, ['3 roles', '6 tasks', '4 to settle']);
  await type(page, 'Answers for it, task 1', '');
  await expect(foundItems(page).first()).toContainText('Plan it');
  await expect(foundItems(page).first()).toContainText(
    'Nobody answers for it.',
  );
});

test('AC-27: what is kept still shows with its reason, and no longer counts', async ({
  page,
}) => {
  await startChart(
    page,
    chartOf([...BOTH, 'Intern'], [[WRITE, 'Editor', 'Manager, Editor']]),
  );
  await expectCounts(page, ['3 roles', '1 task', '2 to settle']);
  await type(
    page,
    'Keep it because, task 1',
    'The law asks for two signatures',
  );
  await expectCounts(page, ['3 roles', '1 task', '1 to settle']);
  await type(page, 'Keep it because, role 3', 'They join in May');
  await expectCounts(page, ['3 roles', '1 task', '0 to settle']);
  await expectFound(page, [
    [
      WRITE,
      'Two roles answer for it: Manager, Editor.',
      'Kept: The law asks for two signatures',
    ],
    ['Intern', 'Nothing to do.', 'Kept: They join in May'],
  ]);
  await expectReady(page);
});

test('AC-28: when nothing is found the page says so, and the chart is ready', async ({
  page,
}) => {
  await startChart(page, REPORT);
  await expect(whatWasFound(page).getByText(NOTHING)).toBeVisible();
  await expect(foundItems(page)).toHaveCount(0);
  await expectCounts(page, ['3 roles', '3 tasks', '0 to settle']);
  await expectReady(page);
});

test('R11, R12: both parts wait for a role and a task with a name', async ({
  page,
}) => {
  await startChart(page, chartOf(['Editor'], [['  ', 'Editor', 'Editor']]));
  await expect(field(page, 'Role, role 1')).toHaveValue('Editor');
  await expect(wholeChart(page)).toHaveCount(0);
  await expect(whatWasFound(page)).toHaveCount(0);
  await type(page, 'Task, task 1', WRITE);
  await expect(wholeChart(page)).toBeVisible();
  await expect(whatWasFound(page)).toBeVisible();
  await type(page, 'Role, role 1', '');
  await expect(wholeChart(page)).toHaveCount(0);
  await expect(whatWasFound(page)).toHaveCount(0);
});

test('AC-29: a refresh keeps the work and the open chart', ({ page }) =>
  check.refresh(page));

test('AC-30: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-31: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-32: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-33: a ready chart is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-34: the CSV has a row for each task', ({ page }) => check.csv(page));

test('AC-35: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-36: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-37: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-38: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-39: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-40: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-41: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-42: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-43: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-44: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-45: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-46: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-47: Undo of an import goes away once an imported chart is changed', ({
  page,
}) => check.undoGone(page));

test('AC-48: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-49: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-50: the instructions pasted into Import give one ready chart', ({
  page,
}) => check.skillExample(page));

test('AC-51: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-52: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('R12: with a role that is there twice, it does not say all is fine', async ({
  page,
}) => {
  await tool.start(page, [
    chartOf(['Manager', 'manager'], [['Pay', 'Manager', 'Manager']]),
  ]);
  await expect(callout(page)).toContainText('Roles 1 and 2 are the same.');
  await expect(page.getByText('No problems found.')).toHaveCount(0);
});

test('AC-53: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-54: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-55: a chart is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-56: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-57: the samples show every status', ({ page }) => check.samples(page));

test('AC-58: changing a sample leaves my own charts alone', ({ page }) =>
  check.ownApart(page));

test('AC-56: a chart with 20 long roles does not make the page wider', async ({
  page,
}) => {
  const roles = Array.from({ length: 20 }, (_, index) =>
    String(index + 10).padEnd(60, 'x'),
  );
  await startChart(
    page,
    chartOf(roles, [['x'.repeat(200), roles.slice(0, 4).join(','), roles[0]]]),
  );
  await expect(chartRows(page).first()).toContainText(roles[19]);
  await expect(foundItems(page).first()).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

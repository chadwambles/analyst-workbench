import { sheet } from '../src/tools/chart-chooser/logic.js';
import { chart } from '../src/tools/chart-chooser/testChart.js';
import { typeChoice } from './keyboard.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  field,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/chart-chooser.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

const GOOD = `## Sales for each region

- **What people should see:** The north sells twice as much as any other region
- **Kind of message:** Compare things
- **Axis starts at zero:** Yes
- **Two scales:** No
- **Color alone:** No
- **Use:** Bars

| Column | Kind | How many different |
| --- | --- | --- |
| Region | Group | 6 |
| Sales | Number |  |
`;

const SAY = 'What people should see';
const SHOW = 'What kind of message';
const OWN = 'The chart you want to use';
const ZERO = 'Does the axis start at zero?';
const SCALES = 'Are there two scales, left and right?';
const COLOR = 'Is color the only way to tell things apart?';
const KEEP = 'Keep it because';

const tool = toolFor(sheet, {
  id: 'chart-chooser',
  titleLabel: 'Name of the chart',
  status: 'Say what to show',
  statuses: [
    'Say what to show',
    'Choose the message',
    'Add a column',
    'Finish the columns',
    'Say how many',
    "The data doesn't fit",
    'Fix the warning',
    'Ready',
  ],
  table: 'columns',
  label: 'Column',
  other: { part: 'kind', value: 'number' },
  good: { title: 'Sales for each region', text: GOOD },
  csv: {
    name: 'charts.csv',
    header:
      'chart,what people should see,kind of message,chart you want to use,axis starts at zero,two scales,color alone,keep it because,row,column,kind,how many different,use,warnings,missing,chart number',
    items: [
      {
        ...chart({
          say: 'Most books are read once, then never',
          columns: [{ name: 'Book', kind: 'group', many: '1,200' }, 'number'],
          own: 'Radar chart',
          scales: 'yes',
        }),
        title: 'Books',
      },
    ],
    lines: [
      'Nothing in it,,,,Yes,No,No,,,,,,,,Say what to show,1',
      `Books,"Most books are read once, then never",Compare things,Radar chart,Yes,Yes,No,,1,Book,Group,"'1,200",Table,Wrong chart; Two scales,Fix the warning,2`,
      'Books,"Most books are read once, then never",Compare things,Radar chart,Yes,Yes,No,,2,Sales,Number,,Table,Wrong chart; Two scales,Fix the warning,2',
    ],
  },
  skill: 'choose-chart',
  mustSay: [
    'Give one first choice, not a list',
    'Say what not to use, and why',
    'Never cut the axis of a bar chart',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Sales for each region', detail: '2 columns.' },
  stops: [
    SAY,
    SHOW,
    ...[1, 2].flatMap((column) => [
      `Column, column ${column}`,
      `Kind, column ${column}`,
      `How many different, column ${column}`,
      `Delete column ${column}`,
    ]),
    'Add a column',
    'Add several at once',
    OWN,
    ZERO,
    SCALES,
    COLOR,
    KEEP,
    'Use this chart',
    'Copy advice',
  ],
  absent: ['How many different, column 2'],
  heading: 'Which chart should you use?',
  text: 'Say what people should see and what is in your data. You get one type of chart and the reason for it, what not to use, and a warning if your chart could mislead people.',
  samples: 14,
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

test('AC-6: a new column is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted column comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a chart with 12 columns is full, and says so', ({ page }) =>
  check.full(page));

const REASON = 'The board has asked for this for ten years';
const CUT =
  "The axis doesn't start at zero. People compare the length of the bars, so a small difference looks big.";
const TIME = { show: 'time', columns: ['date 12', 'group 4', 'number'] };

const startChart = (page, parts) => tool.start(page, [chart(parts)]);
async function type(page, name, text) {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
}
const pick = (page, name, label) => choice(page, name).selectOption({ label });
const expectPicked = (page, name, words) =>
  expect(choice(page, name).locator('option:checked')).toHaveText(words);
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

const advice = (page) =>
  page.getByRole('region', { name: 'Use this chart', exact: true });
const says = (page, words) => advice(page).getByText(words, { exact: true });
// The one chart it says to use, with its example, and no other.
async function expectChoice(page, name, reason) {
  await expect(says(page, `Use ${name}`)).toBeVisible();
  await expect(says(page, reason)).toBeVisible();
  await expect(advice(page).getByRole('img')).toHaveCount(1);
  await expect(
    advice(page).getByRole('img', { name: `Example of ${name}`, exact: true }),
  ).toBeVisible();
  await expect(advice(page).getByText(/^Use (?!this chart)/)).toHaveCount(1);
}

test('AC-11: first what to show is asked, and then the message', async ({
  page,
}) => {
  await startChart(page, { say: '   ', show: '' });
  await expect(advice(page)).toHaveCount(0);
  await expectCallout(page, 'What should people see at a glance?');
  await expectStatus(page, 'Say what to show');
  await pressCallout(page, 'Go to what people should see');
  await expect(field(page, SAY)).toBeFocused();
  await type(page, SAY, 'The north sells most');
  await expectCallout(
    page,
    'Are you comparing things, showing change over time, or something else?',
  );
  await expectStatus(page, 'Choose the message');
  await pressCallout(page, 'Go to the message');
  await expect(choice(page, SHOW)).toBeFocused();
  await pick(page, SHOW, 'Compare things');
  await expectReady(page);
  await expect(advice(page)).toBeVisible();
});

test('AC-12: a group needs how many, and a number does not', async ({
  page,
}) => {
  const many = 'How many different, column 1';
  await startChart(page, { columns: ['group', 'number'] });
  await expectCallout(page, 'How many different values does "Region" have?');
  await expectStatus(page, 'Say how many');
  await pressCallout(page, 'Go to column 1');
  await expect(field(page, many)).toBeFocused();
  await type(page, many, 'many');
  await expectCallout(
    page,
    '"many" isn\'t a whole number from 1 to 1,000,000. How many different values does "Region" have?',
  );
  await type(page, many, '6');
  await expect(field(page, 'How many different, column 2')).toHaveCount(0);
  await expectReady(page);
});

test('AC-13: change over time needs a date, and the callout adds it', async ({
  page,
}) => {
  await startChart(page, { show: 'time', columns: ['number'] });
  await expect(advice(page)).toHaveCount(0);
  await expectCallout(
    page,
    'To show change over time, you need a date. Which column has it?',
  );
  await expectStatus(page, "The data doesn't fit");
  await pressCallout(page, 'Add a column');
  await expect(field(page, 'Column, column 2')).toBeFocused();
  await expectPicked(page, 'Kind, column 2', 'Date');
  await type(page, 'Column, column 2', 'Month');
  await type(page, 'How many different, column 2', '12');
  await expectReady(page);
});

test('AC-14, AC-17: one chart is the first choice, and it follows the data', async ({
  page,
}) => {
  const many = 'How many different, column 1';
  await startChart(page);
  await expectChoice(
    page,
    'bars',
    'Length is what people compare best. Horizontal bars leave room for long names. Put the longest first, unless they have an order of their own, such as months.',
  );
  await pick(page, SHOW, 'Parts of a whole');
  await expectChoice(
    page,
    'bars with percentages',
    'With more than three parts, bars are easier to compare than slices. Say in the title that they add up to 100 percent.',
  );
  await pick(page, SHOW, 'How values are spread');
  await expectChoice(
    page,
    'box plots',
    'A box for each group lets people compare the middle and the spread.',
  );
  await pick(page, SHOW, 'A number against a target');
  await expectChoice(
    page,
    'bars with a target line',
    'Everyone can see which ones reached the target.',
  );
  await pick(page, SHOW, 'Change over time');
  await expect(advice(page)).toHaveCount(0);
  await pick(page, 'Kind, column 1', 'Date');
  await type(page, many, '4');
  await expectChoice(
    page,
    'columns',
    'With only a few dates, columns are easy to read. A line would suggest values in between.',
  );
  await type(page, many, '5');
  await expectChoice(
    page,
    'lines',
    'A line shows the direction at a glance. Write the name at the end of each line.',
  );
});

test('AC-15: 30 groups are bars, and 31 are a table', async ({ page }) => {
  await startChart(page, { columns: ['group 30', 'number'] });
  await expect(says(page, 'Use bars')).toBeVisible();
  await type(page, 'How many different, column 1', '31');
  await expect(
    says(
      page,
      'More than 30 of anything is too much for one chart. Show the top ten, or give people a table to search.',
    ),
  ).toBeVisible();
  await expect(says(page, 'Use bars')).toHaveCount(0);
});

test('AC-16: 4 lines are lines, and 5 are small line charts', async ({
  page,
}) => {
  await startChart(page, TIME);
  await expect(says(page, 'Use lines')).toBeVisible();
  await type(page, 'How many different, column 2', '5');
  await expectChoice(
    page,
    'small line charts',
    'More than four lines get tangled. Give each one its own small chart, all with the same scale.',
  );
});

test('AC-18: the example is drawn in the page, and asks no other host', async ({
  page,
}) => {
  await startChart(page, { show: '' });
  const asked = [];
  page.on('request', (request) => asked.push(new URL(request.url())));
  await pick(page, SHOW, 'Compare things');
  const example = advice(page).getByRole('img', {
    name: 'Example of bars',
    exact: true,
  });
  await expect(example).toBeVisible();
  await expect(
    says(
      page,
      'The rules follow published advice. They can\'t see your data. If they are wrong this time, write why under "Keep it because".',
    ),
  ).toBeVisible();
  const { host } = new URL(page.url());
  const others = asked.filter(
    (url) => url.protocol.startsWith('http') && url.host !== host,
  );
  expect(others).toEqual([]);
});

test('AC-19, AC-20: what not to use is named, with the reason', async ({
  page,
}) => {
  await startChart(page);
  await expect(says(page, 'What not to use')).toBeVisible();
  for (const words of [
    'Pie or donut',
    'People are bad at comparing slices and good at comparing lengths.',
    'Radar chart',
    'People look at the shape, and the shape changes when you reorder the spokes.',
  ]) {
    await expect(advice(page)).toContainText(words);
  }
  await pick(page, SHOW, 'A number against a target');
  await expect(advice(page)).toContainText(
    'It takes up as much room as a chart and shows only one number.',
  );
  await expect(advice(page)).not.toContainText('Radar chart');
});

test('AC-21: a cut axis is a warning for bars', async ({ page }) => {
  await startChart(page);
  await expectPicked(page, ZERO, 'Yes');
  await expectReady(page);
  await pick(page, ZERO, 'No');
  await expectCallout(
    page,
    "The axis doesn't start at zero, so a small difference looks big. Can it start at zero?",
  );
  await expect(says(page, CUT)).toBeVisible();
  await expectStatus(page, 'Fix the warning');
  await pressCallout(page, 'Go to the axis');
  await expect(choice(page, ZERO)).toBeFocused();
});

test('AC-21: a cut axis is fine for lines, and the page says so', async ({
  page,
}) => {
  const fine = page.getByText(
    "The axis doesn't start at zero. That is fine for lines, but say so in the text.",
    { exact: true },
  );
  await startChart(page, TIME);
  await expect(says(page, 'Use lines')).toBeVisible();
  await expect(fine).toHaveCount(0);
  await pick(page, ZERO, 'No');
  await expect(fine).toBeVisible();
  await expect(page.getByText(CUT, { exact: true })).toHaveCount(0);
  await expectReady(page);
});

test('AC-22: a pie can have five slices, and not six', async ({ page }) => {
  const line = "A pie with 6 slices can't be read. Five is the limit.";
  await startChart(page, {
    show: 'parts',
    columns: ['group 5', 'number'],
    own: 'Pie or donut',
  });
  await expectReady(page);
  await type(page, 'How many different, column 1', '6');
  await expect(says(page, line)).toBeVisible();
  await expectCounts(page, ['2 columns', '1 warning', '0 kept']);
  await expectStatus(page, 'Fix the warning');
});

test('AC-23: two scales and color alone are warnings', async ({ page }) => {
  const two =
    'With two scales, you can make any two lines cross. Use two charts, one above the other.';
  const color =
    "About 1 in 12 men can't tell some colors apart. Write the names next to the lines or bars.";
  await startChart(page, TIME);
  await pick(page, SCALES, 'Yes');
  await expect(says(page, two)).toBeVisible();
  await expectStatus(page, 'Fix the warning');
  await pick(page, COLOR, 'Yes');
  await expect(says(page, color)).toBeVisible();
  await expectCounts(page, ['3 columns', '2 warnings', '0 kept']);
  await pick(page, SCALES, 'No');
  await expect(says(page, two)).toHaveCount(0);
  await expectStatus(page, 'Fix the warning');
  await pick(page, COLOR, 'No');
  await expectReady(page);
});

test('AC-24: a chart that does not fit is named, and the first choice stays', async ({
  page,
}) => {
  const line =
    '"Pie or donut" isn\'t the best fit here. To compare things, use bars.';
  await startChart(page, { columns: ['group 5', 'number'] });
  await expect(choice(page, OWN).locator('option')).toHaveText([
    'The one the tool suggests',
    'Bars',
    'Columns',
    'Grouped bars',
    'Small bar charts',
    'Stacked bars',
    'Lines',
    'Small line charts',
    'Slope chart',
    'Area',
    'Pie or donut',
    'Scatter plot',
    'Histogram',
    'Box plots',
    'Table',
    'Gauge',
    '3D chart',
    'Radar chart',
    'Bubbles',
  ]);
  await expectPicked(page, OWN, 'The one the tool suggests');
  await pick(page, OWN, 'Pie or donut');
  await expect(says(page, line)).toBeVisible();
  await expect(says(page, 'Use bars')).toBeVisible();
  await expectCounts(page, ['2 columns', '1 warning', '0 kept']);
  await expectStatus(page, 'Fix the warning');
  await pick(page, OWN, 'Columns');
  await expect(says(page, line)).toHaveCount(0);
  await expectReady(page);
});

test('AC-25: with a reason a warning no longer counts, and still shows', async ({
  page,
}) => {
  await startChart(page, { zero: 'no' });
  await expectCounts(page, ['2 columns', '1 warning', '0 kept']);
  await type(page, KEEP, '   ');
  await expectCounts(page, ['2 columns', '1 warning', '0 kept']);
  await type(page, KEEP, REASON);
  await expectCounts(page, ['2 columns', '0 warnings', '1 kept']);
  await expect(says(page, CUT)).toBeVisible();
  await expect(says(page, `Kept because: ${REASON}`)).toBeVisible();
  await expectReady(page);
});

test('AC-26: the advice is copied as text', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startChart(page, { zero: 'no', keep: REASON });
  const text = await copied(page, 'Copy advice');
  for (const words of [
    'The north sells twice as much as any other region',
    'Length is what people compare best. Horizontal bars leave room for long names. Put the longest first, unless they have an order of their own, such as months.',
    'Pie or donut',
    'People are bad at comparing slices and good at comparing lengths.',
    'Radar chart',
    CUT,
    REASON,
  ]) {
    expect(text).toContain(words);
  }
  expect(text).toMatch(/\bbars\b/i);
});

test('AC-27: a refresh keeps the work and the open chart', ({ page }) =>
  check.refresh(page));

test('AC-28: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-29: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-30: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-31: a ready chart is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-32: the CSV has a row for each column', ({ page }) => check.csv(page));

test('AC-33: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-34: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-35: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-36: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-37: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-38: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-39: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-40: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-41: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-42: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-43: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-44: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-45: Undo of an import goes away once an imported chart is changed', ({
  page,
}) => check.undoGone(page));

test('AC-46: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-47: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-48: the instructions pasted into Import give one ready chart', ({
  page,
}) => check.skillExample(page));

test('AC-49: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-50: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-51: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-52: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-53: a chart is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-54: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-55: the samples show every status', ({ page }) => check.samples(page));

test('AC-56: changing a sample leaves my own charts alone', ({ page }) =>
  check.ownApart(page));

test('AC-52: the dropdowns can be used by keyboard', async ({ page }) => {
  await startChart(page, {
    show: '',
    columns: ['group 6', { name: 'Sales' }],
  });
  for (const [name, words] of [
    [SHOW, 'Compare things'],
    ['Kind, column 2', 'Number'],
    [OWN, 'Table'],
    [ZERO, 'No'],
    [SCALES, 'Yes'],
    [COLOR, 'Yes'],
  ]) {
    await choice(page, name).focus();
    await typeChoice(page, words.split(' ')[0]);
    await page.keyboard.press('Tab');
    await expectPicked(page, name, words);
  }
  // A table has no bars and no scales, so only the colors are a warning.
  await expectCounts(page, ['2 columns', '1 warning', '0 kept']);
});

test('AC-54: long words in the warnings do not widen the page', async ({
  page,
}) => {
  const long = 'x'.repeat(200);
  await startChart(page, { say: long, scales: 'yes', keep: long });
  await expect(says(page, `Kept because: ${long}`)).toBeVisible();
  await expect(advice(page).getByRole('img')).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

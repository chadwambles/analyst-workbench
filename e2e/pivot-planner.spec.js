import { readFileSync } from 'node:fs';
import { sheet, STATUS } from '../src/tools/pivot-planner/logic.js';
import { expectOpen, LIVE } from './live.js';
import {
  callout,
  choice,
  chooseCsv,
  copied,
  extraWidth,
  field,
  opened,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/pivot-planner.md has a test here or in the tool's own folder.
// What works the same in every tool of this kind is checked by sheet.js.

const GOOD = readFileSync('src/tools/pivot-planner/SKILL.md', 'utf8').match(
  /```\w*\n(## [\s\S]*?\n)```/,
)[1];
// The tool puts its steps between the choices and the tables, and two spaces in an empty cell.
const WHOLE = GOOD.replaceAll('| | |', '|  |  |')
  .replaceAll('| |', '|  |')
  .replace(
    'Status is Paid\n',
    `Status is Paid

1. Click in your rows. Choose Insert, PivotTable, and then OK.
2. Drag Region to Rows.
3. Drag Year to Columns.
4. Drag Amount to Values. Right-click a number there, choose Summarize Values By, and then Sum.
5. Drag Status to Filters. Open it at the top of the table, and choose Paid.
6. Check the grand total. Open the rows again, and the number to compare it with is here.
`,
  );
const column = (id, name, kind, use = '') => ({
  id,
  name,
  kind,
  use,
  decimals: '',
  cells: '',
  order: '',
});

// On a phone, a finished one opens with its question folded.
async function openQuestion(page) {
  const button = page.getByRole('button', {
    name: 'Your question',
    exact: true,
  });
  if ((await button.getAttribute('aria-expanded')) === 'false')
    await button.click();
}

const tool = toolFor(sheet, {
  id: 'pivot-planner',
  titleLabel: 'Name of the pivot',
  status: STATUS.open,
  statuses: Object.values(STATUS),
  main: 'keepOnly',
  more: {
    kind: 'each',
    value: 'Amount',
    by: 'Region',
    filter: 'Status',
    columns: [
      column('one', 'Region', 'text'),
      column('two', 'Amount', 'number', 'amount'),
      column('three', 'Status', 'text'),
    ],
  },
  filled: 'Which share',
  cell: (page) => field(page, 'is which value'),
  unfold: openQuestion,
  good: { title: 'Sales by region', text: WHOLE },
  csv: {
    name: 'pivots.csv',
    header:
      "name,for,question,measure,of,for each,side by side,date,by,only where,is,column,kind,column is,decimals,finding,that's fine because,comes first,largest first,in words,rows read,missing,pivot number",
    items: [
      {
        title: 'Sales, all',
        keepOnly: '=Paid, "all"',
        size: '340',
        keeps: [
          {
            id: 'k',
            finding: 'empty',
            column: 'Region',
            why: 'Fine',
            gone: '',
          },
        ],
      },
      {
        title: 'Plan',
        kind: '',
        value: '',
        by: '',
        filter: '',
        keepOnly: '',
        columns: [],
      },
    ],
    lines: [
      'Nothing in it,Excel,How much for each,Total,Amount,Region,,,,Status,,Region,Text,,,,,,,,,Finish the question,1',
      'Nothing in it,Excel,How much for each,Total,Amount,Region,,,,Status,,Amount,Number,An amount,,,,,,,,Finish the question,1',
      'Nothing in it,Excel,How much for each,Total,Amount,Region,,,,Status,,Status,Text,,,,,,,,,Finish the question,1',
      ...[
        'Region,Text,,,Empty cells,Fine',
        'Amount,Number,An amount,,,',
        'Status,Text,,,,',
      ].map(
        (own) =>
          `"Sales, all",Excel,How much for each,Total,Amount,Region,,,,Status,"'=Paid, ""all""",${own},,,"The total of Amount for each Region, only where Status is =Paid, ""all"".",340,,2`,
      ),
      'Plan,Excel,,Total,,,,,,,,,,,,,,,,,,Open your rows,3',
    ],
  },
  skill: 'plan-pivot-table',
  mustSay: [
    'Ask what I want to know before anything else',
    'Never add up IDs, years or percentages',
    'This counts rows, not customers',
    'Say what the grand total should be',
  ],
  example: { title: 'Sales by region', detail: '4 columns, 1 finding.' },
  stops: (page) => [
    'Your rows',
    'Open other rows',
    // On a small screen it is in "Your rows", which is folded there.
    ...(page.viewportSize().width > 1100 ? ['What is this column?'] : []),
    'Your question',
    'What do you want to know?',
    'Show the',
    'of which column',
    'for each',
    'side by side for',
    'only where',
    'is which value',
    'What was found',
    'Copy what was found',
    "That's fine because, Some rows have no Region.",
    'The result',
    'How to make it',
    'Copy the steps',
    'For',
  ],
  heading: 'What do you want to know?',
  text: 'Open a CSV or paste your rows, and choose a question. You get what goes in rows, columns, values and filters, the result, and the steps for Excel or Google Sheets. The tool warns you when a total means nothing. Your rows are never saved.',
  samples: 12,
});
const { check } = tool;

const part = (page, name) => page.getByRole('region', { name, exact: true });
const rows = (page) => part(page, 'Your rows');
const question = (page) => part(page, 'Your question');
const found = (page) => part(page, 'What was found');
const result = (page) => part(page, 'The result');
const steps = (page) => part(page, 'How to make it');
const ask = (page) => page.locator('[data-field-id$="-ask"]');
const go = (page) => callout(page).getByRole('button');
const box = (page) => page.locator('textarea[data-field-id$="-paste"]');
const kindButton = (page, name) =>
  ask(page).getByRole('button', { name: new RegExp(`^${name}`) });
const cells = (page) =>
  result(page)
    .getByRole('row')
    .evaluateAll((all) =>
      all.map((row) =>
        [...row.cells].map((cell) => cell.innerText.trim()).join('|'),
      ),
    );
const expectCells = (page, wanted) =>
  expect.poll(() => cells(page)).toEqual(wanted);
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
async function expectStatus(page, words) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${words}`]);
  await tool.open(page, 'Mine');
}

// A visitor pastes. Typing a long text makes Chrome slow.
const paste = (page, text) =>
  box(page).evaluate((own, words) => {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    // Firefox leaves the text out of a ClipboardEvent that a page makes.
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: () => words },
    });
    own.dispatchEvent(event);
  }, text);
const openFile = (page, text, name = 'orders.csv') =>
  page
    .locator('input[type=file][accept*=".tsv"]')
    .setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });
const NEW = 'Start your first pivot';
async function start(page, text) {
  await page.goto('/tools/pivot-planner');
  await press(page, NEW);
  await field(page, 'Name of the pivot').fill('Mine');
  if (text) await paste(page, text);
}
const set = async (page, choices) => {
  for (const [label, words] of Object.entries(choices))
    await choice(page, label).selectOption({ label: words });
};
async function askFor(page, kind, choices = {}) {
  await kindButton(page, kind).click();
  await set(page, choices);
}
const saved = (page) =>
  page.evaluate(() => localStorage.getItem('aw:pivot-planner:v1'));

const SALES = [
  'Order,Region,Year,Status,Amount',
  'a1,North,2026,Paid,10',
  'a2,South,2026,Paid,20',
  'a3,north,2027,Open,30',
  'a4,,2027,Paid,40.5',
  'a5,South,2027,Paid,',
].join('\n');
const VISITS = [
  'Day,Page,Customer ID,Visits',
  '2026-03-04,Home,7,1',
  '2026-04-05,Home,7,2',
  '2027-03-14,Help,8,4',
  '2027-03-15,Home,9,8',
].join('\n');

test('AC-1: the first pivot is made, open, and ready for its title', ({
  page,
}) => check.first(page));
test('AC-2: a new pivot goes to the top', ({ page }) => check.newOnTop(page));
test('AC-3: a deleted pivot comes back in its place', ({ page }) =>
  check.deleteItem(page));
test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));
test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: rows come in from a file and from a sheet, with their kinds', async ({
  page,
}) => {
  await start(page);
  // The press on it opens a window of the computer, and the focus stays on the button.
  await page.getByRole('button', { name: 'Open a CSV file' }).first().focus();
  await openFile(page, SALES);
  await expect(rows(page)).toContainText('orders.csv, 5 rows and 5 columns.');
  await expect(ask(page)).toBeFocused();
  await expect(part(page, 'What is this column?')).toContainText(
    '1 amount and 1 year',
  );
  await press(page, 'Open other rows');
  await press(page, 'Paste rows');
  await expect(box(page)).toBeFocused();
  await paste(page, 'Code\tPieces\n007\t4\n008\t5');
  await expect(rows(page)).toContainText('2 rows and 2 columns, pasted.');
  await press(page, 'What is this column?');
  await expect(choice(page, 'Code')).toHaveValue('id');
  await expect(choice(page, 'Pieces')).toHaveValue('amount');
});

test('AC-6: typed rows, and Escape puts the box away', async ({ page }) => {
  await start(page);
  await box(page).fill('Region;Amount\nNorth;1');
  await press(page, 'Use these rows');
  await expect(rows(page)).toContainText('1 row and 2 columns, pasted.');
  await press(page, 'Open other rows');
  await press(page, 'Paste rows');
  await page.keyboard.press('Escape');
  await expect(box(page)).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Open other rows' }),
  ).toBeFocused();
});

test('AC-6: a first row that looks like data is asked about before it is saved', async ({
  page,
}) => {
  await start(page, 'jo@example.com,4\nsam@example.com,5');
  await expect(rows(page).getByRole('alert')).toContainText(
    'The first row looks like data, not like headings.',
  );
  await page.waitForTimeout(700);
  expect(await saved(page)).not.toContain('example.com');
  await press(page, 'Take something else');
  await expect(rows(page).getByRole('alert')).toHaveCount(0);
  await paste(page, '3/4/2027,4\n3/5/2027,5');
  await press(page, 'Use it as headings');
  await expect(rows(page)).toContainText('1 row and 2 columns, pasted.');
  await expect(ask(page)).toBeFocused();
});

test('on a phone, other rows open the part that is folded', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/tools/pivot-planner/sample');
  await page.getByText('Sales by region and year').first().click();
  const heading = page.getByRole('button', { name: 'Your rows', exact: true });
  await expect(heading).toHaveAttribute('aria-expanded', 'false');
  await press(page, 'Open other rows');
  await press(page, 'Paste rows');
  await expect(heading).toHaveAttribute('aria-expanded', 'true');
  await expect(box(page)).toBeFocused();
});

test('AC-19: a double click on a count changes nothing else', async ({
  page,
}) => {
  await start(page, VISITS);
  await askFor(page, 'How much for each', {
    'of which column': 'Customer ID',
    'for each': 'Page',
  });
  const count = page.getByRole('button', { name: 'Count the different ones' });
  const { x, y, width, height } = await count.boundingBox();
  await page.mouse.dblclick(x + width / 2, y + height / 2);
  await expect(
    page.getByRole('button', { name: 'The result', exact: true }),
  ).toHaveAttribute('aria-expanded', 'true');
  await expect(result(page).getByRole('table')).toBeVisible();
});

test('AC-26: the field of a reason stays in its place', async ({ page }) => {
  await start(page, VISITS);
  await askFor(page, 'How much for each', {
    'of which column': 'Customer ID',
    'for each': 'Page',
  });
  await found(page)
    .getByRole('button', { name: /^That's fine because/ })
    .click();
  const why = found(page).getByLabel(/^That's fine because/);
  const top = () => why.evaluate((own) => own.getBoundingClientRect().top);
  // The page brings the whole field into view first, one frame after the press.
  await why.evaluate(
    (own) =>
      new Promise((done) => {
        let [last, frames] = [null, 0];
        const look = () => {
          const { top: now } = own.getBoundingClientRect();
          frames = now === last ? frames + 1 : 0;
          last = now;
          if (frames < 5) requestAnimationFrame(look);
          else done();
        };
        look();
      }),
  );
  const before = await top();
  await page.keyboard.type('x');
  await expect(why).toHaveValue('x');
  expect(Math.abs((await top()) - before)).toBeLessThan(1);
});

test('AC-7: a file over a limit is not read, and a line says the limit', async ({
  page,
}) => {
  await start(page);
  const wide = Array.from({ length: 101 }, (_, at) => `c${at}`).join(',');
  await openFile(page, `${wide}\n${wide}`);
  await expect(rows(page).getByRole('alert')).toContainText('100 columns');
  await expectStatus(page, STATUS.open);
  await openFile(page, SALES);
  await press(page, 'Open other rows');
  const chooser = page.waitForEvent('filechooser');
  await press(page, 'Open a CSV file');
  await (
    await chooser
  ).setFiles({
    name: 'one.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('only one line'),
  });
  await expect(rows(page).getByRole('alert')).toContainText('Nothing changed.');
  await expect(rows(page)).toContainText('orders.csv, 5 rows and 5 columns.');
});

test('AC-8: a refresh keeps the plan and the steps, and no row', async ({
  page,
}) => {
  await start(page, SALES);
  await askFor(page, 'How much for each', {
    'of which column': 'Amount',
    'for each': 'Region',
    'only where': 'Status',
    'is which value': 'Paid',
  });
  await expectCells(page, [
    'Region|Sum of Amount',
    'North|10.0',
    'South|20.0',
    '(blank)|40.5',
    'Total|70.5',
  ]);
  await page.waitForTimeout(700);
  const text = await saved(page);
  for (const secret of ['a4', '40.5', '70.5', 'North', 'south', 'Open'])
    expect(text.toLowerCase()).not.toContain(`"${secret.toLowerCase()}"`);
  expect(text).toContain('"Paid"');
  await page.reload();
  await expect(rows(page)).toContainText(
    '5 rows and 5 columns, the last time you opened them.',
  );
  await expect(rows(page)).toContainText('Your rows are never saved.');
  await expect(result(page)).toContainText(
    'The numbers are gone, because your rows are never saved.',
  );
  await expect(result(page)).toContainText('Sum of Amount');
  await expect(found(page)).toContainText('Some rows have no Region.');
  await expect(steps(page)).toContainText('Drag Region to Rows.');
  await expect(steps(page)).toContainText(
    'Open the rows again, and the number to compare it with is here.',
  );
});

test('AC-9: the plan stays with the same columns, and a gone one is named', async ({
  page,
}) => {
  await start(page, SALES);
  await askFor(page, 'How much for each', {
    'of which column': 'Amount',
    'for each': 'Region',
    'side by side for': 'Year',
  });
  await press(page, 'Open other rows');
  await press(page, 'Paste rows');
  await paste(page, 'Region,Amount,Year\nWest,5,2028\nEast,6,2028');
  await expectCells(page, [
    'Region|2028|Total',
    'East|6|6',
    'West|5|5',
    'Total|11|11',
  ]);
  await press(page, 'Open other rows');
  await press(page, 'Paste rows');
  await paste(page, 'Area,Amount\nWest,5');
  await expect(rows(page)).toContainText(
    "Region and Year aren't in these rows, so their fields are empty now.",
  );
  await expect(choice(page, 'for each')).toBeFocused();
  await expect(
    choice(page, 'of which column').locator('option:checked'),
  ).toHaveText('Amount');
  await press(page, 'Undo');
  await expectCells(page, [
    'Region|2028|Total',
    'East|6|6',
    'West|5|5',
    'Total|11|11',
  ]);
});

const KINDS = [
  [
    'How much for each',
    { 'of which column': 'Visits', 'for each': 'Page' },
    'The total of Visits for each Page.',
    ['Page|Sum of Visits', 'Help|4', 'Home|11', 'Total|15'],
  ],
  [
    'How it changes over time',
    { 'of which column': 'Visits', 'of which date': 'Day', by: 'Quarter' },
    'The total of Visits by quarter of Day.',
    ['Day|Sum of Visits', '2026-Q1|1', '2026-Q2|2', '2027-Q1|12', 'Total|15'],
  ],
  [
    'Which share',
    { 'of which column': 'Visits', 'for each': 'Page' },
    'The share that each Page has in the total of Visits.',
    [
      'Page|Sum of Visits, % of the total',
      'Help|26.7%',
      'Home|73.3%',
      'Total|100.0%',
    ],
  ],
  [
    'How many different ones',
    { 'Show how many different': 'Customer ID', 'for each': 'Page' },
    'How many different values of Customer ID there are for each Page.',
    ['Page|Distinct Count of Customer ID', 'Help|1', 'Home|2', 'Total|3'],
  ],
];
test('AC-10: each kind of question has its fields, its words and its result', async ({
  page,
}) => {
  await start(page, VISITS);
  for (const [index, [kind, choices, words, table]] of KINDS.entries()) {
    if (index === 0) {
      await kindButton(page, kind).click();
      await expect(choice(page, 'of which column')).toBeFocused();
    } else await choice(page, 'What do you want to know?').selectOption(kind);
    await set(page, choices);
    await expect(question(page)).toContainText(words);
    await expectCells(page, table);
  }
});

test('AC-10: without a column of dates, one kind says why it waits', async ({
  page,
}) => {
  await start(page, 'Region,Amount\nNorth,1');
  const time = kindButton(page, 'How it changes over time');
  await expect(time).toHaveAttribute('aria-disabled', 'true');
  await expect(time).toContainText('There is no column of dates');
  await time.click({ force: true });
  await expect(ask(page)).toBeVisible();
});

test('AC-10: a column is in one place of the pivot table', async ({ page }) => {
  await start(page, SALES);
  await askFor(page, 'How much for each', {
    'of which column': 'Amount',
    'for each': 'Region',
    'side by side for': 'Region',
  });
  await expect(choice(page, 'for each')).toHaveValue('');
  await expect(callout(page)).toContainText('For each what? Choose a column.');
});

test('AC-11: side by side has a column for each value, and totals on both sides', async ({
  page,
}) => {
  await start(page, SALES);
  await askFor(page, 'How much for each', {
    'of which column': 'Amount',
    'for each': 'Region',
    'side by side for': 'Year',
  });
  await expectCells(page, [
    'Region|2026|2027|Total',
    'North|10.0|30.0|40.0',
    'South|20.0||20.0',
    '(blank)||40.5|40.5',
    'Total|30.0|70.5|100.5',
  ]);
  await expectCounts(page, ['5 rows', '3 by 2', '1 to look at']);
  await page.getByLabel('Largest first').check();
  await expect
    .poll(async () => (await cells(page))[1])
    .toBe('(blank)||40.5|40.5');
  await expect(steps(page)).toContainText('Sort Largest to Smallest');
  await page.waitForTimeout(700);
  await page.reload();
  await expect(steps(page)).toContainText('Sort Largest to Smallest');
});

test('AC-12: each month of each year is a row of its own', async ({ page }) => {
  await start(page, VISITS);
  await askFor(page, 'How it changes over time', {
    'of which column': 'Visits',
    'of which date': 'Day',
  });
  await expectCells(page, [
    'Day|Sum of Visits',
    '2026-03|1',
    '2026-04|2',
    '2027-03|12',
    'Total|15',
  ]);
  await expect(result(page)).toContainText(
    'Without Years it would put March of all years together.',
  );
  await choice(page, 'For').selectOption('sheets');
  await expect(result(page)).toContainText(
    'Google Sheets writes 2027-03 as 2027-Mar.',
  );
});

test('AC-13: the total of an average, and of different ones', async ({
  page,
}) => {
  await start(page, VISITS);
  await askFor(page, 'How much for each', {
    'Show the': 'Average',
    'of which column': 'Visits',
    'for each': 'Page',
  });
  await expectCells(page, [
    'Page|Average of Visits',
    'Help|4.00',
    'Home|3.67',
    'Total|3.75',
  ]);
  await expect(result(page)).toContainText(
    'The total is the average of all rows, and not of the averages.',
  );
  await choice(page, 'What do you want to know?').selectOption('different');
  await expect(result(page)).toContainText(
    'The total counts each one once, so it can be less than the rows added up.',
  );
});

test('AC-14: shares are of the rows that the filter keeps', async ({
  page,
}) => {
  await start(page, SALES);
  await askFor(page, 'Which share', {
    'of which column': 'Amount',
    'for each': 'Region',
    'only where': 'Year',
    'is which value': '2026',
  });
  await expectCells(page, [
    'Region|Sum of Amount, % of the total',
    'North|33.3%',
    'South|66.7%',
    'Total|100.0%',
  ]);
  await expect(steps(page)).toContainText(
    'The share of South should be 66.7%.',
  );
});

test('AC-15: empty cells are together in (blank)', async ({ page }) => {
  await start(page, SALES);
  await askFor(page, 'How much for each', {
    'Show the': 'Average',
    'of which column': 'Amount',
    'for each': 'Region',
  });
  // The amount of the last row is empty, so South is 20 and not 10.
  await expectCells(page, [
    'Region|Average of Amount',
    'North|20.00',
    'South|20.00',
    '(blank)|40.50',
    'Total|25.13',
  ]);
});

test('AC-16: capital letters make no other group, and Google Sheets differs', async ({
  page,
}) => {
  await start(page, SALES);
  await askFor(page, 'How much for each', {
    'of which column': 'Amount',
    'for each': 'Region',
  });
  await choice(page, 'For').selectOption('sheets');
  await expect(result(page)).toContainText(
    'Google Sheets makes a group of its own of each spelling.',
  );
});

test('AC-17: 100,000 rows show their result within two seconds', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await start(page);
  const regions = ['North', 'South', 'East', 'West'];
  const lines = Array.from(
    { length: 100_000 },
    (_, at) =>
      `${at + 1},${regions[at % 4]},2027-${String((at % 12) + 1).padStart(2, '0')}-14,${(at % 900) / 4}`,
  );
  await openFile(page, `Order ID,Region,Day,Amount\n${lines.join('\n')}`);
  await expect(rows(page)).toContainText('100,000 rows and 4 columns.', {
    timeout: 60_000,
  });
  await askFor(page, 'How much for each', { 'of which column': 'Amount' });
  const took = await choice(page, 'for each').evaluate((select) => {
    const from = performance.now();
    const region = [...select.options].find(({ text }) => text === 'Region');
    Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      'value',
    ).set.call(select, region.value);
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return new Promise((resolve) => {
      requestAnimationFrame(() => resolve(performance.now() - from));
    });
  });
  await expect(result(page).getByRole('row')).toHaveCount(6);
  // Two seconds on a computer at work. The ones at GitHub are slower.
  expect(took).toBeLessThan(process.env.CI ? 6000 : 2000);
});

const UNCLEAR = 'Opened,Team,Hours\n3/4/2027,Desk,1\n5/6/2027,Desk,2';
test('AC-18: dates without proof are asked about, and nothing shows until then', async ({
  page,
}) => {
  await start(page, UNCLEAR);
  await askFor(page, 'How it changes over time', {
    'of which column': 'Hours',
    'of which date': 'Opened',
  });
  await expect(ask(page)).toContainText('Is 3/4/2027 March 4 or April 3?');
  await expect(result(page)).toContainText(
    'The numbers come once you say which comes first.',
  );
  await expect(result(page).getByRole('table')).toHaveCount(0);
  await expect(steps(page)).toContainText(
    'Say which comes first, and the number to compare it with is here.',
  );
  await expect(callout(page)).toContainText('Is 3/4/2027 March 4 or April 3?');
  await go(page).click();
  await expect(ask(page)).toBeFocused();
  // The second press of a double click does nothing to what moved up.
  await ask(page).getByRole('button', { name: 'April 3' }).dblclick();
  await expect(choice(page, 'What comes first')).toBeFocused();
  await expectCells(page, [
    'Opened|Sum of Hours',
    '2027-04|1',
    '2027-06|2',
    'Total|3',
  ]);
  await choice(page, 'What comes first').selectOption('mdy');
  await expect.poll(async () => (await cells(page))[1]).toBe('2027-03|1');
  // The year is the same either way.
  await choice(page, 'What comes first').selectOption('dmy');
  await choice(page, 'by').selectOption('year');
  await expect(choice(page, 'What comes first')).toHaveCount(0);
  await expectCells(page, ['Opened|Sum of Hours', '2027|3', 'Total|3']);
});

test('AC-19: a total of IDs or years is flagged, and a count is offered', async ({
  page,
}) => {
  await start(page, VISITS);
  await askFor(page, 'How much for each', {
    'of which column': 'Customer ID',
    'for each': 'Page',
  });
  await expect(found(page)).toContainText(
    'Customer ID is an ID. Adding up IDs gives a number that means nothing. Did you want to count them?',
  );
  await expect(page.getByLabel('Largest first')).toHaveCount(0);
  await press(page, 'Count the different ones');
  await expect(
    page.getByRole('button', { name: 'What was found', exact: true }),
  ).toBeFocused();
  await expect(question(page)).toContainText(
    'How many different values of Customer ID there are for each Page.',
  );
});

test('AC-20: an average of a rate is flagged', async ({ page }) => {
  await start(page, 'Region,Rate\nNorth,10%\nSouth,20%');
  await askFor(page, 'How much for each', {
    'Show the': 'Average',
    'of which column': 'Rate',
    'for each': 'Region',
  });
  await expect(found(page)).toContainText(
    'Its average counts a small row as much as a large one.',
  );
});

test('AC-21: a count of rows gives both numbers', async ({ page }) => {
  await start(page, VISITS);
  await askFor(page, 'How much for each', {
    'Show the': 'Count of rows',
    'for each': 'Page',
  });
  await expect(found(page)).toContainText(
    'This counts rows, not customers. There are 4 rows and 3 different values in Customer ID.',
  );
});

test('AC-22: different ones in Excel need the Data Model', async ({ page }) => {
  await start(page, VISITS);
  await askFor(page, 'How many different ones', {
    'Show how many different': 'Customer ID',
    'for each': 'Page',
  });
  await expect(steps(page)).toContainText(
    'Excel can only do this when you check "Add this data to the Data Model" at the start.',
  );
  await expect(steps(page).getByRole('listitem').first()).toContainText(
    'Check "Add this data to the Data Model"',
  );
  await choice(page, 'For').selectOption('sheets');
  await expect(steps(page)).not.toContainText('Data Model');
  await expect(steps(page)).toContainText('COUNTUNIQUE');
});

test('AC-23: texts, empty cells, codes and spaces are flagged with their number', async ({
  page,
}) => {
  await start(
    page,
    'Code,Team,Day,Amount\n0012,North,2027-01-02,n/a\n0013,"North ",soon,4\n0012,,2027-01-03,5',
  );
  await askFor(page, 'How much for each', {
    'of which column': 'Amount',
    'for each': 'Code',
    'side by side for': 'Team',
  });
  for (const words of [
    "1 amount isn't a number: n/a.",
    '1 row has no Team. It is in (blank).',
    'Set the column to Text before you paste, or 0012 becomes 12.',
    'North is there twice, once with a space at the end.',
  ])
    await expect(found(page)).toContainText(words);
  await expectCounts(page, ['3 rows', '2 by 3', '4 to look at']);
  await set(page, {
    'What do you want to know?': 'How it changes over time',
    'of which date': 'Day',
  });
  await expect(found(page)).toContainText("1 date can't be read.");
});

const groups = (count) =>
  `Team,Side,Hours\n${Array.from({ length: count }, (_, at) => `Team ${at},Side ${at % 13},1`).join('\n')}`;
test('AC-24: 51 rows or 13 columns are too large to read, and come in parts', async ({
  page,
}) => {
  await start(page, groups(50));
  await askFor(page, 'How much for each', {
    'of which column': 'Hours',
    'for each': 'Team',
  });
  await expect(found(page)).toContainText('None of the 10 things');
  await press(page, 'Open other rows');
  await press(page, 'Paste rows');
  await paste(page, groups(51));
  await expect(found(page)).toContainText('This gives 51 rows.');
  await expect(result(page).getByRole('row')).toHaveCount(52);
  await press(page, 'Show everything, 51 rows');
  await expect(result(page).getByRole('row')).toHaveCount(53);
  await expect(
    page.getByRole('group', { name: 'The result, scrolls' }),
  ).toBeFocused();
  await set(page, { 'side by side for': 'Side' });
  await expect(result(page).getByRole('columnheader')).toHaveCount(14);
  await press(page, 'Show everything, 51 by 13');
  await expect(result(page).getByRole('columnheader')).toHaveCount(15);
});

test('AC-25: what I say that a column is stays that way', async ({ page }) => {
  await start(page, VISITS);
  await askFor(page, 'How much for each', {
    'of which column': 'Customer ID',
    'for each': 'Page',
  });
  await press(page, 'What is this column?');
  await choice(page, 'Customer ID').selectOption('amount');
  await expect(found(page)).toContainText('None of the 10 things');
  await expectStatus(page, STATUS.ready);
  await press(page, 'Open other rows');
  await press(page, 'Paste rows');
  await paste(page, VISITS);
  await expect(found(page)).toContainText('None of the 10 things');
});

test('AC-26: a reason closes a finding', async ({ page }) => {
  await start(page, SALES);
  await askFor(page, 'How much for each', {
    'of which column': 'Amount',
    'for each': 'Region',
  });
  await found(page)
    .getByRole('button', { name: /^That's fine because/ })
    .click();
  const why = found(page).getByLabel(/^That's fine because/);
  await expect(why).toBeFocused();
  await why.fill('Online orders have none');
  await expectCounts(page, ['5 rows', '3 groups', '0 to look at']);
  await expectStatus(page, STATUS.ready);
  // It is there again after another question.
  await set(page, { 'for each': 'Status' });
  await expect(found(page)).toContainText('None of the 10 things');
  await set(page, { 'for each': 'Region' });
  await expect(found(page).getByLabel(/^That's fine because/)).toHaveValue(
    'Online orders have none',
  );
});

test('AC-27, AC-28: the steps have my names, and end with the grand total', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, SALES);
  await askFor(page, 'How much for each', {
    'of which column': 'Amount',
    'for each': 'Region',
    'side by side for': 'Year',
    'only where': 'Status',
    'is which value': 'Paid',
  });
  const list = steps(page).getByRole('listitem');
  await expect(list).toHaveText([
    'Click in your rows. Choose Insert, PivotTable, and then OK.',
    'Drag Region to Rows.',
    'Drag Year to Columns.',
    'Drag Amount to Values. Right-click a number there, choose Summarize Values By, and then Sum.',
    'Drag Status to Filters. Open it at the top of the table, and choose Paid.',
    'The grand total should be 70.5. Does yours say the same?',
  ]);
  await choice(page, 'For').selectOption('sheets');
  await expect(list.last()).toHaveText(
    'The grand total should be 70.5. Does yours say the same?',
  );
  await expect(steps(page)).toContainText('check only Paid');
  expect(await copied(page, 'Copy the steps')).toMatch(
    /^1\. Select all cells, with the headings\.[\s\S]*\n6\. The grand total should be 70\.5\. Does yours say the same\?$/,
  );
});

test('AC-29: the result is copied in cells, and "=" does not run', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, 'Region,Amount\n=1+1,1234.567\nSouth,2');
  await askFor(page, 'How much for each', {
    'of which column': 'Amount',
    'for each': 'Region',
  });
  expect(await copied(page, 'Copy the result')).toBe(
    "Region\tSum of Amount\n'=1+1\t1234.567\nSouth\t2\nTotal\t1236.567",
  );
});

test('AC-30: each status has its message, and a button that goes there', async ({
  page,
}) => {
  await start(page);
  await expect(callout(page)).toContainText(
    "Open a CSV, or paste the rows with their headings. They're never saved.",
  );
  const chooser = page.waitForEvent('filechooser');
  await go(page).click();
  await chooser;
  await paste(page, VISITS);
  await expect(callout(page)).toContainText(
    'What do you want to know from these rows?',
  );
  await go(page).click();
  await expect(ask(page)).toBeFocused();
  await expectStatus(page, STATUS.question);
  await kindButton(page, 'How much for each').click();
  await expect(callout(page)).toContainText('Which column has the amounts?');
  await go(page).click();
  await expect(choice(page, 'of which column')).toBeFocused();
  await expectStatus(page, STATUS.finish);
  await set(page, { 'of which column': 'Customer ID', 'for each': 'Page' });
  await expect(callout(page)).toContainText('"Customer ID" is an ID.');
  await go(page).click();
  await expect(
    page.getByRole('button', { name: 'What was found', exact: true }),
  ).toBeFocused();
  await expectStatus(page, STATUS.found);
});
test('AC-31: with everything there, it is ready and nothing is asked', async ({
  page,
}) => {
  await start(page, VISITS);
  await askFor(page, 'How much for each', {
    'of which column': 'Visits',
    'for each': 'Page',
  });
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, STATUS.ready);
});

test('AC-32: a refresh keeps the work and the open pivot', ({ page }) =>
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
test('AC-46: one bad pivot leaves the good one', ({ page }) =>
  check.oneBad(page));
test('AC-47: a file saved by Excel imports', async ({ page }) => {
  // The shared one has no column to filter on, so its value has no field.
  await page.goto('/tools/pivot-planner');
  await press(page, 'Import pivots');
  const text =
    'is;ONLY WHERE;NAME;of;for each;question;column;kind\r\n"Café\ntwo";État;Ventes;Année;Année;how much for each;État;Text\r\n';
  await chooseCsv(page, Buffer.from(text, 'latin1'));
  await press(page, 'Add 1 pivot');
  await expect(field(page, 'Name of the pivot')).toHaveValue('Ventes');
  await openQuestion(page);
  await expect(field(page, 'is which value')).toHaveValue('Café two');
  await expect(choice(page, 'only where').locator('option:checked')).toHaveText(
    'État',
  );
});
test('AC-48: text outside the columns is named', ({ page }) =>
  check.strayText(page));
test('AC-49: a note under the pivot is named', ({ page }) =>
  check.strayNote(page));
test('AC-50: after a change, Undo of an import is gone', async ({ page }) => {
  // The shared one changes the value of the filter, and these have none.
  await page.goto('/tools/pivot-planner');
  await press(page, 'Import pivots');
  await chooseCsv(
    page,
    'name,question\nOne,Which share\nTwo,Which share\nThree,Which share\n',
  );
  await press(page, 'Add 3 pivots');
  await expect(undo(page)).toBeVisible();
  await field(page, 'Name of the pivot').fill('typed');
  await expect(undo(page)).toHaveCount(0);
});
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
async function byKeyboard({ page }) {
  const { keyboard } = page;
  await page.goto('/tools/pivot-planner');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const press1 = async (goal) => {
    await goal.focus();
    await keyboard.press('Enter');
  };
  await press1(button(NEW));
  await opened(page);
  await box(page).focus();
  await keyboard.type('Region,Amount');
  await keyboard.press('Enter');
  await keyboard.type('North,5');
  await press1(button('Use these rows'));
  await expect(ask(page)).toBeFocused();
  await press1(kindButton(page, 'How much for each'));
  await expect(choice(page, 'of which column')).toBeFocused();
  await keyboard.type('Amount');
  await choice(page, 'for each').focus();
  await keyboard.type('Region');
  await expectCells(page, ['Region|Sum of Amount', 'North|5', 'Total|5']);
  await press1(button('Duplicate pivot'));
  await expect(field(page, 'Name of the pivot')).toHaveValue(
    'Copy of Untitled pivot',
  );
  // The copy has the rows too.
  await expectCells(page, ['Region|Sum of Amount', 'North|5', 'Total|5']);
  await press1(button('Delete pivot'));
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await press1(button('Undo'));
  await expect(field(page, 'Name of the pivot')).toHaveValue(
    'Copy of Untitled pivot',
  );
}
test('AC-58: everything works with only a keyboard', byKeyboard);
test('AC-59: the longest texts never scroll the page sideways', ({ page }) =>
  check.narrow(page));
test('AC-59: neither do the longest names and values', async ({ page }) => {
  const long = (letter) => letter.repeat(80);
  await start(page, `${long('R')},${long('A')}\n${long('x')},123456789012\n,2`);
  await askFor(page, 'How much for each', {
    'of which column': long('A'),
    'for each': long('R'),
  });
  await expect(result(page).getByRole('row')).toHaveCount(4);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-6: a new file without the value of the filter is read, and asks for another one', async ({
  page,
}) => {
  const rows = (...all) => ['Region,Client,St', ...all].join('\n');
  await start(page);
  await openFile(page, rows('North,C1,Paid', 'South,C2,Open'), 'jan.csv');
  await askFor(page, 'How many different ones', {
    'Show how many different': 'Client',
    'for each': 'Region',
    'only where': 'St',
    'is which value': 'Paid',
  });
  await press(page, 'Open other rows');
  await press(page, 'Paste rows');
  await paste(page, rows('North,C1,Open', 'East,C2,Open'));
  await expect(part(page, 'Your rows')).toContainText('2 rows and 3 columns');
  await expect(part(page, 'Your rows')).toContainText(
    "Paid in St isn't in these rows",
  );
  await expect(callout(page)).toContainText(
    'Which value of St do you want to keep?',
  );
});

// The same work on a build like the live one. What works the same everywhere is tested
// above, on a preview.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  test('AC-60: everything of this tool is there', ({ page }) =>
    expectOpen(page, {
      id: 'pivot-planner',
      name: 'Pivot planner',
      need: 'pivot table',
    }));
  test('AC-60: the samples open', ({ page }) => check.samples(page));
  test('AC-60: a CSV comes back whole', ({ page }) => check.csvBack(page));
  test('AC-60: copied Markdown comes back whole', ({ page }) =>
    check.markdownBack(page));
  test('AC-60: import adds, and Undo takes only that back', ({ page }) =>
    check.importAdds(page));
  test('AC-60: the example in the skill imports', ({ page }) =>
    check.skillExample(page));
  test('AC-60: everything works with only a keyboard', byKeyboard);
  test('AC-60: the longest texts never scroll the page sideways', ({ page }) =>
    check.narrow(page));
});

test('AC-61: the samples show every status', ({ page }) => check.samples(page));
test('AC-62: samples and own pivots stay apart', ({ page }) =>
  check.ownApart(page));

const FREIGHT = 'Country,Freight\nSpain,1.234\nItaly,5.678\nSpain,2.111';
const PER_COUNTRY = { 'of which column': 'Freight', 'for each': 'Country' };
const DECIMALS = 'The period in Freight is for';
const line = (page, words) =>
  result(page).getByText(words, { exact: false }).first();
test('AC-63: 1.234 without proof is asked about, and nothing shows until then', async ({
  page,
}) => {
  await start(page, FREIGHT);
  await askFor(page, 'How much for each', PER_COUNTRY);
  const WORDS = 'Is 1.234 more than 1 thousand, or a little more than 1?';
  await expect(ask(page)).toContainText(WORDS);
  await expect(callout(page)).toContainText(WORDS);
  await expect(result(page).getByRole('table')).toHaveCount(0);
  await expect(found(page)).toHaveCount(0);
  await expect(steps(page)).toContainText('Say what the period means');
  await go(page).click();
  await expect(ask(page)).toBeFocused();
  await expectStatus(page, 'Say what the period means');
});
test('AC-64: the answer counts in the total, and can be changed', async ({
  page,
}) => {
  await start(page, FREIGHT);
  await askFor(page, 'How much for each', PER_COUNTRY);
  await ask(page).getByRole('button', { name: 'More than 1 thousand' }).click();
  await expect(choice(page, DECIMALS)).toBeFocused();
  await expectCells(page, [
    'Country|Sum of Freight',
    'Italy|5,678',
    'Spain|3,345',
    'Total|9,023',
  ]);
  await expect(
    line(page, 'Is 1.234 also more than 1 thousand in your sheet?'),
  ).toBeVisible();
  await choice(page, DECIMALS).selectOption({ label: 'Decimals' });
  await expect.poll(async () => (await cells(page)).at(-1)).toBe('Total|9.02');
  await expect(
    line(page, 'Is 1.234 also a little more than 1 in your sheet?'),
  ).toBeVisible();
});
test('AC-65: the answer stays after a refresh and other rows, until they prove the other one', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, FREIGHT);
  await askFor(page, 'How much for each', PER_COUNTRY);
  await ask(page).getByRole('button', { name: 'More than 1 thousand' }).click();
  await expect(choice(page, DECIMALS)).toHaveValue('comma');
  await page.waitForTimeout(700); // Every change is saved in half a second.
  const text = await copied(page, 'Copy as Markdown');
  expect(text).toContain('| Freight | Number | An amount | Comma |');
  await page.reload();
  await openQuestion(page);
  await expect(choice(page, DECIMALS)).toHaveValue('comma');
  const again = async (rows) => {
    await press(page, 'Open other rows');
    await press(page, 'Paste rows');
    await paste(page, rows);
  };
  await again('Country,Freight\nSpain,1.234\nItaly,7.000');
  await expect.poll(async () => (await cells(page)).at(-1)).toBe('Total|8,234');
  await again('Country,Freight\nSpain,1.234\nItaly,2.5');
  await expect.poll(async () => (await cells(page)).at(-1)).toBe('Total|3.73');
  await expect(choice(page, DECIMALS)).toHaveCount(0);
});
for (const [name, rows, wanted] of [
  ['1.234 beside 2.5', '1.234\nItaly,2.5', 'Total|3.73'],
  ['1,234 alone', '"1,234"\nItaly,"5,678"', 'Total|6,912'],
])
  test(`AC-66: ${name} asks nothing`, async ({ page }) => {
    await start(page, `Country,Freight\nSpain,${rows}`);
    await askFor(page, 'How much for each', PER_COUNTRY);
    await expect.poll(async () => (await cells(page)).at(-1)).toBe(wanted);
    await expect(choice(page, DECIMALS)).toHaveCount(0);
  });
test('AC-66: a count of rows asks nothing', async ({ page }) => {
  await start(page, FREIGHT);
  await askFor(page, 'How much for each', {
    'Show the': 'Count of rows',
    'for each': 'Country',
  });
  await expect.poll(async () => (await cells(page)).at(-1)).toBe('Total|3');
});

const COPY = 'Copy what was found';
const ODD = 'Region,Amount\nNorth,1\nNorth,2\nSouth,n/a\n,4';
async function startOdd(page) {
  await start(page, ODD);
  await askFor(page, 'How much for each', {
    'of which column': 'Amount',
    'for each': 'Region',
  });
}
test('AC-67: what was found is copied, with its values and reasons', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, ODD);
  await expect(page.getByRole('button', { name: COPY })).toHaveCount(0);
  await askFor(page, 'How much for each', {
    'of which column': 'Amount',
    'for each': 'Region',
  });
  await expect(
    page.getByRole('button', { name: COPY }),
  ).toHaveAccessibleDescription('The copy has values from your sheet.');
  await found(page)
    .getByRole('button', { name: /That's fine because, 1 row has no Region/ })
    .click();
  await page.keyboard.type('Sold online');
  const text = await copied(page, COPY);
  expect(text).toContain('What was found in "Mine"\n\n• The total of Amount');
  expect(text).toContain("1 amount isn't a number: n/a.");
  expect(text).toContain("That's fine because: Sold online");
});
test('AC-68: after a refresh the copy has no values, and the line says so first', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startOdd(page);
  await expect(page.getByRole('button', { name: COPY })).toBeVisible();
  await page.waitForTimeout(700); // Every change is saved in half a second.
  await page.reload();
  await expect(found(page)).toContainText(
    'Your rows are gone, so the copy has no values.',
  );
  const text = await copied(page, COPY);
  expect(text).not.toContain('n/a');
  expect(text).toContain(
    "The rows weren't open any more, so this has no values.",
  );
});
test('AC-69: nothing in the copy can run in a sheet', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, 'Region,Amount\nNorth,1\nNorth,2\nNorth,=1+1\n,4');
  await field(page, 'Name of the pivot').fill('=1+1');
  await askFor(page, 'How much for each', {
    'of which column': 'Amount',
    'for each': 'Region',
  });
  const text = await copied(page, COPY);
  expect(text).toContain('=1+1');
  expect(text).not.toContain('\t');
  for (const own of text.split('\n').filter(Boolean))
    expect(own).toMatch(/^(•|[A-Z])/);
});

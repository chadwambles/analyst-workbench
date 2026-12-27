import { rowsOf as cellsIn } from '../src/lib/readCsv.js';
import { sheet } from '../src/tools/test-data-maker/logic.js';
import {
  callout,
  choice,
  copied,
  download,
  extraWidth,
  field,
  press,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/test-data-maker.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec. An underscore gets a backslash in front,
// as in every tool's Markdown.
const GOOD = `## Customers for the sign-up form

- **Table:** customers
- **Rows:** 50
- **Version:** 1
- **Awkward rows:** Mix them in
- **Database:** PostgreSQL
- **Script:** Only add the rows

| Column | What is in it | Lowest | Highest | Longest | Rule | Choices |
| --- | --- | --- | --- | --- | --- | --- |
| customer\\_id | Counts up |  |  |  | Never the same twice |  |
| full\\_name | Full name |  |  | 60 | Always filled |  |
| email | Email address |  |  | 254 | Never the same twice |  |
| birth\\_date | Date | 1920-01-01 | 2009-12-31 |  | Can be empty |  |
| plan | One from a list |  |  |  | Always filled | free, basic, team |
`;

const tool = toolFor(sheet, {
  id: 'test-data-maker',
  titleLabel: 'Name of the data set',
  status: 'Add a column',
  statuses: [
    'Add a column',
    'Name every column',
    'Remove a duplicate column',
    'Say what is in each column',
    'Fill in the choices',
    'Set the limits',
    'Say how many rows',
    'Make room for every row',
    'Mix in the awkward rows',
    'Ready',
  ],
  table: 'columns',
  label: 'Column',
  other: { part: 'high', value: '120' },
  good: { title: 'Customers for the sign-up form', text: GOOD },
  csv: {
    name: 'data-sets.csv',
    header:
      "data set,table,rows,version,awkward rows,why you're leaving them out,database,script,row,column,what is in it,lowest,highest,longest,rule,choices,missing,data set number",
    items: [
      {
        title: 'Shop',
        table: 'shop.orders',
        rows: [
          { name: 'status, now', kind: 'list', list: 'open, paid' },
          { name: '=x', kind: 'date', low: '2027-05-20', high: '2027-05-21' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,20,1,Mix them in,,PostgreSQL,Only add the rows,,,,,,,,,Add a column,1',
      'Shop,shop.orders,20,1,Mix them in,,PostgreSQL,Only add the rows,1,"status, now",One from a list,,,,Always filled,"open, paid",,2',
      `Shop,shop.orders,20,1,Mix them in,,PostgreSQL,Only add the rows,2,'=x,Date,'2027-05-20,'2027-05-21,,Always filled,,,2`,
    ],
  },
  skill: 'plan-test-data',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never use the details of a real person',
    'example.com or example.org',
    'Ask for the lowest, the highest and the longest value of each column',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Customers for the sign-up form', detail: '5 columns.' },
  // The awkward rows are mixed in, so there is no reason to fill in.
  stops: [
    ...[1, 2, 3, 4, 5].flatMap((number) => [
      ...[
        'Column',
        'What is in it',
        'Lowest',
        'Highest',
        'Longest',
        'Rule',
        'Choices',
      ].map((label) => `${label}, column ${number}`),
      `Delete column ${number}`,
    ]),
    'Add a column',
    'Add several at once',
    'Rows',
    'Version',
    'Awkward rows',
    'Table',
    'Database',
    'Script',
    'The rows',
    'Download the rows as CSV',
    'Download the rows as SQL',
    'Copy the first 10 rows as SQL',
    // The table can scroll, so the keyboard has to reach it.
    'The first rows, scrolls',
    'The awkward rows',
  ],
  absent: [
    'Highest, column 1',
    'Longest, column 1',
    'Choices, column 1',
    'Lowest, column 2',
    'Highest, column 2',
    'Choices, column 2',
    'Lowest, column 3',
    'Highest, column 3',
    'Choices, column 3',
    'Longest, column 4',
    'Choices, column 4',
    'Lowest, column 5',
    'Highest, column 5',
    'Longest, column 5',
  ],
  heading: 'Test with the rows that people forget',
  text: 'List the columns of a table and get made-up rows, as a CSV file or as SQL. The awkward ones are mixed in: empty values, the longest text, accents, quotes, and the lowest and highest values. None of it is about real people.',
  samples: 15,
});
const { check } = tool;

test('AC-1: the first data set is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new data set goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted data set comes back in its place', ({ page }) =>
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

test('AC-10: a data set with 50 columns is full, and says so', ({ page }) =>
  check.full(page));

const region = (page, name) => page.getByRole('region', { name, exact: true });
const firstRows = (page) =>
  region(page, 'The rows').getByRole('table', {
    name: 'The first rows',
    exact: true,
  });
const awkwardRows = (page) =>
  region(page, 'The awkward rows').getByRole('listitem');
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
async function settle(box, text) {
  await box.fill(text);
  await box.press('Tab');
}
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}
async function expectReady(page) {
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
  await expect(firstRows(page)).toBeVisible();
}
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);

// A data set with these columns: [[name, kind, other parts]]. It has 20 rows, as
// every new one.
const startColumns = (page, columns, fields = {}) =>
  tool.start(page, [
    {
      title: 'Mine',
      ...fields,
      rows: columns.map(([name, kind = '', parts = {}]) => ({
        name,
        kind,
        ...parts,
      })),
    },
  ]);
// What the page shows, with the names on top.
async function preview(page) {
  await expect(firstRows(page)).toBeVisible();
  return firstRows(page)
    .locator('tr')
    .evaluateAll((rows) =>
      rows.map(({ cells }) =>
        [...cells].map((cell) => cell.textContent.trim().replace(/\s+/g, ' ')),
      ),
    );
}
// The values under one name. The number of the row may be in front.
async function shownUnder(page, name) {
  const [names, ...rows] = await preview(page);
  return rows.map((cells) => cells[names.indexOf(name)]);
}
// The downloaded rows, without the names.
async function downloaded(page) {
  const { text } = await download(page, 'Download the rows as CSV');
  const plain = text.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n');
  return [...cellsIn(plain, ',')].slice(1).map(({ cells }) => cells);
}
// The number of the row that this line of "The awkward rows" is about.
async function placeOf(page, line) {
  const own = awkwardRows(page).filter({ hasText: line });
  await expect(own).toHaveCount(1);
  return Number((await own.textContent()).match(/^\s*Row (\d+), /)[1]);
}

test('AC-11: a column without a kind is named, and there are no rows', async ({
  page,
}) => {
  await startColumns(page, [['city']]);
  await expectCallout(page, 'What is in "city"? Choose what fits best.');
  await expectStatus(page, 'Say what is in each column');
  await expect(firstRows(page)).toHaveCount(0);
  await pressCallout(page, 'Go to column 1');
  const kind = choice(page, 'What is in it, column 1');
  await expect(kind).toBeFocused();
  await kind.selectOption({ label: 'City' });
  await expectReady(page);
});

test('AC-12: a number, an amount and a date need a lowest and a highest', async ({
  page,
}) => {
  const ask =
    'What are the lowest and highest values "age" can have? Bugs hide at the edges, so each gets its own row.';
  for (const [kind, low, high] of [
    ['whole', '18', '120'],
    ['amount', '0.50', '999.99'],
    ['date', '2027-05-20', '2027-05-21'],
  ]) {
    await startColumns(page, [['age', kind]]);
    await expectCallout(page, ask);
    await expectStatus(page, 'Set the limits');
    await settle(tool.cell(page, 1, 'Lowest'), low);
    await expectCallout(page, ask);
    await settle(tool.cell(page, 1, 'Highest'), high);
    await expectReady(page);
  }
});

test('AC-13: limits that cannot be right are named, and there are no rows', async ({
  page,
}) => {
  await startColumns(page, [
    ['age', 'whole', { low: '120', high: '18' }],
    ['start_date', 'date', { low: '2027-02-29', high: '2027-03-01' }],
  ]);
  await expectCallout(
    page,
    'The lowest value for "age" is higher than the highest. Change one of them.',
  );
  await expect(firstRows(page)).toHaveCount(0);
  await settle(tool.cell(page, 1, 'Lowest'), '1');
  await expectCallout(
    page,
    '"start_date" needs dates such as 2027-05-20 for its lowest and highest.',
  );
  await expect(firstRows(page)).toHaveCount(0);
  await expectStatus(page, 'Set the limits');
  await settle(tool.cell(page, 2, 'Lowest'), '2027-02-28');
  await expectReady(page);
});

test('AC-14: a list needs choices', async ({ page }) => {
  await startColumns(page, [['status', 'list']]);
  await expectCallout(
    page,
    'What can "status" be? Write the choices with commas between them, such as: open, paid, canceled.',
  );
  await expectStatus(page, 'Fill in the choices');
  await pressCallout(page, 'Go to column 1');
  await expect(tool.cell(page, 1, 'Choices')).toBeFocused();
  await settle(tool.cell(page, 1, 'Choices'), 'open, paid');
  await expectReady(page);
  expect([...new Set(await shownUnder(page, 'status'))].sort()).toEqual([
    'open',
    'paid',
  ]);
});

test('AC-15: a column that is never the same twice needs enough values', async ({
  page,
}) => {
  await startColumns(page, [
    ['status', 'list', { list: 'open, paid, canceled', rule: 'unique' }],
  ]);
  await expectCallout(
    page,
    '"status" is never the same twice, but it has only 3 values, and you asked for 20 rows. Allow more values, or ask for fewer rows.',
  );
  await expectStatus(page, 'Make room for every row');
  await expect(firstRows(page)).toHaveCount(0);
  await settle(field(page, 'Rows'), '3');
  await expectReady(page);
  expect((await shownUnder(page, 'status')).sort()).toEqual([
    'canceled',
    'open',
    'paid',
  ]);
});

test('AC-16: each value fits its kind, and the page shows the first 10 rows', async ({
  page,
}) => {
  const patterns = {
    id: /^([1-9]|10)$/,
    phone: /^\(\d{3}\) 555-01\d\d$/,
    zip: /^\d{5}$/,
    age: /^(1[89]|20)$/,
    price: /^0\.5[0-3]$/,
    day: /^2027-05-2[01]$/,
    moment: /^2027-05-2[01] \d\d:\d\d:\d\d$/,
    paid: /^(true|false)$/,
    status: /^(open|closed)$/,
    city: /^.{1,12}$/u,
  };
  const days = { low: '2027-05-20', high: '2027-05-21' };
  await startColumns(page, [
    ['id', 'count'],
    ['phone', 'phone'],
    ['zip', 'zip'],
    ['age', 'whole', { low: '18', high: '20' }],
    ['price', 'amount', { low: '0.5', high: '0.53' }],
    ['day', 'date', days],
    ['moment', 'time', days],
    ['paid', 'yesno'],
    ['status', 'list', { list: 'open, closed' }],
    ['city', 'city', { most: '12' }],
  ]);
  await expect(
    choice(page, 'What is in it, column 1').locator('option:not([hidden])'),
  ).toHaveText([
    'Counts up',
    'First name',
    'Last name',
    'Full name',
    'Email address',
    'Phone number',
    'Company',
    'Street and number',
    'City',
    'ZIP code',
    'Country',
    'Whole number',
    'Amount',
    'Date',
    'Date and time',
    'Yes or no',
    'One from a list',
    'Sentence',
  ]);
  for (const [name, pattern] of Object.entries(patterns)) {
    const values = await shownUnder(page, name);
    expect(values).toHaveLength(10);
    for (const value of values) expect(value).toMatch(pattern);
  }
});

test('R13: an empty value says so, and a long one is cut on the page', async ({
  page,
}) => {
  await startColumns(page, [
    ['paid', 'yesno', { rule: 'empty' }],
    ['fits', 'list', { list: 'x'.repeat(60) }],
    ['long', 'list', { list: 'y'.repeat(61) }],
  ]);
  // The only row is the empty one.
  await settle(field(page, 'Rows'), '1');
  await expect(firstRows(page).locator('tbody tr')).toHaveCount(1);
  expect(await shownUnder(page, 'paid')).toEqual(['(empty)']);
  expect(await shownUnder(page, 'fits')).toEqual(['x'.repeat(60)]);
  expect(await shownUnder(page, 'long')).toEqual([`${'y'.repeat(60)}...`]);
});

test('AC-17: 10,000 rows of a column have no value twice, and none is empty', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await startColumns(page, [['email', 'email', { rule: 'unique' }]]);
  await settle(field(page, 'Rows'), '10000');
  const values = (await downloaded(page)).flat();
  expect(values).toHaveLength(10_000);
  expect(new Set(values.map((value) => value.toLowerCase())).size).toBe(10_000);
  expect(values).not.toContain('');
});

test('AC-18: no address and no number can reach anyone', async ({ page }) => {
  await startColumns(page, [
    ['email', 'email'],
    ['phone', 'phone'],
  ]);
  await settle(field(page, 'Rows'), '500');
  const rows = await downloaded(page);
  expect(rows).toHaveLength(500);
  for (const [email, phone] of rows) {
    expect(email).toMatch(/^[^@\s]+@([a-z.]+\.)?example\.(com|org)$/);
    expect(phone).toMatch(/^\(\d{3}\) 555-01\d\d$/);
  }
});

test('AC-19: the same settings give the same rows, and another version others', async ({
  page,
}) => {
  await startColumns(page, [
    ['name', 'full'],
    ['zip', 'zip'],
  ]);
  const before = await preview(page);
  expect(before).toHaveLength(11);
  await page.reload();
  expect(await preview(page)).toEqual(before);
  await press(page, 'Duplicate data set');
  await expect(tool.title(page)).toHaveValue('Copy of Mine');
  expect(await preview(page)).toEqual(before);
  await settle(field(page, 'Version'), '2');
  await expect.poll(() => preview(page)).not.toEqual(before);
  await settle(field(page, 'Version'), '1');
  await expect.poll(() => preview(page)).toEqual(before);
});

test('AC-20: 0 and 10,001 rows cannot be made', async ({ page }) => {
  await startColumns(page, [['paid', 'yesno']]);
  for (const rows of ['0', '10001']) {
    await settle(field(page, 'Rows'), rows);
    await expectCallout(
      page,
      'How many rows do you need? It can be any number from 1 to 10,000.',
    );
    await expect(firstRows(page)).toHaveCount(0);
    await expectCounts(page, ['1 column', '0 rows', '0 awkward']);
    await expectStatus(page, 'Say how many rows');
  }
  await pressCallout(page, 'Go to "Rows"');
  await expect(field(page, 'Rows')).toBeFocused();
  await settle(field(page, 'Rows'), '1');
  await expectReady(page);
});

test('AC-21: the address has the name of the same row in it', async ({
  page,
}) => {
  await startColumns(
    page,
    [
      ['name', 'full'],
      ['email', 'email'],
    ],
    { awkward: 'no', whyNone: 'Only neat ones' },
  );
  const rows = await downloaded(page);
  expect(rows).toHaveLength(20);
  for (const [name, email] of rows) {
    for (const word of name.toLowerCase().split(/[^\p{L}]+/u)) {
      expect(email.split('@')[0]).toContain(word);
    }
  }
});

test('AC-22: one row has exactly as many characters as fit', async ({
  page,
}) => {
  await startColumns(page, [['note', 'text', { most: '60' }]]);
  const place = await placeOf(
    page,
    /^Row \d+, longest: note\. Is it cut off, or does it push other things off the screen\?$/,
  );
  const rows = await downloaded(page);
  expect(rows[place - 1][0]).toHaveLength(60);
  expect(rows.filter(([note]) => [...note].length > 60)).toEqual([]);
});

test('AC-23: a column that can be empty has a row for it', async ({ page }) => {
  await startColumns(page, [
    ['zip', 'zip'],
    ['city', 'city'],
  ]);
  await expect(awkwardRows(page).first()).toBeVisible();
  await expect(awkwardRows(page).filter({ hasText: ', empty:' })).toHaveCount(
    0,
  );
  await choice(page, 'Rule, column 2').selectOption({ label: 'Can be empty' });
  const place = await placeOf(
    page,
    /^Row \d+, empty: city\. Does it show something odd, such as "null"\?$/,
  );
  expect((await downloaded(page))[place - 1][1]).toBe('');
});

test('AC-24: the lowest, the highest and February 29 each have a row', async ({
  page,
}) => {
  await startColumns(page, [
    ['age', 'whole', { low: '18', high: '120' }],
    ['born', 'date', { low: '2027-01-01', high: '2029-12-31' }],
  ]);
  await expect(awkwardRows(page)).toHaveCount(3);
  const lowest = await placeOf(
    page,
    /^Row \d+, lowest: age, born\. Is it refused\?$/,
  );
  const highest = await placeOf(
    page,
    /^Row \d+, highest: age, born\. Is it refused, or too wide to fit\?$/,
  );
  const leap = await placeOf(
    page,
    /^Row \d+, leap day: born\. Is it refused, or does it become March 1\?$/,
  );
  const rows = await downloaded(page);
  expect(rows[lowest - 1]).toEqual(['18', '2027-01-01']);
  expect(rows[highest - 1]).toEqual(['120', '2029-12-31']);
  expect(rows[leap - 1][1]).toBe('2028-02-29');
  await settle(tool.cell(page, 2, 'Highest'), '2028-02-28');
  await expect(awkwardRows(page)).toHaveCount(2);
});

test('AC-25: names have rows with accents, quotes and another alphabet', async ({
  page,
}) => {
  await startColumns(page, [['name', 'full']]);
  const accents = await placeOf(
    page,
    /^Row \d+, accents: name\. Do the letters still look right after you save them\?$/,
  );
  const quotes = await placeOf(
    page,
    /^Row \d+, quotes and commas: name\. Does it break a file, a search or a page\?$/,
  );
  const alphabet = await placeOf(
    page,
    /^Row \d+, another alphabet: name\. Do you see question marks or boxes instead of letters\?$/,
  );
  const names = (await downloaded(page)).flat();
  expect(names[accents - 1]).toMatch(/(?![A-Za-z])\p{Script=Latin}/u);
  expect(names[quotes - 1]).toMatch(/['",]/);
  expect(names[alphabet - 1]).toMatch(/(?!\p{Script=Latin})\p{L}/u);
});

test('AC-26: leaving the awkward rows out needs a reason', async ({ page }) => {
  await startColumns(page, [['note', 'text']]);
  const reason = field(page, "Why you're leaving them out");
  await expect(reason).toHaveCount(0);
  await expectCounts(page, ['1 column', '20 rows', '6 awkward']);
  await choice(page, 'Awkward rows').selectOption({ label: 'Leave them out' });
  await expectCallout(
    page,
    "Neat rows hide bugs. Mix in the awkward ones, or say why this test doesn't need them.",
  );
  await expectStatus(page, 'Mix in the awkward rows');
  await expect(firstRows(page)).toBeVisible();
  await expect(awkwardRows(page)).toHaveCount(0);
  await expectCounts(page, ['1 column', '20 rows', '0 awkward']);
  await pressCallout(page, 'Go to "Why you\'re leaving them out"');
  await expect(reason).toBeFocused();
  await settle(reason, '   ');
  await expectStatus(page, 'Mix in the awkward rows');
  await settle(reason, 'It is a speed test');
  await expectReady(page);
});

test('AC-27: more awkward rows than rows says how many are needed', async ({
  page,
}) => {
  // A sentence has 6, and a number 2.
  await startColumns(page, [
    ['note', 'text'],
    ['age', 'whole', { low: '18', high: '120' }],
  ]);
  await settle(field(page, 'Rows'), '5');
  await expectCallout(
    page,
    'There are 8 awkward rows, but you asked for only 5. Ask for at least 8.',
  );
  await expectStatus(page, 'Make room for every row');
  await expect(firstRows(page)).toHaveCount(0);
  await pressCallout(page, 'Go to "Rows"');
  await expect(field(page, 'Rows')).toBeFocused();
  await settle(field(page, 'Rows'), '8');
  await expectReady(page);
  await expect(awkwardRows(page)).toHaveCount(8);
});

test('AC-28: the CSV has every row with every value', async ({ page }) => {
  // Short enough to show whole on the page.
  const sixty = { most: '60', rule: 'empty' };
  await startColumns(page, [
    ['note', 'text', sixty],
    ['name', 'full', sixty],
    ['city', 'city', sixty],
  ]);
  const { name, text } = await download(page, 'Download the rows as CSV');
  expect(name).toBe('test-data.csv');
  expect(text.replace(/^\uFEFF/, '')).toMatch(/^note,name,city\r\n/);
  const rows = await downloaded(page);
  expect(rows).toHaveLength(20);
  const line = await placeOf(page, /, line break: note\./);
  expect(rows[line - 1][0]).toContain('\n');
  const quotes = await placeOf(page, /, quotes and commas: note, name, city\./);
  for (const value of rows[quotes - 1]) expect(value).toMatch(/['",]/);
  for (const [at, column] of ['note', 'name', 'city'].entries()) {
    expect(await shownUnder(page, column)).toEqual(
      rows
        .slice(0, 10)
        .map((cells) => cells[at].trim().replace(/\s+/g, ' ') || '(empty)'),
    );
  }
});

// Both scripts run on a real PostgreSQL in sql.test.js.
test('AC-29: the SQL has the same values as the page', async ({ page }) => {
  await startColumns(
    page,
    [
      ['name', 'full', { most: '60' }],
      ['age', 'whole', { low: '18', high: '120' }],
    ],
    { table: 'shop.customers' },
  );
  await expect(
    page.getByText(
      'We tested the SQL on PostgreSQL and MySQL 8.0, but not on SQL Server. Try it on a test database first.',
      { exact: true },
    ),
  ).toBeVisible();
  const { name, text } = await download(page, 'Download the rows as SQL');
  expect(name).toBe('test-data.sql');
  expect(text).toMatch(
    /^-- Invented data from analystworkbench\.app\. No real people\.\r?\n-- Written for PostgreSQL\. Try it on a test database first\.\r?\n/,
  );
  expect(text).toContain('INSERT INTO shop.customers (name, age)');
  expect(text).not.toContain('CREATE TABLE');
  const names = await shownUnder(page, 'name');
  const ages = await shownUnder(page, 'age');
  for (const [index, one] of names.entries()) {
    expect(text).toContain(`'${one.replaceAll("'", "''")}', ${ages[index]})`);
  }
});

test('AC-30: the script can create the table first', async ({ page }) => {
  await startColumns(page, [
    ['paid', 'yesno'],
    ['email', 'email', { rule: 'unique' }],
  ]);
  await choice(page, 'Script').selectOption({
    label: 'Create the table first',
  });
  const { text } = await download(page, 'Download the rows as SQL');
  const [before, after] = text.split('INSERT INTO test_data (paid, email)');
  expect(before).toContain('CREATE TABLE test_data (');
  expect(before).toMatch(/\bpaid\b.*NOT NULL/);
  expect(before).toMatch(/\bemail\b.*UNIQUE/);
  expect(after).not.toContain('CREATE TABLE');
  expect(text).not.toMatch(/\bDROP\b/);
});

test('AC-31: each database has its own way to write names and text', async ({
  page,
}) => {
  await startColumns(
    page,
    [
      ['order', 'list', { list: "O'Brien\\" }],
      ['paid', 'yesno'],
    ],
    { table: 'order' },
  );
  for (const [database, start, words, paid] of [
    ['PostgreSQL', '"order" ("order", paid)', "'O''Brien\\'", 'true|false'],
    ['SQL Server', '[order] ([order], paid)', "N'O''Brien\\'", '0|1'],
    ['MySQL', '`order` (`order`, paid)', "'O''Brien\\\\'", 'true|false'],
  ]) {
    await choice(page, 'Database').selectOption({ label: database });
    const { text } = await download(page, 'Download the rows as SQL');
    expect(text).toContain(`-- Written for ${database}.`);
    expect(text).toContain(`INSERT INTO ${start}`);
    expect(text).toContain(`(${words}, `);
    expect(text).toMatch(new RegExp(`, (${paid})\\)`, 'i'));
  }
});

test('AC-32: the first 10 rows are copied as SQL', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startColumns(page, [
    ['id', 'count'],
    ['mark', 'list', { list: 'here' }],
  ]);
  const text = await copied(page, 'Copy the first 10 rows as SQL');
  expect(text).toContain('INSERT INTO test_data (id, mark)');
  const ids = [...text.matchAll(/\((\d+), 'here'\)/g)].map(([, id]) => id);
  expect(ids.join()).toBe('1,2,3,4,5,6,7,8,9,10');
});

test('AC-33: with everything in order it is ready, and nothing is missing', async ({
  page,
}) => {
  await startColumns(page, [['']]);
  await expectCallout(
    page,
    'Column 1 has no name. What is it called in the table?',
  );
  await settle(tool.cell(page, 1), 'age');
  await choice(page, 'What is in it, column 1').selectOption({
    label: 'Whole number',
  });
  await settle(tool.cell(page, 1, 'Lowest'), '18');
  await settle(tool.cell(page, 1, 'Highest'), '120');
  await expectReady(page);
  await expectCounts(page, ['1 column', '20 rows', '2 awkward']);
});

test('AC-34: a refresh keeps the work and the open data set', ({ page }) =>
  check.refresh(page));

test('AC-35: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-36: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-37: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-38: a ready data set is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-39: the CSV has a row for each column', ({ page }) => check.csv(page));

test('AC-40: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-41: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-42: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-43: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-44: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-45: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-46: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-47: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-48: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-49: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-50: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-51: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-52: Undo of an import goes away once an imported data set is changed', ({
  page,
}) => check.undoGone(page));

test('AC-53: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-54: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-55: the instructions pasted into Import give one ready data set', ({
  page,
}) => check.skillExample(page));

test('AC-56: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-57: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-58: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-59: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-60: a data set is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-61: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-62: the samples show every status', ({ page }) => check.samples(page));

test('AC-63: changing a sample leaves my own data sets alone', ({ page }) =>
  check.ownApart(page));

test('AC-61: the rows do not widen the page, also with long words', async ({
  page,
}) => {
  await startColumns(
    page,
    [
      ['x'.repeat(100), 'list', { list: 'y'.repeat(500) }],
      ['z'.repeat(100), 'text', { most: '1000' }],
    ],
    { table: 't'.repeat(100) },
  );
  await expect(firstRows(page)).toBeVisible();
  await expect(awkwardRows(page)).toHaveCount(6);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

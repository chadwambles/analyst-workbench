import { sheet } from '../src/tools/join-checker/logic.js';
import {
  CUSTOMERS,
  CUSTOMERS_TEXT,
  LINK,
  ORDERS,
} from '../src/tools/join-checker/testJoin.js';
import { typeChoice } from './keyboard.js';
import {
  callout,
  choice,
  extraWidth,
  field,
  status,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/join-checker.md has a test here, except AC-25 and
// AC-26: sql.test.js runs the queries on a real PostgreSQL. What works the same in
// every tool of this kind is checked by sheet.js.

const QUERIES = [
  'Can two rows have the same link in the second table?',
  'Can two rows have the same link in the first table?',
  'Is the link ever empty?',
  'How many rows have no match?',
  'How many rows before and after?',
  'Is the sum still right?',
  'The join itself',
];
// The spec does not say how 'where it goes' is written in the file.
const csvLine = (text) =>
  expect.stringMatching(
    new RegExp(
      `^${text
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace('PLACE', '(?:|WHERE|In WHERE|"In WHERE, after the join")')}$`,
    ),
  );

const tool = toolFor(sheet, {
  id: 'join-checker',
  titleLabel: 'Name of the join',
  status: 'Name both tables',
  statuses: [
    'Name both tables',
    'Say what one row is',
    'Add a link',
    'Name both columns',
    'Say if it can repeat',
    'Say if it can be empty',
    'Fix the sum',
    'Fix the filter',
    'The sum counts twice',
    'The filter drops rows',
    'Rows repeat both ways',
    'Empty links never match',
    'Ready',
  ],
  table: 'links',
  label: 'Column in the first table',
  other: { part: 'b', value: 'order_id' },
  good: { title: CUSTOMERS.title, text: CUSTOMERS_TEXT },
  csv: {
    name: 'joins.csv',
    header:
      'join,database,first table,one row of the first is,same link twice in the first,second table,one row of the second is,same link twice in the second,kind of join,column to add up,filter,where it goes,keep it because,row,column in the first table,column in the second table,empty in the first,empty in the second,rows,found,missing,join number',
    items: [
      {
        ...ORDERS,
        leftRow: 'One order, paid',
        rightTwice: 'yes',
        sum: 'a.total',
        rows: [
          { ...LINK, aEmpty: 'yes' },
          { a: '007', b: 'shop', aEmpty: 'no' },
        ],
      },
    ],
    lines: [
      'Nothing in it,PostgreSQL,,,,,,,Left join,,,PLACE,,,,,,,,,Name both tables,1',
      'Shop,PostgreSQL,orders,"One order, paid",No,payments,One payment,Yes,Left join,a.total,,PLACE,,1,id,order_id,Yes,No,Rows of orders can repeat.,The sum counts twice; Empty links never match,Say if it can be empty,2',
      'Shop,PostgreSQL,orders,"One order, paid",No,payments,One payment,Yes,Left join,a.total,,PLACE,,2,\'007,shop,No,,Rows of orders can repeat.,The sum counts twice; Empty links never match,Say if it can be empty,2',
    ].map(csvLine),
  },
  skill: 'check-join',
  mustSay: [
    'Ask what one row is in each table before you write any SQL',
    'Never guess whether a link can repeat or be empty',
    'Before you add up a column, tell me if rows can repeat',
  ],
  // The example under "Exports" in the spec.
  example: { title: CUSTOMERS.title, detail: '1 link.' },
  stops: [
    'Database',
    'First table',
    'One row is',
    'Can two rows have the same link?',
    'Second table',
    'One row is',
    'Can two rows have the same link?',
    'Kind of join',
    'Column in the first table, link 1',
    'Column in the second table, link 1',
    'Empty in the first?, link 1',
    'Empty in the second?, link 1',
    'Delete link 1',
    'Add a link',
    'Add several at once',
    'Column to add up',
    'Filter',
    'Where it goes',
    // It can scroll, so the keyboard has to reach it.
    'What happens to the rows',
    'What happens to the rows, scrolls',
    'What was found',
    'Keep it because',
    'SQL to prove it',
    'Copy all SQL',
    // Each query has its button, and a box that can scroll.
    ...QUERIES.flatMap((name) => [expect.stringMatching(/^Copy\b/), name]),
  ],
  heading: 'What does this join do to your rows?',
  text: 'Name two tables and what links them. The tool says which rows repeat, which disappear and which stay the same, and gives you the SQL to prove it.',
  samples: 14,
});
const { check } = tool;

test('AC-1: the first join is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new join goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted join comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new link is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted link comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a join with 5 links is full, and says so', ({ page }) =>
  check.full(page));

const REASON = 'We only look at one day';
const PAID = "b.status = 'paid'";
const NOTHING =
  'No problems found. Run the SQL below to check that your answers are right.';
const SAME = 'Rows of orders stay the same: each one appears once.';
const RUN_THEM =
  'Run these in your own database. The site never sees your data. The SQL for SQL Server has not been tested on a real database.';

// The join called "Mine", which is Ready but for these parts.
const startJoin = (page, parts = {}, links = [LINK]) =>
  tool.start(page, [{ ...ORDERS, title: 'Mine', ...parts, rows: links }]);
async function type(page, name, text) {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
}
const choose = (page, name, label) =>
  choice(page, name).selectOption({ label });
// Each of these is there for both tables. table: 0 is the first.
const oneRow = (page, table) => field(page, 'One row is').nth(table);
const twice = (page, table) =>
  choice(page, 'Can two rows have the same link?').nth(table);
const canBeEmpty = (page, table) =>
  choice(page, `Empty in the ${table === 0 ? 'first' : 'second'}?, link 1`);

const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
async function expectStatus(page, words) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${words}`]);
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

const part = (page, name) => page.getByRole('region', { name, exact: true });
const whatHappens = (page) => part(page, 'What happens to the rows');
const whatWasFound = (page) => part(page, 'What was found');
const inPart = (region, words) => region.getByText(words, { exact: true });
// The rows of "What happens to the rows": [[what, what happens], ...].
const expectRows = (page, rows) =>
  expect
    .poll(() =>
      whatHappens(page)
        .locator('tbody tr')
        .evaluateAll((all) =>
          all.map((row) =>
            [...row.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim(),
            ),
          ),
        ),
    )
    .toEqual(rows);

test('AC-11: a table name with an open quote says why', async ({ page }) => {
  await startJoin(page, { left: '"orders' });
  await expectCallout(
    page,
    "The name of the first table can't be used: the name has an open quote.",
  );
  await expectStatus(page, 'Name both tables');
  await pressCallout(page, 'Go to the first table');
  await expect(field(page, 'First table')).toBeFocused();
  await type(page, 'First table', 'orders');
  await expectReady(page);

  await type(page, 'Second table', '');
  await expectCallout(page, 'Which table do you join to the first one?');
  await pressCallout(page, 'Go to the second table');
  await expect(field(page, 'Second table')).toBeFocused();
});

test('AC-12: it has to say what one row is', async ({ page }) => {
  await startJoin(page, { leftRow: '', rightRow: '  ' });
  await expectCallout(page, 'What is one row in "orders"?');
  await expectStatus(page, 'Say what one row is');
  await pressCallout(page, 'Go to the first table');
  await expect(oneRow(page, 0)).toBeFocused();
  await oneRow(page, 0).fill('One order');
  await expectCallout(page, 'What is one row in "payments"?');
  await expectStatus(page, 'Say what one row is');
  await pressCallout(page, 'Go to the second table');
  await expect(oneRow(page, 1)).toBeFocused();
  await oneRow(page, 1).fill('One payment');
  await expectReady(page);
});

test('AC-13: it asks whether a link can repeat and can be empty', async ({
  page,
}) => {
  await startJoin(page, { leftTwice: '', rightTwice: '' }, [
    { a: 'id', b: 'order_id' },
  ]);
  for (const [box, message, words, button] of [
    [
      twice(page, 0),
      `Can two rows of "orders" have the same link? If you're not sure, run the SQL below.`,
      'Say if it can repeat',
      'Go to the first table',
    ],
    [
      twice(page, 1),
      `Can two rows of "payments" have the same link? If you're not sure, run the SQL below.`,
      'Say if it can repeat',
      'Go to the second table',
    ],
    [
      canBeEmpty(page, 0),
      `Can the link be empty in "orders"? If you're not sure, run the SQL below.`,
      'Say if it can be empty',
      'Go to link 1',
    ],
    [
      canBeEmpty(page, 1),
      `Can the link be empty in "payments"? If you're not sure, run the SQL below.`,
      'Say if it can be empty',
      'Go to link 1',
    ],
  ]) {
    await expectCallout(page, message);
    await expectStatus(page, words);
    await expect(box.locator('option')).toHaveText(['Choose', 'No', 'Yes']);
    await pressCallout(page, button);
    await expect(box).toBeFocused();
    await box.selectOption({ label: 'No' });
  }
  await expectReady(page);
});

test('AC-15: rows of the first table repeat when the second has the link twice', async ({
  page,
}) => {
  await startJoin(page, { rightTwice: 'yes' });
  await expect(
    inPart(whatHappens(page), 'Rows of orders can repeat.'),
  ).toBeVisible();
  await expectRows(page, [
    ['Rows of orders with one match', 'Stay the same'],
    ['Rows of orders with more than one match', 'Repeat, once for each match'],
    ['Rows of orders without a match', 'Stay, with nothing from payments'],
    ['Rows of payments without a match', 'Disappear'],
  ]);
  await twice(page, 0).selectOption({ label: 'Yes' });
  await twice(page, 1).selectOption({ label: 'No' });
  await expect(inPart(whatHappens(page), SAME)).toBeVisible();
  await expectRows(page, [
    ['Rows of orders with one match', 'Stay the same'],
    ['Rows of orders without a match', 'Stay, with nothing from payments'],
    ['Rows of payments without a match', 'Disappear'],
    [
      'Rows of payments with more than one match',
      'Repeat, once for each match',
    ],
  ]);
});

test('AC-16, AC-17: a left join keeps rows without a match, and an inner join does not', async ({
  page,
}) => {
  await startJoin(page);
  await expect(choice(page, 'Kind of join').locator('option')).toHaveText([
    'Left join: keep every row of the first table',
    'Inner join: keep only rows with a match',
  ]);
  await expect(inPart(whatHappens(page), SAME)).toBeVisible();
  await expectRows(page, [
    ['Rows of orders with one match', 'Stay the same'],
    ['Rows of orders without a match', 'Stay, with nothing from payments'],
    ['Rows of payments without a match', 'Disappear'],
  ]);
  await choose(page, 'Kind of join', 'Inner join: keep only rows with a match');
  await expect(
    inPart(whatHappens(page), 'Rows of orders can disappear.'),
  ).toBeVisible();
  await expectRows(page, [
    ['Rows of orders with one match', 'Stay the same'],
    ['Rows of orders without a match', 'Disappear'],
    ['Rows of payments without a match', 'Disappear'],
  ]);
});

test('AC-18: a sum of rows that repeat counts twice', async ({ page }) => {
  await startJoin(page, { rightTwice: 'yes', sum: 'a.total' });
  await expectCallout(
    page,
    'A row of "orders" appears once for each match in "payments", so a.total is added up more than once. Can you get the other table down to one row for each link first, and then join?',
  );
  await expectStatus(page, 'The sum counts twice');
  await expect(
    inPart(
      whatWasFound(page),
      'a.total is added up once for each match, so the total is too high. Add up payments first, so there is one row for each link, and then join.',
    ),
  ).toBeVisible();
  await pressCallout(page, 'Go to the sum');
  await expect(field(page, 'Column to add up')).toBeFocused();
  await type(page, 'Column to add up', 'b.amount');
  await expectReady(page);
  await type(page, 'Column to add up', 'amount');
  await expectCallout(
    page,
    'Put a. or b. in front of the column to add up, such as a.amount or b.amount.',
  );
  await expectStatus(page, 'Fix the sum');
});

test('AC-19: a filter in WHERE undoes a left join, and in ON it does not', async ({
  page,
}) => {
  await startJoin(page, { filter: PAID });
  await expect(choice(page, 'Where it goes').locator('option')).toHaveText([
    'In WHERE, after the join',
    'In ON, as part of the join',
  ]);
  await expectCallout(
    page,
    'The filter on "payments" also drops the rows of "orders" without a match. Did you want to keep those?',
  );
  await expectStatus(page, 'The filter drops rows');
  await expect(
    inPart(
      whatWasFound(page),
      'The filter is in WHERE, so rows of orders without a match disappear. Put it in ON to keep them.',
    ),
  ).toBeVisible();
  await expectRows(page, [
    ['Rows of orders with one match', 'Stay the same'],
    ['Rows of orders without a match', 'Disappear, because of the filter'],
    ['Rows of payments without a match', 'Disappear'],
    ["Rows that don't fit the filter", 'Disappear, because of the filter'],
  ]);
  await pressCallout(page, 'Go to the filter');
  await expect(field(page, 'Filter')).toBeFocused();

  await choose(page, 'Where it goes', 'In ON, as part of the join');
  await expectReady(page);
  await choose(page, 'Where it goes', 'In WHERE, after the join');
  await expectStatus(page, 'The filter drops rows');
  await type(page, 'Filter', 'b.status is null');
  await expectReady(page);
});

test('AC-20: a filter has to say which table it is about', async ({ page }) => {
  await startJoin(page, { filter: "status = 'paid'" });
  await expectCallout(
    page,
    'Put a. or b. in front of each column in the filter, so it is clear which table it comes from.',
  );
  await expectStatus(page, 'Fix the filter');
  await pressCallout(page, 'Go to the filter');
  await expect(field(page, 'Filter')).toBeFocused();
  await type(page, 'Filter', "a.status = 'open'; select 1");
  await expectCallout(page, 'Take any ; and comments out of the filter.');
  await expectStatus(page, 'Fix the filter');
  await type(page, 'Filter', "a.status = 'open'");
  await expectReady(page);
});

test('AC-21: a link that is there twice in both tables is named', async ({
  page,
}) => {
  await startJoin(page, { leftTwice: 'yes', rightTwice: 'yes' });
  await expectCallout(
    page,
    'The same link can appear more than once in both tables. Two rows that match three rows become six. Is there another column that links them?',
  );
  await expectStatus(page, 'Rows repeat both ways');
  await expect(
    inPart(
      whatWasFound(page),
      'The same link can appear more than once in both tables. Two rows that match three rows become six.',
    ),
  ).toBeVisible();
  await pressCallout(page, 'Go to link 1');
  await expect(part(page, 'The links').locator(':focus')).toHaveCount(1);
});

test('AC-22: an empty link in the first table loses rows, and in the second only in an inner join', async ({
  page,
}) => {
  await startJoin(page, {}, [{ ...LINK, aEmpty: 'yes' }]);
  await expectCallout(
    page,
    'Rows of "orders" with an empty link never match. Is that fine? If so, say why under "Keep it because".',
  );
  await expectStatus(page, 'Empty links never match');
  await expect(
    inPart(
      whatWasFound(page),
      'Rows of orders with an empty link never match.',
    ),
  ).toBeVisible();
  await expect(whatHappens(page)).toContainText(
    'Rows of orders with an empty link',
  );
  await pressCallout(page, 'Go to link 1');
  await expect(canBeEmpty(page, 0)).toBeFocused();

  await canBeEmpty(page, 0).selectOption({ label: 'No' });
  await canBeEmpty(page, 1).selectOption({ label: 'Yes' });
  await expectReady(page);
  await choose(page, 'Kind of join', 'Inner join: keep only rows with a match');
  await expectCallout(
    page,
    'Rows of "payments" with an empty link never match. Is that fine? If so, say why under "Keep it because".',
  );
  await expectStatus(page, 'Empty links never match');
});

test('AC-23: a reason closes every finding, and they still show', async ({
  page,
}) => {
  const lines = [
    'The filter is in WHERE, so rows of orders without a match disappear. Put it in ON to keep them.',
    'Rows of orders with an empty link never match.',
  ];
  await startJoin(page, { filter: PAID }, [{ ...LINK, aEmpty: 'yes' }]);
  await expectCounts(page, ['1 link', '2 to look at', '0 kept']);
  await type(page, 'Keep it because', '   ');
  await expectCounts(page, ['1 link', '2 to look at', '0 kept']);
  await expectStatus(page, 'The filter drops rows');

  await type(page, 'Keep it because', REASON);
  await expectCounts(page, ['1 link', '0 to look at', '2 kept']);
  await expectReady(page);
  for (const line of [...lines, `Kept: ${REASON}`]) {
    await expect(inPart(whatWasFound(page), line)).toBeVisible();
  }
});

test('R14: when nothing is found it says so, and nothing shows before that', async ({
  page,
}) => {
  await startJoin(page, { leftRow: '' });
  await expect(oneRow(page, 0)).toBeVisible();
  await expect(whatWasFound(page)).toHaveCount(0);
  await oneRow(page, 0).fill('One order');
  await expect(inPart(whatWasFound(page), NOTHING)).toBeVisible();
  await expectCounts(page, ['1 link', '0 to look at', '0 kept']);
});

const sqlPart = (page) => part(page, 'SQL to prove it');
const queryBox = (page, name) => part(page, name);

test('AC-14: every query uses both columns of two links', async ({ page }) => {
  await startJoin(page, { sum: 'a.total' }, [
    { ...LINK, a: 'shop', b: 'shop_id' },
    { ...LINK, a: 'item', b: 'item_id' },
  ]);
  for (const name of QUERIES) {
    const isSecond = name === QUERIES[0];
    for (const column of isSecond ? ['shop_id', 'item_id'] : ['shop', 'item']) {
      await expect(queryBox(page, name)).toContainText(
        new RegExp(`\\b${column}\\b`),
      );
    }
  }
});

// The numbers themselves are checked on a real PostgreSQL in sql.test.js.
test('AC-24, AC-25, AC-26: a query is copied, and so are all of them', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startJoin(page, { rightTwice: 'yes', sum: 'b.amount' });
  const buttons = sqlPart(page).getByRole('button', { name: /^Copy(?! all)/ });
  await expect(buttons).toHaveCount(QUERIES.length);
  const copyWith = async (button) => {
    await page.evaluate(() => navigator.clipboard.writeText(''));
    await button.click();
    await expect(status(page)).toContainText('Copied.');
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .not.toBe('');
    const text = await page.evaluate(() => navigator.clipboard.readText());
    return text.replaceAll('\r\n', '\n').trim();
  };
  const shown = [];
  for (const [index, name] of QUERIES.entries()) {
    shown.push((await queryBox(page, name).textContent()).trim());
    expect(shown[index]).toContain('SELECT');
    expect(await copyWith(buttons.nth(index))).toBe(shown[index]);
  }
  const all = await copyWith(
    page.getByRole('button', { name: 'Copy all SQL', exact: true }),
  );
  for (const [index, name] of QUERIES.entries()) {
    expect(all).toContain(`-- ${name}\n`);
    expect(all).toContain(shown[index]);
  }
  expect(all).toContain('-- Should give some rows, because you said yes.\n');
  expect(all).toContain('-- Should give no rows, because you said no.\n');
});

test('AC-27: names get the quotes of the database, with a line about what was tried', async ({
  page,
}) => {
  await startJoin(page, { left: 'order' });
  await expect(choice(page, 'Database').locator('option')).toHaveText([
    'PostgreSQL',
    'SQL Server',
    'MySQL',
  ]);
  for (const [database, name] of [
    ['PostgreSQL', '"order"'],
    ['SQL Server', '[order]'],
    ['MySQL', '`order`'],
  ]) {
    await choose(page, 'Database', database);
    await expect(queryBox(page, 'The join itself')).toContainText(name);
    await expect(inPart(sqlPart(page), RUN_THEM)).toBeVisible();
  }
});

test('AC-28: the first queries help to find the answers, and the rest wait for them', async ({
  page,
}) => {
  await startJoin(page);
  await expect(queryBox(page, 'The join itself')).toBeVisible();
  // Only with a column to add up.
  await expect(queryBox(page, 'Is the sum still right?')).toHaveCount(0);

  await twice(page, 0).selectOption({ label: 'Choose' });
  const find = queryBox(
    page,
    'Can two rows have the same link in the first table?',
  );
  await expect(find).toBeVisible();
  await expect(
    page.getByText(
      'If it gives rows, choose Yes. If it gives none, choose No.',
    ),
  ).toBeVisible();
  await expect(queryBox(page, 'The join itself')).toHaveCount(0);

  await type(page, 'First table', '');
  for (const name of QUERIES) {
    await expect(queryBox(page, name)).toHaveCount(0);
  }
  await expect(
    page.getByText(/\bSELECT\b/).filter({ visible: true }),
  ).toHaveCount(0);
});

test('AC-29: a refresh keeps the work and the open join', ({ page }) =>
  check.refresh(page));

test('AC-30: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-31: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-32: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-33: a ready join is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-34: the CSV has a row for each link', ({ page }) => check.csv(page));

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

test('AC-47: Undo of an import goes away once an imported join is changed', ({
  page,
}) => check.undoGone(page));

test('AC-48: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-49: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-50: the instructions pasted into Import give one ready join', ({
  page,
}) => check.skillExample(page));

test('AC-51: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-52: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-53: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-54: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-55: a join is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-56: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-57: the samples show every status', ({ page }) => check.samples(page));

test('AC-58: changing a sample leaves my own joins alone', ({ page }) =>
  check.ownApart(page));

test('AC-54: the dropdowns can be used by keyboard', async ({ page }) => {
  await startJoin(page, { leftTwice: '' }, [{ ...LINK, bEmpty: '' }]);
  for (const box of [twice(page, 0), canBeEmpty(page, 1)]) {
    await box.focus();
    await typeChoice(page, 'No');
    await page.keyboard.press('Tab');
    await expect(box.locator('option:checked')).toHaveText('No');
  }
  await expectReady(page);
});

test('AC-56: long names in the results do not widen the page', async ({
  page,
}) => {
  const long = 'x'.repeat(120);
  await startJoin(
    page,
    {
      left: long,
      right: 'y'.repeat(120),
      rightTwice: 'yes',
      // 2 + 118 = 120, and 4 + 296 = 300.
      sum: `a.${'z'.repeat(118)}`,
      filter: `b.x=${'9'.repeat(296)}`,
      keep: 'x'.repeat(200),
    },
    [{ ...LINK, a: long, b: long }],
  );
  await expect(whatWasFound(page)).toContainText(`Kept: ${'x'.repeat(200)}`);
  await expect(whatHappens(page)).toContainText(long);
  await expect(queryBox(page, 'The join itself')).toContainText(long);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

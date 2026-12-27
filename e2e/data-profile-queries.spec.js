import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { expectItems, showItems } from './frame.js';
import { expect, test } from './test.js';
import {
  expectMenu,
  expectPageEnd,
  expectTabOrder,
  GREEN,
  goToTop,
  headerStops,
  itemStops,
  readFocus,
  unfoldRows,
} from './keyboard.js';
import { readFields } from './reveal.js';

// Every criterion in specs/data-profile-queries.md has a test here.

const TOOL = '/tools/data-profile-queries';
const isPhone = (page) => page.viewportSize().width < 700;
// Without room beside the page the list is out of sight. What is in it counts too.
const list = (page) =>
  page.getByRole('list', { name: 'Your tables', includeHidden: true });
const items = (page) => list(page).getByRole('button', { includeHidden: true });
const field = (page, name) => page.getByRole('textbox', { name, exact: true });
const titleField = (page) => field(page, 'Table title');
const nameField = (page) => field(page, 'Name in the database');
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();
const choose = (page, name, words) =>
  page.getByRole('combobox', { name, exact: true }).selectOption(words);

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) await press(page, 'Back to your tables');
  else await showItems(page);
  await expect(list(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto(TOOL);
  await press(page, 'Start your first table');
  await expect(titleField(page)).toBeVisible();
});

test('AC-1: the first table is created, selected and open', async ({
  page,
}) => {
  await expect(titleField(page)).toHaveValue('Untitled table');
  // On a phone focus lands on the editor, so its keyboard does not pop up.
  await expect(
    isPhone(page)
      ? page.getByRole('region', { name: 'Editor' })
      : titleField(page),
  ).toBeFocused();
  await showList(page);
  await expect(items(page)).toHaveText(['Untitled tableName the table']);
  await expect(items(page)).toHaveAttribute('aria-current', 'true');
});

test('AC-2: the title follows the name until I type my own', async ({
  page,
}) => {
  await page.getByText('Name in the database', { exact: true }).click();
  await expect(nameField(page)).toBeFocused();
  await nameField(page).pressSequentially('sales.orders');
  await expect(titleField(page)).toHaveValue('sales.orders');
  await titleField(page).fill('sales');
  await nameField(page).fill('');
  // Halfway, the name is the same as the title.
  await nameField(page).pressSequentially('sales.lines');
  await expect(titleField(page)).toHaveValue('sales');
  await titleField(page).fill('');
  await titleField(page).press('Enter');
  await expect(titleField(page)).toHaveValue('sales.lines');
});

test('AC-3: a title stops at 80 characters', async ({ page }) => {
  const full = 'x'.repeat(80);
  await titleField(page).fill(full);
  await titleField(page).press('End');
  await titleField(page).pressSequentially('y');
  await expect(titleField(page)).toHaveValue(full);
});

test('Escape in the name puts back the name and the title', async ({
  page,
}) => {
  await nameField(page).fill('orders');
  await nameField(page).blur();
  await nameField(page).fill('something else');
  await nameField(page).press('Escape');
  await expect(nameField(page)).toHaveValue('orders');
  await expect(titleField(page)).toHaveValue('orders');
});

test('a new table goes on top, for the database used last', async ({
  page,
}) => {
  const database = page.getByRole('combobox', { name: 'Database' });
  await expect(database).toHaveValue('postgresql');
  await nameField(page).fill('first');
  await choose(page, 'Database', 'MySQL');
  await showList(page);
  await press(page, 'New table');
  await expect(database).toHaveValue('mysql');
  await nameField(page).fill('second');
  await showList(page);
  await expect(items(page)).toHaveText([/^second/, /^first/]);
  await items(page).last().click();
  await expect(nameField(page)).toHaveValue('first');
});

const table = (page, name) => page.getByRole('table', { name, exact: true });
const cell = (page, label, row) => field(page, `${label}, column ${row}`);
const undo = (page) => page.getByRole('button', { name: 'Undo', exact: true });
const status = (page) => page.getByRole('status');
const alert = (page) => page.getByRole('alert');

// Every column, as the text of its six fields.
const columns = (page) =>
  readFields(table(page, 'Columns'), [
    'Column',
    'Type',
    'Needed',
    'Allowed values',
    'Found in',
    'Not checked because',
  ]);
const names = async (page) => (await columns(page)).map(([name]) => name);

// Adds a column at the end, by the buttons a visitor has. parts are its other
// fields, in words.
async function add(page, name, parts = {}) {
  await page
    .getByRole('region', { name: 'Columns' })
    .getByRole('button', { name: 'Add a column', exact: true })
    .click();
  const row = await table(page, 'Columns').locator('[data-row]').count();
  await expect(cell(page, 'Column', row)).toBeFocused();
  if (name) await cell(page, 'Column', row).fill(name);
  const { Type, Needed, ...texts } = parts;
  if (Type) await choose(page, `Type, column ${row}`, Type);
  if (Needed) await choose(page, `Needed, column ${row}`, Needed);
  for (const [label, text] of Object.entries(texts)) {
    await cell(page, label, row).fill(text);
  }
}

async function paste(page, text) {
  await press(page, 'Add several at once');
  const box = field(page, 'Paste columns, one per line');
  await expect(box).toBeFocused();
  await box.fill(text);
  await press(page, 'Add these columns');
  return box;
}

test('AC-4: a new column is Text and Optional, ready for its name', async ({
  page,
}) => {
  await add(page, 'order_id');
  await add(page);
  expect(await columns(page)).toEqual([
    ['order_id', 'Text', 'Optional', '', '', ''],
    ['', 'Text', 'Optional', '', '', ''],
  ]);
  await cell(page, 'Column', 2).press('Enter');
  await expect(cell(page, 'Allowed values', 2)).toBeFocused();
});

test('the prompt for allowed values fits the type', async ({ page }) => {
  await add(page, 'total', { Type: 'Number' });
  const allowed = cell(page, 'Allowed values', 1);
  await expect(allowed).toHaveAttribute('placeholder', 'such as 0 to 100');
  await allowed.fill('0 to 9');
  await choose(page, 'Type, column 1', 'Yes or no');
  // What was typed stays.
  await expect(allowed).toHaveValue('0 to 9');
  await allowed.fill('');
  // It goes once I leave it.
  await cell(page, 'Column', 1).focus();
  await expect(allowed).toHaveCount(0);
});

test('AC-5: rows copied from a spreadsheet keep all six cells', async ({
  page,
}) => {
  await paste(
    page,
    'total\tNumber\tRequired\t0 to 100\torders.total\tNo\r\nstatus\tvarchar(9)\tkey\t"new,\npaid"\r\n',
  );
  expect(await columns(page)).toEqual([
    ['total', 'Number', 'Required', '0 to 100', 'orders.total', 'No'],
    ['status', 'Text', 'Key', 'new, paid', '', ''],
  ]);
  await expect(
    page.getByRole('button', { name: 'Add several at once' }),
  ).toBeFocused();
});

test('AC-6: a CREATE TABLE statement gives its columns and name', async ({
  page,
}) => {
  await paste(
    page,
    'CREATE TABLE sales.orders (\n  order_id integer PRIMARY KEY,\n  placed_at timestamp NOT NULL,\n  total decimal(10, 2)\n);',
  );
  expect(await columns(page)).toEqual([
    ['order_id', 'Number', 'Key', '', '', ''],
    ['placed_at', 'Date and time', 'Required', '', '', ''],
    ['total', 'Number', 'Optional', '', '', ''],
  ]);
  await expect(nameField(page)).toHaveValue('sales.orders');
  await undo(page).click();
  await expect(nameField(page)).toHaveValue('');
  await expect(titleField(page)).toHaveValue('Untitled table');
});

test('AC-7: a PRIMARY KEY line makes both columns Key', async ({ page }) => {
  await paste(
    page,
    'CREATE TABLE lines (\n  order_id integer,\n  line integer,\n  PRIMARY KEY (order_id, line)\n)',
  );
  expect((await columns(page)).map((one) => one.slice(0, 3))).toEqual([
    ['order_id', 'Number', 'Key'],
    ['line', 'Number', 'Key'],
  ]);
});

test('AC-8: a type the tool does not know becomes Other', async ({ page }) => {
  await paste(page, 'CREATE TABLE a (\n  id int,\n  spot sphere\n)');
  expect((await columns(page))[1][1]).toBe('Other');
  await expect(status(page)).toContainText('spot (sphere) became Other.');
});

test('AC-9: one line that cannot be used adds nothing', async ({ page }) => {
  await add(page, 'ID');
  const text = 'new_one\nid';
  const box = await paste(page, text);
  await expect(alert(page)).toHaveText(
    'Line 2: id is already in the list. Nothing was added.',
  );
  await expect(box).toBeFocused();
  await expect(box).toHaveValue(text);
  expect(await names(page)).toEqual(['ID']);
  await press(page, 'Cancel');
  await expect(box).toHaveCount(0);
});

test('AC-10: Undo takes back everything that was pasted', async ({ page }) => {
  await add(page, 'mine');
  await paste(page, 'a\nb\nc\nd\ne');
  await expect(status(page)).toContainText('Added 5 columns.');
  await undo(page).click();
  expect(await names(page)).toEqual(['mine']);
});

test('AC-11: Undo of a paste ends when one of its columns changes', async ({
  page,
}) => {
  await add(page, 'mine');
  await paste(page, 'a\nb\nc\nd\ne');
  await cell(page, 'Column', 1).fill('changed');
  await expect(undo(page)).toBeVisible();
  await choose(page, 'Type, column 3', 'Number');
  await expect(undo(page)).toHaveCount(0);
  expect(await names(page)).toHaveLength(6);
});

test('Undo of a paste ends when I change the name it gave', async ({
  page,
}) => {
  await paste(page, 'CREATE TABLE a (id int)');
  await expect(undo(page)).toBeVisible();
  await nameField(page).fill('b');
  await expect(undo(page)).toHaveCount(0);
});

test('Undo of a paste keeps a name that I gave the table after it', async ({
  page,
}) => {
  await paste(page, 'a\nb');
  await nameField(page).fill('orders');
  await undo(page).click();
  await expect(nameField(page)).toHaveValue('orders');
  expect(await names(page)).toEqual([]);
});

test('AC-12: a deleted column comes back in its place', async ({ page }) => {
  await paste(page, 'a\nb\tNumber\tRequired\t0 to 9\tx.y\tBecause\nc');
  const before = await columns(page);
  await press(page, 'Delete column 2');
  expect(await names(page)).toEqual(['a', 'c']);
  await undo(page).click();
  expect(await columns(page)).toEqual(before);
});

test('a full table takes no more columns, and says why', async ({ page }) => {
  await paste(page, Array.from({ length: 200 }, (_, i) => `c${i}`).join('\n'));
  const button = page.getByRole('button', { name: 'Add a column' });
  await expect(button).toBeDisabled();
  await expect(
    page.getByText(/^This table is full\. The limit is 200 columns\./),
  ).toBeVisible();
  await press(page, 'Delete column 200');
  await expect(button).toBeEnabled();
});

test('the page never scrolls sideways with columns in it', async ({ page }) => {
  await nameField(page).fill('orders');
  await paste(page, `id\tNumber\tKey\n${'x'.repeat(128)}\tNumber\nshort`);
  await expect(page.getByRole('button', { name: /^Go to xxx/ })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
});

const callout = (page) => page.getByRole('region', { name: 'What is missing' });
const checks = (page) =>
  page
    .getByRole('region', { name: 'Checks' })
    .getByRole('listitem')
    .locator('span')
    .allTextContents();
const counts = (page) =>
  page.getByRole('list', { name: 'Counts' }).getByRole('listitem');
const sql = (page, name) => page.getByRole('region', { name, exact: true });
const OVERVIEW = 'See what is in the table';
const COUNTS = 'Count what is wrong';
const KEY = { Type: 'Number', Needed: 'Key' };

async function expectStatus(page, words) {
  await showList(page);
  await expect(items(page)).toHaveText([new RegExp(`${words}$`)]);
}

// Reads the callout, and presses its button.
async function follow(page, message, action) {
  await expect(callout(page).getByRole('paragraph')).toHaveText(message);
  await callout(page)
    .getByRole('button', { name: action, exact: true })
    .click();
}

test('AC-13: a table without a name in the database is not ready', async ({
  page,
}) => {
  await add(page, 'order_id', KEY);
  await follow(
    page,
    'What is the table called in the database?',
    'Go to the name',
  );
  await expect(nameField(page)).toBeFocused();
  await nameField(page).fill('"orders');
  await expect(callout(page)).toContainText('The name has an open quote.');
  await expectStatus(page, 'Name the table');
});

test.describe('With a name', () => {
  test.beforeEach(({ page }) => nameField(page).fill('orders'));

  test('AC-14: a table without columns says so', async ({ page }) => {
    await follow(page, 'Start with the columns you rely on.', 'Add a column');
    await expect(cell(page, 'Column', 1)).toBeFocused();
    await press(page, 'Delete column 1');
    await expectStatus(page, 'No columns yet');
  });

  test('AC-15: a column without a name is pointed out', async ({ page }) => {
    await add(page, 'order_id', KEY);
    await add(page);
    await follow(page, 'Column 2 has no name yet.', 'Go to column 2');
    await expect(cell(page, 'Column', 2)).toBeFocused();
    await expectStatus(page, 'Finish the columns');
  });

  const isRefused =
    (parts, message) =>
    async ({ page }) => {
      await add(page, 'order_id', KEY);
      await add(page, 'total', parts);
      await follow(page, message, 'Go to total');
      await expect(cell(page, 'Allowed values', 2)).toBeFocused();
      await expectStatus(page, 'Fix a column');
    };

  test(
    'AC-16: a range the wrong way around is refused',
    isRefused(
      { Type: 'Number', 'Allowed values': '100 to 0' },
      'total: the lowest is above the highest.',
    ),
  );

  test(
    'AC-17: a comma inside a number is refused',
    isRefused(
      { Type: 'Number', 'Allowed values': '1,000' },
      'total: type numbers without commas inside them, such as 1000.',
    ),
  );

  test(
    'AC-20: a date that does not exist is refused',
    isRefused(
      { Type: 'Date', 'Allowed values': 'up to 2026-02-30' },
      'total: 2026-02-30 is not a date. Write it like 2026-01-31.',
    ),
  );

  test('AC-18: 1,2,3 is a list of three', async ({ page }) => {
    await add(page, 'line', { Type: 'Number', 'Allowed values': '1,2,3' });
    expect(await checks(page)).toContain('line is one of 3 values');
  });

  test('AC-19: a range on a Text is asked about', async ({ page }) => {
    await add(page, 'order_id', KEY);
    await add(page, 'total', { 'Allowed values': '0 to 100' });
    await follow(
      page,
      'Is total a number or a date? Change its type.',
      'Go to total',
    );
    await expect(
      page.getByRole('combobox', { name: 'Type, column 2' }),
    ).toBeFocused();
    await expectStatus(page, 'Fix a column');
  });

  test('AC-21: "ID" and "id" are the same name', async ({ page }) => {
    await add(page, 'ID', KEY);
    await add(page, 'id', { Needed: 'Required' });
    await expect(callout(page)).toContainText(
      'id: another column has this name.',
    );
    await expectStatus(page, 'Fix a column');
  });

  test('AC-22: a table without a Key is asked for one', async ({ page }) => {
    await add(page, 'status', { Needed: 'Required' });
    await follow(
      page,
      'Which column, or columns together, is never the same in two rows?',
      'Go to the columns',
    );
    await expect(
      page.getByRole('combobox', { name: 'Needed, column 1' }),
    ).toBeFocused();
    await expectStatus(page, 'Nothing makes a row unique');
  });

  test('AC-23: a Required number needs a limit', async ({ page }) => {
    await add(page, 'order_id', KEY);
    await add(page, 'total', { Type: 'Number', Needed: 'Required' });
    await follow(page, 'What value of total would be wrong?', 'Go to total');
    await expect(cell(page, 'Allowed values', 2)).toBeFocused();
    await expectStatus(page, 'No limit on a number or date');
  });

  test('AC-24, AC-25: an Optional text needs a rule, or a reason', async ({
    page,
  }) => {
    await add(page, 'order_id', KEY);
    await add(page, 'notes');
    await expect(callout(page)).toContainText(
      'Nothing checks notes yet. Add a rule, or say why not.',
    );
    await expect(counts(page).last()).toHaveText('1 gap');
    await showList(page);
    await expect(items(page)).toHaveText([/Column with no rule$/]);
    await items(page).click();
    await cell(page, 'Not checked because', 2).fill('Free text');
    await expect(counts(page)).toHaveText([
      '2 columns',
      '3 checks',
      '1 not checked',
      '0 gaps',
    ]);
    await expectStatus(page, 'Ready');
  });

  test('AC-26: a table with a rule for everything is Ready', async ({
    page,
  }) => {
    await add(page, 'order_id', KEY);
    await add(page, 'status', { Needed: 'Required' });
    await add(page, 'total', { Type: 'Number', 'Allowed values': 'from 0' });
    await expect(callout(page)).toHaveCount(0);
    await expectStatus(page, 'Ready');
  });

  test('AC-27: a column with two problems is one gap', async ({ page }) => {
    await add(page, 'order_id', KEY);
    await add(page, 'total', { 'Allowed values': '"a', 'Found in': 'b' });
    await expect(counts(page).last()).toHaveText('1 gap');
  });

  test('AC-28, AC-29: the checks are listed in words, in order', async ({
    page,
  }) => {
    await add(page, 'order_id', { ...KEY, 'Found in': 'orders.id' });
    await add(page, 'line', KEY);
    await add(page, 'status', {
      Needed: 'Required',
      'Allowed values': 'new, paid',
    });
    expect(await checks(page)).toEqual([
      'The table has rows',
      'order_id and line are unique together',
      'order_id is filled',
      'order_id is in orders.id',
      'line is filled',
      'status is filled',
      'status is one of 2 values',
    ]);
  });
});

test.describe('The SQL on screen, run on a real PostgreSQL', () => {
  // One after another, so they share one database.
  test.describe.configure({ mode: 'default' });
  let db;
  test.beforeAll(async () => {
    db = new PGlite();
    await db.waitReady;
  });
  test.afterAll(() => db.close());

  const run = async (page, name) => {
    const text = await sql(page, name).evaluate((box) => box.textContent);
    return (await db.query(text)).rows;
  };
  // { [check]: wrong rows }
  const countWrong = async (page) =>
    Object.fromEntries(
      (await run(page, COUNTS)).map((row) => [
        row.check_name,
        Number(row.wrong_rows),
      ]),
    );

  // Makes the table data in the database, and gives the one on screen its name.
  async function start(page, name, columnTypes, values) {
    await db.exec(`DROP TABLE IF EXISTS ${name}`);
    await db.exec(`CREATE TABLE ${name} (${columnTypes})`);
    if (values) await db.exec(`INSERT INTO ${name} VALUES ${values}`);
    await nameField(page).fill(name);
  }

  test('AC-30: both ends of a range are allowed', async ({ page }) => {
    await start(page, 'a', 'total numeric', '(-1), (0), (100), (101), (NULL)');
    await add(page, 'total', { Type: 'Number', 'Allowed values': '0 to 100' });
    expect(await countWrong(page)).toEqual({
      'The table has rows': 0,
      'total is 0 to 100': 2,
    });
  });

  test('AC-31: the whole last day is allowed', async ({ page }) => {
    await start(
      page,
      'a',
      'at timestamp',
      "('2026-01-31 23:59'), ('2026-02-01 00:00')",
    );
    await add(page, 'at', {
      Type: 'Date and time',
      'Allowed values': 'up to 2026-01-31',
    });
    expect(await countWrong(page)).toMatchObject({
      'at is up to 2026-01-31': 1,
    });
  });

  test('AC-32: nothing, an empty text and spaces are empty', async ({
    page,
  }) => {
    await start(page, 'a', 'word text', "(NULL), (''), ('  '), ('x')");
    await add(page, 'word', { Needed: 'Required' });
    expect(await countWrong(page)).toMatchObject({ 'word is filled': 3 });
  });

  test('AC-33: every row that shares its Key is counted', async ({ page }) => {
    await start(page, 'a', 'id int', '(7), (7), (7), (8), (NULL), (NULL)');
    await add(page, 'id', KEY);
    expect(await countWrong(page)).toEqual({
      'The table has rows': 0,
      'id is unique': 3,
      'id is filled': 2,
    });
  });

  test('AC-34: a table without rows fails only the first check', async ({
    page,
  }) => {
    await start(page, 'a', 'id int, day date');
    await add(page, 'id', KEY);
    await add(page, 'day', { Type: 'Date', 'Allowed values': 'up to today' });
    expect(await countWrong(page)).toEqual({
      'The table has rows': 1,
      'id is unique': 0,
      'id is filled': 0,
      'day is up to today': 0,
    });
  });

  test('AC-35: a customer who is not there is counted once', async ({
    page,
  }) => {
    await start(page, 'customers', 'id int', '(1), (2), (NULL)');
    await start(page, 'orders', 'customer_id int', '(1), (9), (NULL)');
    await add(page, 'customer_id', {
      Type: 'Number',
      'Found in': 'customers.id',
    });
    expect(await countWrong(page)).toMatchObject({
      'customer_id is in customers.id': 1,
    });
  });

  test('AC-36: a manager has to be in the same table', async ({ page }) => {
    await start(
      page,
      'employees',
      'id int, manager_id int',
      '(1, NULL), (2, 1), (3, 77)',
    );
    await add(page, 'manager_id', {
      Type: 'Number',
      'Found in': 'employees.id',
    });
    expect(await countWrong(page)).toMatchObject({
      'manager_id is in employees.id': 1,
    });
  });

  test('AC-38: the overview has a row for each column', async ({ page }) => {
    await start(page, 'a', 'id int, word text', "(1, 'x'), (5, ''), (5, 'x')");
    await add(page, 'id', { Type: 'Number' });
    await add(page, 'word');
    const shared = { all_rows: 3, lowest: null, highest: null };
    expect(await run(page, OVERVIEW)).toEqual([
      {
        ...shared,
        column_number: 1,
        column_name: 'id',
        empty_rows: 0,
        different_values: 2,
        lowest: '1',
        highest: '5',
      },
      {
        ...shared,
        column_number: 2,
        column_name: 'word',
        empty_rows: 1,
        different_values: 1,
      },
    ]);
  });

  test('AC-39: odd names and values reach the database as typed', async ({
    page,
  }) => {
    const name = `"it's; -- */"`;
    const values = [`it's`, 'back\\slash', `'; DROP TABLE a; --`, 'José 日本'];
    await start(page, name, 'word text', "('other')");
    for (const value of values) {
      await db.query(`INSERT INTO ${name} VALUES ($1)`, [value]);
    }
    await titleField(page).fill('Title */ ; --');
    await add(page, 'word', { 'Allowed values': values.join(', ') });
    expect(await countWrong(page)).toEqual({
      'The table has rows': 0,
      'word is one of 4 values': 1,
    });
  });
});

test('the queries show once there is a name and a column', async ({ page }) => {
  const buttons = ['Copy overview query', 'Copy checks query'].map((name) =>
    page.getByRole('button', { name }),
  );
  await expect(buttons[0]).toBeDisabled();
  await nameField(page).fill('orders');
  await expect(buttons[1]).toBeDisabled();
  await expect(page.getByText('The SQL shows here once')).toBeVisible();
  await add(page, 'order_id', KEY);
  for (const button of buttons) await expect(button).toBeEnabled();
  await expect(page.getByText('never connects')).toBeVisible();
  await expect(sql(page, OVERVIEW)).toContainText('FROM orders AS checked');
  await expect(sql(page, COUNTS)).toContainText("'order_id is unique'");
});

async function copied(page, name) {
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await press(page, name);
  await expect(status(page)).toContainText('Copied.');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  return text.replaceAll('\r\n', '\n');
}

test('AC-37: each check copies a query for its own rows', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await nameField(page).fill('orders');
  await add(page, 'order_id', KEY);
  await add(page, 'total', { Type: 'Number', 'Allowed values': 'from 0' });
  await expect(page.getByRole('button', { name: /^Copy query/ })).toHaveCount(
    3,
  );
  const text = await copied(page, 'Copy query, total is from 0');
  expect(text).toContain('SELECT checked.*');
  expect(text).toContain('checked.total < 0');
});

test('AC-40: the names get the quotes of the database', async ({ page }) => {
  await nameField(page).fill('orders');
  for (const name of ['order', 'unit price', '[Total]']) await add(page, name);
  for (const [database, [open, close]] of [
    ['PostgreSQL', '""'],
    ['SQL Server', '[]'],
    ['MySQL', '``'],
  ]) {
    await choose(page, 'Database', database);
    for (const name of ['order', 'unit price', 'Total']) {
      await expect(sql(page, OVERVIEW)).toContainText(
        `checked.${open}${name}${close}`,
      );
    }
  }
  expect(await names(page)).toEqual(['order', 'unit price', '[Total]']);
});

test('AC-41: a limit that cannot be read leaves out only its check', async ({
  page,
}) => {
  await nameField(page).fill('orders');
  await add(page, 'total', {
    Type: 'Number',
    Needed: 'Required',
    'Allowed values': '100 to 0',
  });
  expect(await checks(page)).toEqual(['The table has rows', 'total is filled']);
  await expect(sql(page, COUNTS)).toContainText('-- Not ready yet.');
});

test('AC-42: a Key that cannot be used is left out and named', async ({
  page,
}) => {
  await nameField(page).fill('orders');
  await add(page, 'order_id', KEY);
  await add(page, '"line', KEY);
  expect(await checks(page)).toEqual([
    'The table has rows',
    'order_id is filled',
  ]);
  await expect(sql(page, COUNTS)).toContainText('-- Left out: "line');
});

test('the SQL scrolls in its own box, also by keyboard', async ({ page }) => {
  await nameField(page).fill('orders');
  await add(page, 'x'.repeat(100), KEY);
  const box = sql(page, COUNTS);
  await box.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => box.evaluate((one) => one.scrollLeft)).not.toBe(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
});

test('a blocked copy says so, and closes', async ({ page }) => {
  await nameField(page).fill('orders');
  await add(page, 'order_id', KEY);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
  });
  await press(page, 'Copy checks query');
  await expect(alert(page)).toContainText('The query could not be copied.');
  await press(page, 'Close');
  await expect(alert(page)).toHaveCount(0);
});

const SAVED = 'aw:data-profile-queries:v1';
const savedText = (page) =>
  page.evaluate((key) => localStorage.getItem(key), SAVED);
const expectSaved = (page, words) =>
  expect.poll(() => savedText(page)).toContain(words);
const titles = (page) =>
  items(page).evaluateAll((all) =>
    all.map((item) => item.firstElementChild.textContent),
  );

async function newTable(page, title) {
  await showListOnPhone(page);
  await press(page, 'New table');
  await titleField(page).fill(title);
  await titleField(page).press('Enter');
}

// The list, also when it may already be there.
async function showListOnPhone(page) {
  if (isPhone(page) && !(await list(page).isVisible())) await showList(page);
}

async function openTable(page, title) {
  await showListOnPhone(page);
  await items(page).filter({ hasText: title }).first().click();
  await expect(titleField(page)).toHaveValue(title);
}

const FULL = {
  Type: 'Number',
  Needed: 'Required',
  'Allowed values': '0 to 9',
  'Found in': 'a.b',
  'Not checked because': 'Old',
};

test('AC-43: a refresh keeps the work and the open table', async ({ page }) => {
  await titleField(page).fill('Mine');
  await nameField(page).fill('sales.orders');
  await choose(page, 'Database', 'SQL Server');
  await add(page, 'total', FULL);
  const before = await columns(page);
  await newTable(page, 'Second');
  await openTable(page, 'Mine');
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(titleField(page)).toHaveValue('Mine');
  await expect(nameField(page)).toHaveValue('sales.orders');
  await expect(page.getByRole('combobox', { name: 'Database' })).toHaveValue(
    'sqlserver',
  );
  expect(await columns(page)).toEqual(before);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Second', 'Mine']);
  await expect(alert(page)).toHaveCount(0);
});

test('leaving the page at once loses nothing', async ({ page }) => {
  await add(page, 'half_typed');
  await page.reload();
  await expect(cell(page, 'Column', 1)).toHaveValue('half_typed');
});

test('AC-44: a failed save says so and keeps the work', async ({ page }) => {
  // Its own first save, or the message comes while a button is being pressed.
  await expectSaved(page, 'Untitled table');
  await page.evaluate(() => {
    const { setItem } = Storage.prototype;
    window.repair = () => {
      Storage.prototype.setItem = setItem;
    };
    Storage.prototype.setItem = () => {
      throw new DOMException('Refused', 'SecurityError');
    };
  });
  await add(page, 'kept_on_screen');
  await expect(alert(page)).toContainText('Your work could not be saved.');
  await expect(cell(page, 'Column', 1)).toHaveValue('kept_on_screen');
  // In one go, because the tool also tries again by itself.
  await page
    .getByRole('button', { name: 'Try again', exact: true })
    .evaluate((button) => {
      window.repair();
      button.click();
    });
  await expect(alert(page)).toHaveCount(0);
  await expectSaved(page, 'kept_on_screen');
});

test('unreadable work is kept until "Start again"', async ({ page }) => {
  await expectSaved(page, 'Untitled table');
  const bad = '{"tables":[{"id":"a"}],"selectedId":null}';
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAVED, bad],
  );
  await page.reload();
  await expect(alert(page)).toHaveText(
    'Your saved tables could not be read. They have not been changed.',
  );
  await press(page, 'Start your first table');
  await titleField(page).fill('someone new');
  await page.waitForTimeout(600);
  expect(await savedText(page)).toBe(bad);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download the saved file'),
  ]);
  expect(await readFile(await file.path(), 'utf8')).toBe(bad);
  await press(page, 'Start again');
  await expectSaved(page, 'someone new');
});

test('two tabs: either version can be kept', async ({ page }) => {
  await titleField(page).fill('first tab');
  await expectSaved(page, 'first tab');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).click();
  await titleField(other).fill('second tab');
  await expectSaved(other, 'second tab');
  await expect(alert(page)).toHaveText(
    'Your tables were changed in another tab.',
  );
  await paste(page, 'not_saved');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(600);
  expect(await savedText(page)).toContain('second tab');
  await press(page, 'Load the newer tables');
  await expect(titleField(page)).toHaveValue('second tab');
  await expect(undo(page)).toHaveCount(0);
  await titleField(page).fill('third');
  await expectSaved(page, 'third');
  await press(other, 'Keep what is here');
  await expectSaved(other, 'second tab');
});

test('AC-45: a deleted table comes back in its place with its columns', async ({
  page,
}) => {
  await titleField(page).fill('Bottom');
  await newTable(page, 'Middle');
  await add(page, 'total', FULL);
  const before = await columns(page);
  await newTable(page, 'Top');
  await openTable(page, 'Middle');
  await press(page, 'Delete table');
  await expect(status(page)).toContainText('Deleted.');
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Bottom']);
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Middle');
  expect(await columns(page)).toEqual(before);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Middle', 'Bottom']);
});

test('the only table is deleted and brought back by keyboard', async ({
  page,
}) => {
  await titleField(page).fill('Only one');
  await page.getByRole('button', { name: 'Delete table' }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Start your first table' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.keyboard.press('Tab');
  await expect(undo(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Only one');
});

test('after the last table is deleted, a new one keeps its database', async ({
  page,
}) => {
  await choose(page, 'Database', 'MySQL');
  await press(page, 'Delete table');
  await press(page, 'Start your first table');
  await expect(page.getByRole('combobox', { name: 'Database' })).toHaveValue(
    'mysql',
  );
});

test('an open paste box does not take the focus after a delete', async ({
  page,
}) => {
  await titleField(page).fill('Below');
  await press(page, 'Add several at once');
  await newTable(page, 'Above');
  await press(page, 'Delete table');
  await expect(status(page)).toContainText('Deleted.');
  await page.waitForTimeout(200); // Long enough for a box to take it.
  await expect(page.locator('[data-paste]:focus')).toHaveCount(0);
});

test('loading the newer work keeps the Undo of a deleted table', async ({
  page,
}) => {
  await titleField(page).fill('Bottom');
  await newTable(page, 'Top');
  await expectSaved(page, 'Top');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  await expect(
    list(other).or(titleField(other)).filter({ visible: true }).first(),
  ).toBeVisible();
  await press(page, 'Delete table');
  await expect.poll(() => savedText(page)).not.toContain('Top');
  await press(other, 'Load the newer tables');
  await openTable(other, 'Bottom');
  await titleField(other).fill('Newer');
  await expectSaved(other, 'Newer');
  await press(page, 'Load the newer tables');
  await expect(list(page).or(titleField(page)).first()).toBeAttached();
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Top');
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Newer']);
});

test('a copy has the same columns and can be changed on its own', async ({
  page,
}) => {
  await titleField(page).fill('First');
  await add(page, 'one');
  await press(page, 'Duplicate table');
  await expect(titleField(page)).toHaveValue('Copy of First');
  await expect(titleField(page)).toBeFocused();
  await cell(page, 'Column', 1).fill('changed');
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Copy of First', 'First']);
  await items(page).last().click();
  await expect(cell(page, 'Column', 1)).toHaveValue('one');
});

async function download(page, name) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, name),
  ]);
  const text = await readFile(await file.path(), 'utf8');
  return { name: file.suggestedFilename(), text };
}

async function restoreFile(page, text) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Restore backup'),
  ]);
  await chooser.setFiles({
    name: 'backup.json',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(text),
  });
}

test('AC-46: each button copies the query beside it', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await nameField(page).fill('orders');
  await add(page, 'order_id', KEY);
  for (const [button, name] of [
    ['Copy overview query', OVERVIEW],
    ['Copy checks query', COUNTS],
  ]) {
    const shown = await sql(page, name).evaluate((box) => box.textContent);
    expect(await copied(page, button)).toBe(shown);
  }
  expect(await copied(page, 'Copy query, order_id is unique')).toContain(
    'HAVING COUNT(*) > 1',
  );
});

test('AC-47: one SQL file holds both queries, with its accents', async ({
  page,
}) => {
  await expect(
    page.getByRole('button', { name: 'Download SQL' }),
  ).toBeDisabled();
  await nameField(page).fill('ventas.año');
  await add(page, 'José', KEY);
  const { name, text } = await download(page, 'Download SQL');
  expect(name).toBe('ventas.año.sql');
  const shown = [OVERVIEW, COUNTS].map((one) =>
    sql(page, one).evaluate((box) => box.textContent),
  );
  expect(text).toBe(`\uFEFF${(await Promise.all(shown)).join('\n')}`);
  expect(text).toContain("'José is unique'");
});

test('AC-48: the table is copied as Markdown', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await titleField(page).fill('Orders');
  await nameField(page).fill('sales.orders');
  await add(page, 'id', KEY);
  await add(page, 'status', {
    Needed: 'Required',
    'Allowed values': 'new, paid',
  });
  expect(await copied(page, 'Copy as Markdown')).toBe(`## Orders

Table: sales.orders. Database: PostgreSQL.

- **id.** Number. Key.
- **status.** Text. Required. Allowed: new, paid.

| Number | Check |
|---|---|
| 1 | The table has rows |
| 2 | id is unique |
| 3 | id is filled |
| 4 | status is filled |
| 5 | status is one of 2 values |
`);
});

test('AC-49, AC-50: the CSV has every column and keeps awkward text', async ({
  page,
}) => {
  await titleField(page).fill('No columns');
  await newTable(page, 'Awkward');
  await nameField(page).fill('a, "b"');
  await add(page, 'mar2', { 'Allowed values': '=1+1' });
  await add(page, 'day', { Type: 'Date', 'Not checked because': 'LINES' });
  await newTable(page, 'Third');
  await add(page, 'id', KEY);
  await showList(page);
  // Fields hold one line, so a line break comes in with a backup.
  const backup = await download(page, 'Download backup');
  await restoreFile(page, backup.text.replace('LINES', 'one\\ntwo'));
  await press(page, 'Replace my tables');
  await items(page).filter({ hasText: 'Awkward' }).click();
  const { name, text } = await download(page, 'Download CSV');
  expect(name).toBe('data-profile-queries.csv');
  expect(text).toBe(
    [
      '\uFEFFtable,name in the database,database,column,type,needed,allowed values,found in,not checked because,missing,table number',
      'Third,,PostgreSQL,id,Number,Key,,,,Name the table.,1',
      `Awkward,"a, ""b""",PostgreSQL,'mar2,Text,Optional,'=1+1,,,Nothing makes a row unique.,2`,
      `Awkward,"a, ""b""",PostgreSQL,day,Date,Optional,,,"one\ntwo",Nothing makes a row unique.,2`,
      'No columns,,PostgreSQL,,,,,,,Name the table. No columns yet.,3',
      '',
    ].join('\r\n'),
  );
});

test('AC-51: a restore asks first, and cancelling changes nothing', async ({
  page,
}) => {
  await titleField(page).fill('In the backup');
  await add(page, 'total', FULL);
  const before = await columns(page);
  await showList(page);
  const backup = await download(page, 'Download backup');
  expect(backup.name).toMatch(/^tables-backup-\d{4}-\d\d-\d\d\.json$/);
  await items(page).click();
  await titleField(page).fill('Changed');
  await newTable(page, 'Newer');
  await showList(page);
  await restoreFile(page, backup.text);
  await expect(alert(page)).toHaveText(
    'Replace your 2 tables with the one in this backup?',
  );
  await press(page, 'Cancel');
  await expect(alert(page)).toHaveCount(0);
  await expect.poll(() => titles(page)).toEqual(['Newer', 'Changed']);

  await restoreFile(page, backup.text);
  await press(page, 'Replace my tables');
  await expect(status(page)).toContainText('Backup restored.');
  await expect.poll(() => titles(page)).toEqual(['In the backup']);
  await expectSaved(page, 'In the backup');
  await page.reload();
  if (isPhone(page)) await items(page).click();
  await expect(cell(page, 'Column', 1)).toBeVisible();
  expect(await columns(page)).toEqual(before);
});

test('a backup is restored at once from the first screen', async ({ page }) => {
  await titleField(page).fill('Moved');
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await showListOnPhone(page);
  await items(page).click();
  await press(page, 'Delete table');
  await restoreFile(page, text);
  await expect(items(page)).toContainText('Moved');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(alert(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
});

test('AC-52: a file that is not a backup changes nothing', async ({ page }) => {
  await titleField(page).fill('Mine');
  await showList(page);
  const other = await readFile(
    'src/tools/traceability-matrix/sample.json',
    'utf8',
  );
  for (const text of ['not a backup', '{"tables":[{"id":1}]}', other]) {
    await restoreFile(page, text);
    await expect(alert(page)).toHaveText(
      'That file could not be read as a backup. Nothing has changed.',
    );
    await expect.poll(() => titles(page)).toEqual(['Mine']);
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
  }
});

const importPanel = (page) =>
  page.getByRole('region', { name: 'Import tables' });
const canAdd = (page) => page.getByRole('list', { name: 'Can be added' });
const cannotAdd = (page) => page.getByRole('list', { name: 'Cannot be added' });

async function openImport(page) {
  await showListOnPhone(page);
  await press(page, 'Import tables');
  await expect(importPanel(page)).toBeFocused();
}

async function chooseCsv(page, content) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Choose a CSV file'),
  ]);
  await chooser.setFiles({
    name: 'tables.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(content),
  });
}

async function pasteText(page, text) {
  await field(page, 'Or paste text').fill(text);
  await press(page, 'Preview the text');
}

const THREE = 'table,column,type\nOne,a,Text\nTwo,b,Date\nThree,c,Number\n';

// The saved work, without what an import makes new.
const savedTables = async (page) =>
  JSON.parse(await savedText(page)).tables.map((one) => ({
    ...one,
    id: 0,
    updatedAt: 0,
    columns: one.columns.map((column) => ({ ...column, id: 0 })),
  }));

test('AC-53: an exported CSV comes back with nothing lost', async ({
  page,
}) => {
  await titleField(page).fill('Twin');
  await nameField(page).fill('sales."Orders"');
  await choose(page, 'Database', 'MySQL');
  await add(page, '=1+1, "quoted"', { 'Not checked because': 'LINES' });
  await add(page, 'total', FULL);
  await press(page, 'Duplicate table');
  await titleField(page).fill('Twin');
  await newTable(page, 'No columns');
  await showList(page);
  const backup = await download(page, 'Download backup');
  // Fields hold one line, so a line break comes in with a backup.
  await restoreFile(page, backup.text.replaceAll('LINES', 'one\\ntwo'));
  await press(page, 'Replace my tables');
  await expectSaved(page, 'one\\ntwo');
  const before = await savedTables(page);
  expect(before).toHaveLength(3);
  if (isPhone(page)) await items(page).first().click();
  const { text } = await download(page, 'Download CSV');

  await showList(page);
  await restoreFile(page, '{"tables":[],"selectedId":null}');
  await press(page, 'Replace my tables');
  await press(page, 'Import tables');
  await chooseCsv(page, text);
  await press(page, 'Add 3 tables');
  await expect(titleField(page)).toHaveValue('No columns');
  await expect.poll(() => savedTables(page)).toEqual(before);
});

test('AC-54: what Excel would change comes back as typed', async ({ page }) => {
  await titleField(page).fill('Dates');
  await add(page, 'mar2', { Type: 'Date', 'Allowed values': '2026-01-31' });
  await add(page, 'line', { Type: 'Number', 'Allowed values': '1 to 5' });
  await add(page, 'flag', { 'Allowed values': 'true' });
  const before = await columns(page);
  const { text } = await download(page, 'Download CSV');
  for (const typed of ['mar2', '2026-01-31', '1 to 5', 'true']) {
    expect(text).toContain(`,'${typed},`);
  }
  await press(page, 'Delete table');
  await press(page, 'Import tables');
  await chooseCsv(page, text);
  await press(page, 'Add 1 table');
  await expect(titleField(page)).toHaveValue('Dates');
  expect(await columns(page)).toEqual(before);
});

test('AC-55, AC-56: copied Markdown can be pasted in', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await titleField(page).fill('Orders');
  await nameField(page).fill('sales.orders');
  await choose(page, 'Database', 'SQL Server');
  await add(page, 'order_id', KEY);
  await add(page, 'total', {
    ...FULL,
    'Not checked because': 'Allowed: anything. Ends here.',
  });
  await add(page);
  const before = [await columns(page), await checks(page)];
  const copy = await copied(page, 'Copy as Markdown');
  await press(page, 'Delete table');
  await press(page, 'Import tables');
  await pasteText(page, copy);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Orders3 columns. Finish the columns',
  ]);
  await press(page, 'Add 1 table');
  await expect(titleField(page)).toHaveValue('Orders');
  await expect(nameField(page)).toHaveValue('sales.orders');
  expect([await columns(page), await checks(page)]).toEqual(before);
});

test('AC-57, AC-64: an import adds to the end, and Undo takes it all back', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await add(page, 'total', FULL);
  await newTable(page, 'Mine too');
  await expectSaved(page, 'Mine too');
  const before = await savedTables(page);
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 tables');
  await expect(status(page)).toContainText('Added 3 tables.');
  await expect(titleField(page)).toHaveValue('One');
  await showList(page);
  await expect
    .poll(() => titles(page))
    .toEqual(['Mine too', 'Mine', 'One', 'Two', 'Three']);
  await expectSaved(page, 'Three');
  expect((await savedTables(page)).slice(0, 2)).toEqual(before);
  await undo(page).click();
  await expect.poll(() => titles(page)).toEqual(['Mine too', 'Mine']);
  await expect.poll(() => savedTables(page)).toEqual(before);
});

test('AC-58: cancelling adds nothing', async ({ page }) => {
  await titleField(page).fill('Mine');
  await openImport(page);
  await chooseCsv(page, THREE);
  await expect(canAdd(page).getByRole('listitem')).toHaveCount(3);
  await press(page, 'Cancel');
  await expect(importPanel(page)).toHaveCount(0);
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Mine']);
  await expectSaved(page, 'Mine');
  expect(await savedText(page)).not.toContain('Three');
});

test('AC-59: a file that cannot be used says why and adds nothing', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await openImport(page);
  await chooseCsv(page, 'table,column\nOne,a\n');
  await expect(alert(page)).toHaveText(
    'The file has no "type" column. Nothing was added.',
  );
  await chooseCsv(page, 'x'.repeat(1024 * 1024 + 1));
  await expect(alert(page)).toContainText('over the limit of 1 MB');
  await pasteText(page, 'just some words');
  await expect(alert(page)).toContainText('No tables were found.');
  await press(page, 'Cancel');
  await expect.poll(() => titles(page)).toEqual(['Mine']);
});

test('AC-60, AC-61: one with a problem is named, and the good one is offered', async ({
  page,
}) => {
  await openImport(page);
  const long = 'x'.repeat(81);
  await chooseCsv(
    page,
    `table,column,type,database,table number,owner\nTwo,a,Text,MySQL,1\nTwo,b,Text,PostgreSQL,1\n${long},a,Text,,2\nGood,a,Text,,3\n`,
  );
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'TwoRows 2 and 3 have the same table number, but "database" is different.',
    `${long}The title is 81 characters. The limit is 80.`,
  ]);
  await expect(importPanel(page)).toContainText(
    'This column was not used: owner.',
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await press(page, 'Add 1 table');
  await expect(titleField(page)).toHaveValue('Good');
});

test('AC-62: a file saved by Excel, in another order, is read correctly', async ({
  page,
}) => {
  await openImport(page);
  const text =
    'Needed;Type;COLUMN;table\r\nkey;Number;Jos\u00e9;Caf\u00e9\r\n;varchar(9);note;Caf\u00e9\r\n';
  await chooseCsv(page, Buffer.from(text, 'latin1'));
  await press(page, 'Add 1 table');
  await expect(titleField(page)).toHaveValue('Caf\u00e9');
  expect(await columns(page)).toEqual([
    ['Jos\u00e9', 'Number', 'Key', '', '', ''],
    ['note', 'Text', 'Optional', '', '', ''],
  ]);
});

test('AC-63: text under a column with no heading is not lost silently', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(page, 'table,column,,type\nOne,a,lost,Text\n');
  await expect(importPanel(page)).toContainText(
    'There is text under a column with no heading. It will not be imported.',
  );
});

test('AC-65: Undo of an import goes away once an imported table is changed', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  const importThree = async () => {
    await openImport(page);
    await chooseCsv(page, THREE);
    await press(page, 'Add 3 tables');
    await expect(undo(page)).toBeVisible();
  };
  for (const change of [
    () => titleField(page).fill('typed'),
    () => nameField(page).fill('typed'),
    () => choose(page, 'Database', 'MySQL'),
    () => choose(page, 'Type, column 1', 'Other'),
    () => press(page, 'Add several at once'),
  ]) {
    await importThree();
    await change();
    await expect(undo(page)).toHaveCount(0);
  }
  // Changing a table that was there before leaves it.
  await importThree();
  await openTable(page, 'Mine');
  await add(page, 'still_here');
  await undo(page).click();
  await expect(items(page)).toHaveCount(16);
  await expectSaved(page, 'still_here');
});

test('tables can be imported on the first screen, by keyboard alone', async ({
  page,
}) => {
  await press(page, 'Delete table');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('button', { name: 'Import tables' }).focus();
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('## Typed\n- **id.** Number. Key.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Add 1 table' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Typed');
  await undo(page).click();
  await expect(
    page.getByRole('button', { name: 'Start your first table' }),
  ).toBeVisible();
});

test('loading the newer work ends the Undo of an import', async ({ page }) => {
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 tables');
  await expectSaved(page, 'Three');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).first().click();
  await titleField(other).fill('Newer');
  await expectSaved(other, 'Newer');
  await expect(undo(page)).toBeVisible();
  await press(page, 'Load the newer tables');
  await expect(titleField(page)).toHaveValue('Newer');
  await expect(undo(page)).toHaveCount(0);
});

test("a phone's back button leaves the import", async ({ page }) => {
  test.skip(!isPhone(page), 'Wider screens add nothing to go back to');
  await showList(page);
  await openImport(page);
  await page.goBack();
  await expect(importPanel(page)).toHaveCount(0);
  await expectItems(page);
});

const AGENT_ROW = 'Like this tool? Here are the agentic instructions.';
const agentText = (page) =>
  page.getByRole('textbox', { name: 'Agent instructions' });

async function openAgent(page) {
  await expect(agentText(page)).toHaveCount(0);
  await page.getByText(AGENT_ROW).click();
  await expect(agentText(page)).toBeVisible();
}

test('AC-66, AC-67, AC-72: the copy and the skill hold the same text, and none of mine', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await titleField(page).fill('My secret title');
  await add(page, 'secret_column');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  await expect(status(page)).toContainText('Copied.');
  const { name, text } = await download(page, 'Download skill');
  expect(name).toBe('plan-data-checks.zip');
  const file = (
    await readFile('src/tools/data-profile-queries/SKILL.md', 'utf8')
  ).replaceAll('\r\n', '\n');
  expect(text).toContain(file);
  const [, settings, rest] = file.match(/^(---\n.*?\n---\n\n)(.*)$/s);
  expect(settings).toContain('name: plan-data-checks');
  expect(words).toBe(rest);
  await expect(agentText(page)).toHaveValue(rest);
  expect(words + text).not.toContain('secret');
});

test('AC-68: the instructions pasted into Import give one table', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await press(page, 'Delete table');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  await press(page, 'Import tables');
  await pasteText(page, words);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Library loans6 columns. No limit on a number or date',
  ]);
  await expect(cannotAdd(page)).toHaveCount(0);
});

test('AC-69: a blocked copy says so and selects the text', async ({ page }) => {
  await openAgent(page);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
  });
  await press(page, 'Copy instructions');
  await expect(alert(page)).toContainText('Your browser blocked copying.');
  await expect(agentText(page)).toBeFocused();
  const isAllSelected = await agentText(page).evaluate(
    (box) => box.selectionStart === 0 && box.selectionEnd === box.value.length,
  );
  expect(isAllSelected).toBe(true);
});

test('AC-70, AC-71: the zip holds one folder with a skill agents accept', async ({
  page,
}) => {
  await openAgent(page);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download skill'),
  ]);
  const bytes = await readFile(await file.path());
  // The list of files at the end of the zip.
  const end = bytes.length - 22;
  expect(bytes.readUInt32LE(end)).toBe(0x06054b50);
  expect(bytes.readUInt16LE(end + 10)).toBe(1);
  const entry = bytes.readUInt32LE(end + 16);
  expect(bytes.toString('utf8', entry + 46, end)).toBe(
    'plan-data-checks/SKILL.md',
  );
  expect(bytes.toString('utf8')).toMatch(
    /\nname: [a-z0-9-]{1,64}\r?\ndescription: .{1,200}\r?\n---/,
  );
});

const extraWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const columnStops = (count) =>
  Array.from({ length: count }, (_, index) => [
    ...[
      'Column',
      'Type',
      'Needed',
      'Allowed values',
      'Found in',
      'Not checked because',
    ].map((part) => `${part}, column ${index + 1}`),
    `Delete column ${index + 1}`,
  ]).flat();

test('AC-73: Tab reaches everything in the editor, in order, with a full ring', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await nameField(page).fill('orders');
  await add(page, 'id', KEY);
  await add(page, 'total', { Type: 'Number' });
  await press(page, 'Add several at once');
  await cell(page, 'Column', 2).fill('total');
  const stops = await unfoldRows(page, [
    'Name in the database',
    'Database',
    ...columnStops(2),
    'Add a column',
    'Add several at once',
    'Paste columns, one per line',
    'Add these columns',
    'Cancel',
    'Checks',
    'Copy query, id is unique',
    'Copy query, id is filled',
    'SQL',
    'Copy overview query',
    OVERVIEW,
    'Copy checks query',
    COUNTS,
    'Download SQL',
  ]);
  await goToTop(page);
  await expectTabOrder(page, [
    ...itemStops(page, 'table', 'tables', ['MineNo limit on a number or date']),
    'Table title',
    'Export',
    'More for this table',
    ...stops,
    AGENT_ROW,
    'Go to total',
    'Read the guide',
  ]);
  await expectPageEnd(page);
  await expectMenu(page, 'Export', ['Copy as Markdown', 'Download CSV']);
  await expectMenu(page, 'More for this table', [
    'Duplicate table',
    'Delete table',
  ]);
  await showList(page);
  await expectMenu(page, 'More for your tables', [
    'Import tables',
    'Download backup',
    'Restore backup',
  ]);
});

test('AC-73: a ready table is made, copied and deleted by keyboard alone', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { keyboard } = page;
  const go = async (name) => {
    await page.getByRole('button', { name, exact: true }).last().focus();
    await keyboard.press('Enter');
  };
  await nameField(page).focus();
  await keyboard.type('orders');
  await go('Add several at once');
  await keyboard.type('id\nstatus');
  await keyboard.press('Tab');
  await keyboard.press('Enter');
  await page.getByRole('combobox', { name: 'Needed, column 1' }).focus();
  await keyboard.type('Key');
  await cell(page, 'Allowed values', 2).focus();
  await keyboard.type('new, paid');
  await expectStatus(page, 'Ready');
  if (isPhone(page)) await items(page).press('Enter');
  for (const name of [OVERVIEW, COUNTS]) {
    await sql(page, name).focus();
    await keyboard.press('ArrowDown');
    await expect
      .poll(() => sql(page, name).evaluate((box) => box.scrollTop))
      .toBeGreaterThan(0);
  }
  await go('Copy checks query');
  await expect(status(page)).toContainText('Copied.');
  await go('Delete table');
  await expect(
    page.getByRole('button', { name: 'Start your first table' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await keyboard.press('Control+z');
  await expect(nameField(page)).toHaveValue('orders');
});

test('the first screen says what the tool does, and Tab reaches all of it', async ({
  page,
}) => {
  await press(page, 'Delete table');
  await expectSaved(page, '"tables":[]');
  await page.evaluate((key) => localStorage.setItem(key, '{'), SAVED);
  await page.reload();
  await expect(alert(page)).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Find out if your data can be trusted' }),
  ).toBeVisible();
  await expect(page.getByText(/^List a table's columns/)).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await expect(list(page)).toHaveCount(0);
  await goToTop(page);
  await expectTabOrder(page, [
    ...headerStops(page),
    'Download the saved file',
    'Start again',
    'Start your first table',
    'See it with sample tables',
    'Import tables',
    'Restore backup',
    AGENT_ROW,
  ]);
  await expectPageEnd(page);
});

test('AC-74: the page does not scroll sideways, and each part has its own scroll', async ({
  page,
}) => {
  const word = 'x'.repeat(120);
  await titleField(page).fill('x'.repeat(80));
  await nameField(page).fill(word);
  await add(page, word, { ...KEY, 'Allowed values': '1 to 5' });
  await add(page, `y${word}`, { 'Found in': `${word}.${word}` });
  await add(page, `z${word}`, { 'Not checked because': word.repeat(2) });
  await openAgent(page);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  const boxes = [sql(page, OVERVIEW), sql(page, COUNTS)];
  // What has no room in a row waits until it is unfolded.
  const around = table(page, 'Columns').locator('..');
  expect(
    await around.evaluate((box) => box.scrollWidth - box.clientWidth),
  ).toBeLessThanOrEqual(0);
  for (const box of boxes) {
    const sizes = await box.evaluate((element) => {
      element.scrollLeft = 1000;
      return {
        hides: element.scrollWidth > element.clientWidth,
        scrolled: element.scrollLeft > 0,
        inside: element.getBoundingClientRect().right <= window.innerWidth,
      };
    });
    expect(sizes).toEqual({ hides: true, scrolled: true, inside: true });
  }
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test("the browser's back button returns to the list, then leaves", async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await expectSaved(page, 'Mine');
  await page.goto('/');
  await page.goto(TOOL);
  const item = items(page).filter({ hasText: 'Mine' });
  await item.click();
  await expect(titleField(page)).toBeVisible();
  if (isPhone(page)) {
    await page.goBack();
    await expect(item).toBeFocused();
    await expect(titleField(page)).toBeHidden();
    // The button on the page goes the same way back, so nothing piles up.
    await item.click();
    await showList(page);
  }
  await page.goBack();
  await expect(page).toHaveURL('/');
});

test('a refresh keeps the table open, and a new visit starts at the list', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await expectSaved(page, 'Mine');
  await page.reload();
  await expect(titleField(page)).toBeVisible();
  const visit = await page.context().newPage();
  await visit.goto(TOOL);
  await expectItems(visit);
  if (isPhone(page)) await expect(titleField(visit)).toBeHidden();
});

const heading = (page, name) => page.getByRole('heading', { name });

test('the guide opens from the counts at its top, and the work is kept', async ({
  page,
}) => {
  await titleField(page).fill('Kept');
  await page.getByRole('link', { name: 'Read the guide' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/guide`);
  const title = heading(page, 'Why every column needs a rule that can fail');
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  const back = page.getByRole('link', {
    name: 'Back to the data profile queries',
  });
  await expect(back).toHaveCount(2);
  await back.last().click();
  await expect(page).toHaveURL(TOOL);
  // The way back is a new visit, so a phone shows the list.
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Kept']);
});

test('"How to add a skill" opens that part of the guide', async ({ page }) => {
  await openAgent(page);
  await page.getByRole('link', { name: 'How to add a skill' }).click();
  const part = heading(page, 'How to add a skill');
  await expect(part).toBeFocused();
  await expect(part).toBeInViewport();
  await expect(page.locator('article li a')).toHaveCount(4);
});

test('the guide ends with a blank template to download by keyboard', async ({
  page,
}) => {
  await page.goto(`${TOOL}/guide`);
  const link = page.getByRole('link', { name: 'Download a blank template' });
  await link.focus();
  // As a separate file, Vercel would replace its name.
  expect(await link.getAttribute('href')).toMatch(/^data:/);
  const downloading = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  const file = await downloading;
  expect(file.suggestedFilename()).toBe('columns-template.xlsx');
  expect(await readFile(await file.path())).toEqual(
    await readFile('src/tools/data-profile-queries/template.xlsx'),
  );
});

test('the agent instructions are used by keyboard', async ({ page }) => {
  await page.getByText(AGENT_ROW).focus();
  await page.keyboard.press('Enter');
  for (const name of [
    'Copy instructions',
    'Download skill',
    'How to add a skill',
    'Agent instructions',
  ]) {
    await page.keyboard.press('Tab');
    expect(await readFocus(page)).toMatchObject({ name, ring: GREEN });
  }
});

const NOTE = 'These are sample tables. Change anything you like.';
const SAMPLE_KEY = 'aw:data-profile-queries-sample:v1';
const savedSamples = (page) =>
  page.evaluate((key) => localStorage.getItem(key), SAMPLE_KEY);

test('AC-75: the first screen opens the tool with 12 sample tables', async ({
  page,
}) => {
  await press(page, 'Delete table');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('link', { name: 'See it with sample tables' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/sample`);
  await expect(page.getByText(NOTE)).toBeVisible();
  await expect(items(page)).toHaveCount(12);
  const words = await items(page).allTextContents();
  const ready = words.filter((text) => text.endsWith('Ready')).length;
  expect(ready).toBeGreaterThan(0);
  expect(ready).toBeLessThan(12);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-76, AC-77: samples leave my own tables alone, and I can go back to them', async ({
  page,
}) => {
  await titleField(page).fill('My own');
  await add(page, 'mine');
  await expectSaved(page, '"mine"');
  const mine = await savedText(page);
  await page.goto(`${TOOL}/sample`);
  await items(page).first().click();
  await titleField(page).fill('Changed sample');
  await expect.poll(() => savedSamples(page)).toContain('Changed sample');
  await press(page, 'Delete table');
  await expect(items(page)).toHaveCount(11);
  expect(await savedText(page)).toBe(mine);

  await page.getByRole('link', { name: 'Go to your own tables' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(TOOL);
  await expect(page.getByText(NOTE)).toHaveCount(0);
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['My own']);
  await items(page).click();
  await expect(cell(page, 'Column', 1)).toHaveValue('mine');
  expect(await savedText(page)).toBe(mine);
});

test('the samples can all be brought back', async ({ page }) => {
  const sample = JSON.parse(
    await readFile('src/tools/data-profile-queries/sample.json', 'utf8'),
  );
  const one = { tables: sample.tables.slice(0, 1), selectedId: null };
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAMPLE_KEY, JSON.stringify(one)],
  );
  await page.goto(`${TOOL}/sample`);
  await items(page).click();
  await press(page, 'Delete table');
  await press(page, 'Bring back the sample tables');
  await expect(items(page)).toHaveCount(12);
  await expect(undo(page)).toHaveCount(0);
  await expect(page.getByRole('main')).toBeFocused();
});

test('writing, exporting, importing and restoring sends nothing to outside hosts', async ({
  page,
  context,
  baseURL,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const hosts = new Set();
  context.on('request', (request) => {
    const { protocol, host } = new URL(request.url());
    if (protocol.startsWith('http')) hosts.add(host);
  });
  for (const address of [`${TOOL}/guide`, `${TOOL}/sample`]) {
    await page.goto(address, { waitUntil: 'networkidle' });
  }
  await items(page).first().click();
  await copied(page, 'Copy as Markdown');
  await copied(page, 'Copy checks query');
  await download(page, 'Download SQL');
  const csv = await download(page, 'Download CSV');
  await openImport(page);
  await chooseCsv(page, csv.text);
  await press(page, 'Add 12 tables');
  await expect(titleField(page)).toBeVisible();
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await restoreFile(page, text);
  await press(page, 'Replace my tables');
  await expect(status(page)).toContainText('Backup restored.');
  await page.waitForLoadState('networkidle');
  expect([...hosts]).toEqual([new URL(baseURL).host]);
});

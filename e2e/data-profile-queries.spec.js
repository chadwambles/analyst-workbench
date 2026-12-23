import { expect, test } from '@playwright/test';

// Every criterion in specs/data-profile-queries.md. When you write one, change
// test.fixme to test and put what it checks after the number.

const TOOL = '/tools/data-profile-queries';
const isPhone = (page) => page.viewportSize().width < 700;
const list = (page) => page.getByRole('list', { name: 'Your tables' });
const items = (page) => list(page).getByRole('button');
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
  await page.getByText('Name in the database').click();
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
  table(page, 'Columns')
    .locator('tbody tr')
    .evaluateAll((rows) =>
      rows.map((row) =>
        [...row.querySelectorAll('textarea, select')].map((one) =>
          one.tagName === 'SELECT' ? one.selectedOptions[0].text : one.value,
        ),
      ),
    );
const names = async (page) => (await columns(page)).map(([name]) => name);

// Adds a column at the end, by the buttons a visitor has. parts are its other
// fields, in words.
async function add(page, name, parts = {}) {
  await page
    .getByRole('region', { name: 'Columns' })
    .getByRole('button', { name: 'Add a column', exact: true })
    .click();
  const row = await table(page, 'Columns').locator('tbody tr').count();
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
  const box = field(page, 'Paste columns, one on each line');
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
  await expect(allowed).toHaveAttribute('placeholder', 'none for this type');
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
  await expect(page.getByText('200 columns at most')).toBeVisible();
  await press(page, 'Delete column 200');
  await expect(button).toBeEnabled();
});

test('the page never scrolls sideways with columns in it', async ({ page }) => {
  await paste(page, `${'x'.repeat(128)}\tNumber\nshort`);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
});

// Given a table with columns but no name in the database, then the status is "Name the table" and not "Ready".
test.fixme('AC-13: to write', async () => {});

// Given a table with a name and no columns, then the status is "No columns yet".
test.fixme('AC-14: to write', async () => {});

// Given a column with no name, then the status is "Finish the columns" and the callout says which.
test.fixme('AC-15: to write', async () => {});

// Given a number that allows "100 to 0", then the status is "Fix a column" and the callout says the lowest is above the highest.
test.fixme('AC-16: to write', async () => {});

// Given a number that allows "1,000", then the callout says to type numbers without commas inside them.
test.fixme('AC-17: to write', async () => {});

// Given a number that allows "1,2,3", then the check says it is one of 3 values.
test.fixme('AC-18: to write', async () => {});

// Given a Text column that allows "0 to 100", then the status is "Fix a column" and the callout asks whether it is a number or a date.
test.fixme('AC-19: to write', async () => {});

// Given a date that allows "up to 2026-02-30", then the callout says it is not a date.
test.fixme('AC-20: to write', async () => {});

// Given columns named "ID" and "id", then the status is "Fix a column".
test.fixme('AC-21: to write', async () => {});

// Given no Key, then the status is "Nothing makes a row unique".
test.fixme('AC-22: to write', async () => {});

// Given a table with a name and a Key, and a Required number with nothing in "Allowed values", then the status is "No limit on a number or date" and the button puts the cursor there.
test.fixme('AC-23: to write', async () => {});

// Given a table with a name and a Key, and an Optional text with no rule, then the status is "Column with no rule".
test.fixme('AC-24: to write', async () => {});

// Given that same column with a reason in "Not checked because", then it is not a gap.
test.fixme('AC-25: to write', async () => {});

// Given a Key, a Required text, and a number with a limit, then the status is "Ready" and no callout is shown.
test.fixme('AC-26: to write', async () => {});

// Given a column with two problems, then the counts show one gap for it and not two.
test.fixme('AC-27: to write', async () => {});

// Given a table with a Key, a Required column, allowed values and a "Found in", then the checks are listed in words, in the order of R7.
test.fixme('AC-28: to write', async () => {});

// Given two Key columns, then there is one check that they are unique together, and one for each being filled.
test.fixme('AC-29: to write', async () => {});

// Given a number that allows "0 to 100" and rows with -1, 0, 100, 101 and an empty value, when the checks query runs, then it counts 2 wrong rows.
test.fixme('AC-30: to write', async () => {});

// Given a Date and time that allows "up to 2026-01-31", and rows at 23:59 that day and 00:00 the next, when the checks query runs, then it counts 1 wrong row.
test.fixme('AC-31: to write', async () => {});

// Given a Required text and rows with nothing, an empty text and only spaces, when the checks query runs, then it counts 3 wrong rows.
test.fixme('AC-32: to write', async () => {});

// Given three rows with the same Key and two rows with an empty one, when the checks query runs, then "is unique" counts 3 wrong rows.
test.fixme('AC-33: to write', async () => {});

// Given a table with no rows, when the checks query runs, then "The table has rows" counts 1 and every other check counts 0.
test.fixme('AC-34: to write', async () => {});

// Given customers 1, 2 and an empty one, and orders for customers 1, 9 and an empty one, when the checks query runs, then "customer_id is in customers.id" counts 1 wrong row.
test.fixme('AC-35: to write', async () => {});

// Given employees whose manager has to be in the same table, and one with a manager who is not there, when the checks query runs, then it counts 1 wrong row.
test.fixme('AC-36: to write', async () => {});

// Given a check with wrong rows, when I run its own query, then it lists as many rows as the check counts.
test.fixme('AC-37: to write', async () => {});

// Given a table with rows, when the profile query runs, then each column has one row with its empty rows, different values, lowest and highest.
test.fixme('AC-38: to write', async () => {});

// Given names and values with quotes, backslashes, `--`, `*/`, a semicolon, an accent and a Japanese letter in them, then the SQL still holds only queries that read, and each value reaches the database exactly as typed.
test.fixme('AC-39: to write', async () => {});

// Given columns named "order", "unit price" and `[Total]`, when I change the database, then all three get the quotes of that database and nothing I typed changes.
test.fixme('AC-40: to write', async () => {});

// Given a Required number that allows "100 to 0", then the check that it is filled is still there, and only the check of its allowed values is left out.
test.fixme('AC-41: to write', async () => {});

// Given two Key columns and one of them has a name that can't be used, then the SQL leaves that column out, names it in a comment, and does not check that the other is unique by itself.
test.fixme('AC-42: to write', async () => {});

// Given I have typed columns and rules, when I refresh the page after one second, then all of it is still there and the same table is selected.
test.fixme('AC-43: to write', async () => {});

// Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
test.fixme('AC-44: to write', async () => {});

// Given a table, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
test.fixme('AC-45: to write', async () => {});

// Given a table, when I choose "Copy overview query", "Copy checks query" or "Copy query" beside a check, then the clipboard holds that query and a confirmation appears.
test.fixme('AC-46: to write', async () => {});

// Given a table, when I choose "Download SQL", then I get one `.sql` file with both queries, and accents in it are intact.
test.fixme('AC-47: to write', async () => {});

// Given a table, when I choose "Copy as Markdown", then the clipboard holds the title, the name, the database, a line for each column, and the checks as a table.
test.fixme('AC-48: to write', async () => {});

// Given three tables, when I download CSV, then it has one row per column and opens in Excel with the columns in the listed order.
test.fixme('AC-49: to write', async () => {});

// Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
test.fixme('AC-50: to write', async () => {});

// Given existing tables, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
test.fixme('AC-51: to write', async () => {});

// Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.
test.fixme('AC-52: to write', async () => {});

// Given a CSV downloaded from this tool, when I import it into an empty tool, then every table and column matches the original, including commas, quotes, line breaks, text that starts with "=", and two tables with the same words.
test.fixme('AC-53: to write', async () => {});

// Given a column called "mar2" and allowed values such as "2026-01-31" and "1 to 5", when I download CSV, save it in Excel and import it, then they are unchanged.
test.fixme('AC-54: to write', async () => {});

// Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that table, and adding it gives the same checks.
test.fixme('AC-55: to write', async () => {});

// Given a reason that contains "Allowed:" and ends with a period, when I copy it as Markdown and import it, then it comes back unchanged.
test.fixme('AC-56: to write', async () => {});

// Given I have two tables, when I import three more, then I have five and the first two are unchanged.
test.fixme('AC-57: to write', async () => {});

// Given the preview is open, when I cancel, then nothing is added.
test.fixme('AC-58: to write', async () => {});

// Given a CSV with no "type" column, when I choose it, then nothing is added and the message names the missing column.
test.fixme('AC-59: to write', async () => {});

// Given a file with one good table and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
test.fixme('AC-60: to write', async () => {});

// Given a CSV where two rows have the same table number and different databases, then that table is left out, with the row numbers and the reason.
test.fixme('AC-61: to write', async () => {});

// Given a CSV saved by Excel, with columns in a different order, then it imports correctly.
test.fixme('AC-62: to write', async () => {});

// Given a CSV with text under a column with no heading, when I choose it, then the preview says that text will not be imported.
test.fixme('AC-63: to write', async () => {});

// Given I have just imported three tables, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
test.fixme('AC-64: to write', async () => {});

// Given I have just imported three tables and changed one, then Undo is no longer offered.
test.fixme('AC-65: to write', async () => {});

// Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
test.fixme('AC-66: to write', async () => {});

// Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
test.fixme('AC-67: to write', async () => {});

// Given the example inside `SKILL.md`, when it goes through the import code, then it gives one table with no errors, and its checks are the ones the example names.
test.fixme('AC-68: to write', async () => {});

// Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
test.fixme('AC-69: to write', async () => {});

// Given the row is open, when I choose "Download skill", then I get `plan-data-checks.zip`, and unzipping it on Windows and Mac gives `plan-data-checks/SKILL.md`.
test.fixme('AC-70: to write', async () => {});

// Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
test.fixme('AC-71: to write', async () => {});

// Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.
test.fixme('AC-72: to write', async () => {});

// Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button, and scroll both SQL boxes.
test.fixme('AC-73: to write', async () => {});

// Given a screen 390px wide, when I open a table, then the page does not scroll sideways, and the columns, the checks and the SQL scroll inside their own box.
test.fixme('AC-74: to write', async () => {});

// Given no tables, when I choose "See it with sample tables", then the tool opens with 12 sample tables, some "Ready" and some not.
test.fixme('AC-75: to write', async () => {});

// Given I have tables of my own, when I change or delete a sample, then my own tables are unchanged.
test.fixme('AC-76: to write', async () => {});

// Given the page with samples is open, when I choose "Go to your own tables", then I see my own tables as I left them.
test.fixme('AC-77: to write', async () => {});

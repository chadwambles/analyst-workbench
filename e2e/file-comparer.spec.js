import { sheet } from '../src/tools/file-comparer/logic.js';
import {
  comparisonOf,
  HEADER,
  ORDERS,
  ORDERS_TEXT,
} from '../src/tools/file-comparer/testComparison.js';
import { unfoldAll } from './reveal.js';
import {
  alert,
  callout,
  choice,
  copied,
  download,
  field,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/file-comparer.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

const tool = toolFor(sheet, {
  id: 'file-comparer',
  titleLabel: 'Name of the comparison',
  status: 'Open the old file',
  statuses: [
    'Open the old file',
    'Open the new file',
    'Add the columns',
    'Name every column',
    'Remove a duplicate column',
    'Say what makes a row unique',
    'Compare the files',
    'Look at the rows left out',
    'Look at a column',
    'Ready',
  ],
  table: 'columns',
  label: 'Column',
  other: { part: 'why', value: 'New since June' },
  good: { title: ORDERS.title, text: ORDERS_TEXT },
  csv: {
    name: 'comparisons.csv',
    header: HEADER,
    items: [
      {
        title: 'Shop',
        oldFile: 'old.csv: 2 rows, 2 columns.',
        rows: [
          { name: 'Paid "now"', use: 'key', where: 'both' },
          { name: '=1+1', changes: '3' },
        ],
      },
    ],
    lines: [
      `Nothing in it,,,Are different,Are different${','.repeat(14)}Open the old file,1`,
      `Shop,"old.csv: 2 rows, 2 columns.",,Are different,Are different,,,,,,,,1,"Paid ""now""",Makes a row unique,,Both files,,Open the new file,2`,
      `Shop,"old.csv: 2 rows, 2 columns.",,Are different,Are different,,,,,,,,2,'=1+1,Compare,,,3,Open the new file,2`,
    ],
  },
  skill: 'compare-files',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never guess what makes a row unique',
    'Never make up a count',
    'too large to do by hand',
  ],
  // The example under "Exports" in the spec.
  example: { title: ORDERS.title, detail: '5 columns.' },
  stops: [
    'The old file',
    // The spec doesn't say which of the two it is after a refresh.
    expect.stringMatching(/^Open (the|another) old file$/),
    'The new file',
    expect.stringMatching(/^Open (the|another) new file$/),
    'Compare them',
    'Compare the files',
    ...[1, 2, 3, 4, 5].flatMap((number) => [
      `Column, column ${number}`,
      `What to do with it, column ${number}`,
      `Why it's fine, column ${number}`,
      `Delete column ${number}`,
    ]),
    'Add a column',
    'Add several at once',
    '"Paid" and "paid"',
    '"1.0" and "1"',
    'Why those rows can be left out',
    'What changed',
    'Copy summary',
    'Copy as plain text',
  ],
  absent: [
    "Why it's fine, column 1",
    "Why it's fine, column 2",
    "Why it's fine, column 3",
  ],
  heading: 'What changed since last month?',
  text: 'Open an old and a new CSV file, and say which column makes each row unique, such as an order number. The tool shows which rows were added, removed and changed, column by column. Your files stay on this device, and their rows are never saved.',
  samples: 15,
});
const { check } = tool;

test('AC-1: the first comparison is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new comparison goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted comparison comes back in its place', ({ page }) =>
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

test('AC-10: a comparison with 200 columns is full, and says so', ({ page }) =>
  check.full(page));

const OLD = 'order_id,status,total\nA1,Open,10\nA2,Paid,20\nA3,Open,30\n';
// A1 is paid, the total of A2 is 25, A4 is added and A3 is gone.
const NEW = 'order_id,status,total\nA1,Paid,10\nA2,Paid,25\nA4,Open,40\n';
const REASON = 'We looked into it.';
const PRIVATE =
  'The rows of your files are never saved. To see each change or compare again, open both files again.';

const region = (page, name) => page.getByRole('region', { name, exact: true });
const summary = (page) => region(page, 'What changed');
const theChanges = (page) => region(page, 'The changes');
const exactly = (page, words) => page.getByText(words, { exact: true });
// The input is hidden, so it is found by its place. side: "old" or "new".
const openFile = (page, side, content, name = `${side}.csv`) =>
  region(page, `The ${side} file`)
    .locator('input[type="file"]')
    .setInputFiles({
      name,
      mimeType: 'text/csv',
      buffer: Buffer.from(content),
    });
// The part of each file says what was opened: "old.csv: 3 rows, 3 columns."
const expectFile = (page, side, size) =>
  expect(
    region(page, `The ${side} file`).getByText(`${side}.csv: ${size}.`),
  ).toBeVisible();
const sizeOf = (text) => {
  const [headings, ...rows] = text.trimEnd().split('\n');
  const columns = headings.split(',').length;
  const count = (number, words) =>
    `${number.toLocaleString('en-US')} ${words}${number === 1 ? '' : 's'}`;
  return `${count(rows.length, 'row')}, ${count(columns, 'column')}`;
};
async function openBoth(page, oldText = OLD, newText = NEW) {
  await openFile(page, 'old', oldText);
  await expectFile(page, 'old', sizeOf(oldText));
  await openFile(page, 'new', newText);
  await expectFile(page, 'new', sizeOf(newText));
}
const useFor = (page, number, label) =>
  choice(page, `What to do with it, column ${number}`).selectOption({ label });
// The callout has this button too, above it.
const compareButton = (page) =>
  page.getByRole('button', { name: 'Compare the files', exact: true }).last();
async function compare(page) {
  await compareButton(page).click();
  await expect(summary(page)).toBeVisible();
}
// A comparison called "Mine" of these files, with these columns as its key.
async function startCompared(page, oldText, newText, keys = [1]) {
  await tool.start(page, [{ title: 'Mine' }]);
  await openBoth(page, oldText, newText);
  for (const number of keys) await useFor(page, number, 'Makes a row unique');
  await compare(page);
}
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
async function expectColumns(page, names) {
  await expect(page.locator('[data-row]')).toHaveCount(names.length);
  await unfoldAll(page);
  const cells = page.getByRole('textbox', { name: /^Column, column \d+$/ });
  await expect(cells).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(cells.nth(index)).toHaveValue(name);
  }
}
// The table under "The changes", without its headings.
const expectChanges = (page, rows) =>
  expect
    .poll(() =>
      theChanges(page)
        .locator('tr')
        .evaluateAll((lines) =>
          lines.map((line) =>
            [...line.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim(),
            ),
          ),
        ),
    )
    .toEqual([['Change', 'Row', 'Column', 'Old', 'New'], ...rows]);

test('AC-11: both files fill the columns, and it names what is different in every row', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(page, 'old', 'order_id,status\nA1,Open\nA2,Open\n');
  await expect(
    exactly(region(page, 'The old file'), 'old.csv: 2 rows, 2 columns.'),
  ).toBeVisible();
  await expectColumns(page, ['order_id', 'status']);
  await expectStatus(page, 'Open the new file');

  await openFile(page, 'new', 'email,order_id,status\na@x,A1,Paid\n');
  await expect(
    exactly(region(page, 'The new file'), 'new.csv: 1 row, 3 columns.'),
  ).toBeVisible();
  await expectColumns(page, ['order_id', 'status', 'email']);
  await expect(choice(page, 'What to do with it, column 3')).toHaveValue(
    'compare',
  );
  await expect(
    exactly(
      page,
      'This column has a different value in every row: order_id. It may be what makes a row unique.',
    ),
  ).toBeVisible();
  for (const side of ['old', 'new']) {
    await expect(
      region(page, `The ${side} file`).getByRole('button', {
        name: `Open another ${side} file`,
        exact: true,
      }),
    ).toBeVisible();
  }
});

test('R8: it says so when no column is different in every row', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  const text = 'order,line\nA,1\nA,2\nB,1\n';
  await openBoth(page, text, text);
  await expect(
    exactly(
      page,
      'No single column has a different value in every row. You may need two or more columns together.',
    ),
  ).toBeVisible();
});

test('R3: the callout opens the files too', async ({ page }) => {
  await tool.start(page, [{ title: 'Mine' }]);
  const files = [
    [
      'old',
      'Which two files do you want to compare? Start with the old one. Both stay on this device.',
    ],
    ['new', 'Now open the new one, to see what changed since then.'],
  ];
  for (const [side, message] of files) {
    await expectCallout(page, message);
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      pressCallout(page, `Open the ${side} file`),
    ]);
    await chooser.setFiles({
      name: `${side}.csv`,
      mimeType: 'text/csv',
      buffer: Buffer.from(OLD),
    });
    await expectFile(page, side, '3 rows, 3 columns');
  }
});

test('AC-12: with the files of next month my choices stay, and the counts go', async ({
  page,
}) => {
  await startCompared(page);
  await useFor(page, 3, 'Leave out');
  await type(page, "Why it's fine, column 3", REASON);
  await compare(page);
  await expectCounts(page, ['3 columns', '1 changed', '1 added', '1 removed']);

  await openFile(page, 'old', `${OLD}A5,Open,50\n`);
  await expectFile(page, 'old', '4 rows, 3 columns');
  await expectCounts(page, ['3 columns', '0 changed', '0 added', '0 removed']);
  await expect(summary(page)).toHaveCount(0);
  await expect(theChanges(page)).toHaveCount(0);
  await expectColumns(page, ['order_id', 'status', 'total']);
  for (const [index, use] of ['key', 'compare', 'skip'].entries()) {
    await expect(
      choice(page, `What to do with it, column ${index + 1}`),
    ).toHaveValue(use);
  }
  await expect(field(page, "Why it's fine, column 3")).toHaveValue(REASON);
  await expectStatus(page, 'Compare the files');
});

test('AC-13: a file that cannot be used says why, and nothing changes', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(page, 'old', OLD);
  await expectFile(page, 'old', '3 rows, 3 columns');
  const before = await tool.savedWork(page);
  const files = [
    [
      'orders.xlsx',
      Buffer.from([0x50, 0x4b, 3, 4, 20, 0, 6, 0, 8, 0, 0, 0, 0x21, 0]),
      'This is not a CSV file. In a spreadsheet, choose Save as, and then CSV.',
    ],
    [
      'big.csv',
      Buffer.alloc(10 * 1024 * 1024 + 1, 'a'),
      'This file is over 10 MB. Nothing was read.',
    ],
    ['empty.csv', '', 'This file has no rows under its headings.'],
  ];
  for (const side of ['old', 'new']) {
    for (const [name, content, problem] of files) {
      await openFile(page, side, content, name);
      await expect(alert(page)).toContainText(problem);
      await press(page, 'Close');
      await expect(alert(page)).toHaveCount(0);
    }
  }
  await expectFile(page, 'old', '3 rows, 3 columns');
  expect(await tool.savedWork(page)).toEqual(before);
});

test('AC-14: no value from the rows is saved', async ({ page }) => {
  await startCompared(
    page,
    'order_id,note\nsecret-1,secret old\nsecret-2,secret same\nsecret-2,x\n',
    'order_id,note\nsecret-1,secret new\nsecret-3,secret more\n',
  );
  await expect(theChanges(page)).toContainText('secret old');
  // The counts were saved, so everything else would be too.
  await expect
    .poll(async () => (await tool.savedWork(page))[0].changed)
    .toBe('1');
  const kept = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
  );
  expect(kept).toContain('order_id');
  expect(kept).not.toContain('secret');
});

test('AC-15: a refresh keeps the counts, and says why the changes are gone', async ({
  page,
}) => {
  await startCompared(page);
  await expect(theChanges(page)).toBeVisible();
  await expect(exactly(page, PRIVATE)).toHaveCount(0);
  await expect
    .poll(async () => (await tool.savedWork(page))[0].changed)
    .toBe('2');
  await page.reload();
  await expect(tool.title(page)).toHaveValue('Mine');
  await expectCounts(page, ['3 columns', '2 changed', '1 added', '1 removed']);
  await expectFile(page, 'old', '3 rows, 3 columns');
  await expectFile(page, 'new', '3 rows, 3 columns');
  await expect(summary(page)).toBeVisible();
  await expect(theChanges(page)).toHaveCount(0);
  await expect(exactly(page, PRIVATE)).toBeVisible();

  await compareButton(page).click();
  await expect(exactly(page, 'Open both files first.')).toBeVisible();
});

test('R8: the rows stay with the comparison they were opened in', async ({
  page,
}) => {
  await startCompared(page);
  await expect(theChanges(page)).toBeVisible();
  await press(page, 'Duplicate comparison');
  await expect(tool.title(page)).toHaveValue('Copy of Mine');
  await expect(summary(page)).toBeVisible();
  await expect(theChanges(page)).toHaveCount(0);
});

test('AC-16: without a column that makes a row unique, nothing is compared', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openBoth(page);
  await expectCallout(
    page,
    'How can you tell that a row in one file is the same row in the other? Choose "Makes a row unique" for a column such as an order number. You can choose more than one.',
  );
  await expectStatus(page, 'Say what makes a row unique');
  await expectCounts(page, ['3 columns', '0 changed', '0 added', '0 removed']);
  await expect(summary(page)).toHaveCount(0);
  await expect(theChanges(page)).toHaveCount(0);
  await pressCallout(page, 'Go to column 1');
  await expect(page.locator(':focus')).toHaveAttribute(
    'aria-label',
    /, column 1$/,
  );
});

test('AC-17: added, removed and changed rows are counted, and each column', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openBoth(page);
  await useFor(page, 1, 'Makes a row unique');
  await expectCallout(
    page,
    'Everything is set. Compare the files to see what changed. After a refresh, open both files again first.',
  );
  await expectStatus(page, 'Compare the files');
  await pressCallout(page, 'Compare the files');
  await expectCounts(page, ['3 columns', '2 changed', '1 added', '1 removed']);
  await expect(summary(page)).toContainText(
    '2 rows are in both files, and 2 of them changed. 1 row was added, and 1 was removed.',
  );
  await expect(summary(page)).toContainText('Rows were matched by order_id.');
  await expect(summary(page).getByRole('listitem')).toHaveText([
    'status: 1 row',
    'total: 1 row',
  ]);
  const [{ columns }] = await tool.savedWork(page);
  expect(columns.map(({ changes }) => changes)).toEqual(['', '1', '1']);
});

test('AC-18: with two keys, a row is the same when both are', async ({
  page,
}) => {
  await startCompared(
    page,
    'order,line,qty\nA,1,5\nA,2,6\n',
    'order,line,qty\nA,1,7\nA,3,6\n',
    [1, 2],
  );
  await expectCounts(page, ['3 columns', '1 changed', '1 added', '1 removed']);
  await expect(summary(page)).toContainText(
    'Rows were matched by order and line.',
  );
  await expectChanges(page, [
    ['Changed', 'A, 1', 'qty', '5', '7'],
    ['Added', 'A, 3', '', '', ''],
    ['Removed', 'A, 2', '', '', ''],
  ]);
});

test('AC-19: another order of rows and columns changes nothing', async ({
  page,
}) => {
  await startCompared(
    page,
    OLD,
    'total,order_id,status\n30,A3,Open\n10,A1,Open\n20,A2,Paid\n',
  );
  await expectCounts(page, ['3 columns', '0 changed', '0 added', '0 removed']);
  await expect(summary(page)).toContainText(
    '3 rows are in both files, and none of them changed. No rows were added, and none were removed.',
  );
  await expect(
    theChanges(page).getByText('Nothing changed.', { exact: true }),
  ).toBeVisible();
  await expectReady(page);
});

test('AC-20: letter case and "1.0" are changes, until I say they are not', async ({
  page,
}) => {
  await startCompared(
    page,
    'id,status,total\nA,Paid,5\nB,Open,1.0\n',
    'id,status,total\nA,paid,5\nB,Open,1\n',
  );
  await expectChanges(page, [
    ['Changed', 'A', 'status', 'Paid', 'paid'],
    ['Changed', 'B', 'total', '1.0', '1'],
  ]);
  const same = { label: 'Are the same' };
  await choice(page, '"Paid" and "paid"').selectOption(same);
  await expect(summary(page)).toHaveCount(0);
  await compare(page);
  await expectChanges(page, [['Changed', 'B', 'total', '1.0', '1']]);
  await choice(page, '"1.0" and "1"').selectOption(same);
  await expect(summary(page)).toHaveCount(0);
  await compare(page);
  await expectCounts(page, ['3 columns', '0 changed', '0 added', '0 removed']);
  await expect(summary(page).getByRole('listitem')).toHaveText([
    '"Paid" and "paid" count as the same.',
    '"1.0" and "1" count as the same.',
  ]);
});

test('AC-21: a space behind a value is no change', async ({ page }) => {
  await startCompared(page, 'id,status\nA,Paid\n', 'id,status\nA,Paid \n');
  await expectCounts(page, ['2 columns', '0 changed', '0 added', '0 removed']);
  await expectReady(page);
});

test('AC-22: rows without a key, or that share it, need a reason', async ({
  page,
}) => {
  // A is there twice in the old file and once in the new one, and one has no key.
  const line =
    "4 rows weren't compared, because the value that makes a row unique is missing or used more than once.";
  await startCompared(
    page,
    'id,status\nA,Open\nA,Paid\n,Open\nB,Open\n',
    'id,status\nA,Open\nB,Open\n',
  );
  await expectCounts(page, ['2 columns', '0 changed', '0 added', '0 removed']);
  await expectCallout(
    page,
    `${line} Choose another column that makes a row unique, or say why they can be left out.`,
  );
  await expectStatus(page, 'Look at the rows left out');
  await expect(theChanges(page).getByRole('row')).toHaveCount(5);
  await expect(
    theChanges(page).getByRole('cell', { name: '(no value)', exact: true }),
  ).toHaveCount(1);
  await expect(
    theChanges(page).getByRole('cell', { name: 'A', exact: true }),
  ).toHaveCount(3);
  await expect(
    theChanges(page).getByRole('cell', { name: 'Not compared', exact: true }),
  ).toHaveCount(4);

  const label = 'Why those rows can be left out';
  await pressCallout(page, `Go to "${label}"`);
  await expect(field(page, label)).toBeFocused();
  await type(page, label, REASON);
  await expectReady(page);
  await expect(summary(page).getByRole('listitem')).toHaveText([
    `${line} Our reason: ${REASON}`,
  ]);
});

test('AC-23: a key that is in one file only stops it', async ({ page }) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openBoth(page, 'order_id,city\n1,x\n', 'number,city\n1,x\n');
  await useFor(page, 1, 'Makes a row unique');
  await compareButton(page).click();
  await expect(
    exactly(
      page,
      '"order_id" isn\'t in both files, so it can\'t make a row unique. Choose another column.',
    ),
  ).toBeVisible();
  await expect(summary(page)).toHaveCount(0);
  await expect(theChanges(page)).toHaveCount(0);
  await expectStatus(page, 'Compare the files');
});

test('AC-24: a column in one file needs a reason, or is left out', async ({
  page,
}) => {
  await startCompared(
    page,
    'order_id,region\nA1,North\n',
    'order_id,discount\nA1,5\n',
  );
  await expectCallout(
    page,
    '"region" is only in the old file. Did someone remove it, or does it have another name in the new file? Say why it\'s fine, or choose "Leave out".',
  );
  await expectStatus(page, 'Look at a column');
  await type(page, "Why it's fine, column 2", REASON);

  const added =
    '"discount" is only in the new file. Did someone add it, or does it have another name in the old file? Say why it\'s fine, or choose "Leave out".';
  await expectCallout(page, added);
  await pressCallout(page, 'Go to column 3');
  await expect(page.locator(':focus')).toHaveAttribute(
    'aria-label',
    /, column 3$/,
  );
  await type(page, "Why it's fine, column 3", REASON);
  await expectReady(page);

  await type(page, "Why it's fine, column 3", '');
  await expectCallout(page, added);
  await useFor(page, 3, 'Leave out');
  // The spec can be read two ways about what comes next, so only that it is gone.
  await expect(page.getByText(added)).toHaveCount(0);
});

test('AC-25: after another choice, the files have to be compared again', async ({
  page,
}) => {
  await startCompared(page);
  await expectReady(page);
  await useFor(page, 3, 'Leave out');
  await expectCallout(
    page,
    'Everything is set. Compare the files to see what changed. After a refresh, open both files again first.',
  );
  await expect(summary(page)).toHaveCount(0);
  await expect(theChanges(page)).toHaveCount(0);
  await expectStatus(page, 'Compare the files');
});

test('AC-26: the page can be used while it compares, and "Stop" ends it', async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  const slowly = expect.configure({ timeout: 60_000 });
  // The largest files go through one browser. The others get smaller ones.
  const rows = testInfo.project.name === 'desktop' ? 100_000 : 60_000;
  // Every tenth row has another amount in the new file.
  const fileOf = (extra) =>
    `order_id,amount\n${Array.from(
      { length: rows },
      (_, i) => `${i},${(i % 50) + (i % 10 === 0 ? extra : 0)}\n`,
    ).join('')}`;
  const size = `${rows.toLocaleString('en-US')} rows, 2 columns.`;
  await tool.start(page, [{ title: 'Mine' }]);
  for (const [side, extra] of [
    ['old', 0],
    ['new', 1000],
  ]) {
    await openFile(page, side, fileOf(extra));
    await slowly(region(page, `The ${side} file`)).toContainText(size);
  }
  await useFor(page, 1, 'Makes a row unique');

  // Presses "Stop" in the page itself as soon as it is there. From here it could
  // come too late.
  await page.evaluate(() => {
    window.pressed = 0;
    const observer = new MutationObserver(() => {
      const stop = [...document.querySelectorAll('button')].find(
        (button) => button.textContent.trim() === 'Stop',
      );
      if (!stop || !document.body.textContent.includes('Comparing')) return;
      observer.disconnect();
      window.pressed += 1;
      stop.click();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await compareButton(page).click();
  await expect.poll(() => page.evaluate(() => window.pressed)).toBe(1);
  await expect(
    page.getByRole('button', { name: 'Stop', exact: true }),
  ).toHaveCount(0);
  await expect(summary(page)).toHaveCount(0);
  await expectStatus(page, 'Compare the files');

  // The longest time that the page did nothing else.
  await page.evaluate(() => {
    window.longest = 0;
    let last = performance.now();
    window.ticks = setInterval(() => {
      const now = performance.now();
      window.longest = Math.max(window.longest, now - last);
      last = now;
    }, 20);
  });
  await compareButton(page).click();
  // Typed while it compares, or just after it. It has to stay.
  await field(page, 'Why those rows can be left out').fill(REASON);
  await slowly(summary(page)).toBeVisible();
  await expect(summary(page)).toContainText(
    `amount: ${(rows / 10).toLocaleString('en-US')} rows`,
  );
  await expect(field(page, 'Why those rows can be left out')).toHaveValue(
    REASON,
  );
  const longest = await page.evaluate(() => {
    clearInterval(window.ticks);
    return window.longest;
  });
  expect(longest).toBeLessThan(1000);
});

test('AC-27: the summary has the counts, and no value from the files', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startCompared(page);
  const text = await copied(page, 'Copy summary');
  expect(text).toMatch(/^# Mine\n/);
  expect(text).toContain(
    '2 rows are in both files, and 2 of them changed. 1 row was added, and 1 was removed.',
  );
  expect(text).toContain('- status: 1 row\n- total: 1 row');
  // "Copied." can still be there from the first, so this waits for the text.
  await press(page, 'Copy as plain text');
  const plain = async () => {
    const words = await page.evaluate(() => navigator.clipboard.readText());
    return words.replaceAll('\r\n', '\n');
  };
  await expect.poll(plain).toMatch(/^Mine\n/);
  for (const words of [text, await plain()]) {
    expect(words).not.toMatch(/\bA\d\b|Open|Paid|\b[1-4]0\b|\b25\b/);
  }
});

test('AC-28: the changes have the old and the new value', async ({ page }) => {
  await startCompared(
    page,
    OLD,
    'order_id,status,total\nA1,Paid,\nA2,Paid,25\nA4,Open,40\n',
  );
  await expectChanges(page, [
    ['Changed', 'A1', 'status', 'Open', 'Paid'],
    ['Changed', 'A1', 'total', '10', '(empty)'],
    ['Changed', 'A2', 'total', '20', '25'],
    ['Added', 'A4', '', '', ''],
    ['Removed', 'A3', '', '', ''],
  ]);
});

test('AC-29: the download has every change, and a formula is safe', async ({
  page,
}) => {
  await startCompared(
    page,
    'order_id,status\nA1,Open\nA2,Open\nA3,Open\n',
    'order_id,status\nA1,=1+1\nA2,\nA4,Open\n',
  );
  await expect(
    exactly(
      page,
      'This file has values from your files in it. Check who you send it to.',
    ),
  ).toBeVisible();
  const { name, text } = await download(page, 'Download the changes');
  expect(name).toBe('changes.csv');
  expect(text.split('\r\n')).toEqual([
    '\uFEFFwhat,order_id,column,old value,new value',
    "Changed,A1,status,Open,'=1+1",
    'Changed,A2,status,Open,',
    'Added,A4,,,',
    'Removed,A3,,,',
    '',
  ]);
});

test('AC-30: the first 100 changes are shown, and how many more there are', async ({
  page,
}) => {
  const fileOf = (many, status) =>
    `order_id,status\n${Array.from({ length: many }, (_, i) => `A${i + 1},${status}\n`).join('')}`;
  const lines = theChanges(page).getByRole('row');
  const more = theChanges(page).getByText(/^And [\d,]+ more\./);
  await startCompared(page, fileOf(100, 'Open'), fileOf(100, 'Paid'));
  // With the headings.
  await expect(lines).toHaveCount(101);
  await expect(more).toHaveCount(0);

  await openBoth(page, fileOf(1240, 'Open'), fileOf(1240, 'Paid'));
  await compare(page);
  await expect(more).toHaveText(
    'And 1,140 more. Download the changes to see them all.',
  );
  await expect(lines).toHaveCount(101);
  await expect(lines.last()).toContainText('A100');
  const { text } = await download(page, 'Download the changes');
  expect(text.trimEnd().split('\r\n')).toHaveLength(1241);
});

test('AC-31: a comparison with everything in order is ready', async ({
  page,
}) => {
  await tool.start(page, [
    comparisonOf({}, ['order_id', { name: 'discount', where: 'new' }]),
  ]);
  await expectStatus(page, 'Look at a column');
  await type(page, "Why it's fine, column 2", REASON);
  await expectReady(page);
});

test('AC-32: a refresh keeps the work and the open comparison', ({ page }) =>
  check.refresh(page));

test('AC-33: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-34: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-35: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-36: a ready comparison is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-37: the CSV has a row for each column', ({ page }) => check.csv(page));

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

test('AC-50: Undo of an import goes away once an imported comparison is changed', ({
  page,
}) => check.undoGone(page));

test('AC-51: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-52: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-53: the instructions pasted into Import give one ready comparison', ({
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

test('AC-58: a comparison is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-59: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-60: the samples show every status', ({ page }) => check.samples(page));

test('AC-61: changing a sample leaves my own comparisons alone', ({ page }) =>
  check.ownApart(page));

test('a file that was opened can be taken back', async ({ page }) => {
  await startCompared(page);
  await openFile(page, 'new', 'other,order_id\n1,A1\n');
  await expectFile(page, 'new', '1 row, 2 columns');
  await expectColumns(page, ['order_id', 'status', 'total', 'other']);
  await undo(page).click();
  await expectFile(page, 'new', '3 rows, 3 columns');
  await expectColumns(page, ['order_id', 'status', 'total']);
  await expectCounts(page, ['3 columns', '2 changed', '1 added', '1 removed']);
  // The file that is here now is not the one of these counts.
  await expect(theChanges(page)).toHaveCount(0);
  await compareButton(page).click();
  await expect(exactly(page, 'Open both files first.')).toBeVisible();
});

test('another file with the same name and size is compared, without Undo', async ({
  page,
}) => {
  await startCompared(page);
  await openFile(page, 'new', OLD);
  await expect(summary(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
  await compare(page);
  await expectCounts(page, ['3 columns', '0 changed', '0 added', '0 removed']);
});

test('a first row that looks like data is named', async ({ page }) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(page, 'old', 'Ann,ann@example.com\nBo,bo@example.com\n');
  await expect(alert(page)).toContainText(
    'The first row of the old file looks like data, not like headings.',
  );
  await undo(page).click();
  await expect(region(page, 'The old file')).toContainText('No file yet.');
  await expect
    .poll(() => page.evaluate(() => JSON.stringify({ ...localStorage })))
    .not.toContain('ann@');
});

test('after comparing, the summary is next', async ({ page }) => {
  await startCompared(page);
  await expect(
    page.getByRole('button', { name: 'Copy summary', exact: true }),
  ).toBeFocused();
});

test('a column that was deleted is named as left out', async ({ page }) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openBoth(page, 'id,a,c\n1,x,1\n', 'id,a,c\n1,y,1\n');
  await useFor(page, 1, 'Makes a row unique');
  await page.getByRole('button', { name: 'Delete column 2' }).click();
  await compare(page);
  await expectColumns(page, ['id', 'c', 'a']);
  await expect(summary(page).getByRole('listitem')).toHaveText([
    'This column was left out: a.',
  ]);
});

import { CAN_MISS } from '../src/tools/csv-masker/findings.js';
import { sheet } from '../src/tools/csv-masker/logic.js';
import {
  HEADER,
  ORDERS,
  ORDERS_TEXT,
} from '../src/tools/csv-masker/testPlan.js';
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

// Every criterion in specs/csv-masker.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

const tool = toolFor(sheet, {
  id: 'csv-masker',
  titleLabel: 'Name of the plan',
  status: 'Open a file',
  statuses: [
    'Open a file',
    'Name every column',
    'Remove a duplicate column',
    'Choose for every column',
    'Look at a column',
    'Check the copy',
    'Look at the matches',
    'Look at the rows that stand out',
    'Ready',
  ],
  table: 'columns',
  label: 'Column',
  other: { part: 'why', value: 'Nobody can look it up' },
  good: { title: ORDERS.title, text: ORDERS_TEXT },
  csv: {
    name: 'masking-plans.csv',
    header: HEADER,
    items: [
      {
        title: 'Shop',
        file: '2 rows, 2 columns.',
        rows: [
          { name: 'Paid "now"', use: 'keep', found: 'name', alone: '2' },
          { name: '=1+1', word: 'Client' },
        ],
      },
    ],
    lines: [
      `Nothing in it${','.repeat(14)}Open a file,1`,
      `Shop,"'2 rows, 2 columns.",,,,1,"Paid ""now""",Keep,,,Names,2,,,Choose for every column,2`,
      `Shop,"'2 rows, 2 columns.",,,,2,'=1+1,,Client,,,,,,Choose for every column,2`,
    ],
  },
  skill: 'plan-csv-masking',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never ask for the rows of the file',
    'Never call the result anonymous',
    'Never choose "Keep" without saying what it could give away',
  ],
  // The example under "Exports" in the spec.
  example: { title: ORDERS.title, detail: '6 columns.' },
  stops: [
    'The file',
    // The spec doesn't say which of the two it is after a refresh.
    expect.stringMatching(/^Open (a CSV|another) file$/),
    // "Use the suggestions" has nothing to do when every column has a choice.
    'What we noticed',
    'Check the copy',
    ...[1, 2, 3, 4, 5, 6].flatMap((number) => [
      `Column, column ${number}`,
      `What to do with it, column ${number}`,
      `Made-up name, column ${number}`,
      `Why it can stay, column ${number}`,
      `Delete column ${number}`,
    ]),
    'Add a column',
    'Add several at once',
    'What the copy still gives away',
    // Without the file there is no note: only the check knows what it may not say.
    'Why these rows can be shared',
    'The masked copy',
    'The note to send along',
  ],
  // Only a masked column has a made-up name, and only one that stays a reason.
  absent: ORDERS.columns.flatMap(({ use }, index) => [
    ...(use === 'mask' ? [] : [`Made-up name, column ${index + 1}`]),
    ...(use === 'mask' || use === 'remove'
      ? [`Why it can stay, column ${index + 1}`]
      : []),
  ]),
  heading: 'Share the file, not the people in it',
  text: 'Start a plan, open a CSV file and choose what happens with each column: keep it, mask it, remove it or make it less exact. You get a masked copy, and you see what it still gives away. Your file stays on this device, and its rows are never saved.',
  samples: 15,
});
const { check } = tool;

test('AC-1: the first masking plan is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new masking plan goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted masking plan comes back in its place', ({ page }) =>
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

test('AC-10: a masking plan with 100 columns is full, and says so', ({
  page,
}) => check.full(page));

const REASON = 'We looked into it.';
const YES = 'Yes, these are headings';
const NO = 'No, there are no headings';
const DOWNLOAD = 'Download the masked copy';
const REAL = 'Download the real values';
const WHY_UNIQUE = 'Why these rows can be shared';
const QUESTION =
  'Are these the column headings? If this row holds someone\'s details, choose "No". Otherwise those details are saved as headings.';
const NOT_SAVED =
  'The rows of your file are never saved. Open it again to make a copy.';
const OPEN_AGAIN = 'Open the file again to make the copy.';

const region = (page, name) => page.getByRole('region', { name, exact: true });
const theFile = (page) => region(page, 'The file');
const noticed = (page) => region(page, 'What we noticed');
const givesAway = (page) => region(page, 'What the copy still gives away');
const theCopy = (page) => region(page, 'The masked copy');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const exactly = (page, words) => page.getByText(words, { exact: true });
// The input is hidden, so it is found by its place.
const giveFile = (page, content, name = 'orders.csv') =>
  theFile(page)
    .locator('input[type="file"]')
    .setInputFiles({
      name,
      mimeType: 'text/csv',
      buffer: Buffer.from(content),
    });
// Opens a file and says whether its first row holds the headings.
async function openFile(page, content, size, { answer = YES, name } = {}) {
  await giveFile(page, content, name);
  await press(page, answer);
  await expect(theFile(page)).toContainText(size);
}
const use = (page, number) =>
  choice(page, `What to do with it, column ${number}`);
// choices: the words for each column, in order.
async function choose(page, choices) {
  for (const [index, label] of choices.entries()) {
    await use(page, index + 1).selectOption({ label });
  }
}
const expectUses = async (page, uses) => {
  for (const [index, value] of uses.entries()) {
    await expect(use(page, index + 1)).toHaveValue(value);
  }
};
// The callout has this button too, above it.
const checkButton = (page) =>
  region(page, 'What we noticed').getByRole('button', {
    name: 'Check the copy',
    exact: true,
  });
async function checkCopy(page) {
  await checkButton(page).click();
  await expect(givesAway(page)).toContainText(
    'This copy is masked, but it can still point to a person when someone combines it with what they already know.',
  );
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
  await expect(button(page, DOWNLOAD)).toBeVisible();
}
const expectNoCopy = async (page) => {
  await expect(button(page, DOWNLOAD)).toHaveCount(0);
  await expect(button(page, REAL)).toHaveCount(0);
  await expect(theCopy(page).getByRole('table')).toHaveCount(0);
};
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
// The first rows of the copy on the page, with the headings.
const expectTable = (page, rows) =>
  expect
    .poll(() =>
      theCopy(page)
        .locator('tr')
        .evaluateAll((lines) =>
          lines.map((line) =>
            [...line.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim(),
            ),
          ),
        ),
    )
    .toEqual(rows);
// The id of a plan or a column is random, and one can have "6789" in it.
const withoutIds = (text) =>
  text.replaceAll(/[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}/g, 'an id');

// Everything that the browser keeps of this page.
async function keptIn(page) {
  await page.waitForTimeout(700); // Every change is saved in half a second.
  // The router gives each page a random code, such as "zq281jtu". It says nothing
  // about a file, but it can look like a value that a test searches for.
  const { key, ...state } = await page.evaluate(
    () => window.history.state ?? {},
  );
  expect(key ?? 'default').toMatch(/^[a-z0-9]{1,8}$/);
  const kept = await page.evaluate(
    async (inHistory) =>
      JSON.stringify([
        { ...localStorage },
        { ...sessionStorage },
        document.cookie,
        document.title,
        window.location.href,
        inHistory,
        window.name,
        await window.indexedDB.databases(),
        await window.caches?.keys().catch(() => []),
      ]),
    state,
  );
  return withoutIds(kept);
}

// No two rows are the same here, and each value has something to look for.
const SECRET_FILE = `last_name,contact,phone,street,member_id,card,dob,notes,city
Zqann Zqlee,zqann@zqmail.com,555-010-9876,12 Zqroad Street,MB-778899,4111111111111111,1987-06-05,Zqcalled twice,Zqtown
Zqbo Zqyang,zqbo@zqmail.com,555-010-6543,4 Zqhill Avenue,MB-665544,4222222222222,1987-11-23,Zqangry,Zqtown
`;
const PRIVATE_VALUES =
  /zqann|zqlee|zqbo|zqyang|zqmail|zqroad|zqhill|zqcalled|zqangry|010-9876|010-6543|mb-778899|mb-665544|411111111|422222222|1987-06|1987-11/i;
const KEPT_VALUE = /zqtown/i;
const FILE_NAME = /zqfile/i;
// Masks it with the suggestions, up to a copy that can be downloaded.
async function maskSecrets(page) {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(page, SECRET_FILE, '2 rows, 9 columns.', {
    name: 'Zqfile of Zqann.csv',
  });
  await press(page, 'Use the suggestions');
  await use(page, 9).selectOption({ label: 'Keep' });
  await checkCopy(page);
  await expectReady(page);
}

test('AC-11: nothing is saved until I say whether the first row holds the headings', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  const before = await tool.savedWork(page);
  await giveFile(
    page,
    'Zqann,zqann@example.com\nZqbo,zqbo@example.com\n',
    'Zqfile.csv',
  );
  await expect(exactly(page, QUESTION)).toBeVisible();
  await expect(
    exactly(page, 'This row looks like data, not headings.'),
  ).toBeVisible();
  await expect(theFile(page)).toContainText('zqann@example.com');
  await expect(theFile(page)).not.toContainText('zqbo@example.com');
  await expectColumns(page, []);
  expect(await keptIn(page)).not.toMatch(/zq/i);
  expect(await tool.savedWork(page)).toEqual(before);
  // Without an answer nothing is left after a refresh either.
  await page.reload();
  await expect(tool.title(page)).toHaveValue('Mine');
  await expectColumns(page, []);
  await expect(page.getByText(/zqann/i)).toHaveCount(0);
});

test('R8: a row with headings gets no warning, and fills the columns', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await expect(
    exactly(
      page,
      'Your file is read on this device. Its rows and its name are never saved.',
    ),
  ).toBeVisible();
  await giveFile(page, 'city,,city\nBoston,x,y\n');
  await expect(exactly(page, QUESTION)).toBeVisible();
  await expect(
    exactly(page, 'This row looks like data, not headings.'),
  ).toHaveCount(0);
  await press(page, YES);
  await expect(theFile(page)).toContainText('1 row, 3 columns.');
  await expectColumns(page, ['city', 'Column 2', 'city (2)']);
  await expectUses(page, ['', '', '']);
  await expect(button(page, 'Open another file')).toBeVisible();
  await expect(exactly(page, QUESTION)).toHaveCount(0);
});

test('AC-12: in a file without headings, the first row is one like the others', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(
    page,
    'Zqann,zqann@example.com,Boston\nZqbo,zqbo@example.com,Boston\n',
    '2 rows, 3 columns.',
    { answer: NO },
  );
  await expectColumns(page, ['Column 1', 'Column 2', 'Column 3']);
  await choose(page, ['Mask', 'Mask', 'Keep']);
  await type(page, 'Made-up name, column 1', 'Client');
  await checkCopy(page);
  await expectReady(page);
  const { text } = await download(page, DOWNLOAD);
  expect(text.split('\r\n')).toEqual([
    '\uFEFFColumn 1,Column 2,Column 3',
    'Client 1,Email 1,Boston',
    'Client 2,Email 2,Boston',
    '',
  ]);
  expect(await keptIn(page)).not.toMatch(/zq/i);
});

test('AC-13: it names each column that looks private, and says it can miss some', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(page, SECRET_FILE, '2 rows, 9 columns.');
  for (const words of [
    'last_name looks like it holds names.',
    'contact looks like it holds email addresses.',
    'phone looks like it holds phone numbers.',
    'street looks like it holds addresses.',
    'member_id looks like it holds IDs.',
    'card looks like it holds card numbers.',
    'dob looks like it holds birth dates.',
    'notes looks like it holds text that people typed.',
    'It can have names in it that nobody expects.',
    'This list can miss some. Look at every column yourself.',
  ]) {
    await expect(noticed(page)).toContainText(words);
  }
  await expect(noticed(page)).not.toContainText('city');
  await expect(noticed(page)).not.toContainText(PRIVATE_VALUES);
});

test('R9: without anything that looks private, it still says to look', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(page, 'city\nBoston\n', '1 row, 1 column.');
  await expect(noticed(page)).toContainText(
    'Nothing looks private, but this check can miss things. Look at every column yourself.',
  );
});

test('AC-14: the suggestions are only for what was noticed, and Undo takes them back', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(page, SECRET_FILE, '2 rows, 9 columns.');
  // One that has a choice keeps it.
  await use(page, 2).selectOption({ label: 'Remove' });
  await press(page, 'Use the suggestions');
  await expectUses(page, [
    'mask',
    'remove',
    'mask',
    'mask',
    'mask',
    'mask',
    'year',
    'remove',
    '',
  ]);
  await expectCallout(
    page,
    '1 column still needs a choice: "city". Would it help someone find out who a row is about? If so, mask it, remove it or make it less exact.',
  );
  await undo(page).click();
  await expectUses(page, ['', 'remove', '', '', '', '', '', '', '']);
});

test('AC-15: a file that cannot be used says why, and nothing changes', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(page, 'city\nBoston\n', '1 row, 1 column.');
  const before = await tool.savedWork(page);
  for (const [name, content, problem] of [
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
  ]) {
    await giveFile(page, content, name);
    await expect(alert(page)).toContainText(problem);
    await expect(exactly(page, QUESTION)).toHaveCount(0);
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
  }
  await expect(theFile(page)).toContainText('1 row, 1 column.');
  expect(await tool.savedWork(page)).toEqual(before);
});

test('R8: columns that do not fit change nothing', async ({ page }) => {
  await tool.start(page, [
    {
      title: 'Mine',
      rows: Array.from({ length: 99 }, (_, i) => `own${i}`),
    },
  ]);
  const before = await tool.savedWork(page);
  await giveFile(page, 'city,job\nBoston,cook\n');
  await press(page, YES);
  await expect(
    page.getByText(
      "Together, this plan and this file have more than 100 columns. First delete the columns in the plan that aren't in the file.",
    ),
  ).toBeVisible();
  expect(await tool.savedWork(page)).toEqual(before);
});

test('AC-16: with the next file my choices stay, the check goes, and a new column has no choice', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(
    page,
    'last_name,job\nAnn Lee,cook\nBo Yang,pilot\n',
    '2 rows, 2 columns.',
  );
  await choose(page, ['Mask', 'Keep']);
  await type(page, 'Made-up name, column 1', 'Client');
  await checkCopy(page);
  await type(page, WHY_UNIQUE, REASON);
  await expectReady(page);
  await expectCounts(page, ['2 columns', '0 without a choice', '2 stand out']);

  await openFile(
    page,
    'city,last_name,job\nBoston,Cy Poe,cook\n',
    '1 row, 3 columns.',
  );
  await expectColumns(page, ['last_name', 'job', 'city']);
  await expectUses(page, ['mask', 'keep', '']);
  await expect(field(page, 'Made-up name, column 1')).toHaveValue('Client');
  await expect(field(page, WHY_UNIQUE)).toHaveValue('');
  await expectCounts(page, ['3 columns', '1 without a choice', '0 stand out']);
  await expectNoCopy(page);
  await use(page, 3).selectOption({ label: 'Remove' });
  await expectStatus(page, 'Check the copy');
  await expectNoCopy(page);
});

test('AC-17: one column without a choice, and there is no copy', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(
    page,
    'city,job\nBoston,cook\nBoston,cook\n',
    '2 rows, 2 columns.',
  );
  await expectCallout(
    page,
    '2 columns still need a choice. The first is "city". Would it help someone find out who a row is about? If so, mask it, remove it or make it less exact.',
  );
  await use(page, 1).selectOption({ label: 'Keep' });
  await expectCallout(
    page,
    '1 column still needs a choice: "job". Would it help someone find out who a row is about? If so, mask it, remove it or make it less exact.',
  );
  await expectStatus(page, 'Choose for every column');
  await checkButton(page).click();
  await expect(
    exactly(page, 'Choose what to do with every column first.'),
  ).toBeVisible();
  await expect(theCopy(page)).toContainText(
    'You can download the copy here when the plan is ready. The next step is at the top of the page. The buttons there save only your plan.',
  );
  await expectNoCopy(page);
  await expectStatus(page, 'Choose for every column');
});

test('AC-18: a kept column that looks private needs a reason, "Mask" or "Remove"', async ({
  page,
}) => {
  const message =
    '"contact" looks like it holds email addresses. Mask it, remove it, or say why it can stay.';
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(page, 'contact\nann@example.com\n', '1 row, 1 column.');
  await use(page, 1).selectOption({ label: 'Keep' });
  await expectCallout(page, message);
  await expectStatus(page, 'Look at a column');
  await expectNoCopy(page);

  await pressCallout(page, 'Go to column 1');
  await expect(page.locator(':focus')).toHaveAttribute(
    'aria-label',
    /, column 1$/,
  );
  await type(page, 'Why it can stay, column 1', REASON);
  await expectStatus(page, 'Check the copy');
  await type(page, 'Why it can stay, column 1', '   ');
  await expectCallout(page, message);
  for (const label of ['Mask', 'Remove']) {
    await use(page, 1).selectOption({ label });
    await expectStatus(page, 'Check the copy');
    await use(page, 1).selectOption({ label: 'Keep' });
    await expectCallout(page, message);
  }
});

test('AC-19: the same value gets the same made-up one, also in another column', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(
    page,
    'sender,receiver,city\nAnn Lee,Bo Yang,Boston\nBo Yang,ANN LEE,Boston\nann lee,Cy Poe,Boston\n',
    '3 rows, 3 columns.',
  );
  await choose(page, ['Mask', 'Mask', 'Keep']);
  for (const number of [1, 2]) {
    await type(page, `Made-up name, column ${number}`, 'Client');
  }
  await checkCopy(page);
  await expectTable(page, [
    ['sender', 'receiver', 'city'],
    ['Client 1', 'Client 2', 'Boston'],
    ['Client 2', 'Client 1', 'Boston'],
    ['Client 1', 'Client 3', 'Boston'],
  ]);
});

test('AC-20: a removed column is not in the copy, and neither is its heading', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(
    page,
    'city,secret,job\nBoston,hush,cook\nBoston,quiet,cook\n',
    '2 rows, 3 columns.',
  );
  await choose(page, ['Keep', 'Remove', 'Keep']);
  await checkCopy(page);
  await expectReady(page);
  await expectTable(page, [
    ['city', 'job'],
    ['Boston', 'cook'],
    ['Boston', 'cook'],
  ]);
  const { text } = await download(page, DOWNLOAD);
  expect(text).toBe('\uFEFFcity,job\r\nBoston,cook\r\nBoston,cook\r\n');
});

test('AC-21: less exact choices leave the year, the month, a round number or the start', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  const line = '2027-05-03,2027-06-09,34,"1,234","1,234",10115\n';
  await openFile(
    page,
    `visit,signup,age,paid,spent,zip\n${line}${line}`,
    '2 rows, 6 columns.',
  );
  await choose(page, [
    'Only the year',
    'Only the year and month',
    'Round down to 10s',
    'Round down to 100s',
    'Round down to 1,000s',
    'Only the first 3 characters',
  ]);
  await checkCopy(page);
  await expectReady(page);
  const cells = ['2027', '2027-06', '30', '1200', '1000', '101'];
  await expectTable(page, [
    ['visit', 'signup', 'age', 'paid', 'spent', 'zip'],
    cells,
    cells,
  ]);
  const { text } = await download(page, DOWNLOAD);
  expect(text).not.toMatch(/05-03|06-09|34|10115/);
});

test('AC-22: a value that cannot be read is hidden, and counted', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(
    page,
    'due,amount,size\nsoon,many,abc\nlater,few,abc\n',
    '2 rows, 3 columns.',
  );
  await choose(page, [
    'Only the year',
    'Round down to 10s',
    'Only the first 3 characters',
  ]);
  await checkCopy(page);
  for (const name of ['due', 'amount', 'size']) {
    await expect(givesAway(page)).toContainText(
      `In ${name}, 2 values couldn't be read, so the copy says "(hidden)" instead.`,
    );
  }
  const hidden = Array(3).fill('(hidden)');
  await expectTable(page, [['due', 'amount', 'size'], hidden, hidden]);
  const { text } = await download(page, DOWNLOAD);
  expect(text).not.toMatch(/soon|later|many|few|abc/);
});

test('AC-23: a masked name that is still in a kept column stops the copy, also with a reason', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  // Once alone in another letter case, once in a sentence, and once by one of its
  // words. "Leeson" is no "Lee".
  await openFile(
    page,
    'last_name,city\nZqann Lee,Boston\nZqbo Yang,zqann lee\nCy Poe,Ask Zqbo Yang first\nDi Fox,Zqann Leeson\nEd Ray,Boston\n',
    '5 rows, 2 columns.',
  );
  await choose(page, ['Mask', 'Keep']);
  await checkCopy(page);
  const message =
    'In "city", 3 rows may still show something that you hide. Look at each match. Then mask or remove "city", or say that it\'s a coincidence.';
  await expectCallout(page, message);
  await expectStatus(page, 'Look at the matches');
  await expectNoCopy(page);
  await type(page, 'Why it can stay, column 2', REASON);
  await type(page, WHY_UNIQUE, REASON);
  await expectCallout(page, message);
  await expectStatus(page, 'Look at the matches');
  await expectNoCopy(page);
  // The messages name the column, never the value.
  await expect(callout(page)).not.toContainText(/zq/i);
  await expect(givesAway(page)).not.toContainText(/zq/i);

  await use(page, 2).selectOption({ label: 'Remove' });
  await checkCopy(page);
  await expectReady(page);
});

test('AC-24: rows that stand out are counted before the download, and need a reason', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(
    page,
    'city,job\nBoston,cook\nBoston,cook\nBoston,judge\nChicago,pilot\nBoston,cook\n',
    '5 rows, 2 columns.',
  );
  await choose(page, ['Keep', 'Keep']);
  await checkCopy(page);
  for (const words of [
    '2 of 5 rows have a mix of values that no other row has: city, job.',
    'city: 1 row has a value that no other row has.',
    'job: 2 rows have a value that no other row has.',
  ]) {
    await expect(givesAway(page)).toContainText(words);
  }
  await expect(givesAway(page)).not.toContainText(/judge|pilot|Chicago/);
  await expectCounts(page, ['2 columns', '0 without a choice', '2 stand out']);
  await expectCallout(
    page,
    '2 rows have a mix of kept values that no other row has. Someone who knows a few facts could find a person that way. Make a column less exact, or say why these rows can be shared.',
  );
  await expectStatus(page, 'Look at the rows that stand out');
  await expectNoCopy(page);

  await pressCallout(page, `Go to "${WHY_UNIQUE}"`);
  await expect(field(page, WHY_UNIQUE)).toBeFocused();
  await type(page, WHY_UNIQUE, REASON);
  await expectReady(page);
  await type(page, WHY_UNIQUE, '');
  await expectStatus(page, 'Look at the rows that stand out');
  await expectNoCopy(page);
});

// Two rows that are ready to copy, with a column to mask and one to keep.
const PAIR = 'last_name,city\nZqann Lee,Boston\nZqbo Yang,Boston\n';
async function startReady(page) {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(page, PAIR, '2 rows, 2 columns.');
  await choose(page, ['Mask', 'Keep']);
  await checkCopy(page);
  await expectReady(page);
}

const theMatches = (page) => region(page, 'The matches');
const matchesIn = (page, column) =>
  theMatches(page).getByRole('group', { name: `Matches in ${column}` });
const COINCIDENCE = /^It's a coincidence: /;
const NEVER = 'This is never a coincidence. Mask or remove this column.';
const LOOK = 'Look at the matches';
const SEE_AGAIN =
  'The matches are never saved. Open the file again and check the copy to see them.';
// The first word is one that nobody else has. The rest has every kind of match.
const CLINIC = `patient,phone,member_id,town,login,card_end,notes
Mary Zqonkwo,555-010-6789,123456789,Austin,mzqonkwo,4821,"Mrs. Zqonkwo called, will be back"
Will Zqcarter,555-010-4821,223456780,Maryland,staff,1987,ref id123456789
Bo Zqyang,555-010-1987,323456781,Austin,info,6789,Will do
`;
const CLINIC_USES = [
  'Mask',
  'Remove',
  'Remove',
  'Keep',
  'Keep',
  'Keep',
  'Keep',
];
// Opens a file, chooses, gives each reason that is asked for, and checks the copy.
async function checkFile(page, content, size, choices) {
  await openFile(page, content, size);
  await choose(page, choices);
  await checkCopy(page);
  for (const [index, choice] of choices.entries()) {
    const why = field(page, `Why it can stay, column ${index + 1}`);
    if (choice === 'Keep' && (await why.count()) > 0) {
      await type(page, `Why it can stay, column ${index + 1}`, REASON);
    }
  }
  await type(page, WHY_UNIQUE, REASON);
}
async function startClinic(page) {
  await tool.start(page, [{ title: 'Mine' }]);
  await checkFile(page, CLINIC, '3 rows, 7 columns.', CLINIC_USES);
}

test('AC-64, AC-66, AC-67, AC-68 and AC-69: each match has its row, what it is and the text around it', async ({
  page,
}) => {
  await startClinic(page);
  await expectStatus(page, LOOK);
  await expectNoCopy(page);
  // "Maryland" is no "Mary", and "info" is a shared mailbox.
  await expect(matchesIn(page, 'town')).toHaveCount(0);
  await expect(matchesIn(page, 'login').getByRole('listitem')).toHaveCount(1);
  await expect(matchesIn(page, 'login')).toContainText(
    '"mzqonkwo" It looks like a username from a name or an email address that you hide.',
  );
  const ends = matchesIn(page, 'card_end').getByRole('listitem');
  await expect(ends).toHaveCount(3);
  await expect(ends.last()).toContainText(
    `"6789" It's the last 4 digits of a number that you hide.`,
  );
  await expect(ends.last()).toContainText('Row 4.');
  const notes = matchesIn(page, 'notes').getByRole('listitem');
  await expect(notes.first()).toContainText(
    `"Zqonkwo" It's part of a name that you hide.`,
  );
  await expect(notes.first()).toContainText(
    'Row 2. In row 2, the value you hide is in the same row.',
  );
  await expect(notes.first()).toContainText(
    'Mrs. Zqonkwo called, will be back',
  );
  await expect(
    notes.filter({
      hasText: `"id123456789" It's a number that you hide, with something around it.`,
    }),
  ).toContainText('Row 3.');
  // The callout goes there.
  await pressCallout(page, LOOK);
  await expect(
    page.locator('[data-field-id$="-matches"]').first(),
  ).toBeFocused();
});

test('AC-65 and AC-70: a common word is asked about once, and an answer can be changed', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await checkFile(
    page,
    'patient,plan\nWill Zqcarter,\nBo Zqyang,Will do\n,We will\n',
    '3 rows, 2 columns.',
    ['Mask', 'Keep'],
  );
  const match = theMatches(page).getByRole('listitem');
  await expect(match).toHaveCount(1);
  await expect(match).toContainText(
    `It could be a name that you hide. It's also a short or common word.`,
  );
  await expect(match).toContainText('Rows 3 and 4.');
  await expectNoCopy(page);
  await match.getByRole('button', { name: COINCIDENCE }).click();
  await expect(match).toContainText("You said it's a coincidence.");
  await expect(givesAway(page)).toContainText(
    'You called 1 match a coincidence.',
  );
  await expectReady(page);
  const change = match.getByRole('button', { name: /^Change this answer: / });
  await change.click();
  await expectNoCopy(page);
  await expectStatus(page, LOOK);
});

test('AC-71 and AC-73: the rest is answered after a question, but never a whole email address or a match in the same row', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await checkFile(
    page,
    'patient,email,notes\nMary Zqonkwo,zq1@example.com,Zqonkwo called\nIvy Zqcarter,zq2@example.com,Ask Zqyang\nLena Zqyang,zq3@example.com,Ask Zqcarter\nOmar Zqpoe,zq4@example.com,See zq1@example.com\nEda Zqlin,zq5@example.com,Ivy Zqcarter rang\n',
    '5 rows, 3 columns.',
    ['Mask', 'Remove', 'Keep'],
  );
  const notes = matchesIn(page, 'notes');
  await expect(notes.getByRole('listitem')).toHaveCount(5);
  const email = notes.getByRole('listitem').filter({ hasText: NEVER });
  await expect(email).toHaveCount(1);
  await expect(email).toContainText(
    `"zq1@example.com" It's a whole email address that you hide.`,
  );
  await expect(email.getByRole('button')).toHaveCount(0);

  await notes.getByRole('button', { name: /^Answer [\d,]+ at once/ }).click();
  await expect(notes).toContainText(
    'Did you read them? This calls 2 matches in "notes" a coincidence.',
  );
  await expect(button(page, 'Cancel')).toBeFocused();
  await press(page, 'Cancel');
  await expect(notes.getByRole('heading')).toBeFocused();
  await expect(notes.getByText("You said it's")).toHaveCount(0);
  await notes.getByRole('button', { name: /^Answer [\d,]+ at once/ }).click();
  await press(page, 'Yes, call these a coincidence');
  await expect(notes.getByText("You said it's a coincidence.")).toHaveCount(2);
  // The one in the same row and the whole name can only be answered by themselves.
  const open = notes.getByRole('button', { name: COINCIDENCE });
  await expect(open).toHaveCount(2);
  await open.first().click();
  await open.click();
  await expect(notes.getByText("You said it's a coincidence.")).toHaveCount(4);
  await expectNoCopy(page);
  await expectStatus(page, LOOK);
});

test('AC-72: "Remove this column" removes it, and the next check has no match in it', async ({
  page,
}) => {
  await startClinic(page);
  for (const column of ['login', 'card_end', 'notes']) {
    await matchesIn(page, column)
      .getByRole('button', { name: `Remove this column: ${column}` })
      .click();
    await expect(theMatches(page)).toHaveCount(0);
    await expect(checkButton(page)).toBeFocused();
    await checkCopy(page);
  }
  await expectUses(page, [
    'mask',
    'remove',
    'remove',
    'keep',
    'remove',
    'remove',
    'remove',
  ]);
  await expect(theMatches(page)).toHaveCount(0);
  await expectReady(page);
});

test('AC-74 and AC-80: no match is saved or in a download, and there is no note while one is open', async ({
  page,
}) => {
  await startClinic(page);
  await expect(button(page, 'Copy the note')).toHaveCount(0);
  await expect(button(page, 'Download this list')).toHaveCount(0);
  await matchesIn(page, 'login')
    .getByRole('button', { name: COINCIDENCE })
    .click();
  expect(await keptIn(page)).not.toMatch(/zq|123456789|6789/i);
  await expect(callout(page)).not.toContainText(/zq/i);
  await expect(givesAway(page)).not.toContainText(/zq/i);
  // On a phone the backup is with the list.
  const csv = await download(page, 'Download CSV');
  await tool.showList(page);
  const backup = await download(page, 'Download backup');
  expect(withoutIds(csv.text + backup.text)).not.toMatch(/zq|123456789|6789/i);
  await tool.open(page, 'Mine');

  await page.reload();
  await expect(tool.title(page)).toHaveValue('Mine');
  await expect(theMatches(page)).toContainText(SEE_AGAIN);
  await expect(page.getByText(/zq/i)).toHaveCount(0);
  await expectNoCopy(page);
});

test('AC-75: with thousands of matches each match and row can be reached', async ({
  page,
}) => {
  const names = Array.from(
    { length: 1000 },
    (_, index) =>
      `Zq${[100, 10, 1].map((by) => 'abcdefghij'[Math.floor(index / by) % 10]).join('')}`,
  );
  const rows = names.flatMap((name, index) => [
    `Ivy ${name},`,
    `,See ${names[(index + 1) % 1000]}`,
    ...(index < 30 ? [',Ask Zqaaa'] : []),
  ]);
  await tool.start(page, [{ title: 'Mine' }]);
  await checkFile(
    page,
    `patient,notes\n${rows.join('\n')}\n`,
    '2,030 rows, 2 columns.',
    ['Mask', 'Keep'],
  );
  const matches = matchesIn(page, 'notes').getByRole('listitem');
  await expect(matches).toHaveCount(20);
  await press(page, 'Show 20 more');
  await expect(matches).toHaveCount(40);
  await expect(matches.nth(20).getByRole('button').first()).toBeFocused();
  const many = matches.filter({ hasText: 'and 21 more' });
  await many.getByRole('button', { name: 'Show all 31 rows' }).click();
  await expect(page.locator('li:focus')).toContainText('Rows 4, ');
  await expect(many).toHaveCount(0);
  await matchesIn(page, 'notes')
    .getByRole('button', { name: /^Answer [\d,]+ at once/ })
    .click();
  await expect(matchesIn(page, 'notes')).toContainText(
    'This calls 1,000 matches in "notes" a coincidence.',
  );
  await press(page, 'Yes, call these a coincidence');
  await expectReady(page);
});

test('AC-76: the page says what the check can miss, before the download', async ({
  page,
}) => {
  await startReady(page);
  for (const part of [givesAway(page), theCopy(page)]) {
    await expect(part).toContainText('This check can miss:');
    for (const words of CAN_MISS) await expect(part).toContainText(words);
    await expect(part).toContainText('Read the copy before you share it.');
  }
});

test('AC-77 and AC-78: a hidden word in a heading, the title, a reason or a made-up name is named', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await checkFile(
    page,
    'patient,zqonkwo_score\nMary Zqonkwo,5\nBo Zqyang,5\n',
    '2 rows, 2 columns.',
    ['Mask', 'Keep'],
  );
  const match = theMatches(page).getByRole('listitem');
  await expect(match).toContainText(`"zqonkwo" It's part of a name`);
  await expect(match).toContainText('The heading.');
  await expectNoCopy(page);
  await match.getByRole('button', { name: COINCIDENCE }).click();
  await expect(button(page, DOWNLOAD)).toBeVisible();
  await type(page, WHY_UNIQUE, 'Ask Zqyang');
  await expect(
    page.getByText(
      'The reason for the rows that stand out has "Zqyang" in it.',
    ),
  ).toBeVisible();
  await type(page, WHY_UNIQUE, REASON);
  await type(page, 'Made-up name, column 1', 'Zqyang');
  await checkButton(page).click();
  await expect(
    page.getByText(
      'The made-up name for "patient" is also a value that you hide. Choose another word.',
    ),
  ).toBeVisible();
  await expectNoCopy(page);
});

test('AC-79: the answers stay for another check of the same file, and go with another file', async ({
  page,
}) => {
  const FILE = 'patient,notes\nMary Zqonkwo,\nBo Zqyang,Ask Zqonkwo\n';
  await tool.start(page, [{ title: 'Mine' }]);
  await checkFile(page, FILE, '2 rows, 2 columns.', ['Mask', 'Keep']);
  const match = theMatches(page).getByRole('listitem');
  await match.getByRole('button', { name: COINCIDENCE }).click();
  await type(page, 'Made-up name, column 1', 'Client');
  await checkCopy(page);
  await expect(match).toContainText("You said it's a coincidence.");
  await expectReady(page);
  await openFile(page, FILE, '2 rows, 2 columns.');
  await checkCopy(page);
  await expect(match).toHaveCount(1);
  await expect(match).not.toContainText("You said it's");
  await expectNoCopy(page);
});

test('AC-81: a kept first name is no match for itself, but a username is one', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await checkFile(
    page,
    'first_name,last_name,login\nMary,Zqonkwo,mzqonkwo\nLena,Zqyang,staff\n',
    '2 rows, 3 columns.',
    ['Keep', 'Mask', 'Keep'],
  );
  await expect(matchesIn(page, 'first_name')).toHaveCount(0);
  await expect(matchesIn(page, 'login')).toContainText('"mzqonkwo"');
});

test('AC-82: a removed column that looks like nothing was not looked for, and the page says so', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await openFile(
    page,
    'field_7,city\nZqonkwo,Boston\nZqyang,Boston\n',
    '2 rows, 2 columns.',
  );
  await choose(page, ['Remove', 'Keep']);
  await checkCopy(page);
  await expect(givesAway(page)).toContainText(
    `"field_7" is removed and wasn't looked for in the other columns. If it has names or numbers in it, choose "Mask" and check the copy. Then you can remove it.`,
  );
});

test('AC-25: after another choice or name, the check is out of date and the copy is gone', async ({
  page,
}) => {
  await startReady(page);
  await expect(givesAway(page)).toContainText(
    'No row stands out. Every mix of kept values appears at least twice.',
  );
  const changes = [
    () => use(page, 2).selectOption({ label: 'Remove' }),
    () => type(page, 'Made-up name, column 1', 'Client'),
  ];
  for (const change of changes) {
    await change();
    await expectCallout(
      page,
      'Every column has a choice. Now check what the copy still gives away.',
    );
    await expectNoCopy(page);
    await expectStatus(page, 'Check the copy');
    await pressCallout(page, 'Check the copy');
    await expectReady(page);
  }
  await type(page, 'Column, column 1', 'person');
  await expectNoCopy(page);
  await expectStatus(page, 'Check the copy');
});

test('AC-26: a column of the file that is not in the plan is named, and stops the copy', async ({
  page,
}) => {
  await startReady(page);
  await press(page, 'Delete column 1');
  await expectNoCopy(page);
  await checkButton(page).click();
  await expect(
    exactly(
      page,
      '"last_name" is in the file and not in this plan. Open the file again to add it.',
    ),
  ).toBeVisible();
  await expectStatus(page, 'Check the copy');
  await expectNoCopy(page);
});

test('R12: without a file, or with every column removed, it says so', async ({
  page,
}) => {
  await tool.start(page, [
    { title: 'Mine', rows: [{ name: 'city', use: 'remove' }] },
  ]);
  await checkButton(page).click();
  await expect(exactly(page, 'Open the file first.')).toBeVisible();
  await openFile(page, 'city\nBoston\n', '1 row, 1 column.');
  await checkButton(page).click();
  await expect(
    exactly(page, 'Every column is removed, so there is nothing to copy.'),
  ).toBeVisible();
  await expectNoCopy(page);
});

test('R12: a column that is not in the file is named', async ({ page }) => {
  await tool.start(page, [
    { title: 'Mine', rows: [{ name: 'town', use: 'keep' }] },
  ]);
  await openFile(page, 'city\nBoston\nBoston\n', '2 rows, 1 column.');
  await use(page, 2).selectOption({ label: 'Keep' });
  await checkCopy(page);
  await expect(givesAway(page)).toContainText('Not in this file: town.');
  await expectTable(page, [['city'], ['Boston'], ['Boston']]);
});

test('AC-27: the page can be used while it checks, and "Stop" ends it', async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  const slowly = expect.configure({ timeout: 60_000 });
  // The largest file goes through one browser. The others get a smaller one.
  const rows = testInfo.project.name === 'desktop' ? 100_000 : 60_000;
  const lines = Array.from({ length: rows }, (_, i) => `N${i},${i % 50}\n`);
  await tool.start(page, [{ title: 'Mine' }]);
  await giveFile(page, `order,amount\n${lines.join('')}`);
  await slowly(button(page, YES)).toBeVisible();
  await press(page, YES);
  await slowly(theFile(page)).toContainText(
    `${rows.toLocaleString('en-US')} rows, 2 columns.`,
  );
  await choose(page, ['Mask', 'Keep']);

  // Presses "Stop" in the page itself as soon as it is there. From here it could
  // come too late.
  await page.evaluate(() => {
    window.pressed = 0;
    const observer = new MutationObserver(() => {
      const stop = [...document.querySelectorAll('button')].find(
        ({ textContent }) => textContent.trim() === 'Stop',
      );
      if (!stop || !document.body.textContent.includes('Checking')) return;
      observer.disconnect();
      window.pressed += 1;
      stop.click();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await checkButton(page).click();
  await expect.poll(() => page.evaluate(() => window.pressed)).toBe(1);
  await expect(button(page, 'Stop')).toHaveCount(0);
  await expectStatus(page, 'Check the copy');
  await expectNoCopy(page);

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
  await checkButton(page).click();
  // Typed while it checks, or just after it. It has to stay.
  await field(page, WHY_UNIQUE).fill(REASON);
  await slowly(button(page, DOWNLOAD)).toBeVisible();
  await expect(field(page, WHY_UNIQUE)).toHaveValue(REASON);
  const longest = await page.evaluate(() => {
    clearInterval(window.ticks);
    return window.longest;
  });
  expect(longest).toBeLessThan(1000);

  // A choice that changes while it checks: that check says nothing about it.
  await type(page, 'Made-up name, column 1', 'Client');
  await checkButton(page).click();
  await use(page, 1).selectOption({ label: 'Keep' });
  await type(page, 'Why it can stay, column 1', REASON);
  await slowly(button(page, 'Stop')).toHaveCount(0);
  await expectStatus(page, 'Check the copy');
  await expectNoCopy(page);
});

test('AC-27: a message when the check ends leaves the cursor where someone types', async ({
  page,
}) => {
  await startReady(page);
  // In one go, so that the check always ends after the change.
  await page.evaluate(() => {
    const find = (tag, name) =>
      document.querySelector(`${tag}[aria-label="${name}"]`);
    [...document.querySelectorAll('button')]
      .findLast(({ textContent }) => textContent === 'Check the copy')
      .click();
    const use = find('select', 'What to do with it, column 1');
    use.value = 'keep';
    use.dispatchEvent(new Event('change', { bubbles: true }));
    find('textarea', 'Why it can stay, column 1').focus();
  });
  await expect(page.getByRole('alert')).toHaveText(
    'Something changed during the check. Check it again.',
  );
  await expect(field(page, 'Why it can stay, column 1')).toBeFocused();
  await page.keyboard.type(REASON);
  await expect(field(page, 'Why it can stay, column 1')).toHaveValue(REASON);
});

test('AC-27: a file that is read leaves the cursor where someone types', async ({
  page,
}) => {
  const name = field(page, 'Column, column 1');
  await startReady(page);
  // Playwright takes the focus itself when it gives a file, so this does not use it.
  await page.evaluate(() => {
    const files = new DataTransfer();
    files.items.add(new File(['last_name\nLee\n'], 'one.csv'));
    const input = document.querySelector(
      '[aria-label="The file"] input[type="file"]',
    );
    input.files = files.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('textarea[aria-label="Column, column 1"]').focus();
  });
  await expect(button(page, YES)).toBeVisible();
  await expect(name).toBeFocused();
  // In one go, so that the file always opens after the field has the cursor.
  await page.evaluate((words) => {
    [...document.querySelectorAll('button')]
      .find(({ textContent }) => textContent === words)
      .click();
    document.querySelector('textarea[aria-label="Column, column 1"]').focus();
  }, YES);
  await expect(theFile(page)).toContainText('1 row, 1 column.');
  await expect(name).toBeFocused();
});

test('AC-28: a ready plan gives a copy with every row, in which a formula is safe', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  const rows = Array.from({ length: 7 }, (_, i) => `Zq${i},=1+1\n`);
  await openFile(
    page,
    `last_name,total\n${rows.join('')}`,
    '7 rows, 2 columns.',
  );
  await choose(page, ['Mask', 'Keep']);
  await checkCopy(page);
  await expectReady(page);
  // The page shows the first 5.
  await expectTable(page, [
    ['last_name', 'total'],
    ...[1, 2, 3, 4, 5].map((number) => [`Person ${number}`, '=1+1']),
  ]);
  const { name, text } = await download(page, DOWNLOAD);
  expect(name).toBe('masked.csv');
  expect(text.split('\r\n')).toEqual([
    '\uFEFFlast_name,total',
    ...[1, 2, 3, 4, 5, 6, 7].map((number) => `Person ${number},'=1+1`),
    '',
  ]);
});

test('AC-29: no value and no file name is saved, exported, noted, logged or sent', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const said = [];
  page.on('console', (message) => said.push(message.text()));
  page.on('request', (request) =>
    // What the page makes for its own downloads never leaves the browser.
    request.url().startsWith('blob:')
      ? null
      : said.push(`${request.url()} ${request.postData() ?? ''}`),
  );
  await maskSecrets(page);
  await download(page, DOWNLOAD);
  await press(page, 'Download this list');
  await download(page, REAL);

  const markdown = await copied(page, 'Copy as Markdown');
  const csv = await download(page, 'Download CSV');
  // "Copied." can still be there from the one before, so these wait for the text.
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  await press(page, 'Copy the note');
  await expect.poll(clipboard).toMatch(/^#+ Mine/);
  const note = await clipboard();
  await press(page, 'Copy as plain text');
  await expect.poll(clipboard).toMatch(/^Mine/);
  const plain = await clipboard();
  await tool.showList(page);
  const backup = await download(page, 'Download backup');
  const kept = await keptIn(page);
  // The check was saved, so everything else would be too.
  expect(kept).toContain('last_name');
  expect(kept).toContain('2 rows, 9 columns.');

  const all = {
    kept,
    markdown,
    csv: csv.name + csv.text,
    note,
    plain,
    backup: backup.name + backup.text,
    said: said.join('\n'),
  };
  for (const [where, text] of Object.entries(all)) {
    for (const secret of [PRIVATE_VALUES, KEPT_VALUE, FILE_NAME]) {
      expect(text, where).not.toMatch(secret);
    }
    // The note may name a made-up value as an example.
    if (where !== 'note' && where !== 'plain') {
      expect(text, where).not.toContain('Person 1');
    }
  }
});

test('AC-30: no value of a masked, removed or less exact column is in the copy', async ({
  page,
}) => {
  await maskSecrets(page);
  await expect(theCopy(page)).not.toContainText(PRIVATE_VALUES);
  await expect(givesAway(page)).not.toContainText(PRIVATE_VALUES);
  // Only the note has this word.
  for (const part of [theFile, noticed, givesAway, theCopy]) {
    await expect(part(page)).not.toContainText(/anonymous/i);
  }
  const { name, text } = await download(page, DOWNLOAD);
  expect(name).toBe('masked.csv');
  expect(text).not.toMatch(PRIVATE_VALUES);
  expect(text.split('\r\n')).toEqual([
    '\uFEFFlast_name,contact,phone,street,member_id,card,dob,city',
    'Person 1,Email 1,Phone 1,Address 1,ID 1,Card 1,1987,Zqtown',
    'Person 2,Email 2,Phone 2,Address 2,ID 2,Card 2,1987,Zqtown',
    '',
  ]);
});

test('AC-31: after a refresh the plan is there, and the file has to be opened again', async ({
  page,
}) => {
  await startReady(page);
  await expect(exactly(page, NOT_SAVED)).toHaveCount(0);
  await keptIn(page);
  await page.reload();
  await expect(tool.title(page)).toHaveValue('Mine');
  await expectUses(page, ['mask', 'keep']);
  await expect(theFile(page)).toContainText('2 rows, 2 columns.');
  await expect(exactly(page, NOT_SAVED)).toBeVisible();
  await expect(theCopy(page)).toContainText(OPEN_AGAIN);
  await expectNoCopy(page);
  await expect(page.getByText(/zqann/i)).toHaveCount(0);
  await expectStatus(page, 'Ready');

  // Another file has to be checked before there is a copy of it.
  await openFile(page, PAIR, '2 rows, 2 columns.');
  await expectNoCopy(page);
  await expectStatus(page, 'Check the copy');
});

test('R8: the rows stay with the plan they were opened in', async ({
  page,
}) => {
  await startReady(page);
  await press(page, 'Duplicate masking plan');
  await expect(tool.title(page)).toHaveValue('Copy of Mine');
  await expect(theCopy(page)).toContainText(OPEN_AGAIN);
  await expectNoCopy(page);
});

test('AC-32: the list of real values takes a second press, and is not saved', async ({
  page,
}) => {
  await startReady(page);
  const list = region(page, 'The list of real values');
  await expect(list).toContainText(
    "This list says which made-up value stands for which real one. Anyone who has it can undo the masking. Don't send it, and keep it apart from the copy. It is not saved here.",
  );
  await expect(list).not.toContainText(/zq/i);
  await expect(button(page, REAL)).toHaveCount(0);
  await press(page, 'Download this list');
  const question = exactly(
    page,
    'Download a file with real names and other private values in it?',
  );
  await expect(question).toBeVisible();
  await press(page, 'Cancel');
  await expect(question).toHaveCount(0);
  await expect(button(page, REAL)).toHaveCount(0);

  await press(page, 'Download this list');
  const { name, text } = await download(page, REAL);
  expect(name).toBe('real-values-do-not-share.csv');
  expect(text.split('\r\n')).toEqual([
    '\uFEFFmade-up value,real value',
    'Person 1,Zqann Lee',
    'Person 2,Zqbo Yang',
    '',
  ]);
  expect(await keptIn(page)).not.toMatch(/zq|Person 1/i);

  // Without a copy there is no list, and without a masked column neither.
  await use(page, 1).selectOption({ label: 'Remove' });
  await expect(button(page, 'Download this list')).toHaveCount(0);
  await expect(button(page, REAL)).toHaveCount(0);
  await checkCopy(page);
  await expectReady(page);
  await expect(button(page, 'Download this list')).toHaveCount(0);
});

test('AC-33: the note says what was done, and that it is not anonymous, also without the file', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await tool.start(page, [
    {
      title: 'Mine',
      rows: [
        { name: 'email', use: 'mask', found: 'email' },
        { name: 'city', use: 'keep' },
        { name: 'born', use: 'year' },
        { name: 'phone', use: 'remove', found: 'phone' },
      ],
    },
  ]);
  const text = await copied(page, 'Copy the note');
  expect(text).toMatch(/^#+ Mine\n/);
  for (const words of [
    "This file is masked. That's not the same as anonymous. Someone who already knows a few facts could still work out who a row is about. Please don't try to find out who is in it.",
    'What was done',
    'email: made-up values, such as Email 1',
    'city: kept',
    'born: only the year',
    'phone: removed',
  ]) {
    expect(text).toContain(words);
  }

  // One that is not Ready has no note.
  await press(page, 'Add a column');
  await expect(button(page, 'Copy the note')).toHaveCount(0);
});

test('AC-34: a refresh keeps the work and the open masking plan', ({ page }) =>
  check.refresh(page));

test('AC-35: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-36: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-37: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-38: a ready masking plan is copied as Markdown', ({ page }) =>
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

test('AC-52: Undo of an import goes away once an imported masking plan is changed', ({
  page,
}) => check.undoGone(page));

test('AC-53: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-54: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-55: the instructions pasted into Import give one ready masking plan', ({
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

test('AC-60: a masking plan is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-61: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-62: the samples show every status', ({ page }) => check.samples(page));

test('AC-63: changing a sample leaves my own masking plans alone', ({ page }) =>
  check.ownApart(page));

test('R3: the callout opens the file too', async ({ page }) => {
  await tool.start(page, [{ title: 'Mine' }]);
  await expectCallout(
    page,
    'Which file do you want to share? Open it here. It stays on this device, and its rows are never saved.',
  );
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    pressCallout(page, 'Open a CSV file'),
  ]);
  await chooser.setFiles({
    name: 'orders.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(PAIR),
  });
  await expect(exactly(page, QUESTION)).toBeVisible();
});

test('R17: the import box says where the file to mask goes', async ({
  page,
}) => {
  await tool.start(page, []);
  await tool.openImport(page);
  await expect(region(page, 'Import masking plans')).toContainText(
    'Open a CSV file',
  );
});

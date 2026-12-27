import { sheet } from '../src/tools/backlog-health/logic.js';
import {
  alert,
  callout,
  choice,
  copied,
  field,
  press,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/backlog-health.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Clinic website

- **Checked on:** 2027-06-01
- **Old after:** 180
- **Too long after:** 14
- **Too big above:** 8

| Title | Number | Size | Why it matters | Created | Started | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Move an appointment online | WEB-12 | 5 | Patients call to move it, and wait ten minutes | 2027-04-12 | 2027-05-24 |  |  |
| Text a reminder the day before | WEB-15 | 3 | One in ten patients forgets to come | 2027-05-03 |  |  |  |
| Print the directions to the clinic | WEB-3 | 1 | Older patients ask for them at the desk | 2026-08-10 |  | The new building opens in July | Waiting for 295 days |
`;

const tool = toolFor(sheet, {
  id: 'backlog-health',
  titleLabel: 'Name of the backlog',
  status: 'Add your backlog',
  statuses: [
    'Add your backlog',
    'Check the limits',
    'Name every item',
    'Fix a date',
    'Say when you checked',
    'Look at a duplicate',
    'Ask what is in the way',
    'Split a big item',
    'Look at an old item',
    'Say what has to change',
    'Say why it matters',
    'Ready',
  ],
  table: 'items',
  label: 'Title',
  other: { part: 'number', value: 'WEB-12' },
  good: { title: 'Clinic website', text: GOOD },
  csv: {
    name: 'backlogs.csv',
    header:
      'backlog,checked on,old after,too long after,too big above,read from,row,title,number,size,why it matters,created,started,keep it because,found,missing,backlog number',
    items: [
      {
        title: 'Shop',
        on: '2027-06-01',
        rows: [
          {
            title: 'Pay by card, online',
            number: 'WEB-12',
            size: '21',
            why: 'Queues are long',
            created: '2026-04-27',
            started: '2027-04-17',
          },
          { title: 'Pay by cards online', keep: 'We need both, for now' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,180,14,8,,,,,,,,,,,Add your backlog,1',
      `Shop,'2027-06-01,180,14,8,,1,"Pay by card, online",WEB-12,21,Queues are long,'2026-04-27,'2027-04-17,,In progress for 45 days; Size 21,Ask what is in the way,2`,
      `Shop,'2027-06-01,180,14,8,,2,Pay by cards online,,,,,,"We need both, for now",Duplicate of item 1; No reason,Ask what is in the way,2`,
    ],
  },
  skill: 'check-backlog',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never close or drop an item without my yes',
    'Never make up a reason, a date or a size',
    'is a question for a person',
  ],
  example: { title: 'Clinic website', detail: '3 items.' },
  // Nothing needs a look, so there is no cleanup list to copy.
  stops: [
    'Checked on',
    'Old after',
    'Too long after',
    'Too big above',
    ...[1, 2, 3].flatMap((number) => [
      `Title, item ${number}`,
      `Number, item ${number}`,
      `Size, item ${number}`,
      `Why it matters, item ${number}`,
      `Created, item ${number}`,
      `Started, item ${number}`,
      `Keep it because, item ${number}`,
      `Delete item ${number}`,
    ]),
    'Add an item',
    'Add several at once',
    'What was found',
  ],
  heading: 'What is still worth doing?',
  text: "Open the CSV of your backlog, or paste a list. Start a backlog to open your file. The tool flags items that are old, vague, duplicated, too big or stuck, and items that don't say why they matter. It suggests what to close, but never closes anything for you.",
  samples: 16,
});
const { check } = tool;

test('AC-1: the first backlog is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new backlog goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted backlog comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new item is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted item comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a backlog with 300 items is full, and says so', ({ page }) =>
  check.full(page));

const WHY = 'Queues are long';
const REASON = 'The new building opens in July';
const KEEP = `If it should stay as it is, say why under "Keep it because".`;
const NOTE = `This compares words, dates and numbers. It isn't AI. It can miss things, and it can be wrong. If it's wrong about an item, say why under "Keep it because".`;
const NOTHING =
  'Nothing was flagged. Is there still something in this backlog that nobody will ever do?';
// Nothing is found about these two.
const VISIT = { title: 'Move a visit', why: WHY };
const PAY = { title: 'Pay by card', why: WHY };

// A backlog that is ready apart from what is given.
const startItems = (page, rows, fields = {}) =>
  tool.start(page, [{ title: 'Mine', on: '2027-06-01', ...fields, rows }]);
async function settle(box, text) {
  await box.fill(text);
  await box.press('Tab');
}
const type = (page, number, label, text) =>
  settle(tool.cell(page, number, label), text);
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
const region = (page, name) => page.getByRole('region', { name, exact: true });
const theFile = (page) => region(page, 'The file');
const found = (page) => region(page, 'What was found');
const cleanup = (page) => region(page, 'The cleanup list');

// How the parts are set apart is not in the spec, so spaces do not count.
const withoutSpaces = (text) => text.replace(/\s+/g, '');
// All that "What was found" lists: [[number, title, ...lines]].
const expectFound = (page, all) =>
  expect
    .poll(async () =>
      (await found(page).getByRole('listitem').allTextContents()).map(
        withoutSpaces,
      ),
    )
    .toEqual(all.map((parts) => withoutSpaces(parts.join(''))));

// A new backlog, on June 1, 2027.
async function startNew(page) {
  await page.clock.setFixedTime(new Date('2027-06-01T12:00:00'));
  await page.goto(tool.path);
  await press(page, 'Start your first backlog');
  await expect(tool.title(page)).toHaveValue('Untitled backlog');
}
// The input is hidden, so it is found by its place.
const openFile = (page, content, name = 'backlog.csv') =>
  theFile(page)
    .locator('input[type="file"]')
    .setInputFiles({
      name,
      mimeType: 'text/csv',
      buffer: Buffer.from(content),
    });
const useColumns = (page) => press(page, 'Use these columns');
const chosen = (page, name) => choice(page, name).locator('option:checked');
const expectItem = (page, number, values) =>
  Promise.all(
    Object.entries(values).map(([label, value]) =>
      expect(tool.cell(page, number, label)).toHaveValue(value),
    ),
  );
async function expectNothingAdded(page) {
  await expect(tool.cell(page, 1)).toHaveCount(0);
  await expect(tool.title(page)).toHaveValue('Untitled backlog');
  await expectCounts(page, ['0 items', '0 need a look']);
}

test('AC-11: known headings are chosen already, and their items are added', async ({
  page,
}) => {
  await startNew(page);
  await openFile(
    page,
    'Summary,Issue key,Story Points,Description,Created,Status\nPay by card,WEB-1,5,Queues are long,2027-04-12 09:30,To do\nMove a visit,WEB-2,,Patients call,5/20/2027,Open\n',
    'clinic.csv',
  );
  for (const [name, heading] of [
    ['Title', 'Summary'],
    ['Number', 'Issue key'],
    ['Size', 'Story Points'],
    ['Why it matters', 'Description'],
    ['Created', 'Created'],
    ['Started', 'Not in this file'],
    ['State', 'Status'],
  ]) {
    await expect(chosen(page, name)).toHaveText(heading);
  }
  await expect(tool.cell(page, 1)).toHaveCount(0);
  await useColumns(page);
  await expectItem(page, 1, {
    Title: 'Pay by card',
    Number: 'WEB-1',
    Size: '5',
    'Why it matters': 'Queues are long',
    Created: '2027-04-12',
    Started: '',
    'Keep it because': '',
  });
  await expectItem(page, 2, { Title: 'Move a visit', Created: '2027-05-20' });
  await expect(field(page, 'Checked on')).toHaveValue('2027-06-01');
  // The spec doesn't say if ".csv" is part of the name.
  await expect(tool.title(page)).toHaveValue(/^clinic(\.csv)?$/);
  await expect(theFile(page)).toContainText('Read from clinic.csv: 2 items.');
  await expect(theFile(page)).not.toContainText('left out');
  await expect(callout(page)).toHaveCount(0);
});

test('R3: the callout opens a file too, and the button goes with the first item', async ({
  page,
}) => {
  await startNew(page);
  await expectCallout(
    page,
    'Where is your backlog? Open its CSV, or add items below. It stays on this device.',
  );
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    pressCallout(page, 'Open a CSV file'),
  ]);
  await chooser.setFiles({
    name: 'backlog.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Title\nPay by card\n'),
  });
  await useColumns(page);
  await expectItem(page, 1, { Title: 'Pay by card' });
  await expect(
    page.getByRole('button', { name: 'Open a CSV file', exact: true }),
  ).toHaveCount(0);
});

test('AC-12: with headings it does not know, I choose the column', async ({
  page,
}) => {
  await startNew(page);
  await openFile(page, 'Foo,Bar,\nPay by card,x,Queues are long\n');
  await expect(chosen(page, 'Title')).toHaveText('Not in this file');
  await expect(choice(page, 'Title').locator('option')).toHaveText([
    'Not in this file',
    'Foo',
    'Bar',
    'Column 3',
  ]);
  await choice(page, 'Title').selectOption({ label: 'Foo' });
  await choice(page, 'Why it matters').selectOption({ label: 'Column 3' });
  await useColumns(page);
  await expectItem(page, 1, {
    Title: 'Pay by card',
    Number: '',
    'Why it matters': WHY,
  });
});

test('AC-13: without a title column it says so, and I can start over', async ({
  page,
}) => {
  await startNew(page);
  await openFile(page, 'Foo,Bar\nPay by card,x\n');
  await useColumns(page);
  await expect(
    page.getByText('Choose the column that has the titles, under "Title".', {
      exact: true,
    }),
  ).toBeVisible();
  await expectNothingAdded(page);

  // The callout still asks for a file, and its button goes on with this one.
  await choice(page, 'Title').selectOption({ label: 'Foo' });
  await callout(page).getByRole('button').click();
  await expectItem(page, 1, { Title: 'Pay by card' });
  await press(page, 'Undo');
  await expect(tool.cell(page, 1)).toHaveCount(0);

  await openFile(page, 'Foo,Bar\nPay by card,x\n');
  await expect(choice(page, 'Title')).toBeFocused();
  await press(page, 'Open another file');
  await expect(
    theFile(page).getByRole('button', { name: 'Open a CSV file' }),
  ).toBeFocused();
  await openFile(page, 'Title\nMove a visit\n');
  await expect(chosen(page, 'Title')).toHaveText('Title');
  await useColumns(page);
  await expectItem(page, 1, { Title: 'Move a visit' });
  await expect(tool.cell(page, 2)).toHaveCount(0);
});

test('AC-14: finished items are left out, and the page says how many', async ({
  page,
}) => {
  await startNew(page);
  await openFile(
    page,
    'Title,State\nPay by card,Done\nMove a visit,To do\nBook a room,Closed\n',
  );
  await useColumns(page);
  await expectItem(page, 1, { Title: 'Move a visit' });
  await expect(tool.cell(page, 2)).toHaveCount(0);
  const words = 'Read from backlog.csv: 1 item. 2 finished ones were left out.';
  await expect(theFile(page)).toContainText(words);
  await tool.expectSaved(page, 'Move a visit');
  await page.reload();
  await expect(theFile(page)).toContainText(words);
});

test('R13: when every item is finished, nothing is added', async ({ page }) => {
  await startNew(page);
  await openFile(page, 'Title,State\nPay by card,Done\n,To do\n');
  await useColumns(page);
  await expect(
    page.getByText(
      'Nothing was added. Every item in this file is finished or has no title. Check the columns under "Title" and "State", or open another file.',
      { exact: true },
    ),
  ).toBeVisible();
  await expectNothingAdded(page);
});

test('AC-15: it asks how to read 3/4/2027 only when no date tells', async ({
  page,
}) => {
  const question = choice(page, '3/4/2027 is');
  // The next one starts with an empty tool.
  const deleteAll = async () => {
    await press(page, 'Delete backlog');
    await tool.expectSaved(page, '"backlogs":[]');
  };
  for (const [label, day] of [
    ['March 4', '2027-03-04'],
    ['April 3', '2027-04-03'],
  ]) {
    await startNew(page);
    await openFile(page, 'Title,Created\nPay by card,3/4/2027\n');
    await question.selectOption({ label });
    // It is only about a column that is chosen.
    await choice(page, 'Created').selectOption({ label: 'Not in this file' });
    await expect(question).toHaveCount(0);
    await choice(page, 'Created').selectOption({ label: 'Created' });
    await question.selectOption({ label });
    await useColumns(page);
    await expectItem(page, 1, { Created: day });
    await deleteAll();
  }

  for (const [other, first, second] of [
    ['3/14/2027', '2027-03-04', '2027-03-14'],
    ['25/3/2027', '2027-04-03', '2027-03-25'],
  ]) {
    await startNew(page);
    await openFile(
      page,
      `Title,Created\nPay by card,3/4/2027\nMove a visit,${other}\n`,
    );
    await expect(chosen(page, 'Created')).toHaveText('Created');
    await expect(question).toHaveCount(0);
    await useColumns(page);
    await expectItem(page, 1, { Created: first });
    await expectItem(page, 2, { Created: second });
    await deleteAll();
  }
});

test('AC-16: of 301 open items the first 300 are kept, and that is said', async ({
  page,
}) => {
  // So many fields take Playwright seconds at each step on a slow computer.
  test.setTimeout(240_000);
  const slowly = expect.configure({ timeout: 60_000 });
  const rows = Array.from({ length: 301 }, (_, i) => `Row ${i + 1},Open\n`);
  await startNew(page);
  await openFile(page, `Title,State\nBook a room,Done\n${rows.join('')}`);
  await useColumns(page);
  await slowly(theFile(page)).toContainText(
    'Read from backlog.csv: the first 300 of 301 items. 1 finished one was left out. To check the rest, split the file and open each part in its own backlog.',
  );
  await slowly(tool.cell(page, 300)).toHaveValue('Row 300');
  await slowly(tool.cell(page, 301)).toHaveCount(0);
});

test('AC-17: a file that cannot be used says why, and adds nothing', async ({
  page,
}) => {
  await startNew(page);
  for (const [name, content, problem] of [
    [
      'backlog.xlsx',
      Buffer.from([0x50, 0x4b, 3, 4, 20, 0, 6, 0, 8, 0, 0, 0, 0x21, 0]),
      'This is not a CSV file. In a spreadsheet, choose Save as, and then CSV.',
    ],
    [
      'headings.csv',
      'Title,State\n',
      'This file has no rows under its headings.',
    ],
    ['empty.csv', '', 'This file has no rows under its headings.'],
  ]) {
    await openFile(page, content, name);
    await expect(alert(page)).toHaveText(problem);
    await expectNothingAdded(page);
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
  }
});

test('AC-18: a new backlog has limits of 180, 14 and 8', async ({ page }) => {
  await startNew(page);
  await expect(field(page, 'Old after')).toHaveValue('180');
  await expect(field(page, 'Too long after')).toHaveValue('14');
  await expect(field(page, 'Too big above')).toHaveValue('8');
});

test('AC-19: a limit has to be a number, and the callout goes to it', async ({
  page,
}) => {
  await startItems(page, [PAY]);
  for (const [label, good, message] of [
    [
      'Old after',
      '180',
      'When is an item old? Use a whole number of days from 1 to 3,650, such as 180.',
    ],
    [
      'Too long after',
      '14',
      'When has an item been in progress too long? Use a whole number of days from 1 to 3,650, such as 14.',
    ],
    [
      'Too big above',
      '8',
      'When is an item too big? Use a number from 0.5 to 1,000, such as 8.',
    ],
  ]) {
    for (const bad of ['', '0', 'soon']) {
      await settle(field(page, label), bad);
      await expectCallout(page, message);
    }
    await expectStatus(page, 'Check the limits');
    await pressCallout(page, `Go to "${label}"`);
    await expect(field(page, label)).toBeFocused();
    await settle(field(page, label), good);
    await expect(callout(page)).toHaveCount(0);
  }
});

test('AC-20: with a lower limit, an item becomes old', async ({ page }) => {
  // 7 days left in February, then 31 + 30 + 31 + 1 is 93 more: 100.
  await startItems(page, [{ ...PAY, created: '2027-02-21' }]);
  await expectReady(page);
  await settle(field(page, 'Old after'), '90');
  await expectCallout(
    page,
    `Item 1, "Pay by card", has been waiting for 100 days. Would anyone miss it if you closed it? ${KEEP}`,
  );
  await expectStatus(page, 'Look at an old item');
});

test('AC-21: an item needs a title, and a date has to be one', async ({
  page,
}) => {
  await startItems(page, [VISIT, { ...PAY, title: '  ' }]);
  await expectCallout(page, 'Item 2 has no title. What has to be done?');
  await expectStatus(page, 'Name every item');
  await pressCallout(page, 'Go to item 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'Title', 'Pay by card');
  await expectReady(page);

  for (const [label, word] of [
    ['Created', 'created'],
    ['Started', 'started'],
  ]) {
    await type(page, 2, label, 'last spring');
    await expectCallout(
      page,
      `"last spring" is not a date. When was "Pay by card" ${word}? Use a date such as 2027-03-14, or leave it empty.`,
    );
    await expectStatus(page, 'Fix a date');
    await pressCallout(page, 'Go to item 2');
    await expect(tool.cell(page, 2, label)).toBeFocused();
    await type(page, 2, label, '');
    await expect(callout(page)).toHaveCount(0);
  }
});

test('AC-22: with a date in an item, it asks when you checked', async ({
  page,
}) => {
  await startItems(page, [{ ...PAY, created: '2027-05-20' }], { on: '' });
  await expectCallout(
    page,
    "What's today's date? The tool needs it to work out how old each item is.",
  );
  await expectStatus(page, 'Say when you checked');
  await pressCallout(page, 'Go to "Checked on"');
  await expect(field(page, 'Checked on')).toBeFocused();
  await settle(field(page, 'Checked on'), 'June 1, 2027');
  await expectReady(page);
});

test('AC-23: two titles with the same words are a duplicate', async ({
  page,
}) => {
  await startItems(page, [PAY, { ...PAY, title: 'Paying by card, please' }]);
  await expectReady(page);
  await type(page, 2, 'Title', 'pay by cards');
  await expectCallout(
    page,
    `Item 2, "pay by cards", looks the same as item 1, "Pay by card". Merge them, or close one. ${KEEP}`,
  );
  await expectStatus(page, 'Look at a duplicate');
  await pressCallout(page, 'Go to item 2');
  await expect(tool.cell(page, 2)).toBeFocused();
});

// First what is just too much, with the message for the last of them, and then what
// is just fine.
async function checkEdge(page, { label, bad, good, status, message }) {
  await startItems(page, [VISIT, PAY]);
  for (const text of bad) {
    await type(page, 2, label, text);
    await expectStatus(page, status);
  }
  await expectCallout(page, `Item 2, "Pay by card", ${message} ${KEEP}`);
  await pressCallout(page, 'Go to item 2');
  await expect(tool.cell(page, 2, label)).toBeFocused();
  for (const text of good) {
    await type(page, 2, label, text);
    await expectReady(page);
  }
}

test('AC-24: 15 days in progress is too long, and 14 is not', ({ page }) =>
  checkEdge(page, {
    label: 'Started',
    bad: ['2027-05-17'],
    good: ['2027-05-18'],
    status: 'Ask what is in the way',
    message: 'has been in progress for 15 days. What is in the way?',
  }));

test('AC-25: a size above 8, or XL, is too big', ({ page }) =>
  checkEdge(page, {
    label: 'Size',
    bad: ['XL', '8.5'],
    good: ['8', 'M'],
    status: 'Split a big item',
    message:
      'has a size of 8.5. What is the smallest part that is worth having?',
  }));

test('AC-26: 181 days is old, unless it has started', async ({ page }) => {
  // 29 days left in December, then 31 + 28 + 31 + 30 + 31 + 1 = 152.
  await startItems(page, [VISIT, { ...PAY, created: '2026-12-02' }]);
  await expectCallout(
    page,
    `Item 2, "Pay by card", has been waiting for 181 days. Would anyone miss it if you closed it? ${KEEP}`,
  );
  await expectStatus(page, 'Look at an old item');
  await pressCallout(page, 'Go to item 2');
  await expect(tool.cell(page, 2, 'Created')).toBeFocused();
  await type(page, 2, 'Started', '2027-05-24');
  await expectReady(page);
});

test('AC-27: a vague word and a very short title are named', async ({
  page,
}) => {
  await startItems(page, [VISIT, { ...PAY, title: 'Improve payments' }]);
  await expectCallout(
    page,
    `Item 2, "Improve payments", says "Improve", which can mean anything. What has to change, and for whom? ${KEEP}`,
  );
  await expectStatus(page, 'Say what has to change');
  await pressCallout(page, 'Go to item 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'Title', 'Payments');
  await expectCallout(
    page,
    `Item 2, "Payments", is a very short title. What has to change, and for whom? ${KEEP}`,
  );
  await expectStatus(page, 'Say what has to change');
});

test('AC-28: a title that says what to do is not vague', async ({ page }) => {
  await startItems(page, [
    { title: 'Clear the shopping cart', why: WHY },
    { title: 'Improve the load time to 2 seconds', why: WHY },
  ]);
  await expect(found(page).getByText(NOTHING, { exact: true })).toBeVisible();
  await expectReady(page);
});

test('AC-29: an item needs a reason, which can be in its title', async ({
  page,
}) => {
  await startItems(page, [VISIT, { title: 'Pay by card' }]);
  await expectCallout(
    page,
    'Item 2, "Pay by card", doesn\'t say why it matters. Who needs it, and what for? If nobody knows, close it.',
  );
  await expectStatus(page, 'Say why it matters');
  await pressCallout(page, 'Go to item 2');
  await expect(tool.cell(page, 2, 'Why it matters')).toBeFocused();
  await type(page, 2, 'Title', 'Pay by card so that queues get shorter');
  await expectReady(page);
});

const OLD_LINE =
  'It has been waiting for 400 days. Would anyone miss it if you closed it?';
const BIG_LINE =
  'Its size is 21. What is the smallest part that is worth having?';
// 365 days before June 1, 2027 is June 1, 2026, and 35 more is April 27.
const OLD = { ...PAY, created: '2026-04-27' };

test('AC-30: a reason closes an item, and its lines stay', async ({ page }) => {
  await startItems(page, [VISIT, OLD, { title: 'Book a room' }]);
  await expectStatus(page, 'Look at an old item');
  await type(page, 2, 'Keep it because', '   ');
  await expectStatus(page, 'Look at an old item');
  await type(page, 2, 'Keep it because', REASON);
  await expectStatus(page, 'Say why it matters');
  await expectFound(page, [
    [2, 'Pay by card', OLD_LINE, `Kept: ${REASON}`],
    [
      3,
      'Book a room',
      "It doesn't say why it matters. Who needs it, and what for? If nobody knows, close it.",
    ],
  ]);
});

test('AC-31: an item with two things found has a line for each', async ({
  page,
}) => {
  await startItems(page, [VISIT, { ...OLD, size: '21' }]);
  await expectFound(page, [[2, 'Pay by card', BIG_LINE, OLD_LINE]]);
});

test('AC-32: it says when nothing is found, and always that it is not AI', async ({
  page,
}) => {
  await startItems(page, [PAY]);
  await expect(found(page).getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(found(page).getByText(NOTE, { exact: true })).toBeVisible();
  await type(page, 1, 'Size', '21');
  await expectFound(page, [[1, 'Pay by card', BIG_LINE]]);
  await expect(found(page).getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(found(page).getByText(NOTE, { exact: true })).toBeVisible();
});

// Item 1 is too big as well, and item 4 has a reason.
const TO_CLEAN = [
  { ...PAY, number: 'ABC-12', started: '2027-04-17', size: '21' },
  { title: 'Pay by cards', why: WHY },
  VISIT,
  { title: 'Print the invoice', size: '21', keep: REASON },
];
const SAME_LINE = 'Pay by cards: the same as ABC-12, Pay by card.';
const STUCK_LINE = 'ABC-12, Pay by card: in progress for 45 days.';

test('AC-33: the cleanup list has each item once, under the first heading that fits', async ({
  page,
}) => {
  await startItems(page, TO_CLEAN);
  await expect(cleanup(page)).toContainText('2 of 4 items to talk about.');
  for (const name of ['Merge, or close one', 'Ask what is in the way']) {
    await expect(
      cleanup(page).getByRole('heading', { name, exact: true }),
    ).toBeVisible();
  }
  await expect(
    cleanup(page).getByRole('heading', {
      name: 'Split into smaller items',
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(cleanup(page).getByRole('listitem')).toHaveText([
    SAME_LINE,
    STUCK_LINE,
  ]);
  await type(page, 1, 'Keep it because', REASON);
  await expect(cleanup(page).getByRole('listitem')).toHaveText([SAME_LINE]);
  await type(page, 2, 'Keep it because', REASON);
  await expect(cleanup(page)).toHaveCount(0);
});

test('AC-34: the cleanup list is copied in two ways', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startItems(page, TO_CLEAN);
  const lines = (text) => text.split(/\r?\n/).filter((line) => line !== '');
  expect(lines(await copied(page, 'Copy list'))).toEqual([
    '# Mine',
    '2 of 4 items to talk about.',
    '## Merge, or close one',
    `- ${SAME_LINE}`,
    '## Ask what is in the way',
    `- ${STUCK_LINE}`,
  ]);
  // "Copied." can still be there from the first, so this waits for the text. A
  // dash in front of an item is not in the spec, so it doesn't count.
  await press(page, 'Copy as plain text');
  await expect
    .poll(async () => {
      const text = await page.evaluate(() => navigator.clipboard.readText());
      return lines(text).map((line) => line.replace(/^- /, ''));
    })
    .toEqual([
      'Mine',
      '2 of 4 items to talk about.',
      'Merge, or close one',
      SAME_LINE,
      'Ask what is in the way',
      STUCK_LINE,
    ]);
});

test('AC-35: when everything is fine it is ready, and nothing needs a look', async ({
  page,
}) => {
  await startItems(page, [VISIT, { ...PAY, size: '21' }]);
  await expectCounts(page, ['2 items', '1 needs a look']);
  await type(page, 2, 'Size', '8');
  await expectCounts(page, ['2 items', '0 need a look']);
  await expectReady(page);
});

test('AC-36: a refresh keeps the work and the open backlog', ({ page }) =>
  check.refresh(page));

test('AC-37: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-38: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-39: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-40: a ready backlog is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-41: the CSV has a row for each item', ({ page }) => check.csv(page));

test('AC-42: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-43: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-44: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-45: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-46: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-47: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-48: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-49: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-50: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-51: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-52: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-53: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-54: Undo of an import goes away once an imported backlog is changed', ({
  page,
}) => check.undoGone(page));

test('AC-55: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-56: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-57: the instructions pasted into Import give one ready backlog', ({
  page,
}) => check.skillExample(page));

test('AC-58: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-59: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-60: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-61: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-62: a backlog is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-63: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-64: the samples show every status', ({ page }) => check.samples(page));

test('AC-65: changing a sample leaves my own backlogs alone', ({ page }) =>
  check.ownApart(page));

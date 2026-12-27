import { sheet } from '../src/tools/access-matrix/logic.js';
import { rowOf } from '../src/tools/access-matrix/testMatrix.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  field,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/access-matrix.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

const GOOD = `## Invoices

| Role | Thing | See | Create | Change | Approve | Delete | Why |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Clerk | Invoice | Yes | Yes | Yes | No | No |  |
| Manager | Invoice | Yes | No | No | Yes | Yes | Only one that was never sent |
`;

const ACTIONS = ['See', 'Create', 'Change', 'Approve', 'Delete'];

const tool = toolFor(sheet, {
  id: 'access-matrix',
  titleLabel: 'Name of the matrix',
  status: 'Add a row',
  statuses: [
    'Add a row',
    'Name the role and the thing',
    'Say it once',
    'Cover every role',
    'Decide every action',
    'Let them see it',
    'Check who approves',
    'Say why they can delete',
    'Find who can do it',
    'Ready',
  ],
  table: 'rows',
  label: 'Role',
  other: { part: 'see', value: 'yes' },
  good: { title: 'Invoices', text: GOOD },
  csv: {
    name: 'access-matrices.csv',
    header:
      'matrix,row,role,thing,see,create,change,approve,delete,why,missing,matrix number',
    items: [
      {
        title: 'Shop',
        rows: [
          { role: 'Clerk, day', thing: 'Order', see: 'yes', delete: 'none' },
          { role: '007', thing: 'Order', why: 'Ask, first' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,Add a row,1',
      'Shop,1,"Clerk, day",Order,Yes,,,,N/A,,Decide every action,2',
      'Shop,2,\'007,Order,,,,,,"Ask, first",Decide every action,2',
    ],
  },
  skill: 'build-access-matrix',
  mustSay: [
    'Never guess an answer.',
    'Ask me about each role and thing that my notes leave open.',
    'Say who can approve their own work.',
  ],
  example: { title: 'Time off planner', detail: '4 rows.' },
  stops: [
    ...[1, 2].flatMap((row) => [
      `Role, row ${row}`,
      `Thing, row ${row}`,
      ...ACTIONS.map((action) => `${action}, row ${row}`),
      `Why, row ${row}`,
      `Delete row ${row}`,
    ]),
    'Add a row',
    'Add several at once',
    'The whole matrix',
    'Copy table',
    'The whole matrix, scrolls',
  ],
  heading: 'Who can do what?',
  text: 'List each role and each thing, and say who can see, create, change, approve and delete it. The tool finds what nobody decided, and who approves their own work.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first matrix is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new matrix goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted matrix comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new row is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted row comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a matrix with 200 rows is full, and says so', ({ page }) =>
  check.full(page));

const answered = [
  rowOf('Clerk', 'Invoice', 'YYYNN'),
  rowOf('Manager', 'Invoice', 'YNNYY', 'Only one that was never sent'),
];
// The matrix called "Mine", with these rows.
const startMatrix = (page, ...rows) =>
  tool.start(page, [{ title: 'Mine', rows }]);

const type = async (page, name, text) => {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
};
const choose = (page, name, label) =>
  choice(page, name).selectOption({ label });
// What a dropdown says now.
const expectChosen = (page, name, words) =>
  expect(choice(page, name).locator('option:checked')).toHaveText(words);
async function expectNoAnswers(page, number) {
  for (const action of ACTIONS) {
    await expectChosen(page, `${action}, row ${number}`, '?');
  }
}
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
// For a callout where the spec says which row, and not which cell of it.
const expectFocusInRow = (page, number) =>
  expect(page.locator(':focus')).toHaveAccessibleName(
    new RegExp(`, row ${number}$`),
  );
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}
const wholeMatrix = (page) =>
  page.getByRole('region', { name: 'The whole matrix', exact: true });
const matrixTable = (page) =>
  wholeMatrix(page).getByRole('table', {
    name: 'The whole matrix',
    exact: true,
  });
// The table as it is on the screen: [[cell, ...], ...].
const expectMatrix = (page, lines) =>
  expect
    .poll(() =>
      matrixTable(page)
        .locator('tr')
        .evaluateAll((rows) =>
          rows.map((row) =>
            [...row.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim().replace(/\s+/g, ' '),
            ),
          ),
        ),
    )
    .toEqual(lines);

test('AC-11: a new row has no answers, and each action offers three', async ({
  page,
}) => {
  await startMatrix(page);
  await tool.addRow(page).click();
  await expectNoAnswers(page, 1);
  for (const action of ACTIONS) {
    await expect(choice(page, `${action}, row 1`).locator('option')).toHaveText(
      ['?', 'Yes', 'No', 'N/A'],
    );
  }
  for (const [action, words] of [
    ['See', 'Yes'],
    ['Create', 'No'],
    ['Approve', 'N/A'],
  ]) {
    await choose(page, `${action}, row 1`, words);
    await expectChosen(page, `${action}, row 1`, words);
  }
  await expectChosen(page, 'Change, row 1', '?');
  await expectChosen(page, 'Delete, row 1', '?');
});

test('AC-12: a row without a role or a thing is named, and the callout goes to it', async ({
  page,
}) => {
  await startMatrix(page, answered[0], rowOf('  ', 'Invoice', 'YNNYN'));
  await expectCallout(page, 'Row 2 has no role. Who is it about?');
  await expectStatus(page, 'Name the role and the thing');
  await pressCallout(page, 'Go to row 2');
  await expect(field(page, 'Role, row 2')).toBeFocused();

  await type(page, 'Role, row 2', 'Manager');
  await type(page, 'Thing, row 2', '');
  await expectCallout(page, 'Row 2 has no thing. What can they see or change?');
  await expectStatus(page, 'Name the role and the thing');
  await pressCallout(page, 'Go to row 2');
  await expect(field(page, 'Thing, row 2')).toBeFocused();
});

test('AC-13: a role and a thing that are there twice are named with both rows', async ({
  page,
}) => {
  await startMatrix(page, ...answered, rowOf('clerk', 'INVOICE', 'YNNNN'));
  // The spec doesn't say which of the two spellings is named.
  await expect(
    callout(page).getByText(
      /^Rows 1 and 3 are both about "clerk" and "invoice"\. Which one is right\?$/i,
    ),
  ).toBeVisible();
  await expectStatus(page, 'Say it once');
  await pressCallout(page, 'Go to row 3');
  await expectFocusInRow(page, 3);
  await type(page, 'Role, row 3', 'Guest');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-14: an action without an answer is asked about', async ({ page }) => {
  await startMatrix(page, rowOf('Clerk', 'Invoice', 'Y--??'));
  await expectCallout(page, 'Can "Clerk" approve "Invoice"?');
  await expectStatus(page, 'Decide every action');
  await pressCallout(page, 'Go to row 1');
  await expect(choice(page, 'Approve, row 1')).toBeFocused();
  await choose(page, 'Approve, row 1', 'N/A');
  await expectCallout(page, 'Can "Clerk" delete "Invoice"?');
  await choose(page, 'Delete, row 1', 'N/A');
  await expect(callout(page)).toHaveCount(0);
});

test('AC-15: a pasted list of roles and things has no answers yet', async ({
  page,
}) => {
  await startMatrix(page);
  await press(page, 'Add several at once');
  await page
    .locator('[data-paste]')
    .fill('Clerk\tInvoice\nManager\tInvoice\nManager\tOrder\n');
  await press(page, 'Add these rows');
  for (const [number, role, thing] of [
    [1, 'Clerk', 'Invoice'],
    [2, 'Manager', 'Invoice'],
    [3, 'Manager', 'Order'],
  ]) {
    await expect(field(page, `Role, row ${number}`)).toHaveValue(role);
    await expect(field(page, `Thing, row ${number}`)).toHaveValue(thing);
    await expectNoAnswers(page, number);
  }
  await expect(field(page, 'Role, row 4')).toHaveCount(0);
});

test('AC-16: a role and a thing without a row are named, and the callout adds the row', async ({
  page,
}) => {
  await startMatrix(
    page,
    rowOf('Clerk', 'Invoice', 'Y----'),
    rowOf('Clerk', 'Order', 'Y----'),
    rowOf('Guest', 'Order', 'Y----'),
  );
  await expectCallout(
    page,
    'What can "Guest" do with "Invoice"? Nobody has said.',
  );
  await expectStatus(page, 'Cover every role');
  await pressCallout(page, 'Add this row');
  await expect(field(page, 'Role, row 4')).toHaveValue('Guest');
  await expect(field(page, 'Thing, row 4')).toHaveValue('Invoice');
  await expectNoAnswers(page, 4);
  // Ready for its answers, so not in the role that is filled in.
  await expect(choice(page, 'See, row 4')).toBeFocused();
  await expectCallout(page, 'Can "Guest" see "Invoice"?');
});

test('AC-17: the missing rows are added at once, and Undo takes them away', async ({
  page,
}) => {
  await startMatrix(
    page,
    rowOf('Clerk', 'Invoice', 'Y----'),
    rowOf('Manager', 'Order', 'Y----'),
    rowOf('Guest', 'Order', 'Y----'),
  );
  const before = await tool.savedWork(page);
  await wholeMatrix(page)
    .getByRole('button', { name: 'Add the missing rows', exact: true })
    .click();
  // 3 roles x 2 things - 3 rows = 3
  for (const [number, role, thing] of [
    [4, 'Clerk', 'Order'],
    [5, 'Manager', 'Invoice'],
    [6, 'Guest', 'Invoice'],
  ]) {
    await expect(field(page, `Role, row ${number}`)).toHaveValue(role);
    await expect(field(page, `Thing, row ${number}`)).toHaveValue(thing);
    await expectNoAnswers(page, number);
  }
  await expect(choice(page, 'See, row 4')).toBeFocused();
  await expect(field(page, 'Role, row 7')).toHaveCount(0);
  await undo(page).click();
  await expect(field(page, 'Role, row 4')).toHaveCount(0);
  await expect(field(page, 'Role, row 3')).toHaveValue('Guest');
  expect(await tool.savedWork(page)).toEqual(before);
});

test('AC-18: a role that can change what it does not see is named', async ({
  page,
}) => {
  await startMatrix(page, rowOf('Clerk', 'Invoice', 'N-Y--'));
  await expectCallout(
    page,
    '"Clerk" can change "Invoice", but not see it. Is that right?',
  );
  await expectStatus(page, 'Let them see it');
  await pressCallout(page, 'Go to row 1');
  await expectFocusInRow(page, 1);
  await choose(page, 'See, row 1', 'Yes');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-19: a role that approves its own work needs a reason', async ({
  page,
}) => {
  await startMatrix(page, rowOf('Clerk', 'Invoice', 'YY-Y-'));
  const message =
    '"Clerk" can create "Invoice" and approve it too. Who checks their work?';
  await expectCallout(page, message);
  await expectStatus(page, 'Check who approves');
  await pressCallout(page, 'Go to row 1');
  await expect(field(page, 'Why, row 1')).toBeFocused();
  // Only spaces are no reason.
  await type(page, 'Why, row 1', '   ');
  await expectCallout(page, message);
  await type(page, 'Why, row 1', 'There are two of us');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-20: a role that can delete needs a reason', async ({ page }) => {
  await startMatrix(page, rowOf('Clerk', 'Invoice', 'Y---Y'));
  const message = 'Why can "Clerk" delete "Invoice"? What if it is a mistake?';
  await expectCallout(page, message);
  await expectStatus(page, 'Say why they can delete');
  await pressCallout(page, 'Go to row 1');
  await expect(field(page, 'Why, row 1')).toBeFocused();
  await type(page, 'Why, row 1', '   ');
  await expectCallout(page, message);
  await type(page, 'Why, row 1', 'Only one that was never sent');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-21: an action nobody can do is named', async ({ page }) => {
  await startMatrix(
    page,
    rowOf('Clerk', 'Invoice', 'YYYN-'),
    rowOf('Manager', 'Invoice', 'YNNN-'),
  );
  await expectCallout(
    page,
    'Nobody can approve "Invoice". Who should, or does it never happen?',
  );
  await expectStatus(page, 'Find who can do it');
  await pressCallout(page, 'Go to row 1');
  await expect(choice(page, 'Approve, row 1')).toBeFocused();
  await choose(page, 'Approve, row 2', 'Yes');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-22: with "N/A" in one row, nobody has to be found', async ({
  page,
}) => {
  await startMatrix(
    page,
    rowOf('Clerk', 'Log', 'Y--N-'),
    rowOf('Manager', 'Log', 'Y--N-'),
    rowOf('Guest', 'Log', 'N--N-'),
  );
  await expect(callout(page)).toBeVisible();
  await choose(page, 'Approve, row 2', 'N/A');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-23: with nothing missing the matrix is ready, without a callout', async ({
  page,
}) => {
  await startMatrix(page, rowOf('Clerk', 'Invoice', 'YYYN?'), answered[1]);
  await expectCounts(page, ['2 roles', '1 thing', '1 not decided']);
  await expect(callout(page)).toBeVisible();
  await choose(page, 'Delete, row 1', 'No');
  await expect(callout(page)).toHaveCount(0);
  await expectCounts(page, ['2 roles', '1 thing', '0 not decided']);
  await expectStatus(page, 'Ready');
  await expect(callout(page)).toHaveCount(0);
});

test('AC-24: the matrix has a column for each role and a row for each thing', async ({
  page,
}) => {
  await startMatrix(page, rowOf('Manager', '', 'YNNYN'));
  // Not there until a row has a role and a thing.
  await expect(field(page, 'Role, row 1')).toHaveValue('Manager');
  await expect(wholeMatrix(page)).toHaveCount(0);
  await type(page, 'Thing, row 1', 'Order');
  await expectMatrix(page, [
    ['Thing', 'Manager'],
    ['Order', 'See, approve'],
  ]);
  // On a phone, the next matrix starts from the list.
  await tool.showList(page);

  await startMatrix(
    page,
    rowOf('Manager', 'Order', 'YNNYN'),
    rowOf('Clerk', 'Invoice', 'YYYNN'),
    rowOf('Manager', 'Invoice', 'YNNYY', 'Drafts only'),
    rowOf('Clerk', 'Order', 'NNN-N'),
  );
  await expectMatrix(page, [
    ['Thing', 'Manager', 'Clerk'],
    ['Order', 'See, approve', 'Nothing'],
    ['Invoice', 'See, approve, delete', 'See, create, change'],
  ]);
  await expect(
    wholeMatrix(page).getByText(
      "The tool can't tell if an answer is right. Ask the person who owns the data.",
      { exact: true },
    ),
  ).toBeVisible();

  await choose(page, 'See, row 4', 'Yes');
  await expectMatrix(page, [
    ['Thing', 'Manager', 'Clerk'],
    ['Order', 'See, approve', 'See'],
    ['Invoice', 'See, approve, delete', 'See, create, change'],
  ]);
});

test('AC-25: without a row or an answer, the cell says "Not decided"', async ({
  page,
}) => {
  await startMatrix(
    page,
    rowOf('Clerk', 'Invoice', 'YYYN?'),
    rowOf('Guest', 'Order', 'YNNNN'),
  );
  await expectMatrix(page, [
    ['Thing', 'Clerk', 'Guest'],
    ['Invoice', 'Not decided', 'Not decided'],
    ['Order', 'Not decided', 'See'],
  ]);
  await choose(page, 'Delete, row 1', 'No');
  await expectMatrix(page, [
    ['Thing', 'Clerk', 'Guest'],
    ['Invoice', 'See, create, change', 'Not decided'],
    ['Order', 'Not decided', 'See'],
  ]);
});

test('AC-26: the matrix is copied as a Markdown table', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startMatrix(
    page,
    rowOf('Clerk | day', 'Invoice', 'YYYNN'),
    rowOf('Guest', 'Invoice', 'NNNNN'),
    rowOf('Guest', 'Order', 'YNNN?'),
  );
  const text = await copied(page, 'Copy table');
  expect(text.trimEnd().split('\n')).toEqual([
    '| Thing | Clerk \\| day | Guest |',
    '| --- | --- | --- |',
    '| Invoice | See, create, change | Nothing |',
    '| Order | Not decided | Not decided |',
  ]);
});

test('AC-27: a matrix with 20 roles scrolls in its own box', async ({
  page,
}) => {
  // 20 roles x 10 things = 200 rows, the most there can be.
  const rows = Array.from({ length: 200 }, (_, i) =>
    rowOf(`Role ${Math.floor(i / 10) + 1}`, `Thing ${(i % 10) + 1}`, 'YYYNN'),
  );
  await startMatrix(page, ...rows);
  await expect(matrixTable(page).locator('thead th')).toHaveCount(21);
  await expect(matrixTable(page).locator('tbody tr')).toHaveCount(10);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);

  const box = wholeMatrix(page).getByRole('group', {
    name: 'The whole matrix, scrolls',
    exact: true,
  });
  const last = matrixTable(page).locator('thead th').last();
  await expect(last).toHaveText('Role 20');
  // How far the last role is past the right edge of the box.
  const hidden = async () => {
    const [cell, around] = [await last.boundingBox(), await box.boundingBox()];
    return cell.x + cell.width - (around.x + around.width);
  };
  expect(await hidden()).toBeGreaterThan(0);
  await box.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect.poll(hidden).toBeLessThanOrEqual(1);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-28: a refresh keeps the work and the open matrix', ({ page }) =>
  check.refresh(page));

test('AC-29: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-30: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-31: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-32: a ready matrix is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-33: the CSV has a row for each row', ({ page }) => check.csv(page));

test('AC-34: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-35: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-36: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-37: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-38: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-39: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-40: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-41: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-42: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-43: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-44: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-45: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-46: Undo of an import goes away once an imported matrix is changed', ({
  page,
}) => check.undoGone(page));

test('AC-47: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-48: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-49: the instructions pasted into Import give one ready matrix', ({
  page,
}) => check.skillExample(page));

test('AC-50: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-51: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-52: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-53: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-54: a matrix is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-55: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-56: the samples show every status', ({ page }) => check.samples(page));

test('AC-57: changing a sample leaves my own matrices alone', ({ page }) =>
  check.ownApart(page));

test('a matrix that is too large to read is not drawn, and typing stays quick', async ({
  page,
}) => {
  const rows = Array.from({ length: 40 }, (_, i) =>
    rowOf(`Role ${i + 1}`, `Thing ${i + 1}`, 'YYYNN'),
  );
  await startMatrix(page, ...rows);
  await expect(wholeMatrix(page)).toContainText(
    '40 roles and 40 things are too many to show in one table.',
  );
  await expect(matrixTable(page)).toHaveCount(0);
  await expect(
    wholeMatrix(page).getByRole('button', { name: 'Copy table', exact: true }),
  ).toHaveCount(0);
  await field(page, 'Why, row 1').fill('Asked');
  await expect(field(page, 'Why, row 1')).toHaveValue('Asked');
});

test('"No more can be added" goes away once it is no longer true', async ({
  page,
}) => {
  const rows = Array.from({ length: 200 }, (_, i) =>
    rowOf(`Role ${i + 1}`, 'Order', 'YYYNN'),
  );
  await startMatrix(
    page,
    ...rows.slice(0, 199),
    rowOf('Role 1', 'Bill', '-----'),
  );
  const notice = page.getByText('No more can be added. The limit is 200 rows.');
  await page.getByRole('button', { name: 'Add this row', exact: true }).click();
  await expect(notice).toBeVisible();
  await page
    .getByRole('button', { name: 'Delete row 200', exact: true })
    .click();
  await expect(notice).toHaveCount(0);
});

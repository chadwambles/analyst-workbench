import { newRow } from '../src/lib/sheet/work.js';
import { sheet } from '../src/tools/field-mapping/logic.js';
import {
  callout,
  choice,
  copied,
  field,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/field-mapping.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

const GOOD = `## Customers

### Old fields

| Old field | Old length | Old codes | Left behind because |
| --- | --- | --- | --- |
| Name | 60 |  |  |
| State | 1 | A = Active, X = Closed |  |
| Fax | 20 |  | Nobody uses it |

### New fields

| New field | Required | Length | Codes | Comes from | Rule |
| --- | --- | --- | --- | --- | --- |
| Full name | Yes | 80 |  | 1. Name |  |
| Status | Yes | 10 | Active, Closed | 2. State | A becomes Active, X becomes Closed |
| Country | Yes | 2 |  |  | Always NL |
`;

// Old fields: [name or parts]. Their ids are o1, o2.
const oldsOf = (all) =>
  all.map((one, index) =>
    newRow(
      sheet,
      'olds',
      `o${index + 1}`,
      typeof one === 'string' ? { name: one } : one,
    ),
  );

const tool = toolFor(sheet, {
  id: 'field-mapping',
  titleLabel: 'Name of the mapping',
  status: 'Add the new fields',
  statuses: [
    'Add the new fields',
    'Add the old fields',
    'Name every field',
    'Say it once',
    'Fix the length',
    'Find a source',
    'Say what is cut',
    'Match every code',
    'Decide every new field',
    'Decide every old field',
    'Ready',
  ],
  table: 'news',
  label: 'New field',
  other: { part: 'rule', value: 'Always NL' },
  good: { title: 'Customers', text: GOOD },
  csv: {
    name: 'field-mappings.csv',
    header:
      'mapping,row,old field,old length,old codes,left behind because,new field,required,length,codes,comes from,rule,missing,mapping number',
    items: [
      {
        title: 'Customers',
        olds: oldsOf([
          { name: 'State', limit: '1', codes: 'A = Active, X = Closed' },
          { name: 'Fax', limit: '20', why: 'Nobody uses it' },
        ]),
        rows: [
          {
            name: 'Country',
            required: 'yes',
            limit: '2',
            codes: 'NL, BE',
            rule: 'Always NL',
          },
          { name: 'Remarks', rule: 'Stays empty' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,,Add the new fields,1',
      'Customers,old field 1,State,1,"A = Active, X = Closed",,,,,,,,Decide every old field,2',
      'Customers,old field 2,Fax,20,,Nobody uses it,,,,,,,Decide every old field,2',
      'Customers,new field 1,,,,,Country,Yes,2,"NL, BE",,Always NL,Decide every old field,2',
      'Customers,new field 2,,,,,Remarks,No,,,,Stays empty,Decide every old field,2',
    ],
  },
  skill: 'map-fields',
  mustSay: [
    'Never guess where a field comes from.',
    'Ask me what happens to each code and each text that does not fit.',
    'Name every old field that stays behind.',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Customers', detail: '3 old fields, 3 new fields.' },
  stops: [
    ...[1, 2, 3].flatMap((row) => [
      `Old field, old field ${row}`,
      `Length, old field ${row}`,
      `Codes, old field ${row}`,
      `Left behind because, old field ${row}`,
      `Delete old field ${row}`,
    ]),
    'Add an old field',
    'Add several at once, old fields',
    ...[1, 2, 3].flatMap((row) => [
      `New field, new field ${row}`,
      `Required, new field ${row}`,
      `Length, new field ${row}`,
      `Codes, new field ${row}`,
      `Comes from, new field ${row}`,
      `Rule, new field ${row}`,
      `Delete new field ${row}`,
    ]),
    'Add a new field',
    'Add several at once, new fields',
    'What moves',
    'Copy table',
    'What moves, scrolls',
  ],
  heading: 'Where does each field go?',
  text: 'List the old and the new fields, and say what comes from what. The tool finds required fields with no source, text that will be cut off, codes with no match, and old fields nobody decided on.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first mapping is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new mapping goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted mapping comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new new field is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted new field comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a mapping with 200 new fields is full, and says so', ({ page }) =>
  check.full(page));

// The mapping called "Mine". olds and news: [name or parts]. A new field comes
// from 'o1' or 'o2'.
const startMapping = (page, olds, news) =>
  tool.start(page, [{ title: 'Mine', olds: oldsOf(olds), rows: news }]);
const type = async (page, name, text) => {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
};
const choose = (page, name, label) =>
  choice(page, name).selectOption({ label });
// What a dropdown says now.
const expectChosen = (page, name, words) =>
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
  await expect(callout(page)).toHaveCount(0);
}
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);

const whatMoves = (page) =>
  page.getByRole('region', { name: 'What moves', exact: true });
// The table as it is on the screen, without the words on top: [[cell, ...], ...].
const expectMoves = (page, lines) =>
  expect
    .poll(() =>
      whatMoves(page)
        .getByRole('table', { name: 'What moves', exact: true })
        .locator('tr')
        .evaluateAll((rows) =>
          rows.map((row) =>
            [...row.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim().replace(/\s+/g, ' '),
            ),
          ),
        ),
    )
    .toEqual([
      ['New field', 'Comes from', 'What happens', 'Still to decide'],
      ...lines,
    ]);

const NAME = { name: 'Full name', from: 'o1' };

test('AC-11: a new old field is at the end, ready to type in', async ({
  page,
}) => {
  await startMapping(page, [], []);
  const add = page
    .getByRole('button', { name: 'Add an old field', exact: true })
    // The callout can have one too, above it.
    .last();
  for (const [number, name] of [
    [1, 'Name'],
    [2, 'Phone'],
  ]) {
    await add.click();
    const cell = field(page, `Old field, old field ${number}`);
    await expect(cell).toBeFocused();
    await expect(cell).toHaveValue('');
    await page.keyboard.type(name);
    await page.keyboard.press('Tab');
    await expect(cell).toHaveValue(name);
  }
  await expect(field(page, 'Old field, old field 1')).toHaveValue('Name');
  await expect(field(page, 'Old field, old field 3')).toHaveCount(0);
});

test('AC-12: an old field that nothing uses needs a reason', async ({
  page,
}) => {
  await startMapping(page, ['Name', 'Remarks'], [NAME]);
  await expectCallout(
    page,
    'Nobody has decided on "Remarks". Does it move, or stay behind?',
  );
  await expectStatus(page, 'Decide every old field');
  await pressCallout(page, 'Go to old field 2');
  await expect(field(page, 'Left behind because, old field 2')).toBeFocused();
  await type(page, 'Left behind because, old field 2', 'Not used since 2019');
  await expectReady(page);
});

test('AC-13: a new field points to a deleted old field again after Undo', async ({
  page,
}) => {
  await startMapping(
    page,
    ['Name', { name: 'Phone', limit: '20', codes: 'M, L' }, 'Email'],
    [NAME, { name: 'Tel', from: 'o2' }, { name: 'Mail', from: 'o3' }],
  );
  // Saves the work once, so that there is something to compare with.
  await tool.rename(page, 'Same');
  const before = await tool.savedWork(page);
  await press(page, 'Delete old field 2');
  await expect(field(page, 'Old field, old field 2')).toHaveValue('Email');
  await expect(choice(page, 'Comes from, new field 2')).toHaveValue('');
  await expectChosen(page, 'Comes from, new field 1', '1. Name');
  await expectChosen(page, 'Comes from, new field 3', '2. Email');
  await undo(page).click();
  await expect(field(page, 'Old field, old field 2')).toHaveValue('Phone');
  await expectChosen(page, 'Comes from, new field 2', '2. Phone');
  await expectChosen(page, 'Comes from, new field 3', '3. Email');
  expect(await tool.savedWork(page)).toEqual(before);
});

test('AC-14: a length that is no whole number from 1 is named', async ({
  page,
}) => {
  await startMapping(page, ['Phone'], [NAME]);
  await expect(callout(page)).toHaveCount(0);
  for (const wrong of ['abc', '0', '1.5']) {
    await type(page, 'Length, old field 1', wrong);
    await expectCallout(
      page,
      `"${wrong}" isn't a length. How many characters fit in "Phone"?`,
    );
    await expectStatus(page, 'Fix the length');
    await pressCallout(page, 'Go to old field 1');
    await expect(field(page, 'Length, old field 1')).toBeFocused();
  }
  await type(page, 'Length, old field 1', '20');
  await expectReady(page);

  await type(page, 'Length, new field 1', 'abc');
  await expectCallout(
    page,
    '"abc" isn\'t a length. How many characters fit in "Full name"?',
  );
  await pressCallout(page, 'Go to new field 1');
  await expect(field(page, 'Length, new field 1')).toBeFocused();
});

test('AC-15: a new field offers every old field with its number, and "Choose"', async ({
  page,
}) => {
  await startMapping(page, ['Name', 'Phone'], [{ name: 'Tel' }]);
  const from = choice(page, 'Comes from, new field 1');
  await expectChosen(page, 'Comes from, new field 1', 'Choose');
  await expect(from.locator('option')).toHaveText([
    'Choose',
    '1. Name',
    '2. Phone',
  ]);
  await choose(page, 'Comes from, new field 1', '2. Phone');
  await expectChosen(page, 'Comes from, new field 1', '2. Phone');
  await choose(page, 'Comes from, new field 1', 'Choose');
  await expect(from).toHaveValue('');
  await expectChosen(page, 'Comes from, new field 1', 'Choose');
});

test('AC-16: a required field needs a source or a rule', async ({ page }) => {
  await startMapping(
    page,
    ['Name'],
    [NAME, { name: 'Country', required: 'yes' }],
  );
  await expectCallout(
    page,
    '"Country" is required, and nothing fills it. Where does it come from?',
  );
  await expectStatus(page, 'Find a source');
  await pressCallout(page, 'Go to new field 2');
  await expect(choice(page, 'Comes from, new field 2')).toBeFocused();
  await type(page, 'Rule, new field 2', 'Always NL');
  await expectReady(page);
});

test('AC-17: a field that is not required has to be decided on too', async ({
  page,
}) => {
  await startMapping(page, ['Name'], [NAME, { name: 'Fax' }]);
  await expectChosen(page, 'Required, new field 2', 'No');
  await expectCallout(page, 'Nothing fills "Fax". Should it stay empty?');
  await expectStatus(page, 'Decide every new field');
  await type(page, 'Rule, new field 2', 'Stays empty');
  await expectReady(page);
});

test('AC-18: text that is cut needs a rule, or a longer field', async ({
  page,
}) => {
  await startMapping(
    page,
    [{ name: 'Street', limit: '60' }],
    [{ name: 'Street', from: 'o1', limit: '40' }],
  );
  const message =
    '"Street" goes from 60 to 40 characters. What happens to longer ones?';
  await expectCallout(page, message);
  await expectStatus(page, 'Say what is cut');
  await pressCallout(page, 'Go to new field 1');
  await expect(field(page, 'Rule, new field 1')).toBeFocused();
  await type(page, 'Rule, new field 1', 'Cut after 40 characters');
  await expectReady(page);

  await type(page, 'Rule, new field 1', '');
  await expectCallout(page, message);
  await type(page, 'Length, new field 1', '60');
  await expectReady(page);
});

test('AC-19: a code without a match has to be named in the rule', async ({
  page,
}) => {
  await startMapping(
    page,
    [{ name: 'Status', codes: 'A, X' }],
    [{ name: 'State', from: 'o1', codes: 'A, B' }],
  );
  await expectCallout(
    page,
    '"Status" has the code "X", but the new field doesn\'t have it. What does it become?',
  );
  await expectStatus(page, 'Match every code');
  await pressCallout(page, 'Go to new field 1');
  await expect(field(page, 'Rule, new field 1')).toBeFocused();
  await type(page, 'Rule, new field 1', 'X becomes B');
  await expectReady(page);
});

test('AC-20: "a" and "A" are two codes', async ({ page }) => {
  await startMapping(
    page,
    [{ name: 'Status', codes: 'a' }],
    [{ name: 'State', from: 'o1', codes: 'A' }],
  );
  await expectCallout(
    page,
    '"Status" has the code "a", but the new field doesn\'t have it. What does it become?',
  );
  await expectStatus(page, 'Match every code');
  await type(page, 'Codes, new field 1', 'a');
  await expectReady(page);
});

test('AC-21: a name that is there twice is named with both numbers', async ({
  page,
}) => {
  await startMapping(
    page,
    ['Phone'],
    [
      { name: 'Phone', from: 'o1' },
      { name: 'PHONE', from: 'o1' },
    ],
  );
  // The spec doesn't say which of the two names it shows.
  await expect(callout(page)).toContainText(
    /New fields 1 and 2 are both called "phone"\. What is the difference\?/i,
  );
  await expectStatus(page, 'Say it once');
  await pressCallout(page, 'Go to new field 2');
  await expect(field(page, 'New field, new field 2')).toBeFocused();
  await type(page, 'New field, new field 2', 'Mobile');
  await expectReady(page);
});

test('AC-22: with every field decided on the mapping is ready, without a callout', async ({
  page,
}) => {
  await startMapping(page, ['Name'], [{ name: 'Full name' }]);
  await expect(callout(page)).toBeVisible();
  // The new field has no source, and nothing uses the old one. 1 + 1 = 2
  await expectCounts(page, ['1 new field', '1 old field', '2 open']);
  await choose(page, 'Comes from, new field 1', '1. Name');
  await expectCounts(page, ['1 new field', '1 old field', '0 open']);
  await expectReady(page);
});

test('AC-23: the table says where each field comes from, and what is to decide', async ({
  page,
}) => {
  await startMapping(
    page,
    [
      'Name',
      { name: 'Street', limit: '60' },
      { name: 'Status', codes: 'A, X, Y' },
    ],
    [
      '',
      { name: 'Address', from: 'o2', limit: '40' },
      { name: 'State', from: 'o3', codes: 'A' },
      { name: 'Email', required: 'yes' },
      { name: 'Fax' },
      { name: 'Country', rule: 'Always NL' },
    ],
  );
  const others = [
    ['Address', 'Street', '', 'Cut from 60 to 40'],
    ['State', 'Status', '', 'No match for X, Y'],
    ['Email, required', 'Nothing', '', 'No source'],
    ['Fax', 'Nothing', '', 'Nothing fills it'],
    ['Country', 'Nothing', 'Always NL', ''],
  ];
  await expectMoves(page, others);
  // What is to decide has the color for "Not ready" in DESIGN.md.
  const cell = (words) =>
    whatMoves(page).getByRole('cell', { name: words, exact: true });
  await expect(cell('No source')).toHaveCSS('color', 'rgb(156, 58, 18)');
  await expect(cell('Always NL')).not.toHaveCSS('color', 'rgb(156, 58, 18)');

  await type(page, 'New field, new field 1', 'Full name');
  await choose(page, 'Required, new field 1', 'Yes');
  await choose(page, 'Comes from, new field 1', '1. Name');
  await expectMoves(page, [
    ['Full name, required', 'Name', 'Copied as is', ''],
    ...others,
  ]);
});

test('AC-23: without a new field that has a name, the table is not there', async ({
  page,
}) => {
  await startMapping(page, ['Name'], ['']);
  await expect(field(page, 'New field, new field 1')).toBeVisible();
  await expect(whatMoves(page)).toHaveCount(0);
  await type(page, 'New field, new field 1', 'Full name');
  await expectMoves(page, [['Full name', 'Nothing', '', 'Nothing fills it']]);
});

test('AC-24: what stays behind is named under the table', async ({ page }) => {
  await startMapping(
    page,
    [
      { name: 'Name', why: 'Also kept for the archive' },
      { name: 'Fax', why: 'Nobody uses it' },
      { name: 'Remarks', why: 'Not used since 2019' },
    ],
    [NAME],
  );
  const words = (text) => whatMoves(page).getByText(text, { exact: true });
  await expect(words('Stay behind: Fax, Remarks.')).toBeVisible();
  await press(page, 'Delete old field 2');
  await expect(words('Stay behind: Remarks.')).toBeVisible();
  await press(page, 'Delete old field 2');
  await expect(whatMoves(page)).toBeVisible();
  await expect(whatMoves(page)).not.toContainText('Stay behind');
});

test('AC-25: the table is copied as Markdown', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startMapping(
    page,
    ['Name | first', { name: 'Street', limit: '60' }],
    [
      { name: 'Full name', required: 'yes', from: 'o1' },
      { name: 'Address', from: 'o2', limit: '40' },
      { name: 'Country', rule: 'Always NL' },
    ],
  );
  await expect(
    whatMoves(page).getByRole('button', { name: 'Copy table', exact: true }),
  ).toBeVisible();
  const text = await copied(page, 'Copy table');
  expect(text.trimEnd().split('\n')).toEqual([
    '| New field | Comes from | What happens | Still to decide |',
    '| --- | --- | --- | --- |',
    '| Full name, required | Name \\| first | Copied as is |  |',
    '| Address | Street |  | Cut from 60 to 40 |',
    '| Country | Nothing | Always NL |  |',
  ]);
});

test('AC-26: a refresh keeps the work and the open mapping', ({ page }) =>
  check.refresh(page));

test('AC-27: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-28: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-29: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-30: a ready mapping is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-31: the CSV has a row for each new field', ({ page }) =>
  check.csv(page));

test('AC-32: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-33: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-34: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-35: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-36: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-37: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-38: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-39: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-40: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-41: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-42: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-43: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-44: Undo of an import goes away once an imported mapping is changed', ({
  page,
}) => check.undoGone(page));

test('AC-45: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-46: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-47: the instructions pasted into Import give one ready mapping', ({
  page,
}) => check.skillExample(page));

test('AC-48: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-49: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-50: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-51: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-52: a mapping is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-53: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-54: the samples show every status', ({ page }) => check.samples(page));

test('AC-55: changing a sample leaves my own mappings alone', ({ page }) =>
  check.ownApart(page));

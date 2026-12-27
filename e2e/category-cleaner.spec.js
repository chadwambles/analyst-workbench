import { sheet } from '../src/tools/category-cleaner/logic.js';
import {
  alert,
  callout,
  choice,
  copied,
  download,
  extraWidth,
  field,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/category-cleaner.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Cities

- **Table:** shop.orders
- **Column:** city
- **Database:** PostgreSQL

| Spelling | How often | Group |
| --- | --- | --- |
| New York | 120 | New York |
| NY | 41 | New York |
| new york | 14 | New York |
| Boston | 88 | Boston |
| Bostn | 2 | Boston |
`;

const tool = toolFor(sheet, {
  id: 'category-cleaner',
  titleLabel: 'Name of the cleanup',
  status: 'Add a column',
  statuses: [
    'Add a column',
    'Fill in every spelling',
    'Remove a double spelling',
    'Look at a suggestion',
    'Put every spelling in a group',
    'Look at two group names',
    'Check the names for the SQL',
    'Ready',
  ],
  table: 'spellings',
  label: 'Spelling',
  other: { part: 'count', value: '41' },
  good: { title: 'Cities', text: GOOD },
  csv: {
    name: 'cleanups.csv',
    header:
      'cleanup,table,column,database,why both names can stay,read from,row,spelling,how often,group,missing,cleanup number',
    items: [
      {
        title: 'Shop',
        table: 'shop.orders',
        column: 'city',
        file: 'Pasted: 3 rows, 2 spellings.',
        rows: [
          { spelling: 'Paris, France', count: '2', group: 'Paris' },
          { spelling: '007', count: '1' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,PostgreSQL,,,,,,,Add a column,1',
      'Shop,shop.orders,city,PostgreSQL,,"Pasted: 3 rows, 2 spellings.",1,"Paris, France",2,Paris,Put every spelling in a group,2',
      `Shop,shop.orders,city,PostgreSQL,,"Pasted: 3 rows, 2 spellings.",2,'007,1,,Put every spelling in a group,2`,
    ],
  },
  skill: 'clean-categories',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never group spellings without my yes',
    'Never change or drop a spelling',
    'Ask for the different values, not for whole rows',
  ],
  example: { title: 'Cities', detail: '5 spellings.' },
  // Everything has a group, so there is nothing to answer.
  stops: [
    ...[1, 2, 3, 4, 5].flatMap((number) => [
      `Spelling, spelling ${number}`,
      `How often, spelling ${number}`,
      `Group, spelling ${number}`,
      `Delete spelling ${number}`,
    ]),
    'Add a spelling',
    'Add several at once',
    'Table',
    'Column',
    'Database',
    'Why both names can stay',
    // The table and the SQL can scroll, so the keyboard has to reach them.
    'The groups',
    'Download lookup table',
    'The groups, scrolls',
    'Copy SQL',
    'The SQL',
  ],
  heading: 'Six ways to write New York',
  text: 'Open a CSV file and pick a column, or paste one. The tool lists every spelling, and suggests which ones might be the same thing. You decide. Then you get a lookup table, with each spelling next to its group, and the SQL to use it. Your file is never saved.',
  samples: 15,
});
const { check } = tool;

test('AC-1: the first cleanup is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new cleanup goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted cleanup comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new spelling is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted spelling comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a cleanup with 500 spellings is full, and says so', ({ page }) =>
  check.full(page));

const region = (page, name) => page.getByRole('region', { name, exact: true });
const theFile = (page) => region(page, 'The file');
const suggestions = (page) => region(page, 'Suggestions');
const groupAs = (page) =>
  suggestions(page).getByRole('button', { name: /^Group as/ });
const noGroup = (page) => region(page, 'In no group yet');
const boxes = (page) => noGroup(page).getByRole('checkbox');
// The box with the SQL can be a region of its own inside the part.
const theSql = (page) => region(page, 'The SQL').first();
const says = (page, words) =>
  expect(page.getByText(words, { exact: true })).toBeVisible();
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
}
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);

// A cleanup with these spellings: [[spelling, count, group]].
const startRows = (page, rows, fields = {}) =>
  tool.start(page, [
    {
      title: 'Mine',
      ...fields,
      rows: rows.map(([spelling, count = '', group = '']) => ({
        spelling,
        count,
        group,
      })),
    },
  ]);
async function expectGroups(page, groups) {
  for (const [index, group] of groups.entries()) {
    await expect(tool.cell(page, index + 1, 'Group')).toHaveValue(group);
  }
}
// All rows of a column that was just added: [[spelling, count]].
async function expectAdded(page, rows) {
  for (const [index, [spelling, count]] of rows.entries()) {
    await expect(tool.cell(page, index + 1)).toHaveValue(spelling);
    await expect(tool.cell(page, index + 1, 'How often')).toHaveValue(count);
  }
  await expect(tool.cell(page, rows.length + 1)).toHaveCount(0);
  await expectGroups(
    page,
    rows.map(() => ''),
  );
}

async function startNew(page) {
  await page.goto(tool.path);
  await press(page, 'Start your first cleanup');
  await expect(tool.title(page)).toHaveValue('Untitled cleanup');
}
// The input is hidden, so it is found by its place.
const openFile = (page, content, name = 'orders.csv') =>
  theFile(page)
    .locator('input[type="file"]')
    .setInputFiles({
      name,
      mimeType: 'text/csv',
      buffer: Buffer.from(content),
    });
const toClean = (page) => choice(page, 'Column to clean');
async function useColumn(page, label) {
  await toClean(page).selectOption({ label });
  await press(page, 'Use this column');
}
async function pasteColumn(page, text) {
  await field(page, 'One value on each line, without the heading').fill(text);
  await press(page, 'Use these values');
}

test('AC-11: a column of a file gives its spellings, the most common first', async ({
  page,
}) => {
  await startNew(page);
  await openFile(
    page,
    'id,city,\n1,Paris,a\n2,new york,b\n3,New York,c\n4,New York,d\n5,New York,e\n6,new york,f\n',
  );
  // Nothing is chosen yet.
  await expect(toClean(page)).toHaveValue('');
  for (const label of ['id', 'city', 'Column 3']) {
    await expect(
      toClean(page).locator('option').getByText(label, { exact: true }),
    ).toHaveCount(1);
  }
  await useColumn(page, 'city');
  await expectAdded(page, [
    ['New York', '3'],
    ['new york', '2'],
    ['Paris', '1'],
  ]);
  await expect(tool.title(page)).toHaveValue('city');
  await expect(field(page, 'Column')).toHaveValue('city');
  await expect(theFile(page)).toContainText(
    'Read from orders.csv, column city: 6 rows, 3 spellings.',
  );
  await expect(region(page, 'Or paste a column')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Open a CSV file', exact: true }),
  ).toHaveCount(0);
});

test('R3, R8: the callout opens a file too, and the only column is chosen', async ({
  page,
}) => {
  await startNew(page);
  await expectCallout(
    page,
    'Which column has many spellings of the same thing? Open a CSV file, or paste the column below. It stays on this device.',
  );
  await says(
    page,
    'Your file is never saved. This tool only keeps the names of the file and the column, the different spellings, how often each one appears, and your groups.',
  );
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    pressCallout(page, 'Open a CSV file'),
  ]);
  await chooser.setFiles({
    name: 'cities.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('order city\nParis\n'),
  });
  await expect(toClean(page).locator('option:checked')).toHaveText(
    'order city',
  );
  await press(page, 'Use this column');
  await expectAdded(page, [['Paris', '1']]);
  await expect(field(page, 'Column')).toHaveValue('"order city"');
  await expect(theFile(page)).toContainText(
    'Read from cities.csv, column order city: 1 row, 1 spelling.',
  );
});

test('AC-12: a pasted column gives its spellings in the same way', async ({
  page,
}) => {
  await startNew(page);
  await pasteColumn(page, 'Paris\nNew York\nNew York\nnew york');
  await expectAdded(page, [
    ['New York', '2'],
    ['Paris', '1'],
    ['new york', '1'],
  ]);
  await expect(theFile(page)).toContainText('Pasted: 4 rows, 3 spellings.');
  await expect(tool.title(page)).toHaveValue('Untitled cleanup');
  await expect(field(page, 'Column')).toHaveValue('');
});

test('AC-13: without a column or a value it says so, and adds nothing', async ({
  page,
}) => {
  await startNew(page);
  for (const text of ['', '  ']) {
    await pasteColumn(page, text);
    await says(page, 'Paste a column first.');
  }
  await openFile(page, 'id,city\n1,Paris\n');
  await press(page, 'Use this column');
  await says(page, 'Choose the column to clean.');
  await expect(tool.cell(page, 1)).toHaveCount(0);
  await expect(tool.title(page)).toHaveValue('Untitled cleanup');

  await press(page, 'Open another file');
  await openFile(page, 'id,town\n1,Oslo\n');
  await useColumn(page, 'town');
  await expectAdded(page, [['Oslo', '1']]);
});

test('R8: a file that cannot be used says why, and adds nothing', async ({
  page,
}) => {
  await startNew(page);
  for (const [name, content, problem] of [
    [
      'orders.xlsx',
      Buffer.from([0x50, 0x4b, 3, 4, 20, 0, 6, 0, 8, 0, 0, 0, 0x21, 0]),
      'This is not a CSV file. In a spreadsheet, choose Save as, and then CSV.',
    ],
    ['headings.csv', 'id,city\n', 'This file has no rows under its headings.'],
  ]) {
    await openFile(page, content, name);
    await expect(alert(page)).toHaveText(problem);
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
    await expect(tool.cell(page, 1)).toHaveCount(0);
  }
});

test('R8: 100,000 pasted lines fit, and one more does not', async ({
  page,
}) => {
  await startNew(page);
  const lines = Array(100_000).fill('NY');
  // Playwright's own way to fill a box takes minutes here. A visitor pastes.
  const paste = async (text) => {
    await field(page, 'One value on each line, without the heading').evaluate(
      (element, words) => {
        const event = new Event('paste', { bubbles: true, cancelable: true });
        event.clipboardData = { getData: () => words };
        element.dispatchEvent(event);
      },
      text,
    );
    await expect(
      page.getByRole('button', { name: 'Use these values', exact: true }),
    ).toBeFocused();
    await press(page, 'Use these values');
  };
  await paste([...lines, 'NY'].join('\n'));
  await says(page, 'This is over 100,000 lines. Nothing was added.');
  await expect(tool.cell(page, 1)).toHaveCount(0);
  await says(page, '100,001 lines pasted.');
  await press(page, 'Paste something else');
  await expect(
    field(page, 'One value on each line, without the heading'),
  ).toBeFocused();
  await paste(lines.join('\n'));
  await expect(tool.cell(page, 1)).toHaveValue('NY');
  await expect(tool.cell(page, 2)).toHaveCount(0);
});

test('AC-14: spaces around a value do not count, and letter case does', async ({
  page,
}) => {
  await startNew(page);
  await pasteColumn(page, 'NY\n NY \nny');
  await expectAdded(page, [
    ['NY', '2'],
    ['ny', '1'],
  ]);
});

test('AC-15: it says what was left out, and that only 500 are here', async ({
  page,
}) => {
  // So many fields take Playwright seconds at each step on a slow computer.
  test.setTimeout(240_000);
  const slowly = expect.configure({ timeout: 60_000 });
  const rows = Array.from({ length: 501 }, (_, i) => `${i},Name ${i + 1}\n`);
  await startNew(page);
  await openFile(page, `id,city\n${rows.join('')}a,\nb,  \n`);
  await useColumn(page, 'city');
  for (const words of [
    '2 empty cells were left out.',
    "Only the 500 most common of 501 spellings are here. If this column isn't a list of categories, choose another one in a new cleanup.",
  ]) {
    await slowly(theFile(page)).toContainText(words);
  }
  await slowly(tool.cell(page, 500)).toHaveValue('Name 500');
  await slowly(tool.cell(page, 501)).toHaveCount(0);
});

test('AC-16: the other columns of the file are not saved', async ({ page }) => {
  await startNew(page);
  await openFile(page, 'customer,city\nMaria Jansen,Paris\nPeter Smith,Oslo\n');
  await useColumn(page, 'city');
  await tool.expectSaved(page, 'Paris');
  await page.reload();
  await expect(tool.cell(page, 1)).toHaveValue('Paris');
  const all = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
  );
  expect(all).toContain('Oslo');
  expect(all).not.toMatch(/customer|Maria|Peter/);
});

const LETTERS =
  'The same letters. Only capitals, spaces, accents or marks differ.';
const LOOK =
  'Almost the same letters. Look closely, because they could be different things.';
const YORK = [
  ['new york', '14'],
  ['New York', '120'],
  ['New-York', '3'],
];
const MISTAKE = [
  ['Boston', '88'],
  ['Bostn', '2'],
];

test('AC-17: the same letters are one suggestion, named after the most common one', async ({
  page,
}) => {
  await startRows(page, YORK);
  for (const words of [
    'New York (120)',
    'new york (14)',
    'New-York (3)',
    LETTERS,
  ]) {
    await expect(suggestions(page)).toContainText(words);
  }
  await expect(suggestions(page)).not.toContainText(LOOK);
  await expect(groupAs(page)).toHaveCount(1);
  await press(page, 'Group as New York');
  await expectGroups(page, ['New York', 'New York', 'New York']);
  await expect(suggestions(page)).toHaveCount(0);
  await expectReady(page);
});

test('AC-18: a typing mistake is suggested, with a line to look closely', async ({
  page,
}) => {
  await startRows(page, [['Bostn'], ['Boston', '88']]);
  await expect(suggestions(page)).toContainText('Boston (88)');
  await expect(suggestions(page)).toContainText(LOOK);
  await expect(suggestions(page)).not.toContainText(LETTERS);
  // Without a number there are no brackets.
  await expect(suggestions(page)).toContainText('Bostn');
  await expect(suggestions(page)).not.toContainText('Bostn (');
  await expect(groupAs(page)).toHaveText(['Group as Boston']);
});

test('AC-19: other products and other numbers are not suggested', async ({
  page,
}) => {
  await startRows(page, [
    ['Product A'],
    ['Product B'],
    ['Order 1'],
    ['Order 2'],
  ]);
  await expect(noGroup(page)).toBeVisible();
  await expect(suggestions(page)).toHaveCount(0);
  await expectStatus(page, 'Put every spelling in a group');
});

test('AC-20: nothing is grouped until I choose a button', async ({ page }) => {
  await startRows(page, YORK);
  await expectCallout(
    page,
    '"New York" and 2 other spellings look like the same thing. Are they?',
  );
  await pressCallout(page, 'Go to the suggestions');
  await expect(groupAs(page)).toBeFocused();
  await expectStatus(page, 'Look at a suggestion');
  await expectGroups(page, ['', '', '']);
  await expectCounts(page, ['3 spellings', '0 groups', '3 in no group']);
});

test('AC-21: "Keep apart" gives each its own group, and they are not suggested again', async ({
  page,
}) => {
  await startRows(page, MISTAKE);
  await suggestions(page)
    .getByRole('button', { name: /^Keep apart/ })
    .click();
  await expectGroups(page, ['Boston', 'Bostn']);
  await expect(suggestions(page)).toHaveCount(0);
  await expectReady(page);
  await tool.expectSaved(page, '"group":"Bostn"');
  await page.reload();
  await expectGroups(page, ['Boston', 'Bostn']);
  await expect(suggestions(page)).toHaveCount(0);
});

test('AC-22: a spelling is suggested for the group that is there', async ({
  page,
}) => {
  await startRows(page, [
    ['Boston', '88', 'Boston'],
    ['Oslo', '5', 'Oslo'],
    ['boston', '3'],
  ]);
  await expect(suggestions(page)).toContainText('boston (3)');
  await press(page, 'Group as Boston');
  await expectGroups(page, ['Boston', 'Oslo', 'Boston']);
  await expect(suggestions(page)).toHaveCount(0);
});

test('AC-23: all with the same letters are grouped at once, and a mistake stays', async ({
  page,
}) => {
  const all = page.getByRole('button', {
    name: 'Group all with the same letters',
    exact: true,
  });
  await startRows(page, [
    ...YORK,
    ['Madrid', '9'],
    ['madrid', '1'],
    ...MISTAKE,
  ]);
  await all.click();
  await expectGroups(page, [
    ...['New York', 'New York', 'New York'],
    ...['Madrid', 'Madrid'],
    ...['', ''],
  ]);
  await expect(groupAs(page)).toHaveText(['Group as Boston']);
  await expect(all).toHaveCount(0);

  // With one of them there is nothing to do at once.
  await startRows(page, [...YORK, ...MISTAKE]);
  await expect(groupAs(page)).toHaveCount(2);
  await expect(all).toHaveCount(0);
});

test('R10: the first 20 suggestions show, and how many more there are', async ({
  page,
}) => {
  const names = Array.from({ length: 34 }, (_, i) => `Name ${i + 1}`);
  await startRows(
    page,
    names.flatMap((name) => [[name], [name.toUpperCase()]]),
  );
  await expect(groupAs(page)).toHaveCount(20);
  await says(page, 'And 14 more after these.');
});

// How the number is set apart in the label is not in the spec.
const box = (page, spelling) =>
  noGroup(page).getByRole('checkbox', {
    name: new RegExp(`^${spelling}(?:\\W*\\d+\\W*)?$`),
  });
const BY_HAND = [
  ['NY', '41'],
  ['New York', '120'],
  ['Oslo', '5'],
];

test('AC-24: chosen spellings are in one group, named after the most common one', async ({
  page,
}) => {
  await startRows(page, BY_HAND);
  await box(page, 'NY').check();
  await box(page, 'New York').check();
  await press(page, 'Group the chosen ones');
  await expectGroups(page, ['New York', 'New York', '']);
  await expect(boxes(page)).toHaveCount(1);
  await expectCounts(page, ['3 spellings', '1 group', '1 in no group']);
});

test('AC-25: a group gets the name I type, and needs a chosen spelling', async ({
  page,
}) => {
  await startRows(page, BY_HAND);
  const name = page.getByLabel('Name of the group', { exact: true });
  await name.fill('Big Apple');
  await press(page, 'Group the chosen ones');
  await says(page, 'Choose at least one spelling.');
  await expectGroups(page, ['', '', '']);
  await box(page, 'NY').check();
  await box(page, 'New York').check();
  await name.fill('Big Apple');
  await press(page, 'Group the chosen ones');
  await expectGroups(page, ['Big Apple', 'Big Apple', '']);
});

test('AC-26: the rest each get their own group, also those that are not shown', async ({
  page,
}) => {
  const names = Array.from({ length: 101 }, (_, i) => `Name ${i + 1}`);
  await startRows(page, [
    ['NY', '41', 'New York'],
    ...names.map((name) => [name]),
  ]);
  await expect(boxes(page)).toHaveCount(100);
  await says(page, 'And 1 more. Use the search to find them.');
  await press(page, 'Keep the rest as they are');
  await expect(noGroup(page)).toHaveCount(0);
  await expect(tool.cell(page, 1, 'Group')).toHaveValue('New York');
  await expect(tool.cell(page, 2, 'Group')).toHaveValue('Name 1');
  await expect(tool.cell(page, 102, 'Group')).toHaveValue('Name 101');
  await expectReady(page);
});

test('R11: with more than 10 there is a search, in any letter case', async ({
  page,
}) => {
  const find = page.getByLabel('Find a spelling', { exact: true });
  const rows = 'Oslo,Lima,Rome,Bern,Cairo,Dakar,Quito,Seoul,Tunis,Minsk'
    .split(',')
    .map((name) => [name]);
  await startRows(page, rows);
  await expect(boxes(page)).toHaveCount(10);
  await expect(find).toHaveCount(0);

  await startRows(page, [...rows, ['San Marino']]);
  await expect(boxes(page)).toHaveCount(11);
  await find.fill('MAR');
  await expect(boxes(page)).toHaveCount(1);
  await expect(box(page, 'San Marino')).toBeVisible();
});

test('AC-27: a spelling without a group is named', async ({ page }) => {
  await startRows(page, [
    ['Oslo', '5', 'Oslo'],
    ['NYC', '3'],
    ['Lima', '2'],
    ['Rome', '1'],
  ]);
  await expectCallout(
    page,
    '3 spellings aren\'t in a group yet. The first is "NYC". Group it with others, or keep it as it is.',
  );
  await expectStatus(page, 'Put every spelling in a group');
  await pressCallout(page, 'Go to spelling 2');
  await expect(tool.cell(page, 2, 'Group')).toBeFocused();
  await settle(tool.cell(page, 2, 'Group'), 'New York');
  await settle(tool.cell(page, 3, 'Group'), 'Lima');
  await expectCallout(
    page,
    '1 spelling isn\'t in a group yet: "Rome". Add it to a group, or keep it as it is.',
  );
});

test('AC-28: two names that are almost the same are named, and a reason closes it', async ({
  page,
}) => {
  await startRows(page, [
    ['New York', '120', 'New York'],
    ['NYC', '3', 'new york'],
  ]);
  await expectCallout(
    page,
    'Two groups have almost the same name: "New York" and "new york". Give them one name. If they are two things, say why under "Why both names can stay".',
  );
  await expectStatus(page, 'Look at two group names');
  await pressCallout(page, 'Go to spelling 2');
  await expect(tool.cell(page, 2, 'Group')).toBeFocused();
  const reason = field(page, 'Why both names can stay');
  await settle(reason, '   ');
  await expectStatus(page, 'Look at two group names');
  await settle(reason, 'One is the state');
  await expectReady(page);
});

test('AC-29: a double spelling and an empty one are named', async ({
  page,
}) => {
  await startRows(page, [
    ['Oslo', '5', 'Oslo'],
    ['ny', '3', 'New York'],
    ['ny', '2', 'New York'],
  ]);
  await expectCallout(
    page,
    'Spelling 3, "ny", is the same as spelling 2. Delete one of them.',
  );
  await expectStatus(page, 'Remove a double spelling');
  await pressCallout(page, 'Go to spelling 3');
  await expect(tool.cell(page, 3)).toBeFocused();
  await settle(tool.cell(page, 3), '  ');
  await expectCallout(page, 'Spelling 3 is empty. Fill it in, or delete it.');
  await expectStatus(page, 'Fill in every spelling');
  await settle(tool.cell(page, 3), 'NY');
  await expectReady(page);
});

const CITIES = [
  ['Boston', '88', 'Boston'],
  ['NY', '41', 'New York'],
  ['New York', '120', 'New York'],
  ["O'Fallon", '', "O'Fallon"],
];

test('AC-30: the groups have their spellings, and how often they are there', async ({
  page,
}) => {
  await startRows(page, CITIES);
  const groups = region(page, 'The groups');
  await expect(groups.getByRole('columnheader')).toHaveText([
    'Group',
    'Spellings',
    'How often',
  ]);
  await expect(groups.getByRole('cell')).toHaveText([
    // 41 + 120 = 161
    ...['New York', 'NY, New York', '161'],
    ...['Boston', 'Boston', '88'],
    ...["O'Fallon", "O'Fallon", ''],
  ]);
});

test('AC-31: the lookup table is a CSV with a spelling and its group', async ({
  page,
}) => {
  await startRows(page, [...CITIES, ['=1+1', '1', 'Sums'], ['Lima', '1']]);
  const { name, text } = await download(page, 'Download lookup table');
  expect(name).toBe('lookup-table.csv');
  expect(text.replace(/^\uFEFF/, '').split('\r\n')).toEqual([
    'spelling,group',
    'Boston,Boston',
    'NY,New York',
    'New York,New York',
    "O'Fallon,O'Fallon",
    "'=1+1,Sums",
    '',
  ]);
});

const FILL_IN =
  'Fill in "Table" and "Column" above, and the SQL will use your names.';

// It runs on a real PostgreSQL in sql.test.js.
test('AC-32, AC-33: the SQL is copied, with a quote written twice', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startRows(page, CITIES, { table: 'shop.orders', column: 'city' });
  const sql = `CREATE TABLE city_groups (
  spelling VARCHAR(200) PRIMARY KEY,
  group_name VARCHAR(200) NOT NULL
);

INSERT INTO city_groups (spelling, group_name) VALUES
  ('Boston', 'Boston'),
  ('NY', 'New York'),
  ('New York', 'New York'),
  ('O''Fallon', 'O''Fallon');

SELECT
  t.*,
  COALESCE(g.group_name, t.city) AS city_group
FROM shop.orders AS t
LEFT JOIN city_groups AS g
  ON g.spelling = TRIM(t.city);`;
  expect((await copied(page, 'Copy SQL')).trimEnd()).toBe(sql);
  await expect(theSql(page)).toContainText(sql);
  await expect(
    page.getByText(
      "Try it on a copy first. Values with a tab, a line break or an unusual space in them won't match, so they stay as they are.",
    ),
  ).toBeVisible();
  await expect(page.getByText(FILL_IN)).toHaveCount(0);
});

test('AC-34: each database has its own SQL, and a line about what was tried', async ({
  page,
}) => {
  await startRows(page, CITIES, { table: 'order', column: 'city' });
  await expect(choice(page, 'Database').locator('option')).toHaveText([
    'PostgreSQL',
    'SQL Server',
    'MySQL',
  ]);
  await expect(theSql(page)).toContainText('FROM "order" AS t');
  await expect(page.getByText(/haven't tested this/)).toHaveCount(0);
  for (const [database, parts, line] of [
    [
      'SQL Server',
      [
        'FROM [order] AS t',
        "(N'NY', N'New York')",
        'TRIM(t.city) COLLATE Latin1_General_100_BIN2',
      ],
      "We haven't tested this SQL on a real SQL Server database.",
    ],
    [
      'MySQL',
      [
        'FROM `order` AS t',
        'CONVERT(TRIM(t.city) USING utf8mb4) COLLATE utf8mb4_bin',
      ],
      null,
    ],
  ]) {
    await choice(page, 'Database').selectOption({ label: database });
    for (const part of parts) {
      await expect(theSql(page)).toContainText(part);
    }
    if (line) await expect(page.getByText(line)).toBeVisible();
    await expect(page.getByText(/haven't tested this/)).toHaveCount(
      line ? 1 : 0,
    );
  }
});

test('AC-35: a name that cannot be read is named, and without names the SQL says so', async ({
  page,
}) => {
  await startRows(page, CITIES, { table: 'shop..orders', column: 'a.b' });
  await expectCallout(
    page,
    '"shop..orders" can\'t be the name of a table: the name has an empty part. Fix it, or leave it empty.',
  );
  await expectStatus(page, 'Check the names for the SQL');
  await pressCallout(page, 'Go to "Table"');
  await expect(field(page, 'Table')).toBeFocused();
  await settle(field(page, 'Table'), '');
  await expectCallout(
    page,
    '"a.b" can\'t be the name of a column: a column name with a period in it needs quotes around it. Fix it, or leave it empty.',
  );
  await pressCallout(page, 'Go to "Column"');
  await expect(field(page, 'Column')).toBeFocused();
  await settle(field(page, 'Column'), '');
  await expectReady(page);

  await expect(theSql(page)).toContainText('FROM your_table AS t');
  await expect(theSql(page)).toContainText('TRIM(t.your_column)');
  await expect(page.getByText(FILL_IN)).toBeVisible();
  await settle(field(page, 'Table'), 'orders');
  await expect(page.getByText(FILL_IN)).toBeVisible();
  await settle(field(page, 'Column'), 'city');
  await expect(theSql(page)).toContainText('FROM orders AS t');
  await expect(page.getByText(FILL_IN)).toHaveCount(0);
});

test('AC-36: with everything in a group it is ready', async ({ page }) => {
  await startRows(page, [...CITIES, ['Lima', '1']]);
  await expectCounts(page, ['5 spellings', '3 groups', '1 in no group']);
  await settle(tool.cell(page, 5, 'Group'), 'Lima');
  await expectCounts(page, ['5 spellings', '4 groups', '0 in no group']);
  await expect(noGroup(page)).toHaveCount(0);
  await expectReady(page);
});

test('R12, R13: without a group there is no lookup table and no SQL', async ({
  page,
}) => {
  await startRows(page, BY_HAND);
  await expect(noGroup(page)).toBeVisible();
  await expect(region(page, 'The groups')).toHaveCount(0);
  await expect(theSql(page)).toHaveCount(0);
});

test('AC-37: a refresh keeps the work and the open cleanup', ({ page }) =>
  check.refresh(page));

test('AC-38: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-39: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-40: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-41: a ready cleanup is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-42: the CSV has a row for each spelling', ({ page }) =>
  check.csv(page));

test('AC-43: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-44: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-45: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-46: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-47: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-48: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-49: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-50: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-51: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-52: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-53: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-54: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-55: Undo of an import goes away once an imported cleanup is changed', ({
  page,
}) => check.undoGone(page));

test('AC-56: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-57: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-58: the instructions pasted into Import give one ready cleanup', ({
  page,
}) => check.skillExample(page));

test('AC-59: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-60: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-61: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-62: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-63: a cleanup is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-64: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-65: the samples show every status', ({ page }) => check.samples(page));

test('AC-66: changing a sample leaves my own cleanups alone', ({ page }) =>
  check.ownApart(page));

test('AC-62: suggestions and spellings are answered by keyboard', async ({
  page,
}) => {
  await startRows(page, [...BY_HAND, ...MISTAKE]);
  const pressEnter = async (name) => {
    await page.getByRole('button', { name, exact: true }).focus();
    await page.keyboard.press('Enter');
  };
  await pressEnter('Group as Boston');
  await expectGroups(page, ['', '', '', 'Boston', 'Boston']);
  for (const name of ['NY', 'New York']) {
    await box(page, name).focus();
    await page.keyboard.press('Space');
    await expect(box(page, name)).toBeChecked();
  }
  await pressEnter('Group the chosen ones');
  await expectGroups(page, ['New York', 'New York', '', 'Boston', 'Boston']);
});

test('AC-64: long spellings do not widen the page anywhere', async ({
  page,
}) => {
  const long = (letter) => letter.repeat(200);
  const most = '999999999';
  await startRows(
    page,
    [
      [long('x'), most],
      [long('X'), most],
      [long('y'), most],
      [long('z'), most, 'g'.repeat(200)],
    ],
    { table: long('t'), column: long('c') },
  );
  for (const name of ['Suggestions', 'In no group yet', 'The groups']) {
    await expect(region(page, name)).toBeVisible();
  }
  await expect(theSql(page)).toContainText(long('z'));
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('grouping, and adding a column, can be taken back whole', async ({
  page,
}) => {
  await startRows(page, [...YORK, ['Oslo'], ['Lima']]);
  await press(page, 'Keep the rest as they are');
  await expectGroups(page, ['', '', '', 'Oslo', 'Lima']);
  await undo(page).click();
  await expectGroups(page, ['', '', '', '', '']);
  await press(page, 'Group as New York');
  await expectGroups(page, ['New York', 'New York', 'New York', '', '']);
  await undo(page).click();
  await expectGroups(page, ['', '', '', '', '']);
  // Not once something else was changed.
  await press(page, 'Group as New York');
  await tool.cell(page, 4, 'Group').fill('Oslo');
  await expect(undo(page)).toHaveCount(0);

  await tool.showList(page);
  await press(page, 'New cleanup');
  await openFile(page, 'id,city\n7,Paris\n8,Paris\n');
  await useColumn(page, 'id');
  await expect(tool.title(page)).toHaveValue('id');
  await undo(page).click();
  await expect(tool.title(page)).toHaveValue('Untitled cleanup');
  await expect(field(page, 'Column')).toHaveValue('');
});

test('a second quick press does not answer the next suggestion', async ({
  page,
}) => {
  await startRows(page, [['Paris'], ['paris'], ['Rome'], ['rome']]);
  await groupAs(page).first().dblclick();
  await expectGroups(page, ['Paris', 'Paris', '', '']);
});

test('after adding a column the first suggestion is next', async ({ page }) => {
  await startNew(page);
  await pasteColumn(page, 'Oslo\nBoston\nboston');
  await expect(groupAs(page)).toBeFocused();
});

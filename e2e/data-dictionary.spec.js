import { sheet } from '../src/tools/data-dictionary/logic.js';
import { createItem, newRow } from '../src/lib/sheet/work.js';
import { callout, press, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/data-dictionary.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

const GOOD = `## Online store

| Term | Meaning | Owner | Example | Codes | Comes from | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Active customer | Someone who ordered in the last 12 months | Head of sales | Bought a lamp in March |  | orders table |  |  |
| Order status | How far along the order is | Warehouse lead | S | N = New, S = Shipped, C = Canceled | orders.status |  |  |
| Region | The region | Head of sales | North |  |  | Everyone here knows the four regions | Repeats the term |
`;

const tool = toolFor(sheet, {
  id: 'data-dictionary',
  titleLabel: 'Name of the dictionary',
  status: 'Add a term',
  statuses: [
    'Add a term',
    'Name every term',
    'Give every term a meaning',
    'Remove the duplicate',
    'Settle on one meaning',
    "Don't just repeat the term",
    'Settle on one term',
    'Explain every code',
    'Give every term an owner',
    'Ready',
  ],
  table: 'terms',
  label: 'Term',
  other: { part: 'source', value: 'orders table' },
  good: { title: 'Online store', text: GOOD },
  csv: {
    name: 'data-dictionary.csv',
    header:
      'dictionary,row,term,meaning,owner,example,codes,comes from,keep it because,found,missing,dictionary number',
    items: [
      {
        title: 'Shop',
        rows: [
          {
            term: 'Active customer',
            meaning: 'Someone who ordered, in the last year',
            owner: 'Ann',
            example: '007',
            source: 'orders table',
          },
          {
            term: 'Status',
            meaning: 'How far along the order is',
            owner: 'Ann',
            codes: 'A = Active, X',
          },
          {
            term: 'Region',
            meaning: 'The region',
            owner: 'Ann',
            keep: 'Everyone knows it',
          },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,Add a term,1',
      `Shop,1,Active customer,"Someone who ordered, in the last year",Ann,'007,,orders table,,,Explain every code,2`,
      'Shop,2,Status,How far along the order is,Ann,,"A = Active, X",,,"No meaning for the code ""X""",Explain every code,2',
      'Shop,3,Region,The region,Ann,,,,Everyone knows it,Repeats the term,Explain every code,2',
    ],
  },
  skill: 'build-data-dictionary',
  mustSay: [
    'Never invent a meaning, a code or an owner.',
    'Ask me who decides when two people mean different things.',
    'Keep one meaning for each term.',
  ],
  example: { title: 'Library loans', detail: '4 terms.' },
  stops: [
    ...[1, 2, 3].flatMap((number) => [
      `Term, term ${number}`,
      `Meaning, term ${number}`,
      `Owner, term ${number}`,
      `Example, term ${number}`,
      `Codes, term ${number}`,
      `Comes from, term ${number}`,
      `Keep it because, term ${number}`,
      `Delete term ${number}`,
    ]),
    'Add a term',
    'Add several at once',
    'What was found',
  ],
  heading: "What do your team's words mean?",
  text: 'Write down each term or field your team uses and what it means. The tool flags a term with two meanings, two terms with the same meaning, and a meaning that only repeats the term.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first dictionary is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new dictionary goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted dictionary comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new term is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted term comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a dictionary with 500 terms is full, and says so', ({ page }) =>
  check.full(page));

const owner = 'Ann';
const ACTIVE = {
  term: 'Active customer',
  meaning: 'Someone who ordered this year',
  owner,
};
const INVOICE = { term: 'Invoice', meaning: 'A request for money', owner };
const REGION = { term: 'Region', meaning: 'Where the shop is', owner };
const PRICE = { term: 'Price', meaning: 'What a customer pays', owner };
const STATUS = { term: 'Status', meaning: 'How far along it is', owner };
const ORDER_DATE = {
  term: 'Order date',
  meaning: 'The date of the order',
  owner,
};
const REASON = 'Finance has its own meaning, by law';
const REPEATS = 'Repeats the term. What would someone new get wrong?';
const NOTHING =
  'No problems found. Ask someone new on the team to read the dictionary.';
const NOT_AI =
  'The tool compares words. It isn\'t AI, and it doesn\'t know what your terms mean. If a finding is wrong, write why under "Keep it because".';

const whatWasFound = (page) =>
  page.getByRole('region', { name: 'What was found', exact: true });
const foundItems = (page) =>
  page
    .getByRole('list', { name: 'Terms with something found', exact: true })
    .locator(':scope > li');
const keep = (page, number) => tool.cell(page, number, 'Keep it because');
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);

// The callout says this, and its button goes to that term.
async function expectCallout(page, message, number) {
  await expect(callout(page).getByText(message, { exact: true })).toBeVisible();
  await press(page, `Go to term ${number}`);
  await expect(page.locator(':focus')).toHaveAccessibleName(
    new RegExp(`, term ${number}$`),
  );
}

// One dictionary for each of these: [title, rows, status].
async function expectStatuses(page, all) {
  await tool.start(
    page,
    all.map(([title, rows]) => ({ title, rows })),
  );
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText(
    all.map(([title, , status]) => `${title}${status}`),
  );
  await tool.open(page, all[0][0]);
}

// What the part shows, and nothing more: [{ number, name, lines }].
async function expectFound(page, all) {
  await expect(foundItems(page)).toHaveCount(all.length);
  for (const [index, { number, name, lines }] of all.entries()) {
    const item = foundItems(page).nth(index);
    for (const line of lines) {
      await expect(item.getByText(line, { exact: true })).toBeVisible();
    }
    let left = (await item.textContent()).replace(/\s+/g, ' ');
    for (const words of [...lines, name]) {
      expect(left).toContain(words);
      left = left.replace(words, ' ');
    }
    // Only its number is left.
    expect(left).toMatch(new RegExp(`^\\W*(Term )?${number}\\W*$`));
  }
}

test('AC-11: a term needs a name and a meaning', async ({ page }) => {
  await expectStatuses(page, [
    ['No name', [INVOICE, { ...ACTIVE, term: '  ' }], 'Name every term'],
    [
      'No meaning',
      [INVOICE, { ...ACTIVE, meaning: ' ' }],
      'Give every term a meaning',
    ],
  ]);
  await expectCallout(page, 'Term 2 has no name. What is the word?', 2);
  await tool.open(page, 'No meaning');
  await expectCallout(page, 'What does "Active customer" mean?', 2);
});

test('AC-12: a term needs an owner, and nothing else', async ({ page }) => {
  await expectStatuses(page, [
    [
      'No owner',
      [INVOICE, { ...ACTIVE, owner: '' }],
      'Give every term an owner',
    ],
    ['Enough', [ACTIVE], 'Ready'],
  ]);
  await expectCallout(page, 'Who decides what "Active customer" means?', 2);
  await tool.cell(page, 2, 'Owner').fill(owner);
  await expect(callout(page)).toHaveCount(0);
});

test('AC-13: a term with two meanings is found, and the callout goes to the lower one', async ({
  page,
}) => {
  await expectStatuses(page, [
    [
      'Mine',
      [
        INVOICE,
        ACTIVE,
        REGION,
        PRICE,
        { ...ACTIVE, meaning: 'Someone with a contract' },
      ],
      'Settle on one meaning',
    ],
  ]);
  await expectCallout(
    page,
    '"Active customer" means two things, in terms 2 and 5. Which one is right?',
    5,
  );
  await expectFound(page, [
    {
      number: 5,
      name: 'Active customer',
      lines: ['Two meanings: term 2 says something else. Which one is right?'],
    },
  ]);
});

test('AC-14: letter case and spaces make no other term, and an "s" does', async ({
  page,
}) => {
  const other = { meaning: 'Someone with a contract', owner };
  await expectStatuses(page, [
    [
      'Same',
      [ACTIVE, { ...other, term: 'active  customer' }],
      'Settle on one meaning',
    ],
    [
      'Not the same',
      [
        { ...ACTIVE, term: 'Customer' },
        { ...other, term: 'Customers' },
      ],
      'Ready',
    ],
  ]);
});

test('AC-15: a duplicate has to go, or stay with a reason', async ({
  page,
}) => {
  await expectStatuses(page, [
    ['Mine', [INVOICE, ACTIVE, ACTIVE], 'Remove the duplicate'],
  ]);
  const message =
    '"Active customer" is in the list twice, as terms 2 and 3, with the same meaning. Which one stays?';
  await expectCallout(page, message, 3);
  await expect(
    foundItems(page).getByText('The same as term 2. Which one stays?', {
      exact: true,
    }),
  ).toBeVisible();
  await keep(page, 3).fill(REASON);
  await keep(page, 3).press('Tab');
  await expect(callout(page)).toHaveCount(0);
  await keep(page, 3).fill('');
  await expectCallout(page, message, 3);
  await press(page, 'Delete term 3');
  await expect(callout(page)).toHaveCount(0);
});

test('AC-16: two terms with the same meaning are found', async ({ page }) => {
  await expectStatuses(page, [
    [
      'Mine',
      [
        { term: 'Client', meaning: 'The person who pays.', owner },
        { term: 'Customer', meaning: 'person who PAYS', owner },
      ],
      'Settle on one term',
    ],
  ]);
  await expectCallout(
    page,
    '"Client" and "Customer" mean the same thing. Which word will you use?',
    2,
  );
  await expectFound(page, [
    {
      number: 2,
      name: 'Customer',
      lines: ['Same meaning as "Client", term 1. Which word will you use?'],
    },
  ]);
});

test('AC-17, AC-18: a meaning that only repeats the term is found', async ({
  page,
}) => {
  await expectStatuses(page, [
    ['Repeats', [ORDER_DATE], "Don't just repeat the term"],
    [
      'Says more',
      [{ ...ORDER_DATE, meaning: 'The day the customer paid' }],
      'Ready',
    ],
    [
      'Field',
      [{ term: 'customer_id', meaning: 'The ID of the customer', owner }],
      "Don't just repeat the term",
    ],
  ]);
  await expectCallout(
    page,
    'The meaning of "Order date" only repeats the term. What would someone new get wrong?',
    1,
  );
  await expectFound(page, [
    { number: 1, name: 'Order date', lines: [REPEATS] },
  ]);
});

test('AC-19, AC-20: a code without a meaning is found', async ({ page }) => {
  await expectStatuses(page, [
    ['One', [{ ...STATUS, codes: 'A = Active, X' }], 'Explain every code'],
    ['All', [{ ...STATUS, codes: 'A = Active, X = Closed' }], 'Ready'],
    ['Comma', [{ ...STATUS, codes: 'A = Active, paid; X = Closed' }], 'Ready'],
  ]);
  await expectCallout(page, 'What does the code "X" mean in "Status"?', 1);
  await expectFound(page, [
    {
      number: 1,
      name: 'Status',
      lines: ['No meaning for the code "X". What does it stand for?'],
    },
  ]);
  await tool.cell(page, 1, 'Codes').fill('X, Y');
  await expectFound(page, [
    {
      number: 1,
      name: 'Status',
      lines: ['No meaning for the codes "X", "Y". What do they stand for?'],
    },
  ]);
});

test('AC-21, AC-22, AC-23: a reason closes the finding, and only spaces do not', async ({
  page,
}) => {
  const message =
    'The meaning of "Order date" only repeats the term. What would someone new get wrong?';
  const open = { number: 2, name: 'Order date', lines: [REPEATS] };
  await tool.start(page, [{ title: 'Mine', rows: [ACTIVE, ORDER_DATE] }]);
  await expectCounts(page, ['2 terms', '1 to settle', '0 kept']);

  await keep(page, 2).fill('   ');
  await keep(page, 2).press('Tab');
  await expectCallout(page, message, 2);
  await expectCounts(page, ['2 terms', '1 to settle', '0 kept']);
  await expectFound(page, [open]);

  await keep(page, 2).fill(REASON);
  await expect(callout(page)).toHaveCount(0);
  await expectCounts(page, ['2 terms', '0 to settle', '1 kept']);
  await expectFound(page, [{ ...open, lines: [REPEATS, `Kept: ${REASON}`] }]);
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText(['MineReady']);

  await tool.open(page, 'Mine');
  await keep(page, 2).fill('');
  await expectCallout(page, message, 2);
  await expectCounts(page, ['2 terms', '1 to settle', '0 kept']);
});

test('AC-24, AC-26: each term shows with a line for each finding, and no meaning is offered', async ({
  page,
}) => {
  await tool.start(page, [
    {
      title: 'Mine',
      rows: [ACTIVE, { ...ORDER_DATE, codes: 'X' }, REGION, ORDER_DATE],
    },
  ]);
  // This also checks that nothing else is there.
  await expectFound(page, [
    {
      number: 2,
      name: 'Order date',
      lines: [REPEATS, 'No meaning for the code "X". What does it stand for?'],
    },
    {
      number: 4,
      name: 'Order date',
      lines: [REPEATS, 'The same as term 2. Which one stays?'],
    },
  ]);
  // The only button is the heading, which folds the list.
  await expect(whatWasFound(page).getByRole('button')).toHaveText([
    'What was found',
  ]);
  for (const role of ['link', 'textbox', 'combobox']) {
    await expect(whatWasFound(page).getByRole(role)).toHaveCount(0);
  }
  await expect(tool.cell(page, 2, 'Meaning')).toHaveValue(ORDER_DATE.meaning);
});

test('AC-25: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine', rows: [{ term: 'Order date' }] }]);
  await expect(tool.cell(page, 1)).toBeVisible();
  const part = whatWasFound(page);
  await expect(part).toHaveCount(0);

  const meaning = tool.cell(page, 1, 'Meaning');
  await meaning.fill('The day the customer paid');
  await expect(part.getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();
  await expect(foundItems(page)).toHaveCount(0);

  await meaning.fill(ORDER_DATE.meaning);
  await expect(foundItems(page)).toHaveCount(1);
  await expect(part.getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();
});

test('AC-27: with 500 terms, each letter shows within a fifth of a second', async ({
  page,
}) => {
  const terms = Array.from({ length: 500 }, (_, index) =>
    newRow(sheet, 'terms', `t${index + 1}`, {
      term: `Field number ${index + 1}`,
      meaning: `What the customer chose in step ${index + 1} of the order form, before the shop has checked whether it can still be delivered`,
      owner: 'Head of sales',
      example: `Example ${index + 1}`,
      codes: 'N = New, S = Shipped, C = Canceled',
      source: `orders.field_${index + 1}`,
      keep: 'Finance uses it too',
    }),
  );
  const large = {
    ...createItem(sheet, 'large', '2027-05-20T09:00:00.000Z'),
    title: 'Large',
    terms,
  };
  await page.goto(tool.path);
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Restore backup'),
  ]);
  await chooser.setFiles({
    name: 'b.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ dictionaries: [large], selectedId: null }),
    ),
  });
  await tool.open(page, 'Large');

  const meaning = tool.cell(page, 250, 'Meaning');
  await meaning.focus();
  // Not the End key: in a text of more than one line it stops at the line.
  await meaning.evaluate((box) =>
    box.setSelectionRange(box.value.length, box.value.length),
  );
  // Counts from the key until the frame with the letter in it is painted.
  await meaning.evaluate((box) => {
    window.times = [];
    box.addEventListener('keydown', ({ timeStamp }) => {
      const before = box.value;
      const look = () => {
        if (box.value === before) requestAnimationFrame(look);
        else {
          setTimeout(() => window.times.push(performance.now() - timeStamp));
        }
      };
      requestAnimationFrame(look);
    });
  });
  const word = 'settlements';
  for (const [index, letter] of [...word].entries()) {
    await page.keyboard.press(letter);
    await page.waitForFunction(
      (count) => window.times.length === count,
      index + 1,
    );
  }
  await expect(meaning).toHaveValue(`${terms[249].meaning}${word}`);
  const times = await page.evaluate(() => window.times);
  // The middle one of 11, so that one slow moment of the computer doesn't fail it.
  expect(times.sort((a, b) => a - b)[5]).toBeLessThan(200);
  await tool.expectSaved(page, word);
});

test('AC-28: a refresh keeps the work and the open dictionary', ({ page }) =>
  check.refresh(page));

test('AC-29: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-30: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-31: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-32: a ready dictionary is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-33: the CSV has a row for each term', ({ page }) => check.csv(page));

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

test('AC-46: Undo of an import goes away once an imported dictionary is changed', ({
  page,
}) => check.undoGone(page));

test('AC-47: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-48: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-49: the instructions pasted into Import give one ready dictionary', ({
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

test('AC-54: a dictionary is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-55: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-56: the samples show every status', ({ page }) => check.samples(page));

test('AC-57: changing a sample leaves my own dictionaries alone', ({ page }) =>
  check.ownApart(page));

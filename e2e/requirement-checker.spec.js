import { sheet } from '../src/tools/requirement-checker/logic.js';
import {
  callout,
  canAdd,
  chooseCsv,
  copied,
  download,
  pasteText,
  press,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/requirement-checker.md has a test here. What works the
// same in every tool of this kind is checked by sheet.js.

const GOOD = `## Online store, first release

| Requirement | Reference | Why it can stay | Found |
| --- | --- | --- | --- |
| The store must show the total within 2 seconds | REQ-1 |  |  |
| The store must keep personal data securely | REQ-2 | The security team has a standard for this | Vague: "securely" |
`;

const tool = toolFor(sheet, {
  id: 'requirement-checker',
  titleLabel: 'Name of the list',
  status: 'Add a requirement',
  statuses: [
    'Add a requirement',
    'Write every requirement',
    'Say who does it',
    'Split two needs',
    'Add a number',
    'Replace vague words',
    'Remove the duplicate',
    'Ready',
  ],
  table: 'requirements',
  label: 'Requirement',
  other: { part: 'ref', value: 'REQ-9' },
  good: { title: 'Online store, first release', text: GOOD },
  csv: {
    name: 'requirements.csv',
    header:
      'list,row,requirement,reference,why it can stay,found,missing,list number',
    items: [
      {
        title: 'Shop',
        rows: [
          { text: 'The shop must pack, wrap and send it fast', ref: '007' },
          { text: 'The shop must close at 6', keep: 'It is the law' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,Add a requirement,1',
      `Shop,1,"The shop must pack, wrap and send it fast",'007,,"Two needs: ""and send""; Vague: ""fast""",Split two needs,2`,
      'Shop,2,The shop must close at 6,,It is the law,,Split two needs,2',
    ],
  },
  skill: 'check-requirements',
  mustSay: [
    'Never rewrite a requirement unless I ask for it.',
    'Never invent a number or an actor.',
    'Keep the words of my notes.',
  ],
  example: { title: 'Library app, first version', detail: '4 requirements.' },
  stops: [
    'Requirement, requirement 1',
    'Reference, requirement 1',
    'Why it can stay, requirement 1',
    'Delete requirement 1',
    'Requirement, requirement 2',
    'Reference, requirement 2',
    'Why it can stay, requirement 2',
    'Delete requirement 2',
    'Add a requirement',
    'Add several at once',
    'What was found',
  ],
  heading: 'Find the requirements nobody can test',
  text: 'Paste your requirements and see the words that two people would read differently. It flags and asks. You decide.',
  samples: 12,
});
const { check } = tool;

test('AC-1: the first list is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new list goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted list comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new requirement is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted requirement comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a list with 200 requirements is full, and says so', ({ page }) =>
  check.full(page));

const NO_ACTOR = 'No actor. Who does it, or which system?';
const twoNeeds = (words) =>
  `Two needs: "${words}". Give each one its own requirement.`;
const noNumber = (words) => `No number: "${words}". How much, or how long?`;
const vague = (words) => `Vague: "${words}". How would you measure it?`;
const NOT_AI =
  'This is a list of words and rules, not AI. It can miss things, and it can be wrong. When it is, say why the requirement can stay.';
const NOTHING =
  'Nothing was found. Ask the person who has to test it how they would do that.';
const REASON = 'The law uses this word';

const whatWasFound = (page) =>
  page.getByRole('region', { name: 'What was found', exact: true });
const foundItems = (page) =>
  page
    .getByRole('list', { name: 'Requirements with something found' })
    .locator(':scope > li');
const reason = (page, number) => tool.cell(page, number, 'Why it can stay');
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();

// What the part shows, and nothing more: [{ number, ref, text, marks, lines }].
async function expectFound(page, all) {
  await expect(foundItems(page)).toHaveCount(all.length);
  for (const [index, one] of all.entries()) {
    const { number, ref, text, marks, lines } = one;
    const item = foundItems(page).nth(index);
    await expect(item).toContainText(text);
    await expect(item.locator('mark')).toHaveText(marks);
    for (const line of lines) {
      await expect(item.getByText(line, { exact: true })).toBeVisible();
    }
    let left = (await item.textContent()).replace(/\s+/g, ' ');
    for (const words of [text, ...lines, ref].filter(Boolean)) {
      expect(left).toContain(words);
      left = left.replace(words, ' ');
    }
    // Only its number is left.
    expect(left).toMatch(new RegExp(`^\\W*(Requirement )?${number}\\W*$`));
  }
}

test('AC-11, AC-12, AC-13, AC-14, AC-15: a requirement without an actor is found', async ({
  page,
}) => {
  await tool.start(page, [
    {
      title: 'Mine',
      rows: [
        'The shop must send a receipt',
        'Password reset by email',
        'It must close after 1 hour',
        'If the card is refused, it must stop',
        'The total must be shown',
        'The total must be shown by the till',
        'A guest must be allowed to cancel',
      ],
    },
  ]);
  const lines = [NO_ACTOR];
  await expectFound(page, [
    { number: 2, text: 'Password reset by email', marks: [], lines },
    { number: 3, text: 'It must close after 1 hour', marks: ['It'], lines },
    {
      number: 4,
      text: 'If the card is refused, it must stop',
      marks: ['it'],
      lines,
    },
    {
      number: 5,
      text: 'The total must be shown',
      marks: ['must be shown'],
      lines,
    },
  ]);
});

test('AC-16, AC-17, AC-18: two needs in one requirement are found', async ({
  page,
}) => {
  await tool.start(page, [
    {
      title: 'Mine',
      rows: [
        'The shop must pack and send the order',
        'The shop must send a receipt. It must save the order',
        'The shop must show the name and the price',
        'The shop must take cash and/or cards',
      ],
    },
  ]);
  await expectFound(page, [
    {
      number: 1,
      text: 'The shop must pack and send the order',
      marks: ['and send'],
      lines: [twoNeeds('and send')],
    },
    {
      number: 2,
      text: 'The shop must send a receipt. It must save the order',
      marks: ['must'],
      lines: [twoNeeds('must')],
    },
    {
      number: 4,
      text: 'The shop must take cash and/or cards',
      marks: ['and/or'],
      lines: [twoNeeds('and/or')],
    },
  ]);
});

test('AC-19, AC-20: a limit without a number is found', async ({ page }) => {
  await tool.start(page, [
    {
      title: 'Mine',
      rows: [
        'The shop must answer within the time agreed',
        'The shop must answer within 2 seconds',
        'The shop must answer within two seconds',
        'The shop must answer within a day',
        'The shop must keep at least the last orders. There are 5 of them',
        'The shop must keep the list up to date',
      ],
    },
  ]);
  await expectFound(page, [
    {
      number: 1,
      text: 'The shop must answer within the time agreed',
      marks: ['within'],
      lines: [noNumber('within')],
    },
    {
      number: 5,
      text: 'The shop must keep at least the last orders. There are 5 of them',
      marks: ['at least'],
      lines: [noNumber('at least')],
    },
  ]);
});

test('AC-21, AC-22, AC-23: a vague word is found, and the callout asks about it', async ({
  page,
}) => {
  await tool.start(page, [
    {
      title: 'Mine',
      rows: [
        'The shop must deliver breakfast',
        'The shop must be fast',
        'The till must be FAST',
        'The shop must answer as soon as possible',
      ],
    },
  ]);
  await expectFound(page, [
    {
      number: 2,
      text: 'The shop must be fast',
      marks: ['fast'],
      lines: [vague('fast')],
    },
    {
      number: 3,
      text: 'The till must be FAST',
      marks: ['FAST'],
      lines: [vague('FAST')],
    },
    {
      number: 4,
      text: 'The shop must answer as soon as possible',
      marks: ['as soon as possible'],
      lines: [vague('as soon as possible')],
    },
  ]);
  await expectCallout(
    page,
    'Requirement 2 says "fast". How would you measure it?',
  );
  await press(page, 'Go to requirement 2');
  await expect(tool.cell(page, 2)).toBeFocused();
});

test('AC-24, AC-25: a reason closes the findings, and only spaces do not', async ({
  page,
}) => {
  const text = 'The shop must be fast';
  const open = { number: 1, text, marks: ['fast'], lines: [vague('fast')] };
  const message = 'Requirement 1 says "fast". How would you measure it?';
  await tool.start(page, [{ title: 'Mine', rows: [text] }]);
  await expectCounts(page, ['1 requirement', '1 to change', '0 kept']);

  await reason(page, 1).fill('   ');
  await reason(page, 1).press('Tab');
  await expectCallout(page, message);
  await expectCounts(page, ['1 requirement', '1 to change', '0 kept']);
  await expectFound(page, [open]);

  await reason(page, 1).fill(REASON);
  await expect(callout(page)).toHaveCount(0);
  await expectCounts(page, ['1 requirement', '0 to change', '1 kept']);
  await expectFound(page, [
    { ...open, lines: [vague('fast'), `Stays: ${REASON}`] },
  ]);

  await reason(page, 1).fill('');
  await expectCallout(page, message);
  await expectCounts(page, ['1 requirement', '1 to change', '0 kept']);
  await expectFound(page, [open]);
});

test('AC-26, AC-27, AC-28: the callout names one thing at a time, until the list is ready', async ({
  page,
}) => {
  await tool.start(page, [
    {
      title: 'Mine',
      rows: [
        'The shop must be fast',
        'The shop must answer within the time agreed',
        'The shop must pack and send the order',
        'Password reset by email',
        'The shop must close at 6',
        'the SHOP  must close at 6',
      ],
    },
  ]);
  const expectStatus = async (status) => {
    await tool.showList(page);
    await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
    await tool.open(page, 'Mine');
  };
  const steps = [
    [
      4,
      'Say who does it',
      'Requirement 4 does not say who does it. Who, or which system?',
    ],
    [
      3,
      'Split two needs',
      'Requirement 3 has two needs. If only one of them works, is it done?',
    ],
    [
      2,
      'Add a number',
      'Requirement 2 says "within" without a number. How much?',
    ],
    [
      1,
      'Replace vague words',
      'Requirement 1 says "fast". How would you measure it?',
    ],
  ];
  for (const [number, status, message] of steps) {
    await expectStatus(status);
    await expectCallout(page, message);
    await press(page, `Go to requirement ${number}`);
    await expect(tool.cell(page, number)).toBeFocused();
    await reason(page, number).fill(REASON);
  }

  const twice = 'Requirements 5 and 6 say the same. Which one stays?';
  await expectStatus('Remove the duplicate');
  await expectCallout(page, twice);
  await reason(page, 6).fill(REASON);
  await reason(page, 6).press('Tab');
  await expectCallout(page, twice);
  await press(page, 'Go to requirement 6');
  await expect(tool.cell(page, 6)).toBeFocused();
  await press(page, 'Delete requirement 6');

  await expect(callout(page)).toHaveCount(0);
  await expectCounts(page, ['5 requirements', '0 to change', '4 kept']);
  await expectStatus('Ready');
});

test('AC-29, AC-31: the words are marked, each with its question, and no other words are offered', async ({
  page,
}) => {
  const text = 'The shop must pack and send it fast';
  await tool.start(page, [
    {
      title: 'Mine',
      rows: ['The shop must close at 6', { text, ref: 'REQ-7' }],
    },
  ]);
  // This also checks that nothing else is there.
  await expectFound(page, [
    {
      number: 2,
      ref: 'REQ-7',
      text,
      marks: ['and send', 'fast'],
      lines: [twoNeeds('and send'), vague('fast')],
    },
  ]);
  for (const mark of await foundItems(page).locator('mark').all()) {
    await expect(mark).toHaveCSS('text-decoration-line', 'underline');
    const weight = await mark.evaluate(
      (one) => getComputedStyle(one).fontWeight,
    );
    expect(Number(weight)).toBeGreaterThanOrEqual(600);
  }
  // The only button is the heading, which folds the list.
  await expect(whatWasFound(page).getByRole('button')).toHaveText([
    'What was found',
  ]);
  for (const role of ['link', 'textbox', 'combobox']) {
    await expect(whatWasFound(page).getByRole(role)).toHaveCount(0);
  }
  await expect(tool.cell(page, 2)).toHaveValue(text);
});

test('AC-30: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine', rows: ['   '] }]);
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(whatWasFound(page)).toHaveCount(0);

  const part = whatWasFound(page);
  await tool.cell(page, 1).fill('The shop must close at 6');
  await expect(part.getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();
  await expect(foundItems(page)).toHaveCount(0);

  await tool.cell(page, 1).fill('The shop must be fast');
  await expect(foundItems(page)).toHaveCount(1);
  await expect(part.getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();
});

test('AC-32: a refresh keeps the work and the open list', ({ page }) =>
  check.refresh(page));

test('AC-33: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-34: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-35: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-36: a ready list is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-37: the CSV has a row for each requirement', ({ page }) =>
  check.csv(page));

test('AC-38: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-39: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-40: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-41: exports say what was found, and import skips it', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await tool.start(page, [
    {
      title: 'Mine',
      rows: [
        'It must pack and send the order',
        { text: 'The shop must be fast', keep: REASON },
      ],
    },
  ]);
  const before = await tool.savedWork(page);
  const csv = (await download(page, 'Download CSV')).text;
  expect(csv).toContain(
    '\r\nMine,1,It must pack and send the order,,,"No actor; Two needs: ""and send""",Say who does it,1\r\n',
  );
  expect(csv).toContain(
    `\r\nMine,2,The shop must be fast,,${REASON},"Vague: ""fast""",Say who does it,1\r\n`,
  );
  const markdown = await copied(page, 'Copy as Markdown');
  expect(markdown).toContain(
    '\n| It must pack and send the order |  |  | No actor; Two needs: "and send" |\n',
  );
  expect(markdown).toContain(
    `\n| The shop must be fast |  | ${REASON} | Vague: "fast" |\n`,
  );

  for (const giveBack of [
    () => chooseCsv(page, csv),
    () => pasteText(page, markdown),
  ]) {
    await tool.empty(page);
    await tool.openImport(page);
    await giveBack();
    await expect(canAdd(page)).toHaveCount(1);
    await expect(page.getByText('This column was not used')).toHaveCount(0);
    await press(page, 'Add 1 list');
    await tool.expectSaved(page, 'The shop must be fast');
    expect(await tool.savedWork(page)).toEqual(before);
  }
});

test('AC-42: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-43: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-44: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-45: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-46: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-47: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-48: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-49: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-50: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-51: Undo of an import goes away once an imported list is changed', ({
  page,
}) => check.undoGone(page));

test('AC-52: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-53: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-54: the instructions pasted into Import give one ready list', ({
  page,
}) => check.skillExample(page));

test('AC-55: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-56: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-57: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-58: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-59: a list is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-60: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-61: the samples show every status', ({ page }) => check.samples(page));

test('AC-62: changing a sample leaves my own lists alone', ({ page }) =>
  check.ownApart(page));

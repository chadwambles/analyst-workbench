import { sheet } from '../src/tools/decision-table/logic.js';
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

// Every criterion in specs/decision-table.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

const GOOD = `## Shipping price

- **Condition 1:** Member
- **Answers 1:** Yes, No
- **Condition 2:** Order
- **Answers 2:** Under 50 dollars, 50 dollars or more

| Outcome | When 1 | When 2 | When 3 | When 4 | In words |
| --- | --- | --- | --- | --- | --- |
| Free | Yes |  |  |  | Member is Yes, Order is Any |
| 5 dollars | No | Under 50 dollars |  |  | Member is No, Order is Under 50 dollars |
| Free | No | 50 dollars or more |  |  | Member is No, Order is 50 dollars or more |
`;

const tool = toolFor(sheet, {
  id: 'decision-table',
  titleLabel: 'Name of the rule',
  status: 'Add a condition',
  statuses: [
    'Add a condition',
    'Finish the conditions',
    'Say it once',
    'Split the rule',
    'Add a row',
    'Fix a row',
    'Write every outcome',
    'Rows disagree',
    'Cover every combination',
    'Ready',
  ],
  table: 'rows',
  label: 'Outcome',
  other: { part: 'when1', value: 'Yes' },
  good: { title: 'Shipping price', text: GOOD },
  csv: {
    name: 'rules.csv',
    header:
      'rule,condition 1,answers 1,condition 2,answers 2,condition 3,answers 3,condition 4,answers 4,row,outcome,when 1,when 2,when 3,when 4,in words,missing,rule number',
    items: [
      {
        title: 'Shipping',
        condition1: 'Member',
        answers1: 'Yes, No',
        rows: [{ outcome: 'Free, always', when1: 'Yes' }, { outcome: '007' }],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,,,,,,Add a condition,1',
      'Shipping,Member,"Yes, No",,,,,,,1,"Free, always",Yes,,,,Member is Yes,Rows disagree,2',
      'Shipping,Member,"Yes, No",,,,,,,2,\'007,,,,,Member is Any,Rows disagree,2',
    ],
  },
  skill: 'build-decision-tables',
  mustSay: [
    'Never invent an outcome.',
    'Ask me about each combination that my notes leave open.',
    'Never choose between two outcomes that disagree.',
  ],
  example: { title: 'Library fine', detail: '4 rows.' },
  stops: [
    'Condition 1',
    'Answers for condition 1',
    'Condition 2',
    'Answers for condition 2',
    'Condition 3',
    'Answers for condition 3',
    ...[1, 2, 3].flatMap((row) => [
      `Member, row ${row}`,
      `Order, row ${row}`,
      `Outcome, row ${row}`,
      `Delete row ${row}`,
    ]),
    'Add a row',
    'Add several at once',
    'Every combination',
    'Copy table',
    // It can scroll, so the keyboard has to reach it.
    'Every combination, scrolls',
  ],
  heading: 'Find the case nobody decided',
  text: 'List what a rule depends on, and get every combination. The tool shows which ones have no outcome, and where two rows disagree.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first rule is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new rule goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted rule comes back in its place', ({ page }) =>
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

test('AC-10: a rule with 200 rows is full, and says so', ({ page }) =>
  check.full(page));

const TEN = 'A, B, C, D, E, F, G, H, I, J';
const MEMBER = { condition1: 'Member', answers1: 'Yes, No' };
const BOTH = {
  ...MEMBER,
  condition2: 'Order',
  answers2: 'Under 50, 50 or more',
};

const type = async (page, name, text) => {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
};
// What a dropdown says now.
const expectChosen = (page, name, words) =>
  expect(choice(page, name).locator('option:checked')).toHaveText(words);
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
const everyCombination = (page) =>
  page.getByRole('region', { name: 'Every combination', exact: true });
// The table of combinations as it is on the screen: [[cell, ...], ...].
const expectTable = (page, lines) =>
  expect
    .poll(() =>
      everyCombination(page)
        .getByRole('table', { name: 'Every combination', exact: true })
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
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}

test('AC-11: the third and fourth condition show when they are needed', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  const expectShown = async (numbers) => {
    for (const number of [1, 2, 3, 4]) {
      const count = numbers.includes(number) ? 1 : 0;
      await expect(field(page, `Condition ${number}`)).toHaveCount(count);
      await expect(field(page, `Answers for condition ${number}`)).toHaveCount(
        count,
      );
    }
  };
  await expectShown([1, 2]);
  await type(page, 'Condition 1', 'Member');
  await expectShown([1, 2]);
  await type(page, 'Condition 2', 'Order');
  await expectShown([1, 2, 3]);
  // Answers are enough.
  await type(page, 'Answers for condition 3', 'Yes, No');
  await expectShown([1, 2, 3, 4]);

  // One that is in use stays, also when the one before it is emptied.
  await type(page, 'Condition 4', 'Day');
  await type(page, 'Answers for condition 3', '');
  await type(page, 'Condition 2', '');
  await expectShown([1, 2, 4]);
  await expect(field(page, 'Condition 4')).toHaveValue('Day');
});

test('AC-12, AC-13: a condition needs two answers, and nothing is there twice', async ({
  page,
}) => {
  await tool.start(page, [
    { title: 'Mine', condition1: 'Member', answers1: 'Yes' },
  ]);
  await expectCallout(
    page,
    '"Member" needs at least two answers, such as Yes, No.',
  );
  await expectCounts(page, ['1 condition']);
  await expect(everyCombination(page)).toHaveCount(0);
  await expectStatus(page, 'Finish the conditions');
  await press(page, 'Go to the answers');
  await expect(field(page, 'Answers for condition 1')).toBeFocused();

  await type(page, 'Answers for condition 1', 'Yes, No, Yes');
  await expectCallout(page, '"Member" lists the answer "Yes" twice.');
  await expectStatus(page, 'Say it once');
  await press(page, 'Go to the answers');
  await expect(field(page, 'Answers for condition 1')).toBeFocused();

  await type(page, 'Answers for condition 1', 'Yes, No');
  await type(page, 'Answers for condition 2', 'Gold, Silver');
  await type(page, 'Condition 2', 'Member');
  await expectCallout(
    page,
    'Two conditions are called "Member". What is the difference?',
  );
  await expectStatus(page, 'Say it once');
  await press(page, 'Go to condition 2');
  await expect(field(page, 'Condition 2')).toBeFocused();

  await type(page, 'Condition 2', 'Card');
  await expectCounts(page, [
    '2 conditions',
    '4 combinations',
    '4 without an outcome',
    '0 with two outcomes',
  ]);
});

test('AC-14: with a semicolon, an answer can hold a comma', async ({
  page,
}) => {
  await tool.start(page, [
    {
      title: 'Mine',
      condition1: 'Order',
      answers1: 'Under 1,000; 1,000 or more',
      rows: ['Free'],
    },
  ]);
  await expect(choice(page, 'Order, row 1').locator('option')).toHaveText([
    'Any',
    'Under 1,000',
    '1,000 or more',
  ]);
  await expectTable(page, [
    ['Order', 'Outcome', 'Rows'],
    ['Under 1,000', 'Free', '1'],
    ['1,000 or more', 'Free', '1'],
  ]);
});

test('AC-15: 200 combinations all show, and more than that is too many', async ({
  page,
}) => {
  // 10 x 10 x 2 = 200
  await tool.start(page, [
    {
      title: 'Mine',
      condition1: 'Region',
      answers1: TEN,
      condition2: 'Size',
      answers2: TEN,
      condition3: 'Member',
      answers3: 'Yes, No',
    },
  ]);
  const lines = everyCombination(page).locator('tbody tr');
  await expect(lines).toHaveCount(200);
  await expect(lines.last()).toContainText('No outcome yet');

  // 10 x 10 x 3 = 300
  await type(page, 'Answers for condition 3', 'Yes, No, Maybe');
  await expectCallout(
    page,
    'There are 300 combinations, and the limit is 200. Which condition could be its own rule?',
  );
  await expect(everyCombination(page)).toHaveCount(0);
  await expectCounts(page, ['3 conditions']);
  await expectStatus(page, 'Split the rule');
  await press(page, 'Go to condition 1');
  await expect(field(page, 'Condition 1')).toBeFocused();
});

test('AC-16, AC-18, AC-23: the callout adds one combination at a time, until the rule is ready', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine', ...BOTH }]);
  await expectStatus(page, 'Add a row');
  const all = [
    ['Yes', 'Under 50'],
    ['Yes', '50 or more'],
    ['No', 'Under 50'],
    ['No', '50 or more'],
  ];
  for (const [index, [member, order]] of all.entries()) {
    const number = index + 1;
    await expectCallout(
      page,
      `When Member is ${member} and Order is ${order}, what happens?`,
    );
    if (index > 0) await expectStatus(page, 'Cover every combination');
    await press(page, 'Add this combination');
    await expect(tool.cell(page, number)).toBeFocused();
    await expectChosen(page, `Member, row ${number}`, member);
    await expectChosen(page, `Order, row ${number}`, order);
    await page.keyboard.type(`Outcome ${number}`);
    await page.keyboard.press('Tab');
  }
  await expect(callout(page)).toHaveCount(0);
  await expectCounts(page, [
    '2 conditions',
    '4 combinations',
    '0 without an outcome',
    '0 with two outcomes',
  ]);
  await expectStatus(page, 'Ready');
});

test('AC-17, AC-24: the table has every combination in order, and "Any" covers each answer', async ({
  page,
}) => {
  await tool.start(page, [
    {
      title: 'Mine',
      ...MEMBER,
      condition2: 'Size',
      answers2: 'Small, Large, Medium',
      rows: [
        { outcome: 'Free', when1: 'Yes' },
        { outcome: '5 dollars', when1: 'No', when2: 'Small' },
        { outcome: 'Free', when1: 'Yes', when2: 'Large' },
      ],
    },
  ]);
  const lines = [
    ['Member', 'Size', 'Outcome', 'Rows'],
    ['Yes', 'Small', 'Free', '1'],
    ['Yes', 'Large', 'Free', '1, 3'],
    ['Yes', 'Medium', 'Free', '1'],
    ['No', 'Small', '5 dollars', '2'],
    ['No', 'Large', 'No outcome yet', ''],
    ['No', 'Medium', 'No outcome yet', ''],
  ];
  await expectChosen(page, 'Size, row 1', 'Any');
  await expectTable(page, lines);
  await expect(
    everyCombination(page).getByText(
      "The tool can't tell if an outcome is right. Ask the person who owns the rule.",
      { exact: true },
    ),
  ).toBeVisible();

  await choice(page, 'Size, row 2').selectOption({ label: 'Any' });
  await expectTable(page, [
    ...lines.slice(0, 4),
    ['No', 'Small', '5 dollars', '2'],
    ['No', 'Large', '5 dollars', '2'],
    ['No', 'Medium', '5 dollars', '2'],
  ]);
  await expect(callout(page)).toHaveCount(0);
});

test('AC-19, AC-20, AC-26: two outcomes for one combination are both shown, and the same one twice is fine', async ({
  page,
}) => {
  await tool.start(page, [
    {
      title: 'Mine',
      ...BOTH,
      rows: [
        { outcome: 'Free', when1: 'Yes' },
        { outcome: 'Ask', when1: 'No' },
        { outcome: '5 dollars', when1: 'Yes', when2: 'Under 50' },
      ],
    },
  ]);
  await expectCallout(
    page,
    'Rows 1 and 3 disagree when Member is Yes and Order is Under 50. Which one is right?',
  );
  const lines = (outcome) => [
    ['Member', 'Order', 'Outcome', 'Rows'],
    ['Yes', 'Under 50', outcome, '1, 3'],
    ['Yes', '50 or more', 'Free', '1'],
    ['No', 'Under 50', 'Ask', '2'],
    ['No', '50 or more', 'Ask', '2'],
  ];
  await expectTable(page, lines('Two outcomes: "Free" and "5 dollars"'));
  await expectCounts(page, [
    '2 conditions',
    '4 combinations',
    '0 without an outcome',
    '1 with two outcomes',
  ]);
  await expectStatus(page, 'Rows disagree');
  await press(page, 'Go to row 3');
  await expect(tool.cell(page, 3)).toBeFocused();

  await tool.cell(page, 3).fill('free');
  await tool.cell(page, 3).press('Tab');
  await expect(callout(page)).toHaveCount(0);
  await expectTable(page, lines('Free'));
  await expectStatus(page, 'Ready');
});

test('AC-21: a row keeps an answer that is taken out, and says so', async ({
  page,
}) => {
  await tool.start(page, [
    {
      title: 'Mine',
      condition1: 'Member',
      answers1: 'Yes, No, Maybe',
      rows: [{ outcome: 'Free' }, { outcome: 'free', when1: 'Maybe' }],
    },
  ]);
  await expect(callout(page)).toHaveCount(0);
  await type(page, 'Answers for condition 1', 'Yes, No');
  await expectChosen(page, 'Member, row 2', 'Not an answer: Maybe');
  await expectCallout(
    page,
    'Row 2 has "Maybe", which is not an answer for "Member".',
  );
  await expectStatus(page, 'Fix a row');
  await expect
    .poll(async () => (await tool.savedWork(page))[0].rows[1].when1)
    .toBe('Maybe');
  await press(page, 'Go to row 2');
  await expect(choice(page, 'Member, row 2')).toBeFocused();
  await choice(page, 'Member, row 2').selectOption({ label: 'No' });
  await expect(callout(page)).toHaveCount(0);

  // The same when the whole condition is emptied.
  await type(page, 'Condition 1', '');
  await type(page, 'Answers for condition 1', '');
  await type(page, 'Condition 2', 'Order');
  await type(page, 'Answers for condition 2', 'Low, High');
  await expectCallout(
    page,
    'Row 2 has "No" for condition 1, which has no name or answers.',
  );
  await expect(choice(page, 'Condition 1, row 2')).toBeVisible();
});

test('AC-22: a row without an outcome is named', async ({ page }) => {
  await tool.start(page, [
    {
      title: 'Mine',
      ...MEMBER,
      rows: ['Free', { outcome: '  ', when1: 'No' }],
    },
  ]);
  await expectCallout(page, 'Row 2 has no outcome. What happens then?');
  await expectStatus(page, 'Write every outcome');
  await press(page, 'Go to row 2');
  await expect(tool.cell(page, 2)).toBeFocused();
});

test('AC-25: the missing ones are added at once, and Undo takes them away', async ({
  page,
}) => {
  await tool.start(page, [
    { title: 'Mine', ...BOTH, rows: [{ outcome: 'Free', when1: 'Yes' }] },
  ]);
  const before = await tool.savedWork(page);
  await press(page, 'Add the missing ones');
  await expect(tool.cell(page, 3)).toBeVisible();
  await expect(tool.cell(page, 4)).toHaveCount(0);
  for (const [number, order] of [
    [2, 'Under 50'],
    [3, '50 or more'],
  ]) {
    await expect(tool.cell(page, number)).toHaveValue('');
    await expectChosen(page, `Member, row ${number}`, 'No');
    await expectChosen(page, `Order, row ${number}`, order);
  }
  await undo(page).click();
  await expect(tool.cell(page, 2)).toHaveCount(0);
  await expect(tool.cell(page, 1)).toHaveValue('Free');
  expect(await tool.savedWork(page)).toEqual(before);

  // With nothing missing, it is not there.
  await choice(page, 'Member, row 1').selectOption({ label: 'Any' });
  await expect(callout(page)).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Add the missing ones', exact: true }),
  ).toHaveCount(0);
});

test('AC-27: the table is copied as Markdown', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await tool.start(page, [
    {
      title: 'Mine',
      ...BOTH,
      rows: [
        { outcome: 'Free', when1: 'Yes' },
        { outcome: 'Ask | wait', when1: 'Yes', when2: 'Under 50' },
        { outcome: '5 dollars', when1: 'No', when2: '50 or more' },
      ],
    },
  ]);
  const text = await copied(page, 'Copy table');
  expect(text.trimEnd().split('\n')).toEqual([
    '| Member | Order | Outcome | Rows |',
    '| --- | --- | --- | --- |',
    '| Yes | Under 50 | Two outcomes: "Free" and "Ask \\| wait" | 1, 2 |',
    '| Yes | 50 or more | Free | 1 |',
    '| No | Under 50 | No outcome yet |  |',
    '| No | 50 or more | 5 dollars | 3 |',
  ]);
});

test('AC-28: a refresh keeps the work and the open rule', ({ page }) =>
  check.refresh(page));

test('AC-29: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-30: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-31: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-32: a ready rule is copied as Markdown', ({ page }) =>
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

test('AC-46: Undo of an import goes away once an imported rule is changed', ({
  page,
}) => check.undoGone(page));

test('AC-47: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-48: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-49: the instructions pasted into Import give one ready rule', ({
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

test('AC-54: a rule is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-55: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-56: the samples show every status', ({ page }) => check.samples(page));

test('AC-57: changing a sample leaves my own rules alone', ({ page }) =>
  check.ownApart(page));

// Faults that were found by trying things out.

test('pasted answers go to the conditions that have a column', async ({
  page,
}) => {
  await tool.start(page, [
    {
      title: 'Mine',
      condition1: 'Member',
      answers1: 'Yes, No',
      condition3: 'Channel',
      answers3: 'Shop, Web',
    },
  ]);
  await press(page, 'Add several at once');
  await page.locator('[data-paste]').fill('Free\tYes\tWeb');
  await press(page, 'Add these rows');
  await expectChosen(page, 'Member, row 1', 'Yes');
  await expectChosen(page, 'Channel, row 1', 'Web');
});

test('the name of a third condition can be typed again', async ({ page }) => {
  await tool.start(page, [{ title: 'Mine', ...MEMBER, condition3: 'Channel' }]);
  const name = field(page, 'Condition 3');
  await name.fill('');
  await expect(name).toBeFocused();
  await name.pressSequentially('Shop');
  await expect(name).toHaveValue('Shop');
  await name.fill('');
  await field(page, 'Condition 1').focus();
  await expect(name).toHaveCount(0);
});

test('the focus goes on when the control that had it goes away', async ({
  page,
}) => {
  await tool.start(page, [
    {
      title: 'Mine',
      ...MEMBER,
      rows: [{ outcome: 'Free', when1: 'Yes', when3: 'Web' }],
    },
  ]);
  const stale = choice(page, 'Condition 3, row 1');
  await stale.focus();
  await stale.selectOption({ label: 'Any' });
  await expect(stale).toHaveCount(0);
  await expect(choice(page, 'Member, row 1')).toBeFocused();
  await press(page, 'Add the missing ones');
  await expect(tool.cell(page, 2)).toBeFocused();
});

test('an answer that was there twice leaves nothing behind', async ({
  page,
}) => {
  await tool.start(page, [
    {
      title: 'Mine',
      condition1: 'Member',
      answers1: 'Yes, Yes, No',
      rows: ['Free'],
    },
  ]);
  const answers = field(page, 'Answers for condition 1');
  await answers.focus();
  await page.keyboard.press('Home');
  for (let at = 0; at < 3; at += 1) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Backspace');
  await expect(answers).toHaveValue('Ye, Yes, No');
  await expect(choice(page, 'Member, row 1').getByRole('option')).toHaveText([
    'Any',
    'Ye',
    'Yes',
    'No',
  ]);
});

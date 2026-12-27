import { sheet } from '../src/tools/release-notes/logic.js';
import { typeChoice } from './keyboard.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  field,
  press,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/release-notes.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Library app, May

- **Day or version:** May 3, 2027
- **First line:** This month was all about picking up books.

| Change | Kind | Who notices | People need to act | What to do | By when | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| You can choose the library where you pick up a book | New | Everyone with a card | No |  |  |  |  |
| The old card numbers stop working on June 1 | Improved | People with a card from before 2020 | Yes | Ask for a new card at the desk | June 1 |  |  |
| Books you returned no longer show as late | Fixed | People who return books at night | No |  |  |  |  |
`;

const tool = toolFor(sheet, {
  id: 'release-notes',
  titleLabel: 'Name of the release',
  status: 'Add a change',
  statuses: [
    'Add a change',
    'Write every change',
    'Choose a kind',
    'Use words people know',
    'Say who it is for',
    'Does it need action?',
    'Say what to do',
    'Say by when',
    'Remove the duplicate',
    'Nothing to tell',
    'Ready',
  ],
  table: 'changes',
  label: 'Change',
  other: { part: 'who', value: 'Customers' },
  good: { title: 'Library app, May', text: GOOD },
  csv: {
    name: 'releases.csv',
    header:
      'release,day or version,first line,row,change,kind,who notices,people need to act,what to do,by when,keep it because,found,missing,release number',
    items: [
      {
        title: 'Shop',
        day: 'Version 4',
        intro: 'New, and better',
        rows: [
          {
            text: 'SHOP-214: refactored the cart',
            kind: 'new',
            who: 'Customers',
          },
          {
            text: 'The old cards stop',
            kind: 'improved',
            who: '007',
            action: 'yes',
            todo: 'Ask for a new card',
            by: 'June 1',
          },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,,Add a change,1',
      'Shop,Version 4,"New, and better",1,SHOP-214: refactored the cart,New,Customers,No,,,,"Ticket number ""SHOP-214""; Only your team knows ""refactored""",Use words people know,2',
      `Shop,Version 4,"New, and better",2,The old cards stop,Improved,'007,Yes,Ask for a new card,'June 1,,,Use words people know,2`,
    ],
  },
  skill: 'write-release-notes',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never add a change that is not in the list',
    'Leave out ticket numbers',
    'what people need to do and by when',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Library app, May', detail: '3 changes.' },
  stops: [
    'Day or version',
    'First line',
    ...[1, 2, 3].flatMap((number) => [
      `Change, change ${number}`,
      `Kind, change ${number}`,
      `Who notices, change ${number}`,
      `People need to act, change ${number}`,
      `What to do, change ${number}`,
      `By when, change ${number}`,
      `Keep it because, change ${number}`,
      `Delete change ${number}`,
    ]),
    'Add a change',
    'Add several at once',
    'The notes',
    'Copy notes',
    'Copy as plain text',
    'What was found',
  ],
  absent: [
    'What to do, change 1',
    'By when, change 1',
    'What to do, change 3',
    'By when, change 3',
  ],
  heading: 'What changed for the people who use it?',
  text: 'Paste your list of changes and get release notes you can copy. The tool flags words only your team knows, and asks who each change is for, what people need to do, and by when.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first release is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new release goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted release comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new change is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted change comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a release with 100 changes is full, and says so', ({ page }) =>
  check.full(page));

const NOT_AI = `This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".`;
const NOTHING =
  'No problems found. Read it out loud to someone outside your team.';
const REASON = 'Our readers are developers';
const TIME = {
  text: 'You can pick your own time',
  kind: 'new',
  who: 'customers',
};
const CARD = {
  text: 'The old cards stop',
  kind: 'improved',
  who: 'VIP members',
  action: 'yes',
  todo: 'Choose a new password',
  by: 'June 1',
};

const startChanges = (page, ...rows) =>
  tool.start(page, [{ title: 'Mine', rows }]);
async function type(page, number, label, text) {
  await tool.cell(page, number, label).fill(text);
  await tool.cell(page, number, label).press('Tab');
}
const kind = (page, number) => choice(page, `Kind, change ${number}`);
const act = (page, number) =>
  choice(page, `People need to act, change ${number}`);
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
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

const whatWasFound = (page) =>
  page.getByRole('region', { name: 'What was found', exact: true });
// All that the list says: [[number, the change, ...lines]]. How the parts are set
// apart is not in the spec, so spaces do not count.
const expectFound = (page, all) =>
  expect
    .poll(async () => {
      const texts = await whatWasFound(page)
        .getByRole('listitem')
        .allTextContents();
      return texts.map((text) =>
        text.replace(/\s+/g, '').replace(/^(?:Change)?(\d+)[.:]?/, '$1'),
      );
    })
    .toEqual(all.map((parts) => parts.join('').replace(/\s+/g, '')));
const inside = (word) =>
  `Only your team knows "${word}". What does a customer notice?`;
const ticket = (word) =>
  `Ticket number: "${word}". It means nothing to a customer.`;
const action = (word) =>
  `Sounds like action: "${word}". If people have to do something, say what and by when.`;

const theNotes = (page) =>
  page.getByRole('region', { name: 'The notes', exact: true });
const HEADINGS = ['What you need to do', 'New', 'Improved', 'Fixed'];
// The headings that the notes have, and every change under them.
async function expectNotes(page, headings, items) {
  await expect
    .poll(async () => {
      const all = await theNotes(page).getByRole('heading').allTextContents();
      return all.filter((name) => HEADINGS.includes(name));
    })
    .toEqual(headings);
  await expect(theNotes(page).getByRole('listitem')).toHaveText(items);
}

test('AC-11: a change needs a kind, and then someone who notices', async ({
  page,
}) => {
  await startChanges(page, CARD, { text: TIME.text });
  await expect(kind(page, 2).locator('option')).toHaveText([
    'Choose',
    'New',
    'Improved',
    'Fixed',
    'Not in the notes',
  ]);
  await expectCallout(page, 'Is change 2 new, improved or fixed?');
  await expectStatus(page, 'Choose a kind');
  await press(page, 'Go to change 2');
  await expect(kind(page, 2)).toBeFocused();
  await kind(page, 2).selectOption({ label: 'New' });

  await expectCallout(page, 'Who notices change 2?');
  await expectStatus(page, 'Say who it is for');
  await press(page, 'Go to change 2');
  await expect(tool.cell(page, 2, 'Who notices')).toBeFocused();
  await type(page, 2, 'Who notices', TIME.who);
  await expectReady(page);
});

test('AC-12: nothing is asked about a change that is not in the notes', async ({
  page,
}) => {
  await startChanges(page, TIME, {
    text: 'SHOP-214: moved the files',
    kind: 'inside',
  });
  await expectCounts(page, ['2 changes', '1 in the notes', '0 to change']);
  await expect(whatWasFound(page).getByText(NOTHING)).toBeVisible();
  await expectReady(page);
});

test('AC-13: a ticket number and a word of the team are both found', async ({
  page,
}) => {
  const text = 'SHOP-214: refactored the cart';
  await startChanges(page, CARD, { ...TIME, text });
  await expectCallout(
    page,
    'Change 2 says "SHOP-214". What does a customer notice?',
  );
  await expectStatus(page, 'Use words people know');
  await expectFound(page, [
    [2, text, ticket('SHOP-214'), inside('refactored')],
  ]);
  await press(page, 'Go to change 2');
  await expect(tool.cell(page, 2)).toBeFocused();
});

test('AC-14, AC-15: only ticket numbers and whole words are found', async ({
  page,
}) => {
  const texts = [
    'Files in UTF-8 open',
    'You can print on A4',
    'Our commitment to the shop',
    'You can wait here, #214',
    'A new BACKEND',
  ];
  await startChanges(page, ...texts.map((text) => ({ ...TIME, text })));
  const items = whatWasFound(page).getByRole('listitem');
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText(ticket('#214'));
  await expect(items.nth(1)).toContainText(/Only your team knows "backend"/i);
});

test('AC-16: with a reason a finding no longer counts, and still shows', async ({
  page,
}) => {
  const text = 'A new endpoint for the cart';
  await startChanges(page, { ...TIME, text });
  await expectCounts(page, ['1 change', '1 in the notes', '1 to change']);
  await type(page, 1, 'Keep it because', '   ');
  await expectCounts(page, ['1 change', '1 in the notes', '1 to change']);
  await type(page, 1, 'Keep it because', REASON);
  await expectCounts(page, ['1 change', '1 in the notes', '0 to change']);
  await expectReady(page);
  await expectFound(page, [[1, text, inside('endpoint'), `Kept: ${REASON}`]]);
});

test('AC-17: with nothing in the notes there is nothing to tell', async ({
  page,
}) => {
  await startChanges(
    page,
    { text: 'Moved the files', kind: 'inside' },
    { text: 'SHOP-214', kind: 'inside' },
  );
  await expectCallout(
    page,
    'Every change is marked "Not in the notes". Is there really nothing people will notice? If so, say why under "Keep it because".',
  );
  await expect(
    callout(page).getByRole('button', { name: 'Go to change 1', exact: true }),
  ).toBeVisible();
  await expect(theNotes(page)).toHaveCount(0);
  await expect(whatWasFound(page)).toHaveCount(0);
  await expectStatus(page, 'Nothing to tell');
});

test('R1: two changes with the same words are named', async ({ page }) => {
  await startChanges(page, TIME, CARD, {
    ...TIME,
    text: 'you can PICK your own time',
  });
  await expectCallout(
    page,
    'Changes 1 and 3 say the same thing. Which one stays?',
  );
  await expectStatus(page, 'Remove the duplicate');
  await press(page, 'Go to change 3');
  await expect(tool.cell(page, 3)).toBeFocused();
  await type(page, 3, 'Keep it because', 'It is in two apps');
  await expectReady(page);
});

test('AC-18, AC-19: a change that sounds like action asks for it, what, and by when', async ({
  page,
}) => {
  await startChanges(page, { ...TIME, text: 'You need to sign in again' });
  await expect(act(page, 1).locator('option')).toHaveText(['No', 'Yes']);
  await expect(
    callout(page).getByText(
      /^Change 1 says "you need to"\. Do people have to do something\?$/i,
    ),
  ).toBeVisible();
  await expectStatus(page, 'Does it need action?');
  await press(page, 'Go to change 1');
  await expect(act(page, 1)).toBeFocused();
  await act(page, 1).selectOption({ label: 'Yes' });

  await expectCallout(
    page,
    'People need to act on change 1. What exactly do they need to do?',
  );
  await expectStatus(page, 'Say what to do');
  await press(page, 'Go to change 1');
  await expect(tool.cell(page, 1, 'What to do')).toBeFocused();
  await type(page, 1, 'What to do', CARD.todo);

  await expectCallout(page, 'By when do people need to act on change 1?');
  await expectStatus(page, 'Say by when');
  await press(page, 'Go to change 1');
  await expect(tool.cell(page, 1, 'By when')).toBeFocused();
  await type(page, 1, 'By when', CARD.by);
  await expectReady(page);
});

test('AC-18: a reason also closes that it sounds like action', async ({
  page,
}) => {
  await startChanges(page, {
    ...TIME,
    text: 'You need to sign in again',
    keep: REASON,
  });
  await expect(whatWasFound(page)).toContainText(`Kept: ${REASON}`);
  await expectReady(page);
});

test('AC-20: the notes start with what people need to do', async ({ page }) => {
  await startChanges(page, TIME, CARD);
  await expectNotes(
    page,
    ['What you need to do', 'New', 'Improved'],
    [
      'Choose a new password by June 1. For: VIP members.',
      'You can pick your own time. For: customers.',
      'The old cards stop. For: VIP members.',
    ],
  );
  await act(page, 2).selectOption({ label: 'No' });
  await expectNotes(
    page,
    ['New', 'Improved'],
    [
      'You can pick your own time. For: customers.',
      'The old cards stop. For: VIP members.',
    ],
  );
});

test('AC-21, AC-22: the notes go by kind, and leave out what is not for them', async ({
  page,
}) => {
  await startChanges(
    page,
    { ...TIME, text: 'Books show the right day', kind: 'fixed' },
    { ...TIME, text: 'The menu is shorter', kind: 'improved' },
    { ...TIME, text: 'Moved the files', kind: 'inside' },
    TIME,
  );
  await expectNotes(
    page,
    ['New', 'Improved', 'Fixed'],
    [
      'You can pick your own time. For: customers.',
      'The menu is shorter. For: customers.',
      'Books show the right day. For: customers.',
    ],
  );
  await kind(page, 2).selectOption({ label: 'Not in the notes' });
  await expectNotes(
    page,
    ['New', 'Fixed'],
    [
      'You can pick your own time. For: customers.',
      'Books show the right day. For: customers.',
    ],
  );
  await expect(theNotes(page)).not.toContainText('Moved the files');
});

test('R11: the notes have the title, the day and the first line', async ({
  page,
}) => {
  await startChanges(page, TIME);
  await expect(theNotes(page)).toContainText('Mine');
  await field(page, 'Day or version').fill('May 3, 2027');
  await field(page, 'First line').fill('This month was all about books.');
  await expect(theNotes(page)).toContainText(
    /Mine.*May 3, 2027.*This month was all about books\..*New.*You can pick your own time\./s,
  );
});

for (const [button, lines] of [
  [
    'Copy notes',
    [
      '# Mine',
      'May 3, 2027',
      '## What you need to do',
      '- Choose a new password by June 1. For: VIP members.',
      '## New',
      '- You can pick your own time. For: customers.',
      '## Improved',
      '- The old cards stop. For: VIP members.',
    ],
  ],
  [
    'Copy as plain text',
    [
      'Mine',
      'May 3, 2027',
      'What you need to do:',
      '- Choose a new password by June 1. For: VIP members.',
      'New:',
      '- You can pick your own time. For: customers.',
      'Improved:',
      '- The old cards stop. For: VIP members.',
    ],
  ],
]) {
  test(`AC-23: "${button}" copies the notes`, async ({ page }) => {
    await page
      .context()
      .grantPermissions(['clipboard-read', 'clipboard-write']);
    await tool.start(page, [
      {
        title: 'Mine',
        day: 'May 3, 2027',
        rows: [CARD, TIME, { text: 'Moved the files', kind: 'inside' }],
      },
    ]);
    // Empty lines make no difference to what it says.
    const text = await copied(page, button);
    expect(
      text
        .split('\n')
        .map((line) => line.trimEnd())
        .filter(Boolean),
    ).toEqual(lines);
  });
}

test('AC-24, AC-26: the words are marked, each with its question, and no other words are offered', async ({
  page,
}) => {
  const text = 'We refactored the cart, so you need to pay online';
  await startChanges(page, CARD, { ...TIME, text });
  // This also checks that nothing else is there.
  await expectFound(page, [
    [2, text, inside('refactored'), action('you need to')],
  ]);
  const marks = whatWasFound(page).locator('mark');
  await expect(marks).toHaveText(['refactored', 'you need to']);
  for (const mark of await marks.all()) {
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

test('AC-25: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  const part = whatWasFound(page);
  await startChanges(page, { ...TIME, text: '   ' });
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(part).toHaveCount(0);

  await type(page, 1, 'Change', TIME.text);
  await expect(part.getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();

  await type(page, 1, 'Change', 'A new endpoint');
  await expectFound(page, [[1, 'A new endpoint', inside('endpoint')]]);
  await expect(part.getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();
});

test('AC-27: a complete release is ready, with nothing to change', async ({
  page,
}) => {
  await startChanges(page, TIME, { ...CARD, by: '' });
  await expectCounts(page, ['2 changes', '2 in the notes', '1 to change']);
  await type(page, 2, 'By when', CARD.by);
  await expectCounts(page, ['2 changes', '2 in the notes', '0 to change']);
  await expectReady(page);
});

test('AC-28: a refresh keeps the work and the open release', ({ page }) =>
  check.refresh(page));

test('AC-29: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-30: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-31: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-32: a ready release is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-33: the CSV has a row for each change', ({ page }) => check.csv(page));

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

test('AC-46: Undo of an import goes away once an imported release is changed', ({
  page,
}) => check.undoGone(page));

test('AC-47: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-48: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-49: the instructions pasted into Import give one ready release', ({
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

test('AC-54: a release is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-55: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-56: the samples show every status', ({ page }) => check.samples(page));

test('AC-57: changing a sample leaves my own releases alone', ({ page }) =>
  check.ownApart(page));

test('AC-53: the kind and the action can be chosen by keyboard', async ({
  page,
}) => {
  await startChanges(page, { ...CARD, kind: '', action: 'no' });
  for (const [box, words] of [
    [kind(page, 1), 'Fixed'],
    [act(page, 1), 'Yes'],
  ]) {
    await box.focus();
    await typeChoice(page, words);
    await page.keyboard.press('Tab');
    await expect(box.locator('option:checked')).toHaveText(words);
  }
  await expectReady(page);
});

test('AC-55: long words in the notes and what was found do not widen the page', async ({
  page,
}) => {
  const long = 'x'.repeat(200);
  await tool.start(page, [
    {
      title: 'x'.repeat(80),
      day: 'x'.repeat(40),
      intro: 'x'.repeat(300),
      rows: [
        {
          ...CARD,
          // 7 + 293 = 300.
          text: `server ${'x'.repeat(293)}`,
          who: 'x'.repeat(100),
          todo: long,
          by: 'x'.repeat(60),
          keep: long,
        },
      ],
    },
  ]);
  await expect(whatWasFound(page)).toContainText(`Kept: ${long}`);
  await expect(theNotes(page)).toContainText(long);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

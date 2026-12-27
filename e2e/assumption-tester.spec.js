import { sheet } from '../src/tools/assumption-tester/logic.js';
import { typeChoice } from './keyboard.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  press,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/assumption-tester.md has a test here. What works the
// same in every tool of this kind is checked by sheet.js.

const GOOD = `## Shift changes by phone

| What has to be true | How you know | If it's wrong | What you saw or heard | How to test it | Stop if | How long it takes | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Drivers check the app before a shift | It's a guess | The idea fails |  | Send a fake schedule change at 6 a.m., and count who opens it | Fewer than 8 of 15 open it | A day or less |  |  |
| Drivers have a phone that runs the app | We saw it happen | The idea fails | 15 of 15 showed theirs |  |  |  |  |  |
| Planners stop calling | People told us | We change the plan | Two of three planners said so |  |  |  |  |  |
`;

const tool = toolFor(sheet, {
  id: 'assumption-tester',
  titleLabel: 'Name of the idea',
  status: 'Add an assumption',
  statuses: [
    'Add an assumption',
    'Write every assumption',
    'Say how you know',
    'Say what you saw or heard',
    'Reword the guess',
    'Say how bad it is',
    'Change the idea',
    'Plan a test',
    'Make a test that can fail',
    'Say when to stop',
    'Say how long it takes',
    'Look for a shorter test',
    'Ready',
  ],
  table: 'assumptions',
  label: 'What has to be true',
  other: { part: 'evidence', value: '12 of 15 opened it' },
  good: { title: 'Shift changes by phone', text: GOOD },
  csv: {
    name: 'ideas.csv',
    header:
      "idea,row,what has to be true,how you know,if it's wrong,what you saw or heard,how to test it,stop if,how long it takes,keep it because,found,missing,idea number",
    items: [
      {
        title: 'Shop',
        rows: [
          {
            assumption: 'Customers, all of them, never call',
            basis: 'guess',
            harm: 'stop',
            test: 'Ask people if it helps',
            stop: 'Nobody signs up',
            length: 'longer',
          },
          {
            assumption: 'They pay',
            basis: 'seen',
            harm: 'change',
            evidence: '007',
            keep: 'The board says this',
          },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,Add an assumption,1',
      `Shop,1,"Customers, all of them, never call",It's a guess,The idea fails,,Ask people if it helps,Nobody signs up,Longer,,Guess written as a fact; Test can't fail; Long test,Reword the guess,2`,
      "Shop,2,They pay,We saw it happen,We change the plan,'007,,,,The board says this,,Reword the guess,2",
    ],
  },
  skill: 'test-assumptions',
  mustSay: [
    'Never make up what someone saw or heard',
    'Call a guess a guess',
    'a test that can fail',
    'Never say that an idea will work',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Shift changes by phone', detail: '3 assumptions.' },
  stops: [
    ...[1, 2, 3].flatMap((number) => [
      `What has to be true, assumption ${number}`,
      `How you know, assumption ${number}`,
      `If it's wrong, assumption ${number}`,
      `What you saw or heard, assumption ${number}`,
      `How to test it, assumption ${number}`,
      `Stop if, assumption ${number}`,
      `How long it takes, assumption ${number}`,
      `Keep it because, assumption ${number}`,
      `Delete assumption ${number}`,
    ]),
    'Add an assumption',
    'Add several at once',
    // It can scroll, so the keyboard has to reach it.
    'What was found',
    'What to test first',
    'What to test first, scrolls',
    'The plan',
    'Copy plan',
    'Copy as plain text',
  ],
  heading: 'What has to be true for this to work?',
  text: "List the things your idea depends on. For each one, say how you know it's true and what happens if it isn't. The tool shows which one to test first. It flags a guess written as a fact, a test that can't fail, and a test that doesn't say when to stop.",
  samples: 16,
});
const { check } = tool;

test('AC-1: the first idea is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new idea goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted idea comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new assumption is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted assumption comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: an idea with 50 assumptions is full, and says so', ({ page }) =>
  check.full(page));

const NOT_AI =
  'This check looks for certain words. It isn\'t AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".';
const NOTHING =
  "Nothing was flagged. Ask someone who doesn't like the idea what's missing.";
const ORDER =
  "The order comes from how bad it would be if you're wrong, multiplied by how unsure you are.";
const NO_TEST = 'Nothing here needs a test.';
const LONG_TEST =
  'This test takes longer than a week. What could you find out in a day?';
const REASON = 'The drivers use this word';
const CHECK = {
  assumption: 'Drivers check the app before a shift',
  basis: 'guess',
  harm: 'stop',
  test: 'Send a fake schedule change at 6 a.m., and count who opens it',
  stop: 'Fewer than 8 of 15 open it',
  length: 'day',
};
const PHONE = {
  assumption: 'Drivers have a phone that runs the app',
  basis: 'seen',
  harm: 'stop',
  evidence: '15 of 15 showed theirs',
};
const PLANNERS = {
  assumption: 'Planners stop calling',
  basis: 'told',
  harm: 'change',
  evidence: 'Two of three planners said so',
};

const startIdea = (page, ...rows) =>
  tool.start(page, [{ title: 'Mine', rows }]);
async function type(page, number, label, text) {
  await tool.cell(page, number, label).fill(text);
  await tool.cell(page, number, label).press('Tab');
}
const choose = (page, number, name, label) =>
  choice(page, `${name}, assumption ${number}`).selectOption({ label });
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

const part = (page, name) => page.getByRole('region', { name, exact: true });
// All that the list says: [[number, the assumption, ...lines]]. How the parts are
// set apart is not in the spec, so spaces do not count.
const expectFound = (page, all) =>
  expect
    .poll(async () => {
      const texts = await page
        .getByRole('list', { name: 'Assumptions with something found' })
        .getByRole('listitem')
        .allTextContents();
      return texts.map((text) => text.replace(/\s+/g, ''));
    })
    .toEqual(all.map((parts) => parts.join('').replace(/\s+/g, '')));
const asFact = (words) =>
  `"${words}" makes this guess sound like a fact. How would you say it if you weren't sure?`;
const polite = (words) =>
  `This test can't fail, because it says "${words}". What could you watch people do instead?`;

const expectOrder = (page, rows) =>
  expect
    .poll(() =>
      part(page, 'What to test first')
        .getByRole('table', { name: 'What to test first', exact: true })
        .locator('tr')
        .evaluateAll((all) =>
          all.map((row) =>
            [...row.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim(),
            ),
          ),
        ),
    )
    .toEqual([
      ['Place', 'Assumption', "If it's wrong", 'How you know', 'Test it?'],
      ...rows,
    ]);

test('AC-11: an assumption needs a text, and then how you know it', async ({
  page,
}) => {
  await startIdea(page, PHONE, { ...CHECK, assumption: '  ', basis: '' });
  await expectCallout(page, 'Assumption 2 has no text. What has to be true?');
  await expectStatus(page, 'Write every assumption');
  await press(page, 'Go to assumption 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'What has to be true', CHECK.assumption);
  await expectCallout(
    page,
    'How do you know "Drivers check the app before a shift"? A guess is a fine answer.',
  );
  await expectStatus(page, 'Say how you know');
  await press(page, 'Go to assumption 2');
  await expect(choice(page, 'How you know, assumption 2')).toBeFocused();
  await choose(page, 2, 'How you know', "It's a guess");
  await expectReady(page);
});

test('AC-12: what you saw or were told needs what you saw or heard', async ({
  page,
}) => {
  await startIdea(page, CHECK);
  for (const words of ['We saw it happen', 'People told us']) {
    await choose(page, 1, 'How you know', words);
    await expectCallout(
      page,
      'What did you see or hear about "Drivers check the app before a shift"? If you can\'t say, choose "It\'s a guess".',
    );
    await expectStatus(page, 'Say what you saw or heard');
  }
  await press(page, 'Go to assumption 1');
  await expect(tool.cell(page, 1, 'What you saw or heard')).toBeFocused();
  await choose(page, 1, 'How you know', "It's a guess");
  await expectReady(page);
});

test('AC-13: a guess that is written as a fact is named', async ({ page }) => {
  const assumption = 'Drivers of course want this';
  await startIdea(page, PHONE, {
    ...CHECK,
    assumption,
    evidence: '12 of 15 opened it',
  });
  await expectCallout(
    page,
    '"Drivers of course want this" is a guess, but "of course" makes it sound like a fact. How would you say it if you weren\'t sure?',
  );
  await expectStatus(page, 'Reword the guess');
  await expectFound(page, [[2, assumption, asFact('of course')]]);
  await press(page, 'Go to assumption 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await choose(page, 2, 'How you know', 'We saw it happen');
  await expectReady(page);
});

test('AC-14: with a reason a guess no longer counts, and still shows', async ({
  page,
}) => {
  const assumption = 'Drivers never call';
  await startIdea(page, { ...CHECK, assumption });
  await expectCounts(page, ['1 assumption', '1 guess', '1 to change']);
  await type(page, 1, 'Keep it because', '   ');
  await expectStatus(page, 'Reword the guess');
  await type(page, 1, 'Keep it because', REASON);
  await expectCounts(page, ['1 assumption', '1 guess', '0 to change']);
  await expectReady(page);
  await expectFound(page, [
    [1, assumption, asFact('never'), `Kept: ${REASON}`],
  ]);
});

test('AC-15: an assumption needs how bad it is when it is wrong', async ({
  page,
}) => {
  await startIdea(page, { ...CHECK, harm: '' });
  await expectCallout(
    page,
    'What happens to the idea if "Drivers check the app before a shift" is wrong?',
  );
  await expectStatus(page, 'Say how bad it is');
  await press(page, 'Go to assumption 1');
  await expect(choice(page, "If it's wrong, assumption 1")).toBeFocused();
  await choose(page, 1, "If it's wrong", 'The idea fails');
  await expectReady(page);
});

test('AC-16: the example of the spec has its order', async ({ page }) => {
  await tool.startGood(page);
  await expectOrder(page, [
    [
      '1',
      CHECK.assumption,
      'The idea fails',
      "It's a guess",
      'Test this first',
    ],
    ['2', PLANNERS.assumption, 'We change the plan', 'People told us', 'Later'],
    [
      '3',
      PHONE.assumption,
      'The idea fails',
      'We saw it happen',
      'No need: you saw it',
    ],
  ]);
  await expect(part(page, 'What to test first')).toContainText(ORDER);
  await expect(part(page, 'What to test first')).not.toContainText(NO_TEST);
});

test('AC-17: with the same points the worse one is first, and then the first one', async ({
  page,
}) => {
  // 2 x 3 = 6 for a guess that changes the plan, and 3 x 2 = 6 for the other.
  const guess = { basis: 'guess', harm: 'change' };
  await startIdea(
    page,
    { ...guess, assumption: 'Planners read it' },
    { ...PHONE, basis: 'told' },
    { ...guess, assumption: 'Managers read it' },
  );
  const row = (place, text) => [
    place,
    text,
    'We change the plan',
    "It's a guess",
    'Later',
  ];
  await expectOrder(page, [
    [
      '1',
      PHONE.assumption,
      'The idea fails',
      'People told us',
      'Test this first',
    ],
    row('2', 'Planners read it'),
    row('3', 'Managers read it'),
  ]);
});

test('AC-18: when nothing needs a test, the page says so', async ({ page }) => {
  const small = {
    assumption: 'The icon is green',
    basis: 'guess',
    harm: 'small',
  };
  await startIdea(page, small, PHONE);
  await expectOrder(page, [
    [
      '1',
      PHONE.assumption,
      'The idea fails',
      'We saw it happen',
      'No need: you saw it',
    ],
    [
      '2',
      small.assumption,
      'Not much happens',
      "It's a guess",
      'No need: not much happens',
    ],
  ]);
  await expect(part(page, 'What to test first')).toContainText(NO_TEST);
  await expect(part(page, 'What to test first')).toContainText(ORDER);
  await expect(part(page, 'The plan')).toHaveCount(0);
  await expectReady(page);
});

test('AC-20: only the one to test first needs a test', async ({ page }) => {
  await startIdea(page, PLANNERS, { ...CHECK, test: '', stop: '', length: '' });
  await expectCallout(
    page,
    'Test "Drivers check the app before a shift" first. What\'s the quickest way to find out if it\'s wrong?',
  );
  await expectStatus(page, 'Plan a test');
  await expectCounts(page, ['2 assumptions', '1 guess', '1 to change']);
  await press(page, 'Go to assumption 2');
  await expect(tool.cell(page, 2, 'How to test it')).toBeFocused();
  await type(page, 2, 'How to test it', CHECK.test);
  await type(page, 2, 'Stop if', CHECK.stop);
  await choose(page, 2, 'How long it takes', 'A day or less');
  await expectReady(page);
});

test('AC-19: what turned out wrong asks for another idea, and a reason closes it', async ({
  page,
}) => {
  await startIdea(page, CHECK);
  await choose(page, 1, 'How you know', 'It turned out wrong');
  await type(page, 1, 'What you saw or heard', 'Only 3 of 15 opened it');
  await expectCallout(
    page,
    '"Drivers check the app before a shift" turned out wrong. Change the idea so that it no longer depends on this, or say why you go on under "Keep it because".',
  );
  await expectStatus(page, 'Change the idea');
  await expect(part(page, 'What to test first')).toContainText(
    'Tested: it was wrong',
  );
  await type(page, 1, 'Keep it because', REASON);
  await expectReady(page);
});

test("AC-21: a test that can't fail is named", async ({ page }) => {
  await startIdea(page, { ...CHECK, test: 'Then ask if they like it' });
  await expectCallout(
    page,
    'Your test for "Drivers check the app before a shift" can\'t fail, because it says "ask if they like". People are polite. What could you watch them do instead?',
  );
  await expectStatus(page, 'Make a test that can fail');
  await expectFound(page, [[1, CHECK.assumption, polite('ask if they like')]]);
  await press(page, 'Go to assumption 1');
  await expect(tool.cell(page, 1, 'How to test it')).toBeFocused();
  await type(page, 1, 'How to test it', 'Ask 20 drivers to sign up');
  await expectReady(page);
});

test('AC-22: a test needs a result to stop for, and "Nothing" is none', async ({
  page,
}) => {
  await startIdea(page, { ...CHECK, stop: '' });
  await expectCallout(
    page,
    'What result would make you stop or change the idea? Decide that before you test "Drivers check the app before a shift".',
  );
  await expectStatus(page, 'Say when to stop');
  await press(page, 'Go to assumption 1');
  await expect(tool.cell(page, 1, 'Stop if')).toBeFocused();
  await type(page, 1, 'Stop if', 'Nothing');
  await expectCallout(
    page,
    'You wrote "Nothing" under "Stop if", so your test for "Drivers check the app before a shift" can\'t fail. What result would make you stop or change the idea?',
  );
  await expectStatus(page, 'Make a test that can fail');
  await type(page, 1, 'Stop if', 'Nobody signs up');
  await expectReady(page);
});

test('AC-23: a long test is asked about, and a reason closes it', async ({
  page,
}) => {
  await startIdea(page, CHECK);
  await choose(page, 1, 'How long it takes', 'Longer');
  await expectCallout(
    page,
    'Your test for "Drivers check the app before a shift" takes longer than a week. What could you find out in a day?',
  );
  await expectStatus(page, 'Look for a shorter test');
  await expectFound(page, [[1, CHECK.assumption, LONG_TEST]]);
  await press(page, 'Go to assumption 1');
  await expect(tool.cell(page, 1, 'How to test it')).toBeFocused();
  await type(page, 1, 'Keep it because', REASON);
  await expectReady(page);
});

test('AC-24: a second test needs a stop line and a length too', async ({
  page,
}) => {
  await startIdea(page, CHECK, PLANNERS);
  await type(page, 2, 'How to test it', 'Count the calls for a day');
  await expectCallout(
    page,
    'What result would make you stop or change the idea? Decide that before you test "Planners stop calling".',
  );
  await expectStatus(page, 'Say when to stop');
  await type(page, 2, 'Stop if', 'They call as often');
  await expectCallout(
    page,
    'How long does it take to test "Planners stop calling"?',
  );
  await expectStatus(page, 'Say how long it takes');
  await press(page, 'Go to assumption 2');
  await expect(choice(page, 'How long it takes, assumption 2')).toBeFocused();
  await choose(page, 2, 'How long it takes', 'A week or less');
  await expectReady(page);
});

test('AC-25: two findings are both there, and one reason closes both', async ({
  page,
}) => {
  const assumption = 'Drivers never call';
  const lines = [asFact('never'), LONG_TEST];
  await startIdea(page, PHONE, { ...CHECK, assumption, length: 'longer' });
  await expectFound(page, [[2, assumption, ...lines]]);
  await expectCounts(page, ['2 assumptions', '1 guess', '1 to change']);
  await type(page, 2, 'Keep it because', REASON);
  await expectFound(page, [[2, assumption, ...lines, `Kept: ${REASON}`]]);
  await expectReady(page);
});

test('AC-26: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  const found = part(page, 'What was found');
  await startIdea(page, { ...CHECK, assumption: '   ' });
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(found).toHaveCount(0);

  await type(page, 1, 'What has to be true', CHECK.assumption);
  await expect(found.getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(found.getByText(NOT_AI, { exact: true })).toBeVisible();

  await type(page, 1, 'What has to be true', 'Drivers always look');
  await expectFound(page, [[1, 'Drivers always look', asFact('always')]]);
  await expect(found.getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(found.getByText(NOT_AI, { exact: true })).toBeVisible();
});

test('AC-27: the plan has its parts in order, without what is empty', async ({
  page,
}) => {
  const plan = part(page, 'The plan');
  await tool.startGood(page);
  await expect(plan).toContainText(
    /Shift changes by phone.*Test this first.*Drivers check the app before a shift\..*If it's wrong.*The idea fails.*The test.*Send a fake schedule change at 6 a\.m\., and count who opens it\. Takes a day or less\..*Stop if.*Fewer than 8 of 15 open it\..*Test later.*Planners stop calling\..*What we saw.*Drivers have a phone that runs the app: 15 of 15 showed theirs\./s,
  );
  await press(page, 'Delete assumption 3');
  await expect(plan).not.toContainText('Test later');
  await press(page, 'Delete assumption 2');
  await expect(plan).not.toContainText('What we saw');
  await type(page, 1, 'Stop if', '');
  await expect(plan).not.toContainText('Stop if');
  await expect(plan).toContainText('Test this first');
  await choice(page, "If it's wrong, assumption 1").selectOption('');
  await expect(plan).toHaveCount(0);
  await expect(part(page, 'What to test first')).toHaveCount(0);
});

test('AC-28: the plan is copied in two ways', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await tool.startGood(page);
  // How a heading and its text are set apart is not in the spec, or whether the
  // chosen words get a "." too. So this leaves both out.
  const linesOf = (text) =>
    text
      .replace(/\*\*|^(#+|[-*]) /gm, '')
      .replace(
        /^(Test this first|If it's wrong|The test|Stop if|Test later|What we saw):?\s+/gm,
        '$1: ',
      )
      .replace(/^(If it's wrong: .*)\.$/m, '$1')
      .split('\n')
      .filter(Boolean);
  const PLAN = [
    'Shift changes by phone',
    'Test this first: Drivers check the app before a shift.',
    "If it's wrong: The idea fails",
    'The test: Send a fake schedule change at 6 a.m., and count who opens it. Takes a day or less.',
    'Stop if: Fewer than 8 of 15 open it.',
    'Test later: Planners stop calling.',
    'What we saw: Drivers have a phone that runs the app: 15 of 15 showed theirs.',
  ];
  const markdown = await copied(page, 'Copy plan');
  expect(markdown).toMatch(/^#+ Shift changes by phone\n/);
  expect(linesOf(markdown)).toEqual(PLAN);

  // "Copied." can still be there from the first, so this waits for the text.
  const read = async () =>
    (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
      '\r\n',
      '\n',
    );
  await press(page, 'Copy as plain text');
  await expect.poll(read).toMatch(/^Shift changes by phone\n/);
  const plain = await read();
  expect(plain).not.toMatch(/^#|\*\*/m);
  expect(linesOf(plain)).toEqual(PLAN);
});

test('AC-29: a complete idea is ready, with nothing to change', async ({
  page,
}) => {
  await startIdea(page, CHECK, PHONE, { ...PLANNERS, evidence: '' });
  await expectCounts(page, ['3 assumptions', '1 guess', '1 to change']);
  await type(page, 3, 'What you saw or heard', PLANNERS.evidence);
  await expectCounts(page, ['3 assumptions', '1 guess', '0 to change']);
  await expectReady(page);
});

test('AC-30: a refresh keeps the work and the open idea', ({ page }) =>
  check.refresh(page));

test('AC-31: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-32: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-33: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-34: a ready idea is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-35: the CSV has a row for each assumption', ({ page }) =>
  check.csv(page));

test('AC-36: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-37: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-38: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-39: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-40: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-41: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-42: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-43: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-44: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-45: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-46: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-47: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-48: Undo of an import goes away once an imported idea is changed', ({
  page,
}) => check.undoGone(page));

test('AC-49: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-50: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-51: the instructions pasted into Import give one ready idea', ({
  page,
}) => check.skillExample(page));

test('AC-52: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-53: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-54: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-55: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-56: an idea is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-57: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-58: the samples show every status', ({ page }) => check.samples(page));

test('AC-59: changing a sample leaves my own ideas alone', ({ page }) =>
  check.ownApart(page));

test('AC-55: the dropdowns can be chosen by keyboard', async ({ page }) => {
  await startIdea(page, { ...CHECK, basis: '', harm: '', length: '' });
  for (const [name, words] of [
    ['How you know', "It's a guess"],
    ["If it's wrong", 'The idea fails'],
    ['How long it takes', 'A week or less'],
  ]) {
    const dropdown = choice(page, `${name}, assumption 1`);
    await dropdown.focus();
    await typeChoice(page, words);
    await page.keyboard.press('Tab');
    await expect(dropdown.locator('option:checked')).toHaveText(words);
  }
  await expectReady(page);
});

test('AC-57: long words in what was found and the plan do not widen the page', async ({
  page,
}) => {
  const long = 'x'.repeat(200);
  await startIdea(
    page,
    {
      ...CHECK,
      // 6 + 194 = 200, and 14 + 186 = 200.
      assumption: `never ${'x'.repeat(194)}`,
      test: `ask people if ${'x'.repeat(186)}`,
      stop: long,
      keep: long,
    },
    { ...PHONE, assumption: long, evidence: long },
  );
  await expect(part(page, 'What was found')).toContainText(`Kept: ${long}`);
  await expect(part(page, 'What to test first')).toContainText(long);
  await expect(part(page, 'The plan')).toContainText(long);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

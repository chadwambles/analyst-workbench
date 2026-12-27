import { newRow } from '../src/lib/sheet/work.js';
import { sheet } from '../src/tools/interview-planner/logic.js';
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

// Every criterion in specs/interview-planner.md has a test here. What works the
// same in every tool of this kind is checked by sheet.js.

const WHO = 'The person at the front desk, on a busy Monday';
const GOOD = `## Front desk of the clinic

- **Who you will talk to:** ${WHO}

### Goals

| Goal |
| --- |
| What makes people call |
| What goes wrong on a busy day |

### Questions

| Question | For | Keep it because |
| --- | --- | --- |
| What was the last call you took about? | 1. What makes people call |  |
| Tell me about the last time the line was too long. What happened? | 2. What goes wrong on a busy day |  |
| Which calls could have been a message, and why? | 1. What makes people call | The second part only asks for an example |
`;

// Goals: [text]. Their ids are g1, g2.
const goalsOf = (all) =>
  all.map((text, index) => newRow(sheet, 'goals', `g${index + 1}`, { text }));

const tool = toolFor(sheet, {
  id: 'interview-planner',
  titleLabel: 'Name of the interview',
  status: 'Say who you will talk to',
  statuses: [
    'Say who you will talk to',
    'Say what you need to learn',
    'Name every goal',
    'Add a question',
    'Write every question',
    'Say it once',
    "Don't give the answer away",
    'Split the question',
    'Ask what they did',
    'Say what it is for',
    'Ask about every goal',
    'Ready',
  ],
  table: 'questions',
  label: 'Question',
  other: { part: 'why', value: 'They used these words' },
  good: { title: 'Front desk of the clinic', text: GOOD },
  csv: {
    name: 'interviews.csv',
    header:
      'interview,who you will talk to,row,goal,question,for,keep it because,missing,interview number',
    items: [
      {
        title: 'Clinic',
        who: 'The nurse, at night',
        goals: goalsOf(['What goes wrong']),
        rows: [
          { text: 'What happened last night?', goal: 'g1' },
          { text: 'How hard was it, and why?', why: 'They said "hard" first' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,Say who you will talk to,1',
      'Clinic,"The nurse, at night",goal 1,What goes wrong,,,,Say what it is for,2',
      // The apostrophe keeps Excel from reading a number.
      'Clinic,"The nurse, at night",question 1,,What happened last night?,\'1. What goes wrong,,Say what it is for,2',
      'Clinic,"The nurse, at night",question 2,,"How hard was it, and why?",,"They said ""hard"" first",Say what it is for,2',
    ],
  },
  skill: 'plan-interview',
  mustSay: [
    'Ask me what I need to learn before you write a question.',
    'Never ask what someone would do. Ask what they did last time.',
    'Link every question to a goal.',
  ],
  // The example under "Exports" in the spec.
  example: {
    title: 'Front desk of the clinic',
    detail: '2 goals, 3 questions.',
  },
  stops: [
    'Who you will talk to',
    ...[1, 2].flatMap((goal) => [`Goal, goal ${goal}`, `Delete goal ${goal}`]),
    'Add a goal',
    'Add several at once, goals',
    ...[1, 2, 3].flatMap((question) => [
      `Place, question ${question}`,
      `Question, question ${question}`,
      `For, question ${question}`,
      `Keep it because, question ${question}`,
      `Delete question ${question}`,
    ]),
    'Add a question',
    'Add several at once, questions',
    'What each question is for',
    'What each question is for, scrolls',
    'To take with you',
    'Copy questions',
  ],
  heading: 'What do you need to learn?',
  text: 'Write that first, and then the questions. The tool finds questions that give the answer away, that ask two things, and that ask what someone would do.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first interview is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new interview goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted interview comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new question is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted question comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: an interview with 50 questions is full, and says so', ({ page }) =>
  check.full(page));

const CALLS = 'What makes people call';
const WRONG = 'What goes wrong';
const ASK = { text: 'Who called last?', goal: 'g1' };
const LOOK =
  'The tool flags questions with a list of words, not with AI. It can miss one or be wrong. If it is wrong, say why you are keeping the question.';

// The interview called "Mine". goals: [text]. rows: [text or parts], where goal is
// 'g1' or 'g2'.
const startInterview = (page, goals, rows, who = WHO) =>
  tool.start(page, [{ title: 'Mine', who, goals: goalsOf(goals), rows }]);
const type = async (page, name, text) => {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
};
const chooseFor = (page, number, label) =>
  choice(page, `For, question ${number}`).selectOption({ label });
// What "For" says now.
const expectFor = (page, number, words) =>
  expect(
    choice(page, `For, question ${number}`).locator('option:checked'),
  ).toHaveText(words);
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

const whatFor = (page) =>
  page.getByRole('region', { name: 'What each question is for', exact: true });
// The table as it is on the screen, without the words on top: [[goal, numbers]].
const expectWhatFor = (page, lines) =>
  expect
    .poll(() =>
      whatFor(page)
        .getByRole('table')
        .locator('tr')
        .evaluateAll((rows) =>
          rows.map((row) =>
            [...row.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim().replace(/\s+/g, ' '),
            ),
          ),
        ),
    )
    .toEqual([['What you need to learn', 'Questions'], ...lines]);

const takeAlong = (page) =>
  page.getByRole('region', { name: 'To take with you', exact: true });
// The list as [[number, question]]. The number can be text or the list's own.
const expectTakeAlong = (page, questions) =>
  expect
    .poll(() =>
      takeAlong(page)
        .getByRole('listitem')
        .evaluateAll((items) =>
          items.map((item, index) => {
            const words = item.textContent.trim().replace(/\s+/g, ' ');
            const [, typed, text] = words.match(/^(?:(\d+)\. ?)?(.*)$/);
            return [Number(typed ?? (item.value || index + 1)), text];
          }),
        ),
    )
    .toEqual(questions);

test('AC-11: without somebody to talk to, the callout goes to it', async ({
  page,
}) => {
  await startInterview(page, [CALLS], [ASK], '   ');
  await expectCallout(
    page,
    'Who will you talk to, and what do they do all day?',
  );
  await expectStatus(page, 'Say who you will talk to');
  await pressCallout(page, 'Go to who');
  await expect(field(page, 'Who you will talk to')).toBeFocused();
  await type(page, 'Who you will talk to', WHO);
  await expectReady(page);
});

test('AC-12: without goals, the callout adds one', async ({ page }) => {
  await startInterview(page, [], []);
  await expectCallout(
    page,
    'What do you want to know when you walk out of the room?',
  );
  await expectStatus(page, 'Say what you need to learn');
  await pressCallout(page, 'Add a goal');
  await expect(field(page, 'Goal, goal 1')).toBeFocused();
  await expect(field(page, 'Goal, goal 2')).toHaveCount(0);
  await expectCallout(page, 'Goal 1 has no text. What do you need to learn?');
  await expectStatus(page, 'Name every goal');
});

test('AC-13: the callout adds a question that is for the goal without one', async ({
  page,
}) => {
  await startInterview(page, [CALLS, WRONG], [ASK]);
  await expectCallout(
    page,
    'No question is for "What goes wrong". How will you find out?',
  );
  await expectStatus(page, 'Ask about every goal');
  await pressCallout(page, 'Add a question');
  await expect(field(page, 'Question, question 2')).toBeFocused();
  await expect(field(page, 'Question, question 2')).toHaveValue('');
  await expectFor(page, 2, '2. What goes wrong');
  await expectFor(page, 1, '1. What makes people call');
  await type(page, 'Question, question 2', 'What happened last Monday?');
  await expectReady(page);
});

test('AC-14: a deleted goal empties "For", and Undo brings back both', async ({
  page,
}) => {
  await startInterview(
    page,
    [CALLS, WRONG],
    [
      ASK,
      { text: 'What happened then?', goal: 'g2' },
      { ...ASK, text: 'Why?' },
    ],
  );
  // Saves the work once, so that there is something to compare with.
  await tool.rename(page, 'Same');
  const before = await tool.savedWork(page);
  await press(page, 'Delete goal 1');
  await expect(field(page, 'Goal, goal 1')).toHaveValue(WRONG);
  await expect(field(page, 'Goal, goal 2')).toHaveCount(0);
  await expectFor(page, 1, 'Choose');
  await expectFor(page, 2, '1. What goes wrong');
  await expectFor(page, 3, 'Choose');
  await undo(page).click();
  await expect(field(page, 'Goal, goal 1')).toHaveValue(CALLS);
  await expectFor(page, 1, '1. What makes people call');
  await expectFor(page, 2, '2. What goes wrong');
  await expectFor(page, 3, '1. What makes people call');
  expect(await tool.savedWork(page)).toEqual(before);
});

test('AC-15: a question has to be for a goal', async ({ page }) => {
  await startInterview(page, [CALLS], [ASK, 'What happened then?']);
  await expectCallout(
    page,
    'What will you learn from question 2? Choose a goal, or leave it out.',
  );
  await expectStatus(page, 'Say what it is for');
  await pressCallout(page, 'Go to question 2');
  await expect(choice(page, 'For, question 2')).toBeFocused();
  await chooseFor(page, 2, '1. What makes people call');
  await expectReady(page);
});

test('AC-16: "For" offers every goal with its number, and "Choose"', async ({
  page,
}) => {
  await startInterview(page, [CALLS, WRONG], ['Who called last?']);
  await expectFor(page, 1, 'Choose');
  await expect(choice(page, 'For, question 1').locator('option')).toHaveText([
    'Choose',
    '1. What makes people call',
    '2. What goes wrong',
  ]);
  await chooseFor(page, 1, '2. What goes wrong');
  await expectFor(page, 1, '2. What goes wrong');
  await chooseFor(page, 1, 'Choose');
  await expect(choice(page, 'For, question 1')).toHaveValue('');
  await expectFor(page, 1, 'Choose');
});

test('AC-17: a question moves to the place I choose, and stays there', async ({
  page,
}) => {
  await startInterview(page, [CALLS], ['First?', 'Second?', 'Third?']);
  const places = choice(page, 'Place, question 3');
  await expect(places.locator('option')).toHaveText(['1', '2', '3']);
  await expect(places).toHaveValue('3');
  await places.selectOption('1');
  const order = ['Third?', 'First?', 'Second?'];
  const expectOrder = async () => {
    for (const [index, text] of order.entries()) {
      await expect(field(page, `Question, question ${index + 1}`)).toHaveValue(
        text,
      );
      await expect(choice(page, `Place, question ${index + 1}`)).toHaveValue(
        `${index + 1}`,
      );
    }
  };
  await expectOrder();
  await expect
    .poll(async () =>
      JSON.parse(await tool.savedText(page)).interviews[0].questions.map(
        ({ text }) => text,
      ),
    )
    .toEqual(order);
  await page.reload();
  await expectOrder();
});

test('AC-18: two questions with the same text are named', async ({ page }) => {
  await startInterview(
    page,
    [CALLS],
    [ASK, { ...ASK, text: 'Why?' }, { ...ASK, text: 'WHO called LAST?' }],
  );
  await expectCallout(
    page,
    'Questions 1 and 3 are the same. What is the difference?',
  );
  await expectStatus(page, 'Say it once');
  await pressCallout(page, 'Go to question 3');
  await expect(field(page, 'Question, question 3')).toBeFocused();
  await type(page, 'Question, question 3', 'Who called first?');
  await expectReady(page);
});

test('AC-19: with a question for every goal the interview is ready', async ({
  page,
}) => {
  await startInterview(page, [CALLS], [{ ...ASK, text: 'How hard is it?' }]);
  await expect(callout(page)).toBeVisible();
  await expectCounts(page, ['1 goal', '1 question', '1 to look at']);
  await type(page, 'Question, question 1', 'How does it go?');
  await expectCounts(page, ['1 goal', '1 question', '0 to look at']);
  await expectReady(page);
});

test('AC-20: the callout names the words that give the answer away', async ({
  page,
}) => {
  const message =
    'Question 2 gives the answer away with "don\'t you". How would you ask it if you didn\'t know?';
  await startInterview(
    page,
    [CALLS],
    [ASK, { ...ASK, text: "Don't you hate the long line?" }],
  );
  await expectCallout(page, message);
  await expectStatus(page, "Don't give the answer away");
  await expect(page.getByText(LOOK, { exact: true })).toBeVisible();
  await pressCallout(page, 'Go to question 2');
  await expect(field(page, 'Question, question 2')).toBeFocused();
  await type(page, 'Question, question 2', 'How long is the line?');
  await expectReady(page);
  // As a phone types it.
  await type(
    page,
    'Question, question 2',
    'DON\u2019T you hate the long line?',
  );
  await expectCallout(page, message);
});

// Types each question in turn, and looks at what the callout says of it.
async function expectFound(page, status, cases) {
  await startInterview(page, [CALLS], [ASK]);
  await expect(callout(page)).toHaveCount(0);
  for (const [text, message] of cases) {
    await type(page, 'Question, question 1', text);
    await expectCallout(page, message);
    await expectCounts(page, ['1 goal', '1 question', '1 to look at']);
    await expectStatus(page, status);
  }
  await pressCallout(page, 'Go to question 1');
  await expect(field(page, 'Question, question 1')).toBeFocused();
}
const leadsWith = (words) =>
  `Question 1 gives the answer away with "${words}". How would you ask it if you didn't know?`;
const TWO =
  'Question 1 asks two things. People answer only one of them. Which one comes first?';
const asksWould = (words) =>
  `Question 1 uses "${words}" to ask what someone would do. They don't know either. When did it last happen, and what did they do?`;

test('AC-21: a tail, "how hard" and "do you agree" give the answer away', ({
  page,
}) =>
  expectFound(page, "Don't give the answer away", [
    ["It is slow, isn't it?", leadsWith("isn't it")],
    ['How hard is it to find a file?', leadsWith('how hard')],
    ['Do you agree that it works?', leadsWith('do you agree')],
  ]));

test('AC-22: a question that asks two things has to be split', ({ page }) =>
  expectFound(page, 'Split the question', [
    ['What happens then, and who fixes it?', TWO],
    ['What happens? Who fixes it?', TWO],
  ]));

test('AC-23: a question asks what they did, not what they would do', ({
  page,
}) =>
  expectFound(page, 'Ask what they did', [
    ['Would you use an app for this?', asksWould('would you')],
    ['How much would people pay?', asksWould('would people')],
  ]));

test('AC-24: a question that only sounds like it is fine', async ({ page }) => {
  await startInterview(
    page,
    [CALLS],
    [
      { ...ASK, text: 'How do you copy and paste them?' },
      { ...ASK, text: 'Would you show me how you do that?' },
      { ...ASK, text: 'How often does it go wrong?' },
    ],
  );
  await expect(field(page, 'Question, question 3')).toHaveValue(
    'How often does it go wrong?',
  );
  await expectCounts(page, ['1 goal', '3 questions', '0 to look at']);
  await expectReady(page);
});

test('AC-25: a question with a reason to keep it is left alone', async ({
  page,
}) => {
  await startInterview(page, [CALLS], [ASK]);
  for (const [text, message] of [
    ['How hard is it?', leadsWith('how hard')],
    ['What happens? Who fixes it?', TWO],
    ['Would you use an app for this?', asksWould('would you')],
  ]) {
    await type(page, 'Question, question 1', text);
    await expectCallout(page, message);
    await type(page, 'Keep it because, question 1', 'They used these words');
    await expectCounts(page, ['1 goal', '1 question', '0 to look at']);
    await expectReady(page);
    await type(page, 'Keep it because, question 1', '');
    await expectCallout(page, message);
  }
});

test('AC-26: a question that leads and asks two things leads first', async ({
  page,
}) => {
  await startInterview(
    page,
    [CALLS],
    [{ ...ASK, text: "Don't you call them, and what do you say?" }],
  );
  await expectCallout(page, leadsWith("don't you"));
  await expectCounts(page, ['1 goal', '1 question', '1 to look at']);
  await expectStatus(page, "Don't give the answer away");
  await type(
    page,
    'Question, question 1',
    'Who do you call, and what do you say?',
  );
  await expectCallout(page, TWO);
  await expectStatus(page, 'Split the question');
});

test('AC-27: the table shows the questions for each goal', async ({ page }) => {
  await startInterview(
    page,
    [CALLS, WRONG],
    [ASK, { text: 'What happened then?', goal: 'g1' }, 'What about?'],
  );
  await expectWhatFor(page, [
    [CALLS, '1, 2'],
    [WRONG, 'None yet'],
  ]);
  // "None yet" has the color for "Not ready" in DESIGN.md.
  await expect(whatFor(page).getByText('None yet', { exact: true })).toHaveCSS(
    'color',
    'rgb(156, 58, 18)',
  );
  await chooseFor(page, 3, '1. What makes people call');
  await chooseFor(page, 2, '2. What goes wrong');
  await expectWhatFor(page, [
    [CALLS, '1, 3'],
    [WRONG, '2'],
  ]);
  await expect(whatFor(page)).not.toContainText('Not for a goal yet');
});

test('AC-27: only goals with text are in the table', async ({ page }) => {
  await startInterview(page, ['', '  '], ['Who called last?']);
  await expect(field(page, 'Goal, goal 2')).toHaveValue('  ');
  await expect(whatFor(page)).toHaveCount(0);
  await type(page, 'Goal, goal 2', WRONG);
  await expectWhatFor(page, [[WRONG, 'None yet']]);
});

test('AC-28: a line says which questions are for nothing', async ({ page }) => {
  await startInterview(
    page,
    [CALLS],
    [ASK, 'What about?', { ...ASK, text: 'Why?' }, 'And then?'],
  );
  const line = (text) => whatFor(page).getByText(text, { exact: true });
  await expect(line('Not for a goal yet: 2, 4.')).toBeVisible();
  await chooseFor(page, 2, '1. What makes people call');
  await expect(line('Not for a goal yet: 4.')).toBeVisible();
  await chooseFor(page, 4, '1. What makes people call');
  await expectWhatFor(page, [[CALLS, '1, 2, 3, 4']]);
  await expect(whatFor(page)).not.toContainText('Not for a goal yet');
});

test('AC-29: the questions are copied without the goals', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startInterview(
    page,
    [CALLS],
    [ASK, { ...ASK, text: 'How hard was it?', why: 'They used these words' }],
  );
  await expect(takeAlong(page)).toContainText(`Questions for ${WHO}`);
  await expect(takeAlong(page)).not.toContainText(CALLS);
  const text = await copied(page, 'Copy questions');
  expect(text.trimEnd().split('\n')).toEqual([
    `Questions for ${WHO}`,
    '',
    '1. Who called last?',
    '2. How hard was it?',
  ]);
  // Without somebody to talk to, it has the title.
  await type(page, 'Who you will talk to', '');
  await expect(takeAlong(page)).toContainText('Questions for Mine');
});

test('AC-30: a question without text is left out, and the numbers go on', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startInterview(page, [CALLS], ['']);
  await expect(field(page, 'Question, question 1')).toHaveValue('');
  // Not there until a question has text.
  await expect(takeAlong(page)).toHaveCount(0);

  await startInterview(page, [CALLS], ['Who called?', '  ', 'What about?']);
  await expectTakeAlong(page, [
    [1, 'Who called?'],
    [2, 'What about?'],
  ]);
  const text = await copied(page, 'Copy questions');
  expect(text.trimEnd().split('\n').slice(2)).toEqual([
    '1. Who called?',
    '2. What about?',
  ]);
});

test('AC-31: a refresh keeps the work and the open interview', ({ page }) =>
  check.refresh(page));

test('AC-32: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-33: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-34: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-35: a ready interview is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-36: the CSV has a row for each question', ({ page }) =>
  check.csv(page));

test('AC-37: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-38: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-39: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-40: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-41: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-42: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-43: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-44: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-45: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-46: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-47: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-48: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-49: Undo of an import goes away once an imported interview is changed', ({
  page,
}) => check.undoGone(page));

test('AC-50: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-51: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-52: the instructions pasted into Import give one ready interview', ({
  page,
}) => check.skillExample(page));

test('AC-53: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-54: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-55: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-56: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-57: an interview is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-58: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-59: the samples show every status', ({ page }) => check.samples(page));

test('AC-60: changing a sample leaves my own interviews alone', ({ page }) =>
  check.ownApart(page));

test('AC-58: 50 questions for one goal do not make the page wider', async ({
  page,
}) => {
  await startInterview(
    page,
    [CALLS],
    Array.from({ length: 50 }, (_, index) => ({
      ...ASK,
      text: `What was call ${index + 1} about?`,
    })),
  );
  await expect(whatFor(page)).toContainText('48, 49, 50');
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

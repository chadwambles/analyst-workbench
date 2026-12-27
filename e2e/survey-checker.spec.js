import { sheet } from '../src/tools/survey-checker/logic.js';
import { MUSEUM, MUSEUM_TEXT } from '../src/tools/survey-checker/testSurvey.js';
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

// Every criterion in specs/survey-checker.md has a test here, except AC-30: the
// words that two tools share are compared in findings.test.js. What works the
// same in every tool of this kind is checked by sheet.js.

const tool = toolFor(sheet, {
  id: 'survey-checker',
  titleLabel: 'Name of the survey',
  status: 'Add a question',
  statuses: [
    'Add a question',
    'Write every question',
    'Add the answers',
    'Remove the duplicate',
    "Don't give the answer away",
    'Split the question',
    'Fix the ranges',
    'Even out the scale',
    'Add a way out',
    'Ready',
  ],
  table: 'questions',
  label: 'Question',
  other: { part: 'answers', value: 'Bread, Cake' },
  good: { title: MUSEUM.title, text: MUSEUM_TEXT },
  csv: {
    name: 'surveys.csv',
    header:
      'survey,row,question,kind,answers,keep it because,found,missing,survey number',
    items: [
      {
        title: 'Shop',
        rows: [
          { text: 'How great was the bread, or the cake?', kind: 'words' },
          { text: '007', answers: 'Bike, Car', keep: 'Only those two' },
          {
            text: 'How old are you?',
            kind: 'several',
            answers: '18-25, 25-34, 40+',
          },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,Add a question,1',
      `Shop,1,"How great was the bread, or the cake?",In their own words,,,"Gives the answer away: ""how great""",Don't give the answer away,2`,
      `Shop,2,'007,Choose one,"Bike, Car",Only those two,No way out,Don't give the answer away,2`,
      `Shop,3,How old are you?,Choose all that apply,"'18-25, 25-34, 40+",,Ranges overlap; Gap in the ranges,Don't give the answer away,2`,
    ],
  },
  skill: 'check-survey',
  mustSay: [
    'Never write a question that gives the answer away',
    'Ask one thing in each question',
    'Give every list of answers a way out',
  ],
  // The example under "Exports" in the spec.
  example: { title: MUSEUM.title, detail: '5 questions.' },
  stops: [
    ...MUSEUM.questions.flatMap((_, index) => [
      `Question, question ${index + 1}`,
      `Kind, question ${index + 1}`,
      `Answers, question ${index + 1}`,
      `Keep it because, question ${index + 1}`,
      `Delete question ${index + 1}`,
    ]),
    'Add a question',
    'Add several at once',
    'What was found',
    'How people will see it',
    'Copy survey',
  ],
  absent: ['Answers, question 5'],
  heading: 'Will the answers tell you anything?',
  text: 'Write your questions and the answers people can choose from. The tool finds questions that give the answer away or ask two things, uneven scales, ranges that overlap, and a missing "other".',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first survey is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new survey goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted survey comes back in its place', ({ page }) =>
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

test('AC-10: a survey with 60 questions is full, and says so', ({ page }) =>
  check.full(page));

const NOT_AI = `This check looks for certain words and numbers. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".`;
const NOTHING = 'No problems found. Try it on three people before you send it.';
const REASON = 'Everyone we ask has ordered before';
const LEADS =
  'Gives the answer away: "how great". How would you ask it if you didn\'t know?';
const TWO =
  'Asks two things. What does someone say if their answer is different for each one?';
const NO_WAY_OUT =
  'No way out. What does someone choose when none of the answers fit?';
const GOOD = { text: 'How did you get here?', answers: 'Bike, Car, Other' };

const startSurvey = (page, ...rows) =>
  tool.start(page, [{ title: 'Mine', rows }]);
async function type(page, number, label, text) {
  await tool.cell(page, number, label).fill(text);
  await tool.cell(page, number, label).press('Tab');
}
const kind = (page, number) => choice(page, `Kind, question ${number}`);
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
const nothingFound = (page) =>
  whatWasFound(page).getByText(NOTHING, { exact: true });
// All that the list says: [[number, question, ...lines]]. How the parts are set
// apart is not in the spec, so spaces do not count.
const expectFound = (page, all) =>
  expect
    .poll(async () => {
      const texts = await page
        .getByRole('list', { name: 'Questions with something found' })
        .getByRole('listitem')
        .allTextContents();
      return texts.map((text) =>
        text.replace(/\s+/g, '').replace(/^(?:Question)?(\d+)[.:]?/, '$1'),
      );
    })
    .toEqual(all.map((parts) => parts.join('').replace(/\s+/g, '')));

test('AC-11: one answer is too few, and an open question needs none', async ({
  page,
}) => {
  await startSurvey(page, GOOD, {
    text: 'What did you buy?',
    answers: 'Bread',
  });
  await expect(kind(page, 2).locator('option')).toHaveText([
    'Choose one',
    'Choose all that apply',
    'Scale',
    'In their own words',
  ]);
  await expectCallout(
    page,
    'What answers can people choose from in question 2? It needs at least two.',
  );
  await expectStatus(page, 'Add the answers');
  await press(page, 'Go to question 2');
  await expect(tool.cell(page, 2, 'Answers')).toBeFocused();
  await kind(page, 2).selectOption({ label: 'In their own words' });
  await expectReady(page);
});

test('AC-12: with a semicolon, an answer can have a comma', async ({
  page,
}) => {
  await startSurvey(page, { ...GOOD, answers: 'Yes, on foot' });
  const survey = page.getByRole('region', { name: 'How people will see it' });
  await expect(survey).toContainText(/Yes\s*on foot/);
  await type(page, 1, 'Answers', 'Yes, on foot; No');
  await expect(survey).toContainText(/Yes, on foot\s*No/);
  await type(page, 1, 'Answers', 'Yes, on foot;');
  await expectStatus(page, 'Add the answers');
});

test('AC-13: the same answer or the same question twice is named', async ({
  page,
}) => {
  await startSurvey(
    page,
    { ...GOOD, answers: 'Often, Other, often' },
    { ...GOOD, text: 'how DID you get here?', answers: 'Bike, Other' },
  );
  await expectCallout(page, 'Questions 1 and 2 are the same. Which one stays?');
  await expectStatus(page, 'Remove the duplicate');
  await press(page, 'Go to question 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'Keep it because', 'Before and after');

  // The spec does not say which of the two is named.
  await expect(callout(page)).toContainText(
    /Question 1 has the answer "often" twice\. Which one stays\?/i,
  );
  await expectStatus(page, 'Remove the duplicate');
  await press(page, 'Go to question 1');
  await expect(tool.cell(page, 1, 'Answers')).toBeFocused();
  await type(page, 1, 'Answers', 'Often, Other');
  await expectReady(page);
});

test('AC-14, AC-30: a question that gives the answer away is named, with its words', async ({
  page,
}) => {
  const text = 'How great was your visit?';
  await startSurvey(page, GOOD, { ...GOOD, text });
  await expectCallout(
    page,
    'Question 2 gives the answer away with "how great". How would you ask it if you didn\'t know?',
  );
  await expectStatus(page, "Don't give the answer away");
  await expectFound(page, [[2, text, LEADS]]);
  await press(page, 'Go to question 2');
  await expect(tool.cell(page, 2)).toBeFocused();
});

test('AC-15: "How satisfied are you" is fine with a scale', async ({
  page,
}) => {
  await startSurvey(page, {
    text: 'How satisfied are you with your visit?',
    kind: 'scale',
    answers: 'Very satisfied, Satisfied, Dissatisfied, Very dissatisfied',
  });
  await expect(nothingFound(page)).toBeVisible();
  await expectReady(page);
});

test('AC-16: "price and quality" are two things, and "salt and pepper" are not', async ({
  page,
}) => {
  const text = 'How do you rate the price and quality?';
  await startSurvey(page, { ...GOOD, text });
  await expectCallout(
    page,
    'Question 1 asks two things. What does someone say if their answer is different for each one?',
  );
  await expectStatus(page, 'Split the question');
  await expectFound(page, [[1, text, TWO]]);
  await press(page, 'Go to question 1');
  await expect(tool.cell(page, 1)).toBeFocused();
  await type(page, 1, 'Question', 'How do you rate the salt and pepper?');
  await expectReady(page);
});

test('AC-17: ranges that overlap are named, with the number', async ({
  page,
}) => {
  const text = 'How old are you?';
  await startSurvey(page, { text, answers: '18-25, 25-34, 35 or older' });
  await expectCallout(
    page,
    'In question 1, 25 fits in both "18-25" and "25-34". Which one should it go in?',
  );
  await expectStatus(page, 'Fix the ranges');
  await expectFound(page, [
    [1, text, '25 fits in two answers: "18-25" and "25-34".'],
  ]);
  await press(page, 'Go to question 1');
  await expect(tool.cell(page, 1, 'Answers')).toBeFocused();
});

test('AC-18: a gap between ranges is named', async ({ page }) => {
  const text = 'How old are you?';
  await startSurvey(page, { text, answers: 'Under 18, 18-24, 30-64, 65+' });
  await expectCallout(
    page,
    'In question 1, nothing fits between 24 and 30. What would someone choose if their answer is 27?',
  );
  await expectStatus(page, 'Fix the ranges');
  await expectFound(page, [[1, text, 'Nothing fits between 24 and 30.']]);
});

test('AC-19, AC-20: ranges that fit together are fine, and need no way out', async ({
  page,
}) => {
  await startSurvey(
    page,
    {
      text: 'How old are you?',
      answers: 'Under 18, 18-34, 35-64, 65 or older',
    },
    {
      text: 'What do you spend in a year?',
      answers: 'Less than 1,000; 1,000 to 4,999; 5,000 or more',
    },
  );
  await expect(nothingFound(page)).toBeVisible();
  await expectReady(page);
});

test('AC-21, AC-22: a scale that leans is named, and an even one is fine', async ({
  page,
}) => {
  const text = 'How was the food?';
  await startSurvey(page, {
    text,
    kind: 'scale',
    answers: 'Excellent, Very good, Good, Poor',
  });
  await expectCallout(
    page,
    'Question 1 has 3 positive answers and 1 negative one. Can you give both sides the same number?',
  );
  await expectStatus(page, 'Even out the scale');
  await expectFound(page, [
    [1, text, 'The scale is uneven: 3 positive answers and 1 negative one.'],
  ]);
  await press(page, 'Go to question 1');
  await expect(tool.cell(page, 1, 'Answers')).toBeFocused();
  await type(page, 1, 'Answers', 'Very good, Good, Okay, Bad, Very bad');
  await expect(nothingFound(page)).toBeVisible();
  await expectReady(page);
});

test('AC-23, AC-24: a list needs a way out, and "Yes, No" does not', async ({
  page,
}) => {
  const text = 'How did you get here?';
  await startSurvey(page, { text, answers: 'Bike, Car, Bus' });
  await expectCallout(
    page,
    'What does someone choose in question 1 when none of the answers fit?',
  );
  await expectStatus(page, 'Add a way out');
  await expectFound(page, [[1, text, NO_WAY_OUT]]);
  await press(page, 'Go to question 1');
  await expect(tool.cell(page, 1, 'Answers')).toBeFocused();
  await type(page, 1, 'Answers', 'Bike, Car, Bus, Other');
  await expectReady(page);
  await type(page, 1, 'Answers', 'Yes, No');
  await expect(nothingFound(page)).toBeVisible();
  await expectReady(page);
});

test('AC-25, AC-26, AC-27: a line for each finding, until there is a reason', async ({
  page,
}) => {
  const both = 'How great is the price and quality?';
  const list = 'What did you buy?';
  await startSurvey(
    page,
    { ...GOOD, text: both },
    { text: list, answers: 'Bread, Cake' },
  );
  await expectFound(page, [
    [1, both, LEADS, TWO],
    [2, list, NO_WAY_OUT],
  ]);
  await expectCounts(page, ['2 questions', '2 to change', '0 kept']);

  await type(page, 1, 'Keep it because', '   ');
  await expectCounts(page, ['2 questions', '2 to change', '0 kept']);
  await expectStatus(page, "Don't give the answer away");
  await type(page, 1, 'Keep it because', REASON);
  await expectCounts(page, ['2 questions', '1 to change', '1 kept']);
  await expectStatus(page, 'Add a way out');
  await type(page, 2, 'Keep it because', REASON);
  await expectCounts(page, ['2 questions', '0 to change', '2 kept']);
  await expectReady(page);
  await expectFound(page, [
    [1, both, LEADS, TWO, `Kept: ${REASON}`],
    [2, list, NO_WAY_OUT, `Kept: ${REASON}`],
  ]);
});

test('AC-28: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  const notAi = whatWasFound(page).getByText(NOT_AI, { exact: true });
  await startSurvey(page, { ...GOOD, text: '   ' });
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(whatWasFound(page)).toHaveCount(0);

  await type(page, 1, 'Question', GOOD.text);
  await expect(nothingFound(page)).toBeVisible();
  await expect(notAi).toBeVisible();
  await expectCounts(page, ['1 question', '0 to change', '0 kept']);
  await expectReady(page);

  await type(page, 1, 'Answers', 'Bike, Car');
  await expectFound(page, [[1, GOOD.text, NO_WAY_OUT]]);
  await expect(nothingFound(page)).toHaveCount(0);
  await expect(notAi).toBeVisible();
});

test('AC-29: the survey shows as people will see it, and is copied', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const survey = page.getByRole('region', { name: 'How people will see it' });
  await startSurvey(page, { text: '  ' });
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(survey).toHaveCount(0);

  await startSurvey(
    page,
    GOOD,
    {
      text: 'What did you buy?',
      kind: 'several',
      answers: 'Bread, white; Cake; None',
    },
    { text: 'Why?', kind: 'words' },
  );
  await expect(survey).toContainText(
    /How did you get here\?.*Bike.*Car.*Other.*What did you buy\?.*Choose all that apply\..*Bread, white.*Cake.*None.*Why\?.*Answer in your own words\./s,
  );
  expect((await copied(page, 'Copy survey')).trimEnd())
    .toBe(`1. How did you get here?
   - Bike
   - Car
   - Other

2. What did you buy?
   Choose all that apply.
   - Bread, white
   - Cake
   - None

3. Why?
   Answer in your own words.`);
});

test('AC-31: a refresh keeps the work and the open survey', ({ page }) =>
  check.refresh(page));

test('AC-32: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-33: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-34: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-35: a ready survey is copied as Markdown', ({ page }) =>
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

test('AC-49: Undo of an import goes away once an imported survey is changed', ({
  page,
}) => check.undoGone(page));

test('AC-50: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-51: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-52: the instructions pasted into Import give one ready survey', ({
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

test('AC-57: a survey is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-58: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-59: the samples show every status', ({ page }) => check.samples(page));

test('AC-60: changing a sample leaves my own surveys alone', ({ page }) =>
  check.ownApart(page));

test('AC-56: the kind can be chosen by keyboard', async ({ page }) => {
  await startSurvey(page, { text: 'What did you buy?', answers: 'Bread' });
  await kind(page, 1).focus();
  await typeChoice(page, 'In their own words');
  await page.keyboard.press('Tab');
  await expect(kind(page, 1).locator('option:checked')).toHaveText(
    'In their own words',
  );
  await expectReady(page);
});

test('AC-58: long words in what was found and in the survey do not widen the page', async ({
  page,
}) => {
  await startSurvey(page, {
    // 10 + 290 = 300.
    text: `How great ${'x'.repeat(290)}`,
    // 499 + 2 + 499 = 1000.
    answers: `${'y'.repeat(499)}, ${'z'.repeat(499)}`,
    keep: 'x'.repeat(200),
  });
  await expect(whatWasFound(page)).toContainText(`Kept: ${'x'.repeat(200)}`);
  await expect(
    page.getByRole('region', { name: 'How people will see it' }),
  ).toContainText('z'.repeat(499));
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

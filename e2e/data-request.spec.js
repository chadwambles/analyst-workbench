import { sheet } from '../src/tools/data-request/logic.js';
import { callout, copied, field, press, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/data-request.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Late deliveries in Ohio

- **Who is asking:** Support lead
- **What you will decide:** Whether to add a second delivery company
- **Who decides:** Operations manager
- **Answers needed by:** June 1, 2027
- **What you already have:** The monthly report, but it doesn't say why orders were late

| Question | Which part of the data | Keep it because | Found |
| --- | --- | --- | --- |
| How many orders arrived late each week? | Orders in Ohio, January to April |  |  |
| Which delivery company handled the late orders? | The same orders |  |  |
`;

const tool = toolFor(sheet, {
  id: 'data-request',
  titleLabel: 'Name of the request',
  status: 'Add a question',
  statuses: [
    'Add a question',
    'Write every question',
    'Ask a question',
    'Narrow it down',
    'Split the question',
    'Remove the duplicate',
    'Name the decision',
    'Say who decides',
    'Say by when',
    'Say what you have',
    'Ready',
  ],
  table: 'questions',
  label: 'Question',
  other: { part: 'part', value: 'Orders in Ohio' },
  good: { title: 'Late deliveries in Ohio', text: GOOD },
  csv: {
    name: 'data-requests.csv',
    header:
      'request,who is asking,what you will decide,who decides,answers needed by,what you already have,why there is no decision,row,question,which part of the data,keep it because,found,missing,request number',
    items: [
      {
        title: 'Shop',
        asker: 'Support lead',
        decision: 'Whether to add a van',
        decider: 'Owner',
        by: 'June 1',
        have: 'Nothing yet',
        rows: [
          { text: 'Sales by region', part: 'Orders, all of them' },
          { text: 'Which day is slow?', part: '007' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,,Add a question,1',
      `Shop,Support lead,Whether to add a van,Owner,'June 1,Nothing yet,,1,Sales by region,"Orders, all of them",,Asks for data,Ask a question,2`,
      `Shop,Support lead,Whether to add a van,Owner,'June 1,Nothing yet,,2,Which day is slow?,'007,,,Ask a question,2`,
    ],
  },
  skill: 'write-data-request',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never make up a question, a decision or a day',
    'what I want to know',
    'what I will decide',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Late deliveries in Ohio', detail: '2 questions.' },
  stops: [
    'Who is asking',
    'What you will decide',
    'Who decides',
    'Answers needed by',
    'What you already have',
    'Why there is no decision',
    ...[1, 2].flatMap((number) => [
      `Question, question ${number}`,
      `Which part of the data, question ${number}`,
      `Keep it because, question ${number}`,
      `Delete question ${number}`,
    ]),
    'Add a question',
    'Add several at once',
    'What was found',
    'The request',
    'Copy request',
  ],
  heading: 'What do you want to know?',
  text: 'Write your questions before anyone pulls data. The tool flags requests for "all the data", asks what you will decide with the answers, and gives you a request to send.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first request is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new request goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted request comes back in its place', ({ page }) =>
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

test('AC-10: a request with 50 questions is full, and says so', ({ page }) =>
  check.full(page));

const NOT_AI = `This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".`;
const NOTHING =
  'Nothing found in the wording. Ask yourself what you would do with each answer.';
const REASON = 'The auditor asks for the full table';
const ASKS_DATA = 'Asks for data. What do you want to know from it?';
const ASKS_ALL =
  'Asks for everything: "all the data". What is the least data that would answer it?';
const ASKS_TWO = 'Looks like two questions. Ask them one at a time.';
const LATE = { text: 'How many orders arrived late?' };
const WHICH = { text: 'Which company brought them?' };
const DONE = {
  decision: 'Whether to add a second delivery company',
  decider: 'Operations manager',
  by: 'June 1, 2027',
  have: 'The monthly report',
};

// A request with these questions, complete apart from the fields given.
const startRequest = (page, rows, fields = {}) =>
  tool.start(page, [{ title: 'Mine', ...DONE, ...fields, rows }]);
async function settle(box, text) {
  await box.fill(text);
  await box.press('Tab');
}
const type = (page, number, label, text) =>
  settle(tool.cell(page, number, label), text);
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

const theRequest = (page) =>
  page.getByRole('region', { name: 'The request', exact: true });
const questionsToSend = (page) => theRequest(page).locator('ol > li');
const allowCopying = (page) =>
  page.context().grantPermissions(['clipboard-read', 'clipboard-write']);

test('AC-11: a question with only spaces has no text', async ({ page }) => {
  await startRequest(page, [LATE, { text: '   ' }]);
  await expectCallout(
    page,
    'Question 2 has no text. What do you want to know?',
  );
  await expectStatus(page, 'Write every question');
  await press(page, 'Go to question 2');
  await expect(tool.cell(page, 2)).toBeFocused();
});

test('AC-12: a subject is a request for data, and a question is not', async ({
  page,
}) => {
  await startRequest(page, [LATE, { text: 'Sales by region' }]);
  await expectCallout(
    page,
    'Question 2 asks for data. What do you want to know from it?',
  );
  await expectStatus(page, 'Ask a question');
  await press(page, 'Go to question 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'Question', 'How many sales did each region have');
  await expectReady(page);
});

test('AC-13: "Can you send me" is a request for data, also with a question mark', async ({
  page,
}) => {
  await startRequest(page, [{ text: 'Can you send me the orders?' }]);
  await expectStatus(page, 'Ask a question');
  await type(page, 1, 'Question', 'Can you send me the orders');
  await expectStatus(page, 'Ask a question');
});

test('AC-14: "I want to know if" is a question, and "Know the weekends" is not', async ({
  page,
}) => {
  await startRequest(page, [{ text: 'I want to know if weekends are slower' }]);
  await expectReady(page);
  await type(page, 1, 'Question', 'Know the weekends');
  await expectStatus(page, 'Ask a question');
});

test('AC-15: "all the data" is named, in either column', async ({ page }) => {
  const message =
    'Question 1 says "all the data". What is the least data that would answer it?';
  await startRequest(page, [{ text: 'What is in all the data?' }]);
  await expectCallout(page, message);
  await expectStatus(page, 'Narrow it down');
  await press(page, 'Go to question 1');
  await expect(tool.cell(page, 1)).toBeFocused();

  await type(page, 1, 'Question', LATE.text);
  await expect(callout(page)).toHaveCount(0);
  await type(page, 1, 'Which part of the data', 'all the data');
  await expectCallout(page, message);
  await expectStatus(page, 'Narrow it down');
  await press(page, 'Go to question 1');
  await expect(tool.cell(page, 1, 'Which part of the data')).toBeFocused();
});

test('AC-16: two questions in one are found, and two things in one question are not', async ({
  page,
}) => {
  const text = 'How many were late and why?';
  await startRequest(page, [{ text }]);
  await expectCallout(
    page,
    'Question 1 looks like two questions in one. Can you split it?',
  );
  await expectFound(page, [[1, text, ASKS_TWO]]);
  await expectStatus(page, 'Split the question');
  await type(page, 1, 'Question', 'How many orders and returns were there?');
  await expectReady(page);
});

test('AC-17: the same question in other letters is a duplicate', async ({
  page,
}) => {
  await startRequest(page, [
    LATE,
    WHICH,
    { text: 'how many ORDERS arrived late?' },
  ]);
  await expectCallout(page, 'Questions 1 and 3 are the same. Which one stays?');
  await expectStatus(page, 'Remove the duplicate');
  await press(page, 'Go to question 3');
  await expect(tool.cell(page, 3)).toBeFocused();
});

test('AC-18: with a reason a finding no longer counts, and still shows', async ({
  page,
}) => {
  const text = 'Sales by region';
  await startRequest(page, [{ text }]);
  await expectCounts(page, ['1 question', '1 to change']);
  await type(page, 1, 'Keep it because', '   ');
  await expectCounts(page, ['1 question', '1 to change']);
  await type(page, 1, 'Keep it because', REASON);
  await expectCounts(page, ['1 question', '0 to change']);
  await expectFound(page, [[1, text, ASKS_DATA, `Kept: ${REASON}`]]);
  await expectReady(page);
});

test('AC-19: there has to be a decision, and "Nice to know" is none', async ({
  page,
}) => {
  await startRequest(page, [LATE], { decision: '' });
  const decision = field(page, 'What you will decide');
  await expectCallout(page, 'What will you decide with the answers?');
  await expectStatus(page, 'Name the decision');
  await press(page, 'Go to the decision');
  await expect(decision).toBeFocused();
  await settle(decision, 'Nice to know');
  await expectCallout(
    page,
    'The decision says "Nice to know". What will you do differently once you know?',
  );
  await expectStatus(page, 'Name the decision');
  await press(page, 'Go to the decision');
  await expect(decision).toBeFocused();
  await settle(decision, DONE.decision);
  await expectReady(page);
});

test('AC-20: with a reason for no decision, only the day is still asked for', async ({
  page,
}) => {
  await startRequest(page, [LATE], { decision: '', decider: '', by: '' });
  await expectStatus(page, 'Name the decision');
  await settle(
    field(page, 'Why there is no decision'),
    'The state asks for this number every year',
  );
  await expectCallout(page, 'What day do you need the answers by?');
  await expectStatus(page, 'Say by when');
  await settle(field(page, 'Answers needed by'), 'June 1');
  await expectReady(page);
});

test('AC-21: a decision needs somebody who decides', async ({ page }) => {
  await startRequest(page, [LATE], { decider: '' });
  await expectCallout(page, 'Who makes this decision?');
  await expectStatus(page, 'Say who decides');
  await press(page, 'Go to who decides');
  await expect(field(page, 'Who decides')).toBeFocused();
  await settle(field(page, 'Who decides'), DONE.decider);
  await expectReady(page);
});

test('AC-22: "ASAP" is not a day, and "June 1" is', async ({ page }) => {
  await startRequest(page, [LATE], { by: 'ASAP' });
  await expectCallout(
    page,
    '"ASAP" is not a date. What day do you need the answers by?',
  );
  await expectStatus(page, 'Say by when');
  await press(page, 'Go to the day');
  await expect(field(page, 'Answers needed by')).toBeFocused();
  await settle(field(page, 'Answers needed by'), 'June 1');
  await expectReady(page);
});

test('AC-23: what is there already has to be said, also when it is nothing', async ({
  page,
}) => {
  await startRequest(page, [LATE], { have: '' });
  await expectCallout(
    page,
    'What do you already have, such as a report or an older export? If you have nothing, write "Nothing yet".',
  );
  await expectStatus(page, 'Say what you have');
  await press(page, 'Go to what you have');
  await expect(field(page, 'What you already have')).toBeFocused();
  await settle(field(page, 'What you already have'), 'Nothing yet');
  await expectReady(page);
});

test('AC-24: each finding has a line of its own, in order', async ({
  page,
}) => {
  const text = 'Can you send me all the data?';
  await startRequest(page, [LATE, { text }]);
  await expectFound(page, [[2, text, ASKS_DATA, ASKS_ALL]]);
});

test('AC-25: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  const part = whatWasFound(page);
  await startRequest(page, [{ text: '   ' }]);
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(part).toHaveCount(0);

  await type(page, 1, 'Question', LATE.text);
  await expect(part.getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();

  await type(page, 1, 'Question', 'Sales by region');
  await expectFound(page, [[1, 'Sales by region', ASKS_DATA]]);
  await expect(part.getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();
});

test('AC-26: the request has its parts in order, and is copied as text', async ({
  page,
}) => {
  await allowCopying(page);
  await startRequest(
    page,
    [{ ...LATE, part: 'orders in Ohio, January to April' }, WHICH],
    { asker: 'Support lead' },
  );
  const first =
    'How many orders arrived late? Data needed: orders in Ohio, January to April.';
  await expect(questionsToSend(page)).toHaveText([first, WHICH.text]);
  await expect(theRequest(page)).toContainText(
    /Mine.*What we want to know.*What we will decide.*Whether to add a second delivery company.*Who decides.*Operations manager.*Answers needed by.*June 1, 2027.*What we already have.*The monthly report.*Who is asking.*Support lead/s,
  );
  expect((await copied(page, 'Copy request')).trimEnd().split('\n')).toEqual([
    'Mine',
    '',
    'What we want to know',
    `1. ${first}`,
    `2. ${WHICH.text}`,
    '',
    'What we will decide: Whether to add a second delivery company',
    'Who decides: Operations manager',
    'Answers needed by: June 1, 2027',
    'What we already have: The monthly report',
    'Who is asking: Support lead',
  ]);
});

test('AC-27: what is empty is not in the request, and neither are reasons to keep', async ({
  page,
}) => {
  await allowCopying(page);
  await tool.start(page, [{ title: 'Mine', rows: [{ text: '  ' }] }]);
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(theRequest(page)).toHaveCount(0);

  await type(page, 1, 'Question', 'Sales by region');
  await type(page, 1, 'Keep it because', REASON);
  await expect(questionsToSend(page)).toHaveText(['Sales by region.']);
  for (const words of [
    'Look at',
    'What we will decide',
    'Who decides',
    'Answers needed by',
    'What we already have',
    'Who is asking',
    REASON,
  ]) {
    await expect(theRequest(page)).not.toContainText(words);
  }
  expect((await copied(page, 'Copy request')).trimEnd().split('\n')).toEqual([
    'Mine',
    '',
    'What we want to know',
    '1. Sales by region.',
  ]);
});

test('AC-28: the reason for no decision is in the request, and not who decides', async ({
  page,
}) => {
  await startRequest(page, [LATE], { decision: '' });
  await expect(theRequest(page)).not.toContainText('No decision');
  await settle(field(page, 'Why there is no decision'), 'The state asks');
  await expect(theRequest(page)).toContainText('No decision: The state asks');
  await expect(theRequest(page)).not.toContainText('Who decides');
  await expect(theRequest(page)).not.toContainText(DONE.decider);
});

test('AC-29: a complete request is ready, with nothing to change', async ({
  page,
}) => {
  await startRequest(page, [LATE, { text: '' }]);
  await expectCounts(page, ['2 questions', '1 to change']);
  await type(page, 2, 'Question', WHICH.text);
  await expectCounts(page, ['2 questions', '0 to change']);
  await expectReady(page);
});

test('AC-30: a refresh keeps the work and the open request', ({ page }) =>
  check.refresh(page));

test('AC-31: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-32: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-33: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-34: a ready request is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-35: the CSV has a row for each question', ({ page }) =>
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

test('AC-48: Undo of an import goes away once an imported request is changed', ({
  page,
}) => check.undoGone(page));

test('AC-49: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-50: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-51: the instructions pasted into Import give one ready request', ({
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

test('AC-56: a request is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-57: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-58: the samples show every status', ({ page }) => check.samples(page));

test('AC-59: changing a sample leaves my own requests alone', ({ page }) =>
  check.ownApart(page));

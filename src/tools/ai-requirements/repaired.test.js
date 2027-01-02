// What ai-checker and reviewer found after the tool was built (87.6).
import { describe, expect, test } from 'vitest';
import { csvRows } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { findingsIn } from './findings.js';
import { canBeKept, findingsOf, nextStep, sheet } from './logic.js';
import {
  openQuestionsOf,
  requirementsOf,
  requirementsText,
} from './requirements.js';
import { withOneText, withRisk } from './risks.js';

const withTopic = (topic, parts) => ({
  ...createItem(sheet, 'i1', '2027-01-01T00:00:00.000Z'),
  topics: [
    newRow(sheet, 'topics', 't1', {
      topic,
      needed: 'yes',
      who: 'Support team',
      ...parts,
    }),
  ],
});
const found = (topic, parts) =>
  findingsOf(withTopic(topic, parts)).map(({ nr }) => nr);

describe('R8, 5: what the AI does without a limit', () => {
  test.each([
    "It can delete customer accounts, and this can't be undone. Started in 2026.",
    'It refunds any amount. 24 hours a day.',
    'It sends emails to customers on its own.',
    'It pays invoices. Not for new suppliers.',
    'It cancels a booking when the owner asks.',
    'It transfers money between accounts.',
    'It stores the answer, removes old records and blocks a user.',
    'It deletes old files, one after the other.',
    'It can give refunds',
    'It sends a message without asking.',
    'Refunds are paid automatically.',
    'It sends a confirmation to the customer.',
  ])('is found in "%s"', (what) => {
    expect(found('alone', { what })).toEqual([5]);
  });
  test.each([
    'It drafts a reply. An agent has to click Send.',
    'Sends the refund request to a colleague, who decides.',
    'A colleague approves each refund.',
    'It publishes the text after an editor has released it.',
    'It sorts the results in order of price.',
    'It may change the order of the list on the screen.',
    'It reads order updates and summarises them.',
    "It can't change, send or delete anything.",
    'Refunds up to 20 euro, at most ten a day.',
    'It sends ten emails a day.',
    'Above 50 euro it asks a colleague.',
    'It gives the status of an order.',
    'It searches orders and shows their status.',
    'It can read customer orders.',
    'It can look up orders.',
  ])('is not found in "%s"', (what) => {
    expect(found('alone', { what })).toEqual([]);
  });
});

describe('R8, 1: a promise without a number', () => {
  test.each([
    'Answers need to be correct.',
    'Accuracy must be high.',
    'The chatbot responds quickly.',
    'The bot must be accurate, 2 testers look at it.',
    'The answer must be accurate. We launch on 3 March 2027.',
  ])('is found in "%s"', (what) => {
    expect(found('good', { what })).toEqual([1]);
  });
  test.each([
    'The colleague checks whether the amount is correct before it is booked.',
    'A supervisor decides which answer is correct',
    'Support marks the correct answer, and it goes in the FAQ.',
    'The clerk confirms that the code is correct.',
    'The manual is always correct, because the plant updates it.',
    'The price list is correct on the day it is loaded.',
    'The old search is good enough for a day.',
    'We keep it on as long as the score is good.',
  ])('is not found in "%s"', (what) => {
    expect(found('wrong', { what })).toEqual([]);
  });
  test('a share in words under the measure is a number', () => {
    const parts = { what: 'It must be accurate', test: '200 questions' };
    expect(found('good', { ...parts, measure: 'We measure in 2027' })).toEqual([
      1,
    ]);
    expect(
      found('good', { ...parts, measure: 'At least ninety percent' }),
    ).toEqual([]);
  });
});

describe('R8, 3: a promise that it is never wrong', () => {
  test.each([
    '100% accurate for invoices.',
    'It must be 100% correct.',
    'The output is error-free.',
    'Error free answers.',
    'The answers should always be right.',
    'The answer must always be correct.',
    'The AI always gives the right answer.',
    "It doesn't make mistakes.",
    'It never makes mistakes',
    'Zero errors allowed.',
  ])('is found alone in "%s"', (what) => {
    expect(found('good', { what })).toEqual([3]);
  });
  test.each([
    'The backup server is never wrong about the time.',
    "We can't promise 100% accurate answers, so each one has a source.",
  ])('is not found in "%s"', (what) => {
    expect(found('down', { what })).toEqual([]);
  });
});

describe('R8, 2, 4 and 6', () => {
  test('staff that will spot it is no plan either', () => {
    expect(found('wrong', { what: 'Staff will spot errors quickly.' })).toEqual(
      [2],
    );
  });
  test.each([
    ['wrong', 'People will tell us through the form under the answer.'],
    ['wrong', 'Customers can check their order in their account.'],
    ['kept', 'People can check what we keep on the privacy page.'],
    ['person', 'Customers can check who they talk to.'],
  ])('2 is not found at "%s" in "%s"', (topic, what) => {
    expect(found(topic, { what })).toEqual([]);
  });
  test.each(['To be confirmed', 'us', 'The chatbot', 'everyone', 'The user'])(
    '"%s" is nobody who takes over',
    (who) => {
      expect(found('person', { what: 'It can be switched off', who })).toEqual([
        4,
      ]);
    },
  );
  test.each([
    ['Ninety percent correct', ''],
    ['95% right', 'Later'],
    ['95% right', 'We will see'],
  ])('6 is found in "%s" with the test "%s"', (what, tested) => {
    expect(found('good', { what, test: tested })).toEqual([6]);
  });
  test.each([
    '95% right on 200 questions, judged by two people.',
    "30% of our users don't speak English, so we test in Turkish too.",
    'A discount of more than 10% is the worst mistake it can make.',
    'It has to work for 100% of our languages.',
  ])('6 is not found in "%s"', (what) => {
    expect(found('good', { what })).toEqual([]);
  });
});

test('R8: on "A person takes over", only 4 can not be kept', () => {
  const promise = withTopic('person', { what: 'The answers must be correct' });
  expect(canBeKept(promise, promise.topics[0])).toBe(true);
  const nobody = withTopic('person', { what: 'Switch it off', who: '' });
  expect(canBeKept(nobody, nobody.topics[0])).toBe(false);
});

test('the CSV says what was found, and has the numbers of the page', () => {
  const item = {
    ...withTopic('alone', { what: 'It can refund customers' }),
    risks: [
      newRow(sheet, 'risks', 'r1', {
        risk: 'LLM03:2026',
        applies: 'yes',
        what: 'We thought about it',
      }),
      newRow(sheet, 'risks', 'r2', {
        risk: 'LLM06:2026',
        applies: 'yes',
        what: 'A limit on the bill',
      }),
    ],
  };
  const rows = csvRows(sheet, { features: [item], selectedId: null });
  expect(rows.map(({ number }) => number)).toEqual(['AI-1', '', 'AI-2']);
  expect(rows[0].found).toContain('Up to which amount');
});

test('R10: risks are in the order of the page, and open topics are named', () => {
  let item = withTopic('down', { what: '' });
  item = withRisk(item, 'LLM06:2026', 'applies', 'yes', 'r1');
  item = withRisk(item, 'LLM02:2026', 'applies', 'yes', 'r2');
  item = withRisk(item, 'LLM06:2026', 'what', 'A limit', 'r3');
  item = withRisk(item, 'LLM02:2026', 'what', 'No names', 'r4');
  expect(requirementsOf(item).map(({ text }) => text.slice(0, 5))).toEqual([
    'LLM02',
    'LLM06',
  ]);
  expect(openQuestionsOf(item)).toEqual([
    'It is down: nothing is written down yet. How does the work go on without it?',
  ]);
});

test('R9: another answer to a risk takes its text along', () => {
  const row = { applies: 'no', what: 'No names in it', why: '' };
  const no = withOneText(row);
  expect(no).toEqual({ applies: 'no', what: '', why: 'No names in it' });
  expect(withOneText({ ...no, applies: 'yes' })).toEqual({
    applies: 'yes',
    what: 'No names in it',
    why: '',
  });
});

test('R3: without room for the topics, the button goes to one to delete', () => {
  const own = { needed: 'yes', what: 'Something', who: '' };
  const item = {
    ...withTopic('own', own),
    does: 'Answers',
    who: 'Customers',
    topics: Array.from({ length: 30 }, (_, index) =>
      newRow(sheet, 'topics', `t${index}`, {
        topic: 'own',
        name: 'Mine',
        ...own,
      }),
    ),
  };
  expect(nextStep(item)).toMatchObject({
    action: 'Go to the last topic',
    goTo: { row: 't29' },
  });
});

test('words that count nothing are found where a number is asked for', () => {
  const said = (topic, what) =>
    findingsIn({
      topics: [
        {
          id: 'a',
          topic,
          name: '',
          needed: 'yes',
          what,
          measure: '',
          test: '',
          who: '',
          why: '',
        },
      ],
    }).map(({ words }) => words);
  expect(said('slow', 'It shows a message quickly.')).toEqual([
    'Within how many seconds?',
  ]);
  expect(said('good', 'It must be right almost always.')).toEqual([
    'How often, and how do you measure it?',
  ]);
  expect(said('slow', 'After 3 seconds it quickly shows the form')).toEqual([]);
  expect(said('wrong', 'A colleague usually reads it first')).toEqual([]);
});

test('the copied list says what the feature is', () => {
  const text = requirementsText({
    title: 'Returns',
    does: 'Answers questions',
    who: 'Customers',
    material: '',
    owner: '',
    topics: [],
    risks: [],
  });
  expect(text).toBe(
    'Returns\n\nWhat it does: Answers questions.\nFor whom: Customers.',
  );
});

test('a promise that leaves room for mistakes is not "never wrong"', () => {
  const nrs = (topic, what) =>
    findingsIn({
      topics: [
        {
          id: 'a',
          topic,
          name: '',
          needed: 'yes',
          what,
          measure: '',
          test: 'On 200 questions',
          who: '',
          why: '',
        },
      ],
    }).map(({ nr }) => nr);
  expect(nrs('good', 'The answers must be almost always right')).toEqual([1]);
  expect(nrs('good', 'The answers are nearly always correct')).toEqual([1]);
  expect(nrs('wrong', 'The AI is almost always right')).toEqual([]);
  expect(nrs('good', 'The AI is almost never wrong')).toEqual([]);
  expect(nrs('good', 'Less than 100% accurate is fine')).toEqual([]);
  expect(nrs('wrong', 'The AI is always accurate in 95% of cases')).toEqual([]);
  expect(nrs('wrong', 'The AI is always accurate in 100% of cases')).toEqual([
    3,
  ]);
  expect(nrs('good', 'It is almost always right and never wrong')).toEqual([3]);
});

test('topics without a name are not the same topic', () => {
  const own = (id, name) => ({ id, topic: 'own', name });
  const about = (topics) => sheet.about({ topics, risks: [] });
  expect(about([own('a', ''), own('b', ' ')])).toBe('');
  expect(about([own('a', 'Jokes'), own('b', 'jokes')])).toContain(
    'is there more than once',
  );
});

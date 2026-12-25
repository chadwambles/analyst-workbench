import { describe, expect, test } from 'vitest';
import { newRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet } from './logic.js';
import { MUSEUM, surveyOf } from './testSurvey.js';

const GOOD = { text: 'How did you get here?', answers: 'Bike, Car, Other' };
const LEADS = { ...GOOD, text: 'How great was your visit?' };
const TWO = { ...GOOD, text: 'How do you rate the price and quality?' };
const OVERLAP = { text: 'How old are you?', answers: '18-25, 25-34' };
const LEANS = {
  text: 'How was the food?',
  kind: 'scale',
  answers: 'Excellent, Very good, Good, Poor',
};
const NO_WAY_OUT = { text: 'What did you buy?', answers: 'Bread, Cake' };
const REASON = 'Everyone we ask has ordered before';

const statusOf = (...rows) => sheet.status(surveyOf(rows));
const nextOf = (...rows) => nextStep(surveyOf(rows));

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'surveys',
    item: 'survey',
    items: 'surveys',
    untitled: 'Untitled survey',
    column: 'survey',
    ready: 'Ready',
    tables: {
      questions: {
        item: 'question',
        items: 'questions',
        limit: 60,
        parts: {
          text: { name: 'question', limit: 300 },
          kind: {
            name: 'kind',
            choices: {
              one: 'Choose one',
              several: 'Choose all that apply',
              scale: 'Scale',
              words: 'In their own words',
            },
          },
          answers: { name: 'answers', limit: 1000 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['questions']);
});

test('R7: a new question is "Choose one"', () => {
  expect(newRow(sheet, 'questions', 'q1')).toEqual({
    id: 'q1',
    text: '',
    kind: 'one',
    answers: '',
    keep: '',
  });
});

describe('R1 and R3: the status and the callout', () => {
  test('a survey without questions asks for one', () => {
    expect(statusOf()).toBe('Add a question');
    expect(nextOf()).toEqual({
      message: 'What do you want to know?',
      action: 'Add a question',
      goTo: 'questions',
    });
  });

  test.each([
    [
      'no text',
      { ...GOOD, text: ' \n ' },
      'Write every question',
      'Question 2 has no text. What do you want to ask?',
      'text',
    ],
    [
      'AC-11: one answer',
      { ...NO_WAY_OUT, answers: 'Bread' },
      'Add the answers',
      'What answers can people choose from in question 2? It needs at least two.',
      'answers',
    ],
    [
      'the same answer twice',
      { text: 'How often?', answers: 'Often, Other, Often' },
      'Remove the duplicate',
      'Question 2 has the answer "Often" twice. Which one stays?',
      'answers',
    ],
    [
      'AC-14: it leads',
      LEADS,
      "Don't give the answer away",
      'Question 2 gives the answer away with "how great". How would you ask it if you didn\'t know?',
      'text',
    ],
    [
      'AC-16: it asks two things',
      TWO,
      'Split the question',
      'Question 2 asks two things. What does someone say if their answer is different for each one?',
      'text',
    ],
    [
      'AC-17: ranges that overlap',
      { ...OVERLAP, answers: '18-25, 25-34, 35 or older' },
      'Fix the ranges',
      'In question 2, 25 fits in both "18-25" and "25-34". Which one should it go in?',
      'answers',
    ],
    [
      'AC-18: a gap',
      { ...OVERLAP, answers: 'Under 18, 18-24, 30-64, 65+' },
      'Fix the ranges',
      'In question 2, nothing fits between 24 and 30. What would someone choose if their answer is 27?',
      'answers',
    ],
    [
      'AC-21: a scale that leans',
      LEANS,
      'Even out the scale',
      'Question 2 has 3 positive answers and 1 negative one. Can you give both sides the same number?',
      'answers',
    ],
    [
      'AC-23: no way out',
      NO_WAY_OUT,
      'Add a way out',
      'What does someone choose in question 2 when none of the answers fit?',
      'answers',
    ],
  ])('%s', (_, question, status, message, part) => {
    expect(statusOf(GOOD, question)).toBe(status);
    expect(nextOf(GOOD, question)).toEqual({
      message,
      action: 'Go to question 2',
      goTo: { row: 'q2', part },
    });
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      GOOD,
      NO_WAY_OUT,
      LEANS,
      OVERLAP,
      TWO,
      LEADS,
      GOOD,
      { ...GOOD, text: 'Why?', answers: 'Bike' },
      { ...GOOD, text: '' },
    ];
    // Each time the last one is taken out.
    const statuses = rows.map((_, index) =>
      statusOf(...rows.slice(0, rows.length - index)),
    );
    expect(statuses).toEqual([
      'Write every question',
      'Add the answers',
      'Remove the duplicate',
      "Don't give the answer away",
      'Split the question',
      'Fix the ranges',
      'Even out the scale',
      'Add a way out',
      'Ready',
    ]);
  });

  test('within a status, the first question with the problem counts', () => {
    expect(
      nextOf(GOOD, NO_WAY_OUT, { ...NO_WAY_OUT, text: 'What else?' }).goTo.row,
    ).toBe('q2');
  });

  test('AC-28: a complete survey is ready, without a callout', () => {
    expect(sheet.status(MUSEUM)).toBe('Ready');
    expect(nextStep(MUSEUM)).toBeNull();
  });
});

describe('the answers a question needs', () => {
  test.each(['one', 'several', 'scale'])(
    'AC-11: the kind "%s" needs two',
    (kind) => {
      for (const answers of ['', '   ', ' , , ', 'Yes', 'Yes, ', 'Yes, on;']) {
        expect(statusOf({ text: 'Why?', kind, answers })).toBe(
          'Add the answers',
        );
      }
      expect(statusOf({ text: 'Why?', kind, answers: 'Yes, No' })).toBe(
        'Ready',
      );
    },
  );

  test.each(['', 'Yes', 'Yes, Yes', '18-25, 25-34', 'Good, Very good'])(
    'AC-11: in their own words needs none, and %j changes nothing',
    (answers) => {
      expect(statusOf({ text: 'Why?', kind: 'words', answers })).toBe('Ready');
    },
  );
});

describe('the same twice', () => {
  test('AC-13: the same answer in another letter case', () => {
    const question = { ...GOOD, answers: 'Often, often' };
    expect(statusOf(question)).toBe('Remove the duplicate');
    // The spec does not say which of the two is named.
    expect(nextOf(question).message).toMatch(
      /^Question 1 has the answer "often" twice\. Which one stays\?$/i,
    );
  });

  test('a reason does not stand in for the same answer twice', () => {
    expect(statusOf({ ...GOOD, answers: 'Often, often', keep: REASON })).toBe(
      'Remove the duplicate',
    );
  });

  const again = { ...GOOD, text: ' how DID  you get here? ' };

  test('AC-13: the same question in another letter case and with other spaces', () => {
    const rows = [GOOD, MUSEUM.questions[1], MUSEUM.questions[4], again];
    expect(statusOf(...rows)).toBe('Remove the duplicate');
    expect(nextOf(...rows)).toEqual({
      message: 'Questions 1 and 4 are the same. Which one stays?',
      action: 'Go to question 4',
      goTo: { row: 'q4', part: 'text' },
    });
  });

  test('AC-13: only a reason beside the second one closes it', () => {
    const kept = { ...again, keep: 'Before and after' };
    expect(statusOf(GOOD, kept)).toBe('Ready');
    expect(statusOf(GOOD, { ...again, keep: '  ' })).toBe(
      'Remove the duplicate',
    );
    expect(statusOf({ ...GOOD, keep: 'Before and after' }, again)).toBe(
      'Remove the duplicate',
    );
    // A third one needs a reason of its own.
    expect(statusOf(GOOD, kept, again)).toBe('Remove the duplicate');
  });

  test('questions come before answers', () => {
    expect(
      nextOf({ text: 'Why?', answers: 'Often, Often' }, GOOD, GOOD).message,
    ).toBe('Questions 2 and 3 are the same. Which one stays?');
  });

  test('the same answers under two questions are fine', () => {
    expect(statusOf(GOOD, { ...GOOD, text: 'How do you go home?' })).toBe(
      'Ready',
    );
  });
});

describe('R14: a reason to keep it', () => {
  test.each([
    ["Don't give the answer away", LEADS],
    ['Split the question', TWO],
    ['Fix the ranges', OVERLAP],
    ['Even out the scale', LEANS],
    ['Add a way out', NO_WAY_OUT],
  ])('AC-25, AC-26: it closes "%s", and spaces do not', (status, question) => {
    expect(statusOf(question)).toBe(status);
    expect(statusOf({ ...question, keep: '  ' })).toBe(status);
    expect(statusOf({ ...question, keep: REASON })).toBe('Ready');
  });

  test('one reason closes everything in its question, and nothing in another', () => {
    const both = { text: 'How great is the price and quality?', keep: REASON };
    expect(statusOf({ ...both, answers: 'High, Low' })).toBe('Ready');
    expect(nextOf({ ...both, answers: 'High, Low' }, NO_WAY_OUT).goTo.row).toBe(
      'q2',
    );
  });

  test('it does not stand in for a text or for answers', () => {
    expect(statusOf({ ...GOOD, text: '', keep: REASON })).toBe(
      'Write every question',
    );
    expect(statusOf({ ...GOOD, answers: 'Bike', keep: REASON })).toBe(
      'Add the answers',
    );
  });
});

describe('R4: the counts', () => {
  const words = (...rows) =>
    counts(surveyOf(rows)).map((one) => `${one.count} ${one.words}`);

  test('zero is still shown', () => {
    expect(words()).toEqual(['0 questions', '0 to change', '0 kept']);
  });

  test('one is "1 question"', () => {
    expect(words(GOOD)).toEqual(['1 question', '0 to change', '0 kept']);
  });

  test('questions count, not findings, and a reason needs a finding', () => {
    expect(
      words(
        // Leads, asks two things and has no way out.
        { text: 'How great is the price and quality?', answers: 'Yes, Sure' },
        OVERLAP,
        { ...LEANS, keep: '  ' },
        { ...NO_WAY_OUT, keep: REASON },
        { ...GOOD, keep: REASON },
        {},
      ),
      // To change are 1, 2, 3 and the empty one. Kept is 4.
    ).toEqual(['6 questions', '4 to change', '1 kept']);
  });

  test('the same twice is to change, also with a reason beside an answer', () => {
    expect(words(GOOD, GOOD)).toEqual(['2 questions', '1 to change', '0 kept']);
    expect(words(GOOD, { ...GOOD, keep: REASON })).toEqual([
      '2 questions',
      '0 to change',
      '1 kept',
    ]);
    expect(words({ ...GOOD, answers: 'Other, other', keep: REASON })).toEqual([
      '1 question',
      '1 to change',
      '0 kept',
    ]);
  });
});

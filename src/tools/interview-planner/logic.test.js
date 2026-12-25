import { describe, expect, test } from 'vitest';
import { deleteRows, holdRow, restoreRow } from '../../lib/sheet/work.js';
import { counts, interviewStatus, nextStep, sheet, STATUS } from './logic.js';
import { CLINIC, interviewOf } from './testInterview.js';

const ALL = [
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
];
const goToGoal = (number) => ({
  action: `Go to goal ${number}`,
  goTo: { row: `g${number}`, part: 'text' },
});
const goToQuestion = (number, part = 'text') => ({
  action: `Go to question ${number}`,
  goTo: { row: `q${number}`, part },
});
const messageOf = (interview) => nextStep(interview).message;

const CALLS = 'What makes people call';
const WRONG = 'What goes wrong';
const ASK = ['Who called last?', 1];
const LEADS = "Don't you hate the long line?";
const TWO = 'What happens then, and who fixes it?';
const WOULD = 'Would you use an app for this?';

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'interviews',
    item: 'interview',
    items: 'interviews',
    untitled: 'Untitled interview',
    column: 'interview',
    ready: 'Ready',
    main: 'questions',
    fields: { who: { name: 'who you will talk to', limit: 200 } },
    tables: {
      goals: {
        item: 'goal',
        items: 'goals',
        limit: 20,
        parts: { text: { name: 'goal', limit: 200 } },
      },
      questions: {
        item: 'question',
        items: 'questions',
        limit: 50,
        parts: {
          text: { name: 'question', limit: 300 },
          goal: { name: 'for', rowOf: 'goals' },
          why: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  // The order of the columns in the CSV.
  expect(Object.keys(sheet.fields)).toEqual(['who']);
  expect(Object.keys(sheet.tables)).toEqual(['goals', 'questions']);
  expect(Object.keys(sheet.tables.goals.parts)).toEqual(['text']);
  expect(Object.keys(sheet.tables.questions.parts)).toEqual([
    'text',
    'goal',
    'why',
  ]);
});

test('there are the 12 statuses of the spec', () => {
  expect(Object.values(STATUS).sort()).toEqual([...ALL].sort());
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'AC-11: nobody to talk to',
      interviewOf([CALLS], [ASK], { who: '' }),
      ALL[0],
      {
        message: 'Who will you talk to, and what do they do all day?',
        action: 'Go to who',
        goTo: { part: 'who' },
      },
    ],
    [
      'who is only spaces',
      interviewOf([CALLS], [ASK], { who: '   ' }),
      ALL[0],
      {
        message: 'Who will you talk to, and what do they do all day?',
        action: 'Go to who',
        goTo: { part: 'who' },
      },
    ],
    [
      'AC-12: no goals',
      interviewOf(),
      ALL[1],
      {
        message: 'What do you want to know when you walk out of the room?',
        action: 'Add a goal',
        goTo: 'goals',
      },
    ],
    [
      'a goal of only spaces',
      interviewOf([CALLS, '  '], [ASK]),
      ALL[2],
      {
        message: 'Goal 2 has no text. What do you need to learn?',
        ...goToGoal(2),
      },
    ],
    [
      'no questions',
      interviewOf([CALLS]),
      ALL[3],
      {
        message:
          'What will you ask first? Something they did last week is a good start.',
        action: 'Add a question',
        goTo: 'questions',
      },
    ],
    [
      'a question of only spaces',
      interviewOf([CALLS], [ASK, ['  ', 1]]),
      ALL[4],
      {
        message: 'Question 2 has no text. What do you want to ask?',
        ...goToQuestion(2),
      },
    ],
    [
      'the same goal twice',
      interviewOf([CALLS, WRONG, CALLS], [ASK]),
      ALL[5],
      {
        message: 'Goals 1 and 3 are the same. What is the difference?',
        ...goToGoal(3),
      },
    ],
    [
      'AC-18: the same question twice',
      interviewOf([CALLS], [ASK, ['What about?', 1], ['WHO called LAST?', 1]]),
      ALL[5],
      {
        message: 'Questions 1 and 3 are the same. What is the difference?',
        ...goToQuestion(3),
      },
    ],
    [
      'AC-20: a question that leads',
      interviewOf([CALLS], [ASK, [LEADS, 1]]),
      ALL[6],
      {
        message:
          'Question 2 gives the answer away with "don\'t you". How would you ask it if you didn\'t know?',
        ...goToQuestion(2),
      },
    ],
    [
      'AC-22: a question that asks two things',
      interviewOf([CALLS], [ASK, [TWO, 1]]),
      ALL[7],
      {
        message:
          'Question 2 asks two things. People answer only one of them. Which one comes first?',
        ...goToQuestion(2),
      },
    ],
    [
      'AC-23: a question about what somebody would do',
      interviewOf([CALLS], [ASK, [WOULD, 1]]),
      ALL[8],
      {
        message:
          'Question 2 uses "would you" to ask what someone would do. They don\'t know either. When did it last happen, and what did they do?',
        ...goToQuestion(2),
      },
    ],
    [
      'AC-15: a question for no goal',
      interviewOf([CALLS], [ASK, ['What about?']]),
      ALL[9],
      {
        message:
          'What will you learn from question 2? Choose a goal, or leave it out.',
        ...goToQuestion(2, 'goal'),
      },
    ],
    [
      'AC-13: a goal without a question',
      interviewOf([CALLS, WRONG], [ASK]),
      ALL[10],
      {
        message: 'No question is for "What goes wrong". How will you find out?',
        action: 'Add a question',
        goTo: { add: 'questions', parts: { goal: 'g2' } },
      },
    ],
    ['AC-19: nothing missing', CLINIC, ALL[11], null],
  ])('%s', (_, interview, status, next) => {
    expect(interviewStatus(interview)).toBe(status);
    expect(sheet.status(interview)).toBe(status);
    expect(nextStep(interview)).toEqual(next);
  });

  test('the first status that fits wins, whatever comes after it', () => {
    const twice = [CALLS, WRONG, CALLS];
    const once = [CALLS, WRONG];
    const last = ['What about?'];
    // Each one puts right what the one before it says.
    const steps = [
      interviewOf([], [], { who: '' }),
      interviewOf([], [[''], [LEADS]]),
      interviewOf([CALLS, '', CALLS]),
      interviewOf(twice),
      interviewOf(twice, [last, [WOULD], [TWO], [LEADS], ['']]),
      interviewOf(twice, [last, [WOULD], [TWO], [LEADS]]),
      interviewOf(once, [last, [WOULD], [TWO], [LEADS]]),
      interviewOf(once, [last, [WOULD], [TWO], ['Who called?']]),
      interviewOf(once, [last, [WOULD], ['Who called?']]),
      interviewOf(once, [last, ['Who called?', 1]]),
      interviewOf(once, [
        ['What about?', 1],
        ['Who called?', 1],
      ]),
      interviewOf(once, [
        ['What about?', 2],
        ['Who called?', 1],
      ]),
    ];
    expect(steps.map(interviewStatus)).toEqual(ALL);
  });

  test('goals come before questions, and then the first one counts', () => {
    expect(messageOf(interviewOf([CALLS, '', ''], [ASK]))).toBe(
      'Goal 2 has no text. What do you need to learn?',
    );
    expect(messageOf(interviewOf([CALLS], [ASK, [''], ['']]))).toBe(
      'Question 2 has no text. What do you want to ask?',
    );
    expect(messageOf(interviewOf([WRONG, CALLS, CALLS], [ASK, ASK]))).toBe(
      'Goals 2 and 3 are the same. What is the difference?',
    );
    expect(messageOf(interviewOf([CALLS], [ASK, ASK, ASK]))).toBe(
      'Questions 1 and 2 are the same. What is the difference?',
    );
    expect(
      messageOf(
        interviewOf(
          [CALLS],
          [ASK, ['It is slow, right?', 1], ['How hard is it?', 1]],
        ),
      ),
    ).toBe(
      'Question 2 gives the answer away with "right". How would you ask it if you didn\'t know?',
    );
    expect(
      messageOf(interviewOf([CALLS], [ASK, ['What about?'], ['And then?']])),
    ).toBe(
      'What will you learn from question 2? Choose a goal, or leave it out.',
    );
    expect(messageOf(interviewOf([CALLS, WRONG, 'Who helps'], [ASK]))).toBe(
      'No question is for "What goes wrong". How will you find out?',
    );
  });
});

describe('R1: the same text', () => {
  test.each([
    ['another letter case', 'WHAT makes PEOPLE call'],
    ['spaces around it', '  What makes people call '],
    ['more spaces between words', 'What  makes   people call'],
  ])('%s', (_, text) => {
    expect(interviewStatus(interviewOf([CALLS, text], [ASK]))).toBe(ALL[5]);
    const twice = interviewOf(
      [WRONG],
      [
        [CALLS, 1],
        [text, 1],
      ],
    );
    expect(interviewStatus(twice)).toBe(ALL[5]);
  });

  test('a goal and a question may be the same', () => {
    expect(interviewStatus(interviewOf([CALLS], [[CALLS, 1]]))).toBe('Ready');
  });

  test('a text that is part of another is not the same', () => {
    const questions = [
      ['Who called?', 1],
      ['Who called? Tell me.', 1],
    ];
    expect(interviewStatus(interviewOf([CALLS], questions))).toBe('Ready');
  });

  test('R8: a reason does not close a question that is there twice', () => {
    const questions = [
      ['Who called?', 1, 'I want to hear it twice'],
      ['Who called?', 1, 'I want to hear it twice'],
    ];
    expect(interviewStatus(interviewOf([CALLS], questions))).toBe(ALL[5]);
  });
});

describe('R8: "Keep it because"', () => {
  test.each([
    [LEADS, ALL[6]],
    [TWO, ALL[7]],
    [WOULD, ALL[8]],
  ])('AC-25: closes "%s"', (text, status) => {
    const withWhy = (why) =>
      interviewStatus(interviewOf([CALLS], [[text, 1, why]]));
    expect(withWhy('')).toBe(status);
    expect(withWhy('   ')).toBe(status);
    expect(withWhy('They used these words')).toBe('Ready');
  });

  test('only closes its own question', () => {
    const questions = [
      [LEADS, 1, 'They used these words'],
      ["Isn't it slow?", 1],
    ];
    expect(messageOf(interviewOf([CALLS], questions))).toMatch(/^Question 2 /);
  });

  test('does not say what a question is for', () => {
    expect(
      interviewStatus(interviewOf([CALLS], [ASK, [LEADS, 0, 'Their words']])),
    ).toBe(ALL[9]);
  });
});

test('AC-26: a question that leads and asks two things leads first', () => {
  const both = "Don't you call the doctor, and what do you say?";
  expect(interviewStatus(interviewOf([CALLS], [[both, 1]]))).toBe(ALL[6]);
});

test('AC-14: deleting a goal empties "For", and Undo puts it back', () => {
  const held = holdRow(sheet, CLINIC, 'goals', 'g1');
  const without = deleteRows(sheet, CLINIC, 'goals', ['g1']);
  expect(without.questions.map(({ goal }) => goal)).toEqual(['', 'g2', '']);
  expect(interviewStatus(without)).toBe('Say what it is for');
  expect(restoreRow(sheet, without, held)).toEqual(CLINIC);
});

describe('R4: the counts', () => {
  const words = (interview) =>
    counts(interview).map((one) => `${one.count} ${one.words}`);

  test('each has an id of its own', () => {
    expect(new Set(counts(CLINIC).map(({ id }) => id)).size).toBe(3);
  });

  test.each([
    [
      'zero still shows',
      interviewOf(),
      ['0 goals', '0 questions', '0 to look at'],
    ],
    [
      'one is one',
      interviewOf([CALLS], [[LEADS, 1]]),
      ['1 goal', '1 question', '1 to look at'],
    ],
    [
      'AC-19: nothing to look at in a ready interview, also with a reason',
      CLINIC,
      ['2 goals', '3 questions', '0 to look at'],
    ],
    [
      'each kind counts, and one with two kinds counts once',
      interviewOf(
        [CALLS],
        [
          [LEADS],
          [TWO],
          [WOULD],
          ["Don't you call them, and who fixes it?"],
          ['How hard is it?', 0, 'Their words'],
          ['Who called?'],
        ],
      ),
      // LEADS, TWO, WOULD and the fourth. 1 + 1 + 1 + 1 = 4
      ['1 goal', '6 questions', '4 to look at'],
    ],
  ])('%s', (_, interview, expected) => {
    expect(words(interview)).toEqual(expected);
  });
});

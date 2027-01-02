// The edges of R10 in specs/ai-requirements.md.
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import {
  checkerCsv,
  matrixCsv,
  openQuestionsOf,
  requirementsOf,
  requirementsText,
} from './requirements.js';

const feature = (topics, risks = [], parts = {}) => ({
  ...createItem(sheet, 'f', ''),
  title: 'Answers about returns',
  topics: topics.map((topic, index) =>
    newRow(sheet, 'topics', `t${index + 1}`, { needed: 'yes', ...topic }),
  ),
  risks: risks.map((risk, index) =>
    newRow(sheet, 'risks', `r${index + 1}`, risk),
  ),
  ...parts,
});
const textsOf = (item) => requirementsOf(item).map(({ text }) => text);
const TRICK = { topic: 'trick', what: 'It can only read the policy' };

describe('R10: the words of a requirement', () => {
  test('how the number is tested stands between the measure and who', () => {
    const item = feature([
      {
        topic: 'good',
        what: '19 of 20 answers are right',
        measure: 'A test each month',
        test: '200 real questions',
        who: 'Support team',
      },
    ]);
    expect(textsOf(item)).toEqual([
      'How good it must be: 19 of 20 answers are right. Measured by: A test each month. How the number is tested: 200 real questions. Who: Support team.',
    ]);
  });
  test('without a name there is nothing in front', () => {
    expect(
      textsOf(feature([{ topic: 'own', name: ' ', what: 'It works' }])),
    ).toEqual(['It works.']);
  });
  test.each([
    ['Version 2.0 still works', 'Version 2.0 still works.'],
    ['It works.', 'It works.'],
    ['Does it work?', 'Does it work?'],
    ['It says "I can\'t help."', 'It says "I can\'t help."'],
    ['It says "wait"', 'It says "wait".'],
  ])('"%s" gets a period only when it has no end', (what, text) => {
    expect(textsOf(feature([{ topic: 'own', what }]))).toEqual([text]);
  });
});

describe('R9 and R10: a risk in the list', () => {
  test('one that has its answer from a topic is there once, as the topic', () => {
    const item = feature(
      [TRICK],
      [{ risk: 'LLM01:2026', applies: 'yes', what: 'It reads no mail' }],
    );
    expect(textsOf(item)).toEqual([
      'When somebody tries to trick it: It can only read the policy.',
    ]);
    expect(openQuestionsOf(item)).toEqual([]);
  });
  test('"I don\'t know" with words is a question, with what we ask', () => {
    const item = feature(
      [],
      [{ risk: 'LLM06:2026', applies: 'unknown', what: 'Perhaps a limit' }],
    );
    expect(requirementsOf(item)).toEqual([]);
    expect(openQuestionsOf(item)).toEqual([
      'LLM06:2026 Unbounded Consumption: nobody knows yet if it applies. What stops one person, or a loop, from using so much that it gets very expensive or stops for everybody?',
    ]);
  });
  test('one of 2025 comes last, and has no question of ours', () => {
    const words = { applies: 'yes', what: 'We look at it' };
    const item = feature(
      [],
      [
        { risk: 'LLM01:2025', ...words },
        { risk: 'LLM07:2025', applies: 'unknown' },
        { risk: 'LLM10:2026', ...words },
      ],
    );
    expect(textsOf(item)).toEqual([
      'LLM10:2026 Improper Output Handling: We look at it.',
      'LLM01:2025 Prompt Injection: We look at it.',
    ]);
    expect(openQuestionsOf(item)).toEqual([
      'LLM07:2025 System Prompt Leakage: nobody knows yet if it applies.',
    ]);
  });
  test('"No" is no question', () => {
    const risk = { risk: 'LLM02:2026', applies: 'no', why: 'It has no names' };
    expect(openQuestionsOf(feature([], [risk]))).toEqual([]);
  });
});

describe('R10: a topic in the open questions', () => {
  test('not when it is not needed', () => {
    const item = feature([{ topic: 'down', needed: 'no', why: 'It is small' }]);
    expect(openQuestionsOf(item)).toEqual([]);
  });
  test('without a choice or words, with what it asks', () => {
    expect(openQuestionsOf(feature([{ topic: 'slow', needed: '' }]))).toEqual([
      'It is slow: nothing is written down yet. After how many seconds does what show?',
    ]);
  });
  test('one of your own asks nothing', () => {
    const item = feature([
      { topic: 'own', name: 'Smell' },
      { topic: 'own', name: ' ' },
    ]);
    expect(openQuestionsOf(item)).toEqual([
      'Smell: nothing is written down yet.',
      'A topic without a name: nothing is written down yet.',
    ]);
  });
  test('"A person takes over" when nobody is named, and no other topic', () => {
    const open = (topic, who) =>
      openQuestionsOf(
        feature([{ topic, what: 'It can be switched off', who }]),
      );
    expect(open('person', 'the AI')).toEqual([
      'A person takes over: nobody is named yet. Which team or role?',
    ]);
    expect(open('person', 'Support team')).toEqual([]);
    expect(open('after', '')).toEqual([]);
  });
});

test('R10: the copied list, as a whole', () => {
  const item = feature(
    [
      { topic: 'down', what: 'The form still works' },
      { topic: 'own', name: 'Language', what: 'It answers in Dutch' },
      { topic: 'own', name: 'Smell' },
      { topic: 'own', name: 'Sound' },
    ],
    [],
    { does: 'Answers questions', who: 'Customers' },
  );
  expect(requirementsText(item)).toBe(
    `Answers about returns

What it does: Answers questions.
For whom: Customers.

AI-1. When it is down: The form still works.
AI-2. Language: It answers in Dutch.

Open questions:
- Smell: nothing is written down yet.
- Sound: nothing is written down yet.`,
  );
});

describe('AC-15: a word that is longer than a part', () => {
  const ROCKET = '\u{1F680}';
  const partsOf = (what) =>
    matrixCsv(feature([{ topic: 'own', what }]))
      .trimEnd()
      .split('\r\n')
      .slice(1)
      .map((line) => line.split(',').slice(2));
  test('fills each part', () => {
    expect(partsOf('x'.repeat(500))).toEqual([
      ['AI-1a', 'x'.repeat(240)],
      ['AI-1b', 'x'.repeat(240)],
      ['AI-1c', `${'x'.repeat(20)}.`],
    ]);
  });
  test('is never cut inside an emoji', () => {
    expect(partsOf(`${'x'.repeat(239)}${ROCKET}${'y'.repeat(50)}`)).toEqual([
      ['AI-1a', 'x'.repeat(239)],
      ['AI-1b', `${ROCKET}${'y'.repeat(50)}.`],
    ]);
  });
});

test('R10: a spreadsheet does not change a title such as 1.10', () => {
  const item = feature([{ topic: 'own', what: 'It works' }], [], {
    title: '1.10',
  });
  expect(checkerCsv(item)).toContain("\n'1.10,It works.,AI-1\r\n");
  expect(matrixCsv(item)).toContain("\n'1.10,requirement,AI-1,It works.\r\n");
});

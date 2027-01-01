import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import {
  dataLine,
  firstSteps,
  isPerson,
  listsOf,
  needsChecker,
  NOTHING,
} from './weigh.js';

const NOW = '2027-01-01T00:00:00.000Z';
const jobOf = (answers = {}) => ({
  ...createItem(sheet, 'i1', NOW),
  ...answers,
});

// The best answer to every question.
const BEST = {
  rule: 'no',
  same: 'no',
  noticed: 'yes',
  cost: 'small',
  data: 'yes',
  tell: 'yes',
  examples: 'yes',
  people: 'no',
};
const best = (answers = {}) => jobOf({ ...BEST, ...answers });

const QUESTIONS = [
  '',
  'Can you write the rule down?',
  'Does the same input always need the same answer?',
  'Does somebody see a mistake before it does harm?',
  'What does a mistake cost?',
  'May this data go to an AI service?',
  'Can you tell a right answer from a wrong one?',
  'Do you have examples with the right answer?',
  'Does it decide something about a person, or help somebody decide?',
];

const ALSO_FOR_A_RULE =
  'You can write the rule down, so everything in this list is just as true for a rule.';
const PARTLY_FOR_A_RULE =
  'A rule can do a part of this. What is below also holds for that part.';
const LAWS =
  "Laws can apply to a decision about a person, also when a written rule makes it or an AI only helps. This tool doesn't check laws and gives no legal advice. Before you start, and before a try with real people, ask somebody who knows the laws where you work.";

const NO_RULE =
  "The rule can't be written down. That leaves an AI or a person.";
const UNSEEN = 'A mistake can go unseen.';

// [question, field, answer, for AI, for a rule or a person, not known yet]
const LINES = [
  [
    1,
    'rule',
    'yes',
    null,
    'You can write the rule down. A simple rule gives the same answer each time, and is usually cheaper to run.',
    null,
  ],
  [
    1,
    'rule',
    'partly',
    null,
    'Only a part of the rule can be written down.',
    null,
  ],
  [1, 'rule', 'no', NO_RULE, NO_RULE, null],
  [
    1,
    'rule',
    'unknown',
    null,
    null,
    'Try to write it down for ten real cases.',
  ],
  [
    2,
    'same',
    'yes',
    null,
    "The same input needs the same answer each time. Only a rule promises that. An AI doesn't, and people differ too.",
    null,
  ],
  [2, 'same', 'no', 'More than one answer can be right.', null, null],
  [2, 'same', 'unknown', null, null, 'Ask who uses the answer.'],
  [
    3,
    'noticed',
    'yes',
    'Somebody sees a mistake before it does harm.',
    null,
    null,
  ],
  [3, 'noticed', 'partly', null, UNSEEN, null],
  [3, 'noticed', 'no', null, UNSEEN, null],
  [
    3,
    'noticed',
    'unknown',
    null,
    null,
    'Follow one answer, and see who looks at it.',
  ],
  [4, 'cost', 'small', 'A mistake costs little.', null, null],
  [
    4,
    'cost',
    'work',
    'A mistake means doing work again. Count how often that may happen: one in 20 of 200 a day is 10 a day.',
    null,
    null,
  ],
  [4, 'cost', 'money', null, 'A mistake costs money or trust.', null],
  [4, 'cost', 'harm', null, 'A mistake can hurt somebody.', null],
  [4, 'cost', 'unknown', null, null, 'Ask what the last mistake cost.'],
  [5, 'data', 'yes', null, null, null],
  [5, 'data', 'partly', null, 'Only a part of the data may go there.', null],
  [
    5,
    'data',
    'no',
    null,
    'This data may not go to an AI service. That rules one out, unless whoever looks after the data approves it.',
    null,
  ],
  [
    5,
    'data',
    'unknown',
    null,
    null,
    'Ask before anybody tries it with real data.',
  ],
  [
    6,
    'tell',
    'yes',
    'You can tell a right answer from a wrong one.',
    null,
    null,
  ],
  [
    6,
    'tell',
    'partly',
    null,
    'People can disagree about what is right. Agree first on what a good answer must have, or a test says little.',
    null,
  ],
  [
    6,
    'tell',
    'no',
    null,
    'Nobody can tell a right answer from a wrong one yet. Until somebody can, a test says nothing, whoever does the job.',
    null,
  ],
  [
    6,
    'tell',
    'unknown',
    null,
    null,
    'Let two people judge the same five answers.',
  ],
  [7, 'examples', 'yes', 'You have examples to test it with.', null, null],
  [
    7,
    'examples',
    'partly',
    null,
    'You have only a few examples with the right answer. Enough to find big problems, not to say how often it is right.',
    null,
  ],
  [
    7,
    'examples',
    'no',
    null,
    'There are no examples with the right answer yet. Make them, or compare with how people do it now, before you trust it.',
    null,
  ],
  [
    7,
    'examples',
    'unknown',
    null,
    null,
    'Look for finished work from the last months.',
  ],
  [8, 'people', 'yes', null, null, null],
  [8, 'people', 'no', null, null, null],
  [8, 'people', 'unknown', null, null, 'Ask who is affected by the answer.'],
];

// A line of what isn't known may have its question in front, as in the Markdown.
const withoutQuestion = ({ question, text }) => ({
  question,
  text: text.replace(`${QUESTIONS[question]} `, ''),
});
const isAboutTheList = ({ text }) =>
  text === ALSO_FOR_A_RULE || text === PARTLY_FOR_A_RULE;
const only = (question, text) => (text === null ? [] : [{ question, text }]);

// Every set of answers to these questions. choices: { [field]: [answer] }
const everySet = (choices) =>
  Object.entries(choices).reduce(
    (sets, [field, answers]) =>
      sets.flatMap((set) => answers.map((one) => ({ ...set, [field]: one }))),
    [{}],
  );
const FOUR = ['yes', 'partly', 'no', 'unknown'];
const COSTS = ['small', 'work', 'money', 'harm', 'unknown'];

describe('AC-6: each answer gives its line', () => {
  test.each(LINES)(
    'question %d, %s: %s',
    (question, field, answer, forAi, forOther, unknown) => {
      const lists = listsOf(jobOf({ [field]: answer }));
      expect(lists.forAi.filter((line) => !isAboutTheList(line))).toEqual(
        only(question, forAi),
      );
      expect(lists.forOther).toEqual(only(question, forOther));
      expect(lists.unknown.map(withoutQuestion)).toEqual(
        only(question, unknown),
      );
    },
  );

  test('without an answer there are no lines', () => {
    expect(listsOf(jobOf())).toEqual({
      above: [],
      forAi: [],
      forOther: [],
      unknown: [],
    });
  });

  test('a list with nothing in it says so', () => {
    expect(NOTHING.forAi).toBe('Nothing in your answers speaks for AI.');
  });

  const aboutCost = (answers) =>
    listsOf(jobOf(answers))
      .forOther.filter(({ question }) => question === 4)
      .map(({ text }) => text)
      .join(' ');

  test.each([
    [
      'money',
      'The customer',
      'A mistake costs money or trust. The customer pays for it.',
    ],
    [
      'harm',
      'The patient',
      'A mistake can hurt somebody. The patient pays for it.',
    ],
    ['money', '', 'A mistake costs money or trust.'],
    ['harm', '   ', 'A mistake can hurt somebody.'],
  ])('a mistake costs "%s", and "%s" pays', (cost, pays, words) => {
    expect(aboutCost({ cost, pays })).toBe(words);
  });

  test('the example in the layout of the spec', () => {
    const lists = listsOf(
      jobOf({
        rule: 'partly',
        same: 'yes',
        noticed: 'yes',
        cost: 'work',
        pays: 'The team that gets the wrong email',
        data: 'unknown',
        tell: 'yes',
        examples: 'yes',
        people: 'no',
      }),
    );
    expect(lists.above).not.toContain(LAWS);
    expect(lists.forAi).toEqual([
      { question: 1, text: PARTLY_FOR_A_RULE },
      { question: 3, text: 'Somebody sees a mistake before it does harm.' },
      {
        question: 4,
        text: 'A mistake means doing work again. Count how often that may happen: one in 20 of 200 a day is 10 a day.',
      },
      { question: 6, text: 'You can tell a right answer from a wrong one.' },
      { question: 7, text: 'You have examples to test it with.' },
    ]);
    expect(lists.forOther).toEqual([
      { question: 1, text: 'Only a part of the rule can be written down.' },
      {
        question: 2,
        text: "The same input needs the same answer each time. Only a rule promises that. An AI doesn't, and people differ too.",
      },
    ]);
    expect(lists.unknown.map(withoutQuestion)).toEqual([
      { question: 5, text: 'Ask before anybody tries it with real data.' },
    ]);
  });
});

test('AC-8: "I don\'t know" everywhere gives eight ways to find out', () => {
  const answers = Object.keys(BEST).map((field) => [field, 'unknown']);
  const lists = listsOf(jobOf(Object.fromEntries(answers)));
  expect(lists.forAi).toEqual([]);
  expect(lists.forOther).toEqual([]);
  expect(lists.unknown.map(({ question }) => question)).toEqual([
    1, 2, 3, 4, 5, 6, 7, 8,
  ]);
});

describe('AC-7: no score and no yes', () => {
  const KNOWN = new Set([
    LAWS,
    ALSO_FOR_A_RULE,
    PARTLY_FOR_A_RULE,
    ...LINES.flatMap(([, , , ...texts]) => texts),
  ]);
  const SCORE =
    /\d\s*%|percent|score|total|points|\d+ (?:of|out of) \d+ (?:answers|questions)/i;
  const VERDICT =
    /\b(?:you should|we recommend|don't use|do not use|use) (?:an |the )?AI\b/i;

  test('61,440 sets of answers give only lines of the spec', () => {
    const sets = everySet({
      rule: FOUR,
      same: FOUR,
      noticed: FOUR,
      cost: COSTS,
      data: FOUR,
      tell: FOUR,
      examples: FOUR,
      people: ['yes', 'no', 'unknown'],
    });
    expect(sets).toHaveLength(61440);
    const parts = new Set();
    const others = new Set();
    const seen = new Set();
    for (const answers of sets) {
      const lists = listsOf(jobOf(answers));
      Object.keys(lists).forEach((part) => parts.add(part));
      lists.above.forEach((text) => seen.add(text));
      for (const line of [
        ...lists.forAi,
        ...lists.forOther,
        ...lists.unknown,
      ]) {
        seen.add(line.text);
        const { question, text } = withoutQuestion(line);
        // The spec has no line for "Partly" at question 2.
        const isOpen = question === 2 && answers.same === 'partly';
        if (!isOpen && !KNOWN.has(text)) others.add(text);
      }
    }
    expect([...parts].sort()).toEqual([
      'above',
      'forAi',
      'forOther',
      'unknown',
    ]);
    expect([...others]).toEqual([]);
    for (const text of seen) {
      expect(text).not.toMatch(SCORE);
      expect(text).not.toMatch(VERDICT);
    }
  });
});

describe('AC-9: what speaks for AI can speak for a rule too', () => {
  test.each([
    ['yes', ALSO_FOR_A_RULE],
    ['partly', PARTLY_FOR_A_RULE],
  ])('the rule can be written down: %s', (rule, text) => {
    const { forAi } = listsOf(best({ rule }));
    expect(forAi[0]).toEqual({ question: 1, text });
    expect(forAi.filter(isAboutTheList)).toHaveLength(1);
    expect(forAi.slice(1).map(({ question }) => question)).toEqual([
      2, 3, 4, 6, 7,
    ]);
  });

  test.each(['no', 'unknown'])('not when the answer is "%s"', (rule) => {
    expect(listsOf(best({ rule })).forAi.filter(isAboutTheList)).toEqual([]);
  });
});

describe('AC-10: the line about laws', () => {
  test.each(['yes', 'unknown'])('it shows for "%s"', (people) => {
    expect(listsOf(best({ people })).above).toContain(LAWS);
  });

  test.each(['no', ''])('it does not show for "%s"', (people) => {
    expect(listsOf(best({ people })).above).not.toContain(LAWS);
  });
});

const ASK =
  'Ask whoever looks after data first. Until then, try it only with made-up cases. That shows how it works, and not how good it is on your real work.';
const WRITE =
  'Write the rule down and try it on 20 finished cases. If it gets them right, you may not need an AI.';
const CLEAR = 'A rule does the clear cases, and the AI only looks at the rest.';
const SUGGEST = 'The AI only suggests, and a person decides each time.';
const COLLECT =
  'Collect 20 finished cases first, with the right answer and a few odd ones.';
const BESIDE =
  'Let it run next to the way you work now, until you have compared at least 20 cases. Nobody uses its answers yet.';

describe('AC-11: a smaller first step', () => {
  // Each from the best answers, where nothing above the last row fits.
  test.each([
    ['nothing else fits', {}, [BESIDE]],
    ['the rule is not known', { rule: 'unknown' }, [BESIDE]],
    ['a mistake is doing work again', { cost: 'work' }, [BESIDE]],
    ['the data may not go there', { data: 'no' }, [ASK]],
    ['nobody knows about the data', { data: 'unknown' }, [ASK]],
    ['the rule can be written down', { rule: 'yes' }, [WRITE]],
    ['a part of the rule can be', { rule: 'partly' }, [CLEAR]],
    ['a mistake costs money', { cost: 'money' }, [SUGGEST]],
    ['a mistake can hurt somebody', { cost: 'harm' }, [SUGGEST]],
    ['nobody sees a mistake', { noticed: 'no' }, [SUGGEST]],
    ['somebody may see a mistake', { noticed: 'partly' }, [SUGGEST]],
    ['nobody knows who sees it', { noticed: 'unknown' }, [SUGGEST]],
    ['harm that nobody sees', { cost: 'harm', noticed: 'no' }, [SUGGEST]],
    ['there are no examples', { examples: 'no' }, [COLLECT]],
    ['there are some examples', { examples: 'partly' }, [COLLECT]],
    ['nobody knows of examples', { examples: 'unknown' }, [COLLECT]],
    [
      'a part of the data, and a rule',
      { data: 'partly', rule: 'yes' },
      [WRITE],
    ],
    [
      'a rule, money and no examples',
      { rule: 'yes', cost: 'money', examples: 'no' },
      [WRITE, SUGGEST, COLLECT],
    ],
    [
      'a part of a rule, not seen and some examples',
      { rule: 'partly', noticed: 'no', examples: 'partly' },
      [CLEAR, SUGGEST, COLLECT],
    ],
    [
      'harm and no examples',
      { cost: 'harm', examples: 'no' },
      [SUGGEST, COLLECT],
    ],
  ])('%s', (_, answers, steps) => {
    expect(firstSteps(best(answers))).toEqual(steps);
  });
});

describe('AC-12: data that may not go to an AI service', () => {
  test.each(['no', 'unknown'])('the steps when the answer is "%s"', (data) => {
    const stepsOf = (answers) => firstSteps(best({ data, ...answers }));
    expect(stepsOf({ rule: 'yes', cost: 'harm', examples: 'no' })).toEqual([
      ASK,
      WRITE,
      COLLECT,
    ]);
    expect(stepsOf({ rule: 'partly', cost: 'money' })).toEqual([ASK]);
    expect(stepsOf({ noticed: 'no', examples: 'partly' })).toEqual([
      ASK,
      COLLECT,
    ]);
    expect(stepsOf({ rule: 'yes' })).toEqual([ASK, WRITE]);
  });

  test('no set of answers suggests a step with real data in an AI', () => {
    const sets = everySet({
      data: ['no', 'unknown'],
      rule: FOUR,
      same: FOUR,
      noticed: FOUR,
      cost: COSTS,
      tell: FOUR,
      examples: FOUR,
      people: ['yes', 'no', 'unknown'],
    });
    expect(sets).toHaveLength(30720);
    const wrong = sets.filter((answers) => {
      const steps = firstSteps(jobOf(answers));
      return (
        steps[0] !== ASK ||
        steps.some((step) => ![ASK, WRITE, COLLECT].includes(step))
      );
    });
    expect(wrong).toEqual([]);
  });

  test('there are never more than three steps, and never one twice', () => {
    const sets = everySet({
      data: FOUR,
      rule: FOUR,
      noticed: FOUR,
      cost: COSTS,
      examples: FOUR,
    });
    for (const answers of sets) {
      const steps = firstSteps(best(answers));
      const about = JSON.stringify(answers);
      expect(steps.length, about).toBeLessThanOrEqual(3);
      expect(new Set(steps).size, about).toBe(steps.length);
    }
  });

  const MAY_NOT =
    'You answered that this data may not go to an AI service. That also holds for a small try.';
  const A_PART =
    'Only a part of the data may go to an AI service. That also holds for a small try.';
  const NOT_KNOWN =
    "You don't know yet if this data may go to an AI service. Ask before you use real data.";
  test.each([
    ['ai', 'no', MAY_NOT],
    ['try', 'no', MAY_NOT],
    ['ai', 'partly', A_PART],
    ['try', 'partly', A_PART],
    ['ai', 'unknown', NOT_KNOWN],
    ['try', 'unknown', NOT_KNOWN],
    ['ai', 'yes', ''],
    ['try', 'yes', ''],
    ['try', '', ''],
    ['rule', 'no', ''],
    ['person', 'partly', ''],
    ['later', 'unknown', ''],
    ['', 'no', ''],
  ])('the decision "%s" with the data "%s"', (decision, data, line) => {
    expect(dataLine(best({ decision, data }))).toBe(line);
  });
});

describe('AC-13: who checks it', () => {
  test.each([
    ['harm', 'no', '', true],
    ['harm', 'no', 'ai', true],
    ['harm', 'no', 'try', true],
    ['harm', 'no', 'rule', true],
    ['harm', 'no', 'person', false],
    ['harm', 'no', 'later', false],
    ['small', 'yes', 'ai', true],
    ['small', 'unknown', 'rule', true],
    ['small', 'yes', 'person', false],
    ['small', 'unknown', 'later', false],
    ['harm', 'yes', 'later', false],
    ['small', 'no', 'ai', false],
    ['work', 'no', 'try', false],
    ['money', 'no', 'ai', false],
    ['unknown', 'no', 'ai', false],
  ])(
    'a mistake costs "%s", about a person "%s", decision "%s"',
    (cost, people, decision, needed) => {
      expect(needsChecker(best({ cost, people, decision }))).toBe(needed);
    },
  );

  test.each([
    '',
    '   ',
    'The AI',
    'the AI',
    'nobody',
    'Nobody',
    'the user',
    'The user',
    'the customer',
    'The customer',
    'n/a',
    'N/A',
    '  the AI  ',
  ])('"%s" does not count', (text) => {
    expect(isPerson(text)).toBe(false);
  });

  test.each([
    'The nurse who uses it',
    'The user support lead',
    'The customer care team',
    'The AI team lead',
    'Nobody Jones',
    'Zoë',
    'HR',
  ])('"%s" counts', (text) => {
    expect(isPerson(text)).toBe(true);
  });
});

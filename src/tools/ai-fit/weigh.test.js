import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import {
  dataLine,
  decisionLine,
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
const MOST_FOR_A_PART =
  'A rule can do a part of this. Most of what is below also holds for that part.';
const LAWS =
  "Laws can apply to a decision about a person, also when a written rule makes it or an AI only helps. This tool doesn't check laws and gives no legal advice. Before you start, and before a try with real people, ask somebody who knows the laws where you work.";

const NO_RULE =
  "The rule can't be written down. A simple rule won't do the whole job.";
const NO_RULE_BUT_A_PERSON =
  "The rule can't be written down. A person can do it without one.";
const SAME_WITHOUT_A_RULE =
  "The same input needs the same answer each time. An AI doesn't promise that, and people differ too. Decide how much difference is acceptable, and measure it.";
const SOME_WITHOUT_A_RULE =
  "Some inputs need the same answer each time. An AI doesn't promise that, and people differ too.";
const MOST_FOR_A_RULE =
  'You can write the rule down, so most of this list also holds for a rule.';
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
  [1, 'rule', 'no', NO_RULE, NO_RULE_BUT_A_PERSON, null],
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
  [
    2,
    'same',
    'partly',
    null,
    'Some inputs need the same answer each time. Only a rule promises that.',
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
    'A mistake means doing work again. Count how often that may happen. For example: with 200 a day, 1 wrong in 20 is 10 a day.',
    null,
    null,
  ],
  [4, 'cost', 'money', null, 'A mistake costs money or trust.', null],
  [4, 'cost', 'harm', null, 'A mistake can hurt somebody.', null],
  [
    4,
    'cost',
    'unknown',
    null,
    null,
    'Ask what the worst mistake could cost, and who would pay for it.',
  ],
  [5, 'data', 'yes', null, null, null],
  [5, 'data', 'partly', null, 'Only a part of the data may go there.', null],
  [
    5,
    'data',
    'no',
    null,
    'This data may not go to an AI service. Ask whoever looks after the data if there is another way, such as AI on your own computers.',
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
    "You have only some examples with the right answer. With about 20 you can find the big problems. It still doesn't show how often it is right.",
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
  [
    ALSO_FOR_A_RULE,
    MOST_FOR_A_RULE,
    PARTLY_FOR_A_RULE,
    MOST_FOR_A_PART,
  ].includes(text);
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
      'A mistake costs money or trust. Who pays for it: The customer.',
    ],
    [
      'harm',
      'The patient',
      'A mistake can hurt somebody. Who pays for it: The patient.',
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
        text: 'A mistake means doing work again. Count how often that may happen. For example: with 200 a day, 1 wrong in 20 is 10 a day.',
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
    MOST_FOR_A_PART,
    MOST_FOR_A_RULE,
    SAME_WITHOUT_A_RULE,
    SOME_WITHOUT_A_RULE,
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
        const { text } = withoutQuestion(line);
        if (!KNOWN.has(text)) others.add(text);
        // Nobody is told that only a rule will do when there is none.
        if (answers.rule === 'no') expect(text).not.toContain('Only a rule');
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
    ['yes', MOST_FOR_A_RULE],
    ['partly', MOST_FOR_A_PART],
  ])('the rule can be written down: %s', (rule, text) => {
    const { forAi } = listsOf(best({ rule }));
    expect(forAi[0]).toEqual({ question: 1, text });
    expect(forAi.filter(isAboutTheList)).toHaveLength(1);
    expect(forAi.slice(1).map(({ question }) => question)).toEqual([
      2, 3, 4, 6, 7,
    ]);
  });

  test('not when only "more than one answer can be right" is under it', () => {
    for (const rule of ['yes', 'partly'])
      expect(listsOf(jobOf({ rule, same: 'no' })).forAi).toEqual([
        { question: 2, text: 'More than one answer can be right.' },
      ]);
  });

  test('a part of it, when the same input needs the same answer', () => {
    const { forAi } = listsOf(best({ rule: 'partly', same: 'yes' }));
    expect(forAi[0]).toEqual({ question: 1, text: PARTLY_FOR_A_RULE });
  });

  test('all of it, when the same input needs the same answer', () => {
    const { forAi } = listsOf(best({ rule: 'yes', same: 'yes' }));
    expect(forAi[0]).toEqual({ question: 1, text: ALSO_FOR_A_RULE });
  });

  test.each([
    ['yes', SAME_WITHOUT_A_RULE],
    ['partly', SOME_WITHOUT_A_RULE],
  ])('without a rule, the same answer each time: %s', (same, text) => {
    expect(listsOf(best({ rule: 'no', same })).forOther).toContainEqual({
      question: 2,
      text,
    });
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
  'Write the rule down and try it on 20 finished cases, with a few odd ones. If it gets them right, try more before you look at an AI.';
const CLEAR =
  'A rule does the clear cases. A person does the rest, or checks what an AI suggests for it.';
const ONLY_PART =
  'Use only the part of the data that may go there. Ask which part that is.';
const ABOUT_LAWS =
  'Ask somebody who knows the laws where you work, before you try it with real people.';
const SOME =
  'Let a person check a part of the answers, picked at random, and count the mistakes.';
const SUGGEST = 'The AI only suggests, and a person decides each time.';
const AGREE =
  'Agree first on what a good answer must have. Let two people judge the same five answers.';
const COLLECT =
  'Collect 20 finished cases first, with the right answer and a few odd ones.';
const BESIDE =
  'Let it run next to the way you work now, until you have compared at least 20 cases. Nobody uses its answers yet.';

const NONE = Object.fromEntries(Object.keys(BEST).map((part) => [part, '']));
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
    ['nobody knows the cost', { cost: 'unknown' }, [SUGGEST]],
    ['nobody sees a small mistake', { noticed: 'no' }, [SOME]],
    ['somebody may see a small one', { noticed: 'partly' }, [SOME]],
    ['nobody knows who sees it', { noticed: 'unknown' }, [SOME]],
    ['a part of the data', { data: 'partly' }, [ONLY_PART]],
    ['it is about a person', { people: 'yes' }, [ABOUT_LAWS]],
    ['nobody knows if it is', { people: 'unknown' }, [ABOUT_LAWS]],
    [
      'a part of the rule, and harm',
      { rule: 'partly', cost: 'harm' },
      ['A rule does the clear cases, and a person does the rest.', SUGGEST],
    ],
    ['harm that nobody sees', { cost: 'harm', noticed: 'no' }, [SUGGEST]],
    ['there are no examples', { examples: 'no' }, [COLLECT]],
    ['nobody can tell what is right', { tell: 'no' }, [AGREE]],
    ['people can disagree', { tell: 'partly' }, [AGREE]],
    ['nobody knows if they can tell', { tell: 'unknown' }, [AGREE]],
    [
      'no examples, and nobody can tell what is right',
      { tell: 'no', examples: 'no' },
      [AGREE],
    ],
    [
      'no examples, and people can disagree',
      { tell: 'partly', examples: 'no' },
      [AGREE, COLLECT],
    ],
    ['a question is open', { cost: '' }, []],
    ['only the data is answered', { ...NONE, data: 'yes' }, []],
    ['nobody said what it costs', { cost: '', noticed: 'no' }, []],
    ['there are some examples', { examples: 'partly' }, [COLLECT]],
    ['nobody knows of examples', { examples: 'unknown' }, [COLLECT]],
    [
      'a part of the data, and a rule',
      { data: 'partly', rule: 'yes' },
      [ONLY_PART, WRITE],
    ],
    [
      'a rule, money and no examples',
      { rule: 'yes', cost: 'money', examples: 'no' },
      [WRITE, COLLECT],
    ],
    [
      'a part of a rule, not seen and some examples',
      { rule: 'partly', noticed: 'no', examples: 'partly' },
      [CLEAR, SOME, COLLECT],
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
        steps.some(
          (step) => ![ASK, ABOUT_LAWS, WRITE, AGREE, COLLECT].includes(step),
        )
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
    'A.I.',
    'The A.I.',
    '"The AI"',
    'ChatGPT',
    "I don't know",
    'I don\u2019t know.',
    'unknown',
    'TBD',
    'no one yet',
    '...',
    '??',
    '-',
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

describe('what stands beside a choice for AI', () => {
  const HURT = 'You answered that a mistake can hurt somebody';
  const line = (answers) => decisionLine(best({ decision: 'ai', ...answers }));
  test('nothing when nothing serious was answered', () => {
    expect(line({})).toBe('');
  });
  test('harm, and that it can go unseen', () => {
    expect(line({ cost: 'harm' })).toBe(`${HURT}.`);
    for (const noticed of ['no', 'partly'])
      expect(line({ cost: 'harm', noticed })).toBe(
        `${HURT}, and that it can go unseen.`,
      );
    expect(line({ cost: 'harm', noticed: 'unknown' })).toBe(
      `${HURT}. You don't know yet if somebody sees it in time.`,
    );
  });
  test('all of it, the data first', () => {
    expect(line({ data: 'unknown', cost: 'harm', people: 'yes' })).toBe(
      `You don't know yet if this data may go to an AI service. Ask before you use real data. ${HURT}. Laws can apply, because this is about a person or nobody knows if it is. Ask before you start.`,
    );
  });
  test('not beside another choice', () => {
    expect(line({ decision: 'person', cost: 'harm', people: 'yes' })).toBe('');
  });
});

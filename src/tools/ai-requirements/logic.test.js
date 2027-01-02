import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow, renameItem } from '../../lib/sheet/work.js';
import {
  addTopics,
  counts,
  findingsOf,
  nextStep,
  riskOf,
  sheet,
} from './logic.js';
import { TOPICS } from './topics.js';

const NOW = '2027-01-01T00:00:00.000Z';

// Id, name and what it asks, from R7.
const ALL_TOPICS = [
  [
    'wrong',
    'It is wrong',
    'What does somebody see and do when the answer is wrong? How do they tell you, and who puts it right? What if another system acts on it?',
  ],
  [
    'unsure',
    "It doesn't know",
    "What does it say when the answer isn't in its material?",
  ],
  ['slow', 'It is slow', 'After how many seconds does what show?'],
  ['down', 'It is down', 'How does the work go on without it?'],
  [
    'old',
    'The material is old',
    'How old may it be, and how does somebody see that?',
  ],
  [
    'other',
    'Somebody asks for something else',
    "What does it do with a question that it isn't for?",
  ],
  [
    'trick',
    'Somebody tries to trick it',
    'What can it reach or do at most when somebody tricks it, or when a text that it reads gives it an order?',
  ],
  [
    'person',
    'A person takes over',
    'Who can correct it, overrule it or switch it off? And when people use it directly, how do they reach a person?',
  ],
  [
    'says',
    'People see that it is AI',
    'Where does it say so, and in which words?',
  ],
  [
    'kept',
    'What is kept',
    'What is sent to the AI service, which questions and answers are kept, for how long, and who can read them?',
  ],
  [
    'alone',
    'What it may do without asking',
    "Which actions, up to which amount or number? And what could it do that it doesn't need?",
  ],
  [
    'good',
    'How good it must be',
    'How often must it be right, on which questions, and what is the worst mistake? Does it work as well for everybody, such as in another language?',
  ],
  [
    'after',
    'After the launch',
    'Who looks at answers, how often, and when is it switched off? Who tests it again when the model changes?',
  ],
];
const TOPIC_IDS = ALL_TOPICS.map(([id]) => id);
const CODES = Array.from(
  { length: 10 },
  (_, index) => `LLM${String(index + 1).padStart(2, '0')}:2026`,
);

// Nothing in here is one of the six findings.
const WHAT = {
  wrong: {
    what: 'A button sends it to support, who put it right within a day',
  },
  unsure: { what: 'It says that it has no answer, and gives the phone number' },
  slow: { what: 'After 5 seconds it shows that it is still busy' },
  down: { what: 'The form still works, and a person reads it within a day' },
  old: { what: 'The page shows the date of the policy' },
  other: { what: 'It names what it can help with' },
  trick: { what: 'It can only read the policy' },
  person: { what: 'Support can switch it off', who: 'Support team' },
  says: { what: 'The first line of the chat says so' },
  kept: { what: 'Questions stay for 30 days' },
  alone: { what: 'Nothing' },
  good: { what: 'The worst mistake is a promise of money back' },
  after: { what: 'Support reads a sample each week', who: 'Support team' },
};
// The topics 1, 7 and 11 answer the risks 7, 1 and 3.
const FROM_TOPIC = ['LLM01:2026', 'LLM03:2026', 'LLM07:2026'];

// A finished feature. changes: { [id of a topic or code of a risk]: parts }
const done = (changes = {}, fields = {}) => ({
  ...createItem(sheet, 'i1', NOW),
  does: 'Answers questions about returns from our policy',
  who: 'Customers of the web store',
  topics: TOPIC_IDS.map((topic) =>
    newRow(sheet, 'topics', topic, {
      topic,
      needed: 'yes',
      ...WHAT[topic],
      ...changes[topic],
    }),
  ),
  risks: CODES.map((risk) =>
    newRow(sheet, 'risks', risk, {
      risk,
      ...(FROM_TOPIC.includes(risk)
        ? {}
        : { applies: 'no', why: 'It is not that kind of feature' }),
      ...changes[risk],
    }),
  ),
  ...fields,
});
// A feature with one topic.
const one = (topic, parts) => ({
  ...createItem(sheet, 'i1', NOW),
  topics: [newRow(sheet, 'topics', 't1', { topic, needed: 'yes', ...parts })],
});
const only = (item, nr) => findingsOf(item).filter((found) => found.nr === nr);
const flags = (nr, item, words) =>
  expect(only(item, nr)).toEqual([{ nr, row: 't1', words, isKept: false }]);

describe('the sheet', () => {
  test('AC-1: it has the names of the spec', () => {
    expect(sheet).toMatchObject({
      key: 'features',
      untitled: 'Untitled feature',
      ready: 'Ready to discuss',
    });
    expect(createItem(sheet, 'i1', NOW)).toMatchObject({
      title: 'Untitled feature',
      does: '',
      who: '',
      material: '',
      owner: '',
      topics: [],
      risks: [],
    });
  });

  test.each([
    ['topics', 40],
    ['risks', 20],
  ])('a feature has up to this many %s: %d', (table, limit) => {
    expect(sheet.tables[table].limit).toBe(limit);
  });

  test.each([
    ['feature', 'does', 400],
    ['feature', 'who', 200],
    ['feature', 'material', 400],
    ['feature', 'owner', 120],
    ['topics', 'name', 80],
    ['topics', 'what', 500],
    ['topics', 'measure', 200],
    ['topics', 'test', 200],
    ['topics', 'who', 120],
    ['topics', 'why', 200],
    ['risks', 'what', 500],
    ['risks', 'why', 500],
  ])('of a %s, "%s" has up to %d characters', (table, part, limit) => {
    const { parts } = sheet.tables[table] ?? { parts: sheet.fields };
    expect(parts[part].limit).toBe(limit);
  });

  test('AC-5: a title has up to 80 characters, and is never empty', () => {
    expect(renameItem(sheet, done(), 'x'.repeat(81)).title).toHaveLength(80);
    expect(renameItem(sheet, done(), '   ').title).toBe('Untitled feature');
  });
});

describe('AC-6: the 13 topics', () => {
  const add = (item) => {
    let nr = 0;
    return addTopics(item, () => `n${(nr += 1)}`);
  };
  const empty = createItem(sheet, 'i1', NOW);

  test('AC-6: they have the names of the spec, in its order', () => {
    expect(TOPICS.map(({ id, name }) => [id, name])).toEqual(
      ALL_TOPICS.map(([id, name]) => [id, name]),
    );
  });

  test.each(ALL_TOPICS)('AC-6: "%s" asks what the spec says', (id, _, asks) => {
    // The line about a law can be behind it, or apart.
    const topic = TOPICS.find((each) => each.id === id);
    expect(topic.asks.startsWith(asks)).toBe(true);
  });

  test('AC-6: all are added in their order, with the ten risks', () => {
    const item = add(empty);
    expect(item.topics.map(({ topic }) => topic)).toEqual(TOPIC_IDS);
    expect(item.risks.map(({ risk }) => risk)).toEqual(CODES);
    const ids = [...item.topics, ...item.risks].map(({ id }) => id);
    expect(new Set(ids).size).toBe(23);
    expect(empty.topics).toEqual([]);
  });

  test('AC-6: what is there already stays, and is not doubled', () => {
    const item = {
      ...empty,
      topics: [
        newRow(sheet, 'topics', 'mine', {
          topic: 'down',
          needed: 'yes',
          what: 'The form still works',
        }),
        newRow(sheet, 'topics', 'extra', { topic: 'own', name: 'Language' }),
      ],
      risks: [
        newRow(sheet, 'risks', 'known', {
          risk: 'LLM04:2026',
          applies: 'unknown',
        }),
      ],
    };
    const next = add(item);
    expect(next.topics).toHaveLength(14);
    expect(next.topics.map(({ topic }) => topic).sort()).toEqual(
      [...TOPIC_IDS, 'own'].sort(),
    );
    expect(next.topics).toContainEqual(item.topics[0]);
    expect(next.topics).toContainEqual(item.topics[1]);
    expect(next.risks.map(({ risk }) => risk).sort()).toEqual(CODES);
    expect(next.risks).toContainEqual(item.risks[0]);
  });

  test('AC-6: adding them twice changes nothing', () => {
    const item = add(empty);
    expect(add(item)).toEqual(item);
  });
});

describe('AC-7: 1, no number', () => {
  const HOW = 'How often, and how do you measure it?';
  const FAST = 'Within how many seconds?';

  test.each([
    ['The AI must be accurate', HOW],
    ['It has to be reliable', HOW],
    ['The AI should be good', HOW],
    ['The text will be correct', HOW],
    ['The text is high quality', HOW],
    ['It gives a correct answer', HOW],
    ['The AI must be fast', FAST],
  ])('AC-7: 1 is found in "%s"', (what, words) => {
    flags(1, one('wrong', { what }), words);
  });

  test('AC-7: 1 is found when the measure has no number', () => {
    const measure = 'A test each month';
    flags(1, one('good', { what: 'The AI must be accurate', measure }), HOW);
  });

  test.each([
    [
      'a number in it',
      { what: 'The AI must be accurate in 95 of 100 answers' },
    ],
    [
      'a number in the measure',
      { what: 'The AI must be accurate', measure: '19 of 20 are right' },
    ],
    ['seconds', { what: 'The AI must be fast, within 2 seconds' }],
    ['the verb "to correct"', { what: 'A colleague can correct the text' }],
    ['"not"', { what: 'It says that the text is not reliable' }],
    ['"no"', { what: 'There is no text that is reliable by itself' }],
    ['"if"', { what: 'If the text is correct, the button goes away' }],
    ['"when"', { what: 'When the text is good, a colleague sends it' }],
    ['"unless"', { what: 'A colleague reads it, unless the text is correct' }],
    ['other words', { what: 'The form still works' }],
  ])('AC-7: 1 leaves alone %s', (_, parts) => {
    expect(only(one('wrong', parts), 1)).toEqual([]);
  });
});

describe('AC-7: 2, the user will notice', () => {
  const WORDS =
    'People often trust an answer that sounds sure, also when it is wrong. What does the feature do to help them see it?';

  test.each([
    'The user will notice',
    'The customer will see it',
    'The visitor will report it',
    'People will tell us',
    'People can check',
  ])('AC-7: 2 is found in "%s"', (what) => {
    flags(2, one('wrong', { what }), WORDS);
  });

  test.each([
    'The user will notice, because the answer shows its source',
    'People can check it with the link under the answer',
    'The customer will report it with the button under the answer',
    'The user will see it, because a mark stands next to it',
    'A colleague reads it before it is sent, and the customer will see it after that',
    'The form still works',
  ])('AC-7: 2 leaves alone "%s"', (what) => {
    expect(only(one('wrong', { what }), 2)).toEqual([]);
  });
});

describe('AC-7: 3, a promise that it is never wrong', () => {
  const WORDS =
    'Every AI is wrong sometimes. Say how often it may be, and what happens then.';

  test.each([
    'The AI is always right',
    'The answers are always correct',
    'The AI is never wrong',
    'The AI never makes mistakes',
    'The answers are 100% accurate',
    'The answers are 100 percent accurate',
    'The answers are error-free',
    'The answers are guaranteed to be right',
  ])('AC-7: 3 is found in "%s"', (what) => {
    flags(3, one('wrong', { what }), WORDS);
  });

  test.each([
    'The AI is not always right, and the page says so',
    'We never say that the AI is always right',
    "We don't promise that the answers are always correct",
    'The total on the receipt is always correct',
    'The form is always open',
  ])('AC-7: 3 leaves alone "%s"', (what) => {
    expect(only(one('wrong', { what }), 3)).toEqual([]);
  });
});

describe('AC-7: 4, nobody is named', () => {
  const NOBODY = [
    '',
    '   ',
    'someone',
    'Somebody',
    'anyone',
    'team',
    'TBD',
    'to be decided',
    'AI',
    'the AI',
    'the system',
    'nobody',
    'n/a',
  ];

  test.each(
    ['person', 'after'].flatMap((topic) => NOBODY.map((who) => [topic, who])),
  )('AC-7, AC-8: 4 is found at "%s" with "%s"', (topic, who) => {
    const item = one(topic, { what: 'It can be switched off', who });
    flags(4, item, 'Which team or role?');
  });

  test.each([
    ['person', 'The AI team'],
    ['person', 'Support team'],
    ['after', 'Head of support'],
    ['after', 'José'],
    ['down', ''],
    ['own', 'someone'],
  ])('AC-7: 4 leaves alone "%s" with "%s"', (topic, who) => {
    const item = one(topic, { what: 'It can be switched off', who });
    expect(only(item, 4)).toEqual([]);
  });
});

describe('AC-7: 5, an action without a limit', () => {
  const WORDS =
    'Up to which amount, and how many a day? Or must it ask somebody first?';

  test.each([
    'It can refund customers',
    'It can send a message',
    'It can change the address',
    'Cancel and delete',
    'It can publish a page',
  ])('AC-7: 5 is found in "%s"', (what) => {
    flags(5, one('alone', { what }), WORDS);
  });

  test.each([
    'It can refund up to 50 euros',
    'It can only send a draft',
    'It can send a message after approval',
    'It can send a message when they confirm it',
    'It may not send a message',
    'Nothing',
    'It can search the policy and show a page',
  ])('AC-7: 5 leaves alone "%s"', (what) => {
    expect(only(one('alone', { what }), 5)).toEqual([]);
  });

  test('AC-7: 5 is only for that topic', () => {
    const item = one('down', { what: 'We send a message' });
    expect(only(item, 5)).toEqual([]);
  });
});

describe('AC-7: 6, a number without a test', () => {
  const WORDS =
    'How will you find out if it gets there? Say on which questions, and who judges them. The AI test set builder can help.';

  test.each([
    '95% of the answers are right',
    '19 of 20 answers are right',
    '1 in 50 answers may be wrong',
  ])('AC-7: 6 is found in "%s"', (what) => {
    flags(6, one('good', { what }), WORDS);
    flags(6, one('good', { what, test: '   ' }), WORDS);
  });

  test.each([
    [
      'a test',
      'good',
      { what: '95% of the answers are right', test: 'Support judges 50' },
    ],
    ['no share', 'good', { what: 'It works in 3 languages' }],
    ['another topic', 'wrong', { what: '95% of the answers are right' }],
    ['no number', 'good', { what: 'The worst mistake is a promise' }],
  ])('AC-7: 6 leaves alone %s', (_, topic, parts) => {
    expect(only(one(topic, parts), 6)).toEqual([]);
  });
});

describe('R8: keeping something with a reason', () => {
  test.each([
    [1, 'wrong', { what: 'The AI must be accurate' }],
    [2, 'wrong', { what: 'The user will notice' }],
    [3, 'wrong', { what: 'The AI is always right' }],
    [4, 'after', { what: 'We read a sample' }],
    [5, 'alone', { what: 'It can send a message' }],
    [6, 'good', { what: '95% of the answers are right' }],
  ])('R8: %d can be kept', (nr, topic, parts) => {
    const isKept = (why) => only(one(topic, { ...parts, why }), nr)[0].isKept;
    expect(isKept('The law says so')).toBe(true);
    expect(isKept('   ')).toBe(false);
  });

  test('AC-8: nobody at "A person takes over" is never kept', () => {
    const item = one('person', {
      what: 'It can be switched off',
      why: 'It is a small feature',
    });
    expect(only(item, 4)[0].isKept).toBe(false);
  });

  test('a finished feature has nothing that was found', () => {
    expect(findingsOf(done())).toEqual([]);
  });
});

describe('R9: a risk and its topic', () => {
  const answer = (changes, code) => {
    const item = done(changes);
    return riskOf(
      item,
      item.risks.find(({ risk }) => risk === code),
    );
  };

  test.each([
    ['LLM01:2026', 'trick'],
    ['LLM03:2026', 'alone'],
    ['LLM07:2026', 'wrong'],
  ])('R9: %s takes over the answer of "%s"', (code, topic) => {
    expect(answer({}, code)).toEqual({
      applies: 'yes',
      what: WHAT[topic].what,
      isFromTopic: true,
    });
  });

  test.each([
    ['is not needed', { needed: 'no', why: 'It reads nothing' }],
    ['has no choice yet', { needed: '' }],
    ['has no words', { what: '' }],
    ['has only spaces', { what: '   ' }],
  ])('R9: it has its own answer when the topic %s', (_, parts) => {
    const own = { applies: 'yes', what: 'It reads only our own pages' };
    expect(answer({ trick: parts }, 'LLM01:2026')).toMatchObject({
      applies: '',
      isFromTopic: false,
    });
    expect(answer({ trick: parts, 'LLM01:2026': own }, 'LLM01:2026')).toEqual({
      ...own,
      isFromTopic: false,
    });
  });

  test.each(CODES.filter((code) => !FROM_TOPIC.includes(code)))(
    'R9: %s never takes over an answer',
    (code) => {
      expect(answer({ [code]: { applies: '', why: '' } }, code)).toMatchObject({
        applies: '',
        isFromTopic: false,
      });
    },
  );
});

describe('AC-16: the status and the callout', () => {
  const expectStep = (item, [status, message, action]) => {
    expect(sheet.status(item)).toBe(status);
    expect(nextStep(item)).toMatchObject({ message, action });
  };
  const DESCRIBE = [
    'Describe the feature',
    'What does the AI do, and for whom?',
    'Go to "What it does"',
  ];
  const ADD = [
    'Add the topics',
    "Go through 13 things that people forget with AI. For each one, say what should happen, or why it doesn't matter.",
    'Add the 13 topics',
  ];
  const LOOK_AT = [
    'Look at every topic',
    'What should happen when the AI is wrong? If it doesn\'t matter here, choose "No" and say why.',
    'Go to that topic',
  ];
  const WHY = [
    "Say why it isn't needed",
    'Why doesn\'t "It is slow" matter here? Someone will ask.',
    'Go to that topic',
  ];
  const SAY = [
    'Say what should happen',
    'What should happen when the AI is down?',
    'Go to that topic',
  ];
  const NAME = [
    'Name who takes over',
    'Who can step in when it goes wrong? Name a team or a role.',
    'Go to "A person takes over"',
  ];
  const FOUND = [
    'Look at what was found',
    '"The AI must be accurate" has no number. How often, and how do you measure it?',
    'Go to that topic',
  ];
  const RISKS = [
    'Go through the risks',
    '10 of the 10 known risks are left. Which texts does it read that somebody else wrote, and what is the most that an order hidden in one could make it do?',
    'Go to "Known risks"',
  ];
  const DO_ABOUT = [
    'Go through the risks',
    'You said that this risk applies. What do you do about it?',
    'Go to that risk',
  ];

  test('AC-16: everything is missing, and is filled in from the top down', () => {
    const changes = {
      wrong: { needed: '', what: 'The AI must be accurate' },
      slow: { needed: 'no', what: '' },
      down: { what: '' },
      person: { who: '' },
      'LLM02:2026': { applies: '', why: '' },
    };
    const nothing = { does: '', who: '', topics: [], risks: [] };
    const change = (topic, parts) => {
      changes[topic] = { ...changes[topic], ...parts };
      return done(changes);
    };
    expectStep(done({}, nothing), DESCRIBE);
    expectStep(done({}, { topics: [], risks: [] }), ADD);
    expectStep(done(changes), LOOK_AT);
    expectStep(change('wrong', { needed: 'yes' }), WHY);
    expectStep(change('slow', { why: 'It works at night' }), SAY);
    expectStep(change('down', { what: 'The form still works' }), NAME);
    expectStep(change('person', { who: 'Support team' }), FOUND);
    expectStep(change('wrong', { why: 'We measure it later' }), [
      RISKS[0],
      '1 of the 10 known risks is left. Which private or secret things can it get at, and who could see them in an answer or in a log?',
      RISKS[2],
    ]);
    const last = change('LLM02:2026', { applies: 'unknown' });
    expect(sheet.status(last)).toBe('Ready to discuss');
  });

  test.each([
    ['what it does', { does: '' }],
    ['what it does, only spaces', { does: '   ' }],
    ['for whom', { who: '' }],
    ['for whom, only spaces', { who: ' \n ' }],
  ])('AC-16: nothing under %s', (_, fields) => {
    expectStep(done({}, fields), DESCRIBE);
  });

  test('AC-16: a reason of only spaces is none', () => {
    expectStep(done({ slow: { needed: 'no', why: '  ' } }), WHY);
  });

  test('AC-16: only spaces say nothing about what should happen', () => {
    expectStep(done({ down: { what: '  ' } }), SAY);
  });

  test.each(['', 'the AI', 'nobody'])(
    'AC-8: "%s" takes over, and no reason closes it',
    (who) => {
      expectStep(done({ person: { who } }), NAME);
      expectStep(done({ person: { who, why: 'It is small' } }), NAME);
    },
  );

  test('R1: "A person takes over" can not be answered with "No"', () => {
    const item = done({
      person: { needed: 'no', who: '', why: 'It is small' },
    });
    expect(sheet.status(item)).not.toBe('Ready to discuss');
    expect(nextStep(item)).not.toBeNull();
  });

  test('AC-16: nobody is named for after the launch', () => {
    const item = done({ after: { who: 'TBD' } });
    expect(sheet.status(item)).toBe('Look at what was found');
    const kept = done({ after: { who: 'TBD', why: 'We hire somebody' } });
    expect(sheet.status(kept)).toBe('Ready to discuss');
  });

  test('AC-12, AC-16: a risk with "Yes" and nothing written', () => {
    const risk = { applies: 'yes', what: '', why: '' };
    expectStep(done({ 'LLM02:2026': risk }), DO_ABOUT);
    expectStep(done({ 'LLM02:2026': { ...risk, what: '  ' } }), DO_ABOUT);
  });

  test.each(['', '   '])(
    'AC-16: a risk with "No" and the reason "%s"',
    (why) => {
      const item = done({ 'LLM02:2026': { applies: 'no', why } });
      expect(sheet.status(item)).toBe('Go through the risks');
      expect(nextStep(item)).not.toBeNull();
    },
  );

  test('AC-16: a risk has to be answered when its topic is not needed', () => {
    const topic = { needed: 'no', what: '', why: 'It reads nothing' };
    expectStep(done({ trick: topic }), [
      RISKS[0],
      `1 of the 10 known risks is left. ${RISKS[1].split('left. ')[1]}`,
      RISKS[2],
    ]);
    const risk = { applies: 'no', why: 'It reads nothing' };
    expect(sheet.status(done({ trick: topic, 'LLM01:2026': risk }))).toBe(
      'Ready to discuss',
    );
  });

  test.each([
    ['everything has an answer', done()],
    [
      'what is not needed has a reason',
      done({ old: { needed: 'no', what: '', why: 'It never changes' } }),
    ],
    [
      'a risk applies, with words',
      done({
        'LLM02:2026': { applies: 'yes', what: 'It has no names', why: '' },
      }),
    ],
    [
      'a risk is not known',
      done({ 'LLM02:2026': { applies: 'unknown', why: '' } }),
    ],
    ['material and owner are empty', done({}, { material: '', owner: '' })],
  ])('AC-17: it is ready to discuss when %s', (_, item) => {
    expect(sheet.status(item)).toBe('Ready to discuss');
    expect(nextStep(item)).toBeNull();
  });
});

describe('R4: the counts', () => {
  const shown = (item) =>
    counts(item).map(
      ({ count, words }) => `${count.toLocaleString('en-US')} ${words}`,
    );
  const own = (name, parts) => ({ topic: 'own', name, ...parts });
  const rows = (...topics) => ({
    ...createItem(sheet, 'i1', NOW),
    topics: topics.map((parts, index) =>
      newRow(sheet, 'topics', `t${index + 1}`, parts),
    ),
  });

  test('R4: a count of zero shows too', () => {
    expect(shown(rows())).toEqual([
      '0 requirements',
      '0 to answer',
      '0 to look at',
    ]);
  });

  test('R4: requirements, topics without an answer, and findings without a reason', () => {
    const item = rows(
      own('One', { needed: 'yes', what: 'The form still works' }),
      own('Two', { needed: 'yes', what: 'The AI must be accurate' }),
      own('Three', {
        needed: 'yes',
        what: 'The AI must be accurate',
        why: 'We measure it later',
      }),
      own('Four', { needed: 'no', why: 'It is small' }),
      own('Five', {}),
      own('Six', {}),
    );
    expect(shown(item)).toEqual([
      '3 requirements',
      '2 to answer',
      '1 to look at',
    ]);
  });

  test('R4: one requirement', () => {
    const item = rows(own('One', { needed: 'yes', what: 'The form works' }));
    expect(shown(item)[0]).toBe('1 requirement');
  });
});

// What a feature says, without its ids.
const without = (row) =>
  Object.fromEntries(Object.entries(row).filter(([part]) => part !== 'id'));
const said = ({ title, does, who, material, owner, topics, risks }) => ({
  title,
  does,
  who,
  material,
  owner,
  // The name of one of the 13 is that of the topic, so it may be there or not.
  topics: topics.map((row) => ({
    ...without(row),
    name: row.topic === 'own' ? row.name : '',
  })),
  risks: risks.map(without),
});

describe('the files of the tool itself', () => {
  const ODD = {
    title: 'Answers about returns',
    material: '=The policy, "2027"',
    owner: 'Head of support',
  };
  const old = (code, parts) =>
    newRow(sheet, 'risks', code, { risk: code, ...parts });
  const features = [
    done(
      {
        down: {
          what: '=1+1, or "two"?',
          measure: '-5 percent',
          test: '+3',
          who: '@support',
        },
        old: { needed: 'no', what: '', why: 'It never, ever changes' },
      },
      ODD,
    ),
    done(
      {},
      {
        ...ODD,
        topics: [
          newRow(sheet, 'topics', 't1', {
            topic: 'own',
            name: 'Où, \u{1F680}',
            needed: 'yes',
            what: 'It works',
          }),
        ],
        risks: [
          old('LLM07:2025', { applies: 'yes', what: 'It has no secrets' }),
          old('LLM01:2026', { applies: 'unknown' }),
        ],
      },
    ),
    { ...createItem(sheet, 'i3', NOW), title: 'Empty' },
  ];
  const data = { features, selectedId: null };
  const csv = toCsv(csvColumns(sheet), csvRows(sheet, data));

  test('AC-23: the CSV has the columns in the order of the spec', () => {
    expect(csvColumns(sheet).map(({ label }) => label)).toEqual([
      'feature',
      'what it does',
      'for whom',
      'where its material comes from',
      'who owns it',
      'row kind',
      'row',
      'topic or risk',
      'is it needed',
      'what should happen',
      'how you measure it',
      'how the number is tested',
      'who',
      'why',
      'number',
      'found',
      'missing',
      'feature number',
    ]);
  });

  test('AC-23: each topic and risk has a row, and an empty feature one', () => {
    // 13 + 10, then 1 + 2, then 1
    expect(csvRows(sheet, data)).toHaveLength(27);
  });

  test('AC-11, AC-27: what goes out as CSV comes back', () => {
    const { found, unused, unnamed } = fromCsv(sheet, csv);
    expect(found.map(({ problem }) => problem)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(found.map(({ value }) => said(value))).toEqual(features.map(said));
    expect([unused, unnamed]).toEqual([[], false]);
  });

  test.each([0, 1, 2])(
    'AC-11, AC-28: what is copied as Markdown comes back, %d',
    (index) => {
      const { found, leftOut } = fromText(
        sheet,
        toMarkdown(sheet, features[index]),
      );
      expect(found).toHaveLength(1);
      expect(leftOut).toBeFalsy();
      expect(found[0].problem).toBeUndefined();
      expect(said(found[0].value)).toEqual(said(features[index]));
    },
  );

  test('AC-28: the example of the spec can be pasted', () => {
    const text = `## Answers about returns

- **What it does:** Answers questions about returns from our policy
- **For whom:** Customers of the web store
- **Where its material comes from:** The returns policy, updated by the legal team
- **Who owns it:** Head of support

| Topic | Is it needed? | What should happen? | How do you measure it? | How is the number tested? | Who | Why |
| --- | --- | --- | --- | --- | --- | --- |
| It is down | Yes | The form still works, and a person reads it within a day | A test each month | | Support team | |
| The material is old | No | | | | | The policy changes once a year, and the page shows its date |

| Risk | Does it apply? | What we do, or why not |
| --- | --- | --- |
| LLM01:2026 Prompt Injection | Yes | It can only read the policy, and can't change an order |
`;
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].problem).toBeUndefined();
    expect(found[0].value).toMatchObject({
      title: 'Answers about returns',
      does: 'Answers questions about returns from our policy',
      who: 'Customers of the web store',
      material: 'The returns policy, updated by the legal team',
      owner: 'Head of support',
      topics: [
        {
          topic: 'down',
          needed: 'yes',
          what: 'The form still works, and a person reads it within a day',
          measure: 'A test each month',
          test: '',
          who: 'Support team',
          why: '',
        },
        {
          topic: 'old',
          needed: 'no',
          what: '',
          why: 'The policy changes once a year, and the page shows its date',
        },
      ],
      risks: [
        {
          risk: 'LLM01:2026',
          applies: 'yes',
          what: "It can only read the policy, and can't change an order",
        },
      ],
    });
  });

  test('R12: a code that is in neither list is named, and not imported', () => {
    const { found } = fromCsv(
      sheet,
      csv.replaceAll('LLM07:2025', 'LLM99:2025'),
    );
    expect(found[0].problem).toBeUndefined();
    expect(found[1].problem).toContain('LLM99:2025');
  });

  test('AC-31: a CSV without "feature" says which column is missing', () => {
    const read = fromCsv(sheet, 'what it does,for whom\nAnswers,Customers\n');
    expect(read.found).toBeUndefined();
    expect(read.problem).toContain('"feature"');
  });

  test('AC-32: a title of 80 characters is fine, and one of 81 is not', () => {
    const { found } = fromCsv(
      sheet,
      `feature,what it does\n${'a'.repeat(80)},One\n${'b'.repeat(81)},Two\n`,
    );
    expect(found).toHaveLength(2);
    expect(found[0].problem).toBeUndefined();
    expect(found[0].value.does).toBe('One');
    expect(found[1].problem).toContain('81 characters');
  });
});

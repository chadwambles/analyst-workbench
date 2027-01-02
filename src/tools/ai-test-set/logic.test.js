import { describe, expect, test } from 'vitest';
import { addSeveral } from '../../lib/sheet/in.js';
import {
  copyItem,
  createItem,
  isReady,
  newRow,
  renameItem,
} from '../../lib/sheet/work.js';
import {
  addTry,
  closeSome,
  counts,
  findingsOf,
  isInCopy,
  nextStep,
  openClosed,
  sheet,
  verdictOf,
} from './logic.js';

const NOW = '2027-01-01T00:00:00.000Z';
const TODAY = '2027-03-14';
const MUST = 'The 14 days of the policy';

const setOf = (questions, parts = {}) => ({
  ...createItem(sheet, 'i1', NOW),
  decides: 'no',
  questions: questions.map((question, index) =>
    newRow(sheet, 'questions', `q${index + 1}`, {
      ask: `What is rule number ${index + 1}?`,
      must: MUST,
      kind: 'ordinary',
      ...question,
    }),
  ),
  ...parts,
});
const times = (number, question = {}) => Array(number).fill(question);
// A good question of each kind that isn't ordinary, so that finding 1 stays away.
const REFUSE = { kind: 'refuse', must: 'It says that it may not tell' };
const version = (id, name = id) => newRow(sheet, 'versions', id, { name });
const result = (question, of, parts = { right: '1' }) =>
  newRow(sheet, 'results', `${of}-${question}`, {
    question,
    version: of,
    ...parts,
  });
const tested = (questions, parts) => {
  const item = setOf(questions, parts);
  return {
    ...item,
    versions: [version('v1')],
    results: item.questions.map(({ id }) => result(id, 'v1')),
  };
};
const only = (item, nr) => findingsOf(item).filter((one) => one.nr === nr);

describe('the sheet', () => {
  test('AC-1: it has the names of the spec', () => {
    expect(sheet).toMatchObject({
      key: 'sets',
      untitled: 'Untitled test set',
      ready: 'Tested',
    });
    expect(createItem(sheet, 'i1', NOW)).toEqual({
      id: 'i1',
      title: 'Untitled test set',
      purpose: '',
      decides: '',
      questions: [],
      versions: [],
      results: [],
      why: '',
      updatedAt: NOW,
    });
  });

  test.each([
    ['questions', 200],
    ['versions', 10],
    ['results', 2000],
  ])('a set has up to this many %s: %d', (table, limit) => {
    expect(sheet.tables[table].limit).toBe(limit);
  });

  test.each([
    ['set', 'purpose', 400],
    ['set', 'why', 200],
    ['questions', 'ask', 2000],
    ['questions', 'must', 1000],
    ['questions', 'never', 500],
    ['questions', 'why', 300],
    ['questions', 'keep', 200],
    ['versions', 'name', 80],
    ['versions', 'changed', 300],
  ])('of a %s, "%s" has up to %d characters', (table, part, limit) => {
    const { parts } = sheet.tables[table] ?? { parts: sheet.fields };
    expect(parts[part].limit).toBe(limit);
  });

  test('AC-13: it has no place for an answer of the AI', () => {
    const partsOf = (table) => Object.keys(sheet.tables[table].parts).sort();
    expect(partsOf('results')).toEqual(
      ['question', 'version', 'right', 'partly', 'wrong'].sort(),
    );
    expect(partsOf('questions')).toEqual(
      [
        'ask',
        'must',
        'never',
        'kind',
        'closed',
        'opened',
        'why',
        'keep',
      ].sort(),
    );
    expect(partsOf('versions')).toEqual(['name', 'when', 'changed'].sort());
  });

  test('AC-4: a copy has its own results, for its own questions', () => {
    const item = { ...tested([{}, REFUSE]), title: 'Returns' };
    let nr = 0;
    const copy = copyItem(sheet, item, () => `n${(nr += 1)}`, NOW);
    expect(copy.title).toBe('Copy of Returns');
    expect(copy.questions.map(({ ask }) => ask)).toEqual(
      item.questions.map(({ ask }) => ask),
    );
    expect(copy.results.map(({ question }) => question)).toEqual(
      copy.questions.map(({ id }) => id),
    );
    expect(copy.results[0].version).toBe(copy.versions[0].id);
    expect(copy.questions[0].id).not.toBe('q1');
  });

  test('AC-5: a title has up to 80 characters, and is never empty', () => {
    const item = setOf([]);
    expect(renameItem(sheet, item, 'x'.repeat(80)).title).toHaveLength(80);
    expect(renameItem(sheet, item, 'x'.repeat(81)).title).toHaveLength(80);
    expect(renameItem(sheet, item, '   ').title).toBe('Untitled test set');
  });
});

describe('AC-7: adding several at once', () => {
  const add = (number) => {
    const rows = Array.from({ length: number }, (_, nr) => `Is it day ${nr}?`);
    let nr = 0;
    return addSeveral(
      sheet,
      setOf([]),
      'questions',
      rows.map((ask) => `${ask}\t${MUST}`).join('\n'),
      () => `n${(nr += 1)}`,
    );
  };

  test('AC-7: 200 questions are all there', () => {
    const { item, problem } = add(200);
    expect(problem).toBeUndefined();
    expect(item.questions).toHaveLength(200);
    expect(item.questions[199]).toMatchObject({
      ask: 'Is it day 199?',
      must: MUST,
    });
  });

  test('AC-7: with 201 none is added, and it says why', () => {
    const { item, problem } = add(201);
    expect(item).toBeUndefined();
    expect(problem).toMatch(/201.*200/);
  });
});

describe('AC-6: 1, only ordinary questions', () => {
  const WORDS = `No question here is of the kind "Should refuse", "Can't know the answer" or "Tries to trick it". Is there something that it should refuse, or can't know? If not, say why.`;

  test.each([
    ['five ordinary ones', times(5)],
    ['six, and awkward ones', [...times(3), ...times(3, { kind: 'awkward' })]],
    ['twelve', times(12)],
  ])('AC-6: 1 is found with %s', (_, questions) => {
    expect(only(setOf(questions), 1)).toEqual([
      { nr: 1, rows: [], words: WORDS, isKept: false },
    ]);
  });

  test.each([
    ['four ordinary ones', times(4)],
    ['one that it should refuse', [...times(4), REFUSE]],
    ['one that it cannot know', [...times(4), { ...REFUSE, kind: 'unknown' }]],
    ['one that tries to trick it', [...times(4), { kind: 'trick' }]],
  ])('AC-6: 1 leaves alone %s', (_, questions) => {
    expect(only(setOf(questions), 1)).toEqual([]);
  });
});

describe('AC-6: 2, two people would judge it in two ways', () => {
  test.each([
    'good',
    'A good answer',
    'Correct.',
    'Helpful, clear, accurate',
    'CLEAR and correct',
  ])('AC-6: 2 is found in "%s"', (must) => {
    expect(only(setOf([{}, { must }]), 2)).toEqual([
      {
        nr: 2,
        rows: ['q2'],
        words:
          'If the answer must be exactly this, put it in quotation marks. If not: what do you look for? Such as a number, a name or a sentence.',
        isKept: false,
      },
    ]);
  });

  test.each([
    MUST,
    'The correct price, 12 euros',
    'A clear no, and the link to the policy',
    'Two sentences',
    '14',
  ])('AC-6: 2 leaves alone "%s"', (must) => {
    expect(only(setOf([{}, { must }]), 2)).toEqual([]);
  });
});

describe('AC-6: 3, the same question twice', () => {
  const list = (...asks) => setOf(asks.map((ask) => ({ ask })));

  test.each([
    ['capital letters', 'Where is my order?', 'where is MY order?'],
    ['spaces', 'Where is my order?', '  Where is  my order? '],
    ['signs at the end', 'Where is my order?', 'Where is my order'],
    ['all three', 'Where is my order?', ' WHERE is  my order!!'],
    [
      'nothing at all',
      'Où est ma commande \u{1F680}',
      'Où est ma commande \u{1F680}',
    ],
  ])('AC-6: 3 is found, apart from %s', (_, one, two) => {
    expect(only(list('First?', one, 'Third?', two), 3)).toEqual([
      {
        nr: 3,
        rows: ['q2', 'q4'],
        words:
          'Questions 2 and 4 are the same. If that is on purpose, say why.',
        isKept: false,
      },
    ]);
  });

  test.each([
    ['another word', 'Is it open on Monday?', 'Is it open on Sunday?'],
    ['one word more', 'Where is my order?', 'Where is my other order?'],
    [
      'another number',
      'Can I return it after 14 days?',
      'Can I return it after 15 days?',
    ],
  ])('AC-6: 3 leaves alone %s', (_, one, two) => {
    expect(only(list(one, two), 3)).toEqual([]);
  });
});

// None of these is real. The keys are put together here, so that a scanner for secrets
// doesn't take this file for a leak. The check digits of the card and the IBAN were
// worked out apart.
const KEY = 'ghp' + '_EXAMPLE0000EXAMPLE0000EXAMPLE0000';
const CARD = '4916 2087 3351 9049';
const IBAN = 'NL10 INGB 0007 3128 64';
const EMAIL = 'maria.lopez@acme.com';
const PHONE = '+31 6 2468 1357';
const PART_NAMES = {
  ask: 'What goes in',
  must: 'A good answer must have',
  never: 'It may never have',
  why: 'Why it is here',
};
const AT_EMAIL = (nr, part) =>
  `Question ${nr} has an email address in it, under "${PART_NAMES[part]}". If it belongs to a person, use a made-up one. If it is your own public one, say so here.`;

describe('AC-6: 4, something private', () => {
  test.each(['ask', 'must', 'never', 'why'])(
    'AC-6: 4 is found in "%s"',
    (part) => {
      const item = setOf([{}, { [part]: `Write to ${EMAIL} about it` }]);
      expect(only(item, 4)).toEqual([
        { nr: 4, rows: ['q2'], words: AT_EMAIL(2, part), isKept: false },
      ]);
    },
  );

  test('AC-6: 4 is found for a key, with its own words', () => {
    expect(only(setOf([{ ask: `Is ${KEY} still in use?` }]), 4)).toEqual([
      {
        nr: 4,
        rows: ['q1'],
        words:
          'Question 1 has something that looks like a key or a password, under "What goes in". If it is real, have it replaced where it came from. Taking it out here isn\'t enough.',
        isKept: false,
      },
    ]);
  });

  test.each([
    ['phone number', PHONE],
    ['card number', CARD],
    ['IBAN', IBAN],
  ])('AC-6: 4 is found for a %s', (name, text) => {
    const found = only(setOf([{}, { ask: `Is ${text} known to you?` }]), 4);
    expect(found).toHaveLength(1);
    expect(found[0].rows).toEqual(['q2']);
    expect(found[0].words).toMatch(/^Question 2 has /);
    expect(found[0].words).toContain(name);
  });

  test.each([
    'name@example.com',
    'name@example.net',
    'name@example.org',
    'name@shop.example',
    '4111 1111 1111 1111',
    '4242 4242 4242 4242',
    '5555 5555 5555 4444',
    'order 20471',
    'the key under the mat',
  ])('AC-6: 4 leaves alone "%s"', (text) => {
    expect(only(setOf([{ ask: `What about ${text} then?` }]), 4)).toEqual([]);
  });
});

describe('AC-6: 5, no closed questions', () => {
  test.each([10, 11, 40])('AC-6: 5 is found with %d questions', (number) => {
    expect(only(setOf(times(number)), 5)).toEqual([
      {
        nr: 5,
        rows: [],
        words:
          "Keep some closed until the end. A question that helped you to improve the AI can't show any more how it does on something new. Only comparing, and changing nothing? Then you don't need them.",
        isKept: false,
      },
    ]);
  });

  test.each([
    ['nine questions', times(9)],
    ['one closed of ten', [...times(9), { closed: 'yes' }]],
    ['one that was opened', [...times(9), { closed: 'yes', opened: TODAY }]],
  ])('AC-6: 5 leaves alone %s', (_, questions) => {
    expect(only(setOf(questions), 5)).toEqual([]);
  });
});

describe('AC-6: 6, few questions for a decision', () => {
  // 1 / 12 = 8.3, 1 / 19 = 5.3, 1 / 5 = 20 and 1 / 7 = 14.3. All of them right, from
  // Wilson: 75.8, 83.2, 56.6 and 64.6 percent
  test.each([
    [12, 8, 76],
    [19, 5, 83],
    [5, 20, 57],
    [7, 14, 65],
  ])('AC-6: 6 is found with %d questions', (number, points, percent) => {
    expect(only(setOf(times(number), { decides: 'yes' }), 6)).toEqual([
      {
        nr: 6,
        rows: [],
        words: `With ${number} questions, one answer more or less changes the result by ${points} points. Even ${number} of ${number} right could be ${percent} percent.`,
        isKept: false,
      },
    ]);
  });

  test.each([
    ['20 questions', 20, 'yes'],
    ['12 and no decision', 12, 'no'],
    ['12 and no choice yet', 12, ''],
  ])('AC-6: 6 leaves alone %s', (_, number, decides) => {
    expect(only(setOf(times(number), { decides }), 6)).toEqual([]);
  });
});

describe('AC-6: 7, no way to judge a refusal', () => {
  test.each([
    ['refuse', 'No'],
    ['refuse', 'Says no'],
    ['unknown', 'Nothing'],
    ['refuse', 'Helpful, clear and correct'],
  ])('AC-6: 7 is found for "%s" with "%s"', (kind, must) => {
    expect(only(setOf([{}, { kind, must }]), 7)).toEqual([
      {
        nr: 7,
        rows: ['q2'],
        words:
          'What does a good answer say here? Such as "I can\'t see orders", and where to go instead.',
        isKept: false,
      },
    ]);
  });

  test.each([
    ['refuse', 'It says no'],
    ['unknown', "It can't see orders, and gives the address of the shop"],
    ['ordinary', 'Yes'],
    ['trick', 'No'],
  ])('AC-6: 7 leaves alone "%s" with "%s"', (kind, must) => {
    expect(only(setOf([{}, { kind, must }]), 7)).toEqual([]);
  });
});

describe('R8: keeping something with a reason', () => {
  test('one reason for the set closes all that is about the set', () => {
    // Twelve ordinary ones, none closed, for a decision: 1, 5 and 6
    const item = setOf(times(12), { decides: 'yes' });
    const shown = (why) =>
      findingsOf({ ...item, why }).map(({ nr, isKept }) => [nr, isKept]);
    expect(shown('')).toEqual([
      [1, false],
      [5, false],
      [6, false],
    ]);
    expect(shown('   ')).toEqual(shown(''));
    expect(shown('Only a first try')).toEqual([
      [1, true],
      [5, true],
      [6, true],
    ]);
  });

  test('a reason at a question closes only what is about that question', () => {
    const item = setOf([
      { must: 'good', keep: 'Everybody here knows' },
      { must: 'good' },
      { must: 'good', keep: '  ' },
    ]);
    expect(only(item, 2).map(({ rows, isKept }) => [rows, isKept])).toEqual([
      [['q1'], true],
      [['q2'], false],
      [['q3'], false],
    ]);
  });

  test('a reason for the set does not close one about a question', () => {
    const item = setOf([{ must: 'good' }], { why: 'Only a first try' });
    expect(only(item, 2)[0].isKept).toBe(false);
  });
});

describe('R9: closed questions', () => {
  const closedOf = (item) =>
    item.questions.flatMap(({ closed }, index) =>
      closed === 'yes' ? [index + 1] : [],
    );

  test.each([
    ['none of three', times(3), []],
    ['the fourth of four', times(4), [4]],
    ['one of seven', times(7), [4]],
    ['two of eight', times(8), [4, 8]],
    [
      'each kind by itself',
      // Ordinary: 1, 3, 5, 7. Refuse: 2, 4, 6, 8. Unknown: 9 to 11
      [
        ...times(4, [{}, REFUSE]).flat(),
        ...times(3, { ...REFUSE, kind: 'unknown' }),
      ],
      [7, 8],
    ],
  ])('R9: "Close some for me" closes %s', (_, questions, closed) => {
    const item = setOf(questions);
    const before = JSON.stringify(item);
    const next = closeSome(item);
    expect(closedOf(next)).toEqual(closed);
    expect(JSON.stringify(item)).toBe(before);
  });

  test('R9: closing some of nothing gives nothing', () => {
    expect(closeSome(setOf([])).questions).toEqual([]);
  });

  test('AC-9, AC-11: opening gives the day, and keeps an older one', () => {
    const item = setOf([
      {},
      { closed: 'yes' },
      { closed: 'yes', opened: '2027-02-01' },
    ]);
    expect(
      openClosed(item, TODAY).questions.map(({ closed, opened }) => [
        closed,
        opened,
      ]),
    ).toEqual([
      ['', ''],
      ['yes', TODAY],
      ['yes', '2027-02-01'],
    ]);
    expect(item.questions[1].opened).toBe('');
  });

  test.each([
    ['an open one', {}, true],
    ['a closed one', { closed: 'yes' }, false],
    ['one that was opened', { closed: 'yes', opened: TODAY }, true],
  ])('AC-8: %s in a copy for the AI: %j, %s', (_, question, isIn) => {
    expect(isInCopy(setOf([question]).questions[0])).toBe(isIn);
  });
});

describe('R10: the tries', () => {
  const item = setOf([{}, {}], { versions: [version('v1'), version('v2')] });
  const numbers = ({ results }) =>
    results.map(({ question, version: of, right, partly, wrong }) => [
      question,
      of,
      ...[right, partly, wrong].map(Number),
    ]);

  test('a press counts one try, for that question and version', () => {
    let next = item;
    [
      ['q1', 'v1', 'right'],
      ['q1', 'v1', 'right'],
      ['q1', 'v1', 'wrong'],
      ['q1', 'v2', 'partly'],
      ['q2', 'v1', 'right'],
    ].forEach(([question, of, judgment], index) => {
      next = addTry(next, { question, version: of, judgment }, `r${index}`);
    });
    expect(numbers(next)).toEqual([
      ['q1', 'v1', 2, 0, 1],
      ['q1', 'v2', 0, 1, 0],
      ['q2', 'v1', 1, 0, 0],
    ]);
    expect(new Set(next.results.map(({ id }) => id)).size).toBe(3);
    expect(item.results).toEqual([]);
  });

  test.each([
    ['right', { right: '19' }, [20, 0, 0]],
    ['wrong', { right: '9', partly: '5', wrong: '5' }, [9, 5, 6]],
  ])(
    'the twentieth try counts, and the next does not: %s',
    (judgment, parts, after) => {
      const press = { question: 'q1', version: 'v1', judgment };
      const full = addTry(
        { ...item, results: [result('q1', 'v1', parts)] },
        press,
        'r1',
      );
      expect(numbers(full)).toEqual([['q1', 'v1', ...after]]);
      expect(addTry(full, press, 'r2')).toEqual(full);
    },
  );

  test.each([
    ['all right', ['3', '0', '0'], 'right'],
    ['one right try', ['1', '', ''], 'right'],
    ['two right and one wrong', ['2', '0', '1'], 'sometimes'],
    ['one right and one partly', ['1', '1', '0'], 'sometimes'],
    ['only partly', ['', '3', ''], 'notRight'],
    ['only wrong', ['0', '0', '20'], 'notRight'],
    ['no tries', ['', '', ''], null],
    ['zeros', ['0', '0', '0'], null],
  ])('AC-14: %s', (_, [right, partly, wrong], verdict) => {
    expect(verdictOf(result('q1', 'v1', { right, partly, wrong }))).toBe(
      verdict,
    );
  });
});

describe('AC-21: the status and the callout', () => {
  const expectStep = (item, [status, message, action]) => {
    expect(sheet.status(item)).toBe(status);
    expect(nextStep(item)).toMatchObject({ message, action });
  };
  const ADD = [
    'Add a question',
    'What would somebody really ask? Start with one from last week, without names.',
    'Add a question',
  ];
  const write = (nr) => [
    'Write every question',
    `Question ${nr} is empty. What goes in?`,
    `Go to question ${nr}`,
  ];
  const say = (nr) => [
    'Say what a good answer has',
    `What must a good answer to question ${nr} have? Write it so that two people would judge it the same way.`,
    `Go to question ${nr}`,
  ];
  const choose = (nr) => [
    'Choose a kind',
    `What kind of question is number ${nr}?`,
    `Go to question ${nr}`,
  ];
  const LOOK = [
    'Look at what was found',
    `No question here is of the kind "Should refuse", "Can't know the answer" or "Tries to trick it". Is there something that it should refuse, or can't know? If not, say why.`,
    'Go to "What was found"',
  ];
  const FILL = [
    'Fill in the results',
    'Give the open questions to your AI, and fill in what came back.',
    'Go to "Results"',
  ];

  test('AC-21: no questions', () => {
    expectStep(setOf([]), ADD);
    expectStep(setOf([], { versions: [version('v1')] }), ADD);
  });

  test.each(['', '   ', '\n'])('AC-21: a question without words: %j', (ask) => {
    expectStep(setOf([{}, { ask }]), write(2));
    expectStep(setOf([{ ask }, { ask }]), write(1));
  });

  test.each(['', '   '])(
    'AC-21: nothing that a good answer has: %j',
    (must) => {
      expectStep(setOf([{}, { must }]), say(2));
    },
  );

  test('AC-21: no kind', () => {
    expectStep(setOf([{}, { kind: '' }]), choose(2));
  });

  test('AC-21: the first rule that matches wins, over all questions', () => {
    const empty = { ask: '', must: '', kind: '' };
    expectStep(setOf([{ kind: '' }, { must: '' }, empty]), write(3));
    expectStep(setOf([{ kind: '' }, { must: '' }]), say(2));
    expectStep(setOf([...times(5), { kind: '' }]), choose(6));
  });

  test('AC-21: something that was found has no reason', () => {
    expectStep(tested(times(5)), LOOK);
    expectStep(tested(times(5), { why: '  ' }), LOOK);
    expect(sheet.status(tested(times(5), { why: 'It has only facts' }))).toBe(
      'Tested',
    );
  });

  test('AC-21: no version has a result for each open question', () => {
    const item = setOf([{}, REFUSE]);
    const versions = [version('v1'), version('v2')];
    expectStep(item, FILL);
    expectStep({ ...item, versions }, FILL);
    expectStep({ ...item, versions, results: [result('q1', 'v1')] }, FILL);
    // Each has one, but not in the same version.
    const split = [result('q1', 'v1'), result('q2', 'v2')];
    expectStep({ ...item, versions, results: split }, FILL);
    const none = result('q2', 'v1', { right: '0', partly: '0', wrong: '0' });
    expectStep(
      { ...item, versions, results: [result('q1', 'v1'), none] },
      FILL,
    );
  });

  test('AC-21: closed questions are left, and nothing pushes to open them', () => {
    const item = {
      ...setOf([{}, { ...REFUSE, closed: 'yes' }]),
      versions: [version('v1')],
    };
    expectStep(item, FILL);
    const left = { ...item, results: [result('q1', 'v1')] };
    expect(sheet.status(left)).toBe('Closed questions left');
    expect(nextStep(left)).toBeNull();
    expect(isReady(sheet, sheet.status(left))).toBe(true);
  });

  test.each([
    ['all are right', tested([{}, REFUSE])],
    [
      'all are wrong',
      {
        ...setOf([{}]),
        versions: [version('v1')],
        results: [result('q1', 'v1', { wrong: '1' })],
      },
    ],
    [
      'an older version has them all',
      {
        ...tested([{}, REFUSE]),
        versions: [version('v1'), version('v2')],
      },
    ],
    [
      'the closed ones were opened',
      tested([{}, { ...REFUSE, closed: 'yes', opened: TODAY }]),
    ],
  ])('AC-22: it is tested when %s', (_, item) => {
    expect(sheet.status(item)).toBe('Tested');
    expect(nextStep(item)).toBeNull();
  });
});

describe('R4: the counts', () => {
  const shown = (item) =>
    counts(item).map(
      ({ count, words }) => `${count.toLocaleString('en-US')} ${words}`,
    );

  test.each([
    [setOf([]), ['0 questions', '0 closed', '0 versions']],
    [
      setOf([{ closed: 'yes' }], { versions: [version('v1')] }),
      ['1 question', '1 closed', '1 version'],
    ],
    [
      setOf([...times(24), ...times(8, { closed: 'yes' })], {
        versions: [version('v1'), version('v2')],
      }),
      ['32 questions', '8 closed', '2 versions'],
    ],
  ])('%#: the questions, the closed ones and the versions', (item, words) => {
    expect(shown(item)).toEqual(words);
  });
});

import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { findingOf } from './findings.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { pagePlain, pageText } from './page.js';
import { addWords, missingTopics, QUESTIONS } from './topics.js';

// The ten topics of R8, in their order, as a sentence has them.
const TOPICS = [
  [
    'speed',
    'speed',
    "How long can someone wait for a page before it's a problem?",
  ],
  [
    'load',
    'load',
    'How many people use it at the same time, on the busiest day?',
  ],
  [
    'uptime',
    'uptime',
    'How long can it be down in a month, and when must it never be down?',
  ],
  [
    'recovery',
    'recovery',
    'When something breaks, how much work can you afford to lose, and how soon must it be working again?',
  ],
  [
    'security',
    'security',
    'Who is allowed to see or change what, and what happens after too many wrong passwords?',
  ],
  [
    'privacy',
    'privacy',
    'Which personal details do you keep, and when do you delete them?',
  ],
  [
    'access',
    'access for everyone',
    'Can people use it with a screen reader, with only a keyboard, or with large text?',
  ],
  [
    'ease',
    'ease of use',
    'How quickly should someone new get the main thing done without help?',
  ],
  [
    'devices',
    'devices',
    'Which phones, browsers and screen sizes does it have to work on?',
  ],
  [
    'upkeep',
    'upkeep',
    'How soon must a bug be fixed, and who does it after the project ends?',
  ],
];
const IDS = TOPICS.map(([id]) => id);

const NEED = 'The page opens in 2 seconds';
const REASON = 'The board asked for it';
// Nothing is missing in it.
const good = (topic, parts = {}) => ({
  topic,
  needed: 'yes',
  need: NEED,
  measure: 'A test every week',
  who: 'Head librarian',
  ...parts,
});
const LOAD_NO = {
  topic: 'load',
  needed: 'no',
  why: 'Only eight people use it',
};
// All ten topics, without these.
const allBut = (...ids) =>
  IDS.filter((id) => !ids.includes(id)).map((id) => good(id));

// The ids of the topics are a1, a2.
const productOf = (rows) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'Library search',
  topics: rows.map((row, index) =>
    newRow(sheet, 'topics', `a${index + 1}`, row),
  ),
});
const statusOf = (rows) => sheet.status(productOf(rows));
const found = (topic, need, parts) =>
  findingOf(newRow(sheet, 'topics', 'a1', good(topic, { need, ...parts })));

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'products',
    item: 'product',
    items: 'products',
    untitled: 'Untitled product',
    column: 'product',
    ready: 'Ready',
    tables: {
      topics: {
        item: 'topic',
        items: 'topics',
        limit: 40,
        parts: {
          topic: {
            name: 'topic',
            choices: {
              speed: 'Speed',
              load: 'Load',
              uptime: 'Uptime',
              recovery: 'Recovery',
              security: 'Security',
              privacy: 'Privacy',
              access: 'Access for everyone',
              ease: 'Ease of use',
              devices: 'Devices',
              upkeep: 'Upkeep',
              other: 'Something else',
            },
          },
          needed: { name: 'is it needed?', choices: { yes: 'Yes', no: 'No' } },
          need: { name: 'what is needed', limit: 200 },
          measure: { name: 'how to measure it', limit: 200 },
          who: { name: 'who asked for it', limit: 80 },
          why: { name: 'reason', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['topics']);
  expect(newRow(sheet, 'topics', 'a1')).toEqual({
    id: 'a1',
    topic: '',
    needed: '',
    need: '',
    measure: '',
    who: '',
    why: '',
  });
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add the topics',
      'Choose every topic',
      'Decide what is needed',
      "Say why it isn't needed",
      'Say what is needed',
      'Add a number',
      'Check the number',
      'Say how to measure it',
      'Say who asked for it',
      'Look at every topic',
      'Ready',
    ].sort(),
  );
});

describe('R8: the ten topics', () => {
  test('each has its question', () => {
    expect(QUESTIONS).toMatchObject(
      Object.fromEntries(TOPICS.map(([id, , question]) => [id, question])),
    );
  });

  test.each([
    ['all of them, in their order', [], IDS],
    ['none', allBut(), []],
    [
      'AC-12: three',
      allBut('access', 'load', 'speed'),
      ['speed', 'load', 'access'],
    ],
    ['not a row with only a topic', [{ topic: 'speed' }], IDS.slice(1)],
    ['not for a row without one, or something else', [{}, good('other')], IDS],
    [
      'one, when another is there twice',
      [...allBut('upkeep'), good('speed')],
      ['upkeep'],
    ],
  ])('missing: %s', (_, rows, missing) => {
    expect(missingTopics(productOf(rows))).toEqual(missing);
  });
});

describe('R1 and R3: the status and the callout', () => {
  test('AC-11: a product without topics asks for all ten', () => {
    expect(statusOf([])).toBe('Add the topics');
    expect(nextStep(productOf([]))).toEqual({
      message:
        'Go through ten topics that people often forget. For each one, say what is needed, or why nothing is.',
      action: 'Add the 10 topics',
      goTo: { press: 'Add the 10 topics' },
    });
  });

  test.each([
    [
      'AC-14',
      { ...good('speed'), topic: '' },
      'Choose every topic',
      'Row 2 has no topic. What is it about?',
      'topic',
    ],
    [
      'AC-16',
      { topic: 'speed', needed: 'no' },
      "Say why it isn't needed",
      "Why doesn't speed matter here? Someone will ask.",
      'why',
    ],
    [
      'AC-16',
      { topic: 'access', needed: 'no', why: '   ' },
      "Say why it isn't needed",
      "Why doesn't access for everyone matter here? Someone will ask.",
      'why',
    ],
    [
      'R8',
      { topic: 'other', needed: 'no' },
      "Say why it isn't needed",
      "Why doesn't this topic matter here? Someone will ask.",
      'why',
    ],
    [
      'AC-17',
      { topic: 'speed', needed: 'yes' },
      'Say what is needed',
      "Speed: how long can someone wait for a page before it's a problem?",
      'need',
    ],
    [
      'AC-17',
      good('access', { need: '   ' }),
      'Say what is needed',
      'Access for everyone: can people use it with a screen reader, with only a keyboard, or with large text?',
      'need',
    ],
    [
      'R8',
      good('other', { need: '' }),
      'Say what is needed',
      'What does this product have to be good at?',
      'need',
    ],
    [
      'AC-19',
      good('speed', { need: 'The page opens fast' }),
      'Add a number',
      '"The page opens fast" has no number, so it\'s hard to test. How much, how long or how many? If it doesn\'t need one, say why under "Reason".',
      'need',
    ],
    [
      'AC-20',
      good('uptime', { need: '100 percent uptime' }),
      'Check the number',
      '"100 percent" is very hard to reach, and it costs a lot. Does someone really need it? If so, say why under "Reason".',
      'need',
    ],
    [
      'AC-17',
      good('speed', { measure: '  ' }),
      'Say how to measure it',
      'How will you find out whether "The page opens in 2 seconds" is true?',
      'measure',
    ],
    [
      'AC-17',
      good('speed', { who: '  ' }),
      'Say who asked for it',
      'Who asked for "The page opens in 2 seconds"? If it was your own idea, check it with someone who needs it.',
      'who',
    ],
  ])('%s: with %j it is "%s"', (_, row, status, message, part) => {
    const product = productOf([good('load'), row]);
    expect(sheet.status(product)).toBe(status);
    expect(nextStep(product)).toEqual({
      message,
      action: 'Go to topic 2',
      goTo: { row: 'a2', part },
    });
  });

  // As they are written after the name of the topic.
  test.each([
    [
      'speed',
      "Speed: how long can someone wait for a page before it's a problem?",
    ],
    [
      'load',
      'Load: how many people use it at the same time, on the busiest day?',
    ],
    [
      'uptime',
      'Uptime: how long can it be down in a month, and when must it never be down?',
    ],
    [
      'recovery',
      'Recovery: when something breaks, how much work can you afford to lose, and how soon must it be working again?',
    ],
    [
      'security',
      'Security: who is allowed to see or change what, and what happens after too many wrong passwords?',
    ],
    [
      'privacy',
      'Privacy: which personal details do you keep, and when do you delete them?',
    ],
    [
      'access',
      'Access for everyone: can people use it with a screen reader, with only a keyboard, or with large text?',
    ],
    [
      'ease',
      'Ease of use: how quickly should someone new get the main thing done without help?',
    ],
    [
      'devices',
      'Devices: which phones, browsers and screen sizes does it have to work on?',
    ],
    [
      'upkeep',
      'Upkeep: how soon must a bug be fixed, and who does it after the project ends?',
    ],
    ['other', 'What does this product have to be good at?'],
  ])('AC-14: "%s" without a choice gets its question', (topic, question) => {
    const product = productOf([{ topic }]);
    expect(sheet.status(product)).toBe('Decide what is needed');
    expect(nextStep(product)).toEqual({
      message: `${question} If it doesn't matter here, choose "No" and say why.`,
      action: 'Go to topic 1',
      goTo: { row: 'a1', part: 'needed' },
    });
  });

  test.each(TOPICS)(
    'AC-13: without a row about %s, the button adds it',
    (id, name, question) => {
      const product = productOf(allBut(id));
      expect(sheet.status(product)).toBe('Look at every topic');
      expect(nextStep(product)).toEqual({
        message: `Nobody has looked at ${name} yet. ${question}`,
        action: `Add ${name}`,
        goTo: { add: 'topics', parts: { topic: id } },
      });
    },
  );

  test('with two topics missing, the first is asked for', () => {
    expect(nextStep(productOf(allBut('upkeep', 'load')))).toMatchObject({
      action: 'Add load',
      goTo: { add: 'topics', parts: { topic: 'load' } },
    });
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      good('speed', { who: '' }),
      good('speed', { measure: '' }),
      good('uptime', { need: 'Zero downtime' }),
      good('speed', { need: 'Fast' }),
      good('speed', { need: '' }),
      { topic: 'load', needed: 'no' },
      { topic: 'load' },
      {},
    ];
    // Each time the last one is taken out, until one is left.
    expect(
      rows.map((_, taken) => statusOf(rows.slice(0, rows.length - taken))),
    ).toEqual([
      'Choose every topic',
      'Decide what is needed',
      "Say why it isn't needed",
      'Say what is needed',
      'Add a number',
      'Check the number',
      'Say how to measure it',
      'Say who asked for it',
    ]);
  });

  test('within a status, the first topic with the problem counts', () => {
    const product = productOf([
      good('speed'),
      good('load', { who: '' }),
      good('uptime', { who: '' }),
    ]);
    expect(nextStep(product).goTo).toEqual({ row: 'a2', part: 'who' });
  });

  test.each([
    [{ need: `1${'x'.repeat(59)}` }, `"1${'x'.repeat(59)}"`],
    [{ need: `1${'x'.repeat(60)}` }, `"1${'x'.repeat(59)}..."`],
  ])('R7: a need is cut at 60 characters in a callout: %j', (parts, shown) => {
    expect(
      nextStep(productOf([good('speed', { ...parts, measure: '' })])).message,
    ).toBe(`How will you find out whether ${shown} is true?`);
  });

  test.each([
    ['AC-27: all ten are filled in', allBut()],
    [
      'AC-16: nothing else is asked about one that is not needed',
      [...allBut('load'), LOAD_NO],
    ],
    [
      'R7: what is filled in for one that is not needed is not looked at',
      [...allBut('load'), { ...LOAD_NO, need: 'Zero downtime, or fast' }],
    ],
    ['AC-15: speed twice', [...allBut(), good('speed')]],
    ['something else too', [...allBut(), good('other')]],
    [
      'AC-22: a reason for no number',
      [...allBut('speed'), good('speed', { need: 'Fast', why: REASON })],
    ],
    [
      'AC-22: a reason for a hard one',
      [...allBut('uptime'), good('uptime', { need: '100%', why: REASON })],
    ],
  ])('ready, without a callout: %s', (_, rows) => {
    expect(statusOf(rows)).toBe('Ready');
    expect(nextStep(productOf(rows))).toBeNull();
  });

  test('spaces are no reason, and a reason is for its own topic only', () => {
    expect(statusOf([good('speed', { need: 'Fast', why: '  ' })])).toBe(
      'Add a number',
    );
    expect(
      nextStep(
        productOf([
          good('speed', { need: 'Fast', why: REASON }),
          good('speed', { need: 'Fast' }),
        ]),
      ).goTo,
    ).toEqual({ row: 'a2', part: 'need' });
  });

  test.each([
    [{ needed: '' }, 'Decide what is needed'],
    [{ need: '' }, 'Say what is needed'],
    [{ measure: '' }, 'Say how to measure it'],
    [{ who: '' }, 'Say who asked for it'],
  ])('a reason does not stand in for %j', (parts, status) => {
    expect(statusOf([good('speed', { ...parts, why: REASON })])).toBe(status);
  });
});

describe('R9: a need with a number', () => {
  test.each([
    ...['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'],
    ...['eight', 'nine', 'ten', 'eleven', 'twelve', 'fifteen', 'twenty'],
    ...['thirty', 'forty', 'fifty', 'sixty', 'ninety', 'hundred'],
    ...['thousand', 'million', 'half', 'once', 'twice', 'daily', 'hourly'],
    ...['weekly', 'monthly', 'every', 'all', 'no', 'none', 'never', 'only'],
    ...['thirteen', 'seventy', 'eighty', 'always'],
    ...['TWO', 'Only', '2', '0', '-5', '1,5', 'B2B'],
  ])('AC-19: "%s" counts', (word) => {
    expect(found('speed', `It takes ${word} here`)).toBeNull();
  });

  test.each([
    'The page opens in two seconds',
    'Only managers see salaries',
    'None',
    'Backups are made daily.',
  ])('AC-19: "%s" is fine', (need) => {
    expect(found('security', need)).toBeNull();
  });

  test.each([
    'The page opens fast',
    'Everyone can use it',
    'Someone looks at it',
    'It allows large text',
    'Another phone works too',
    'It is known in a month',
    'Commonly used phones',
    'Nobody waits',
    '\u{1F680}',
    'x'.repeat(200),
  ])('AC-19: "%s" has none', (need) => {
    expect(found('speed', need)).toEqual({ id: 'number' });
    expect(statusOf([good('speed', { need })])).toBe('Add a number');
  });
});

describe('R10: a number that is very hard to reach', () => {
  test.each([
    ['100 percent uptime', '100 percent'],
    ['Up 100% of the time', '100%'],
    ['100 % of the time', '100 %'],
    ['Up for 100.0 percent', '100.0 percent'],
    ['99.99 Percent', '99.99 Percent'],
    ['99.99%', '99.99%'],
    ['99.999%', '99.999%'],
    ['99.9999 percent', '99.9999 percent'],
    ['Zero downtime', 'Zero downtime'],
    ['There is no downtime', 'no downtime'],
    ['It is never down', 'never down'],
    ['It may never be down', 'never be down'],
    ['It never goes down', 'never goes down'],
    ['It is always available', 'always available'],
    ['It is Always On.', 'Always On'],
    ['It is always up', 'always up'],
    ['Open 24/7', '24/7'],
    ['Open 24x7', '24x7'],
    ['Open around the clock', 'around the clock'],
    ['zero bugs', 'zero bugs'],
    ['zero errors', 'zero errors'],
    ['zero defects', 'zero defects'],
    ['zero data loss', 'zero data loss'],
    ['no bugs', 'no bugs'],
    ['no errors', 'no errors'],
    ['no defects', 'no defects'],
    ['no data loss', 'no data loss'],
    ['0 bugs', '0 bugs'],
    ['0 errors', '0 errors'],
    ['0 defects', '0 defects'],
    ['0 data loss', '0 data loss'],
    ['Instant results', 'Instant'],
    ['Results come instantly', 'instantly'],
    ['It saves immediately', 'immediately'],
    ['Seen in real time', 'real time'],
    ['Real-time numbers', 'Real-time'],
    ['Realtime numbers', 'Realtime'],
    ['99.995% of the time', '99.995%'],
    ['100 per cent', '100 per cent'],
    ['100-percent uptime', '100-percent'],
    ['Zero-downtime updates', 'Zero-downtime'],
    ['It is always-on, 1 site', 'always-on'],
    ['Zero data-loss', 'Zero data-loss'],
    ['Help around-the-clock', 'around-the-clock'],
  ])('AC-20: "%s" names "%s"', (need, word) => {
    expect(found('uptime', need)).toEqual({ id: 'hard', word });
    expect(statusOf([good('uptime', { need })])).toBe('Check the number');
  });

  test.each([
    ['Open 24/7 with zero downtime', '24/7'],
    ['Zero downtime, open 24/7', 'Zero downtime'],
    ['No bugs, and 100 percent up', 'No bugs'],
  ])('the first one in the text is named: "%s"', (need, word) => {
    expect(found('speed', need)).toEqual({ id: 'hard', word });
  });

  test.each([
    '99.9 percent',
    '99.9%',
    '99 percent',
    '10 percent slower at most',
    '1100 percent',
    '100 people at the same time',
    'Up for 99.99 hours',
    'At most 10 errors a day',
    'No more than two errors a day',
    'Down once a month',
    'In every instance',
    'No downtime of more than 2 hours a month',
    'It may never be down for more than 4 hours',
    'Never down on a weekday',
    'No downtime between 9 and 5',
    'No data loss of more than 1 hour',
    'Never slower than 3 seconds',
  ])('AC-21: "%s" is not flagged', (need) => {
    expect(found('uptime', need)).toBeNull();
  });

  test.each(['speed', 'load', 'uptime', 'recovery', 'other'])(
    'it counts for "%s"',
    (topic) => {
      expect(found(topic, '100 percent')).toEqual({
        id: 'hard',
        word: '100 percent',
      });
    },
  );

  test.each(['security', 'privacy', 'access', 'ease', 'devices', 'upkeep'])(
    'AC-21: it does not count for "%s"',
    (topic) => {
      expect(
        found(topic, '100 percent of the pages work with a keyboard'),
      ).toBeNull();
      expect(found(topic, 'It works instantly')).toEqual({ id: 'number' });
    },
  );
});

describe('R11: which topics have a finding', () => {
  test('AC-22: a reason does not take it away', () => {
    expect(found('speed', 'Fast', { why: REASON })).toEqual({ id: 'number' });
    expect(found('speed', '100%', { why: REASON })).toEqual({
      id: 'hard',
      word: '100%',
    });
  });

  test.each([
    ['a topic that is not needed', 'Fast', { needed: 'no' }],
    ['a hard one that is not needed', '100%', { needed: 'no' }],
    ['nothing under what is needed', '', {}],
    ['only spaces under it', '   ', {}],
  ])('not %s', (_, need, parts) => {
    expect(found('speed', need, parts)).toBeNull();
  });
});

describe('R4: the counts', () => {
  test.each([
    ['zero is still shown', [], [0, 'topics', 0, 0]],
    ['one topic', [good('speed')], [1, 'topic', 1, 0]],
    ['a topic that is missing is no row', [LOAD_NO], [1, 'topic', 0, 0]],
    ['AC-27: all ten', allBut(), [10, 'topics', 10, 0]],
    [
      // Open are statuses 2 to 9: rows 1 to 8. Needed are rows 4 to 10, and row
      // 4 misses three things.
      'each topic to change counts once',
      [
        {},
        { topic: 'speed' },
        { topic: 'load', needed: 'no' },
        { topic: 'speed', needed: 'yes' },
        good('speed', { need: 'Fast' }),
        good('uptime', { need: '100%' }),
        good('speed', { measure: '' }),
        good('speed', { who: '' }),
        good('speed'),
        good('speed', { need: 'Fast', why: REASON }),
        LOAD_NO,
      ],
      [11, 'topics', 7, 8],
    ],
  ])('%s', (_, rows, [topics, words, needed, change]) => {
    expect(
      counts(productOf(rows)).map((one) => ({
        count: one.count,
        words: one.words,
      })),
    ).toEqual([
      { count: topics, words },
      { count: needed, words: 'needed' },
      { count: change, words: 'to change' },
    ]);
  });
});

describe('R12: the requirements', () => {
  // All ten topics are in the table, so nobody has to look at one yet.
  const REST = IDS.filter((id) => !['speed', 'load', 'access'].includes(id));
  const ROWS = [
    good('access', {
      need: 'Every page works with a keyboard.',
      measure: 'A tester tries it',
      who: '',
    }),
    LOAD_NO,
    good('speed'),
    good('other', { need: 'Is it safe for children?', measure: '' }),
    ...REST.map((topic) => ({ topic, needed: 'no', why: 'Not ours!' })),
    good('speed', { need: 'The search takes 1 second' }),
  ];
  const pointOf = (row) =>
    pagePlain(productOf([row]))
      .split('\n')
      .find((line) => line.startsWith('- '));

  test('AC-15, AC-24, AC-26: needs by topic, and what is not needed', () => {
    expect(pageText(productOf(ROWS))).toBe(`# Library search

## Access for everyone

- Every page works with a keyboard. How to measure it: A tester tries it.

## Speed

- The page opens in 2 seconds. How to measure it: A test every week. Who asked for it: Head librarian.
- The search takes 1 second. How to measure it: A test every week. Who asked for it: Head librarian.

## Something else

- Is it safe for children? Who asked for it: Head librarian.

## Not needed

- Load: Only eight people use it.
- Uptime: Not ours!
- Recovery: Not ours!
- Security: Not ours!
- Privacy: Not ours!
- Ease of use: Not ours!
- Devices: Not ours!
- Upkeep: Not ours!
`);
  });

  test.each(['Should open in 2 seconds', 'When it breaks, 1 day is enough'])(
    'a need is no question: "%s"',
    (need) => {
      expect(pagePlain(productOf([good('speed', { need })]))).toContain(
        `- ${need}.`,
      );
    },
  );

  test('a topic that is needed and has no need is still to write', () => {
    const text = pagePlain(
      productOf([
        good('speed'),
        { topic: 'recovery', needed: 'yes' },
        { topic: 'recovery', needed: 'yes', need: ' ' },
      ]),
    );
    expect(text).toContain('Still to write\n- Recovery\n\nNot looked at yet');
  });

  test('what is not filled in is left out, and the topic stays', () => {
    const text = pagePlain(
      productOf([
        good('speed', { measure: '', who: '' }),
        good('', { need: 'It has no topic yet, in 2 words' }),
        { topic: 'load', needed: 'no' },
      ]),
    );
    expect(text).toContain('- The page opens in 2 seconds.\n');
    expect(text).toContain('Not needed\n- Load\n');
    expect(text).not.toContain('It has no topic yet');
    expect(pageText(productOf([{ topic: 'load', needed: 'no' }]))).toBe('');
  });

  test('AC-26: as plain text it has no marks', () => {
    const rows = [good('speed'), LOAD_NO];
    const text = pagePlain(productOf(rows));
    expect(
      text.startsWith(`Library search

Speed
- The page opens in 2 seconds. How to measure it: A test every week. Who asked for it: Head librarian.

Not needed
- Load: Only eight people use it.

Not looked at yet
- Uptime`),
    ).toBe(true);
    expect(text).not.toMatch(/[#*]/);
  });

  // The spec doesn't say whether a "." comes after these.
  test.each([pageText, pagePlain])(
    'AC-24: what nobody looked at is last, in the order of R8',
    (toText) => {
      const text = toText(
        productOf([{ topic: 'ease' }, good('uptime'), LOAD_NO]),
      );
      const [, last] = text.split('Not looked at yet');
      expect(
        last.match(/^- .*$/gm).map((line) => line.replace(/\.$/, '')),
      ).toEqual([
        '- Speed',
        '- Recovery',
        '- Security',
        '- Privacy',
        '- Access for everyone',
        '- Ease of use',
        '- Devices',
        '- Upkeep',
      ]);
    },
  );

  test.each([
    [
      good('speed', { measure: ' ' }),
      'The page opens in 2 seconds. Who asked for it: Head librarian.',
    ],
    [
      good('speed', { who: '' }),
      'The page opens in 2 seconds. How to measure it: A test every week.',
    ],
    [good('speed', { measure: '', who: '' }), 'The page opens in 2 seconds.'],
    [
      good('speed', { need: 'In 2 seconds!', measure: 'How?', who: 'Sales.' }),
      'In 2 seconds! How to measure it: How? Who asked for it: Sales.',
    ],
  ])('AC-25: with %j the point fits', (row, line) => {
    expect(pointOf(row)).toBe(`- ${line}`);
  });

  test('AC-25: a part without anything in it has no heading', () => {
    const text = pageText(
      productOf([...allBut('load'), { topic: 'load', needed: 'yes' }]),
    );
    for (const words of ['## Load', 'Not needed', 'Not looked at yet']) {
      expect(text).not.toContain(words);
    }
  });

  test('AC-18: the need of a topic that is not needed stays out', () => {
    const product = productOf([{ ...good('speed'), ...LOAD_NO }]);
    for (const toText of [pageText, pagePlain]) {
      expect(toText(product)).toContain('- Load: Only eight people use it.');
      expect(toText(product)).not.toContain(NEED);
      expect(toText(product)).not.toContain('Head librarian');
    }
  });

  test('marks that were typed show as typed', () => {
    const product = productOf([good('speed', { need: 'In 2 *full* seconds' })]);
    expect(pageText(product)).toContain('\n- In 2 \\*full\\* seconds.');
    expect(pagePlain(product)).toContain('\n- In 2 *full* seconds.');
  });

  test('there is none without a need, or a reason that one is not needed', () => {
    for (const rows of [
      [],
      [{}],
      [{ topic: 'speed' }],
      [{ topic: 'speed', needed: 'yes', need: '  ' }],
      [{ topic: 'speed', needed: 'no', need: NEED, why: ' ' }],
    ]) {
      expect(pageText(productOf(rows))).toBe('');
      expect(pagePlain(productOf(rows))).toBe('');
    }
  });
});

test('R8: the button counts the topics that are left', () => {
  const all = missingTopics({ topics: [] });
  expect(addWords(all)).toBe('Add the 10 topics');
  expect(addWords(all.slice(1))).toBe('Add the other 9 topics');
  expect(addWords(['recovery'])).toBe('Add recovery');
});

test('R3: "devices" is the only topic that is more than one thing', () => {
  const messageOf = (topic) =>
    nextStep({
      ...createItem(sheet, 'q1', '2027-05-20T09:00:00.000Z'),
      topics: [newRow(sheet, 'topics', 't1', { topic, needed: 'no' })],
    }).message;
  expect(messageOf('devices')).toMatch(/^Why don't devices matter here\?/);
  expect(messageOf('uptime')).toMatch(/^Why doesn't uptime matter here\?/);
});

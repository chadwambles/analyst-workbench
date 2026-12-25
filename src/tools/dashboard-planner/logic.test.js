import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { linesOf, noActionWords, sameAs } from './findings.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { planText } from './plan.js';

const WAIT = {
  question: 'How many orders are waiting right now?',
  who: 'Shift lead',
  often: 'daily',
  act: 'Calls in one more packer',
  source: 'Order system',
};
const BACK = {
  question: 'Which products come back most?',
  who: 'Buyer',
  often: 'monthly',
  act: 'Asks the supplier for a better box',
  source: 'Returns list',
};
const LATE = { ...WAIT, question: 'How many orders are late?' };
const LATE_TOO = { ...BACK, question: 'Number of late orders' };
const NO_ACTION = { ...BACK, act: 'Keep an eye on it' };
const REASON = 'The law requires it on the wall';

// A dashboard with these charts. Their ids are c1, c2.
const dashboardOf = (rows, fields = {}) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  ...fields,
  charts: rows.map((row, index) =>
    newRow(sheet, 'charts', `c${index + 1}`, row),
  ),
});
const statusOf = (rows, fields) => sheet.status(dashboardOf(rows, fields));
// Finished charts, each with another question.
const many = (number) =>
  Array.from({ length: number }, (_, index) => ({
    ...WAIT,
    question: `How late is line ${index + 1}?`,
  }));
const asked = (...questions) =>
  dashboardOf(questions.map((question) => ({ ...WAIT, question })));

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'dashboards',
    item: 'dashboard',
    items: 'dashboards',
    untitled: 'Untitled dashboard',
    column: 'dashboard',
    ready: 'Ready',
    fields: {
      most: { name: 'chart limit', limit: 6 },
      full: { name: 'why you need more', limit: 200 },
    },
    tables: {
      charts: {
        item: 'chart',
        items: 'charts',
        limit: 50,
        parts: {
          question: { name: 'question', limit: 200 },
          who: { name: 'who asks', limit: 80 },
          often: {
            name: 'how often',
            choices: {
              daily: 'Every day',
              weekly: 'Every week',
              monthly: 'Every month',
              quarterly: 'Every quarter',
              rarely: 'Less often',
            },
          },
          act: { name: 'what they do when it changes', limit: 200 },
          source: { name: 'source', limit: 80 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['charts']);
});

test('AC-19: a new dashboard has a limit of 8, and a new chart has nothing chosen', () => {
  expect(dashboardOf([])).toMatchObject({ most: '8', full: '' });
  expect(newRow(sheet, 'charts', 'c1').often).toBe('');
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add a chart',
      'Write every question',
      'Say who asks',
      'Say what they will do',
      'Find the action',
      'Remove the duplicate',
      'Name the source',
      'Say how often',
      'Fix the limit',
      'Take some charts off',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test('a dashboard without charts asks for one', () => {
    expect(statusOf([])).toBe('Add a chart');
    expect(nextStep(dashboardOf([]))).toEqual({
      message: 'What is the first question people want answered?',
      action: 'Add a chart',
      goTo: 'charts',
    });
  });

  test.each([
    [
      'AC-11',
      { question: '' },
      'Write every question',
      'Chart 2 has no question. What should it answer?',
      'question',
    ],
    [
      'AC-11',
      { question: '  ' },
      'Write every question',
      'Chart 2 has no question. What should it answer?',
      'question',
    ],
    [
      'AC-12',
      { who: ' ' },
      'Say who asks',
      'Who asks the question in chart 2?',
      'who',
    ],
    [
      'AC-12',
      { act: ' ' },
      'Say what they will do',
      'Chart 2 is for "Buyer". What do they do when the number changes? If the answer is nothing, delete the chart, or write "Nothing" and say under "Keep it because" why it stays.',
      'act',
    ],
    [
      'AC-13',
      { act: 'Keep an eye on it' },
      'Find the action',
      'Chart 2 says "Keep an eye". What does someone do differently when the number changes?',
      'act',
    ],
    [
      'AC-13',
      { act: 'Nothing' },
      'Find the action',
      'Chart 2 says "Nothing". What does someone do differently when the number changes?',
      'act',
    ],
    [
      'AC-17',
      { source: ' ' },
      'Name the source',
      'Where does the number in chart 2 come from?',
      'source',
    ],
    [
      'AC-17',
      { often: '' },
      'Say how often',
      'How often does someone look at chart 2?',
      'often',
    ],
  ])('%s: with %j it is "%s"', (_, parts, status, message, part) => {
    const dashboard = dashboardOf([WAIT, { ...BACK, ...parts }]);
    expect(sheet.status(dashboard)).toBe(status);
    expect(nextStep(dashboard)).toEqual({
      message,
      action: 'Go to chart 2',
      goTo: { row: 'c2', part },
    });
  });

  test('AC-15: the same question twice names both, and goes to the later one', () => {
    const dashboard = dashboardOf([LATE, WAIT, BACK, LATE_TOO]);
    expect(sheet.status(dashboard)).toBe('Remove the duplicate');
    expect(nextStep(dashboard)).toEqual({
      message:
        'Charts 1 and 4 seem to ask the same question. Can one chart serve everyone who asks it?',
      action: 'Go to chart 4',
      goTo: { row: 'c4', part: 'question' },
    });
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      { ...many(1)[0], often: '' },
      { ...BACK, source: '' },
      LATE,
      LATE_TOO,
      { ...NO_ACTION, question: 'What broke?' },
      { ...WAIT, act: '' },
      { ...WAIT, who: '' },
      { ...WAIT, question: '' },
    ];
    // Each time the last one is taken out, until one is left.
    const statuses = rows.map((_, taken) =>
      statusOf(rows.slice(0, rows.length - taken), { most: '0' }),
    );
    expect(statuses).toEqual([
      'Write every question',
      'Say who asks',
      'Say what they will do',
      'Find the action',
      'Remove the duplicate',
      'Name the source',
      'Name the source',
      'Say how often',
    ]);
    expect(statusOf([WAIT], { most: '0' })).toBe('Fix the limit');
  });

  test('within a status, the first chart with the problem counts', () => {
    const dashboard = dashboardOf([
      WAIT,
      { ...BACK, source: '' },
      { ...LATE, source: '' },
    ]);
    expect(nextStep(dashboard).goTo).toEqual({ row: 'c2', part: 'source' });
  });

  test('AC-29: a complete dashboard is ready, without a callout', () => {
    expect(statusOf([WAIT, BACK])).toBe('Ready');
    expect(nextStep(dashboardOf([WAIT, BACK]))).toBeNull();
  });
});

describe('R10: a page that is too full', () => {
  test('AC-20: 8 charts fit a limit of 8, and a ninth does not', () => {
    expect(statusOf(many(8))).toBe('Ready');
    const dashboard = dashboardOf(many(9));
    expect(sheet.status(dashboard)).toBe('Take some charts off');
    // 9 - 8 = 1
    expect(nextStep(dashboard)).toEqual({
      message:
        'There are 9 charts, and the limit is 8. Which one can go, or move to a page of its own?',
      action: 'Go to the limit',
      goTo: { part: 'most' },
    });
  });

  test('AC-20: the callout says how many can go', () => {
    // 12 - 8 = 4
    expect(nextStep(dashboardOf(many(12))).message).toBe(
      'There are 12 charts, and the limit is 8. Which 4 can go, or move to a page of their own?',
    );
  });

  test('AC-21: a reason closes it, and only spaces are no reason', () => {
    expect(statusOf(many(9), { full: 'It hangs on the wall' })).toBe('Ready');
    expect(statusOf(many(9), { full: '   ' })).toBe('Take some charts off');
  });

  test('R10: an empty limit counts as 8', () => {
    expect(statusOf(many(8), { most: ' ' })).toBe('Ready');
    expect(statusOf(many(9), { most: ' 9 ' })).toBe('Ready');
    expect(statusOf(many(9), { most: '' })).toBe('Take some charts off');
  });

  test.each(['0', '51', '120', '150', '500', 'ten', '-1', '1.5', '1,5', 'x'])(
    'AC-22: a limit of "%s" has to be fixed, also with a reason',
    (most) => {
      const dashboard = dashboardOf([WAIT], { most, full: 'It is a wall' });
      expect(sheet.status(dashboard)).toBe('Fix the limit');
      expect(nextStep(dashboard)).toEqual({
        message: '"Chart limit" has to be a whole number from 1 to 50.',
        action: 'Go to the limit',
        goTo: { part: 'most' },
      });
    },
  );

  test('AC-22: 1 and 50 are the smallest and the largest limit', () => {
    expect(statusOf(many(1), { most: '1' })).toBe('Ready');
    expect(statusOf(many(2), { most: '1' })).toBe('Take some charts off');
    expect(statusOf(many(50), { most: '50' })).toBe('Ready');
    expect(statusOf(many(50), { most: '49' })).toBe('Take some charts off');
  });
});

describe('R8: an action that is none', () => {
  test.each([
    'nothing',
    'none',
    'n/a',
    'na',
    'no action',
    'not sure',
    "don't know",
    'unknown',
    'tbd',
    '?',
    '-',
  ])('AC-13: "%s" as all of the text is no action', (words) => {
    expect(noActionWords(words)).toBe(words);
    expect(noActionWords(words.toUpperCase())).toBe(words.toUpperCase());
    expect(noActionWords(`  ${words} `).trim()).toBe(words);
    expect(noActionWords(`Finds out, ${words} yet`)).toBe('');
  });

  test.each([
    'keep an eye',
    'keeps an eye',
    'monitor',
    'monitors',
    'be aware',
    'is aware',
    'stay informed',
    'stays informed',
    'for information',
    'FYI',
    'just looks',
    'look at it',
    'looks at it',
    'take a look',
    'nice to know',
    'good to know',
    'good to have',
    'know how we are doing',
    'knows how we are doing',
    'see how we are doing',
    'sees how we are doing',
    'track it',
    'tracks it',
    'review it',
    'reviews it',
    'have insight',
    'gain insight',
    'insights',
  ])('AC-13: "%s" is no action, as it was typed', (words) => {
    expect(noActionWords(words)).toBe(words);
    expect(noActionWords(`Well, ${words.toUpperCase()}.`)).toBe(
      words.toUpperCase(),
    );
  });

  test.each([
    'Does nothing',
    'Not sure yet',
    'No idea',
    'Keeping an eye on it',
    'Monitoring',
  ])('"%s" is no action', (text) => {
    expect(noActionWords(text)).not.toBe('');
  });

  test('AC-13: "Monitor it" is no action', () => {
    expect(noActionWords('Monitor it')).toMatch(/^Monitor( it)?$/);
  });

  test.each([
    '',
    '   ',
    'Calls in one more packer',
    'Monitors the queue. Calls in one more packer.',
    'Reviews it and emails the supplier',
    'Turns the monitor off',
    'Nothing changes',
    'Keeps an eyeglass ready',
    'Buys a monitoring tool',
    'Makes people aware',
    'Prints information for the wall',
    'Looks at items by hand',
    'Has a good look',
    'Tracks items by hand',
    'Reviews items by hand',
    'Writes down one insight',
    'Knows how they are doing',
  ])('"%s" has none of the words', (text) => {
    expect(noActionWords(text)).toBe('');
  });

  test.each(['Monitors the calls', 'Keeps an eye on orders'])(
    '"%s" is still no action',
    (text) => expect(noActionWords(text)).not.toBe(''),
  );

  test('AC-14: "Monitors the queue and calls in one more packer" is an action', () => {
    expect(
      noActionWords('Monitors the queue and calls in one more packer'),
    ).toBe('');
  });

  test.each(
    'then calls call asks ask stops stop starts start moves move orders order changes change adds add cuts cut sends send'.split(
      ' ',
    ),
  )('AC-14: with "%s" it is an action', (word) => {
    expect(noActionWords(`Keeps an eye on it, ${word} more`)).toBe('');
    expect(noActionWords(`Keeps an eye, ${word.toUpperCase()} more`)).toBe('');
  });

  test.each(['called', 'asking', 'nonstop', 'restarts', 'additional'])(
    'AC-14: "%s" does not make it an action',
    (word) => {
      expect(noActionWords(`Keeps an eye on it, ${word} more`)).toBe(
        'Keeps an eye',
      );
    },
  );
});

describe('R9: two charts with the same question', () => {
  test.each(
    'how many much what is are was were do does did the a an of our we have has there in on for to right now currently number count'.split(
      ' ',
    ),
  )('AC-15: "%s" does not count', (word) => {
    expect(sameAs(asked('Late orders', `Late ${word} orders`).charts, 1)).toBe(
      1,
    );
  });

  test.each([
    ['How many orders are late?', 'Number of late orders'],
    ['How many orders are late?', 'ORDERS,  late!'],
    ['Caf\u00e9 sales', 'Cafe\u0301 sales'],
    ['Caf\u00e9 sales', 'cafe sales'],
    ["What's our churn?", 'What is our churn?'],
    // Nothing is left of these, so the whole text is compared.
    ['How many are there?', 'How many are there?'],
  ])('AC-15: "%s" and "%s" are the same', (first, second) => {
    expect(sameAs(asked(first, second).charts, 1)).toBe(1);
  });

  test.each([
    ['How many orders are late?', 'How many orders are lost?'],
    ['How many orders are late?', 'How many orders are late in Ohio?'],
    ['Late orders', 'Late order'],
    ['How many orders today?', 'Total number of orders'],
    ['Which orders are late?', 'How many orders are late?'],
    ['Late orders', 'Who late orders'],
    ['Late orders', 'Late orders where'],
    ['Late orders', 'Late orders not'],
    ['Late orders', 'Late orders counts'],
    ['Late orders', 'Late orders numbers'],
    ['How many are there?', 'How much was there?'],
  ])('AC-16: "%s" and "%s" are different', (first, second) => {
    expect(sameAs(asked(first, second).charts, 1)).toBe(0);
  });

  test('the first one with the question is named, and has none before it', () => {
    const { charts } = asked(
      'Lost?',
      'Late orders',
      'Orders late',
      'Late orders',
    );
    expect(charts.map((_, index) => sameAs(charts, index))).toEqual([
      0, 0, 2, 2,
    ]);
  });

  test('charts without a question are not the same', () => {
    expect(sameAs(asked('', '  ').charts, 1)).toBe(0);
  });
});

describe('R11: a reason to keep it', () => {
  test('AC-18: it closes an action that is none', () => {
    expect(statusOf([{ ...NO_ACTION, keep: '  ' }])).toBe('Find the action');
    expect(statusOf([{ ...NO_ACTION, keep: REASON }])).toBe('Ready');
  });

  test('AC-18: it closes a duplicate beside the second one only', () => {
    expect(statusOf([LATE, { ...LATE_TOO, keep: REASON }])).toBe('Ready');
    expect(statusOf([{ ...LATE, keep: REASON }, LATE_TOO])).toBe(
      'Remove the duplicate',
    );
  });

  test('a chart that is kept is passed over', () => {
    const next = nextStep(
      dashboardOf([
        { ...NO_ACTION, keep: REASON },
        { ...WAIT, act: 'FYI' },
      ]),
    );
    expect(next.goTo).toEqual({ row: 'c2', part: 'act' });
  });

  test.each([
    ['question', 'Write every question'],
    ['who', 'Say who asks'],
    ['act', 'Say what they will do'],
    ['source', 'Name the source'],
    ['often', 'Say how often'],
  ])('it does not stand in for an empty %s', (part, status) => {
    expect(statusOf([{ ...WAIT, [part]: '', keep: REASON }])).toBe(status);
  });

  test('without findings it changes nothing', () => {
    expect(statusOf([{ ...WAIT, keep: REASON }])).toBe('Ready');
  });
});

test('AC-18, AC-23: there is a line for each finding, in order, also with a reason', () => {
  const dashboard = dashboardOf([
    LATE,
    { ...LATE_TOO, act: 'Keep an eye on it', keep: REASON },
    { ...BACK, act: 'nothing' },
  ]);
  expect(linesOf(dashboard, 0)).toEqual([]);
  expect(linesOf(dashboard, 1)).toEqual([
    'Nobody acts on it: "Keep an eye". What does someone do differently?',
    'Asks the same question as chart 1.',
  ]);
  expect(linesOf(dashboard, 2)).toEqual([
    'Nobody acts on it: "nothing". What does someone do differently?',
  ]);
});

describe('R4: the counts', () => {
  test.each([
    ['zero is still shown', [], {}, ['0 charts', '0 readers', '0 to change']],
    ['one of each', [WAIT], {}, ['1 chart', '1 reader', '0 to change']],
    [
      'readers are the same in other letters and spaces',
      [WAIT, { ...BACK, who: ' shift  LEAD ' }, { ...LATE, who: 'Buyer' }],
      {},
      ['3 charts', '2 readers', '0 to change'],
    ],
    [
      // Open are 2 to 8. The seventh has two findings, and the eighth is kept.
      'each chart to change counts once, and nobody is no reader',
      [
        LATE,
        { ...WAIT, question: '' },
        { ...BACK, who: ' ' },
        { ...many(1)[0], act: '' },
        { ...many(2)[1], source: '' },
        { ...many(3)[2], often: '' },
        { ...LATE_TOO, act: 'FYI' },
        { ...NO_ACTION, question: 'What broke?', keep: REASON },
      ],
      {},
      ['8 charts', '2 readers', '6 to change'],
    ],
    [
      'the limit is not about a chart',
      many(2),
      { most: '1' },
      ['2 charts', '1 reader', '0 to change'],
    ],
  ])('%s', (_, rows, fields, words) => {
    expect(
      counts(dashboardOf(rows, fields)).map(
        ({ count, words: one }) => `${count} ${one}`,
      ),
    ).toEqual(words);
  });
});

describe('R13: the plan', () => {
  const planOf = (...rows) =>
    planText({ ...dashboardOf(rows), title: 'Packing floor' });
  const lineOf = (row) =>
    planOf(row)
      .split('\n')
      .find((line) => line.startsWith('1. '));

  test('AC-25 to AC-28: it has each reader once, and then the sources', () => {
    expect(
      planOf(
        WAIT,
        BACK,
        { ...LATE, who: 'shift LEAD', source: 'order SYSTEM' },
        { ...many(1)[0], often: 'weekly' },
        { ...many(2)[1], who: ' ', source: ' ' },
      ),
    ).toBe(`# Packing floor

## Shift lead

1. How many orders are waiting right now? Every day. When it changes: Calls in one more packer.
2. How many orders are late? Every day. When it changes: Calls in one more packer.
3. How late is line 1? Every week. When it changes: Calls in one more packer.

## Buyer

1. Which products come back most? Every month. When it changes: Asks the supplier for a better box.

## No reader yet

1. How late is line 2? Every day. When it changes: Calls in one more packer.

## Where the numbers come from

- Order system: How many orders are waiting right now? How many orders are late? How late is line 1?
- Returns list: Which products come back most?
- No source yet: How late is line 2?
`);
  });

  test('AC-26: two charts from one source', () => {
    expect(planOf(WAIT, LATE)).toContain(
      '\n- Order system: How many orders are waiting right now? How many orders are late?\n',
    );
  });

  test('AC-27: a chart with only a question is in it', () => {
    expect(planOf({ question: 'Late orders' })).toBe(`# Packing floor

## No reader yet

1. Late orders.

## Where the numbers come from

- No source yet: Late orders.
`);
  });

  test.each([
    [{ often: '' }, 'When it changes: Calls in one more packer.'],
    [{ act: '  ' }, 'Every day.'],
    [{ often: 'quarterly', act: '' }, 'Every quarter.'],
    [{ often: 'rarely', act: '' }, 'Less often.'],
  ])('what is empty is left out: %j', (parts, rest) => {
    expect(lineOf({ ...LATE, ...parts })).toBe(
      `1. How many orders are late? ${rest}`,
    );
  });

  test.each(
    'how what which who where when why is are was were do does did has have can will'.split(
      ' ',
    ),
  )('a question that starts with "%s" gets a question mark', (word) => {
    expect(lineOf({ question: `${word} orders late` })).toBe(
      `1. ${word} orders late?`,
    );
  });

  test.each([
    ['HOW many are late', 'HOW many are late?'],
    ['Late orders', 'Late orders.'],
    ['However late it is', 'However late it is.'],
    ['Should we worry', 'Should we worry?'],
    ['How many are late.', 'How many are late.'],
    ['Late orders!', 'Late orders!'],
    ['Late orders?', 'Late orders?'],
  ])('the question "%s" is "%s"', (question, words) => {
    expect(lineOf({ question })).toBe(`1. ${words}`);
  });

  test.each([
    ['Calls Ann.', 'Calls Ann.'],
    ['Calls Ann!', 'Calls Ann!'],
    ['Asks why?', 'Asks why?'],
    ['How it goes', 'How it goes.'],
  ])('the action "%s" is "%s"', (act, words) => {
    expect(lineOf({ question: 'Late?', act })).toBe(
      `1. Late? When it changes: ${words}`,
    );
  });

  test('there is no plan while no chart has a question', () => {
    expect(planOf()).toBe('');
    expect(planOf({ ...WAIT, question: ' ' })).toBe('');
  });
});

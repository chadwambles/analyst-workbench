import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { linesOf } from './findings.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { planPlain, planText } from './plan.js';
import { timesOf } from './time.js';

const SELL = {
  area: 'Sell with cash and card',
  who: 'Cashier',
  link: 'user',
  day: 'Monday and Tuesday',
  data: 'A test card',
  tests: '20',
  minutes: '10',
};
const REFUND = {
  area: 'Refund an order',
  who: 'Cashier',
  link: 'user',
  day: 'Tuesday morning',
  data: 'Ten orders from last week',
  tests: '12',
  minutes: '15',
};
const CLOSE = {
  area: 'Close the day',
  who: 'Shift lead',
  link: 'user',
  day: 'Thursday evening',
  data: 'A full day of test sales',
  tests: '2',
  minutes: '45',
};
const BUILT = { ...REFUND, who: 'Developer', link: 'built' };
const OTHER = { ...REFUND, who: 'Consultant', link: 'other' };
const REASON = 'Nobody else has the key';
// 4 days of 2 hours is 8 hours.
const DONE = {
  days: '4',
  hours: '2',
  done: 'Every test is done.',
  signer: 'Store manager',
};

// A test plan with these areas, complete apart from what is given. The ids of the
// areas are a1, a2.
const planOf = (rows, fields = {}) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'New checkout',
  ...DONE,
  ...fields,
  areas: rows.map((row, index) => newRow(sheet, 'areas', `a${index + 1}`, row)),
});
const statusOf = (rows, fields) => sheet.status(planOf(rows, fields));
// One area that takes this many minutes.
const lasting = (minutes, parts) => ({
  ...SELL,
  tests: '1',
  minutes: String(minutes),
  ...parts,
});

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'plans',
    item: 'test plan',
    items: 'test plans',
    untitled: 'Untitled test plan',
    column: 'test plan',
    ready: 'Ready',
    fields: {
      days: { name: 'test days', limit: 6 },
      hours: { name: 'hours a day', limit: 6 },
      done: { name: 'when we are done', limit: 200 },
      signer: { name: 'who signs off', limit: 80 },
      tight: { name: 'why it still fits', limit: 200 },
    },
    tables: {
      areas: {
        item: 'area',
        items: 'areas',
        limit: 100,
        parts: {
          area: { name: 'what gets tested', limit: 80 },
          who: { name: 'who tests it', limit: 80 },
          link: {
            name: 'who the tester is',
            choices: {
              user: 'Will use it at work',
              built: 'Helped build it',
              other: 'Someone else',
            },
          },
          day: { name: 'when', limit: 80 },
          data: { name: 'test data', limit: 200 },
          tests: { name: 'tests', limit: 6 },
          minutes: { name: 'minutes for one test', limit: 6 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['areas']);
  expect(newRow(sheet, 'areas', 'a1').link).toBe('');
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add an area',
      'Name every area',
      'Say who tests it',
      'Say who the tester is',
      'Find another tester',
      'Find a real user',
      'Say when',
      'Say which data',
      'Say how many tests',
      'Say how long a test takes',
      'Say how many days',
      'Say how many hours',
      'Make it fit',
      'Say when you are done',
      'Say who signs off',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test('a test plan without areas asks for one', () => {
    expect(statusOf([])).toBe('Add an area');
    expect(nextStep(planOf([]))).toEqual({
      message:
        'What do people need to be able to do when this goes live? Start with the most important thing.',
      action: 'Add an area',
      goTo: 'areas',
    });
  });

  test.each([
    [
      'AC-11',
      { area: '' },
      'Name every area',
      'Area 2 has no name. What gets tested?',
      'area',
    ],
    [
      'AC-11',
      { area: '   ' },
      'Name every area',
      'Area 2 has no name. What gets tested?',
      'area',
    ],
    [
      'AC-11',
      { who: ' ' },
      'Say who tests it',
      'Who tests "Refund an order"?',
      'who',
    ],
    [
      'AC-12',
      { link: '' },
      'Say who the tester is',
      'Will "Cashier" use this at work, or did they help build it?',
      'link',
    ],
    [
      'AC-13',
      { who: 'Developer', link: 'built' },
      'Find another tester',
      '"Developer" helped build "Refund an order". Who else can test it?',
      'who',
    ],
    [
      'AC-14',
      { link: 'other' },
      'Find a real user',
      'Nobody who will do "Refund an order" at work is testing it. Who can?',
      'who',
    ],
    [
      'AC-16',
      { day: ' ' },
      'Say when',
      'When does "Cashier" test "Refund an order"?',
      'day',
    ],
    [
      'AC-16',
      { data: ' ' },
      'Say which data',
      'What does "Cashier" need to test "Refund an order"? Think of accounts, orders and dates.',
      'data',
    ],
    [
      'AC-17',
      { tests: '0' },
      'Say how many tests',
      'How many tests are there for "Refund an order"? Use a whole number from 1 to 500.',
      'tests',
    ],
    [
      'AC-17',
      { minutes: '0' },
      'Say how long a test takes',
      'How many minutes does one test of "Refund an order" take? Use a whole number from 1 to 480.',
      'minutes',
    ],
  ])('%s: with %j it is "%s"', (_, parts, status, message, part) => {
    const plan = planOf([SELL, { ...REFUND, ...parts }]);
    expect(sheet.status(plan)).toBe(status);
    expect(nextStep(plan)).toEqual({
      message,
      action: 'Go to area 2',
      goTo: { row: 'a2', part },
    });
  });

  test.each([
    [
      'AC-18',
      { days: '0' },
      'Say how many days',
      'How many days do you have for testing? Use a whole number from 1 to 60.',
      'Go to "Test days"',
      'days',
    ],
    [
      'AC-18',
      { hours: '13' },
      'Say how many hours',
      'How many hours a day can one person test? Use a number from 0.5 to 12, such as 2 or 1.25.',
      'Go to "Hours a day"',
      'hours',
    ],
    [
      'AC-23',
      { done: '  ' },
      'Say when you are done',
      'What has to be true before this can go live? Decide that before you start testing.',
      'Go to "When we are done"',
      'done',
    ],
    [
      'AC-23',
      { signer: '  ' },
      'Say who signs off',
      'Who makes the final call to go live? Name one person or role.',
      'Go to "Who signs off"',
      'signer',
    ],
  ])('%s: with %j it is "%s"', (_, fields, status, message, action, part) => {
    const plan = planOf([SELL], fields);
    expect(sheet.status(plan)).toBe(status);
    expect(nextStep(plan)).toEqual({ message, action, goTo: { part } });
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      { ...SELL, minutes: '' },
      { ...SELL, tests: '' },
      { ...SELL, data: '' },
      { ...SELL, day: '' },
      { ...OTHER, area: 'Print a receipt' },
      BUILT,
      { ...SELL, link: '' },
      { ...SELL, who: '' },
      { ...SELL, area: '' },
    ];
    // Each time the last one is taken out, until one is left.
    expect(
      rows.map((_, taken) =>
        statusOf(rows.slice(0, rows.length - taken), {
          days: '',
          hours: '',
          done: '',
          signer: '',
        }),
      ),
    ).toEqual([
      'Name every area',
      'Say who tests it',
      'Say who the tester is',
      'Find another tester',
      'Find a real user',
      'Say when',
      'Say which data',
      'Say how many tests',
      'Say how long a test takes',
    ]);
  });

  test('after the areas come the fields, one by one', () => {
    let fields = { days: '', hours: '', done: '', signer: '' };
    const statuses = [{}, { days: '1' }, { hours: '1' }]
      .concat({ tight: REASON }, { done: 'All done' }, { signer: 'Ann' })
      .map((more) => {
        fields = { ...fields, ...more };
        // 20 tests of 10 minutes do not fit in 1 hour.
        return statusOf([SELL], fields);
      });
    expect(statuses).toEqual([
      'Say how many days',
      'Say how many hours',
      'Make it fit',
      'Say when you are done',
      'Say who signs off',
      'Ready',
    ]);
  });

  test('within a status, the first area with the problem counts', () => {
    const plan = planOf([SELL, { ...REFUND, day: '' }, { ...CLOSE, day: '' }]);
    expect(nextStep(plan).goTo).toEqual({ row: 'a2', part: 'day' });
  });

  test('R7: a name is cut at 60 characters in a callout', () => {
    const messageOf = (length) =>
      nextStep(
        planOf([
          {
            ...SELL,
            area: 'a'.repeat(length),
            who: 'w'.repeat(length),
            day: '',
          },
        ]),
      ).message;
    expect(messageOf(60)).toBe(
      `When does "${'w'.repeat(60)}" test "${'a'.repeat(60)}"?`,
    );
    expect(messageOf(61)).toBe(
      `When does "${'w'.repeat(60)}..." test "${'a'.repeat(60)}..."?`,
    );
  });

  test('AC-29: a complete test plan is ready, without a callout', () => {
    expect(statusOf([SELL, REFUND, CLOSE])).toBe('Ready');
    expect(nextStep(planOf([SELL, REFUND, CLOSE]))).toBeNull();
  });
});

describe('R1: good numbers', () => {
  // With a reason, so that only the number counts.
  const withNumber = (parts, fields) =>
    statusOf([{ ...SELL, ...parts }], { tight: REASON, ...fields });

  test.each(['', ' ', '0', '501', 'ten', '2.5', '1,5', '-1'])(
    'AC-17: "%s" is no number of tests',
    (tests) => expect(withNumber({ tests })).toBe('Say how many tests'),
  );
  test.each(['1', '500', ' 12 '])('AC-17: "%s" tests is fine', (tests) =>
    expect(withNumber({ tests })).toBe('Ready'),
  );

  test.each(['', ' ', '0', '481', 'ten', '2.5', '1,5', '-1'])(
    'AC-17: "%s" is no number of minutes',
    (minutes) =>
      expect(withNumber({ minutes })).toBe('Say how long a test takes'),
  );
  test.each(['1', '480', ' 15 '])('AC-17: "%s" minutes is fine', (minutes) =>
    expect(withNumber({ minutes })).toBe('Ready'),
  );

  test.each(['', ' ', '0', '61', 'ten', '2.5', '1,5', '-1'])(
    'AC-18: "%s" is no number of days',
    (days) => expect(withNumber({}, { days })).toBe('Say how many days'),
  );
  test.each(['1', '60', ' 4 '])('AC-18: "%s" days is fine', (days) =>
    expect(withNumber({}, { days })).toBe('Ready'),
  );

  test.each(['', ' ', '0', '0.4', '12.1', '13', '2.555', 'two', '-2'])(
    'AC-18: "%s" is no number of hours',
    (hours) => expect(withNumber({}, { hours })).toBe('Say how many hours'),
  );
  test.each(['0.5', '1', '1.25', '2.5', '12', ' 2 '])(
    'AC-18: "%s" hours is fine',
    (hours) => expect(withNumber({}, { hours })).toBe('Ready'),
  );
});

describe('R8 and R10: who tests it', () => {
  const NO_USER = 'No one who will use it at work is testing this.';
  const built = (who) => `${who} helped build it. Who else can test it?`;
  const allLines = (...rows) => {
    const plan = planOf(rows);
    return rows.map((_, index) => linesOf(plan, index));
  };

  test.each([
    ['AC-25: a real user is fine', [REFUND], [[]]],
    ['nothing chosen is no finding', [{ ...REFUND, link: '' }], [[]]],
    ['AC-24: someone who built it', [SELL, BUILT], [[], [built('Developer')]]],
    ['AC-24: only someone else', [SELL, OTHER], [[], [NO_USER]]],
    ['AC-15: a real user tests it too', [OTHER, REFUND], [[], []]],
    [
      'AC-15: also in other letters and spaces',
      [REFUND, { ...OTHER, area: ' refund  AN order ' }],
      [[], []],
    ],
    [
      'a name that is only close is another area',
      [REFUND, { ...OTHER, area: 'Refund orders' }],
      [[], [NO_USER]],
    ],
    ['someone else twice', [OTHER, OTHER], [[NO_USER], [NO_USER]]],
    [
      'who built it is no real user',
      [OTHER, BUILT],
      [[NO_USER], [built('Developer')]],
    ],
    ['who built it is fine beside a real user', [REFUND, BUILT], [[], []]],
    [
      'AC-24: a reason leaves the line',
      [
        { ...BUILT, keep: REASON },
        { ...OTHER, keep: REASON },
      ],
      [[built('Developer')], [NO_USER]],
    ],
  ])('%s', (_, rows, lines) => {
    expect(allLines(...rows)).toEqual(lines);
  });

  test.each([
    ['AC-13', BUILT, 'Find another tester'],
    ['AC-14', OTHER, 'Find a real user'],
  ])('%s: a reason closes it, and spaces are no reason', (_, row, status) => {
    expect(statusOf([{ ...row, keep: '  ' }])).toBe(status);
    expect(statusOf([{ ...row, keep: REASON }])).toBe('Ready');
  });

  test('a reason is for its own area only', () => {
    const plan = planOf([{ ...BUILT, keep: REASON }, BUILT]);
    expect(nextStep(plan).goTo).toEqual({ row: 'a2', part: 'who' });
  });

  test('AC-15: with a real user too, the test plan is ready', () => {
    expect(statusOf([OTHER, REFUND])).toBe('Ready');
  });

  test.each([
    ['area', 'Name every area'],
    ['who', 'Say who tests it'],
    ['link', 'Say who the tester is'],
    ['day', 'Say when'],
    ['data', 'Say which data'],
    ['tests', 'Say how many tests'],
    ['minutes', 'Say how long a test takes'],
  ])('a reason does not stand in for an empty %s', (part, status) => {
    expect(statusOf([{ ...SELL, [part]: '', keep: REASON }])).toBe(status);
  });
});

describe('R9 and R11: the time', () => {
  test('AC-19: 12 hours of tests do not fit in 8 hours', () => {
    // 12 x 30 + 12 x 30 = 720 minutes, and 4 x 2 = 8 hours.
    const plan = planOf([
      { ...SELL, tests: '12', minutes: '30' },
      { ...REFUND, who: ' CASHIER ', tests: '12', minutes: '30' },
    ]);
    expect(sheet.status(plan)).toBe('Make it fit');
    expect(nextStep(plan)).toEqual({
      message:
        '"Cashier" has 12 hours of tests, and 8 hours to do them. Cut some tests, add a tester or add days. If it does fit, say why under "Why it still fits".',
      action: 'Go to "Test days"',
      goTo: { part: 'days' },
    });
    expect(timesOf(plan)).toEqual([
      {
        who: 'Cashier',
        tests: 24,
        needed: '12 hours',
        has: '8 hours',
        isTooMuch: true,
      },
    ]);
  });

  test('AC-20: exactly the time there is fits, and a minute more does not', () => {
    // 480 minutes is 8 hours.
    const full = planOf([lasting(480)]);
    expect(sheet.status(full)).toBe('Ready');
    expect(timesOf(full)[0]).toMatchObject({
      needed: '8 hours',
      has: '8 hours',
      isTooMuch: false,
    });
    const over = planOf([lasting(480), lasting(1)]);
    expect(sheet.status(over)).toBe('Make it fit');
    // 481 / 60 = 8.02, rounded up.
    expect(timesOf(over)[0]).toMatchObject({
      tests: 2,
      needed: '8 hours 1 minute',
      has: '8 hours',
      isTooMuch: true,
    });
  });

  test.each([
    // 3 x 0.7 = 2.1 hours = 126 minutes
    ['3', '0.7', 126, '2 hours 6 minutes'],
    // 3 x 1.1 = 3.3 hours = 198 minutes
    ['3', '1.1', 198, '3 hours 18 minutes'],
    // 1 x 2.3 = 2.3 hours = 138 minutes
    ['1', '2.3', 138, '2 hours 18 minutes'],
    ['1', '1', 60, '1 hour'],
    ['1', '0.5', 30, '30 minutes'],
  ])(
    'AC-20: %s days of %s hours is exactly %i minutes',
    (days, hours, minutes, words) => {
      const timeOf = (more) =>
        timesOf(planOf([lasting(minutes + more)], { days, hours }))[0];
      expect(timeOf(0)).toMatchObject({
        needed: words,
        has: words,
        isTooMuch: false,
      });
      expect(timeOf(1)).toMatchObject({ has: words, isTooMuch: true });
      expect(timeOf(1).needed).not.toBe(words);
    },
  );

  test.each([
    [1, '1 minute'],
    [6, '6 minutes'],
    [7, '7 minutes'],
    [59, '59 minutes'],
    [60, '1 hour'],
    [61, '1 hour 1 minute'],
    [90, '1 hour 30 minutes'],
  ])('%i minutes is "%s"', (minutes, words) => {
    expect(timesOf(planOf([lasting(minutes)]))[0].needed).toBe(words);
  });

  test('the largest time there can be is 720 hours', () => {
    // 60 x 12 = 720
    expect(timesOf(planOf([SELL], { days: '60', hours: '12' }))[0].has).toBe(
      '720 hours',
    );
  });

  test('AC-21: a reason closes it, and it is still too much', () => {
    const rows = [lasting(480), lasting(1)];
    expect(statusOf(rows, { tight: '  ' })).toBe('Make it fit');
    const plan = planOf(rows, { tight: REASON, done: '' });
    expect(sheet.status(plan)).toBe('Say when you are done');
    expect(timesOf(plan)[0].isTooMuch).toBe(true);
  });

  test('AC-22: each tester has a row, in the order of the table', () => {
    // 20 x 10 + 12 x 15 = 380 minutes = 6.33 hours. 2 x 45 = 90 minutes.
    expect(timesOf(planOf([SELL, CLOSE, REFUND]))).toEqual([
      {
        who: 'Cashier',
        tests: 32,
        needed: '6 hours 20 minutes',
        has: '8 hours',
        isTooMuch: false,
      },
      {
        who: 'Shift lead',
        tests: 2,
        needed: '1 hour 30 minutes',
        has: '8 hours',
        isTooMuch: false,
      },
    ]);
  });

  test('a number behind the name makes it another tester', () => {
    const rows = [
      lasting(480, { who: 'Cashier 1' }),
      lasting(480, { who: 'Cashier 2' }),
    ];
    expect(statusOf(rows)).toBe('Ready');
    expect(timesOf(planOf(rows)).map(({ who }) => who)).toEqual([
      'Cashier 1',
      'Cashier 2',
    ]);
  });

  test('the first tester with too much is named', () => {
    const plan = planOf([lasting(60), lasting(90, { who: 'Buyer' }), CLOSE], {
      days: '1',
      hours: '1',
    });
    expect(nextStep(plan).message).toBe(
      '"Buyer" has 1 hour 30 minutes of tests, and 1 hour to do them. Cut some tests, add a tester or add days. If it does fit, say why under "Why it still fits".',
    );
  });

  test('an area without a tester or good numbers is left out', () => {
    const plan = planOf([
      CLOSE,
      { ...SELL, who: ' ' },
      { ...SELL, tests: '0' },
      { ...CLOSE, minutes: '481' },
    ]);
    expect(timesOf(plan)).toMatchObject([
      { who: 'Shift lead', tests: 2, needed: '1 hour 30 minutes' },
    ]);
    expect(timesOf(planOf([]))).toEqual([]);
  });

  test.each([{ days: '' }, { days: '61' }, { hours: ' ' }, { hours: '13' }])(
    'with %j there is no time they have',
    (fields) => {
      expect(timesOf(planOf([CLOSE], fields))).toEqual([
        {
          who: 'Shift lead',
          tests: 2,
          needed: '1 hour 30 minutes',
          has: '',
          isTooMuch: false,
        },
      ]);
    },
  );
});

describe('R4: the counts', () => {
  test.each([
    ['zero is still shown', [], {}, ['0 areas', '0 testers', '0 to change']],
    ['one of each', [SELL], {}, ['1 area', '1 tester', '0 to change']],
    [
      'testers are the same in other letters and spaces',
      [
        SELL,
        { ...REFUND, who: ' cashier ' },
        CLOSE,
        { ...CLOSE, who: 'SHIFT  lead' },
      ],
      {},
      ['4 areas', '2 testers', '0 to change'],
    ],
    [
      // Open are 2 to 11. The eleventh misses two things, and the last is kept.
      'each area to change counts once, and nobody is no tester',
      [
        SELL,
        { ...SELL, area: '' },
        { ...SELL, who: ' ' },
        { ...SELL, link: '' },
        BUILT,
        { ...OTHER, area: 'Print a receipt' },
        { ...SELL, day: '' },
        { ...SELL, data: '' },
        { ...SELL, tests: '501' },
        { ...SELL, minutes: '481' },
        { ...SELL, day: '', data: '' },
        { ...BUILT, keep: REASON },
      ],
      {},
      ['12 areas', '3 testers', '10 to change'],
    ],
    [
      'the fields and the time are not about an area',
      [SELL],
      { days: '1', hours: '1', done: '', signer: '' },
      ['1 area', '1 tester', '0 to change'],
    ],
  ])('%s', (_, rows, fields, words) => {
    expect(
      counts(planOf(rows, fields)).map(
        ({ count, words: one }) => `${count} ${one}`,
      ),
    ).toEqual(words);
  });
});

describe('R12: the plan', () => {
  const ROWS = [
    { ...REFUND, who: '' },
    REFUND,
    CLOSE,
    { ...SELL, who: 'CASHIER' },
  ];

  test('AC-26, AC-28: it has each tester once, and those without one last', () => {
    expect(planText(planOf(ROWS))).toBe(`# New checkout

- **When we are done:** Every test is done.
- **Who signs off:** Store manager

## Cashier

- Tuesday morning: Refund an order. 12 tests, about 15 minutes each. What you need: Ten orders from last week.
- Monday and Tuesday: Sell with cash and card. 20 tests, about 10 minutes each. What you need: A test card.

## Shift lead

- Thursday evening: Close the day. 2 tests, about 45 minutes each. What you need: A full day of test sales.

## No tester yet

- Tuesday morning: Refund an order. 12 tests, about 15 minutes each. What you need: Ten orders from last week.
`);
  });

  test('AC-28: as plain text it has no marks', () => {
    expect(planPlain(planOf(ROWS)).trimEnd()).toBe(`New checkout

When we are done: Every test is done.
Who signs off: Store manager

Cashier
- Tuesday morning: Refund an order. 12 tests, about 15 minutes each. What you need: Ten orders from last week.
- Monday and Tuesday: Sell with cash and card. 20 tests, about 10 minutes each. What you need: A test card.

Shift lead
- Thursday evening: Close the day. 2 tests, about 45 minutes each. What you need: A full day of test sales.

No tester yet
- Tuesday morning: Refund an order. 12 tests, about 15 minutes each. What you need: Ten orders from last week.`);
  });

  test('AC-27: an area with only a name is in it, without other words', () => {
    const plan = planOf([{ area: 'Refund an order' }], {
      days: '',
      hours: '',
      done: ' ',
      signer: '',
    });
    expect(planText(plan)).toBe(
      '# New checkout\n\n## No tester yet\n\n- Refund an order.\n',
    );
  });

  test.each([
    [
      { day: ' ' },
      'Refund an order. 12 tests, about 15 minutes each. What you need: Ten orders from last week.',
    ],
    [
      { data: ' ' },
      'Tuesday morning: Refund an order. 12 tests, about 15 minutes each.',
    ],
    [
      { minutes: '0' },
      'Tuesday morning: Refund an order. 12 tests. What you need: Ten orders from last week.',
    ],
    [
      { tests: 'ten', minutes: '' },
      'Tuesday morning: Refund an order. What you need: Ten orders from last week.',
    ],
    [
      { tests: '1', minutes: '1' },
      'Tuesday morning: Refund an order. 1 test, about 1 minute each. What you need: Ten orders from last week.',
    ],
    [
      { area: 'Can I pay?', data: 'Bring cash!' },
      'Tuesday morning: Can I pay? 12 tests, about 15 minutes each. What you need: Bring cash!',
    ],
    [
      { area: 'Refund an order.', data: 'Ten orders.' },
      'Tuesday morning: Refund an order. 12 tests, about 15 minutes each. What you need: Ten orders.',
    ],
  ])('AC-27: with %j the point fits', (parts, line) => {
    expect(planPlain(planOf([{ ...REFUND, ...parts }])).split('\n')).toContain(
      `- ${line}`,
    );
  });

  test('marks that were typed show as typed', () => {
    const plan = planOf([{ area: 'Refund *it*', who: 'Cashier' }]);
    expect(planText(plan)).toContain('\n- Refund \\*it\\*.\n');
    expect(planPlain(plan)).toContain('\n- Refund *it*.');
  });

  test('there is no plan while no area has a name', () => {
    for (const rows of [[], [{ ...SELL, area: ' ' }]]) {
      expect(planText(planOf(rows))).toBe('');
      expect(planPlain(planOf(rows))).toBe('');
    }
  });
});

import { describe, expect, test } from 'vitest';
import {
  counts,
  nextStep,
  planStatus,
  problemOf,
  sheet,
  STATUS,
} from './logic.js';
import { make, makeEmpty } from './testPlan.js';

const goTo = (action, part) => ({ action, goTo: { part } });
const toNow = goTo('Go to now', 'now');
const toChange = goTo('Go to the change', 'change');
const toPeople = goTo('Go to the people', 'people');
const toDays = goTo('Go to the days', 'days');
const toResult = (part) => goTo('Go to that result', part);
const toWatch = (number, part) => ({
  action: `Go to number to watch ${number}`,
  goTo: { row: `w${number}`, part },
});

const noPercent = (text) =>
  `"${text}" isn't a percentage. Write it like 10 or 2.5.`;
const noPeople = (text) =>
  `"${text}" isn't a number of people. Write it like 500 or 1500.`;
const noDays = (text) => `"${text}" isn't a number of days. Write it like 28.`;
const outside = (number) =>
  `${number} percent won't work. It has to be more than 0 and less than 100.`;
const NO_CHANGE = "A change of 0 isn't a change.";
const DO_IT =
  'You would do the same thing no matter what. Do it now, or change what you will do.';

test('the sheet has the names, limits and order of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'plans',
    item: 'plan',
    items: 'plans',
    untitled: 'Untitled plan',
    column: 'plan',
    ready: 'Ready',
    fields: {
      idea: { name: 'what to test', limit: 200 },
      count: { name: 'what you count', limit: 200 },
      now: { name: 'now', limit: 10 },
      way: {
        name: 'it should go',
        choices: { up: 'Up', down: 'Down' },
        start: 'up',
      },
      change: { name: 'change', limit: 10 },
      power: {
        name: 'how sure',
        choices: { 80: '80 percent', 90: '90 percent' },
        start: '80',
      },
      people: { name: 'people a day', limit: 10 },
      days: { name: 'days you can wait', limit: 10 },
      better: { name: 'if better', limit: 200 },
      same: { name: 'if no difference', limit: 200 },
      worse: { name: 'if worse', limit: 200 },
    },
    tables: {
      watches: {
        item: 'number to watch',
        items: 'numbers to watch',
        limit: 20,
        parts: {
          name: { name: 'number to watch', limit: 80 },
          stop: { name: 'stop when', limit: 200 },
        },
      },
    },
  });
  // The order of the columns in the CSV.
  expect(Object.keys(sheet.fields)).toEqual([
    'idea',
    'count',
    'now',
    'way',
    'change',
    'power',
    'people',
    'days',
    'better',
    'same',
    'worse',
  ]);
  expect(Object.keys(sheet.tables)).toEqual(['watches']);
  expect(Object.keys(sheet.tables.watches.parts)).toEqual(['name', 'stop']);
});

test('the statuses have the words of the spec', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Say what to test',
      'Say what you count',
      'Fix a number',
      'Say where you are now',
      'Say what change is worth it',
      'Say how many people come',
      'Say how long you can wait',
      'It would never finish',
      'Say what you will do',
      'Skip the test',
      'Say when to stop',
      'Ready',
    ].sort(),
  );
});

// The status, and the callout with where its button goes.
const expectStep = (plan, status, message, target) => {
  expect(planStatus(plan)).toBe(status);
  expect(sheet.status(plan)).toBe(status);
  expect(nextStep(plan)).toEqual({ message, ...target });
};

describe('R1 and R3: what is empty', () => {
  const rows = [
    [
      'idea',
      'Say what to test',
      'What will one group see that the other does not?',
      goTo('Go to what to test', 'idea'),
    ],
    [
      'count',
      'Say what you count',
      'What will people do when it works? Choose one thing.',
      goTo('Go to what you count', 'count'),
    ],
    [
      'now',
      'Say where you are now',
      'How many people out of 100 do it now?',
      toNow,
    ],
    [
      'change',
      'Say what change is worth it',
      'What is the smallest change that you would act on?',
      toChange,
    ],
    [
      'people',
      'Say how many people come',
      'How many people a day can be in the test?',
      toPeople,
    ],
    [
      'days',
      'Say how long you can wait',
      'How many days can you wait for an answer?',
      toDays,
    ],
    [
      'better',
      'Say what you will do',
      'What will you do if it is better?',
      toResult('better'),
    ],
    [
      'same',
      'Say what you will do',
      'What will you do if there is no clear difference?',
      toResult('same'),
    ],
    [
      'worse',
      'Say what you will do',
      'What will you do if it is worse?',
      toResult('worse'),
    ],
  ];

  test.each(rows)('nothing under "%s"', (part, status, message, target) => {
    expectStep(make({ [part]: '' }), status, message, target);
  });

  test.each(rows)('spaces under "%s"', (part, status, message, target) => {
    expectStep(make({ [part]: '   ' }), status, message, target);
  });
});

describe('R1, R3 and R7: a number that is not right', () => {
  const rows = [
    ['AC-11', 'now', { now: 'about 10' }, noPercent('about 10'), toNow],
    ['AC-11', 'now', { now: '0' }, outside(0), toNow],
    ['AC-11', 'now', { now: '100' }, outside(100), toNow],
    ['a comma', 'now', { now: '2,5' }, noPercent('2,5'), toNow],
    [
      'three digits',
      'now',
      { now: '2.555' },
      '"2.555" has too many digits. Use two after the period, such as 2.55.',
      toNow,
    ],
    ['a minus', 'now', { now: '-5' }, noPercent('-5'), toNow],
    ['a formula', 'now', { now: '=1+1' }, noPercent('=1+1'), toNow],
    ['words', 'change', { change: 'a lot' }, noPercent('a lot'), toChange],
    ['a comma', 'change', { change: '2,5' }, noPercent('2,5'), toChange],
    ['a minus', 'change', { change: '-2' }, noPercent('-2'), toChange],
    ['0', 'change', { change: '0' }, NO_CHANGE, toChange],
    [
      'AC-12: past 100',
      'change',
      { now: '95', change: '10' },
      "From 95 it can't go up by 10. It has to stay under 100.",
      toChange,
    ],
    [
      'just 100',
      'change',
      { now: '95', change: '5' },
      "From 95 it can't go up by 5. It has to stay under 100.",
      toChange,
    ],
    [
      'past 0',
      'change',
      { now: '5', way: 'down', change: '10' },
      "From 5 it can't go down by 10. It has to stay above 0.",
      toChange,
    ],
    [
      'just 0',
      'change',
      { now: '5', way: 'down', change: '5' },
      "From 5 it can't go down by 5. It has to stay above 0.",
      toChange,
    ],
    ['words', 'people', { people: 'many' }, noPeople('many'), toPeople],
    ['a comma', 'people', { people: '1,500' }, noPeople('1,500'), toPeople],
    ['a part', 'people', { people: '2.5' }, noPeople('2.5'), toPeople],
    ['a minus', 'people', { people: '-5' }, noPeople('-5'), toPeople],
    ['words', 'days', { days: 'a month' }, noDays('a month'), toDays],
    ['a comma', 'days', { days: '1,000' }, noDays('1,000'), toDays],
    ['a part', 'days', { days: '2.5' }, noDays('2.5'), toDays],
    ['a minus', 'days', { days: '-5' }, noDays('-5'), toDays],
  ];

  test.each(rows)('%s under "%s": %j', (_, part, parts, message, target) => {
    expectStep(make(parts), 'Fix a number', message, target);
  });

  test.each(rows)(
    'AC-14: %s has the same words under "%s": %j',
    (_, part, parts, message) => {
      expect(problemOf(make(parts), part)).toBe(message);
    },
  );

  // The spec has no words of its own for a whole number outside its limits.
  test.each([
    ['people', '0', toPeople],
    ['people', '100000001', toPeople],
    ['days', '0', toDays],
    ['days', '1001', toDays],
  ])('outside the limits of "%s": %s', (part, text, target) => {
    const plan = make({ [part]: text });
    expect(planStatus(plan)).toBe('Fix a number');
    expect(nextStep(plan)).toMatchObject(target);
    expect(problemOf(plan, part)).toBe(nextStep(plan).message);
  });

  test.each(['now', 'change', 'people', 'days'])(
    'none under "%s" when it is good, or empty',
    (part) => {
      expect(problemOf(make(), part)).toBe('');
      expect(problemOf(make({ [part]: '' }), part)).toBe('');
      expect(problemOf(make({ [part]: '  ' }), part)).toBe('');
    },
  );

  test('a problem is under its own field only', () => {
    const plan = make({ people: 'many' });
    for (const part of ['now', 'change', 'days']) {
      expect(problemOf(plan, part)).toBe('');
    }
    // Also when the callout is about another one.
    const both = make({ now: 'about 10', days: 'a month' });
    expect(problemOf(both, 'days')).toBe(noDays('a month'));
  });

  test('the order is now, the change, the people, the days', () => {
    const wrong = { now: 'a', change: 'b', people: 'c', days: 'd' };
    const good = { now: '10', change: '2', people: '600' };
    const steps = [
      wrong,
      { ...wrong, now: good.now },
      { ...wrong, now: good.now, change: good.change },
      { ...wrong, ...good },
    ];
    expect(steps.map((parts) => nextStep(make(parts)).goTo.part)).toEqual([
      'now',
      'change',
      'people',
      'days',
    ]);
  });

  test.each([
    ['now', 'change', 'a lot'],
    ['now', 'days', 'a month'],
    ['change', 'people', 'many'],
  ])('with nothing under "%s", a mistake under "%s" is first', (a, b, text) => {
    const plan = make({ [a]: '', [b]: text });
    expect(planStatus(plan)).toBe('Fix a number');
    expect(nextStep(plan).goTo).toEqual({ part: b });
  });
});

describe('R1, R3 and R10: when it would never finish', () => {
  const never = (needs, wait, rest) =>
    `This takes ${needs} days, but you can only wait ${wait}. ${rest}`;
  const only = (change) =>
    `In that time, you can only see a change of ${change} or more.`;
  const WEEK = 'A test takes at least one full week.';
  const NONE = 'No change is large enough to see in that time.';

  test.each([
    ['AC-21', { people: '50' }, never(154, 28, only(5)), toChange],
    [
      'one day too few',
      { people: '50', days: '153' },
      never(154, 153, only(2.1)),
      toChange,
    ],
    // 3213 x 2 / 50 = 128.5 days are 19 weeks
    [
      'down',
      { people: '50', way: 'down' },
      never(133, 28, only(4.1)),
      toChange,
    ],
    ['AC-23: 5 days', { people: '50', days: '5' }, never(154, 5, WEEK), toDays],
    [
      'a test of just one week, and 6 days',
      { change: '4', days: '6' },
      never(7, 6, WEEK),
      toDays,
    ],
    // Also when no change would fit in a week.
    [
      '1 person and 6 days',
      { people: '1', days: '6' },
      never('7,686', 6, WEEK),
      toDays,
    ],
    [
      'AC-24: 1 person a day',
      { people: '1', days: '7' },
      never('7,686', 7, NONE),
      toPeople,
    ],
    // 706081 x 2 / 1000 = 1412.2 days are 202 weeks. 0.05 - 0.1 is below 0
    [
      'no step of 0.1 is left',
      { now: '0.05', way: 'down', change: '0.01', people: '1000' },
      never('1,414', 28, NONE),
      toPeople,
    ],
  ])('%s', (_, parts, message, target) => {
    expectStep(make(parts), 'It would never finish', message, target);
  });

  test.each([
    ['AC-22: the change that the callout names', { change: '5' }],
    ['the days it needs', { days: '154' }],
    ['more people', { people: '549' }], // 7682 / 549 = 13.99 days
  ])('%s is enough', (_, parts) => {
    expect(planStatus(make({ people: '50', ...parts }))).toBe('Ready');
  });

  test('AC-22: 0.1 less than that is not enough', () => {
    // 712 x 2 / 50 = 28.5 days
    const plan = make({ people: '50', change: '4.9' });
    expect(planStatus(plan)).toBe('It would never finish');
  });
});

describe('R1, R3 and R11: what you will do', () => {
  test('the order is better, no clear difference, worse', () => {
    const steps = [
      { better: '', same: '', worse: '' },
      { same: '', worse: '' },
      { worse: '' },
    ];
    expect(steps.map((parts) => nextStep(make(parts)).goTo.part)).toEqual([
      'better',
      'same',
      'worse',
    ]);
  });

  test.each([
    ['AC-26: the same text', 'We build it', 'We build it'],
    ['other letter case', 'We build it', 'WE BUILD IT'],
    ['a period at the end', 'We build it', 'We build it.'],
    ['spaces around it', 'We build it', '  We build it '],
    ['two spaces in it', 'We build it', 'We  build it'],
    ['all of these', 'We build it.', ' we  build IT'],
    ['accents in capitals', 'Caf\u00e9 opens', 'CAF\u00c9 opens'],
  ])('%s is the same', (_, better, same) => {
    expectStep(
      make({ better, same, worse: same }),
      'Skip the test',
      DO_IT,
      toResult('same'),
    );
  });

  test.each([
    ['another word', { better: 'We build it', same: 'We build that' }],
    ['a period in the middle', { better: 'Go. Now', same: 'Go Now' }],
    ['an accent', { better: 'Caf\u00e9', same: 'Cafe' }],
    ['better and no difference the same', { better: 'Go', same: 'Go' }],
    ['better and worse the same', { better: 'Stop', worse: 'Stop' }],
    ['no difference and worse the same', { same: 'Stop', worse: 'Stop' }],
  ])('%s is fine', (_, parts) => {
    expect(planStatus(make(parts))).toBe('Ready');
  });
});

describe('R1, R3 and R12: numbers to watch', () => {
  const noName = (number) =>
    `Number to watch ${number} has no name. What must not get worse?`;
  const noStop = (name) => `When is "${name}" so bad that you stop?`;
  const good = ['Failed deliveries', 'More than 3 of 100'];

  test.each([
    ['no name', [['', 'More than 8']], noName(1), toWatch(1, 'name')],
    ['a name of spaces', [['  ', 'More']], noName(1), toWatch(1, 'name')],
    ['nothing in it', [['', '']], noName(1), toWatch(1, 'name')],
    [
      'AC-27: no "Stop when"',
      [['Returns', '']],
      noStop('Returns'),
      toWatch(1, 'stop'),
    ],
    [
      '"Stop when" of spaces',
      [['Returns', '  ']],
      noStop('Returns'),
      toWatch(1, 'stop'),
    ],
    ['the second', [good, ['', '9']], noName(2), toWatch(2, 'name')],
    [
      'the second without "Stop when"',
      [good, ['Returns', '']],
      noStop('Returns'),
      toWatch(2, 'stop'),
    ],
    [
      'the first of two',
      [
        ['Returns', ''],
        ['', ''],
      ],
      noStop('Returns'),
      toWatch(1, 'stop'),
    ],
  ])('%s', (_, watches, message, target) => {
    expectStep(make({}, watches), 'Say when to stop', message, target);
  });

  test.each([
    ['none', []],
    ['one', [good]],
    ['the same twice', [good, good]],
    ['20, the most', Array(20).fill(good)],
    [
      'odd text',
      [
        ['=1+1', '@x'],
        ['-', '+'],
        ['\u{1F680}', '\u00e9'],
      ],
    ],
    ['long words', [['x'.repeat(80), 'y'.repeat(200)]]],
  ])('AC-28: %s is Ready', (_, watches) => {
    const plan = make({}, watches);
    expect(planStatus(plan)).toBe('Ready');
    expect(nextStep(plan)).toBeNull();
  });
});

describe('Ready', () => {
  test.each([
    ['AC-28: the plan of the spec', {}],
    ['AC-12: from 95 down by 10', { now: '95', way: 'down', change: '10' }],
    ['just under 100', { now: '95', change: '4.99' }],
    ['just above 0', { now: '5', way: 'down', change: '4.99' }],
    ['AC-13: "2.5%"', { change: '2.5%' }],
    ['a percentage with spaces', { now: ' 10 % ' }],
    ['the smallest percentage', { now: '0.01', change: '10' }],
    ['the largest percentage', { now: '99.99', way: 'down', change: '10' }],
    // 525371292 x 2 / 100000000 = 10.5 days
    [
      'the most people a day',
      { now: '50', change: '0.01', power: '90', people: '100000000' },
    ],
    // From 10 to 85 is 7 in each group or fewer, so 1000 days are enough.
    ['the fewest people a day', { change: '75', people: '1', days: '1000' }],
    // 1035 x 2 / 600 = 3.45 days
    ['one week to wait', { change: '4', days: '7' }],
    ['more than 8 weeks', { people: '137', days: '63' }],
    ['long words', { idea: 'x'.repeat(200), better: 'y'.repeat(200) }],
  ])('%s', (_, parts) => {
    const plan = make(parts);
    expect(planStatus(plan)).toBe('Ready');
    expect(nextStep(plan)).toBeNull();
  });
});

test('the first status that fits wins, whatever comes after it', () => {
  // Each step puts right what the one before it says.
  let parts = {
    idea: '',
    count: '',
    now: '',
    change: '',
    people: '',
    days: 'a month',
    better: '',
    same: '',
    worse: '',
  };
  const seen = [planStatus(make(parts, [['', '']]))];
  for (const next of [
    { idea: 'A shorter form' },
    { count: 'Orders' },
    { days: '' },
    { now: '10' },
    { change: '2' },
    { people: '50' },
    { days: '28' },
    { days: '154' },
    { better: 'Do it', same: 'Do it', worse: 'Do it' },
    { same: 'Leave it' },
  ]) {
    parts = { ...parts, ...next };
    seen.push(planStatus(make(parts, [['', '']])));
  }
  seen.push(planStatus(make(parts)));
  expect(seen).toEqual([
    'Say what to test',
    'Say what you count',
    'Fix a number',
    'Say where you are now',
    'Say what change is worth it',
    'Say how many people come',
    'Say how long you can wait',
    'It would never finish',
    'Say what you will do',
    'Skip the test',
    'Say when to stop',
    'Ready',
  ]);
});

test('a new plan goes up, and is 80 percent sure', () => {
  const plan = makeEmpty();
  expect(plan).toMatchObject({
    title: 'Untitled plan',
    way: 'up',
    power: '80',
    watches: [],
  });
  expect(planStatus(plan)).toBe('Say what to test');
});

describe('R4: the counts', () => {
  const words = (plan) =>
    counts(plan).map(({ count, words: after }) => `${count} ${after}`);
  const watch = ['Returns', 'More than 8'];

  test.each([
    [
      'the plan of the spec',
      make({}, [watch]),
      ['3,841 in each group', '14 days', '1 to watch'],
    ],
    [
      'the numbers of the spec',
      make({ people: '300' }, [watch]), // 7682 / 300 = 25.6 days
      ['3,841 in each group', '28 days', '1 to watch'],
    ],
    [
      'many days',
      make({ people: '1' }),
      ['3,841 in each group', '7,686 days', '0 to watch'],
    ],
    [
      'few people',
      make({ now: '50', change: '25', power: '90' }, [watch, ['', '']]),
      ['77 in each group', '7 days', '2 to watch'],
    ],
    ['an empty plan', makeEmpty(), ['0 to watch']],
    ['a mistake', make({ now: 'about 10' }, [watch]), ['1 to watch']],
    ['no people yet', make({ people: '' }, [watch]), ['1 to watch']],
  ])('%s', (_, plan, expected) => {
    expect(words(plan)).toEqual(expected);
  });

  test('each has an id of its own', () => {
    const ids = counts(make()).map(({ id }) => id);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(3);
  });
});

test('nothing changes the plan it is given', () => {
  const plan = make({ people: '50' }, [['Returns', '']]);
  const before = structuredClone(plan);
  planStatus(plan);
  nextStep(plan);
  counts(plan);
  problemOf(plan, 'now');
  expect(plan).toEqual(before);
});

test('the largest and the smallest numbers, and one more', () => {
  const problem = (part, text) => problemOf(make({ [part]: text }), part);
  expect(problem('people', '100000000')).toBe('');
  expect(problem('people', '100000001')).toBe(
    'That is more than 100,000,000 people a day.',
  );
  expect(problem('days', '1')).toBe('');
  expect(problem('days', '1000')).toBe('');
  expect(problem('days', '1001')).toBe(
    'That is more than 1,000 days. Nobody waits that long.',
  );
  expect(problem('now', '12.555 %')).toBe(
    '"12.555 %" has too many digits. Use two after the period, such as 2.55.',
  );
  expect(problem('now', 'about 2.555')).toContain("isn't a percentage");
  expect(problem('now', '2.555 or so')).toContain("isn't a percentage");
});

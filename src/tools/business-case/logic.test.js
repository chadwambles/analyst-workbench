import { describe, expect, test } from 'vitest';
import {
  caseStatus,
  counts,
  nextStep,
  problemOf,
  sheet,
  STATUS,
} from './logic.js';
import { amount, clinic, make } from './testCase.js';

const BUILDING = amount('cost', 'once', [1000, 2000, 3000], {
  name: 'Building it',
});
// 36 x 100 = 3600, so it pays back.
const HOURS = amount('gain', 'month', [90, 100, 110], { name: 'Hours' });
const LICENSE = amount('cost', 'month', [10, 20, 30]);

const goTo = (part, action) => ({ action, goTo: { part } });
const goToAmount = (number, part) => ({
  action: `Go to amount ${number}`,
  goTo: { row: `a${number}`, part },
});
const addAmount = (kind) => ({
  action: 'Add an amount',
  goTo: { add: 'amounts', parts: { kind } },
});
const goToMonths = goTo('months', 'Go to the months');

test('the sheet has the names and limits of the spec', () => {
  const number = { limit: 15 };
  expect(sheet).toMatchObject({
    key: 'cases',
    item: 'case',
    items: 'cases',
    untitled: 'Untitled case',
    column: 'case',
    ready: 'Ready',
    fields: {
      what: { name: 'what you want', limit: 200 },
      nothing: { name: 'if you do nothing', limit: 200 },
      years: {
        name: 'look ahead',
        choices: { 1: '1 year', 2: '2 years', 3: '3 years', 5: '5 years' },
        start: '3',
      },
      months: { name: 'months until it works', limit: 10 },
      reason: { name: 'another reason', limit: 200 },
    },
    tables: {
      amounts: {
        item: 'amount',
        items: 'amounts',
        limit: 50,
        parts: {
          name: { name: 'amount', limit: 80 },
          kind: {
            name: 'kind',
            choices: {
              cost: 'Cost',
              gain: 'Benefit',
              nothing: 'Cost of doing nothing',
            },
            start: 'cost',
          },
          when: {
            name: 'when',
            choices: { once: 'Once', month: 'Each month', year: 'Each year' },
            start: 'once',
          },
          low: { name: 'low', ...number },
          likely: { name: 'likely', ...number },
          high: { name: 'high', ...number },
          source: { name: 'source', limit: 200 },
        },
      },
    },
  });
  // The order of the columns in the CSV, and of the choices.
  expect(Object.keys(sheet.fields)).toEqual([
    'what',
    'nothing',
    'years',
    'months',
    'reason',
  ]);
  const { parts } = sheet.tables.amounts;
  expect(Object.keys(parts)).toEqual([
    'name',
    'kind',
    'when',
    'low',
    'likely',
    'high',
    'source',
  ]);
  expect(Object.values(sheet.fields.years.choices)).toHaveLength(4);
  expect(Object.keys(parts.kind.choices)).toEqual(['cost', 'gain', 'nothing']);
  expect(Object.keys(parts.when.choices)).toEqual(['once', 'month', 'year']);
  expect(Object.keys(sheet.worked.fields)).toEqual([
    'worst difference',
    'likely difference',
    'best difference',
    'pays back after',
  ]);
});

test('the statuses have the words of the spec', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Say what you want to do',
      'Say what doing nothing means',
      'Add an amount',
      'Name every amount',
      'Add a cost',
      'Add a benefit',
      'Fix a number',
      'Put them in order',
      'Give a range',
      'Say where it comes from',
      'It does not pay back',
      'Ready',
    ].sort(),
  );
});

const ASK_WANT = 'What do you want to do? One line is enough.';
const ASK_NOTHING = 'What happens if nobody does anything?';
const ASK_MONTHS =
  'How many months until it works? Write 0 if it works right away.';
const ASK_REASON =
  "In the likely case, it doesn't pay back in 3 years. Is there another reason to do it?";

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'nothing under what you want',
      make([BUILDING, HOURS], { what: '' }),
      'Say what you want to do',
      { message: ASK_WANT, ...goTo('what', 'Go to what you want') },
    ],
    [
      'only spaces under what you want',
      make([BUILDING, HOURS], { what: '   ' }),
      'Say what you want to do',
      { message: ASK_WANT, ...goTo('what', 'Go to what you want') },
    ],
    [
      'AC-11: nothing under doing nothing',
      make([BUILDING, HOURS], { nothing: '' }),
      'Say what doing nothing means',
      { message: ASK_NOTHING, ...goTo('nothing', 'Go to doing nothing') },
    ],
    [
      'only spaces under doing nothing',
      make([BUILDING, HOURS], { nothing: '  ' }),
      'Say what doing nothing means',
      { message: ASK_NOTHING, ...goTo('nothing', 'Go to doing nothing') },
    ],
    [
      'no amounts',
      make([]),
      'Add an amount',
      { message: 'What will it cost?', ...addAmount('cost') },
    ],
    [
      'an amount without a name',
      make([BUILDING, { ...HOURS, name: '' }]),
      'Name every amount',
      {
        message: 'Amount 2 has no name. What is it for?',
        ...goToAmount(2, 'name'),
      },
    ],
    [
      'the first of two amounts without a name',
      make([BUILDING, { ...HOURS, name: '  ' }, { ...LICENSE, name: '' }]),
      'Name every amount',
      {
        message: 'Amount 2 has no name. What is it for?',
        ...goToAmount(2, 'name'),
      },
    ],
    [
      'only a benefit',
      make([HOURS]),
      'Add a cost',
      {
        message: 'Nothing costs money yet. What will it cost?',
        ...addAmount('cost'),
      },
    ],
    [
      'only a cost of doing nothing',
      make([{ ...HOURS, kind: 'nothing' }]),
      'Add a cost',
      {
        message: 'Nothing costs money yet. What will it cost?',
        ...addAmount('cost'),
      },
    ],
    [
      'AC-18: only costs',
      make([BUILDING, LICENSE]),
      'Add a benefit',
      {
        message: 'What does it bring in, or what does doing nothing cost?',
        ...addAmount('gain'),
      },
    ],
    [
      'no months',
      make([BUILDING, HOURS], { months: '' }),
      'Fix a number',
      { message: ASK_MONTHS, ...goToMonths },
    ],
    [
      'months of only spaces',
      make([BUILDING, HOURS], { months: '  ' }),
      'Fix a number',
      { message: ASK_MONTHS, ...goToMonths },
    ],
    [
      'AC-12: "soon"',
      make([BUILDING, HOURS], { months: 'soon' }),
      'Fix a number',
      {
        message: '"soon" isn\'t a number of months. Write it like 6.',
        ...goToMonths,
      },
    ],
    [
      'half a month',
      make([BUILDING, HOURS], { months: '4.5' }),
      'Fix a number',
      {
        message: '"4.5" isn\'t a number of months. Write it like 6.',
        ...goToMonths,
      },
    ],
    [
      '36 months of 3 years',
      make([BUILDING, HOURS], { months: '36' }),
      'Fix a number',
      {
        message:
          'It works after 36 months, but you only look 3 years ahead. You would get nothing back.',
        ...goToMonths,
      },
    ],
    [
      'AC-13: 12 months of 1 year',
      make([BUILDING, HOURS], { months: '12', years: '1' }),
      'Fix a number',
      {
        message:
          'It works after 12 months, but you only look 1 year ahead. You would get nothing back.',
        ...goToMonths,
      },
    ],
    [
      'the months before the amounts',
      make([{ ...BUILDING, low: '' }, HOURS], { months: 'soon' }),
      'Fix a number',
      {
        message: '"soon" isn\'t a number of months. Write it like 6.',
        ...goToMonths,
      },
    ],
    [
      'no low number',
      make([HOURS, { ...LICENSE, low: '' }]),
      'Fix a number',
      {
        message: '"License" has no low number. What is the least it could be?',
        ...goToAmount(2, 'low'),
      },
    ],
    [
      'AC-14: no likely number',
      make([HOURS, { ...LICENSE, likely: '' }]),
      'Fix a number',
      {
        message: '"License" has no likely number. What do you expect?',
        ...goToAmount(2, 'likely'),
      },
    ],
    [
      'no high number, only spaces',
      make([HOURS, { ...LICENSE, high: '  ' }]),
      'Fix a number',
      {
        message: '"License" has no high number. What is the most it could be?',
        ...goToAmount(2, 'high'),
      },
    ],
    ...['low', 'likely', 'high'].map((part) => [
      `"18,00" as the ${part} number`,
      make([HOURS, { ...LICENSE, [part]: '18,00' }]),
      'Fix a number',
      {
        message: '"18,00" isn\'t an amount. Write it like 1500 or 12.50.',
        ...goToAmount(2, part),
      },
    ]),
    [
      'the first amount with a problem, whichever problem it has',
      make([HOURS, { ...LICENSE, high: 'ten' }, { ...BUILDING, low: '' }]),
      'Fix a number',
      {
        message: '"ten" isn\'t an amount. Write it like 1500 or 12.50.',
        ...goToAmount(2, 'high'),
      },
    ],
    [
      'low before likely, and likely before high',
      make([HOURS, { ...LICENSE, low: 'ten', likely: '', high: '' }]),
      'Fix a number',
      {
        message: '"ten" isn\'t an amount. Write it like 1500 or 12.50.',
        ...goToAmount(2, 'low'),
      },
    ],
    [
      'AC-17: no source',
      make([HOURS, { ...LICENSE, source: '' }]),
      'Say where it comes from',
      {
        message:
          'Where does "License" come from? A guess is fine, as long as you say whose it is.',
        ...goToAmount(2, 'source'),
      },
    ],
    [
      'the first of two amounts without a source',
      make([HOURS, { ...LICENSE, source: '   ' }, { ...BUILDING, source: '' }]),
      'Say where it comes from',
      {
        message:
          'Where does "License" come from? A guess is fine, as long as you say whose it is.',
        ...goToAmount(2, 'source'),
      },
    ],
    [
      'AC-23: 3600 back from 4000',
      make([amount('cost', 'once', [3000, 4000, 5000]), HOURS]),
      'It does not pay back',
      { message: ASK_REASON, ...goTo('reason', 'Go to the reason') },
    ],
    [
      'a reason of only spaces',
      make([amount('cost', 'once', [3000, 4000, 5000]), HOURS], {
        reason: '   ',
      }),
      'It does not pay back',
      { message: ASK_REASON, ...goTo('reason', 'Go to the reason') },
    ],
    [
      'the years looked ahead in words',
      make([BUILDING, HOURS], { years: '1' }), // 12 x 100 - 2000
      'It does not pay back',
      {
        message: ASK_REASON.replace('3 years', '1 year'),
        ...goTo('reason', 'Go to the reason'),
      },
    ],
  ])('%s', (_, plan, status, next) => {
    expect(caseStatus(plan)).toBe(status);
    expect(sheet.status(plan)).toBe(status);
    expect(nextStep(plan)).toEqual(next);
  });

  // The spec says which amount to go to, and not which of its cells.
  test.each([
    [
      'AC-15: low above likely',
      [HOURS, { ...LICENSE, low: '21' }],
      'Put them in order',
      'In "License", the low number is higher than the likely one.',
      2,
    ],
    [
      'likely above high',
      [HOURS, { ...LICENSE, high: '19.99' }],
      'Put them in order',
      'In "License", the likely number is higher than the high one.',
      2,
    ],
    [
      'both, where the low one comes first',
      [HOURS, amount('cost', 'once', [3, 2, 1])],
      'Put them in order',
      'In "License", the low number is higher than the likely one.',
      2,
    ],
    [
      'the first of two amounts out of order',
      [HOURS, { ...LICENSE, high: '1' }, { ...BUILDING, low: '9999' }],
      'Put them in order',
      'In "License", the likely number is higher than the high one.',
      2,
    ],
    [
      'AC-16: every amount exact',
      [amount('gain', 'month', 100), amount('cost', 'month', 20)],
      'Give a range',
      'Every amount is exact. Which one are you least sure of?',
      1,
    ],
    [
      'the same number typed in three ways',
      [
        amount('gain', 'month', ['100', ' 100.0 ', '100.00']),
        amount('cost', 'once', 5),
      ],
      'Give a range',
      'Every amount is exact. Which one are you least sure of?',
      1,
    ],
  ])('%s', (_, amounts, status, message, number) => {
    const plan = make(amounts);
    expect(caseStatus(plan)).toBe(status);
    expect(nextStep(plan)).toMatchObject({
      message,
      action: `Go to amount ${number}`,
      goTo: { row: `a${number}` },
    });
  });

  test.each([
    ['the example of the spec', clinic()],
    ['a cost and a benefit', make([BUILDING, HOURS])],
    [
      'a cost, and a cost of doing nothing',
      make([BUILDING, { ...HOURS, kind: 'nothing' }]),
    ],
    ['a range in one amount', make([amount('cost', 'once', 1000), HOURS])],
    [
      'low the same as likely',
      make([amount('cost', 'once', [1000, 1000, 1001]), HOURS]),
    ],
    [
      'likely the same as high',
      make([amount('cost', 'once', [999, 1000, 1000]), HOURS]),
    ],
    [
      '9 less than 10, and not after it as a word',
      make([amount('cost', 'once', [9, 10, 100]), HOURS]),
    ],
    ['an amount from 0', make([amount('cost', 'once', [0, 0, 1]), HOURS])],
    [
      'spaces around the numbers',
      make([amount('cost', 'once', [' 1 ', ' 2', '3 ']), HOURS]),
    ],
    [
      '35 of 36 months',
      make([amount('cost', 'once', [1, 2, 3]), HOURS], { months: '35' }),
    ],
    // 36 x 100 = 3600
    [
      'just as much back',
      make([amount('cost', 'once', [3000, 3600, 5000]), HOURS]),
    ],
    [
      'AC-23: another reason',
      make([amount('cost', 'once', [3000, 4000, 5000]), HOURS], {
        reason: 'The law asks for it',
      }),
    ],
    [
      'odd names, also the same twice',
      make(
        [
          '=1+1',
          '-5',
          '@home',
          'Caf\u00e9 \u{1F680}',
          'Same',
          'Same',
          'x'.repeat(80),
        ]
          .map((name) => ({ ...HOURS, name }))
          .concat(BUILDING),
      ),
    ],
    ['50 amounts', make([BUILDING, ...Array(49).fill(HOURS)])],
  ])('is Ready with %s', (_, plan) => {
    expect(caseStatus(plan)).toBe('Ready');
    expect(nextStep(plan)).toBeNull();
  });

  test('AC-23: a cent less than it costs does not pay back', () => {
    const plan = make([amount('cost', 'once', [3000, 3600.01, 5000]), HOURS]);
    expect(caseStatus(plan)).toBe('It does not pay back');
  });

  test('the first status that fits wins, whatever comes after it', () => {
    // Each one puts right what the one before it says.
    const bad = amount('gain', 'month', ['x', 'x', 'x'], {
      name: '',
      source: '',
    });
    const named = { ...bad, name: 'Hours' };
    const cost = { ...named, kind: 'cost' };
    const numbers = (low, likely, high) => [
      { ...named, low, likely, high },
      { ...cost, low: '9999', likely: '9999', high: '9999' },
    ];
    const sourced = numbers('1', '2', '3').map((one) => ({
      ...one,
      source: 'A guess',
    }));
    const steps = [
      make([], { what: '', nothing: '', months: 'x' }),
      make([], { nothing: '', months: 'x' }),
      make([], { months: 'x' }),
      make([bad], { months: 'x' }),
      make([named], { months: 'x' }),
      make([cost], { months: 'x' }),
      make([named, cost], { months: 'x' }),
      make([named, cost]),
      make(numbers('3', '2', '1')),
      make(numbers('2', '2', '2')),
      make(numbers('1', '2', '3')),
      make(sourced),
      make(sourced, { reason: 'The law' }),
    ];
    expect(steps.map(caseStatus)).toEqual([
      'Say what you want to do',
      'Say what doing nothing means',
      'Add an amount',
      'Name every amount',
      'Add a cost',
      'Add a benefit',
      'Fix a number',
      'Fix a number',
      'Put them in order',
      'Give a range',
      'Say where it comes from',
      'It does not pay back',
      'Ready',
    ]);
  });
});

describe('AC-12 and R7: the words under the months', () => {
  // Without amounts, so the callout is about something else.
  const under = (months, years = '3') => problemOf(make([], { months, years }));

  test.each([
    ['soon', '3', '"soon" isn\'t a number of months. Write it like 6.'],
    ['-1', '3', '"-1" isn\'t a number of months. Write it like 6.'],
    ['=1+1', '3', '"=1+1" isn\'t a number of months. Write it like 6.'],
    [
      '36',
      '3',
      'It works after 36 months, but you only look 3 years ahead. You would get nothing back.',
    ],
    [
      '24',
      '2',
      'It works after 24 months, but you only look 2 years ahead. You would get nothing back.',
    ],
    [
      '60',
      '5',
      'It works after 60 months, but you only look 5 years ahead. You would get nothing back.',
    ],
    [
      '13',
      '1',
      'It works after 13 months, but you only look 1 year ahead. You would get nothing back.',
    ],
  ])('under "%s" with %s ahead', (months, years, words) => {
    expect(under(months, years)).toBe(words);
  });

  test.each([
    ['0', '1'],
    ['11', '1'],
    ['23', '2'],
    ['35', '3'],
    ['59', '5'],
  ])('none under %s with %s ahead', (months, years) => {
    expect(under(months, years)).toBe('');
  });

  // The spec doesn't say whether an empty field is a mistake. If there are words,
  // they are those of the callout.
  test('no other words under an empty field', () => {
    expect(['', ASK_MONTHS]).toContain(under(''));
  });
});

describe('R4: the counts', () => {
  const words = (kinds) =>
    counts(make(kinds.map((kind) => amount(kind, 'once', 1)))).map(
      ({ count, words: after }) => `${count} ${after}`,
    );

  test.each([
    [
      ['cost', 'gain', 'cost', 'nothing', 'cost', 'gain'],
      ['3 costs', '2 benefits', '1 of doing nothing'],
    ],
    [
      ['gain', 'cost', 'nothing', 'nothing'],
      ['1 cost', '1 benefit', '2 of doing nothing'],
    ],
    [[], ['0 costs', '0 benefits', '0 of doing nothing']],
  ])('of %j', (kinds, expected) => {
    expect(words(kinds)).toEqual(expected);
  });

  test('count an amount with nothing in it, and have ids of their own', () => {
    const plan = make([{}, {}]);
    expect(counts(plan)[0]).toMatchObject({ count: 2, words: 'costs' });
    expect(new Set(counts(plan).map(({ id }) => id)).size).toBe(3);
  });
});

test('nothing changes the case it is given', () => {
  const plan = clinic();
  const before = structuredClone(plan);
  caseStatus(plan);
  nextStep(plan);
  counts(plan);
  problemOf(plan);
  expect(plan).toEqual(before);
});

test('an amount with too many digits is called too large', () => {
  const step = (high) =>
    nextStep(
      make([
        amount('cost', 'once', ['1', '2', high]),
        amount('gain', 'once', 5),
      ]),
    )?.message;
  expect(step('1000000000')).toBe(
    '"1000000000" is too large. Leave out three zeros in every amount.',
  );
  expect(step('1000000000.555')).toBe(
    '"1000000000.555" has too many digits. Use up to two after the decimal point, such as 12.50.',
  );
});

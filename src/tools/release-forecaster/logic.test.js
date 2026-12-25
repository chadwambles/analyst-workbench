import { describe, expect, test } from 'vitest';
import { counts, fieldProblem, nextStep, sheet, STATUS } from './logic.js';
import { make, same, WEEKS } from './testForecast.js';

const goToPeriod = (number) => ({
  action: `Go to period ${number}`,
  goTo: { row: `p${number}`, part: 'done' },
});
const goToLeft = { action: 'Go to what is left', goTo: { part: 'left' } };
const goToStart = { action: 'Go to the start', goTo: { part: 'start' } };
const goToDate = { action: 'Go to the date', goTo: { part: 'target' } };
const addPeriod = {
  action: 'Add a period',
  goTo: { add: 'periods', parts: {} },
};

const ASK_LEFT =
  'How much is left to do? Count it the same way as what was finished.';
const NONE_LEFT = '0 is left. There is nothing to forecast.';
const ASK_START = 'When does the next period start?';
const TOO_MUCH =
  'This takes more than 260 periods. Forecast a smaller part first.';

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'forecasts',
    item: 'forecast',
    items: 'forecasts',
    untitled: 'Untitled forecast',
    column: 'forecast',
    ready: 'Ready',
    fields: {
      left: { name: 'left', limit: 20 },
      period: {
        name: 'length',
        choices: {
          week: '1 week',
          two: '2 weeks',
          three: '3 weeks',
          four: '4 weeks',
        },
        start: 'week',
      },
      start: { name: 'start', limit: 20 },
      target: { name: 'asked for', limit: 20 },
    },
    tables: {
      periods: {
        item: 'period',
        items: 'periods',
        limit: 100,
        parts: {
          when: { name: 'when', limit: 40 },
          done: { name: 'finished', limit: 10 },
        },
      },
    },
  });
  // The order of the columns in the CSV, and of the choices.
  expect(Object.keys(sheet.fields)).toEqual([
    'left',
    'period',
    'start',
    'target',
  ]);
  expect(Object.values(sheet.fields.period.choices)).toEqual([
    '1 week',
    '2 weeks',
    '3 weeks',
    '4 weeks',
  ]);
  expect(Object.keys(sheet.tables)).toEqual(['periods']);
  expect(Object.keys(sheet.tables.periods.parts)).toEqual(['when', 'done']);
});

test('the statuses have the words of the spec', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Say how much is left',
      'Say when it starts',
      'Fix a period',
      'Add more history',
      'Nothing was finished',
      'Fix the date',
      'Cut the work',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'AC-11: nothing under what is left',
      make(WEEKS, { left: '' }),
      'Say how much is left',
      { message: ASK_LEFT, ...goToLeft },
    ],
    [
      'only spaces under what is left',
      make(WEEKS, { left: '   ' }),
      'Say how much is left',
      { message: ASK_LEFT, ...goToLeft },
    ],
    [
      'AC-11: "about 40" left',
      make(WEEKS, { left: 'about 40' }),
      'Say how much is left',
      {
        message: '"about 40" is not a number. Write it like 40 or 7.5.',
        ...goToLeft,
      },
    ],
    [
      'AC-11: 0 left',
      make(WEEKS, { left: '0' }),
      'Say how much is left',
      { message: NONE_LEFT, ...goToLeft },
    ],
    [
      'AC-12: no start',
      make(WEEKS, { start: '' }),
      'Say when it starts',
      { message: ASK_START, ...goToStart },
    ],
    [
      'a start of only spaces',
      make(WEEKS, { start: '  ' }),
      'Say when it starts',
      { message: ASK_START, ...goToStart },
    ],
    [
      'AC-12: a start of "May"',
      make(WEEKS, { start: 'May' }),
      'Say when it starts',
      {
        message: '"May" is not a date. Write it like 2027-05-03.',
        ...goToStart,
      },
    ],
    [
      'AC-12: a start that does not exist',
      make(WEEKS, { start: '2027-02-30' }),
      'Say when it starts',
      {
        message: '"2027-02-30" is not a date. Write it like 2027-05-03.',
        ...goToStart,
      },
    ],
    [
      'AC-14: a period without a number',
      make([6, '', 7, 8, 9]),
      'Fix a period',
      {
        message:
          'How much was finished in period 2? Write 0 if it was nothing.',
        ...goToPeriod(2),
      },
    ],
    [
      'a period of only spaces',
      make([6, '  ', 7, 8, 9]),
      'Fix a period',
      {
        message:
          'How much was finished in period 2? Write 0 if it was nothing.',
        ...goToPeriod(2),
      },
    ],
    [
      'AC-14: a period with "ten"',
      make([6, 'ten', 7, 8, 9]),
      'Fix a period',
      {
        message: 'Period 2 has "ten". Write it like 10 or 7.5.',
        ...goToPeriod(2),
      },
    ],
    [
      'the first of two periods with a problem, whichever problem it has',
      make([6, 'ten', '', 8, 9]),
      'Fix a period',
      {
        message: 'Period 2 has "ten". Write it like 10 or 7.5.',
        ...goToPeriod(2),
      },
    ],
    [
      'no periods',
      make([]),
      'Add more history',
      {
        message:
          'What was finished in each of the last weeks? 5 of them make a forecast.',
        ...addPeriod,
      },
    ],
    [
      '3 periods',
      make([6, 7, 8]),
      'Add more history',
      {
        message:
          '3 periods say too little. Add 2 more, and there is a forecast.',
        ...addPeriod,
      },
    ],
    [
      'AC-15: 4 periods',
      make([6, 7, 8, 9]),
      'Add more history',
      {
        message:
          '4 periods say too little. Add 1 more, and there is a forecast.',
        ...addPeriod,
      },
    ],
    [
      'AC-16: 5 periods with 0',
      make(same(0, 5)),
      'Nothing was finished',
      {
        message:
          'Nothing was finished in any period, so no date can be worked out.',
        ...goToPeriod(1),
      },
    ],
    [
      'AC-26: "June" was asked for',
      make(WEEKS, { target: 'June' }),
      'Fix the date',
      {
        message: '"June" is not a date. Write it like 2027-06-30.',
        ...goToDate,
      },
    ],
    [
      'AC-26: a date before the start was asked for',
      make(WEEKS, { target: '2027-04-01' }),
      'Fix the date',
      {
        message: '2027-04-01 is before the next period starts.',
        ...goToDate,
      },
    ],
    [
      'AC-22: more left than fits in 260 periods',
      make(same(1, 5), { left: '261' }),
      'Cut the work',
      { message: TOO_MUCH, ...goToLeft },
    ],
  ])('%s', (_, forecast, status, next) => {
    expect(sheet.status(forecast)).toBe(status);
    expect(nextStep(forecast)).toEqual(next);
  });

  test('1 period needs 4 more', () => {
    const forecast = make([6]);
    expect(sheet.status(forecast)).toBe('Add more history');
    // The spec has no words for one, so "say" and "says" are both fine.
    expect(nextStep(forecast)).toEqual({
      message: expect.stringMatching(
        /^1 period says? too little\. Add 4 more, and there is a forecast\.$/,
      ),
      ...addPeriod,
    });
  });

  test.each([
    ['ten periods', make(WEEKS)],
    ['5 periods, the fewest', make([6, 9, 4, 7, 8])],
    ['100 periods, the most', make(same(7, 100))],
    ['one period that is not 0', make([0, 0, 0, 0, 7])],
    ['spaces around what was typed', make(WEEKS, { left: ' 40 ' })],
    ['spaces around the start', make(WEEKS, { start: ' 2027-05-03 ' })],
    ['a start on 29 February', make(WEEKS, { start: '2028-02-29' })],
    ['a date of only spaces', make(WEEKS, { target: '   ' })],
    ['a date on the start itself', make(WEEKS, { target: '2027-05-03' })],
    ['a date long after it', make(WEEKS, { target: '2099-12-31' })],
    ['periods of 4 weeks', make(WEEKS, { period: 'four' })],
    // 260 x 1 = 260
    ['work for just 260 periods', make(same(1, 5), { left: '260' })],
    // The chance that one is not done in 260 periods is 0.98^260 = 0.5 percent.
    [
      'less than 5 percent that are never done',
      make([...same(0, 98), 1, 1], { left: '1' }),
    ],
    ['the largest number', make(same(99999.99, 5), { left: '99999.99' })],
    [
      'names with odd text',
      make([
        ['=1+1', 6],
        ['', 9],
        ['Caf\u00e9 \u{1F680}', 4],
        ['Same', 7],
        ['Same', 8],
      ]),
    ],
  ])('is Ready with %s', (_, forecast) => {
    expect(sheet.status(forecast)).toBe('Ready');
    expect(nextStep(forecast)).toBeNull();
  });

  test.each([
    ['a start of 29 February in another year', { start: '2027-02-29' }],
    ['a date with other words', { start: '3/5/2027' }],
  ])('is not Ready with %s', (_, parts) => {
    expect(sheet.status(make(WEEKS, parts))).toBe('Say when it starts');
  });

  test.each(['-5', '1,5', '1 000', '7.555', '100000', '=1+1', '0.00'])(
    'is not Ready with "%s" left',
    (left) => {
      expect(sheet.status(make(WEEKS, { left }))).toBe('Say how much is left');
    },
  );

  test('one day before the start is too early', () => {
    const forecast = make(WEEKS, { target: '2027-05-02' });
    expect(sheet.status(forecast)).toBe('Fix the date');
  });

  test('more than 5 percent that are never done is too much', () => {
    // 0.99^260 = 7.3 percent are not done in 260 periods.
    const forecast = make([...same(0, 99), 1], { left: '1' });
    expect(sheet.status(forecast)).toBe('Cut the work');
  });

  test('the first status that fits wins, whatever comes after it', () => {
    // Each one puts right what the one before it says.
    const wrong = { left: 'x', start: 'x', target: 'x' };
    const steps = [
      make(['x', 0], wrong),
      make(['x', 0], { ...wrong, left: '9999' }),
      make(['x', 0], { ...wrong, left: '9999', start: '2027-05-03' }),
      make([0, 0], { left: '9999', target: 'x' }),
      make(same(0, 5), { left: '9999', target: 'x' }),
      make(same(1, 5), { left: '9999', target: 'x' }),
      make(same(1, 5), { left: '9999', target: '2027-06-30' }),
      make(same(1, 5), { left: '99', target: '2027-06-30' }),
    ];
    expect(steps.map(sheet.status)).toEqual([
      'Say how much is left',
      'Say when it starts',
      'Fix a period',
      'Add more history',
      'Nothing was finished',
      'Fix the date',
      'Cut the work',
      'Ready',
    ]);
  });
});

describe('AC-13 and R7: the words under a field', () => {
  test.each([
    [
      'left',
      { left: 'about 40' },
      '"about 40" is not a number. Write it like 40 or 7.5.',
    ],
    [
      'start',
      { start: 'May' },
      '"May" is not a date. Write it like 2027-05-03.',
    ],
    [
      'start',
      { start: '2027-02-30' },
      '"2027-02-30" is not a date. Write it like 2027-05-03.',
    ],
    [
      'target',
      { target: 'June' },
      '"June" is not a date. Write it like 2027-06-30.',
    ],
    [
      'target',
      { target: '2027-04-01' },
      '2027-04-01 is before the next period starts.',
    ],
  ])('under "%s" with %j', (part, parts, words) => {
    // With no history, so the callout can be about something else.
    expect(fieldProblem(make([], parts), part)).toBe(words);
  });

  test('a problem is under its own field only', () => {
    const forecast = make(WEEKS, { start: 'May' });
    expect(fieldProblem(forecast, 'left')).toBeNull();
    expect(fieldProblem(forecast, 'target')).toBeNull();
    // Without a start, no date is before it.
    const asked = make(WEEKS, { start: '', target: '2027-04-01' });
    expect(fieldProblem(asked, 'target')).toBeNull();
  });

  test.each(['left', 'start', 'target'])('none under a good "%s"', (part) => {
    const forecast = make([], { target: '2027-06-30' });
    expect(fieldProblem(forecast, part)).toBeNull();
  });

  test('none under an empty date that was asked for', () => {
    expect(fieldProblem(make([]), 'target')).toBeNull();
  });

  // The spec doesn't say whether these count as a mistake in the field. If
  // there are words, they are those of the callout.
  test.each([
    ['nothing left typed', { left: '' }, 'left', ASK_LEFT],
    ['0 left', { left: '0' }, 'left', NONE_LEFT],
    ['no start', { start: '' }, 'start', ASK_START],
  ])('with %s there are no other words', (_, parts, part, words) => {
    expect([null, words]).toContain(fieldProblem(make([], parts), part));
  });
});

describe('R4: the counts', () => {
  const words = (periods) =>
    counts(make(periods)).map(({ count, words: after }) => `${count} ${after}`);

  test('have their ids', () => {
    expect(counts(make(WEEKS)).map(({ id }) => id)).toEqual([
      'periods',
      'least',
      'most',
    ]);
  });

  test.each([
    ['eight periods', [3, 9, 4, 7, 8, 5, 7, 6], ['8', '3', '9']],
    ['9 is less than 10', [10, 9], ['2', '9', '10']],
    ['0 counts', [0, 5], ['2', '0', '5']],
    ['parts of a number', [7.5, 0.25], ['2', '0.25', '7.5']],
    ['only periods with a number', [6, '', 'ten', ' 8 '], ['2', '6', '8']],
  ])('%s', (_, periods, [number, least, most]) => {
    expect(words(periods)).toEqual([
      `${number} periods`,
      `${least} at least`,
      `${most} at most`,
    ]);
  });

  test('one is "1 period"', () => {
    expect(words([7])).toEqual(['1 period', '7 at least', '7 at most']);
  });

  test.each([
    ['no periods', []],
    ['no number', ['', 'ten']],
  ])('with %s there is only "0 periods"', (_, periods) => {
    expect(words(periods)).toEqual(['0 periods']);
  });
});

test('nothing changes the forecast it is given', () => {
  const forecast = make([10, 9, 4, 7, 8], { target: '2027-06-30' });
  const before = structuredClone(forecast);
  sheet.status(forecast);
  nextStep(forecast);
  counts(forecast);
  fieldProblem(forecast, 'left');
  expect(forecast).toEqual(before);
});

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import {
  mostFromCache,
  missingIn,
  twiceAsMany,
  whatMatters,
  workedOut,
} from './cost.js';
import {
  counts,
  nextStep,
  problemOf,
  problemOfDay,
  problemOfGuess,
  sheet,
} from './logic.js';

const same = (text) => [text, text, text];
const AMOUNTS = {
  people: ['500', '1,000', '3,000'],
  uses: ['1', '1.5', '3'],
  in: same('500'),
  out: same('500'),
  instructions: same('1,500'),
  per100: ['130', '150', '200'],
  cached: same('0'),
  again: same('0'),
  steps: same(''),
  added: same(''),
  minutes: same('4'),
};
// The id of a row is the name of its guess.
const estimate = (fields = {}, amounts = {}) => ({
  ...createItem(sheet, 'i1', '2027-01-01T00:00:00.000Z'),
  pay: 'tokens',
  unit: 'tokens',
  several: 'no',
  currency: 'USD',
  priceIn: '2.00',
  priceOut: '8.00',
  source: 'The price page of our supplier',
  day: '2027-01-02',
  hour: '40',
  checked: '10',
  ...fields,
  amounts: Object.entries({ ...AMOUNTS, ...amounts }).map(
    ([what, [low, likely, high]]) =>
      newRow(sheet, 'amounts', what, { what, low, likely, high }),
  ),
});
const EMPTY = Object.fromEntries(
  Object.keys(AMOUNTS).map((what) => [what, same('')]),
);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-10T12:00:00'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('AC-16: the button goes to what is missing', () => {
  const CACHE = { cached: same('10') };
  const PRICES = 'Type the prices';
  const MINUTES = 'Count the time to check';
  test.each([
    ['Say how you pay', 'pay', 'How do you pay?', { pay: '' }],
    [
      'Fill in the guesses',
      'several',
      'Does one use have several steps?',
      { several: '' },
    ],
    [PRICES, 'priceIn', 'Going in', { priceIn: '' }],
    [PRICES, 'priceOut', 'Coming out', { priceOut: '' }],
    [PRICES, 'priceCached', 'Read from a cache', {}, CACHE],
    [
      PRICES,
      'priceWrite',
      'Written to a cache',
      { priceCached: '0.20', priceWrite: 'cheap' },
      CACHE,
    ],
    [
      PRICES,
      'pricePerson',
      'Price for one person in a month',
      { pay: 'person' },
    ],
    [PRICES, 'currency', 'Currency', { currency: '' }],
    ['Say where the price is from', 'source', 'Found at', { source: '' }],
    [MINUTES, 'hour', 'Cost of an hour', { hour: '' }],
    [MINUTES, 'checked', 'Answers that somebody checks', { checked: '' }],
  ])('%s: %s', (status, part, label, fields, amounts) => {
    const item = estimate(fields, amounts);
    expect(sheet.status(item)).toBe(status);
    const { message, action, goTo } = nextStep(item);
    expect(message.trim()).not.toBe('');
    expect(action).toBe(`Go to "${label}"`);
    expect(goTo).toEqual({ part });
  });

  test.each([
    ['no likely number', { uses: ['1', '', '3'] }, 'uses', 'likely'],
    ['a low that is no number', { uses: ['few', '2', '3'] }, 'uses', 'low'],
    ['a high that is no number', { uses: ['1', '2', 'many'] }, 'uses', 'high'],
    ['low is higher', { uses: ['3', '2', '4'] }, 'uses', 'low'],
    ['likely is higher', { uses: ['1', '5', '4'] }, 'uses', 'likely'],
    ['no minutes', { minutes: same('') }, 'minutes', 'likely'],
  ])('in the row of the guess: %s', (_, amounts, row, part) => {
    expect(nextStep(estimate({}, amounts)).goTo).toEqual({ row, part });
  });

  test('the words say which of two is higher', () => {
    const says = (people) => nextStep(estimate({}, { people })).message;
    expect(says(['9', '5', '10'])).toBe(
      'For "People", low is higher than likely.',
    );
    expect(says(['1', '50', '10'])).toBe(
      'For "People", likely is higher than high.',
    );
  });

  test.each([
    ['2.01', '', 'going in'],
    ['3.00', '4.00', 'going in'],
    ['1.50', '1.00', 'writing to it'],
  ])(
    '%s from the cache, and "%s" to write to it, is higher than %s',
    (priceCached, priceWrite, words) => {
      const item = estimate({ priceCached, priceWrite }, CACHE);
      expect(sheet.status(item)).toBe(PRICES);
      const { message, action, goTo } = nextStep(item);
      expect(message).toContain(words);
      expect(action).toBe('Go to "Read from a cache"');
      expect(goTo).toEqual({ part: 'priceCached' });
    },
  );

  test('prices for a cache from before do not count for each person', () => {
    const item = estimate(
      { pay: 'person', pricePerson: '25', priceCached: '9', priceWrite: 'x' },
      CACHE,
    );
    expect(sheet.status(item)).toBe('Worked out');
  });
});

describe('R8: the day of the price', () => {
  test.each(['yesterday', '2027-02-30', '2-1-2027', '2027-01-12'])(
    '"%s" is no day on which it was found',
    (day) => {
      const item = estimate({ day });
      expect(sheet.status(item)).toBe('Say where the price is from');
      expect(nextStep(item)).toMatchObject({
        action: 'Go to "On"',
        goTo: { part: 'day' },
      });
      expect(nextStep(item).message).toContain(day);
      expect(problemOfDay(item)).toContain(day);
    },
  );

  test('the two kinds of wrong days get other words', () => {
    expect(problemOfDay(estimate({ day: '2027-01-12' }))).toMatch(/to come/);
    expect(problemOfDay(estimate({ day: ' soon ' }))).toMatch(/^"soon" is no/);
  });

  // Somebody who is ahead of this clock can already have the next day.
  test.each(['2027-01-02', '2027-01-10', '2027-01-11', '', '  '])(
    'nothing is wrong with "%s"',
    (day) => {
      expect(problemOfDay(estimate({ day }))).toBe('');
    },
  );
});

describe('R7: what is wrong with a number', () => {
  test.each(['', '   ', '0', '1,500', '1.5', '150'])(
    'nothing is wrong with "%s"',
    (typed) => {
      expect(problemOf(typed)).toBe('');
    },
  );

  test('a decimal comma, with how to write it', () => {
    expect(problemOf(' 0,15 ')).toMatch(/^"0,15" .*comma.* 0\.15\.$/);
  });

  test.each(['-1', ' -1 ', '- 2.5', '-1,500'])('"%s" is below 0', (typed) => {
    expect(problemOf(typed)).toMatch(/below 0/);
  });

  test.each(['many', 'a-1', '-1 or 2', '-', '-x', '5 EUR'])(
    '"%s" is no number',
    (typed) => {
      expect(problemOf(typed)).toContain(`"${typed}" is no number`);
    },
  );

  test('spaces around it are not in the words', () => {
    expect(problemOf('  many ')).toContain('"many"');
  });

  test('a percentage goes from 0 to 100', () => {
    for (const typed of ['0', '99.5', '100'])
      expect(problemOf(typed, { isPercent: true }), typed).toBe('');
    for (const typed of ['100.5', '101'])
      expect(problemOf(typed, { isPercent: true })).toMatch(/0 to 100/);
  });

  test('steps are whole numbers from 1 on', () => {
    for (const typed of ['1', '2', '1,000'])
      expect(problemOf(typed, { isWhole: true }), typed).toBe('');
    for (const typed of ['0', '0.5', '1.5'])
      expect(problemOf(typed, { isWhole: true }), typed).toMatch(
        /whole numbers.* 1 /,
      );
  });
});

describe('the first number of a guess that is wrong', () => {
  const problem = (what, row) =>
    problemOfGuess(estimate({}, { [what]: row }), what);

  test.each([
    ['people', ['few', '2', 'many'], 'low', /"few"/],
    ['people', ['1', '2', 'many'], 'high', /"many"/],
    ['cached', ['0', '50', '120'], 'high', /0 to 100/],
    ['again', ['0', '101', ''], 'likely', /0 to 100/],
    ['steps', ['0', '2', '3'], 'low', /whole/],
    ['people', ['3', '2', '4'], 'low', /^Low is higher than likely/],
    ['people', ['1', '5', '4'], 'likely', /^Likely is higher than high/],
  ])('%s, %j', (what, row, part, words) => {
    const found = problem(what, row);
    expect(found.part).toBe(part);
    expect(found.words).toMatch(words);
  });

  test.each([
    ['people', ['1', '2', '3']],
    ['people', same('')],
    ['uses', ['0.5', '150', '200']],
    ['minutes', same('0')],
  ])('nothing is wrong with %s, %j', (what, row) => {
    expect(problem(what, row)).toBeNull();
  });
});

describe('what is missing', () => {
  const missing = (fields, amounts) =>
    missingIn(estimate(fields, amounts)).toSorted();

  test('nothing, when it is worked out', () => {
    expect(missing()).toEqual([]);
  });

  test.each([
    [
      { pay: '', currency: '', priceIn: '' },
      EMPTY,
      ['minutes', 'pay', 'people'],
    ],
    [{ several: '' }, {}, ['several']],
    [{ currency: ' ' }, {}, ['currency']],
    [{}, { uses: ['3', '2', '4'] }, ['uses']],
    [{ hour: '', checked: '' }, {}, ['checked', 'hour']],
    [{}, { cached: same('10') }, ['priceCached']],
    [
      { priceCached: '0', priceWrite: 'x' },
      { cached: same('10') },
      ['priceWrite'],
    ],
    [{ priceCached: '3' }, { cached: same('10') }, ['cache']],
  ])('%o, %o', (fields, amounts, expected) => {
    expect(missing(fields, amounts)).toEqual(expected);
  });

  test('R10: nothing is worked out until it is there', () => {
    for (const item of [
      estimate({ priceOut: '' }),
      estimate({ currency: '' }),
      estimate({ hour: '' }),
    ]) {
      expect(whatMatters(item)).toEqual([]);
      expect(workedOut(item)).toEqual([]);
      expect(twiceAsMany(item)).toBeNull();
      expect(mostFromCache(item)).toBeNull();
    }
  });
});

describe('AC-13: the sums', () => {
  const results = (item) => workedOut(item).map(({ result }) => result);

  test('one for each step of the work, with the numbers of R9', () => {
    const item = estimate(
      { several: 'yes' },
      {
        people: same('1,000'),
        uses: same('2'),
        instructions: same('800'),
        in: same('400'),
        out: same('300'),
        added: same('600'),
        steps: same('10'),
      },
    );
    // One use is (52,500 x 2 + 3,000 x 8) / 1,000,000 = 0.129. The time to check is
    // 2,000 x 10 percent x 4 / 60 x 40 = 533.33
    expect(results(item)).toEqual([
      '52,500',
      '3,000',
      '0.129',
      '258',
      '533.3333333',
      '791.3333333',
      '9,496',
    ]);
  });

  test('the time to check is there, also when it comes to 0', () => {
    expect(results(estimate())).toContain('400');
    const item = estimate({ checked: '0' });
    expect(workedOut(item).some(({ words }) => /check/.test(words))).toBe(true);
  });
});

test('R4: a small amount keeps its two digits after the point', () => {
  const item = estimate({ currency: ' USD' }, { minutes: same('0') });
  const [likely, range] = counts(item);
  expect(likely.count).toBe('USD 12.00');
  expect(range.count).toBe('USD 4.00');
  expect(range.words).toContain('72.00');
});

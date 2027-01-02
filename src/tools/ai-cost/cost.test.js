import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import {
  costOf,
  mostFromCache,
  showAmount,
  stepsFactor,
  twiceAsMany,
  whatMatters,
  workedOut,
} from './cost.js';
import { sheet } from './logic.js';

const NOW = '2027-01-01T00:00:00.000Z';
const COLUMNS = ['low', 'likely', 'high'];
const EXAMPLES = JSON.parse(
  readFileSync(new URL('./accuracy/examples.json', import.meta.url), 'utf8'),
);
const WITH_RESULT = EXAMPLES.filter(({ expect: result }) => result !== null);
const WITHOUT_RESULT = EXAMPLES.filter(({ expect: result }) => result === null);

// amounts: { [guess]: [low, likely, high] }
function estimateOf({ amounts, ...fields }) {
  return {
    ...createItem(sheet, 'i1', NOW),
    ...fields,
    amounts: Object.entries(amounts).map(([what, [low, likely, high]], nr) =>
      newRow(sheet, 'amounts', `a${nr + 1}`, { what, low, likely, high }),
    ),
  };
}

const same = (text) => [text, text, text];

// One use is 800 tokens in and 200 out: (800 x 2 + 200 x 8) / 1,000,000 = 0.0032.
// A month is 100 x 10 x 0.0032 = 3.20.
const plain = ({ amounts, ...fields } = {}) =>
  estimateOf({
    pay: 'tokens',
    unit: 'tokens',
    several: 'no',
    currency: 'USD',
    priceIn: '2.00',
    priceOut: '8.00',
    priceCached: '',
    priceWrite: '',
    pricePerson: '',
    hour: '',
    checked: '100',
    ...fields,
    amounts: {
      people: same('100'),
      uses: same('10'),
      in: same('300'),
      out: same('200'),
      instructions: same('500'),
      per100: ['130', '150', '200'],
      cached: same('0'),
      again: same('0'),
      steps: same(''),
      added: same(''),
      minutes: same('0'),
      ...amounts,
    },
  });

// The numbers of R9: F = 800, I = 400, O = 300 and R = 600.
const inSteps = (steps, { amounts, ...fields } = {}) =>
  plain({
    several: 'yes',
    ...fields,
    amounts: {
      instructions: same('800'),
      in: same('400'),
      out: same('300'),
      added: same('600'),
      steps: same(steps),
      ...amounts,
    },
  });

// As close as plain numbers in a computer get, for very small and very large ones.
function expectSame(actual, expected, about) {
  if (expected === null) return expect(actual, about).toBeNull();
  expect(typeof actual, about).toBe('number');
  const room = Math.abs(expected) * 1e-9 + 1e-15;
  expect(Math.abs(actual - expected), about).toBeLessThanOrEqual(room);
}

describe('AC-6: the examples that were worked out by hand', () => {
  test('there are at least 40', () => {
    expect(EXAMPLES.length).toBeGreaterThanOrEqual(40);
  });

  test.each(WITH_RESULT.map((one) => [one.id, one.why, one]))(
    '%s: %s',
    (id, why, { estimate, expect: expected }) => {
      const cost = costOf(estimateOf(estimate));
      expect(cost).not.toBeNull();
      for (const column of COLUMNS)
        for (const [part, number] of Object.entries(expected[column]))
          expectSame(cost[column][part], number, `${column} ${part}`);
    },
  );

  test.each(WITHOUT_RESULT.map((one) => [one.id, one.why, one]))(
    '%s has no result: %s',
    (id, why, { estimate }) => {
      expect(costOf(estimateOf(estimate))).toBeNull();
    },
  );
});

describe('AC-7: steps', () => {
  test('one step costs the same as no steps', () => {
    const parts = {
      amounts: { in: ['200', '300', '900'], minutes: same('3') },
    };
    const fields = { hour: '40', ...parts };
    const single = costOf(plain(fields));
    const oneStep = costOf(
      plain({
        ...fields,
        several: 'yes',
        amounts: { ...parts.amounts, steps: same('1'), added: same('5,000') },
      }),
    );
    expect(single).not.toBeNull();
    expect(oneStep).toEqual(single);
  });

  test.each([
    ['1', 1200, 300],
    ['2', 3300, 600],
    ['3', 6300, 900],
    ['10', 52500, 3000],
  ])('%s steps send the tokens of R9', (steps, tokensIn, tokensOut) => {
    const { low, likely, high } = costOf(inSteps(steps));
    for (const column of [low, likely, high])
      expect(column).toMatchObject({ tokensIn, tokensOut });
  });

  test('10 steps cost 2.7 times as much as 10 single uses', () => {
    // 10 steps: (52,500 x 2 + 3,000 x 8) / 1,000,000 = 0.129
    // 10 single uses: 10 x (1,200 x 2 + 300 x 8) / 1,000,000 = 0.048
    // 0.129 / 0.048 = 2.6875
    expect(stepsFactor(inSteps('10'))).toBeCloseTo(2.6875, 10);
  });

  test('one step costs 1 time as much as a single use', () => {
    expect(stepsFactor(inSteps('1'))).toBeCloseTo(1, 10);
  });

  test('the number of times is that of the likely steps', () => {
    const item = inSteps('10', { amounts: { steps: ['1', '10', '40'] } });
    expect(stepsFactor(item)).toBeCloseTo(2.6875, 10);
  });

  test('without steps there is no number of times', () => {
    expect(stepsFactor(plain())).toBeNull();
    expect(stepsFactor(inSteps('10', { several: 'no' }))).toBeNull();
  });
});

describe('R9: the most that can come from the cache', () => {
  test.each([
    // (1,200 - 400) / 1,200
    ['1 step', inSteps('1'), 800 / 1200],
    // (6,300 - 400 - 2 x 900) / 6,300
    ['3 steps', inSteps('3'), 4100 / 6300],
    // (52,500 - 400 - 9 x 900) / 52,500, about 84 percent
    ['10 steps', inSteps('10'), 44000 / 52500],
    // (800 - 300) / 800
    ['no steps', plain(), 0.625],
    // The likely column: (1,000 - 500) / 1,000
    ['a range', plain({ amounts: { in: ['100', '500', '2,000'] } }), 0.5],
    ['no instructions', plain({ amounts: { instructions: same('0') } }), 0],
  ])('%s', (_, item, share) => {
    expect(mostFromCache(item)).toBeCloseTo(share, 10);
  });

  test('there is none when you pay for each person', () => {
    const item = plain({ pay: 'person', pricePerson: '25' });
    expect(mostFromCache(item)).toBeNull();
  });

  test('nothing that goes in gives no broken number', () => {
    const item = plain({
      amounts: { in: same('0'), instructions: same('0') },
    });
    expect(mostFromCache(item)).not.toBeNaN();
  });
});

describe('AC-8: the edges give a number', () => {
  const CACHED = { priceCached: '0.20', priceWrite: '2.50' };
  test.each([
    // No people, so nothing in a month. One use still costs 0.0032.
    ['0 people', plain({ amounts: { people: same('0') } }), 0.0032, 0],
    // (800 x 0.20 + 200 x 8) / 1,000,000 = 0.00176
    [
      '100 percent from the cache',
      plain({ ...CACHED, amounts: { cached: same('100') } }),
      0.00176,
      1.76,
    ],
    // 200 x 8 / 1,000,000
    ['a price in of 0', plain({ priceIn: '0' }), 0.0016, 1.6],
    // 800 x 2 / 1,000,000
    ['a price out of 0', plain({ priceOut: '0' }), 0.0016, 1.6],
    ['both prices 0', plain({ priceIn: '0', priceOut: '0' }), 0, 0],
    // 200 x 8 / 1,000,000: what is read from the cache is free
    [
      'a price from the cache of 0',
      plain({ priceCached: '0', amounts: { cached: same('100') } }),
      0.0016,
      1.6,
    ],
    // (900,000,000 x 2 + 200 x 8) / 1,000,000, with no instructions
    [
      'a very large number',
      plain({
        amounts: { in: same('900,000,000'), instructions: same('0') },
      }),
      1800.0016,
      1800001.6,
    ],
  ])('%s', (_, item, use, month) => {
    const cost = costOf(item);
    for (const column of COLUMNS) {
      expectSame(cost[column].use, use, column);
      expectSame(cost[column].month, month, column);
      expectSame(cost[column].year, month * 12, column);
    }
  });

  test('a price of 0 for each person', () => {
    const item = plain({ pay: 'person', pricePerson: '0' });
    expect(costOf(item).likely).toMatchObject({ ai: 0, month: 0, year: 0 });
  });
});

// The same numbers in every run.
function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe('AC-9: low is never above likely, and likely never above high', () => {
  const random = randomFrom(88);
  const between = (least, most, digits = 0) =>
    (least + random() * (most - least)).toFixed(digits);
  const three = (least, most, digits) =>
    [1, 2, 3]
      .map(() => between(least, most, digits))
      .sort((a, b) => Number(a) - Number(b));
  const oneOf = (...all) => all[Math.floor(random() * all.length)];

  const randomEstimate = (withCache) => {
    const cached = between(0, 2, 3);
    const dearer = () => (Number(cached) + random() * 20).toFixed(3);
    return estimateOf({
      pay: 'tokens',
      unit: oneOf('tokens', 'words'),
      several: oneOf('no', 'yes'),
      currency: 'USD',
      priceIn: dearer(),
      priceOut: between(0, 80, 2),
      priceCached: withCache ? cached : '',
      priceWrite: withCache ? oneOf('', dearer()) : '',
      pricePerson: '',
      hour: between(0, 120, 2),
      checked: between(0, 100, 1),
      amounts: {
        people: three(0, oneOf(3, 200, 50000)),
        uses: three(0, 40, 1),
        in: three(0, oneOf(10, 9000)),
        out: three(0, oneOf(10, 9000)),
        instructions: three(0, oneOf(10, 9000)),
        per100: three(100, 400, 1),
        cached: withCache ? three(0, 100, 1) : same('0'),
        again: three(0, 100, 1),
        steps: three(1, oneOf(3, 60)),
        added: three(0, oneOf(10, 5000)),
        minutes: three(0, 20, 1),
      },
    });
  };

  test.each([
    ['without a cache', false],
    ['with a cache', true],
  ])('500 random estimates %s', (_, withCache) => {
    for (let nr = 1; nr <= 500; nr += 1) {
      const item = randomEstimate(withCache);
      const cost = costOf(item);
      const about = `${nr}: ${JSON.stringify(item)}`;
      expect(cost, about).not.toBeNull();
      for (const part of ['use', 'ai', 'checking', 'month', 'year']) {
        const [low, likely, high] = COLUMNS.map((column) => cost[column][part]);
        const room = Math.abs(high) * 1e-12;
        expect(low, `${part}, ${about}`).toBeLessThanOrEqual(likely + room);
        expect(likely, `${part}, ${about}`).toBeLessThanOrEqual(high + room);
      }
    }
  });
});

describe('AC-10: no result while something is missing', () => {
  const GUESSES = [
    'people',
    'uses',
    'in',
    'out',
    'instructions',
    'cached',
    'again',
    'minutes',
  ];
  const without = (what) =>
    plain({ hour: '40', amounts: { [what]: ['1', '', '2'] } });

  test('with everything there is a result', () => {
    expect(costOf(plain())).not.toBeNull();
    expect(costOf(inSteps('3'))).not.toBeNull();
  });

  test.each(GUESSES)('no likely number for "%s"', (what) => {
    expect(costOf(without(what))).toBeNull();
  });

  test.each(['steps', 'added'])('no likely number for "%s"', (what) => {
    const item = inSteps('3', { amounts: { [what]: ['1', '', '2'] } });
    expect(costOf(item)).toBeNull();
  });

  test('no tokens for 100 words, when words are counted', () => {
    const amounts = { per100: same('') };
    expect(costOf(plain({ unit: 'words', amounts }))).toBeNull();
    expect(costOf(plain({ unit: 'tokens', amounts }))).not.toBeNull();
  });

  test.each([
    ['how you pay', { pay: '' }],
    ['one step or several', { several: '' }],
    ['the price in', { priceIn: '' }],
    ['the price out', { priceOut: '' }],
    ['a price of only spaces', { priceIn: '   ' }],
    ['a price that is no number', { priceOut: 'free' }],
    ['a price below 0', { priceIn: '-2.00' }],
    ['a price with a decimal comma', { priceOut: '0,15' }],
  ])('%s', (_, fields) => {
    expect(costOf(plain(fields))).toBeNull();
  });

  test('the price for each person', () => {
    expect(costOf(plain({ pay: 'person' }))).toBeNull();
  });

  test('the price from the cache counts as soon as one share is over 0', () => {
    const amounts = { cached: ['0', '0', '10'] };
    expect(costOf(plain({ amounts }))).toBeNull();
    expect(costOf(plain({ amounts, priceCached: '0.20' }))).not.toBeNull();
  });

  test.each([
    ['the cost of an hour', { hour: '', checked: '100' }],
    ['the answers that are checked', { hour: '40', checked: '' }],
  ])('%s, with minutes to check', (_, fields) => {
    const withMinutes = plain({ ...fields, amounts: { minutes: same('4') } });
    expect(costOf(withMinutes)).toBeNull();
    expect(costOf(plain(fields))).not.toBeNull();
  });

  test.each([
    ['101 percent from the cache', { cached: same('101') }],
    ['101 percent tried again', { again: same('101') }],
    ['a minus', { people: same('-1') }],
    ['a low number that is no number', { uses: ['few', '10', '10'] }],
  ])('%s', (_, amounts) => {
    expect(costOf(plain({ priceCached: '0.20', amounts }))).toBeNull();
  });

  test.each(['0', '1.5'])('%s steps', (steps) => {
    expect(costOf(inSteps(steps))).toBeNull();
  });

  test('no source and no day still give a result', () => {
    expect(costOf(plain({ source: '', day: '' }))).not.toBeNull();
  });
});

describe('AC-14: the time to check', () => {
  // 100 x 10 x 50 percent x 6 minutes / 60 x 40 = 2,000
  const item = plain({
    hour: '40',
    checked: '50',
    amounts: { minutes: same('6') },
  });

  test('stands apart from the cost of the AI, and is in the total', () => {
    const { likely } = costOf(item);
    expectSame(likely.ai, 3.2);
    expectSame(likely.checking, 2000);
    expectSame(likely.month, 2003.2);
    expectSame(likely.year, 24038.4);
  });

  test('is 0 when nobody checks', () => {
    const { likely } = costOf(plain());
    expect(likely.checking).toBe(0);
    expect(likely.month).toBe(likely.ai);
  });
});

describe('AC-12: what matters most', () => {
  // The likely month is 3.20 in all of these.
  const expectRows = (rows, expected) => {
    expect(rows.map(({ what }) => what)).toEqual(
      expected.map(([what]) => what),
    );
    expected.forEach(([what, low, high], nr) => {
      expectSame(rows[nr].low, low, `${what} low`);
      expectSame(rows[nr].high, high, `${what} high`);
    });
  };

  test('the guess that changes the cost most is on top', () => {
    const item = plain({
      amounts: {
        people: ['50', '100', '200'],
        in: ['200', '300', '400'],
        out: ['100', '200', '600'],
      },
    });
    expectRows(whatMatters(item), [
      // 50 x 10 x 0.0032 and 200 x 10 x 0.0032
      ['people', 1.6, 6.4],
      // 1,000 x (1,600 + 100 x 8) / 1,000,000 and 1,000 x (1,600 + 600 x 8) / 1,000,000
      ['out', 2.4, 6.4],
      // 1,000 x (700 x 2 + 1,600) / 1,000,000 and 1,000 x (900 x 2 + 1,600) / 1,000,000
      ['in', 3, 3.4],
    ]);
  });

  test('the time to check is in it', () => {
    const item = plain({
      hour: '60',
      amounts: { people: ['90', '100', '110'], minutes: ['1', '2', '4'] },
    });
    expectRows(whatMatters(item), [
      // 1,000 uses x 1 minute is 1,000, and x 4 minutes is 4,000. Each with 3.20
      ['minutes', 1003.2, 4003.2],
      // 900 x (2 + 0.0032) and 1,100 x (2 + 0.0032)
      ['people', 1802.88, 2203.52],
    ]);
  });

  test('a guess without a low and a high is not in it', () => {
    expect(whatMatters(plain())).toEqual([]);
    const item = plain({ amounts: { people: ['', '100', ''] } });
    expect(whatMatters(item)).toEqual([]);
  });

  test('the likely number counts for a low one that is empty', () => {
    const item = plain({ amounts: { people: ['', '100', '200'] } });
    expectRows(whatMatters(item), [['people', 3.2, 6.4]]);
  });

  test('a guess that does not count is not in it', () => {
    const item = plain({ amounts: { steps: ['1', '5', '20'] } });
    expect(whatMatters(item)).toEqual([]);
  });

  test('the cache is in it', () => {
    const item = plain({
      priceCached: '0.20',
      amounts: { cached: ['0', '50', '100'] },
    });
    const [row, ...others] = whatMatters(item);
    expect(others).toEqual([]);
    expect(row.what).toBe('cached');
    // All at 2.00 is 3.20. All at 0.20 is 1,000 x (160 + 1,600) / 1,000,000
    const [least, most] = [row.low, row.high].sort((a, b) => a - b);
    expectSame(least, 1.76);
    expectSame(most, 3.2);
  });
});

describe('AC-15: twice as many people', () => {
  test.each([
    ['for tokens', plain(), 6.4],
    // 2 x (3.20 + 1,000 x 3 / 60 x 40)
    [
      'with the time to check',
      plain({ hour: '40', amounts: { minutes: same('3') } }),
      4006.4,
    ],
    // 2 x 100 x 25
    ['for each person', plain({ pay: 'person', pricePerson: '25' }), 5000],
    [
      'the likely number of people counts',
      plain({ amounts: { people: ['1', '100', '900'] } }),
      6.4,
    ],
    ['0 people', plain({ amounts: { people: same('0') } }), 0],
  ])('%s', (_, item, month) => {
    expectSame(twiceAsMany(item), month);
  });
});

describe('R9: the amounts as they are shown', () => {
  test.each([
    [0, 'USD 0.00'],
    [0.00000014, 'USD 0.00000014'],
    [0.000055, 'USD 0.000055'],
    [0.0064, 'USD 0.0064'],
    [0.0099, 'USD 0.0099'],
    [0.004512, 'USD 0.0045'],
    [0.01, 'USD 0.01'],
    [0.0142, 'USD 0.01'],
    [0.32, 'USD 0.32'],
    [12, 'USD 12.00'],
    [12.346, 'USD 12.35'],
    [999.999, 'USD 1,000.00'],
    [1234.5, 'USD 1,234.50'],
    [36900000000, 'USD 36,900,000,000.00'],
  ])('%d is %s', (number, words) => {
    expect(showAmount(number, 'USD')).toBe(words);
  });

  test('the currency is the one that was typed', () => {
    expect(showAmount(4.4, 'EUR')).toBe('EUR 4.40');
  });
});

// A calculator for a sum as it is shown, such as "1,000 × 1.5 ÷ 60".
function calculate(shown) {
  const sum = String(shown)
    .replace(/,(?=\d{3})/g, '')
    .replace(/(\d+(?:\.\d+)?)\s*(?:%|percent)/g, '($1/100)')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–]/g, '-')
    .replace(/\p{L}+/gu, '')
    .trim();
  const pieces = sum.match(/\d+(?:\.\d+)?|[-+*/()]|\S/g) ?? [];
  let at = 0;
  const value = () => {
    const piece = pieces[at++];
    if (piece === '-') return -value();
    if (piece === '(') {
      const inside = added();
      if (pieces[at++] !== ')') throw new Error(`No ")" in: ${shown}`);
      return inside;
    }
    if (!/^\d/.test(piece ?? '')) throw new Error(`Can't work out: ${shown}`);
    return Number(piece);
  };
  const multiplied = () => {
    let total = value();
    while (pieces[at] === '*' || pieces[at] === '/')
      total = pieces[at++] === '*' ? total * value() : total / value();
    return total;
  };
  const added = () => {
    let total = multiplied();
    while (pieces[at] === '+' || pieces[at] === '-')
      total =
        pieces[at++] === '+' ? total + multiplied() : total - multiplied();
    return total;
  };
  const total = added();
  if (at !== pieces.length) throw new Error(`Can't work out: ${shown}`);
  return total;
}

// Half of the last digit that is shown, for a result that was rounded.
function expectShown(shown, number, about) {
  const digits = String(shown).match(/\.(\d+)/)?.[1].length ?? 0;
  const room = 0.5 * 10 ** -digits + Math.abs(number) * 1e-9;
  expect(Math.abs(calculate(shown) - number), about).toBeLessThanOrEqual(room);
}

describe('AC-13: how this was worked out', () => {
  test('the calculator of this test works', () => {
    expect(calculate('1,000 × 1.5 ÷ 60')).toBe(25);
    expect(calculate('(1 + 10%) × USD 2.00')).toBeCloseTo(2.2, 10);
    expect(calculate('10 − 2 × 3')).toBe(4);
    expect(() => calculate('2 ×')).toThrow();
  });

  test.each(WITH_RESULT.map((one) => [one.id, one.why, one]))(
    '%s: %s',
    (id, why, { estimate, expect: expected }) => {
      const sums = workedOut(estimateOf(estimate));
      expect(sums.length).toBeGreaterThan(0);
      for (const { words, sum, result } of sums) {
        expect(words.trim()).not.toBe('');
        expectShown(result, calculate(sum), `${words}: ${sum} = ${result}`);
      }
      const about = JSON.stringify(sums);
      const isShown = (number) =>
        sums.some(({ result }) => {
          const digits = String(result).match(/\.(\d+)/)?.[1].length ?? 0;
          const room = 0.5 * 10 ** -digits + Math.abs(number) * 1e-9;
          return Math.abs(calculate(result) - number) <= room;
        });
      expect(isShown(expected.likely.ai), about).toBe(true);
      expect(isShown(expected.likely.month), about).toBe(true);
    },
  );
});

import { describe, expect, test } from 'vitest';
import {
  guessesInWords,
  guessesOf,
  paysWords,
  readAmount,
  readMonths,
  resultOf,
  toTable,
  whereToLook,
} from './money.js';
import {
  amount,
  clinic,
  make,
  monthByMonth,
  withoutMinusZero,
} from './testCase.js';

const result = (amounts, parts) =>
  withoutMinusZero(resultOf(make(amounts, parts)));
const likely = (amounts, parts) => result(amounts, parts)[1];
const row = (name, doing, nothing, difference, paysAfter) => ({
  name,
  doing,
  nothing,
  difference,
  paysAfter,
});

describe('R8: reading an amount', () => {
  test.each([
    ['0', 0],
    ['0.00', 0],
    ['0.01', 0.01],
    ['7', 7],
    ['12.5', 12.5],
    ['12.50', 12.5],
    ['1500', 1500],
    ['1,500', 1500],
    ['18,000', 18000],
    ['250,000', 250000],
    ['1,250,000', 1250000],
    [' 1,250.50 ', 1250.5],
    ['999,999,999.99', 999999999.99],
    [' 1500 ', 1500],
    ['999999999', 999999999],
    ['999999999.99', 999999999.99],
  ])('"%s" is %d', (text, number) => {
    expect(readAmount(text)).toBe(number);
  });

  test.each([
    '',
    '   ',
    '12,50',
    '18,00',
    '18,0000',
    '1800,000',
    '1,25,000',
    '1250,000',
    '1,250000',
    '1,,250',
    ',500',
    '500,',
    '0,500',
    '012,500',
    '1,500.555',
    '12.50,000',
    '1,000,000,000',
    '1 500',
    '12.555',
    '1.2.3',
    '1000000000',
    '1000000000.00',
    '-1',
    '-0.01',
    '=1+1',
    '@5',
    '1e3',
    '0x10',
    'ten',
    'Infinity',
    'NaN',
    '\u20ac5',
    '5%',
    '100 a month',
    '\u{1F680}',
    'x'.repeat(15),
  ])('"%s" is no amount', (text) => {
    expect(readAmount(text)).toBeNull();
  });
});

describe('R7: reading the months until it works', () => {
  const read = (months, years = '3') => readMonths(make([], { months, years }));

  test.each([
    ['0', 0],
    ['1', 1],
    ['6', 6],
    ['35', 35],
  ])('"%s" is %d', (text, number) => {
    expect(read(text)).toBe(number);
  });

  test.each([
    '',
    '   ',
    'soon',
    '-1',
    '4.5',
    '4,5',
    '6 months',
    '=1+1',
    '1e1',
    '\u{1F680}',
    '9999999999',
  ])('"%s" is no number of months', (text) => {
    expect(read(text)).toBeNull();
  });

  test.each([
    ['1', 11],
    ['2', 23],
    ['3', 35],
    ['5', 59],
  ])('AC-13: with %s ahead, %i is the most', (years, most) => {
    expect(read(`${most}`, years)).toBe(most);
    expect(read(`${most + 1}`, years)).toBeNull();
  });
});

describe('R9: when each amount counts', () => {
  // 1 year, and it works after 2 months, so in 10 of the 12. Each amount is 120.
  const YEAR = { years: '1', months: '2' };

  test.each([
    // kind, when, doing, nothing, difference, pays back after
    ['cost', 'once', -120, 0, -120, null],
    ['cost', 'month', -1200, 0, -1200, null], // 10 x 120
    ['cost', 'year', -100, 0, -100, null], // 10 x 10
    ['gain', 'once', 120, 0, 120, 0],
    ['gain', 'month', 1200, 0, 1200, 0], // 10 x 120
    ['gain', 'year', 100, 0, 100, 0], // 10 x 10
    ['nothing', 'once', 0, -120, 120, 0],
    ['nothing', 'month', -240, -1440, 1200, 0], // 2 x 120, and 12 x 120
    ['nothing', 'year', -20, -120, 100, 0], // 2 x 10, and 12 x 10
  ])(
    '%s, %s: %i if you do it, %i if you do nothing',
    (kind, when, doing, nothing, difference, paysAfter) => {
      expect(likely([amount(kind, when, 120)], YEAR)).toEqual(
        row('Likely', doing, nothing, difference, paysAfter),
      );
    },
  );

  test.each([
    // On top of a cost of 100 at the start.
    ['gain', 'once', 20, 3], // -100 + 120 in month 3, the first in which it works
    ['gain', 'month', 1100, 3], // -100 + 10 x 120
    ['gain', 'year', 0, 12], // -100 + 10 x 10
    ['nothing', 'once', 20, 3],
    ['nothing', 'month', 1100, 3],
    ['nothing', 'year', 0, 12],
  ])(
    '%s, %s, less a cost of 100: %i, after %i months',
    (kind, when, difference, paysAfter) => {
      expect(
        likely([amount('cost', 'once', 100), amount(kind, when, 120)], YEAR),
      ).toMatchObject({ difference, paysAfter });
    },
  );
});

describe('R9: when it pays back', () => {
  const COST = amount('cost', 'once', 1000);
  const GAIN = amount('gain', 'month', 100);

  test('AC-19: 1000 once and 100 each month is 200 in a year, after 10 months', () => {
    // 12 x 100 - 1000 = 200, and 10 x 100 = 1000
    expect(likely([COST, GAIN], { years: '1' })).toEqual(
      row('Likely', 200, 0, 200, 10),
    );
  });

  test('AC-20: working after 2 months it is 0, after 12 months', () => {
    // 10 x 100 - 1000 = 0
    expect(likely([COST, GAIN], { years: '1', months: '2' })).toEqual(
      row('Likely', 0, 0, 0, 12),
    );
    // One month later there are 9 x 100.
    expect(likely([COST, GAIN], { years: '1', months: '3' })).toEqual(
      row('Likely', -100, 0, -100, null),
    );
  });

  test('AC-21: what doing nothing costs is saved', () => {
    const old = amount('nothing', 'month', 50);
    const small = amount('cost', 'once', 200);
    // 12 x 50 = 600, and 4 x 50 = 200
    expect(likely([small, old], { years: '1' })).toEqual(
      row('Likely', -200, -600, 400, 4),
    );
    // Until it works, 6 x 50 is paid either way: 200 + 300, and 6 + 4 months.
    expect(likely([small, old], { years: '1', months: '6' })).toEqual(
      row('Likely', -500, -600, 100, 10),
    );
  });

  test.each([
    // It works after 2 months, and 120 comes in once, in month 3.
    ['from the start, when it never goes below zero', 0, 10, 20, 0], // 120 - 10 x 10
    ['from the start, when it ends at zero', 0, 12, 0, 0], // 120 - 10 x 12
    ['never, when it ends below zero', 0, 13, -10, null], // 120 - 10 x 13
    ['in month 3, when it stays', 50, 7, 0, 3], // -50 + 120 - 10 x 7
    ['never, when it was above zero for a while', 50, 10, -30, null], // -50 + 120 - 100
  ])('%s', (_, once, monthly, difference, paysAfter) => {
    const amounts = [
      amount('cost', 'once', once),
      amount('cost', 'month', monthly),
      amount('gain', 'once', 120),
    ];
    expect(likely(amounts, { years: '1', months: '2' })).toMatchObject({
      difference,
      paysAfter,
    });
  });

  test.each([
    ['a twelfth of 1000', 1000, 'year', 1000, '1', 12],
    ['a twelfth of 100, for 5 years', 500, 'year', 100, '5', 60],
    ['a twelfth of 0.10', 0.5, 'year', 0.1, '5', 60],
    ['0.10', 0.7, 'month', 0.1, '1', 7],
    ['0.10', 1.1, 'month', 0.1, '1', 11],
  ])(
    'parts of a cent add up: %s each month',
    (_, once, when, gain, years, months) => {
      const amounts = [
        amount('cost', 'once', once),
        amount('gain', when, gain),
      ];
      expect(likely(amounts, { years }).paysAfter).toBe(months);
    },
  );

  test('an amount of 0 changes nothing, and is paid back at once', () => {
    expect(likely([amount('cost', 'once', 0)])).toEqual(
      row('Likely', 0, 0, 0, 0),
    );
  });

  test('the same amount twice counts twice', () => {
    expect(likely([COST, COST, GAIN], { years: '1' })).toMatchObject({
      difference: -800, // 1200 - 2000
      paysAfter: null,
    });
  });
});

describe('R10: the three cases', () => {
  test('the example of the spec', () => {
    // It works for 36 - 4 = 32 months.
    // Worst: 32 x 700 - 26000 - 32 x 200 - 4 x 300, and 36 x 300
    // Likely: 32 x 1100 - 18000 - 32 x 150 - 4 x 400, and 36 x 400
    // Best: 32 x 1500 - 14000 - 32 x 150 - 4 x 500, and 36 x 500
    // Each working month brings 1350 in the likely case: 14 x 1350 = 18900.
    // In the best case 1850: 8 x 1850 = 14800.
    expect(withoutMinusZero(resultOf(clinic()))).toEqual([
      row('Worst', -11200, -10800, -400, null),
      row('Likely', 10800, -14400, 25200, 18),
      row('Best', 27200, -18000, 45200, 12),
    ]);
  });

  test('AC-22: the worst has the high costs and the low benefits', () => {
    const amounts = [
      amount('cost', 'once', [1000, 2000, 4000]),
      amount('gain', 'month', [100, 200, 300]),
      amount('nothing', 'month', [10, 20, 30]),
    ];
    // Worst: 1200 - 4000. Likely: 2400 - 2000. Best: 3600 - 1000.
    // 10 x 220 = 2200, and 4 x 330 = 1320
    expect(result(amounts, { years: '1' })).toEqual([
      row('Worst', -2800, -120, -2680, null),
      row('Likely', 400, -240, 640, 10),
      row('Best', 2600, -360, 2960, 4),
    ]);
  });

  test.each([
    [10.4, 10],
    [10.6, 11],
    [0.4, 0],
    [999999999.99, 1000000000],
  ])('%d is rounded to %i', (typed, whole) => {
    expect(likely([amount('gain', 'once', typed)]).doing).toBe(whole);
    expect(likely([amount('cost', 'once', typed)]).doing).toBe(-whole + 0);
  });

  test('the largest numbers are right', () => {
    // 60 x 999999999.99 = 59999999999.4
    const most = amount('gain', 'month', '999999999.99');
    expect(likely([most], { years: '5' }).doing).toBe(59999999999);
  });

  test('is there without a name, a source, a cost or a benefit', () => {
    const parts = { what: '', nothing: '', years: '1' };
    const bare = { name: '', source: '' };
    expect(likely([amount('cost', 'once', 5, bare)], parts).doing).toBe(-5);
    expect(likely([amount('gain', 'once', 5, bare)], parts).doing).toBe(5);
  });

  const GOOD = amount('gain', 'month', [100, 200, 300]);
  test.each([
    ['no low number', [GOOD, { ...GOOD, low: '' }], {}],
    ['no likely number', [GOOD, { ...GOOD, likely: '  ' }], {}],
    ['no high number', [GOOD, { ...GOOD, high: '' }], {}],
    ['a comma in the wrong place', [{ ...GOOD, high: '18,00' }], {}],
    ['a number below zero', [{ ...GOOD, low: '-1' }], {}],
    ['low above likely', [GOOD, amount('cost', 'once', [2, 1, 3])], {}],
    ['likely above high', [GOOD, amount('cost', 'once', [1, 3, 2])], {}],
    ['no months', [GOOD], { months: '' }],
    ['"soon"', [GOOD], { months: 'soon' }],
    ['AC-13: 12 months of 1 year', [GOOD], { months: '12', years: '1' }],
  ])('is not there with %s', (_, amounts, parts) => {
    expect(result(amounts, parts)).toBeNull();
  });
});

describe('every kind and moment, against a list of every month', () => {
  const KINDS = ['cost', 'gain', 'nothing'];
  const WHENS = ['once', 'month', 'year'];
  const all = KINDS.flatMap((kind) => WHENS.map((when) => [kind, when]));
  // A twelfth of a multiple of 100 never ends in exactly a half.
  const SIZES = {
    once: [700, 900, 1600],
    month: [40, 50, 90],
    year: [400, 500, 1100],
  };
  const PERIODS = [
    ['1', [0, 1, 7, 11]],
    ['2', [0, 5, 23]],
    ['3', [0, 4, 35]],
    ['5', [0, 13, 59]],
  ];

  test.each(all)('%s, %s', (kind, when) => {
    for (const [otherKind, otherWhen] of all) {
      const amounts = [
        amount('cost', 'once', [500, 800, 1000]),
        amount(kind, when, SIZES[when]),
        amount(otherKind, otherWhen, SIZES[otherWhen]),
      ];
      for (const [years, starts] of PERIODS) {
        for (const start of starts) {
          for (const some of [amounts.slice(1, 2), amounts.slice(1), amounts]) {
            const plan = make(some, { years, months: `${start}` });
            expect(withoutMinusZero(resultOf(plan))).toEqual(
              ['Worst', 'Likely', 'Best'].map((name) =>
                monthByMonth(plan, name),
              ),
            );
          }
        }
      }
    }
  });
});

test.each([
  [0, '3', 'Right away'],
  [1, '3', '1 month'],
  [2, '3', '2 months'],
  [14, '3', '14 months'],
  [60, '5', '60 months'],
  [null, '1', 'Not in 1 year'],
  [null, '2', 'Not in 2 years'],
  [null, '3', 'Not in 3 years'],
  [null, '5', 'Not in 5 years'],
])('R9: paying back after %s in %s years is "%s"', (months, years, words) => {
  expect(paysWords(months, years)).toBe(words);
});

describe('R11: which guess matters most', () => {
  const guesses = (amounts, parts) => guessesOf(make(amounts, parts)) ?? [];
  const names = (amounts, parts) =>
    guesses(amounts, parts).map(({ name }) => name);
  const COST = amount('cost', 'once', 1000, { name: 'Building it' });

  test('the example of the spec, with the largest on top', () => {
    // The likely difference is 25200, and it works for 32 months.
    expect(guessesOf(clinic())).toMatchObject([
      // 25200 - 32 x 400, and 25200 + 32 x 400
      {
        id: 'a3',
        name: 'Hours at the front desk',
        low: 12400,
        high: 38000,
        between: 25600,
        decides: false,
      },
      // 25200 + 4000, and 25200 - 8000
      {
        id: 'a1',
        name: 'Building it',
        low: 29200,
        high: 17200,
        between: 12000,
      },
      // 25200 - 32 x 100, and 25200 + 32 x 100
      {
        id: 'a4',
        name: 'Phone contract',
        low: 22000,
        high: 28400,
        between: 6400,
      },
      // The same, and 25200 - 32 x 50
      { id: 'a2', name: 'License', low: 25200, high: 23600, between: 1600 },
    ]);
  });

  test('AC-25: the one that changes it most is on top', () => {
    const amounts = [
      amount('cost', 'once', [900, 1000, 1200], { name: 'Building it' }),
      amount('gain', 'month', [90, 100, 140], { name: 'Hours' }),
    ];
    // Hours: 12 x 90 - 1000, and 12 x 140 - 1000. Building: 1200 - 900, 1200 - 1200.
    expect(guesses(amounts, { years: '1' })).toMatchObject([
      { name: 'Hours', low: 80, high: 680, between: 600, decides: false },
      { name: 'Building it', low: 300, high: 0, between: 300 },
    ]);
    expect(names(amounts.toReversed(), { years: '1' })).toEqual([
      'Hours',
      'Building it',
    ]);
  });

  test.each([
    // -1000 + 12 x 50, and -1000 + 12 x 140
    [
      'a benefit from below zero',
      [COST, amount('gain', 'month', [50, 100, 140])],
      -400,
      680,
      true,
    ],
    // 1200 - 500, and 1200 - 2000
    [
      'a cost from above zero',
      [amount('cost', 'once', [500, 1000, 2000]), amount('gain', 'month', 100)],
      700,
      -800,
      true,
    ],
    // -1000 + 12 x 90, and -1000 + 12 x 140
    [
      'not one that stays above',
      [COST, amount('gain', 'month', [90, 100, 140])],
      80,
      680,
      false,
    ],
    // -1000 + 12 x 50, and -1000 + 12 x 80
    [
      'not one that stays below',
      [COST, amount('gain', 'month', [50, 60, 80])],
      -400,
      -40,
      false,
    ],
  ])('AC-26: decides: %s', (_, amounts, low, high, decides) => {
    expect(guesses(amounts, { years: '1' })).toMatchObject([
      { name: 'License', low, high, decides },
    ]);
  });

  test('AC-27: what it changes over the whole time counts', () => {
    const amounts = [
      amount('cost', 'once', [1000, 1200, 1500], { name: 'Building it' }),
      amount('cost', 'month', [10, 20, 30]),
      amount('gain', 'month', 100),
    ];
    // 36 x 20 = 720 is more than 500. With 6 months left it is 120.
    expect(guesses(amounts).map(({ between }) => between)).toEqual([720, 500]);
    expect(names(amounts)).toEqual(['License', 'Building it']);
    expect(names(amounts, { months: '30' })).toEqual([
      'Building it',
      'License',
    ]);
  });

  test('two that change it as much stay in the order of the case', () => {
    const gain = amount('gain', 'once', [10, 20, 30], { name: 'Gain' });
    const cost = amount('cost', 'once', [40, 50, 60], { name: 'Cost' });
    const month = amount('gain', 'year', [0, 20, 20], { name: 'Year' });
    expect(names([gain, cost, month], { years: '1' })).toEqual([
      'Gain',
      'Cost',
      'Year',
    ]);
    expect(names([month, cost, gain], { years: '1' })).toEqual([
      'Year',
      'Cost',
      'Gain',
    ]);
  });

  test('at most 5, and those that change it most', () => {
    const gains = [1, 6, 3, 5, 2, 4].map((size) =>
      amount('gain', 'once', [0, 0, size], { name: `Up to ${size}` }),
    );
    expect(names(gains)).toEqual([6, 5, 4, 3, 2].map((n) => `Up to ${n}`));
    expect(names(gains.slice(1))).toHaveLength(5);
  });

  test('only those with a range, also when it is on one side', () => {
    const amounts = [
      amount('cost', 'once', 100, { name: 'Exact' }),
      amount('cost', 'once', ['100', '100.0', '100.00'], { name: 'Same' }),
      amount('gain', 'once', [100, 100, 300], { name: 'Higher' }),
      amount('gain', 'once', [0, 100, 100], { name: 'Lower' }),
    ];
    expect(names(amounts)).toEqual(['Higher', 'Lower']);
    expect(names(amounts.slice(0, 2))).toEqual([]);
  });

  test.each([
    ['a number is missing', [{ ...COST, low: '' }], {}],
    ['a number is not in order', [amount('cost', 'once', [2, 1, 3])], {}],
    [
      'the months are not right',
      [amount('cost', 'once', [1, 2, 3])],
      { months: 'soon' },
    ],
    ['there are no amounts', [], {}],
  ])('are not there when %s', (_, amounts, parts) => {
    expect(guesses(amounts, parts)).toEqual([]);
  });
});

describe('AC-24: the table as Markdown', () => {
  const linesOf = (plan) => toTable(plan).trimEnd().split('\n');

  test('has commas, and words for when it pays back', () => {
    expect(linesOf(clinic())).toEqual([
      '| Case | If you do it | If you do nothing | Difference | Pays back after |',
      '| --- | --- | --- | --- | --- |',
      '| Worst | -11,200 | -10,800 | -400 | Not in 3 years |',
      '| Likely | 10,800 | -14,400 | 25,200 | 18 months |',
      '| Best | 27,200 | -18,000 | 45,200 | 12 months |',
    ]);
  });

  test('has no minus in front of 0', () => {
    const plan = make([amount('cost', 'once', [0, 0, 0.4])], { years: '1' });
    expect(linesOf(plan).slice(3)).toEqual([
      '| Likely | 0 | 0 | 0 | Right away |',
      '| Best | 0 | 0 | 0 | Right away |',
    ]);
    expect(linesOf(plan)[2]).toMatch(/^\| Worst \| 0 \| 0 \| 0 \|/);
  });
});

test('nothing changes the case it is given', () => {
  const plan = clinic();
  const before = structuredClone(plan);
  resultOf(plan);
  guessesOf(plan);
  toTable(plan);
  readMonths(plan);
  expect(plan).toEqual(before);
});

describe('what the first readers of this code found', () => {
  const plan1 = (amounts) => make(amounts, { years: '1' });

  test('a guess that decides is named, also when another changes more', () => {
    const plan = plan1([
      amount('cost', 'once', [900, 1000, 1300], { name: 'Building it' }),
      amount('gain', 'month', [100, 100, 200], { name: 'Hours' }),
    ]);
    expect(guessesOf(plan).map(({ name }) => name)).toEqual([
      'Hours',
      'Building it',
    ]);
    expect(whereToLook(plan)).toBe(
      '"Building it" alone decides if this pays back. Look into that one first.',
    );
  });

  test('two that decide are both named', () => {
    const plan = plan1([
      amount('cost', 'once', [500, 1000, 2000], { name: 'Building it' }),
      amount('gain', 'month', [50, 100, 140], { name: 'Hours' }),
    ]);
    expect(whereToLook(plan)).toBe(
      'Each of these can decide if this pays back: "Building it", "Hours". Look into those first.',
    );
  });

  test('without a guess that decides, the largest is named', () => {
    expect(whereToLook(plan1([amount('gain', 'month', [50, 100, 140])]))).toBe(
      'Look into "License" first. It changes the answer most.',
    );
    expect(whereToLook(plan1([amount('gain', 'month', 100)]))).toBe('');
  });

  test('halves go away from zero on both sides', () => {
    const likely = (kind) =>
      resultOf(plan1([amount(kind, 'once', 10.5)]))[1].difference;
    expect([likely('cost'), likely('gain')]).toEqual([-11, 11]);
  });
});

test('the table of guesses, also with an amount without a name', () => {
  const plan = make([
    amount('cost', 'once', [1000, 2000, 3000], { name: ' ' }),
    amount('gain', 'once', 5000),
  ]);
  expect(guessesInWords(guessesOf(plan))).toEqual([
    ['No name yet', '4,000', '2,000', '2,000'],
  ]);
});

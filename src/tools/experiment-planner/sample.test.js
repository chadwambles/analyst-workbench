import { describe, expect, test } from 'vitest';
import {
  daysFor,
  peopleInEach,
  readPercent,
  readWhole,
  smallestInTime,
  toTable,
  whatItTakes,
} from './sample.js';
import { make } from './testPlan.js';

// The people in each group were worked out apart from the tool, with the formula
// of R8 and 40 digits. The number before rounding up is in a comment.

describe('R8: people in each group', () => {
  test.each([
    // Published values
    ['AC-15: the manual of R', 50, 75, '90', 77], // 76.71
    ['AC-16: the example of UCLA', 30, 15, '80', 121], // 120.47
    // In the spec
    ['AC-17: from 10 to 12', 10, 12, '80', 3841], // 3840.85
    ['from 10 to 15', 10, 15, '80', 686], // 685.60
    ['from 20 to 25', 20, 25, '80', 1094], // 1093.74
    // More of the same formula
    ['90 percent takes more people', 10, 12, '90', 5142], // 5141.31
    ['80 percent takes fewer', 50, 75, '80', 58], // 57.67
    ['down is not the same as up', 10, 8, '80', 3213], // 3212.94
    ['a part just above a whole person', 95, 85, '80', 141], // 140.095
    ['percentages with two digits', 2.5, 2.75, '80', 64199], // 64198.72
    ['the smallest percentages', 0.01, 0.02, '80', 235430], // 235429.86
    ['the largest percentages', 99.98, 99.99, '80', 235430], // 235429.86
    ['the largest change', 0.01, 99.99, '80', 2], // 1.95
    ['the most people', 50, 50.01, '90', 525371292], // 525371291.58
  ])('%s', (_, now, becomes, sure, people) => {
    expect(peopleInEach(now, becomes, sure)).toBe(people);
  });

  test.each([
    ['back again', 12, 10, 3841],
    ['counting those who do not', 90, 88, 3841],
    ['both', 70, 85, 121],
  ])('it takes as many people %s', (_, now, becomes, people) => {
    expect(peopleInEach(now, becomes, '80')).toBe(people);
  });
});

describe('R8: days', () => {
  test.each([
    // 2 x 3841 = 7682
    ['AC-17: 12.8 days are 2 weeks', 3841, 600, 14],
    ['153.6 days are 22 weeks', 3841, 50, 154],
    ['7682 days are 1098 weeks', 3841, 1, 7686],
    ['just under a week', 3841, 1098, 7], // 6.997
    ['just over a week', 3841, 1097, 14], // 7.003
    ['the most people a day still take a week', 3841, 100000000, 7],
    // 2 x 77 = 154
    ['a week to the day', 77, 22, 7],
    ['two weeks to the day', 77, 11, 14],
    // 2 x 686 = 1372
    ['four weeks to the day', 686, 49, 28],
    ['just over four weeks', 686, 48, 35], // 28.6
  ])('%s', (_, inEach, people, days) => {
    expect(daysFor(inEach, people)).toBe(days);
  });
});

describe('R7: reading a percentage', () => {
  test.each([
    ['10', 10],
    ['2.5', 2.5],
    ['2.55', 2.55],
    ['0.01', 0.01],
    ['99.99', 99.99],
    ['2.5%', 2.5],
    ['2.5 %', 2.5],
    [' 2.5 % ', 2.5],
    ['  10  ', 10],
  ])('"%s" is %d', (text, number) => {
    expect(readPercent(text)).toBe(number);
  });

  test.each([
    '',
    '   ',
    '%',
    'about 10',
    'ten',
    '2,5',
    '2.555',
    '2.5%%',
    '%10',
    '1 0',
    '-5',
    '+5',
    '=1+1',
    '@10',
    '1e1',
    '1.2.3',
    '10\u{1F680}',
    'NaN',
    'Infinity',
    '0x10',
  ])('"%s" is no percentage', (text) => {
    expect(readPercent(text)).toBeNull();
  });
});

describe('R7: reading a whole number', () => {
  test.each([
    ['1', 1],
    ['28', 28],
    ['1000', 1000],
    ['1500', 1500],
    ['100000000', 100000000],
  ])('"%s" is %d', (text, number) => {
    expect(readWhole(text)).toBe(number);
  });

  test.each([
    '',
    '   ',
    'many',
    'a month',
    '1,500',
    '1 500',
    '2.5',
    '-5',
    '+5',
    '=1+1',
    '@10',
    '10%',
    '1e3',
    '5\u{1F680}',
    'Infinity',
    '0x10',
  ])('"%s" is no whole number', (text) => {
    expect(readWhole(text)).toBeNull();
  });
});

// Sums of parts can be a hair off, and the visitor never sees that.
const near = (number) => Number(number.toFixed(6));
const rowsOf = (parts) =>
  whatItTakes(make(parts)).rows.map(({ change, from, to, inEach, days }) => [
    change,
    near(from),
    near(to),
    inEach,
    days,
  ]);

describe('R9: what it takes', () => {
  test.each([
    ['AC-15', { now: '50', change: '25', power: '90' }, 77, 7],
    ['AC-16', { now: '30', way: 'down', change: '15' }, 121, 7],
    ['AC-17', {}, 3841, 14],
    ['AC-13: "2.5%" is 2.5', { change: '2.5%' }, 2507, 14],
    ['down', { way: 'down' }, 3213, 14],
    ['the most people a day', { people: '100000000' }, 3841, 7],
    ['1 person a day', { people: '1' }, 3841, 7686],
  ])('%s', (_, parts, inEach, days) => {
    expect(whatItTakes(make(parts))).toMatchObject({ inEach, days });
  });

  test.each([
    [
      'AC-18: half, twice and three times the change',
      {},
      [
        [1, 10, 11, 14751, 56],
        [2, 10, 12, 3841, 14],
        [4, 10, 14, 1035, 7],
        [6, 10, 16, 492, 7],
      ],
    ],
    [
      'down',
      { way: 'down' },
      [
        [1, 10, 9, 13495, 49],
        [2, 10, 8, 3213, 14],
        [4, 10, 6, 721, 7],
        [6, 10, 4, 283, 7],
      ],
    ],
    [
      // 50 + 50 = 100, and 50 + 75 = 125
      'without those that reach 100',
      { now: '50', change: '25', power: '90' },
      [
        [12.5, 50, 62.5, 329, 7],
        [25, 50, 75, 77, 7],
      ],
    ],
    [
      // 30 - 30 = 0
      'without those that reach 0',
      { now: '30', way: 'down', change: '15' },
      [
        [7.5, 30, 22.5, 540, 7],
        [15, 30, 15, 121, 7],
      ],
    ],
    [
      // 70 + 29.7 = 99.7
      'with one that stays just under 100',
      { now: '70', change: '9.9' },
      [
        [4.95, 70, 74.95, 1277, 7],
        [9.9, 70, 79.9, 300, 7],
        [19.8, 70, 89.8, 64, 7],
        [29.7, 70, 99.7, 22, 7],
      ],
    ],
    [
      'small numbers',
      { now: '0.2', change: '0.1', people: '1000' },
      [
        [0.05, 0.2, 0.25, 140961, 287],
        [0.1, 0.2, 0.3, 39146, 84],
        [0.2, 0.2, 0.4, 11737, 28],
        [0.3, 0.2, 0.5, 6083, 14],
      ],
    ],
  ])('the rows: %s', (_, parts, rows) => {
    expect(rowsOf(parts)).toEqual(rows);
  });

  test('the other changes are rounded to two digits', () => {
    // 2.55 / 2 = 1.275, 2.55 x 2 = 5.1 and 2.55 x 3 = 7.65
    const { rows } = whatItTakes(make({ change: '2.55' }));
    expect(rows.map(({ change }) => change)).toEqual([1.28, 2.55, 5.1, 7.65]);
  });

  test('AC-18: only the chosen change is mine', () => {
    const { rows } = whatItTakes(make());
    expect(rows.map(({ isMine }) => isMine)).toEqual([
      false,
      true,
      false,
      false,
    ]);
  });

  test.each([
    // The rows take 56, 14, 7 and 7 days.
    ['28', [true, false, false, false]],
    ['56', [false, false, false, false]],
    ['55', [true, false, false, false]],
    ['14', [true, false, false, false]],
    ['13', [true, true, false, false]],
    ['6', [true, true, true, true]],
  ])('with %s days to wait, these are too long: %j', (days, tooLong) => {
    const { rows } = whatItTakes(make({ days }));
    expect(rows.map(({ isTooLong }) => isTooLong)).toEqual(tooLong);
  });

  test.each([
    ['56 days are not long', '138', 56, false], // 7682 / 138 = 55.7
    ['AC-19: 63 days are', '137', 63, true], // 7682 / 137 = 56.1
  ])('%s', (_, people, days, isLong) => {
    const plan = make({ people, days: '100' });
    expect(whatItTakes(plan)).toMatchObject({ days, isLong });
  });

  test.each([
    ['nothing under now', { now: '' }],
    ['now of only spaces', { now: '  ' }],
    ['now in words', { now: 'about 10' }],
    ['0 now', { now: '0' }],
    ['100 now', { now: '100' }],
    ['no change', { change: '' }],
    ['a change of 0', { change: '0' }],
    ['a change to 100', { now: '95', change: '5' }],
    ['a change to 0', { now: '5', way: 'down', change: '5' }],
    ['no people', { people: '' }],
    ['0 people', { people: '0' }],
    ['too many people', { people: '100000001' }],
    ['days in words', { days: 'a month' }],
  ])('nothing with %s', (_, parts) => {
    expect(whatItTakes(make(parts))).toBeNull();
  });
});

describe('R10: the smallest change that fits', () => {
  // The change before it takes a week more than there is.
  test.each([
    // 686 x 2 / 50 = 27.4 days. For 4.9 it is 712 x 2 / 50 = 28.5
    ['AC-21: up', { people: '50' }, 5],
    // 683 x 2 / 50 = 27.3 days
    ['down', { people: '50', way: 'down' }, 4.1],
    ['90 percent sure', { people: '50', power: '90' }, 5.8],
    ['a week', { days: '7' }, 2.8],
    ['one day less than it needs', { people: '50', days: '153' }, 2.1],
    ['from a high percentage', { now: '95', change: '1', people: '50' }, 2.8],
    ['from 2.5', { now: '2.5', change: '0.5', people: '100' }, 2],
    // 25 takes 154 people, and 7 x 21 = 147
    [
      'just more than mine',
      { now: '50', change: '25', power: '90', people: '21', days: '7' },
      25.6,
    ],
    ['the longest wait', { people: '1', days: '1000' }, 6],
  ])('%s', (_, parts, change) => {
    expect(smallestInTime(make(parts))).toBe(change);
  });

  test.each([
    ['AC-24: 1 person a day and a week', { people: '1', days: '7' }],
    ['less than a week', { days: '6' }],
    [
      'the first step goes below 0',
      { now: '0.05', way: 'down', change: '0.01', people: '1000' },
    ],
  ])('none with %s', (_, parts) => {
    expect(smallestInTime(make(parts))).toBeNull();
  });
});

describe('AC-20: the table as Markdown', () => {
  // The spec doesn't say how "From and to" is written, so only its numbers count.
  const cellsOf = (plan) => {
    const [names, rule, ...rows] = toTable(plan)
      .trimEnd()
      .split('\n')
      .map((line) => line.replace(/^\| | \|$/g, '').split(' | '));
    return {
      names,
      rule,
      rows: rows.map(([change, fromTo, ...others]) => [
        change,
        fromTo.match(/\d+(\.\d+)?/g),
        ...others,
      ]),
    };
  };

  test('has the columns, mine, and what is too long', () => {
    expect(cellsOf(make())).toEqual({
      names: ['Change', 'From and to', 'In each group', 'Days'],
      rule: ['---', '---', '---', '---'],
      rows: [
        ['1', ['10', '11'], '14,751', '56, too long'],
        ['2, yours', ['10', '12'], '3,841', '14'],
        ['4', ['10', '14'], '1,035', '7'],
        ['6', ['10', '16'], '492', '7'],
      ],
    });
  });

  test('shows parts of a number as people write them', () => {
    const plan = make({ now: '0.2', change: '0.1', people: '1000' });
    expect(cellsOf(plan).rows).toEqual([
      ['0.05', ['0.2', '0.25'], '140,961', '287, too long'],
      ['0.1, yours', ['0.2', '0.3'], '39,146', '84, too long'],
      ['0.2', ['0.2', '0.4'], '11,737', '28'],
      ['0.3', ['0.2', '0.5'], '6,083', '14'],
    ]);
  });
});

test('nothing changes the plan it is given', () => {
  const plan = make({ people: '50' });
  const before = structuredClone(plan);
  whatItTakes(plan);
  smallestInTime(plan);
  toTable(plan);
  expect(plan).toEqual(before);
});

describe('what the first users found', () => {
  test.each([
    // It can only go down by less than 0.1.
    [{ now: '0.05', way: 'down', change: '0.01', people: '10000' }, 0.03],
    [{ now: '0.1', way: 'down', change: '0.03', people: '1000' }, 0.09],
    [{ now: '0.05', change: '0.01', people: '10000' }, 0.03],
  ])('a change below 0.1 can fit: %j', (parts, change) => {
    const plan = make({ days: '28', ...parts });
    expect(smallestInTime(plan)).toBe(change);
    const days = (text) => whatItTakes({ ...plan, change: text }).days;
    expect(days(String(change))).toBeLessThanOrEqual(28);
    expect(
      days(String(Math.round((change - 0.01) * 100) / 100)),
    ).toBeGreaterThan(28);
  });

  test('fewer than 30 in each group are very few', () => {
    const at = (change) => whatItTakes(make({ now: '10', change }));
    expect([at('36').inEach, at('36').isFew]).toEqual([24, true]);
    expect(at('2').isFew).toBe(false);
  });

  test.each(['10 percent', '10 Percent', '10%'])('%s is 10', (text) => {
    expect(readPercent(text)).toBe(10);
  });
});

test('a day is enough to read, and more than 1,000 days are not', () => {
  expect(whatItTakes(make({ days: '1' })).most).toBe(1);
  expect(whatItTakes(make({ days: '1000' })).most).toBe(1000);
  expect(whatItTakes(make({ days: '1001' }))).toBeNull();
});

import { describe, expect, test } from 'vitest';
import { differenceOf, isRightSize, rounded } from './stats.js';

const PARTS = ['old', 'new', 'difference', 'from', 'to'];
const named = (values) =>
  Object.fromEntries(PARTS.map((part, index) => [part, values[index]]));

// Old count, old people, new count, new people, and then the five in PARTS. The
// first three rows are the published values in R8. The others were worked out apart
// from the code: the ends of each Wilson range were found by trying shares until the
// distance from the count was 1.959964 standard errors, not with the formula.
describe('R8: the difference and its range', () => {
  test.each([
    [[48, 80, 56, 70], [60, 80, 20, 5.24, 33.39], 2],
    [[3, 10, 9, 10], [30, 90, 60, 17.05, 80.9], 2],
    [[0, 29, 5, 56], [0, 8.93, 8.93, -3.81, 19.26], 2],
    [[480, 4000, 560, 4000], [12, 14, 2, 0.526044, 3.474526], 5],
    [[560, 4000, 480, 4000], [14, 12, -2, -3.474526, -0.526044], 5],
    [[92, 4000, 88, 4000], [2.3, 2.2, -0.1, -0.756693, 0.555443], 5],
    [[480, 4000, 560, 3600], [12, 15.555556, 3.555556, 2.004675, 5.115108], 5],
    [[9, 20, 16, 20], [45, 80, 35, 5.017999, 57.589966], 5],
    // Nobody and everybody.
    [[480, 4000, 480, 4000], [12, 12, 0, -1.425364, 1.425364], 5],
    [[0, 4000, 0, 4000], [0, 0, 0, -0.095944, 0.095944], 5],
    [[4000, 4000, 4000, 4000], [100, 100, 0, -0.095944, 0.095944], 5],
    [[0, 50, 50, 50], [0, 100, 100, 89.909926, 100], 5],
    [[50, 50, 0, 50], [100, 0, -100, -100, -89.909926], 5],
    // The fewest people, and the most.
    [[1, 1, 1, 1], [100, 100, 0, -79.345069, 79.345069], 5],
    [
      [500_000_000, 1_000_000_000, 500_040_000, 1_000_000_000],
      [50, 50.004, 0.004, -0.000383, 0.008383],
      5,
    ],
  ])('%j gives %j', (counts, expected, digits) => {
    const result = differenceOf(...counts);
    PARTS.forEach((part, index) =>
      expect(result[part], part).toBeCloseTo(expected[index], digits),
    );
  });

  test('the range never goes past 100 points', () => {
    const up = differenceOf(0, 1, 1, 1);
    const down = differenceOf(1, 1, 0, 1);
    expect(up.to).toBeCloseTo(100, 6);
    expect(up.from).toBeCloseTo(-12.210872, 5);
    expect(down.from).toBeCloseTo(-100, 6);
    expect(down.to).toBeCloseTo(12.210872, 5);
  });
});

describe('R9: numbers on the page', () => {
  test.each([
    ['one digit, and no ".0"', [12, 14, 2, 0.526, 3.474], '12 14 2 0.5 3.5'],
    [
      'a zero of a whole number stays',
      [10, 100, 90, 80, 95],
      '10 100 90 80 95',
    ],
    ['a drop', [14, 12, -2, -3.474, -0.526], '14 12 -2 -3.5 -0.5'],
    ['a real 0 is just 0', [12, 12, 0, -1.425, 1.425], '12 12 0 -1.4 1.4'],
    ['a real 100 is just 100', [0, 100, 100, 89.91, 100], '0 100 100 89.9 100'],
    [
      'AC-21: a small difference gives all five one more digit',
      [20, 20.02, 0.02, -0.0909, 0.1309],
      '20 20.02 0.02 -0.09 0.13',
    ],
    [
      'a small drop',
      [20.02, 20, -0.02, -0.1309, 0.0909],
      '20.02 20 -0.02 -0.13 0.09',
    ],
    [
      'a start of the range that is almost 0',
      [12.34, 14.56, 2.22, 0.032, 4.407],
      '12.34 14.56 2.22 0.03 4.41',
    ],
    [
      'an end of the range that is almost 0',
      [14.56, 12.34, -2.22, -4.407, -0.032],
      '14.56 12.34 -2.22 -4.41 -0.03',
    ],
    [
      'a share that is almost 0',
      [0.02, 5.143, 5.123, 4.518, 5.777],
      '0.02 5.14 5.12 4.52 5.78',
    ],
    [
      'a share that is almost 100',
      [99.99, 95.123, -4.867, -5.518, -4.277],
      '99.99 95.12 -4.87 -5.52 -4.28',
    ],
    [
      'three more digits',
      [0.0001, 0.0003, 0.0002, -0.000307, 0.000788],
      '0.0001 0.0003 0.0002 -0.0003 0.0008',
    ],
    [
      'six digits at most',
      [50, 50.000002, 0.000002, -0.012346, 0.012352],
      '50 50.000002 0.000002 -0.012346 0.012352',
    ],
  ])('%s', (_, values, words) => {
    expect(rounded(named(values))).toEqual(named(words.split(' ')));
  });

  test('AC-17, AC-18: from the counts to the words', () => {
    expect(rounded(differenceOf(480, 4000, 560, 4000))).toEqual(
      named(['12', '14', '2', '0.5', '3.5']),
    );
    expect(rounded(differenceOf(48, 80, 56, 70))).toEqual(
      named(['60', '80', '20', '5.2', '33.4']),
    );
    // 99.99 would be 100 with one digit.
    expect(rounded(differenceOf(9999, 10_000, 10_000, 10_000))).toEqual(
      named(['99.99', '100', '0.01', '-0.03', '0.06']),
    );
  });
});

describe('R11: the size of the groups', () => {
  test.each([
    // 164² ÷ 5000 x 2 = 10.76, and 165² ÷ 5000 x 2 = 10.89.
    ['AC-25: just fine', 5164, 4836, 50, true],
    ['AC-25: one more is not', 5165, 4835, 50, false],
    ['the other way around', 4836, 5164, 50, true],
    ['one more the other way around', 4835, 5165, 50, false],
    // 200² ÷ 3800 x 2 = 21.05
    ['AC-24: 4,000 and 3,600', 4000, 3600, 50, false],
    ['the same', 4000, 4000, 50, true],
    // 20 percent of 10,000 with the new version: 8,000 and 2,000.
    // 131² ÷ 8000 + 131² ÷ 2000 = 10.73, and with 132 it is 10.89.
    ['a split of 20', 8131, 1869, 20, true],
    ['a split of 20, one more', 8132, 1868, 20, false],
    ['a split of 20, too many new', 7869, 2131, 20, true],
    ['a split of 20, one more new', 7868, 2132, 20, false],
    ['half and half when it should be 20', 5000, 5000, 20, false],
    // 33.33 percent of 9,000 is 2,999.7.
    ['a split with two digits after the point', 6000, 3000, 33.33, true],
    ['one of each', 1, 1, 50, true],
    ['one of each with a split of 1', 1, 1, 1, false], // 0.98² ÷ 0.02 = 48
    ['the most people', 1_000_000_000, 1_000_000_000, 50, true],
  ])('%s', (_, old, added, split, isRight) => {
    expect(isRightSize(old, added, split)).toBe(isRight);
  });
});

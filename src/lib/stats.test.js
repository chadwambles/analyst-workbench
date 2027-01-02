import { describe, expect, test } from 'vitest';
import { pairedRange, wilson } from './stats.js';

// Worked out apart from the formula: each end is the share that lies exactly 1.959964
// standard errors from the count, found by halving the gap 200 times.
describe('R11: the range of Wilson for a share', () => {
  test.each([
    [26, 32, 0.646908, 0.911105],
    [12, 12, 0.757506, 1],
    [5, 5, 0.565518, 1],
    [0, 5, 0, 0.434482],
    [5, 8, 0.305742, 0.863156],
    [10, 20, 0.299298, 0.700702],
    [1, 20, 0.008881, 0.236131],
    [19, 20, 0.763869, 0.991119],
    [0, 1, 0, 0.793451],
    [1, 1, 0.206549, 1],
    // The largest number of questions in a set.
    [199, 200, 0.972226, 0.999117],
    // Newcombe (1998) has these two as 0.2553 to 0.3662 and 0.0624 to 0.1605.
    [81, 263, 0.255289, 0.36621],
    [15, 148, 0.062386, 0.160487],
  ])('AC-15: %d of %d', (right, all, from, to) => {
    const range = wilson(right, all);
    expect(range[0]).toBeCloseTo(from, 5);
    expect(range[1]).toBeCloseTo(to, 5);
  });
});

describe('R11: the range of Newcombe for two versions', () => {
  const range = (both, onlyNew, onlyOld, neither) =>
    pairedRange({ both, onlyNew, onlyOld, neither });

  // Right in both, only new, only old and neither, from the table in R11.
  test.each([
    [[36, 12, 2, 0], '0.0569', '0.3404'],
    [[20, 12, 2, 16], '0.0562', '0.3292'],
    [[53, 0, 0, 1], '-0.0729', '0.0729'],
    [[30, 0, 0, 24], '-0.0358', '0.0358'],
    [[29, 0, 0, 25], '-0.0354', '0.0354'],
  ])('AC-15: the published values of %j', (counts, from, to) => {
    expect(range(...counts).map((end) => end.toFixed(4))).toEqual([from, to]);
  });

  test.each([
    // k = 17 x 2 - 1 x 0 = 34, over 20 / 2, so 34 - 10 = 24
    [[17, 1, 0, 2], -0.117211, 0.230212],
    // k = 5 x 9 - 1 x 5 = 40, over 20 / 2, so 40 - 10 = 30
    [[5, 5, 1, 9], -0.043843, 0.409418],
    // k = 5 x 5 - 5 x 5 = 0, so 0
    [[5, 5, 5, 5], -0.283835, 0.283835],
    // k = 1 x 3 - 1 x 5 = -2, below 0, so it stays
    [[1, 5, 1, 3], -0.04354, 0.684714],
    // k = 2 x 16 - 20 x 12 = -208, below 0, so it stays
    [[2, 12, 20, 16], -0.361478, 0.059664],
  ])('R11: each way to work out k, with %j', (counts, from, to) => {
    const ends = range(...counts);
    expect(ends[0]).toBeCloseTo(from, 5);
    expect(ends[1]).toBeCloseTo(to, 5);
  });

  test.each([
    ['all right in both', [32, 0, 0, 0], -0.107179, 0.107179],
    ['none right in either', [0, 0, 0, 5], -0.434482, 0.434482],
    ['all only right in the new one', [0, 10, 0, 0], 0.607509, 1],
    ['one question', [1, 0, 0, 0], -0.793451, 0.793451],
  ])('R11: the root is 0 with %s', (_, counts, from, to) => {
    const ends = range(...counts);
    expect(ends[0]).toBeCloseTo(from, 5);
    expect(ends[1]).toBeCloseTo(to, 5);
  });

  test('R11: the other way around gives the same range below 0', () => {
    const there = range(150, 10, 0, 40);
    const back = range(150, 0, 10, 40);
    expect(there[0]).toBeCloseTo(0.01795, 5);
    expect(there[1]).toBeCloseTo(0.084133, 5);
    expect(back[0]).toBeCloseTo(-0.084133, 5);
    expect(back[1]).toBeCloseTo(-0.01795, 5);
  });
});

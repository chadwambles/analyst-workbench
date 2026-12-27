import { describe, expect, test } from 'vitest';
import { findingsOf } from './found.js';
import { sheet } from './logic.js';
import { queryOf } from './testQuery.js';

const CHANCE = {
  id: 'chance',
  line: 'Rows that are alike can change places each time you run it.',
};
const BOTH = {
  id: 'both',
  line: "region is the same for every row in its group, so it can't decide the order.",
};
const REGION = [{ name: 'region' }, { name: 'ordered_on' }];
const GROUPS = { again: 'yes', restart: 'region' };

describe('R11: what was found', () => {
  test.each([
    ['nothing', GROUPS, undefined, []],
    ['AC-16: chance', { ties: 'any' }, undefined, [CHANCE]],
    ['AC-16: the same result', { ties: 'same' }, undefined, []],
    ['AC-18: in both', GROUPS, REGION, [BOTH]],
    [
      'AC-18: in both, as the second group',
      { again: 'yes', restart: 'year, region' },
      REGION,
      [BOTH],
    ],
    ['the two of them', { ...GROUPS, ties: 'any' }, REGION, [CHANCE, BOTH]],
    ['groups that are hidden', { again: 'no', restart: 'region' }, REGION, []],
    ['AC-15: a share', { ...GROUPS, want: 'share', ties: 'any' }, REGION, []],
  ])('%s', (_, parts, order, found) => {
    expect(findingsOf(queryOf(parts, order))).toEqual(found);
    // AC-20: a reason keeps them, and they still show.
    const kept = queryOf({ ...parts, why: 'Only a quick look' }, order);
    expect(findingsOf(kept)).toEqual(found);
    expect(sheet.status(kept)).toBe('Ready');
  });

  test.each([
    ['Region', 'region', true],
    ['region', 'REGION', true],
    ['"region"', 'region', true],
    ['region', '[region]', true],
    [' region ', 'region', true],
    ['regions', 'region', false],
    ['region id', 'region', false],
  ])(
    'AC-18: %j in the order, and %j to start again for',
    (name, restart, isFound) => {
      const query = queryOf({ again: 'yes', restart }, [{ name }]);
      expect(findingsOf(query).map(({ id }) => id)).toEqual(
        isFound ? ['both'] : [],
      );
      expect(sheet.status(query)).toBe(
        isFound ? 'Order by something else' : 'Ready',
      );
    },
  );

  test('a reason of only spaces keeps nothing', () => {
    const why = '   ';
    expect(sheet.status(queryOf({ why, ties: 'any' }))).toBe(
      "Don't leave it to chance",
    );
    expect(sheet.status(queryOf({ why, ...GROUPS }, REGION))).toBe(
      'Order by something else',
    );
  });
});

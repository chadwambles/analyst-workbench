import { describe, expect, test } from 'vitest';
import { MISSING, queryOf } from './testQuery.js';
import { goodToKnow, inWords } from './words.js';

const DATE = [{ name: 'ordered_on' }];
const LATEST = [{ name: 'ordered_on', way: 'down' }];
const REGION = { again: 'yes', restart: 'region' };
const IN_ORDER =
  ', with the rows in order of ordered_on (lowest or oldest first)';

describe('AC-28: in words', () => {
  test.each([
    [
      'a running total, with two columns and two groups',
      { again: 'yes', restart: 'region, year' },
      undefined,
      `Adds up amount from the first row to this one${IN_ORDER}, then order_id (lowest or oldest first). It starts again for each region and year.`,
    ],
    [
      'a running total over all rows',
      {},
      DATE,
      `Adds up amount from the first row to this one${IN_ORDER}. It goes on over all rows.`,
    ],
    [
      'a group that is there twice',
      { again: 'yes', restart: 'region, region' },
      DATE,
      `Adds up amount from the first row to this one${IN_ORDER}. It starts again for each region.`,
    ],
    [
      'a rank',
      { want: 'rank' },
      [{ name: 'amount', way: 'down' }],
      'Gives each row its place, with the rows in order of amount (highest or newest first). It goes on over all rows.',
    ],
    [
      'the first 3',
      { want: 'rank', top: '3', ...REGION },
      [{ name: 'amount', way: 'down' }],
      'Gives each row its place, with the rows in order of amount (highest or newest first). It starts again for each region. Only places 1 to 3 stay.',
    ],
    [
      'the row before',
      { want: 'before' },
      DATE,
      `Shows amount from the row before${IN_ORDER}. It goes on over all rows.`,
    ],
    [
      '7 rows before',
      { want: 'before', back: '7' },
      DATE,
      `Shows amount from 7 rows before${IN_ORDER}. It goes on over all rows.`,
    ],
    [
      'the change',
      { want: 'before', show: 'change', ...REGION },
      DATE,
      `Shows how much amount changed since the row before${IN_ORDER}. It starts again for each region.`,
    ],
    [
      'a moving average',
      { want: 'average' },
      DATE,
      `Averages amount over this row and the 2 rows before it${IN_ORDER}. It goes on over all rows.`,
    ],
    [
      'a share of its group',
      { want: 'share', again: 'yes', restart: 'region, year' },
      [],
      'Shows what percentage of the total amount each row is. The total is that of its region and year.',
    ],
    [
      'a share of all rows, with an order from before',
      { want: 'share' },
      DATE,
      'Shows what percentage of the total amount each row is. The total is that of all rows.',
    ],
  ])('%s', (_, parts, order, words) => {
    expect(inWords(queryOf(parts, order))).toBe(words);
  });

  test.each([
    ['rows left to chance', { ties: 'any' }],
    ['an order by its group', { again: 'yes', restart: 'order_id' }],
  ])('%s does not stop it', (_, parts) => {
    expect(inWords(queryOf(parts))).toMatch(/^Adds up amount /);
  });
});

test.each(MISSING)(
  'AC-27: with "%s" there are no words and nothing to know',
  (_, parts, order) => {
    expect(inWords(queryOf(parts, order))).toBe('');
    expect(goodToKnow(queryOf(parts, order))).toEqual([]);
  },
);

describe('R14: good to know', () => {
  const WHERE =
    "You can't use the result in WHERE in the same query. Put this query inside another one, and filter there.";
  const LAST = 'In PostgreSQL, rows with an empty ordered_on come last.';
  const FIRST = 'In PostgreSQL, rows with an empty ordered_on come first.';
  const DAYS =
    'It counts rows, not days. When a day has no row, the average reaches further back.';
  const TESTED =
    'We tested the SQL on PostgreSQL, but not on SQL Server or MySQL.';

  test.each([
    ['a running total', {}, DATE, [WHERE, LAST, TESTED]],
    ['the highest first', {}, LATEST, [WHERE, FIRST, TESTED]],
    ['a rank', { want: 'rank' }, DATE, [WHERE, LAST, TESTED]],
    ['the first 3', { want: 'rank', top: '3' }, DATE, [LAST, TESTED]],
    [
      'the first 3, with the same place',
      { want: 'rank', top: '3', ties: 'same' },
      DATE,
      [LAST, 'With ties, more than 3 rows can stay.', TESTED],
    ],
    [
      'the first 3 of each group, with the same place',
      { want: 'rank', top: '3', ties: 'same', ...REGION },
      DATE,
      [LAST, 'With ties, more than 3 rows can stay in a group.', TESTED],
    ],
    [
      'the same place, and all of them',
      { want: 'rank', ties: 'same' },
      DATE,
      [WHERE, LAST, TESTED],
    ],
    [
      'the row before',
      { want: 'before' },
      DATE,
      [
        WHERE,
        LAST,
        'The first row has nothing before it, so its result is empty.',
        TESTED,
      ],
    ],
    [
      'the row before, in groups',
      { want: 'before', ...REGION },
      DATE,
      [
        WHERE,
        LAST,
        'The first row of each group has nothing before it, so its result is empty.',
        TESTED,
      ],
    ],
    [
      '7 rows before',
      { want: 'before', back: '7' },
      DATE,
      [WHERE, LAST, expect.stringMatching(/^The first 7 rows /), TESTED],
    ],
    [
      'a moving average',
      { want: 'average' },
      DATE,
      [WHERE, LAST, DAYS, TESTED],
    ],
    [
      'a share',
      { want: 'share' },
      [],
      [
        WHERE,
        'Because of rounding, the shares may not add up to exactly 100.',
        TESTED,
      ],
    ],
  ])('%s', (_, parts, order, lines) => {
    expect(goodToKnow(queryOf(parts, order))).toEqual(lines);
  });

  test.each(['postgresql', 'sqlserver', 'mysql'])(
    'AC-25: for %s it says last what was tested',
    (database) => {
      expect(goodToKnow(queryOf({ database })).at(-1)).toBe(TESTED);
    },
  );
});

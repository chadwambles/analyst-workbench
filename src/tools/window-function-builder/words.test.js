import { describe, expect, test } from 'vitest';
import { MISSING, queryOf } from './testQuery.js';
import { goodToKnow, inWords } from './words.js';

const DATE = [{ name: 'ordered_on' }];
const LATEST = [{ name: 'ordered_on', way: 'down' }];
const REGION = { again: 'yes', restart: 'region' };
const IN_ORDER = '. The rows go by "ordered_on" (lowest or oldest first)';

describe('AC-28: in words', () => {
  test.each([
    [
      'a running total, with two columns and two groups',
      { again: 'yes', restart: 'region, year' },
      undefined,
      `Adds up "amount" from the first row to this one${IN_ORDER}, then "order_id" (lowest or oldest first). It starts again for each "region" and "year".`,
    ],
    [
      'a running total over all rows',
      {},
      DATE,
      `Adds up "amount" from the first row to this one${IN_ORDER}. It doesn't start again.`,
    ],
    [
      'a group that is there twice',
      { again: 'yes', restart: 'region, region' },
      DATE,
      `Adds up "amount" from the first row to this one${IN_ORDER}. It starts again for each "region".`,
    ],
    [
      'a rank',
      { want: 'rank' },
      [{ name: 'amount', way: 'down' }],
      'Gives each row its place. The rows go by "amount" (highest or newest first). It doesn\'t start again.',
    ],
    [
      'the first 3',
      { want: 'rank', top: '3', ...REGION },
      [{ name: 'amount', way: 'down' }],
      'Gives each row its place. The rows go by "amount" (highest or newest first). It starts again for each "region". Only places 1 to 3 are kept.',
    ],
    [
      'the first one',
      { want: 'rank', top: '1' },
      DATE,
      `Gives each row its place${IN_ORDER}. It doesn't start again. Only first place is kept.`,
    ],
    [
      'the same total for rows that are alike',
      { ties: 'same' },
      DATE,
      `Adds up "amount" from the first row to this one${IN_ORDER}. It doesn't start again. Rows that are alike get the same total.`,
    ],
    [
      'the same place, and one is skipped',
      { want: 'rank', ties: 'same' },
      DATE,
      `Gives each row its place${IN_ORDER}. It doesn't start again. Rows that are alike share a place, and after two in first place comes 3.`,
    ],
    [
      'the same place, and none is skipped',
      { want: 'rank', ties: 'same', after: 'next' },
      DATE,
      `Gives each row its place${IN_ORDER}. It doesn't start again. Rows that are alike share a place, and after two in first place comes 2.`,
    ],
    [
      'the row before',
      { want: 'before' },
      DATE,
      `Shows "amount" from the row before${IN_ORDER}. It doesn't start again.`,
    ],
    [
      '7 rows before',
      { want: 'before', back: '7' },
      DATE,
      `Shows "amount" from 7 rows before${IN_ORDER}. It doesn't start again.`,
    ],
    [
      'the change',
      { want: 'before', show: 'change', ...REGION },
      DATE,
      `Shows how much "amount" changed since the row before${IN_ORDER}. It starts again for each "region".`,
    ],
    [
      'a moving average',
      { want: 'average' },
      DATE,
      `Averages "amount" over this row and the 2 rows before it${IN_ORDER}. It doesn't start again.`,
    ],
    [
      'a share of its group',
      { want: 'share', again: 'yes', restart: 'region, year' },
      [],
      'Shows each row\'s percentage of the total "amount" for its "region" and "year".',
    ],
    [
      'a share of all rows, with an order from before',
      { want: 'share' },
      DATE,
      'Shows each row\'s percentage of the total "amount" for all rows.',
    ],
  ])('%s', (_, parts, order, words) => {
    expect(inWords(queryOf(parts, order))).toBe(words);
  });

  test.each([
    ['rows left to chance', { ties: 'any' }],
    ['an order by its group', { again: 'yes', restart: 'order_id' }],
  ])('%s does not stop it', (_, parts) => {
    expect(inWords(queryOf(parts))).toMatch(/^Adds up "amount" /);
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
  const where = (name) =>
    `To filter on ${name}, put this query inside another one and use WHERE there. It doesn't work in the same query.`;
  const MORE = 'To see more columns, such as a name, add them after SELECT.';
  const MORE_INSIDE =
    'To see more columns, such as a name, add them after the second SELECT.';
  const LAST = 'In PostgreSQL, rows with an empty ordered_on come last.';
  const FIRST = 'In PostgreSQL, rows with an empty ordered_on come first.';
  const DAYS =
    "It counts rows, not days. If a day is missing, the average goes back further than you'd expect.";
  const TESTED = 'We tested this SQL on PostgreSQL.';

  test.each([
    ['a running total', {}, DATE, [where('running_total'), MORE, LAST, TESTED]],
    [
      'the highest first',
      {},
      LATEST,
      [where('running_total'), MORE, FIRST, TESTED],
    ],
    [
      'the highest first, in a column it starts again for',
      { again: 'yes', restart: 'Ordered_on', why: 'One day in each group' },
      LATEST,
      [where('running_total'), MORE, LAST, TESTED],
    ],
    ['a rank', { want: 'rank' }, DATE, [where('place'), MORE, LAST, TESTED]],
    [
      'the first 3',
      { want: 'rank', top: '3' },
      DATE,
      [MORE_INSIDE, LAST, TESTED],
    ],
    [
      'the first 3, with the same place',
      { want: 'rank', top: '3', ties: 'same' },
      DATE,
      [MORE_INSIDE, LAST, 'With ties, you can get more than 3 rows.', TESTED],
    ],
    [
      'the first 3 of each group, with the same place',
      { want: 'rank', top: '3', ties: 'same', ...REGION },
      DATE,
      [
        MORE_INSIDE,
        LAST,
        'With ties, you can get more than 3 rows in a group.',
        TESTED,
      ],
    ],
    [
      'the same place, and all of them',
      { want: 'rank', ties: 'same' },
      DATE,
      [where('place'), MORE, LAST, TESTED],
    ],
    [
      'the row before',
      { want: 'before' },
      DATE,
      [
        where('row_before'),
        MORE,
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
        where('row_before'),
        MORE,
        LAST,
        'The first row of each group has nothing before it, so its result is empty.',
        TESTED,
      ],
    ],
    [
      '7 rows before',
      { want: 'before', back: '7' },
      DATE,
      [
        where('row_before'),
        MORE,
        LAST,
        expect.stringMatching(/^The first 7 rows /),
        TESTED,
      ],
    ],
    [
      'a moving average',
      { want: 'average' },
      DATE,
      [where('moving_average'), MORE, LAST, DAYS, TESTED],
    ],
    [
      'a share',
      { want: 'share' },
      [],
      [
        where('share'),
        MORE,
        'In PostgreSQL, rows with an empty amount come first.',
        'Because of rounding, the shares may not add up to exactly 100.',
        TESTED,
      ],
    ],
  ])('%s', (_, parts, order, lines) => {
    expect(goodToKnow(queryOf(parts, order))).toEqual(lines);
  });

  test.each([
    ['postgresql', TESTED],
    [
      'sqlserver',
      "We haven't tested this SQL on SQL Server. Try it on a few rows first.",
    ],
    [
      'mysql',
      "We haven't tested this SQL on MySQL. Try it on a few rows first. It needs MySQL 8 or later.",
    ],
  ])('AC-25: for %s it says last what was tested', (database, line) => {
    expect(goodToKnow(queryOf({ database })).at(-1)).toBe(line);
  });

  test('a change is for numbers', () => {
    const parts = { want: 'before', show: 'change' };
    expect(goodToKnow(queryOf(parts, DATE))).toContain(
      'This is for a column with numbers. The days between two dates need other SQL.',
    );
  });
});

test('the words fit one row, two rows, and three groups', () => {
  expect(inWords(queryOf({ want: 'average', size: '2' }, DATE))).toBe(
    `Averages "amount" over this row and the row before it${IN_ORDER}. It doesn't start again.`,
  );
  expect(inWords(queryOf({ want: 'average', size: '3' }, DATE))).toContain(
    'over this row and the 2 rows before it.',
  );
  expect(
    inWords(queryOf({ again: 'yes', restart: 'region, year, shop' }, DATE)),
  ).toMatch(/ It starts again for each "region", "year" and "shop"\.$/);
  expect(
    goodToKnow(queryOf({ want: 'rank', top: '1', ties: 'same' }, DATE)),
  ).toContain('With ties, you can get more than 1 row.');
  // Only what is about the row before talks about a first row without one.
  expect(goodToKnow(queryOf({}, DATE)).join(' ')).not.toContain('The first');
});

test('SQL Server and MySQL put empty values first, the other way around', () => {
  for (const [database, words] of [
    ['sqlserver', 'SQL Server'],
    ['mysql', 'MySQL'],
  ]) {
    expect(goodToKnow(queryOf({ database }, DATE))).toContain(
      `In ${words}, rows with an empty ordered_on come first.`,
    );
    expect(goodToKnow(queryOf({ database }, LATEST))).toContain(
      `In ${words}, rows with an empty ordered_on come last.`,
    );
  }
});

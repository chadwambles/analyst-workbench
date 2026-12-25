import { describe, expect, test } from 'vitest';
import { rowsOf, summaryOf } from './rows.js';
import { CUSTOMERS, joinOf, LINK } from './testJoin.js';

const FILTER = { filter: "b.status = 'paid'" };
const EMPTY = [{ ...LINK, aEmpty: 'yes' }];
const ONE = 'Rows of orders with one match';
const MORE = 'Rows of orders with more than one match';
const NONE = 'Rows of orders without a match';
const NO_LINK = 'Rows of orders with an empty link';
const OTHER_NONE = 'Rows of payments without a match';
const OTHER_MORE = 'Rows of payments with more than one match';
const SAME = 'Stay the same';
const REPEAT = 'Repeat, once for each match';
const STAY = 'Stay, with nothing from payments';
const GONE = 'Disappear';
const FILTERED = 'Disappear, because of the filter';
const MISFITS = ["Rows that don't fit the filter", FILTERED];

describe('R13: what happens to the rows', () => {
  test.each([
    [
      'AC-16: a left join',
      {},
      [LINK],
      [
        [ONE, SAME],
        [NONE, STAY],
        [OTHER_NONE, GONE],
      ],
    ],
    [
      'AC-16: an inner join',
      { kind: 'inner' },
      [LINK],
      [
        [ONE, SAME],
        [NONE, GONE],
        [OTHER_NONE, GONE],
      ],
    ],
    [
      'AC-15: twice in the second',
      { rightTwice: 'yes' },
      [LINK],
      [
        [ONE, SAME],
        [MORE, REPEAT],
        [NONE, STAY],
        [OTHER_NONE, GONE],
      ],
    ],
    [
      'AC-15: twice in the first',
      { leftTwice: 'yes' },
      [LINK],
      [
        [ONE, SAME],
        [NONE, STAY],
        [OTHER_NONE, GONE],
        [OTHER_MORE, REPEAT],
      ],
    ],
    [
      'everything in a left join',
      { leftTwice: 'yes', rightTwice: 'yes', ...FILTER },
      EMPTY,
      [
        [ONE, SAME],
        [MORE, REPEAT],
        [NONE, FILTERED],
        [NO_LINK, FILTERED],
        [OTHER_NONE, GONE],
        [OTHER_MORE, REPEAT],
        MISFITS,
      ],
    ],
    [
      'everything in an inner join',
      { kind: 'inner', leftTwice: 'yes', rightTwice: 'yes', ...FILTER },
      EMPTY,
      [
        [ONE, SAME],
        [MORE, REPEAT],
        [NONE, GONE],
        [NO_LINK, GONE],
        [OTHER_NONE, GONE],
        [OTHER_MORE, REPEAT],
        MISFITS,
      ],
    ],
    [
      'an empty link in a left join, with the filter in ON',
      { ...FILTER, place: 'on' },
      EMPTY,
      [
        [ONE, SAME],
        [NONE, STAY],
        [NO_LINK, STAY],
        [OTHER_NONE, GONE],
        ["Matches that don't fit the filter", "Don't count as a match"],
      ],
    ],
    [
      'an empty link in the second table',
      {},
      [{ ...LINK, bEmpty: 'yes' }],
      [
        [ONE, SAME],
        [NONE, STAY],
        [OTHER_NONE, GONE],
      ],
    ],
  ])('%s', (_, parts, links, rows) => {
    expect(rowsOf(joinOf(parts, links))).toEqual(rows);
  });

  test('a reason to keep it changes nothing in what happens', () => {
    expect(rowsOf(joinOf({ ...FILTER, keep: 'Fine' }))).toEqual(
      rowsOf(joinOf(FILTER)),
    );
  });
});

describe('R13: the line above it', () => {
  test.each([
    ['AC-17: a left join', {}, 'stay the same: each one appears once.'],
    ['AC-15: twice in the second', { rightTwice: 'yes' }, 'can repeat.'],
    [
      'AC-15: twice in the first',
      { leftTwice: 'yes' },
      'stay the same: each one appears once.',
    ],
    ['AC-16: an inner join', { kind: 'inner' }, 'can disappear.'],
    ['a filter that undoes the join', FILTER, 'can disappear.'],
    [
      'a filter on the first table',
      { filter: "a.status = 'open'" },
      'can disappear.',
    ],
    [
      'a filter for rows without a match',
      { filter: 'b.order_id is null' },
      'can disappear.',
    ],
    [
      'a filter in ON of an inner join, twice in the second',
      { ...FILTER, place: 'on', kind: 'inner', rightTwice: 'yes' },
      'can repeat and can disappear.',
    ],
    [
      'the same filter in ON',
      { ...FILTER, place: 'on' },
      'stay the same: each one appears once.',
    ],
    [
      'an inner join, twice in the second',
      { kind: 'inner', rightTwice: 'yes' },
      'can repeat and can disappear.',
    ],
    [
      'a filter that undoes the join, twice in the second',
      { ...FILTER, rightTwice: 'yes' },
      'can repeat and can disappear.',
    ],
  ])('%s', (_, parts, words) => {
    expect(summaryOf(joinOf(parts))).toBe(`Rows of orders ${words}`);
  });

  test('of the example in the spec', () => {
    expect(summaryOf(CUSTOMERS)).toBe(
      'Rows of orders stay the same: each one appears once.',
    );
  });
});

test.each([
  ['the first name', { left: ' ' }],
  ['the second name', { right: '' }],
  ['twice in the first', { leftTwice: '' }],
  ['twice in the second', { rightTwice: '' }],
])('without %s there is nothing', (_, parts) => {
  expect(rowsOf(joinOf(parts))).toEqual([]);
  expect(summaryOf(joinOf(parts))).toBe('');
});

test('it shows before there is a link, or anything about a row', () => {
  const join = joinOf({ leftRow: '', rightRow: '' }, []);
  expect(rowsOf(join)).toHaveLength(3);
  expect(summaryOf(join)).toBe(
    'Rows of orders stay the same: each one appears once.',
  );
});

test('a filter that keeps rows without a match still drops others', () => {
  const rows = rowsOf(joinOf({ filter: 'b.order_id is null' }));
  expect(rows).toContainEqual([NONE, STAY]);
  expect(rows).toContainEqual(MISFITS);
});

test('a filter that has to be fixed is not in it yet', () => {
  const join = joinOf({ filter: 'status = 1' });
  expect(rowsOf(join)).toEqual(rowsOf(joinOf()));
  expect(summaryOf(join)).toBe(summaryOf(joinOf()));
});

test('a table joined to itself has its letter behind the name', () => {
  const join = joinOf({
    left: 'employees',
    right: ' Employees ',
    rightTwice: 'yes',
    leftTwice: 'yes',
  });
  const names = rowsOf(join).map(([name]) => name);
  expect(new Set(names).size).toBe(names.length);
  expect(names).toContain('Rows of employees (a) without a match');
  expect(names).toContain('Rows of Employees (b) without a match');
  expect(summaryOf(join)).toBe('Rows of employees (a) can repeat.');
});

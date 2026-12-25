import { describe, expect, test } from 'vitest';
import { findingsOf } from './findings.js';
import { joinOf, LINK } from './testJoin.js';

const sum = {
  kind: 'sum',
  line: 'a.total is added up once for each match, so the total is too high. Add up payments first, so there is one row for each link, and then join.',
};
const filter = {
  kind: 'filter',
  line: 'The filter is in WHERE, so rows of orders without a match disappear. Put it in ON to keep them.',
};
const both = {
  kind: 'both',
  line: 'The same link can appear more than once in both tables. Two rows that match three rows become six.',
};
const empty = {
  kind: 'empty',
  line: 'Rows of orders with an empty link never match.',
};
const ALL = {
  leftTwice: 'yes',
  rightTwice: 'yes',
  sum: 'a.total',
  filter: "b.status = 'paid'",
};
const linkWith = (aEmpty, bEmpty) => [{ ...LINK, aEmpty, bEmpty }];

describe('R14: what was found', () => {
  test.each([
    ['nothing', {}, [LINK], []],
    ['AC-18: a sum', { rightTwice: 'yes', sum: 'a.total' }, [LINK], [sum]],
    ['AC-18: another sum', { rightTwice: 'yes', sum: 'b.amount' }, [LINK], []],
    ['AC-19: a filter', { filter: ALL.filter }, [LINK], [filter]],
    ['AC-19: in ON', { filter: ALL.filter, place: 'on' }, [LINK], []],
    ['AC-19: "is null"', { filter: 'b.status is null' }, [LINK], []],
    [
      'AC-21: both ways',
      { leftTwice: 'yes', rightTwice: 'yes' },
      [LINK],
      [both],
    ],
    ['AC-22: empty in the first', {}, linkWith('yes', 'no'), [empty]],
    ['AC-22: empty in the second', {}, linkWith('no', 'yes'), []],
    [
      'AC-22: empty in the second of an inner join',
      { kind: 'inner' },
      linkWith('no', 'yes'),
      [
        {
          kind: 'empty',
          line: 'Rows of payments with an empty link never match.',
        },
      ],
    ],
    [
      'two empty links are one finding',
      {},
      [...linkWith('yes', 'no'), ...linkWith('yes', 'yes')],
      [empty],
    ],
    [
      'all four, in the order of the statuses',
      ALL,
      linkWith('yes', 'yes'),
      [sum, filter, both, empty],
    ],
  ])('%s', (_, parts, links, found) => {
    expect(findingsOf(joinOf(parts, links))).toEqual(found);
    // A reason closes them, and they still show.
    expect(findingsOf(joinOf({ ...parts, keep: 'Fine' }, links))).toEqual(
      found,
    );
  });

  test('a sum in the second table names the first to add up', () => {
    expect(findingsOf(joinOf({ leftTwice: 'yes', sum: 'b.amount' }))).toEqual([
      {
        kind: 'sum',
        line: 'b.amount is added up once for each match, so the total is too high. Add up orders first, so there is one row for each link, and then join.',
      },
    ]);
  });

  test('an inner join with empty links in both names both tables', () => {
    const [found, ...rest] = findingsOf(
      joinOf({ kind: 'inner' }, linkWith('yes', 'yes')),
    );
    expect(rest).toEqual([]);
    expect(found.kind).toBe('empty');
    // The spec does not give this line word for word.
    expect(found.line).toContain('orders');
    expect(found.line).toContain('payments');
  });

  test('what can be told already shows while something is missing', () => {
    const early = { ...ALL, leftRow: '', rightRow: '', filter: '' };
    expect(findingsOf(joinOf(early, []))).toEqual([sum, both]);
    expect(
      findingsOf(joinOf({ filter: ALL.filter, leftTwice: '' }, [LINK])),
    ).toEqual([filter]);
  });
});

import { describe, expect, test } from 'vitest';
import { findingsOf } from './findings.js';
import {
  dropsRows,
  filterProblem,
  isAboutBoth,
  isAboutFirst,
  readSum,
  undoesJoin,
} from './read.js';
import { joinOf } from './testJoin.js';

const join = (filter, parts) => joinOf({ filter, ...parts });
const PREFIX =
  'Put a. or b. in front of each column in the filter, so it is clear which table it comes from.';
const COMMENTS = 'Take any ; and comments out of the filter.';
const CLOSED = 'Check the filter. Each ( needs a ).';
const OPEN = "The filter has an open quote. Put a ' at the end of the text.";
const OPEN_NAME =
  'The filter has an open quote. Close it at the end of the name.';

describe('R11: a filter that has to be fixed', () => {
  test.each([
    ["status = 'paid'", PREFIX],
    ['a.x = 1 and status = 2', PREFIX],
    ['status is null or b.x = 1', PREFIX],
    ['a.x = 1 and "my status" in (1, 2)', PREFIX],
    ["b.x = 'open", OPEN],
    ['a.x = "open', OPEN_NAME],
    ['a.x = 1; drop table b', COMMENTS],
    ['a.x = 1 -- and more', COMMENTS],
    ['a.x = 1 /* and more */', COMMENTS],
    ['a.x = (1', CLOSED],
    ['a.x = 1) or (b.x = 2', CLOSED],
  ])('%s', (filter, problem) => {
    expect(filterProblem(join(filter))).toBe(problem);
  });

  test.each([
    '',
    '  ',
    "a.x = 1 and b.y = 'it''s; -- fine ('",
    'a."it\'s" = 1',
    'a."x;y" = 1',
    'a . x = 1',
    "a.d >= current_date - interval '7 days'",
    "a.d::date = '2027-01-01'",
    'coalesce(b.x, 0) = 1',
    'a.x not in (1, 2) and not b.y',
    'a.x between 1 and 2',
    'a.x = 1 # 2',
    'a.id in (select id from old where status = 1)',
  ])('%j is fine', (filter) => {
    expect(filterProblem(join(filter))).toBe('');
  });

  test('each database has its own quotes and comments', () => {
    const problem = (filter, database) =>
      filterProblem(join(filter, { database }));
    expect(problem('a.x = 1 # 2', 'mysql')).toBe(COMMENTS);
    expect(problem('a.`x;y` = 1', 'mysql')).toBe('');
    expect(problem('a.`x = 1', 'mysql')).toBe(OPEN_NAME);
    expect(problem("a.[it's] = 1", 'sqlserver')).toBe('');
    expect(problem('a.[x;y] = 1', 'sqlserver')).toBe('');
  });
});

describe('R11: a filter that undoes the left join', () => {
  test.each([
    "b.status = 'paid'",
    "b.status = 'paid' and b.deleted_at is null",
    "a.deleted_at is null and b.status = 'paid'",
    "a.note is null and (b.status = 'paid')",
    "(b.deleted_at is null and b.status = 'paid')",
    'b.id is not null',
    'not (b.id is null)',
    "b.status = 'paid' or a.is_vip = 1",
    'b.amount between 1 and 5',
    'B."x" = 1',
    // Each part by itself, also next to parentheses.
    "(a.x = 1 or a.y = 2) and b.status = 'paid' and b.id is null",
    "b.id is null and (a.x = 1 or a.y = 2) and b.status = 'paid'",
    "((b.id is null) and (b.status = 'paid'))",
    " ( b.id is null and b.status = 'paid' ) ",
    "a.note is null and b.name = 'is null'",
  ])('%s', (filter) => {
    expect(undoesJoin(join(filter))).toBe(true);
    expect(undoesJoin(join(filter, { place: 'on' }))).toBe(false);
    expect(undoesJoin(join(filter, { kind: 'inner' }))).toBe(false);
  });

  test.each([
    'b.id is null',
    'b."order id" IS  NULL',
    'b.deleted_at is null and a.x = 1',
    "b.status = 'paid' or b.id is null",
    "a.x = 1 and (b.status = 'paid' or b.id is null)",
    "coalesce(b.status, 'none') = 'none'",
    "b.status is distinct from 'paid'",
    "a.status = 'paid'",
    'a."b.c" = 1',
    "a.x = 'b.y'",
    'a.x between 1 and 2 and b.id is null',
    'b . id is null',
    "b.status  is  distinct  from 'paid'",
    "ifnull (b.status, 'none') = 'none'",
    '(a.x = 1) and (b.id is null)',
    'status = 1',
  ])('%s does not', (filter) => {
    expect(undoesJoin(join(filter))).toBe(false);
  });

  test('the line says to move only the part with b.', () => {
    const lineOf = (filter) => findingsOf(join(filter))[0].line;
    expect(lineOf("b.status = 'paid'")).toMatch(
      / Put it in ON to keep them\.$/,
    );
    expect(lineOf("a.region = 'EU' and b.status = 'paid'")).toMatch(
      / Put only the part with b\. in ON to keep them\.$/,
    );
  });
});

test.each([
  ['a.x = 1', {}, true],
  ['b.x is null', {}, true],
  ['b.x = 1', { place: 'on' }, false],
  ['b.x = 1', { place: 'on', kind: 'inner' }, true],
  ['', {}, false],
  ['x = 1', {}, false],
])('R13: whether %j drops rows', (filter, parts, drops) => {
  expect(dropsRows(join(filter, parts))).toBe(drops);
});

test.each([
  ['a.x = 1', true, false],
  ['b.x = 1', false, false],
  ['a.x = b.x', false, true],
  ['', false, false],
])('which tables %j is about', (filter, first, both) => {
  expect(isAboutFirst(join(filter))).toBe(first);
  expect(isAboutBoth(join(filter))).toBe(both);
});

test.each(['a.total * 2', 'a.total + b.tax', 'a.round(x)', 'a.x - y', 'total'])(
  'R10: %j is not a column',
  (sum) => {
    expect(readSum(joinOf({ sum }))).toBeNull();
  },
);
test.each(['a.total', 'b."total * 2"', 'a.order total', 'A.unit-price'])(
  'R10: %j is a column',
  (sum) => {
    expect(readSum(joinOf({ sum }))).not.toBeNull();
  },
);

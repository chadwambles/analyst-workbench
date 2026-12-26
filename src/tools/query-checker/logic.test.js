import { describe, expect, test } from 'vitest';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { EVERY, queryOf } from './testQuery.js';

const LOOK = 'Look at what was found';
const NOTHING_LEFT = 'Nothing left to look at';

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'queries',
    item: 'query',
    items: 'queries',
    untitled: 'Untitled query',
    column: 'query',
    ready: NOTHING_LEFT,
    fields: {
      database: {
        name: 'database',
        choices: {
          postgresql: 'PostgreSQL',
          sqlserver: 'SQL Server',
          mysql: 'MySQL',
        },
        start: 'postgresql',
      },
    },
    tables: {
      lines: {
        item: 'line',
        items: 'lines',
        limit: 500,
        parts: {
          text: { name: 'line', limit: 5000 },
          indent: { name: 'spaces in front', limit: 3 },
          why: { name: "why that's fine", limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['lines']);
});

test('R1: there are six statuses', () => {
  expect(Object.values(STATUS).toSorted()).toEqual(
    [
      'Paste a query',
      "Find what isn't closed",
      'Check that it is SQL',
      'Stop before you run it',
      LOOK,
      NOTHING_LEFT,
    ].toSorted(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    ['no lines', { ...queryOf(''), lines: [] }],
    ['an empty line', queryOf('')],
    ['only spaces', queryOf('  \n\n   ')],
  ])('%s asks for a query', (_, query) => {
    expect(sheet.status(query)).toBe('Paste a query');
    expect(nextStep(query)).toMatchObject({
      message: "Paste the query you want to check. It's never run.",
      action: 'Go to "Query"',
    });
  });

  test.each([
    [
      'AC-11',
      "SELECT id\nFROM orders\n\nWHERE city = 'Paris",
      "Find what isn't closed",
      4,
      'The quote on line 4 is never closed, so nothing after it was checked.',
    ],
    [
      'AC-11',
      'SELECT id\nFROM orders\n\n/* later',
      "Find what isn't closed",
      4,
      'The comment on line 4 is never closed, so nothing after it was checked.',
    ],
    [
      'AC-11',
      'SELECT id\nFROM orders\n\nWHERE id IN (1, 2',
      "Find what isn't closed",
      4,
      'The parenthesis on line 4 is never closed. Is a part of the query missing?',
    ],
    [
      'AC-11',
      'SELECT id\nFROM orders\n\nWHERE id = 5)',
      "Find what isn't closed",
      4,
      'Line 4 closes a parenthesis that was never opened. Is a part of the query missing?',
    ],
    [
      'AC-12',
      'Dear team,\nhere are the numbers',
      'Check that it is SQL',
      1,
      "This doesn't look like SQL. There is no SELECT, INSERT, UPDATE or DELETE in it. Paste the whole query, or say why it's fine.",
    ],
    [
      'AC-13',
      "UPDATE orders\nSET status = 'new'",
      'Stop before you run it',
      1,
      "Line 1 can change every row in the table, because there is no WHERE. Add one, or say why it's fine.",
    ],
    [
      'AC-13',
      'SELECT id FROM carts;\nDELETE FROM carts;',
      'Stop before you run it',
      2,
      "Line 2 can delete every row in the table, because there is no WHERE. Add one, or say why it's fine.",
    ],
    ...EVERY.slice(2).map(({ sql, sayIt }) => [
      'R1',
      `-- Orders\n${sql}`,
      LOOK,
      2,
      `Line 2: ${sayIt}. Fix it, or say why it's fine.`,
    ]),
  ])('%s: %j', (_, sql, status, line, message) => {
    const query = queryOf(sql);
    expect(sheet.status(query)).toBe(status);
    expect(nextStep(query)).toEqual({
      message,
      action: `Go to line ${line}`,
      goTo: { row: `l${line}`, part: 'why' },
    });

    // AC-12, AC-26: a reason closes it, and spaces are no reason.
    const kept = queryOf(sql, { whys: { [line]: 'We know' } });
    expect(sheet.status(kept)).toBe(NOTHING_LEFT);
    expect(nextStep(kept)).toBeNull();
    const spaces = queryOf(sql, { whys: { [line]: '   ' } });
    expect(sheet.status(spaces)).toBe(status);
  });

  test('AC-26: a query without a trap has nothing left', () => {
    const query = queryOf('SELECT id\nFROM orders\nWHERE id = 5;');
    expect(sheet.status(query)).toBe(NOTHING_LEFT);
    expect(nextStep(query)).toBeNull();
  });

  // Each has everything that comes later too. The reasons take them away in turn.
  test('the first in the order of R1 counts, also when it is on a later line', () => {
    const sql =
      'SELECT * FROM orders;\nDELETE FROM carts;\nSELECT id FROM orders WHERE id = 5);';
    const see = (whys) => {
      const query = queryOf(sql, { whys });
      return [sheet.status(query), nextStep(query)?.action];
    };
    expect(see({})).toEqual(["Find what isn't closed", 'Go to line 3']);
    expect(see({ 3: 'Yes' })).toEqual([
      'Stop before you run it',
      'Go to line 2',
    ]);
    expect(see({ 2: 'Yes', 3: 'Yes' })).toEqual([LOOK, 'Go to line 1']);
    expect(see({ 1: 'Yes', 2: 'Yes', 3: 'Yes' })).toEqual([
      NOTHING_LEFT,
      undefined,
    ]);
  });

  test('the first line counts, and on a line the first of the table', () => {
    // Line 2 has trap 7 and 3, and line 3 has trap 10.
    const sql =
      'SELECT id FROM orders\nWHERE a = 1 OR b = 2 AND c = NULL\nLIMIT 5';
    expect(nextStep(queryOf(sql)).message).toBe(
      "Line 2: = NULL is never true. Fix it, or say why it's fine.",
    );
    expect(nextStep(queryOf(sql, { whys: { 2: 'Yes' } })).message).toBe(
      "Line 3: a row limit without an order. Fix it, or say why it's fine.",
    );
  });
});

test.each([
  ['no trap', 'SELECT 1', {}, ['1 line', '0 to look at', '0 kept']],
  [
    'empty lines count too',
    '\nSELECT id\n\nFROM orders\n',
    {},
    ['5 lines', '0 to look at', '0 kept'],
  ],
  [
    'one of each',
    'SELECT *\nFROM orders\nLIMIT 5',
    { 1: 'Only a look' },
    ['3 lines', '1 to look at', '1 kept'],
  ],
  [
    'two on one line, each counted',
    'SELECT * FROM orders WHERE a = NULL\nLIMIT 5',
    {},
    ['2 lines', '3 to look at', '0 kept'],
  ],
  [
    'one reason for two on a line',
    'SELECT * FROM orders WHERE a = NULL\nLIMIT 5',
    { 1: 'Only a look' },
    ['2 lines', '1 to look at', '2 kept'],
  ],
  [
    'a reason where nothing is found',
    'SELECT id\nFROM orders',
    { 2: 'It was needed before' },
    ['2 lines', '0 to look at', '0 kept'],
  ],
])('R4: %s', (_, sql, whys, words) => {
  expect(
    counts(queryOf(sql, { whys })).map(
      ({ count, words: one }) => `${count} ${one}`,
    ),
  ).toEqual(words);
});

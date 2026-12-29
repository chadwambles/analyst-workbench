import { describe, expect, test } from 'vitest';
import { copyItem, renameItem } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { itemOf } from './testItem.js';

// These are the translations from SQL. Milestone 66 adds those from a question,
// with their statuses, callouts and counts.

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'translations',
    item: 'translation',
    items: 'translations',
    untitled: 'Untitled translation',
    column: 'translation',
    fields: {
      direction: {
        name: 'starts from',
        choices: { sql: 'SQL', words: 'A question' },
      },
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
        },
      },
    },
  });
});

test('R1: the six statuses for SQL are there', () => {
  expect(Object.values(STATUS)).toEqual(
    expect.arrayContaining([
      'Paste a query',
      "Find what isn't closed",
      'Check that it is SQL',
      'Stop before you run it',
      'Read one part yourself',
      'Explained',
    ]),
  );
});

describe('R2: the title', () => {
  test.each([
    ['', 'Untitled translation'],
    ['   ', 'Untitled translation'],
    ['Paid orders', 'Paid orders'],
    ['x'.repeat(80), 'x'.repeat(80)],
    ['x'.repeat(81), 'x'.repeat(80)],
  ])('AC-4: %j', (typed, title) => {
    expect(renameItem(sheet, itemOf(''), typed).title).toBe(title);
  });

  test('AC-3: a duplicate has the same direction, database and query', () => {
    const item = itemOf('SELECT id\n  FROM orders', {
      title: 'x'.repeat(80),
      database: 'mysql',
    });
    let count = 0;
    const copy = copyItem(
      sheet,
      item,
      () => `new${(count += 1)}`,
      item.updatedAt,
    );
    expect(copy).toMatchObject({
      title: `Copy of ${'x'.repeat(72)}`,
      direction: 'sql',
      database: 'mysql',
      lines: [
        { text: 'SELECT id', indent: '' },
        { text: 'FROM orders', indent: '2' },
      ],
    });
  });
});

const EXPLAINED = 'Explained';

describe('AC-18: the status and the callout', () => {
  // Made in the test, so that a missing logic.js is the only thing that fails.
  test.each([
    ['no lines', () => ({ ...itemOf(''), lines: [] })],
    ['an empty line', () => itemOf('')],
    ['only spaces', () => itemOf('  \n\n   ')],
  ])('%s asks for a query', (_, make) => {
    const item = make();
    expect(sheet.status(item)).toBe('Paste a query');
    expect(nextStep(item)).toMatchObject({
      message: "Paste the query you want in plain words. It's never run.",
      action: 'Go to "Query"',
    });
  });

  test.each([
    [
      "SELECT id\nFROM orders\n\nWHERE city = 'Paris",
      "Find what isn't closed",
      4,
      'The quote on line 4 is never closed, so nothing after it can be explained. It may start on an earlier line.',
    ],
    [
      "SELECT 'Paris",
      "Find what isn't closed",
      1,
      'The quote on line 1 is never closed, so nothing after it can be explained.',
    ],
    [
      'SELECT id\nFROM orders\n\n/* later',
      "Find what isn't closed",
      4,
      'The comment on line 4 is never closed, so nothing after it can be explained.',
    ],
    [
      'SELECT id\nFROM orders\nWHERE id IN (1, 2',
      "Find what isn't closed",
      3,
      expect.stringMatching(/^The parenthesis on line 3 is never closed/),
    ],
    [
      'Dear team,\nhere are the numbers',
      'Check that it is SQL',
      1,
      "This doesn't look like SQL. There is no SELECT, INSERT, UPDATE or DELETE in it.",
    ],
    [
      '```sql\nSELECT a FROM t\n```',
      'Check that it is SQL',
      1,
      "This doesn't start like SQL. Take out what is in front of the query.",
    ],
    [
      "UPDATE customers\nSET status = 'new'",
      'Stop before you run it',
      1,
      'This changes every row of customers, because there is no WHERE.',
    ],
    [
      'SELECT id FROM orders;\nDELETE FROM order_lines;',
      'Stop before you run it',
      2,
      'This deletes every row of order lines, because there is no WHERE.',
    ],
    // How much of the part is in the quotes is not in the spec.
    [
      'SELECT region\nFROM sales\nPIVOT (SUM(amount) FOR quarter IN ([Q1])) AS p',
      'Read one part yourself',
      3,
      expect.stringMatching(
        /^I can't explain "PIVOT.*" on line 3\. Read that part yourself\.$/,
      ),
      'sqlserver',
    ],
  ])('%j', (sql, status, line, message, database = 'postgresql') => {
    const item = itemOf(sql, { database });
    expect(sheet.status(item)).toBe(status);
    expect(nextStep(item)).toMatchObject({
      message,
      action: `Go to line ${line}`,
      goTo: expect.anything(),
    });
  });

  test.each([
    "SELECT id\nFROM orders\nWHERE status = 'paid';",
    'SELECT score_v2(amount) FROM orders',
    'DELETE FROM orders WHERE id = 3',
    'INSERT INTO orders (id) VALUES (1)',
    // A trap of the query checker, and still explained.
    'SELECT * FROM orders WHERE paid_on = NULL LIMIT 10',
  ])('%j is explained, without a callout', (sql) => {
    expect(sheet.status(itemOf(sql))).toBe(EXPLAINED);
    expect(nextStep(itemOf(sql))).toBeNull();
  });

  // Each has something that comes later too.
  test.each([
    [
      "DROP TABLE a;\nDELETE FROM carts;\nSELECT 'x",
      "Find what isn't closed",
      'Go to line 3',
    ],
    ["Dear team, it's here", "Find what isn't closed", 'Go to line 1'],
    [
      'DROP TABLE a;\nDELETE FROM carts;',
      'Stop before you run it',
      'Go to line 2',
    ],
    [
      'SELECT 1;\nDROP TABLE a;\nDROP TABLE b;',
      'Read one part yourself',
      'Go to line 2',
    ],
  ])('the first in the order of R1 counts: %j', (sql, status, action) => {
    expect(sheet.status(itemOf(sql))).toBe(status);
    expect(nextStep(itemOf(sql)).action).toBe(action);
  });

  test('the database decides how a quote is read', () => {
    const sql = "SELECT id FROM orders WHERE name = 'it\\'s'";
    expect(sheet.status(itemOf(sql, { database: 'mysql' }))).toBe(EXPLAINED);
    expect(sheet.status(itemOf(sql))).toBe("Find what isn't closed");
  });
});

const wordsOf = (item) =>
  counts(item).map(({ count, words }) => `${count} ${words}`);

test.each([
  ['one line', 'SELECT 1', ['1 line', '0 not explained']],
  [
    'empty lines count too',
    '\nSELECT id\n\nFROM orders\n',
    ['5 lines', '0 not explained'],
  ],
  [
    'a part of a query',
    'SELECT id\nFROM orders\nTABLESAMPLE SYSTEM (10)',
    ['3 lines', '1 not explained'],
  ],
  [
    'two statements',
    'DROP TABLE a;\nSELECT 1;\nDROP TABLE b;',
    ['3 lines', '2 not explained'],
  ],
])('AC-18, R4: %s', (_, sql, expected) => {
  expect(wordsOf(itemOf(sql))).toEqual(expected);
});

test('R4: without a query both counts are zero', () => {
  expect(wordsOf({ ...itemOf(''), lines: [] })).toEqual([
    '0 lines',
    '0 not explained',
  ]);
});

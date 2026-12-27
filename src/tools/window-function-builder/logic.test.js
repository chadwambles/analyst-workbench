import { describe, expect, test } from 'vitest';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { emptyQuery, MISSING, queryOf } from './testQuery.js';

const statusOf = (parts, order) => sheet.status(queryOf(parts, order));
const WANTS = ['total', 'rank', 'before', 'average', 'share'];
const DATE = [{ name: 'ordered_on' }];

test('the sheet has the names, limits and first values of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'queries',
    item: 'query',
    items: 'queries',
    untitled: 'Untitled query',
    column: 'query',
    ready: 'Ready',
    fields: {
      want: {
        name: 'what you want',
        choices: {
          total: 'A running total',
          rank: 'A rank',
          before: 'The row before',
          average: 'A moving average',
          share: 'A share of the total',
        },
      },
      table: { name: 'table', limit: 200 },
      value: { name: 'column with the number', limit: 100 },
      back: { name: 'rows back', limit: 5, start: '1' },
      show: {
        name: 'what to show',
        choices: {
          value: 'The number in that row',
          change: 'How much it changed since',
        },
        start: 'value',
      },
      size: { name: 'rows in the average', limit: 5, start: '3' },
      short: {
        name: 'the first rows',
        choices: { there: 'Average what is there', empty: 'Leave them empty' },
        start: 'there',
      },
      top: { name: 'keep only the first', limit: 7 },
      again: {
        name: 'start again',
        choices: {
          no: 'No, it covers all rows',
          yes: 'Yes, for each group',
        },
      },
      restart: { name: 'start again for each', limit: 300 },
      ties: {
        name: 'ties',
        choices: {
          never: 'No',
          same: 'Yes, and they get the same result',
          any: 'Yes, and either one can come first',
        },
      },
      after: {
        name: 'after two in first place',
        choices: {
          skip: '3, one place is skipped',
          next: '2, no place is skipped',
        },
        start: 'skip',
      },
      why: { name: "why that's fine", limit: 200 },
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
      order: {
        item: 'column',
        items: 'columns',
        limit: 5,
        parts: {
          name: { name: 'column', limit: 100 },
          way: {
            name: 'which comes first',
            choices: {
              up: 'Lowest or oldest first',
              down: 'Highest or newest first',
            },
            start: 'up',
          },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['order']);
  // Nothing is chosen for these in a new query.
  const { want, again, ties, top } = emptyQuery('New');
  expect([want, again, ties, top]).toEqual(['', '', '', '']);
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Say what you want',
      'Name the table',
      'Say which number',
      'Add a column',
      'Name every column',
      'Say when it starts again',
      'Say what to do with ties',
      'Say how many rows',
      "Don't leave it to chance",
      'Order by something else',
      'Ready',
    ].sort(),
  );
});

describe('R1: the status', () => {
  const NAMELESS = [{ name: ' ' }];
  const REGION = [{ name: 'region' }];
  const BAD = { table: '', value: '', again: '', ties: '', size: '1' };

  // Each has the problems that come after it as well.
  test.each([
    ['Say what you want', { ...BAD, want: '' }, []],
    ['Name the table', BAD, []],
    ['Say which number', { ...BAD, table: 'sales' }, []],
    ['Add a column', { again: '', ties: '', size: '1' }, []],
    ['Name every column', { again: '', ties: '', size: '1' }, NAMELESS],
    ['Say when it starts again', { again: '', ties: '', size: '1' }, REGION],
    ['Say what to do with ties', { ties: '', size: '1' }, REGION],
    ['Say how many rows', { ties: 'any', size: '1' }, REGION],
    ["Don't leave it to chance", { ties: 'any' }, REGION],
    ['Order by something else', {}, REGION],
    ['Ready', {}, DATE],
  ])('"%s" comes before what is under it', (status, parts, order) => {
    expect(
      statusOf(
        { want: 'average', again: 'yes', restart: 'region', ...parts },
        order,
      ),
    ).toBe(status);
  });

  test.each(MISSING)('"%s" with one thing missing', (status, parts, order) => {
    expect(statusOf(parts, order)).toBe(status);
  });

  test.each(WANTS)('AC-30: %s with everything in order is ready', (want) => {
    expect(statusOf({ want })).toBe('Ready');
    expect(nextStep(queryOf({ want }))).toBeNull();
  });

  test('AC-11: a rank needs no number', () => {
    expect(statusOf({ want: 'rank', value: '' })).toBe('Ready');
    expect(statusOf({ want: 'rank', value: '"open' })).toBe('Ready');
  });

  test.each([
    ['no order', { ties: '' }, []],
    ['a column without a name', { ties: '' }, [{ name: '' }]],
    ['rows left to chance', { ties: 'any' }, DATE],
    [
      'an order by its group',
      { again: 'yes', restart: 'region' },
      [{ name: 'region' }],
    ],
  ])('AC-15: a share is ready with %s', (_, parts, order) => {
    expect(statusOf({ want: 'share', ...parts }, order)).toBe('Ready');
  });

  test('a hidden field cannot be wrong', () => {
    const parts = { back: '0', size: '1', top: 'abc', restart: '"open' };
    expect(statusOf(parts)).toBe('Ready');
  });
});

describe('R7: a number of rows', () => {
  test.each([
    ['before', 'back', ['1', '7', '1000', ' 2 ']],
    ['average', 'size', ['2', '3', '1000']],
    ['rank', 'top', ['', '  ', '1', '3', '1,000', '99,999', '100000']],
  ])('%s takes these', (want, part, texts) => {
    for (const text of texts) {
      expect(statusOf({ want, [part]: text }), text).toBe('Ready');
    }
  });

  test.each([
    [
      'before',
      'back',
      ['0', '1001', '', ' ', '-1', '1.5', 'two'],
      '"How many rows back" needs a whole number from 1 to 1,000.',
      'Go to "How many rows back"',
    ],
    [
      'average',
      'size',
      ['1', '0', '1001', '', ' ', '-3', '2.5', 'abc'],
      'A moving average needs a whole number of rows from 2 to 1,000.',
      'Go to "Rows in the average"',
    ],
    [
      'rank',
      'top',
      ['0', '100001', '-1', '1.5', 'abc', '1,00'],
      '"Keep only the first" needs a whole number from 1 to 100,000. Or leave it empty.',
      'Go to "Keep only the first"',
    ],
  ])('AC-13: %s refuses these', (want, part, texts, message, action) => {
    for (const text of texts) {
      const query = queryOf({ want, [part]: text });
      expect(sheet.status(query), text).toBe('Say how many rows');
      expect(nextStep(query)).toEqual({ message, action, goTo: { part } });
    }
  });
});

describe('R3: the callout', () => {
  const NAMES = (...names) => names.map((name) => ({ name }));
  const GROUPS = { again: 'yes', restart: 'region' };

  test.each([
    [
      'AC-12: a new query',
      { want: '' },
      [],
      'What do you want to know about each row?',
      'Go to "What you want"',
      { part: 'want' },
    ],
    [
      'AC-12: no table',
      { table: '' },
      [],
      'Which table are the rows in?',
      'Go to "Table"',
      { part: 'table' },
    ],
    [
      'AC-12: no order',
      {},
      [],
      'In what order do the rows go? Without an order, a running total means nothing.',
      'Add a column',
      'order',
    ],
    [
      'a column without a name, the first of two',
      {},
      NAMES('ordered_on', ' ', ''),
      'Column 2 has no name. What decides the order?',
      'Go to column 2',
      { row: 'c2', part: 'name' },
    ],
    [
      'a column that is there twice',
      {},
      NAMES('ordered_on', 'ordered_on'),
      'Column 2, "ordered_on", is the same as column 1. Delete one of them.',
      'Go to column 2',
      { row: 'c2', part: 'name' },
    ],
    [
      'AC-12: not said whether it starts again',
      { again: '' },
      DATE,
      'Does it cover all rows, or start again for each customer, region or month?',
      'Go to "Does it start again?"',
      { part: 'again' },
    ],
    [
      'nothing to start again for',
      { again: 'yes', restart: '  ' },
      DATE,
      'What does it start again for? Write the column, such as region.',
      'Go to "Start again for each"',
      { part: 'restart' },
    ],
    [
      'AC-12: nothing about ties',
      { ties: '' },
      DATE,
      'Can two rows have the same "ordered_on"? If so, the order doesn\'t say which comes first.',
      'Go to "Can two rows be alike?"',
      { part: 'ties' },
    ],
    [
      'AC-17: the row before, with the same result',
      { want: 'before', ties: 'same' },
      DATE,
      'Two rows that are alike can\'t both be the row before. Add a column that decides, such as an ID, and then choose "No".',
      'Go to "Can two rows be alike?"',
      { part: 'ties' },
    ],
    [
      'AC-16: left to chance',
      { ties: 'any' },
      DATE,
      "When two rows are alike, the database chooses which comes first, and it can choose differently next time. Add a column that decides, such as an ID, or say why it's fine.",
      'Add a column',
      'order',
    ],
    [
      'AC-18: in the order and in the groups',
      GROUPS,
      NAMES('region', 'ordered_on'),
      '"region" is the same for every row in its group, so it can\'t decide the order. Take it out, or say why it\'s fine.',
      'Go to column 1',
      { row: 'c1', part: 'name' },
    ],
    [
      'AC-18: in the groups, further down the order',
      { again: 'yes', restart: 'year, region' },
      NAMES('ordered_on', 'region'),
      '"region" is the same for every row in its group, so it can\'t decide the order. Take it out, or say why it\'s fine.',
      'Go to column 2',
      { row: 'c2', part: 'name' },
    ],
  ])('%s', (_, parts, order, message, action, goTo) => {
    expect(nextStep(queryOf(parts, order))).toEqual({ message, action, goTo });
  });

  test.each([
    ['total', 'to add up'],
    ['before', 'to compare'],
    ['average', 'to average'],
    ['share', 'to take the share of'],
  ])('AC-12: %s asks for the number %s', (want, words) => {
    expect(nextStep(queryOf({ want, value: ' ' }))).toEqual({
      message: `Which column has the number ${words}?`,
      action: 'Go to "Column with the number"',
      goTo: { part: 'value' },
    });
  });

  test.each([
    ['rank', 'a rank'],
    ['before', 'the row before'],
    ['average', 'a moving average'],
  ])('AC-12: %s asks for an order in its own words', (want, words) => {
    expect(nextStep(queryOf({ want }, [])).message).toBe(
      `In what order do the rows go? Without an order, ${words} means nothing.`,
    );
  });

  test('R1: with two columns, the question about ties is about both', () => {
    expect(nextStep(queryOf({ ties: '' })).message).toMatch(
      /^Can two rows .* in all 2 columns\? If so, the order doesn't say which comes first\.$/,
    );
  });

  test('AC-17: a moving average cannot give two rows the same result either', () => {
    expect(statusOf({ want: 'average', ties: 'same' })).toBe(
      'Say what to do with ties',
    );
    expect(statusOf({ ties: 'same' })).toBe('Ready');
    expect(statusOf({ want: 'rank', ties: 'same' })).toBe('Ready');
  });
});

describe('R8: names', () => {
  const OPEN = 'the name has an open quote.';
  const PERIOD = 'a column name with a period in it needs quotes around it.';

  test.each([
    ['"sales', {}, OPEN],
    ['[sales', {}, OPEN],
    ['`sales', {}, OPEN],
    ['shop..sales', {}, 'the name has an empty part.'],
    ['a.b.c.d', {}, 'the name has 4 parts. The limit is 3.'],
    ['a.b.c', { database: 'mysql' }, 'the name has 3 parts. The limit is 2.'],
  ])('AC-14: the table %s', (table, parts, why) => {
    const query = queryOf({ table, ...parts });
    expect(sheet.status(query)).toBe('Name the table');
    expect(nextStep(query)).toEqual({
      message: `The name of the table can't be used: ${why}`,
      action: 'Go to "Table"',
      goTo: { part: 'table' },
    });
  });

  test.each([
    ['"amount', OPEN],
    ['sales.amount', PERIOD],
  ])('AC-14: the number %s, and the same name in the order', (name, why) => {
    const number = queryOf({ value: name });
    expect(sheet.status(number)).toBe('Say which number');
    expect(nextStep(number)).toEqual({
      message: `The name of the column with the number can't be used: ${why}`,
      action: 'Go to "Column with the number"',
      goTo: { part: 'value' },
    });
    const order = queryOf({}, [...DATE, { name }]);
    expect(sheet.status(order)).toBe('Name every column');
    expect(nextStep(order)).toEqual({
      message: `The name of column 2 can't be used: ${why}`,
      action: 'Go to column 2',
      goTo: { row: 'c2', part: 'name' },
    });
  });

  test('AC-14: the second column to start again for', () => {
    const query = queryOf({ again: 'yes', restart: 'region, "year' });
    expect(sheet.status(query)).toBe('Say when it starts again');
    expect(nextStep(query)).toEqual({
      message: `Under "Start again for each", a name can't be used: ${OPEN}`,
      action: 'Go to "Start again for each"',
      goTo: { part: 'restart' },
    });
  });

  test.each([
    ['three parts', { table: 'shop.public.sales' }],
    ['two parts in MySQL', { table: 'shop.sales', database: 'mysql' }],
    ['a period in quotes', { value: '"sales.amount"' }],
    ['a space', { table: 'all sales', value: '[order total]' }],
    ['an accent and an emoji', { value: 'caf\u00e9 \u{1F680}' }],
    ['a sign in front', { table: '=sales', value: '-amount' }],
    ['5 groups', { again: 'yes', restart: 'a, b, c, d, e' }],
    ['a group that is there twice', { again: 'yes', restart: 'a, a' }],
  ])('%s can be used', (_, parts) => {
    expect(statusOf(parts)).toBe('Ready');
  });
});

test.each([
  ['nothing', emptyQuery('New'), ['0 columns', '0 to look at', '0 kept']],
  ['one column', queryOf({}, DATE), ['1 column', '0 to look at', '0 kept']],
  [
    'rows left to chance',
    queryOf({ ties: 'any' }),
    ['2 columns', '1 to look at', '0 kept'],
  ],
  [
    'only spaces for a reason',
    queryOf({ ties: 'any', why: '  ' }),
    ['2 columns', '1 to look at', '0 kept'],
  ],
  [
    'AC-20: a reason',
    queryOf({ ties: 'any', why: 'Only a quick look' }),
    ['2 columns', '0 to look at', '1 kept'],
  ],
  [
    'both findings',
    queryOf({ ties: 'any', again: 'yes', restart: 'order_id' }),
    ['2 columns', '2 to look at', '0 kept'],
  ],
  [
    'both findings with a reason',
    queryOf({ ties: 'any', again: 'yes', restart: 'order_id', why: 'Fine' }),
    ['2 columns', '0 to look at', '2 kept'],
  ],
  [
    'a reason with nothing to keep',
    queryOf({ why: 'Fine' }),
    ['2 columns', '0 to look at', '0 kept'],
  ],
  [
    'AC-15: a share with an order from before',
    queryOf({ want: 'share', ties: 'any' }),
    ['0 columns', '0 to look at', '0 kept'],
  ],
])('R4: the counts of %s', (_, query, words) => {
  expect(counts(query).map((one) => `${one.count} ${one.words}`)).toEqual(
    words,
  );
});

test('too many columns to start again for are counted', () => {
  const names = Array.from({ length: 5 + 1 }, (_, index) => `g${index}`);
  const query = (list) => queryOf({ again: 'yes', restart: list.join(', ') });
  expect(sheet.status(query(names))).toBe('Say when it starts again');
  expect(nextStep(query(names)).message).toBe(
    'Under "Start again for each" there are 6 columns. The limit is 5.',
  );
  expect(sheet.status(query(names.slice(1)))).toBe('Ready');
});

import { describe, expect, test } from 'vitest';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { diagramOf, KEY, SHOP } from './testDiagram.js';

const statusOf = (columns) => sheet.status(diagramOf(columns));
const messageOf = (columns) => nextStep(diagramOf(columns)).message;
const wordsOf = (columns) =>
  counts(diagramOf(columns)).map(({ count, words }) => `${count} ${words}`);
// So many tables with only a key: t1, t2.
const tables = (number) =>
  Array.from({ length: number }, (_, index) => [`t${index + 1}`, 'id', KEY]);

const ORDER_ID = ['orders', 'order_id', KEY];
const CUSTOMER_ID = ['customers', 'customer_id', KEY];
const linkTo = (to, parts) => ['orders', 'customer_id', { to, ...parts }];

test('the sheet has the names, limits and first values of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'diagrams',
    item: 'diagram',
    items: 'diagrams',
    untitled: 'Untitled diagram',
    column: 'diagram',
    ready: 'Ready',
    tables: {
      columns: {
        item: 'column',
        items: 'columns',
        limit: 300,
        parts: {
          table: { name: 'table', limit: 100 },
          name: { name: 'column', limit: 100 },
          key: { name: 'key', choices: { no: 'No', key: 'Key' }, start: 'no' },
          to: { name: 'links to', limit: 200 },
          link: {
            name: 'kind of link',
            choices: {
              many: 'Many to one',
              one: 'One to one',
              both: 'Many to many',
            },
            start: 'many',
          },
          why: { name: "why it's fine", limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['columns']);
  // The order of the columns in the CSV.
  expect(Object.keys(sheet.tables.columns.parts)).toEqual([
    'table',
    'name',
    'key',
    'to',
    'link',
    'why',
  ]);
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add a column',
      'Name every table',
      'Name every column',
      'Remove a duplicate column',
      'Make it smaller',
      'Add the missing table',
      'Check a link',
      'Add a table in between',
      'Choose a key',
      'Link every table',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'a new diagram',
      [],
      'Add a column',
      'Which table do you want to start with? Add its first column.',
      'Add a column',
      'columns',
    ],
    [
      'a column without a table',
      [ORDER_ID, CUSTOMER_ID, ['  ', 'email']],
      'Name every table',
      'Column 3 has no table. Which one is it in?',
      'Go to column 3',
      { row: 'c3', part: 'table' },
    ],
    [
      'a column without a name',
      [ORDER_ID, linkTo(''), ['orders', '  ']],
      'Name every column',
      'Column 3 has no name. What is it called in "orders"?',
      'Go to column 3',
      { row: 'c3', part: 'name' },
    ],
    [
      'the same column twice',
      [
        CUSTOMER_ID,
        ORDER_ID,
        ['orders', 'status'],
        ['customers', 'status'],
        ['orders', 'status'],
      ],
      'Remove a duplicate column',
      'Column 5, "status" in "orders", is the same as column 3. Delete one of them.',
      'Go to column 5',
      { row: 'c5' },
    ],
    [
      'AC-21: 34 tables',
      tables(34),
      'Make it smaller',
      'There are 34 tables, and more than 30 are hard to read in one picture. Split them into two or more diagrams.',
      'Go to column 31',
      { row: 'c31' },
    ],
    [
      'AC-12: a link to a table that is not there',
      [ORDER_ID, linkTo('customers')],
      'Add the missing table',
      `"customer_id" in "orders" links to "customers", and that table isn't in the list. Add it, or say why it's fine.`,
      'Add "customers"',
      { add: 'columns', parts: { table: 'customers', key: 'key' } },
    ],
    [
      'AC-16: a link to a column that is not there',
      [ORDER_ID, linkTo('customers.id'), CUSTOMER_ID],
      'Check a link',
      `"customer_id" in "orders" links to "id" in "customers", and that table has no such column. Check the name, or say why it's fine.`,
      'Go to column 2',
      { row: 'c2', part: 'to' },
    ],
    [
      'AC-14: a link that is many to many',
      [
        ['tags', 'tag', KEY],
        ['products', 'product_id', KEY],
        ['products', 'tag', { to: 'tags', link: 'both' }],
      ],
      'Add a table in between',
      `"tag" in "products" has a many to many link to "tags". That needs a table in between, with a row for each pair. Add one, or say why it's fine.`,
      'Go to column 3',
      { row: 'c3' },
    ],
    [
      'AC-13: a table without a key',
      [ORDER_ID, ['visits', 'page'], ['visits', 'order', { to: 'orders' }]],
      'Choose a key',
      `"visits" has no key. Which column is different in every row? Choose "Key" for it, or fill in "Why it's fine" at column 2.`,
      'Go to column 2',
      { row: 'c2', part: 'key' },
    ],
    [
      'AC-15: a table without any link',
      [
        ORDER_ID,
        linkTo('customers'),
        CUSTOMER_ID,
        ['settings', 'name', KEY],
        ['settings', 'value'],
      ],
      'Link every table',
      `"settings" links to nothing, and nothing links to it. Does one of its columns point to another table, or does another table point to it? Fill in "Links to", or fill in "Why it's fine" at column 4.`,
      'Go to column 4',
      { row: 'c4', part: 'to' },
    ],
  ])('%s', (_, columns, status, message, action, goTo) => {
    expect(statusOf(columns)).toBe(status);
    const step = nextStep(diagramOf(columns));
    expect(step).toMatchObject({ message, action });
    // For some the spec doesn't say which field of the row.
    if (typeof goTo === 'string') expect(step.goTo).toBe(goTo);
    else expect(step.goTo).toMatchObject(goTo);
  });

  test('AC-18: with everything in order it is ready, without a callout', () => {
    expect(sheet.status(SHOP)).toBe('Ready');
    expect(nextStep(SHOP)).toBeNull();
  });

  test.each([
    [
      'a table before a name',
      [
        ['orders', ''],
        ['', 'x'],
      ],
      'Name every table',
    ],
    [
      'a name before a duplicate',
      [ORDER_ID, ORDER_ID, ['orders', '']],
      'Name every column',
    ],
    [
      'a duplicate before too many tables',
      [...tables(31), ['t1', 'id']],
      'Remove a duplicate column',
    ],
    [
      'too many tables before a missing one',
      [...tables(31), ['t1', 'x', { to: 'gone' }]],
      'Make it smaller',
    ],
    [
      'a missing table before a missing column',
      [
        CUSTOMER_ID,
        ORDER_ID,
        linkTo('customers.nope'),
        ['orders', 'shop', { to: 'shops' }],
      ],
      'Add the missing table',
    ],
    [
      'a missing column before many to many',
      [
        CUSTOMER_ID,
        ORDER_ID,
        ['orders', 'tag', { to: 'customers', link: 'both' }],
        linkTo('customers.nope'),
      ],
      'Check a link',
    ],
    [
      'many to many before a key',
      [
        ['visits', 'page'],
        CUSTOMER_ID,
        ORDER_ID,
        linkTo('customers', { link: 'both' }),
      ],
      'Add a table in between',
    ],
    ['a key before a link', [ORDER_ID, ['visits', 'page']], 'Choose a key'],
  ])('the order of the rules: %s', (_, columns, status) => {
    expect(statusOf(columns)).toBe(status);
  });

  test('a name is cut at 60 characters', () => {
    const quoted = (length) =>
      messageOf([['x'.repeat(length), 'page']]).split('"')[1];
    expect(quoted(60)).toBe('x'.repeat(60));
    expect(quoted(61)).toBe(`${'x'.repeat(60)}...`);
  });

  test('AC-12: the button gives the whole name of a long table', () => {
    const name = 'x'.repeat(100);
    expect(nextStep(diagramOf([ORDER_ID, linkTo(name)])).goTo.parts.table).toBe(
      name,
    );
  });
});

describe('AC-17: letter case and spaces around a name never count', () => {
  test.each([
    [
      'two spellings of a table are one, so its key counts for both',
      [
        ['Orders', 'order_id', KEY],
        [' orders ', 'status'],
      ],
      'Ready',
    ],
    [
      'the same column in two spellings is there twice',
      [
        ['Orders', 'Status', KEY],
        ['orders', ' status '],
      ],
      'Remove a duplicate column',
    ],
    [
      'the same column in two tables is fine',
      [ORDER_ID, ['customers', 'order_id', { ...KEY, to: 'orders' }]],
      'Ready',
    ],
    [
      'a link finds a table and a column in another spelling',
      [ORDER_ID, linkTo(' CUSTOMERS.Customer_ID '), CUSTOMER_ID],
      'Ready',
    ],
    [
      'a link of only spaces is none',
      [ORDER_ID, linkTo('   ', { link: 'both' })],
      'Ready',
    ],
  ])('%s', (_, columns, status) => {
    expect(statusOf(columns)).toBe(status);
  });
});

describe('a reason closes what is flagged', () => {
  test.each([
    ['AC-12: a missing table', (why) => [ORDER_ID, linkTo('customers', why)]],
    [
      'AC-16: a missing column',
      (why) => [ORDER_ID, linkTo('customers.id', why), CUSTOMER_ID],
    ],
    [
      'AC-14: many to many',
      (why) => [
        ORDER_ID,
        linkTo('customers', { link: 'both', ...why }),
        CUSTOMER_ID,
      ],
    ],
    [
      'AC-13: no key, at the first column',
      (why) => [
        ['visits', 'page', why],
        ['visits', 'day'],
      ],
    ],
    [
      'AC-15: no link, at the first column',
      (why) => [
        ORDER_ID,
        linkTo('customers'),
        CUSTOMER_ID,
        ['log', 'id', { ...KEY, ...why }],
      ],
    ],
  ])('%s', (_, columns) => {
    expect(statusOf(columns({ why: 'Only a log' }))).toBe('Ready');
    expect(statusOf(columns({ why: '  ' }))).not.toBe('Ready');
  });

  test('AC-13: a reason at another column does not count for the table', () => {
    expect(
      statusOf([
        ['visits', 'page'],
        ['visits', 'day', { why: 'Only a log' }],
      ]),
    ).toBe('Choose a key');
  });

  test('AC-12: a reason counts for its own link, not for the next', () => {
    expect(
      messageOf([
        ORDER_ID,
        linkTo('customers', { why: 'In another database' }),
        ['orders', 'payer_id', { to: 'customers' }],
      ]),
    ).toContain('"payer_id" in "orders" links to "customers"');
  });
});

describe('AC-13: a key', () => {
  test('can be any column of the table, and more than one', () => {
    expect(
      statusOf([
        ['visits', 'page'],
        ['visits', 'day', KEY],
        ['visits', 'hour', KEY],
      ]),
    ).toBe('Ready');
  });
});

describe('AC-15: a table that links to nothing', () => {
  test.each([
    ['one table is not asked', [ORDER_ID], 'Ready'],
    ['two tables without a link', [ORDER_ID, CUSTOMER_ID], 'Link every table'],
    [
      'one link is enough for both ends',
      [ORDER_ID, linkTo('customers'), CUSTOMER_ID],
      'Ready',
    ],
    [
      'a link to its own table does not count',
      [
        ORDER_ID,
        linkTo('customers'),
        CUSTOMER_ID,
        ['employees', 'id', KEY],
        ['employees', 'manager_id', { to: 'employees' }],
      ],
      'Link every table',
    ],
    [
      'one table with a link to itself',
      [
        ['employees', 'id', KEY],
        ['employees', 'manager_id', { to: 'employees.id' }],
      ],
      'Ready',
    ],
  ])('%s', (_, columns, status) => {
    expect(statusOf(columns)).toBe(status);
  });
});

describe('AC-21: 30 tables', () => {
  // Each links to the one before it.
  const chain = (number) =>
    tables(number).map(([table, name, parts], index) => [
      table,
      name,
      index ? { ...parts, to: `t${index}` } : parts,
    ]);

  test('30 are fine, and 31 are not', () => {
    expect(statusOf(chain(30))).toBe('Ready');
    expect(statusOf(chain(31))).toBe('Make it smaller');
  });

  test('one that is not in the list counts too, and once', () => {
    const gone = { to: 'gone', why: 'In another database' };
    const more = [
      ['t1', 'a', gone],
      ['t2', 'b', gone],
    ];
    expect(statusOf([...chain(29), ...more])).toBe('Ready');
    expect(statusOf([...chain(30), ...more])).toBe('Make it smaller');
    expect(messageOf([...chain(30), ...more])).toContain(
      'There are 31 tables,',
    );
  });
});

describe('R4: the counts', () => {
  test('AC-11: the tables, the columns and the links', () => {
    expect(
      counts(SHOP).map(({ count, words }) => [count, `${count} ${words}`]),
    ).toEqual([
      [4, '4 tables'],
      [8, '8 columns'],
      [3, '3 links'],
    ]);
  });

  test.each([
    ['nothing', [], ['0 tables', '0 columns', '0 links']],
    [
      'one of each, with a table that is not in the list',
      [linkTo('customers')],
      ['1 table', '1 column', '1 link'],
    ],
    [
      'two spellings of one table',
      [
        ['Orders', 'a'],
        ['orders ', 'b'],
      ],
      ['1 table', '2 columns', '0 links'],
    ],
  ])('%s', (_, columns, words) => {
    expect(wordsOf(columns)).toEqual(words);
  });
});

test('a missing table with a name that is too long goes to its link', () => {
  const name = 'a'.repeat(101);
  const { action, goTo } = nextStep(
    diagramOf([['orders', 'id', { key: 'key', to: name }]]),
  );
  expect(action).toBe('Go to column 1');
  expect(goTo).toMatchObject({ part: 'to' });
});

test('with 30 tables, a link to one that is not there is asked first', () => {
  const tables = Array.from({ length: 30 }, (_, index) => [
    `t${index}`,
    'id',
    { key: 'key', to: index ? 't0' : 't1' },
  ]);
  const typo = (why) => diagramOf([...tables, ['t5', 'x', { to: 'zzz', why }]]);
  expect(sheet.status(typo(''))).toBe('Add the missing table');
  expect(sheet.status(typo('Another system'))).toBe('Make it smaller');
});

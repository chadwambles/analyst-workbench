import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { rowsOf } from './rows.js';

// columns: [[name, kind, other parts]]. Their ids are c1, c2.
const dataOf = (columns, fields = {}) => ({
  ...createItem(sheet, 'mine', '2027-06-01T09:00:00.000Z'),
  title: 'Customers',
  ...fields,
  columns: columns.map(([name, kind = '', parts = {}], index) =>
    newRow(sheet, 'columns', `c${index + 1}`, { name, kind, ...parts }),
  ),
});
const statusOf = (columns, fields) => sheet.status(dataOf(columns, fields));

const KINDS = {
  count: 'Counts up',
  first: 'First name',
  last: 'Last name',
  full: 'Full name',
  email: 'Email address',
  phone: 'Phone number',
  company: 'Company',
  street: 'Street and number',
  city: 'City',
  zip: 'ZIP code',
  country: 'Country',
  whole: 'Whole number',
  amount: 'Amount',
  date: 'Date',
  time: 'Date and time',
  yesno: 'Yes or no',
  list: 'One from a list',
  text: 'Sentence',
};

test('the sheet has the names, limits and first values of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'sets',
    item: 'data set',
    items: 'data sets',
    untitled: 'Untitled data set',
    column: 'data set',
    ready: 'Ready',
    fields: {
      table: { name: 'table', limit: 100 },
      rows: { name: 'rows', limit: 6, start: '20' },
      variant: { name: 'version', limit: 7, start: '1' },
      awkward: {
        name: 'awkward rows',
        choices: { yes: 'Mix them in', no: 'Leave them out' },
        start: 'yes',
      },
      whyNone: { name: "why you're leaving them out", limit: 200 },
      database: {
        name: 'database',
        choices: {
          postgresql: 'PostgreSQL',
          sqlserver: 'SQL Server',
          mysql: 'MySQL',
        },
        start: 'postgresql',
      },
      script: {
        name: 'script',
        choices: { rows: 'Only add the rows', table: 'Create the table first' },
        start: 'rows',
      },
    },
    tables: {
      columns: {
        item: 'column',
        items: 'columns',
        limit: 50,
        parts: {
          name: { name: 'column', limit: 100 },
          kind: { name: 'what is in it', choices: KINDS },
          low: { name: 'lowest', limit: 20 },
          high: { name: 'highest', limit: 20 },
          most: { name: 'longest', limit: 5 },
          rule: {
            name: 'rule',
            choices: {
              filled: 'Always filled',
              empty: 'Can be empty',
              unique: 'Never the same twice',
            },
            start: 'filled',
          },
          list: { name: 'choices', limit: 500 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['columns']);
  expect(sheet.tables.columns.parts.kind.choices).toEqual(KINDS);
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add a column',
      'Name every column',
      'Remove a duplicate column',
      'Say what is in each column',
      'Fill in the choices',
      'Set the limits',
      'Say how many rows',
      'Make room for every row',
      'Mix in the awkward rows',
      'Ready',
    ].sort(),
  );
});

describe('R1: the status', () => {
  const NAMELESS = [' ', 'yesno'];
  const TWICE = [
    ['city', 'city'],
    [' CITY ', 'city'],
  ];
  const NO_KIND = ['plan'];
  const NO_CHOICES = ['status', 'list'];
  const NO_LIMITS = ['age', 'whole'];
  // Yes or no has 2 values, and there are 20 rows.
  const NO_ROOM = ['paid', 'yesno', { rule: 'unique' }];
  const FINE = ['paid', 'yesno'];
  const BAD = { rows: '0', awkward: 'no' };

  // Each has every problem that comes after it as well.
  test.each([
    ['Add a column', [], BAD],
    [
      'Name every column',
      [NO_ROOM, NO_LIMITS, NO_CHOICES, NO_KIND, ...TWICE, NAMELESS],
      BAD,
    ],
    [
      'Remove a duplicate column',
      [NO_ROOM, NO_LIMITS, NO_CHOICES, NO_KIND, ...TWICE],
      BAD,
    ],
    [
      'Say what is in each column',
      [NO_ROOM, NO_LIMITS, NO_CHOICES, NO_KIND],
      BAD,
    ],
    ['Fill in the choices', [NO_ROOM, NO_LIMITS, NO_CHOICES], BAD],
    ['Set the limits', [NO_ROOM, NO_LIMITS], BAD],
    ['Say how many rows', [NO_ROOM], BAD],
    ['Make room for every row', [NO_ROOM], { awkward: 'no' }],
    ['Mix in the awkward rows', [FINE], { awkward: 'no' }],
    ['Ready', [FINE], {}],
  ])('"%s" comes before what is under it', (status, columns, fields) => {
    expect(statusOf(columns, fields)).toBe(status);
  });

  test.each([
    ['', 'Mix in the awkward rows'],
    ['   ', 'Mix in the awkward rows'],
    ['It is a speed test', 'Ready'],
  ])('AC-26: left out with the reason %j', (whyNone, status) => {
    expect(statusOf([FINE], { awkward: 'no', whyNone })).toBe(status);
  });

  test.each([
    ['', 'Fill in the choices'],
    ['  ', 'Fill in the choices'],
    [' , ,,', 'Fill in the choices'],
    ['open', 'Ready'],
    [',open,', 'Ready'],
  ])('AC-14: the choices %j', (list, status) => {
    expect(statusOf([['status', 'list', { list }]])).toBe(status);
  });

  test.each([
    ['1', 'Ready'],
    ['10000', 'Ready'],
    ['0', 'Say how many rows'],
    ['10001', 'Say how many rows'],
    ['', 'Say how many rows'],
    ['  ', 'Say how many rows'],
    ['-1', 'Say how many rows'],
    ['1.5', 'Say how many rows'],
    ['many', 'Say how many rows'],
  ])('AC-20: %j rows', (rows, status) => {
    expect(statusOf([FINE], { rows })).toBe(status);
  });

  test.each([
    ['1', 'Ready'],
    ['999999', 'Ready'],
    ['0', 'Say how many rows'],
    ['1000000', 'Say how many rows'],
    ['', 'Say how many rows'],
    ['1.5', 'Say how many rows'],
    ['two', 'Say how many rows'],
  ])('R1: version %j', (variant, status) => {
    expect(statusOf([FINE], { variant })).toBe(status);
  });
});

describe('R9: the limits', () => {
  test.each([
    ['a minus', 'whole', { low: '-5', high: '5' }],
    ['the same twice', 'whole', { low: '5', high: '5' }],
    ['zero', 'whole', { low: '0', high: '0' }],
    ['commas', 'whole', { low: '1,000', high: '1,000,000' }],
    ['12 digits', 'whole', { low: '-999999999999', high: '999999999999' }],
    ['no decimals', 'amount', { low: '1', high: '2' }],
    ['one decimal', 'amount', { low: '0.5', high: '0.6' }],
    ['a comma and decimals', 'amount', { low: '-0.01', high: '1,000.50' }],
    [
      'the first and last date',
      'date',
      { low: '1000-01-01', high: '9999-12-31' },
    ],
    ['February 29', 'date', { low: '2028-02-29', high: '2028-02-29' }],
    ['February 29, 2000', 'date', { low: '2000-02-29', high: '2027-01-01' }],
    ['two days', 'time', { low: '2027-05-20', high: '2027-05-21' }],
    ['no first number', 'count', {}],
    ['a first number', 'count', { low: '1,000' }],
    ['no longest', 'text', {}],
    ['the lowest longest', 'city', { most: '1' }],
    ['the highest longest', 'text', { most: '1000' }],
    ['the lowest longest email', 'email', { most: '16' }],
    ['the highest longest email', 'email', { most: '254' }],
    ['numbers that do not count here', 'yesno', { low: 'x', most: 'x' }],
    ['a longest for a number', 'whole', { low: '1', high: '2', most: 'x' }],
    ['a longest for a phone number', 'phone', { most: '5' }],
    ['a highest for a counter', 'count', { high: 'x' }],
  ])('%s can be used', (_, kind, parts) => {
    expect(statusOf([['age', kind, parts]])).toBe('Ready');
  });

  const ASK =
    'What are the lowest and highest values "age" can have? Bugs hide at the edges, so each gets its own row.';
  const WHOLE =
    '"age" needs whole numbers for its lowest and highest, such as 18 and 120.';
  const AMOUNT =
    '"age" needs numbers with up to two decimals for its lowest and highest, such as 0.50 and 999.99.';
  const DATE =
    '"age" needs dates such as 2027-05-20 for its lowest and highest.';
  const HIGHER =
    'The lowest value for "age" is higher than the highest. Change one of them.';
  const EMAIL =
    '"Longest" for "age" needs to be a whole number from 16 to 254.';
  const LONGEST =
    '"Longest" for "age" needs to be a whole number from 1 to 1,000.';

  test.each([
    ['AC-12', 'whole', {}, ASK],
    ['AC-12', 'whole', { low: '18' }, ASK],
    ['AC-12', 'whole', { low: '  ', high: '120' }, ASK],
    ['AC-12', 'amount', { high: '1' }, ASK],
    ['AC-12', 'date', { low: '2027-05-20' }, ASK],
    ['AC-12', 'time', {}, ASK],
    ['R9', 'whole', { low: '1.5', high: '20' }, WHOLE],
    ['R9', 'whole', { low: '1,00', high: '200' }, WHOLE],
    ['R9', 'whole', { low: '1', high: '1000000000000' }, WHOLE],
    ['R9', 'whole', { low: 'one', high: '20' }, WHOLE],
    ['R9', 'amount', { low: '0.505', high: '20' }, AMOUNT],
    ['R9', 'amount', { low: '0', high: '$20' }, AMOUNT],
    ['AC-13', 'date', { low: '2027-02-29', high: '2027-03-01' }, DATE],
    ['AC-13', 'date', { low: '1900-02-29', high: '2027-03-01' }, DATE],
    ['AC-13', 'date', { low: '2027-04-01', high: '2027-04-31' }, DATE],
    ['AC-13', 'date', { low: '2027-01-01', high: '2027-13-01' }, DATE],
    ['AC-13', 'date', { low: '05/20/2027', high: '2027-06-01' }, DATE],
    ['AC-13', 'date', { low: '0999-12-31', high: '2027-06-01' }, DATE],
    ['AC-13', 'time', { low: '2027-02-29', high: '2027-03-01' }, DATE],
    ['AC-13', 'whole', { low: '121', high: '120' }, HIGHER],
    ['AC-13', 'whole', { low: '1,000', high: '999' }, HIGHER],
    ['AC-13', 'whole', { low: '-5', high: '-6' }, HIGHER],
    ['AC-13', 'amount', { low: '0.51', high: '0.5' }, HIGHER],
    ['AC-13', 'date', { low: '2027-05-21', high: '2027-05-20' }, HIGHER],
    ['AC-13', 'time', { low: '2027-05-21', high: '2027-05-20' }, HIGHER],
    ['R9', 'email', { most: '15' }, EMAIL],
    ['R9', 'email', { most: '255' }, EMAIL],
    ['R9', 'email', { most: 'long' }, EMAIL],
    ['R9', 'city', { most: '0' }, LONGEST],
    ['R9', 'city', { most: '1001' }, LONGEST],
    ['R9', 'city', { most: '1.5' }, LONGEST],
  ])('%s: %s with %j is a problem', (_, kind, parts, message) => {
    const item = dataOf([
      ['paid', 'yesno'],
      ['age', kind, parts],
    ]);
    expect(sheet.status(item)).toBe('Set the limits');
    expect(nextStep(item)).toMatchObject({
      message,
      action: 'Go to column 2',
      goTo: { row: 'c2' },
    });
  });

  test.each(['one', '1.5'])('R9: a counter cannot start at %j', (low) => {
    expect(statusOf([['id', 'count', { low }]])).toBe('Set the limits');
  });
});

describe('R3: the callout', () => {
  const FINE = ['paid', 'yesno'];
  const long = (length) => 'x'.repeat(length);

  test('without columns it adds the first one', () => {
    expect(nextStep(dataOf([]))).toEqual({
      message: 'Which columns does the table have? Add the first one.',
      action: 'Add a column',
      goTo: 'columns',
    });
  });

  test.each([
    [
      'a column without a name, the first of two',
      [FINE, ['age', 'whole'], ['  ', 'city'], ['', 'city']],
      {},
      'Column 3 has no name. What is it called in the table?',
      'Go to column 3',
      { row: 'c3', part: 'name' },
    ],
    [
      'a name that is there twice',
      [FINE, ['City', 'city'], ['age', 'whole'], ['city', 'city']],
      {},
      'Column 4, "city", is the same as column 2. Delete one of them.',
      'Go to column 4',
      { row: 'c4', part: 'name' },
    ],
    [
      'AC-11: a column without a kind',
      [FINE, ['city']],
      {},
      'What is in "city"? Choose what fits best.',
      'Go to column 2',
      { row: 'c2', part: 'kind' },
    ],
    [
      'a name of 60 characters',
      [[long(60)]],
      {},
      `What is in "${long(60)}"? Choose what fits best.`,
      'Go to column 1',
      { row: 'c1', part: 'kind' },
    ],
    [
      'a name of 61 characters',
      [[long(61)]],
      {},
      `What is in "${long(60)}..."? Choose what fits best.`,
      'Go to column 1',
      { row: 'c1', part: 'kind' },
    ],
    [
      'AC-14: a list without choices',
      [FINE, ['status', 'list', { list: ' , ' }]],
      {},
      'What can "status" be? Write the choices with commas between them, such as: open, paid, canceled.',
      'Go to column 2',
      { row: 'c2', part: 'list' },
    ],
    [
      'AC-20: no rows',
      [FINE],
      { rows: '0' },
      'How many rows do you need? It can be any number from 1 to 10,000.',
      'Go to "Rows"',
      { part: 'rows' },
    ],
    [
      'a version that cannot be used',
      [FINE],
      { variant: '0' },
      'The version needs to be a whole number from 1 to 999,999. Each number gives different rows.',
      'Go to "Version"',
      { part: 'variant' },
    ],
    [
      // A sentence has 6 (longest, shortest, accents, quotes, alphabet, line)
      // and a number 2 (lowest, highest). 6 + 2 = 8.
      'AC-27: more awkward rows than rows',
      [
        ['note', 'text'],
        ['age', 'whole', { low: '18', high: '120' }],
      ],
      { rows: '5' },
      'There are 8 awkward rows, but you asked for only 5. Ask for at least 8.',
      'Go to "Rows"',
      { part: 'rows' },
    ],
    [
      'AC-26: left out without a reason',
      [FINE],
      { awkward: 'no' },
      "Neat rows hide bugs. Mix in the awkward ones, or say why this test doesn't need them.",
      'Go to "Why you\'re leaving them out"',
      { part: 'whyNone' },
    ],
  ])('%s', (_, columns, fields, message, action, goTo) => {
    expect(nextStep(dataOf(columns, fields))).toEqual({
      message,
      action,
      goTo,
    });
  });

  test.each([
    ['status', 'list', { list: 'open, paid, canceled' }, '20', 3],
    ['status', 'list', { list: 'open,, open , paid' }, '3', 2],
    ['age', 'whole', { low: '1', high: '19' }, '20', 19],
    ['day', 'date', { low: '2028-02-28', high: '2028-03-01' }, '4', 3],
  ])(
    'AC-15: %s, as %s with %j, has no room for %s rows',
    (name, kind, parts, rows, values) => {
      const item = dataOf([FINE, [name, kind, { ...parts, rule: 'unique' }]], {
        rows,
        // Only the number of values counts here.
        awkward: 'no',
        whyNone: 'A small test',
      });
      expect(sheet.status(item)).toBe('Make room for every row');
      expect(nextStep(item)).toMatchObject({
        message: `"${name}" is never the same twice, but it has only ${values} values, and you asked for ${rows} rows. Allow more values, or ask for fewer rows.`,
        action: 'Go to column 2',
        goTo: { row: 'c2' },
      });
    },
  );

  test('AC-15: as many values as rows is enough', () => {
    const list = { list: 'open, paid, canceled', rule: 'unique' };
    expect(statusOf([['status', 'list', list]], { rows: '3' })).toBe('Ready');
    expect(statusOf([['status', 'list', list]], { rows: '4' })).toBe(
      'Make room for every row',
    );
  });

  test('AC-27: as many rows as awkward ones is enough', () => {
    const columns = [['note', 'text']];
    expect(statusOf(columns, { rows: '6' })).toBe('Ready');
    expect(statusOf(columns, { rows: '5' })).toBe('Make room for every row');
  });

  test('AC-33: a ready data set has none', () => {
    expect(nextStep(dataOf([FINE]))).toBeNull();
  });
});

test.each([
  ['nothing', [], {}, ['0 columns', '20 rows', '0 awkward']],
  [
    'one',
    [['paid', 'yesno']],
    { rows: '1' },
    ['1 column', '1 row', '0 awkward'],
  ],
  [
    'a sentence and a yes or no',
    [
      ['note', 'text'],
      ['paid', 'yesno'],
    ],
    {},
    ['2 columns', '20 rows', '6 awkward'],
  ],
  [
    'awkward rows that are left out',
    [['note', 'text']],
    { awkward: 'no' },
    ['1 column', '20 rows', '0 awkward'],
  ],
  [
    'rows that cannot be used',
    [['note', 'text']],
    { rows: '0' },
    ['1 column', '0 rows', '0 awkward'],
  ],
  [
    'rows that cannot be made',
    [['note', 'text']],
    { rows: '5' },
    ['1 column', '5 rows', '0 awkward'],
  ],
])('R4: the counts of %s', (_, columns, fields, words) => {
  expect(
    counts(dataOf(columns, fields)).map((one) => `${one.count} ${one.words}`),
  ).toEqual(words);
});

describe('names that a database cuts or refuses', () => {
  const LONG =
    'customer_contact_preference_for_marketing_messages_by_telephone_';
  const names = (...all) => all.map((name) => [name, 'city']);

  test('PostgreSQL keeps 63 characters, so two long names can be the same', () => {
    const columns = names(`${LONG}first`, `${LONG}second`);
    expect(statusOf(columns)).toBe('Remove a duplicate column');
    expect(nextStep(dataOf(columns)).message).toBe(
      'PostgreSQL only keeps the first 63 characters of a name, and columns 1 and 2 are the same up to there. Make one of them shorter.',
    );
    expect(statusOf(columns, { database: 'sqlserver' })).toBe('Ready');
  });

  test('MySQL takes 64 characters', () => {
    const mysql = { database: 'mysql' };
    expect(statusOf(names('a'.repeat(64)), mysql)).toBe('Ready');
    expect(statusOf(names('a'.repeat(65)), mysql)).toBe('Name every column');
    expect(nextStep(dataOf(names('a'.repeat(65)), mysql)).message).toBe(
      'The name of column 1 has 65 characters. MySQL takes 64 at most.',
    );
    expect(statusOf(names('a'.repeat(65)))).toBe('Ready');
  });

  test('a number can be typed with its comma', () => {
    expect(sheet.fields.variant.limit).toBe('999,999'.length);
    expect(sheet.tables.columns.parts.most.limit).toBe('1,000'.length);
  });
});

describe('where the callout goes, and what it says', () => {
  test.each([
    ['name', { most: '1001' }, 'most'],
    ['name', { most: '0' }, 'most'],
  ])('R9: a longest of a %s with %j goes to it', (name, parts, part) => {
    expect(nextStep(dataOf([[name, 'city', parts]])).goTo).toEqual({
      row: 'c1',
      part,
    });
  });

  test.each([
    ['nothing', {}],
    ['a lowest that is higher', { low: '2', high: '1' }],
    ['a word', { low: 'one', high: '2' }],
  ])('AC-12, AC-13: a number with %s goes to the lowest', (_, parts) => {
    expect(nextStep(dataOf([['age', 'whole', parts]])).goTo).toEqual({
      row: 'c1',
      part: 'low',
    });
  });

  test('AC-15: one value is not "1 values"', () => {
    const one = { list: 'open', rule: 'unique' };
    expect(nextStep(dataOf([['status', 'list', one]])).message).toBe(
      '"status" is never the same twice, but it has only 1 value, and you asked for 20 rows. Allow more values, or ask for fewer rows.',
    );
  });

  test('spaces around a name do not count for MySQL', () => {
    const mysql = { database: 'mysql' };
    const named = (length) => [[`  ${'a'.repeat(length)}  `, 'city']];
    expect(statusOf(named(64), mysql)).toBe('Ready');
    expect(nextStep(dataOf(named(65), mysql)).message).toBe(
      'The name of column 1 has 65 characters. MySQL takes 64 at most.',
    );
  });

  test.each([
    ['2027-05-20T00', 'Set the limits'],
    ['2027-05-201', 'Set the limits'],
    [' 2027-05-20 ', 'Ready'],
  ])('R9: with %j as the lowest date it says %s', (low, status) => {
    const parts = { low, high: '2027-06-01' };
    expect(statusOf([['day', 'date', parts]])).toBe(status);
  });
});

describe('R4: the number of awkward rows', () => {
  const awkwardIn = (kind, parts) => counts(dataOf([['a', kind, parts]]))[2];

  test('a counter is never empty, whatever its rule', () => {
    expect(awkwardIn('count', { rule: 'empty' }).count).toBe(0);
  });

  test.each([
    // Lowest and highest. February 29 is one of them already.
    ['2028-02-29', '2028-12-31', 'unique', 2],
    ['2028-01-01', '2028-02-29', 'unique', 2],
    // Lowest, highest and leap day.
    ['2028-01-01', '2028-12-31', 'unique', 3],
    ['2028-02-29', '2028-12-31', 'filled', 3],
  ])('from %s to %s, %s, there are %i', (low, high, rule, number) => {
    const found = awkwardIn('date', { low, high, rule });
    expect(found.count).toBe(number);
  });
});

describe('a value that would be there twice is in one awkward row', () => {
  const only = { low: '7', high: '7', rule: 'unique' };

  test('one possible value and one row is fine', () => {
    expect(statusOf([['number', 'whole', only]], { rows: '1' })).toBe('Ready');
    expect(counts(dataOf([['number', 'whole', only]]))[2].count).toBe(0);
  });

  test('the count is the number of rows that are made', () => {
    const data = dataOf([['town', 'city', { most: '1', rule: 'unique' }]], {
      rows: '3',
    });
    expect(counts(data)[2].count).toBe(rowsOf(data).awkward.length);
  });
});

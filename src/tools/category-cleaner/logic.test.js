import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { groupChosen, groupsOf, keepRest, lookupCsv } from './groups.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { countValues, valuesOf, withColumn } from './spellings.js';
import {
  accept,
  acceptLetters,
  keepApart,
  looksLike,
  suggestionsOf,
} from './suggest.js';

// rows: [[spelling, count, group]]. Their ids are s1, s2.
const cleanupOf = (rows, fields = {}) => ({
  ...createItem(sheet, 'mine', '2027-06-01T09:00:00.000Z'),
  title: 'Cities',
  ...fields,
  spellings: rows.map(([spelling, count = '', group = ''], index) =>
    newRow(sheet, 'spellings', `s${index + 1}`, { spelling, count, group }),
  ),
});
const statusOf = (rows, fields) => sheet.status(cleanupOf(rows, fields));
const groupsIn = ({ spellings }) => spellings.map(({ group }) => group);

// The example under "Exports" in the spec.
const CITIES = [
  ['New York', '120', 'New York'],
  ['NY', '41', 'New York'],
  ['new york', '14', 'New York'],
  ['Boston', '88', 'Boston'],
  ['Bostn', '2', 'Boston'],
];
// Nothing looks like this one.
const OSLO = ['Oslo', '5', 'Oslo'];

test('the sheet has the names, limits and first values of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'cleanups',
    item: 'cleanup',
    items: 'cleanups',
    untitled: 'Untitled cleanup',
    column: 'cleanup',
    ready: 'Ready',
    fields: {
      table: { name: 'table', limit: 200 },
      column: { name: 'column', limit: 200 },
      database: {
        name: 'database',
        choices: {
          postgresql: 'PostgreSQL',
          sqlserver: 'SQL Server',
          mysql: 'MySQL',
        },
        start: 'postgresql',
      },
      twins: { name: 'why both names can stay', limit: 200 },
      file: { name: 'read from', limit: 400 },
    },
    tables: {
      spellings: {
        item: 'spelling',
        items: 'spellings',
        limit: 500,
        parts: {
          spelling: { name: 'spelling', limit: 200 },
          count: { name: 'how often', limit: 9 },
          group: { name: 'group', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['spellings']);
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add a column',
      'Fill in every spelling',
      'Remove a double spelling',
      'Look at a suggestion',
      'Put every spelling in a group',
      'Look at two group names',
      'Check the names for the SQL',
      'Ready',
    ].sort(),
  );
});

describe('R1: the status', () => {
  const EMPTY = ['  ', '1', 'Oslo'];
  const TWICE = [
    ['NY', '1', 'New York'],
    ['NY', '1', 'New York'],
  ];
  const ALIKE = [['Boston', '3'], ['boston']];
  const ALONE = ['Lima', '1'];
  const TWO_NAMES = [
    ['New York', '1', 'New York'],
    ['NYC', '1', 'new york'],
  ];
  const BAD = { table: 'shop..orders' };

  // Each has every problem that comes after it as well.
  test.each([
    ['Add a column', [], BAD],
    [
      'Fill in every spelling',
      [...TWO_NAMES, ALONE, ...ALIKE, ...TWICE, EMPTY],
      BAD,
    ],
    [
      'Remove a double spelling',
      [...TWO_NAMES, ALONE, ...ALIKE, ...TWICE],
      BAD,
    ],
    ['Look at a suggestion', [...TWO_NAMES, ALONE, ...ALIKE], BAD],
    ['Put every spelling in a group', [...TWO_NAMES, ALONE], BAD],
    ['Look at two group names', TWO_NAMES, BAD],
    ['Check the names for the SQL', CITIES, BAD],
    ['Ready', CITIES, {}],
  ])('"%s" comes before what is under it', (status, rows, fields) => {
    expect(statusOf(rows, fields)).toBe(status);
  });

  test('AC-29: another letter case is not a double spelling', () => {
    expect(
      statusOf([
        ['NY', '', 'New York'],
        ['ny', '', 'New York'],
      ]),
    ).toBe('Ready');
  });

  test('AC-27: a group of only spaces is no group', () => {
    expect(statusOf([['Oslo', '5', '  ']])).toBe(
      'Put every spelling in a group',
    );
  });

  test.each([
    ['new york', 'Look at two group names'],
    ['New-York', 'Look at two group names'],
    ['NewYork', 'Look at two group names'],
    ['N\u00e9w York', 'Look at two group names'],
    [' New York ', 'Ready'],
    // A typing mistake is not in this rule.
    ['New Yorkk', 'Ready'],
    ['New York City', 'Ready'],
  ])('AC-28: "New York" and "%s" give "%s"', (name, status) => {
    const rows = [
      ['New York', '', 'New York'],
      ['NYC', '', name],
    ];
    expect(statusOf(rows)).toBe(status);
    expect(statusOf(rows, { twins: '   ' })).toBe(status);
    expect(statusOf(rows, { twins: 'One is the state' })).toBe('Ready');
  });

  test.each([
    [{ table: 'shop.orders', column: 'city' }, 'Ready'],
    [{ table: '   ', column: '   ' }, 'Ready'],
    [{ table: 'a.b.c' }, 'Ready'],
    [{ table: 'a.b.c', database: 'mysql' }, 'Check the names for the SQL'],
    [{ table: 'a.b.c.d' }, 'Check the names for the SQL'],
    [{ column: '"a.b"' }, 'Ready'],
    [{ column: 'a.b' }, 'Check the names for the SQL'],
    [{ column: '"city' }, 'Check the names for the SQL'],
  ])('AC-35: with %j it is "%s"', (fields, status) => {
    expect(statusOf(CITIES, fields)).toBe(status);
  });
});

describe('R3: the callout', () => {
  test('a cleanup without spellings asks for a column', () => {
    expect(nextStep(cleanupOf([]))).toMatchObject({
      message:
        'Which column has many spellings of the same thing? Open a CSV file, or paste the column below. It stays on this device.',
      action: 'Open a CSV file',
    });
  });

  const long = (length) => 'x'.repeat(length);
  test.each([
    [
      'AC-29: an empty spelling',
      [OSLO, ['  ']],
      {},
      'Spelling 2 is empty. Fill it in, or delete it.',
      'Go to spelling 2',
      { row: 's2', part: 'spelling' },
    ],
    [
      'AC-29: a double spelling',
      [OSLO, ['ny', '', 'NY'], ['NY', '', 'NY'], ['ny', '', 'NY']],
      {},
      'Spelling 4, "ny", is the same as spelling 2. Delete one of them.',
      'Go to spelling 4',
      { row: 's4', part: 'spelling' },
    ],
    [
      'three that look alike',
      [['new york', '14'], ['New York', '120'], ['New-York']],
      {},
      '"New York" and 2 other spellings look like the same thing. Are they?',
      'Go to the suggestions',
      { part: 'suggestions' },
    ],
    [
      'two that look alike',
      [
        ['New York', '120'],
        ['new york', '14'],
      ],
      {},
      '"New York" and "new york" look like the same thing. Are they?',
      'Go to the suggestions',
      { part: 'suggestions' },
    ],
    [
      'AC-27: three in no group',
      [OSLO, ['NYC'], ['Lima'], ['Rome']],
      {},
      '3 spellings aren\'t in a group yet. The first is "NYC". Group it with others, or keep it as it is.',
      'Go to spelling 2',
      { row: 's2', part: 'group' },
    ],
    [
      'AC-27: one in no group',
      [OSLO, ['NYC']],
      {},
      '1 spelling isn\'t in a group yet: "NYC". Add it to a group, or keep it as it is.',
      'Go to spelling 2',
      { row: 's2', part: 'group' },
    ],
    [
      'a spelling of 60 characters',
      [[long(60)]],
      {},
      `1 spelling isn't in a group yet: "${long(60)}". Add it to a group, or keep it as it is.`,
      'Go to spelling 1',
      { row: 's1', part: 'group' },
    ],
    [
      'a spelling of 61 characters',
      [[long(61)]],
      {},
      `1 spelling isn't in a group yet: "${long(60)}...". Add it to a group, or keep it as it is.`,
      'Go to spelling 1',
      { row: 's1', part: 'group' },
    ],
    [
      'AC-28: two names that are almost the same',
      [['New York', '', 'New York'], OSLO, ['NYC', '', 'new york']],
      {},
      'Two groups have almost the same name: "New York" and "new york". Give them one name. If they are two things, say why under "Why both names can stay".',
      'Go to spelling 3',
      { row: 's3', part: 'group' },
    ],
    [
      'AC-35: a table with an empty part, before the column',
      [OSLO],
      { table: 'shop..orders', column: 'a.b' },
      '"shop..orders" can\'t be the name of a table: the name has an empty part. Fix it, or leave it empty.',
      'Go to "Table"',
      { part: 'table' },
    ],
    [
      'AC-35: a column with a period',
      [OSLO],
      { column: 'a.b' },
      '"a.b" can\'t be the name of a column: a column name with a period in it needs quotes around it. Fix it, or leave it empty.',
      'Go to "Column"',
      { part: 'column' },
    ],
  ])('%s', (_, rows, fields, message, action, goTo) => {
    expect(nextStep(cleanupOf(rows, fields))).toEqual({
      message,
      action,
      goTo,
    });
  });

  test('AC-36: a ready cleanup has none', () => {
    expect(nextStep(cleanupOf(CITIES))).toBeNull();
  });
});

test.each([
  [[], ['0 spellings', '0 groups', '0 in no group']],
  [[OSLO], ['1 spelling', '1 group', '0 in no group']],
  [
    [...CITIES, ['Lima'], ['Rome']],
    ['7 spellings', '2 groups', '2 in no group'],
  ],
])('R4: the counts of %j', (rows, words) => {
  expect(
    counts(cleanupOf(rows)).map((one) => `${one.count} ${one.words}`),
  ).toEqual(words);
});

describe('R8: counting the values of a column', () => {
  const pairs = (values) =>
    countValues(values).spellings.map(({ spelling, count }) => [
      spelling,
      count,
    ]);

  test.each([
    ['nothing', [], []],
    ['one', ['NY'], [['NY', 1]]],
    [
      'AC-14: spaces around it',
      ['NY', ' NY ', 'ny'],
      [
        ['NY', 2],
        ['ny', 1],
      ],
    ],
    [
      'AC-11: the most common first',
      ['Lima', 'Oslo', 'Oslo'],
      [
        ['Oslo', 2],
        ['Lima', 1],
      ],
    ],
    [
      'with the same count, the first one first',
      ['Rome', 'Lima', 'Lima', 'Rome', 'Oslo'],
      [
        ['Rome', 2],
        ['Lima', 2],
        ['Oslo', 1],
      ],
    ],
    [
      'a line break',
      ['New\nYork', 'New\r\nYork', 'New York'],
      [['New York', 3]],
    ],
    [
      'spaces, marks and accents inside it',
      ['New York', 'New-York', 'NewYork', 'N\u00e9w York'],
      [
        ['New York', 1],
        ['New-York', 1],
        ['NewYork', 1],
        ['N\u00e9w York', 1],
      ],
    ],
    [
      'signs and emoji',
      ['=1+1', '+3', '-5', '@home', '\u{1F680}', '-5'],
      [
        ['-5', 2],
        ['=1+1', 1],
        ['+3', 1],
        ['@home', 1],
        ['\u{1F680}', 1],
      ],
    ],
    [
      'words that JavaScript uses itself',
      ['constructor', '__proto__', 'constructor'],
      [
        ['constructor', 2],
        ['__proto__', 1],
      ],
    ],
  ])('%s', (_, values, expected) => {
    expect(pairs(values)).toEqual(expected);
  });

  test('it says how many rows and spellings there are', () => {
    expect(countValues(['NY', ' NY ', 'ny'])).toMatchObject({
      rows: 3,
      different: 2,
      empty: 0,
      long: 0,
    });
  });

  test('AC-15: empty cells and long values are left out, and counted', () => {
    const fits = 'x'.repeat(200);
    const values = ['', 'NY', '  ', '\n', `${fits}y`, fits, `  ${fits}  `];
    expect(countValues(values)).toMatchObject({
      different: 2,
      empty: 3,
      long: 1,
    });
    expect(pairs(values)).toEqual([
      [fits, 2],
      ['NY', 1],
    ]);
  });

  test('AC-15: of 501 the 500 most common are kept', () => {
    const names = Array.from({ length: 501 }, (_, i) => `Name ${i + 1}`);
    const all = countValues([...names, 'Name 501']);
    expect(all).toMatchObject({ rows: 502, different: 501 });
    expect(all.spellings).toHaveLength(500);
    expect(all.spellings[0]).toEqual({ spelling: 'Name 501', count: 2 });
    // Number 500 is the last of those that are there once.
    expect(all.spellings.at(-1).spelling).toBe('Name 499');

    const fits = countValues(names.slice(0, 500));
    expect(fits.different).toBe(500);
    expect(fits.spellings).toHaveLength(500);
  });
});

describe('R8: adding a column', () => {
  const NEW = createItem(sheet, 'mine', '');
  const add = (source, values, cleanup = NEW) => {
    let last = 0;
    return withColumn(cleanup, source, values, () => `n${(last += 1)}`);
  };
  const from = (heading, file = 'orders.csv') => ({ file, heading });

  test('AC-11: a file gives the spellings, the title and the column', () => {
    const next = add(from('city'), ['ny', 'NY', ' NY ']);
    expect(next).toMatchObject({
      title: 'city',
      column: 'city',
      table: '',
      file: 'Read from orders.csv, column city: 3 rows, 2 spellings.',
      spellings: [
        { spelling: 'NY', count: '2', group: '' },
        { spelling: 'ny', count: '1', group: '' },
      ],
    });
    expect(new Set(next.spellings.map(({ id }) => id)).size).toBe(2);
    expect(NEW.spellings).toEqual([]);
  });

  test('AC-12: pasted values fill in no title and no column', () => {
    expect(add(null, ['ny', 'NY', 'NY'])).toMatchObject({
      title: 'Untitled cleanup',
      column: '',
      file: 'Pasted: 3 rows, 2 spellings.',
      spellings: [
        { spelling: 'NY', count: '2', group: '' },
        { spelling: 'ny', count: '1', group: '' },
      ],
    });
  });

  test('a title of my own stays', () => {
    const mine = { ...NEW, title: 'Mine' };
    expect(add(from('city'), ['NY'], mine).title).toBe('Mine');
  });

  test.each([
    ['order city', '"order city"'],
    ['shop.city', '"shop.city"'],
    ['the "city"', '"the ""city"""'],
    ['2027', '"2027"'],
    ['ville_\u00e9t\u00e9', 'ville_\u00e9t\u00e9'],
  ])('R8: the heading %j is %s under "Column"', (heading, column) => {
    const next = add(from(heading), ['NY']);
    expect(next).toMatchObject({ title: heading, column });
    expect(sheet.status(next)).toBe('Put every spelling in a group');
  });

  test('R8: a long heading is cut in the title, and over 190 not used', () => {
    const long = (length) => 'x'.repeat(length);
    expect(add(from(long(80)), ['NY']).title).toBe(long(80));
    expect(add(from(long(81)), ['NY']).title).toBe(long(80));
    expect(add(from(long(190)), ['NY']).column).toBe(long(190));
    expect(add(from(long(191)), ['NY'])).toMatchObject({
      title: long(80),
      column: '',
    });
  });

  test('R8: the names in the line are cut at 60 characters', () => {
    const long = (length) => 'x'.repeat(length);
    expect(add(from(long(60), long(61)), ['NY']).file).toBe(
      `Read from ${long(60)}..., column ${long(60)}: 1 row, 1 spelling.`,
    );
    expect(add(from(long(61), long(60)), ['NY']).file).toBe(
      `Read from ${long(60)}, column ${long(60)}...: 1 row, 1 spelling.`,
    );
  });

  const many = Array.from({ length: 1204 }, (_, i) => `Name ${i + 1}`);
  test.each([
    [['NY', ''], '1 empty cell was left out.'],
    [['NY', '', ' ', '', '', ''], '5 empty cells were left out.'],
    [['NY', 'x'.repeat(201)], '1 value over 200 characters was left out.'],
    [
      ['NY', 'x'.repeat(201), 'y'.repeat(300)],
      '2 values over 200 characters were left out.',
    ],
    [
      many,
      "Only the 500 most common of 1,204 spellings are here. If this column isn't a list of categories, choose another one in a new cleanup.",
    ],
  ])('AC-15: what is left out is said, case %#', (values, words) => {
    expect(add(null, values).file).toContain(words);
    expect(add(from('city'), values).file).toContain(words);
  });

  test('AC-15: with 500 spellings nothing is said about more', () => {
    const { file, spellings } = add(null, many.slice(0, 500));
    expect(spellings).toHaveLength(500);
    expect(file).toBe('Pasted: 500 rows, 500 spellings.');
  });
});

describe('R9: when two spellings look alike', () => {
  test.each([
    ['New York', 'new york', 'letters'],
    ['New York', 'New-York', 'letters'],
    ['New York', 'NEWYORK', 'letters'],
    ['St. Louis', 'St Louis', 'letters'],
    ['Z\u00fcrich', 'zurich', 'letters'],
    // The same letter, as one character and as two.
    ['Caf\u00e9', 'Cafe\u0301', 'letters'],
    ['R&D', 'R and D', 'letters'],
    ['Area 5', 'area-5', 'letters'],
    [
      '\u041c\u043e\u0441\u043a\u0432\u0430',
      '\u043c\u043e\u0441\u043a\u0432\u0430',
      'letters',
    ],
    // Short ones can have the same letters too.
    ['NY', 'N.Y.', 'letters'],
    // Only marks are compared as they are.
    ['?', '!', null],
    ['-', '--', null],
    ['?', 'NY', null],
    // Two cities in Japan.
    ['\u6771\u4eac', '\u5927\u962a', null],
    ['NY', 'New York', null],

    // One is missing, added or different, or two are swapped.
    ['Boston', 'Bostn', 'typing'],
    ['Boston', 'Bostoon', 'typing'],
    ['Boston', 'Bosten', 'typing'],
    ['Boston', 'Bsoton', 'typing'],
    ['BOSTON', 'bostn', 'typing'],
    ['Boston', 'Basten', null],
    // These two are swapped, but not next to each other.
    ['Planet', 'Plenat', null],
    ['North Korea', 'South Korea', null],
    // 5 letters in both, and 4 in one.
    ['Paris', 'Pariz', 'typing'],
    ['Paris', 'Pars', null],
    ['Lima', 'Limo', null],

    // The digits have to be the same, in the same order.
    ['Order 1', 'Order 2', null],
    ['Order 12', 'Order 21', null],
    ['Order 1', 'Order 11', null],
    ['Order 12', 'Ordre 12', 'typing'],

    // The word that differs has 4 letters or more in both.
    ['Product A', 'Product B', null],
    ['Blue cat', 'Blue cot', null],
    ['East side', 'Eost side', 'typing'],
    ['New York', 'New Yrk', null],
    ['New York', 'New Yorkk', 'typing'],
    // That is not asked with another number of words.
    ['New York', 'Newyorkk', 'typing'],
  ])('AC-17, AC-18, AC-19: %j and %j: %s', (a, b, expected) => {
    expect(looksLike(a, b)).toBe(expected);
    expect(looksLike(b, a)).toBe(expected);
  });
});

describe('R9: the suggestions', () => {
  const isNew = true;
  test.each([
    ['nothing', [], []],
    ['one spelling', [['Boston', '3']], []],
    [
      'AC-17: three with the same letters, the most common first',
      [
        ['new york', '14'],
        ['New-York', '3'],
        ['New York', '120'],
      ],
      [{ group: 'New York', isNew, why: 'letters', ids: ['s3', 's1', 's2'] }],
    ],
    [
      'AC-18: a typing mistake',
      [
        ['Bostn', '2'],
        ['Boston', '88'],
      ],
      [{ group: 'Boston', isNew, why: 'typing', ids: ['s2', 's1'] }],
    ],
    [
      'one with the same letters and one with a mistake',
      [
        ['Boston', '88'],
        ['boston', '9'],
        ['Bostn', '2'],
      ],
      [{ group: 'Boston', isNew, why: 'typing', ids: ['s1', 's2', 's3'] }],
    ],
    [
      'AC-19: other products and numbers',
      [['Product A'], ['Product B'], ['Order 1'], ['Order 2']],
      [],
    ],
    [
      'no good number counts as 0, and then the table counts',
      [['new york'], ['NEW YORK', 'many'], ['New York', '1']],
      [{ group: 'New York', isNew, why: 'letters', ids: ['s3', 's1', 's2'] }],
    ],
    [
      'each looks like the first, and not only like the one before it',
      // Bastan is one mistake from Bostan, and two from Boston.
      [
        ['Boston', '10'],
        ['Bostan', '5'],
        ['Bastan', '2'],
      ],
      [{ group: 'Boston', isNew, why: 'typing', ids: ['s1', 's2'] }],
    ],
    [
      'the same letters in a later suggestion come before a mistake in the first',
      // "Yrk" is too short to be a mistake for "York". Without the space, "NewYrk" is
      // one mistake from "New York", and has the same letters as "New Yrk".
      [
        ['New York', '10'],
        ['New Yrk', '8'],
        ['NewYrk', '2'],
      ],
      [{ group: 'New Yrk', isNew, why: 'letters', ids: ['s2', 's3'] }],
    ],
    [
      'the one with the most rows of data together is first',
      // 10 + 1 = 11, and 8 + 7 = 15.
      [
        ['Boston', '10'],
        ['Madrid', '8'],
        ['madrid', '7'],
        ['boston', '1'],
      ],
      [
        { group: 'Madrid', isNew, why: 'letters', ids: ['s2', 's3'] },
        { group: 'Boston', isNew, why: 'letters', ids: ['s1', 's4'] },
      ],
    ],
    [
      'AC-22: a group with a spelling that has the same letters',
      [
        ['Boston', '88', 'Boston'],
        ['boston', '99'],
      ],
      [{ group: 'Boston', isNew: false, why: 'letters', ids: ['s2'] }],
    ],
    [
      'AC-22: a group with a name that has the same letters',
      [['NY', '41', 'New York'], ['new york']],
      [{ group: 'New York', isNew: false, why: 'letters', ids: ['s2'] }],
    ],
    [
      'the same letters in a later group come before a mistake in the first',
      [
        ['Bostan', '1', 'Bostan'],
        ['BOSTON', '1', 'Massachusetts'],
        ['Boston', '1'],
      ],
      [{ group: 'Massachusetts', isNew: false, why: 'letters', ids: ['s3'] }],
    ],
    [
      'a group that is there comes before a new one',
      [
        ['Bostan', '1', 'Bostan'],
        ['Boston', '10'],
        ['boston', '5'],
      ],
      [{ group: 'Bostan', isNew: false, why: 'typing', ids: ['s2', 's3'] }],
    ],
    ['spellings that all have a group', CITIES, []],
  ])('%s', (_, rows, expected) => {
    expect(suggestionsOf(cleanupOf(rows))).toEqual(expected);
  });
});

describe('R10: answering a suggestion', () => {
  const ROWS = [
    ['New York', '120'],
    ['new york', '14'],
    ['Boston', '88'],
    ['boston', '3'],
    ['Madrid', '9'],
    ['Madrd', '1'],
  ];
  const all = cleanupOf(ROWS);
  // 134 rows, then 91, then 10.
  const [york, , madrid] = suggestionsOf(all);

  test('AC-20: nothing has a group before an answer', () => {
    expect(groupsIn(all)).toEqual(['', '', '', '', '', '']);
  });

  test('AC-17: "Group as" puts all of them in one group, and no others', () => {
    const next = accept(all, york);
    expect(groupsIn(next)).toEqual(['New York', 'New York', '', '', '', '']);
    expect(suggestionsOf(next).map(({ group }) => group)).toEqual([
      'Boston',
      'Madrid',
    ]);
    expect(groupsIn(all)).toEqual(['', '', '', '', '', '']);
  });

  test('AC-22: one for a group that is there is added to it', () => {
    const cleanup = cleanupOf([
      ['Boston', '88', 'Massachusetts'],
      ['boston', '3'],
    ]);
    const [one] = suggestionsOf(cleanup);
    expect(groupsIn(accept(cleanup, one))).toEqual([
      'Massachusetts',
      'Massachusetts',
    ]);
  });

  test('AC-21: "Keep apart" gives each its own group, for good', () => {
    const next = keepApart(all, madrid);
    expect(groupsIn(next)).toEqual(['', '', '', '', 'Madrid', 'Madrd']);
    expect(suggestionsOf(next).map(({ group }) => group)).toEqual([
      'New York',
      'Boston',
    ]);
  });

  test('AC-21: kept apart, the same letters are not asked about again', () => {
    const cleanup = cleanupOf(ROWS.slice(0, 2));
    const next = keepApart(cleanup, suggestionsOf(cleanup)[0]);
    expect(suggestionsOf(next)).toEqual([]);
    expect(sheet.status(next)).toBe('Ready');
  });

  test('AC-23: all with the same letters at once, and no typing mistakes', () => {
    const next = acceptLetters(all);
    expect(groupsIn(next)).toEqual([
      'New York',
      'New York',
      'Boston',
      'Boston',
      '',
      '',
    ]);
    expect(suggestionsOf(next)).toEqual([madrid]);
  });

  test('R11: the name of a group is cut at 200 characters', () => {
    const cleanup = cleanupOf([['x'.repeat(200), '2'], ['X'.repeat(200)]]);
    const name = 'x'.repeat(200);
    expect(groupsIn(accept(cleanup, suggestionsOf(cleanup)[0]))).toEqual([
      name,
      name,
    ]);
  });
});

describe('R11: grouping by hand', () => {
  const ROWS = [['NY', '41'], ['New York', '120'], ['Oslo']];

  test.each([
    ['AC-24: without a name, the most common one', '', 'New York'],
    ['AC-24: with only spaces', '   ', 'New York'],
    ['AC-25: with a name', 'Big Apple', 'Big Apple'],
    ['200 characters', 'x'.repeat(200), 'x'.repeat(200)],
    ['201 characters', 'x'.repeat(201), 'x'.repeat(200)],
  ])('%s', (_, name, group) => {
    const next = groupChosen(cleanupOf(ROWS), ['s1', 's2'], name);
    expect(groupsIn(next)).toEqual([group, group, '']);
  });

  test('AC-26: the rest each get their own group', () => {
    const next = keepRest(cleanupOf([...CITIES, ['Oslo'], ['Lima', '3']]));
    expect(groupsIn(next)).toEqual([
      'New York',
      'New York',
      'New York',
      'Boston',
      'Boston',
      'Oslo',
      'Lima',
    ]);
    expect(sheet.status(next)).toBe('Ready');
  });
});

describe('R12: the groups and the lookup table', () => {
  test.each([
    ['no spellings', [], []],
    [
      'none with a group',
      [
        ['Oslo', '5'],
        ['Lima', '1', '  '],
      ],
      [],
    ],
    [
      'AC-30: the most rows of data first, and the order of the table inside',
      // 88 + 2 = 90, and 41 + 120 + 14 = 175.
      [
        ['Boston', '88', 'Boston'],
        ['NY', '41', 'New York'],
        ['Bostn', '2', 'Boston'],
        ['New York', '120', 'New York'],
        ['new york', '14', 'New York'],
        ['Lima', '500'],
      ],
      [
        {
          name: 'New York',
          spellings: ['NY', 'New York', 'new york'],
          count: 175,
        },
        { name: 'Boston', spellings: ['Boston', 'Bostn'], count: 90 },
      ],
    ],
    [
      'a group without a good number has none, and others add up what there is',
      [
        ['Oslo', '5', 'Oslo'],
        ['oslo', 'many', 'Oslo'],
        ['Lima', '', 'Lima'],
      ],
      [
        { name: 'Oslo', spellings: ['Oslo', 'oslo'], count: 5 },
        { name: 'Lima', spellings: ['Lima'], count: null },
      ],
    ],
    [
      'R7: spaces around a name do not count, and letter case does',
      [
        ['NY', '3', 'New York'],
        ['NYC', '2', ' New York '],
        ['ny', '1', 'new york'],
      ],
      [
        { name: 'New York', spellings: ['NY', 'NYC'], count: 5 },
        { name: 'new york', spellings: ['ny'], count: 1 },
      ],
    ],
  ])('%s', (_, rows, expected) => {
    expect(groupsOf(cleanupOf(rows))).toEqual(expected);
  });

  test('AC-31: the file has a row for each spelling with a group', () => {
    const text = lookupCsv(
      cleanupOf([
        ['NY', '41', 'New York'],
        ['Oslo', '5'],
        ['=1+1', '1', '@home'],
        ['Paris, "France"', '1', 'Paris'],
        ['Z\u00fcrich', '1', 'Z\u00fcrich'],
      ]),
    );
    expect(text.replace(/^\uFEFF/, '').split('\r\n')).toEqual([
      'spelling,group',
      'NY,New York',
      "'=1+1,'@home",
      '"Paris, ""France""",Paris',
      'Z\u00fcrich,Z\u00fcrich',
      '',
    ]);
  });
});

describe('what makes something else of a spelling', () => {
  test.each([
    ['<50', '>50'],
    ['A', 'A-'],
    ['1.5', '15'],
    ['1-5', '15'],
    ['1 5', '15'],
    ['5%', '5'],
    ['C', 'C#'],
    ['1.50 kg', '150 kg'],
    ['Under 18%', 'Under 18'],
    ['-5', '5'],
    ['दिल', 'दाल'],
    ['パパ', 'ハハ'],
  ])('%j and %j are not alike', (a, b) => {
    expect(looksLike(a, b)).toBeNull();
  });
  test.each([
    ['e-mail', 'E mail'],
    ['Smith & Sons', 'smith and sons'],
    ['(Other)', 'other'],
    ['Room 12', 'room-12'],
    ['Café', 'CAFE'],
    ['Αθήνα', 'αθηνα'],
  ])('%j and %j are', (a, b) => {
    expect(looksLike(a, b)).toBe('letters');
  });

  test('a spelling can be kept apart from a group with its own name', () => {
    const cleanup = cleanupOf([
      ['NY', '3', 'New York'],
      ['New York', '9', ''],
    ]);
    const next = keepApart(cleanup, suggestionsOf(cleanup)[0]);
    expect(next.spellings.map(({ group }) => group)).toEqual([
      'New York',
      'New York (2)',
    ]);
  });

  test('two names are asked about when one of them holds more', () => {
    const rows = [
      ['Boston', '3', 'Boston'],
      ['boston', '9', 'boston'],
    ];
    expect(sheet.status(cleanupOf(rows))).toBe('Ready');
    expect(sheet.status(cleanupOf([...rows, ['BOS', '1', 'boston']]))).toBe(
      'Look at two group names',
    );
  });

  test('keeping the rest leaves those in a suggestion alone', () => {
    const cleanup = cleanupOf([
      ['Boston', '3', ''],
      ['boston', '9', ''],
      ['Lima', '1', ''],
    ]);
    const next = keepRest(cleanup);
    expect(next.spellings.map(({ group }) => group)).toEqual(['', '', 'Lima']);
    expect(keepRest(next)).toBe(next);
  });

  test('a made-up heading is no name for the column', () => {
    const source = { file: 'a.csv', heading: 'Column 3', hasHeading: false };
    const next = withColumn(cleanupOf([]), source, ['NY'], () => 'x');
    expect(next.column).toBe('');
    expect(next.file).toContain('column Column 3');
  });
});

describe('the values of a pasted column', () => {
  test.each([
    ['NY\r\nLA\n\n', ['NY', 'LA']],
    // As Excel copies a cell with a line break.
    ['"Main\nStreet"\nOak', ['Main Street', 'Oak']],
    ['"The ""old""\nmill"', ['The "old" mill']],
    ['"NY"\n"LA"', ['"NY"', '"LA"']],
    ['NY\t\nLA\t', ['NY', 'LA']],
    ['NY\t3\nLA\t4', null],
  ])('%j', (text, values) => {
    expect(valuesOf(text)).toEqual(values);
  });
});

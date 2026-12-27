import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import {
  counts,
  hasSuggestions,
  nextStep,
  sheet,
  STATUS,
  withSuggestions,
} from './logic.js';
import { checkedPlan, ORDERS, planOf } from './testPlan.js';

const ALL = [
  'Open a file',
  'Name every column',
  'Remove a duplicate column',
  'Choose for every column',
  'Look at a column',
  'Check the copy',
  'Look at the matches',
  'Look at the rows that stand out',
  'Ready',
];
const FILE = { file: '3 rows, 2 columns.' };
const statusOf = (...parts) => sheet.status(planOf(...parts));

test('the sheet has the names, limits and choices of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'plans',
    item: 'masking plan',
    items: 'masking plans',
    untitled: 'Untitled plan',
    column: 'plan',
    ready: 'Ready',
    fields: {
      file: { name: 'file', limit: 60 },
      unique: { name: 'rows that stand out', limit: 9 },
      whyUnique: { name: 'why these rows can be shared', limit: 200 },
      settings: { name: 'settings', limit: 20 },
    },
    tables: {
      columns: {
        item: 'column',
        items: 'columns',
        limit: 100,
        parts: {
          name: { name: 'column', limit: 200 },
          use: {
            name: 'what to do with it',
            choices: {
              keep: 'Keep',
              mask: 'Mask',
              remove: 'Remove',
              year: 'Only the year',
              month: 'Only the year and month',
              tens: 'Round down to 10s',
              hundreds: 'Round down to 100s',
              thousands: 'Round down to 1,000s',
              start: 'Only the first 3 characters',
            },
          },
          word: { name: 'made-up name', limit: 40 },
          why: { name: 'why it can stay', limit: 200 },
          found: {
            name: 'looks like',
            choices: {
              name: 'Names',
              email: 'Email addresses',
              phone: 'Phone numbers',
              address: 'Addresses',
              id: 'IDs',
              card: 'Card numbers',
              birth: 'Birth dates',
              text: 'Text that people typed',
            },
          },
          alone: { name: 'rows with a value of their own', limit: 9 },
          hidden: { name: 'rows that show a hidden value', limit: 9 },
          unread: { name: 'values that could not be read', limit: 9 },
        },
      },
    },
  });
});

test('R7: a new masking plan and a new column have nothing chosen', () => {
  expect(createItem(sheet, 'a', 'now')).toEqual({
    id: 'a',
    title: 'Untitled plan',
    file: '',
    unique: '',
    whyUnique: '',
    settings: '',
    columns: [],
    updatedAt: 'now',
  });
  expect(newRow(sheet, 'columns', 'b')).toEqual({
    id: 'b',
    name: '',
    use: '',
    word: '',
    why: '',
    found: '',
    alone: '',
    hidden: '',
    unread: '',
  });
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual([...ALL].sort());
});

describe('R1 and R3: the status and the callout', () => {
  const inColumn = (number) => ({
    action: `Go to column ${number}`,
    goTo: { row: `c${number}` },
  });
  const WHY_UNIQUE = {
    action: 'Go to "Why these rows can be shared"',
    goTo: { part: 'whyUnique' },
  };

  test.each([
    [
      'Open a file',
      FILE,
      [],
      {
        message:
          'Which file do you want to share? Open it here. It stays on this device, and its rows are never saved.',
        action: 'Open a CSV file',
      },
    ],
    [
      'Name every column',
      {},
      ['city', 'city', '  ', ''],
      {
        message: 'Column 3 has no name. Fill in its heading, or delete it.',
        action: 'Go to column 3',
        goTo: { row: 'c3', part: 'name' },
      },
    ],
    [
      'Remove a duplicate column',
      {},
      [{ name: 'job', use: '' }, 'city', 'City', ' city '],
      {
        message:
          'Column 4, "city", is the same as column 2. Delete one of them.',
        ...inColumn(4),
      },
    ],
    [
      'Remove a duplicate column',
      {},
      [' city ', 'city'],
      {
        message:
          'Column 2, "city", is the same as column 1. Delete one of them.',
        ...inColumn(2),
      },
    ],
    [
      'Choose for every column',
      {},
      [
        { name: 'email', found: 'email' },
        { name: 'city', use: '' },
        { name: 'job', use: '' },
        { name: 'age', use: '' },
      ],
      {
        message:
          '3 columns still need a choice. The first is "city". Would it help someone find out who a row is about? If so, mask it, remove it or make it less exact.',
        ...inColumn(2),
      },
    ],
    [
      'Choose for every column',
      {},
      ['job', { name: 'city', use: '', why: 'A reason is no choice' }],
      {
        message:
          '1 column still needs a choice: "city". Would it help someone find out who a row is about? If so, mask it, remove it or make it less exact.',
        ...inColumn(2),
      },
    ],
    [
      'Look at a column',
      FILE,
      [
        { name: 'email', found: 'email', why: '  ' },
        { name: 'phone', found: 'phone' },
      ],
      {
        message:
          '"email" looks like it holds email addresses. Mask it, remove it, or say why it can stay.',
        ...inColumn(1),
      },
    ],
    [
      'Check the copy',
      FILE,
      [{ name: 'city', hidden: '2' }],
      {
        message:
          'Every column has a choice. Now check what the copy still gives away.',
        action: 'Check the copy',
      },
    ],
    [
      'Look at the matches',
      { unique: '3' },
      [
        { name: 'email', use: 'remove', hidden: '4' },
        'city',
        { name: 'notes', hidden: '14' },
        { name: 'job', hidden: '1' },
      ],
      {
        message:
          'In "notes", 14 rows may still show something that you hide. Look at each match. Then mask or remove "notes", or say that it\'s a coincidence.',
        action: 'Look at the matches',
        goTo: { part: 'matches' },
      },
    ],
    [
      'Look at the matches',
      { whyUnique: 'It is fine' },
      [{ name: 'notes', hidden: '1', why: 'It is fine' }],
      {
        message:
          'In "notes", 1 row may still show something that you hide. Look at each match. Then mask or remove "notes", or say that it\'s a coincidence.',
        action: 'Look at the matches',
        goTo: { part: 'matches' },
      },
    ],
    [
      'Look at the rows that stand out',
      { unique: '312', whyUnique: '  ' },
      ['city'],
      {
        message:
          '312 rows have a mix of kept values that no other row has. Someone who knows a few facts could find a person that way. Make a column less exact, or say why these rows can be shared.',
        ...WHY_UNIQUE,
      },
    ],
    [
      'Look at the rows that stand out',
      { unique: '1' },
      ['city'],
      {
        message:
          '1 row has a mix of kept values that no other row has. Someone who knows a few facts could find a person that way. Make a column less exact, or say why this row can be shared.',
        ...WHY_UNIQUE,
      },
    ],
  ])('%s, with %j and %j', (status, fields, columns, step) => {
    const plan = planOf(fields, columns);
    expect(sheet.status(plan)).toBe(status);
    expect(nextStep(plan)).toMatchObject(step);
  });

  test.each([
    ['the masking plan of the spec', ORDERS],
    ['one without a file, such as from an agent', planOf()],
    ['names that differ in letter case', planOf({}, ['city', 'City'])],
    [
      'rows that stand out, with a reason',
      planOf({ unique: '1', whyUnique: 'x' }),
    ],
    ['no rows that stand out', planOf({ unique: '0' })],
    [
      'hidden values in a column that is not kept',
      planOf({}, [{ name: 'notes', use: 'remove', hidden: '14' }]),
    ],
  ])('AC-28: %s is Ready, without a callout', (_, plan) => {
    expect(sheet.status(plan)).toBe('Ready');
    expect(nextStep(plan)).toBeNull();
  });

  test('R1: after a check the counts decide', () => {
    const city = ['city'];
    const after = (fields, check) =>
      sheet.status(checkedPlan(fields, city, check));
    expect(after({}, {})).toBe('Ready');
    expect(after({ whyUnique: 'x' }, { unique: 2 })).toBe('Ready');
    expect(after({}, { unique: 2 })).toBe('Look at the rows that stand out');
    expect(after({ whyUnique: 'x' }, { hidden: { city: 1 } })).toBe(
      'Look at the matches',
    );
  });

  test.each([
    ['name', 'names'],
    ['email', 'email addresses'],
    ['phone', 'phone numbers'],
    ['address', 'addresses'],
    ['id', 'IDs'],
    ['card', 'card numbers'],
    ['birth', 'birth dates'],
    ['text', 'text that people typed'],
  ])('R9: a column with "%s" looks like %s', (found, words) => {
    expect(nextStep(planOf({}, [{ name: 'x', found }])).message).toBe(
      `"x" looks like it holds ${words}. Mask it, remove it, or say why it can stay.`,
    );
  });

  test('R7: a name of 60 characters is whole in the callout, and a longer one is cut', () => {
    const messageFor = (length) =>
      nextStep(planOf({}, [{ name: 'x'.repeat(length), found: 'name' }]))
        .message;
    expect(messageFor(60)).toContain(`"${'x'.repeat(60)}" looks`);
    expect(messageFor(61)).toContain(`"${'x'.repeat(60)}..." looks`);
  });
});

describe('R10: choices that still show too much', () => {
  const KINDS = [
    'name',
    'email',
    'phone',
    'address',
    'id',
    'card',
    'birth',
    'text',
  ];
  const USES = [
    'keep',
    'mask',
    'remove',
    'year',
    'month',
    'tens',
    'hundreds',
    'thousands',
    'start',
  ];
  const fine = (found) => [
    'mask',
    'remove',
    ...(found === 'birth' ? ['year'] : []),
    ...(found === 'address' ? ['start'] : []),
  ];

  test.each(KINDS)(
    'AC-18: "%s" needs a reason with any other choice',
    (found) => {
      const ready = USES.filter(
        (use) => statusOf({}, [{ name: 'x', use, found }]) === 'Ready',
      );
      expect(ready.sort()).toEqual(fine(found).sort());
      for (const use of USES) {
        expect(statusOf({}, [{ name: 'x', use, found, why: 'Fine' }])).toBe(
          'Ready',
        );
      }
    },
  );

  test('any choice is fine for a column that does not look private', () => {
    for (const use of USES) {
      expect(statusOf({}, [{ name: 'x', use }])).toBe('Ready');
    }
  });
});

describe('R4: the counts', () => {
  const inBar = (plan) =>
    counts(plan).map(({ count, words }) => `${count} ${words}`);

  test.each([
    [ORDERS, ['6 columns', '0 without a choice', '0 stand out']],
    [
      checkedPlan({}, ['a', 'b'], { unique: 312 }),
      ['2 columns', '0 without a choice', '312 stand out'],
    ],
    [
      checkedPlan({}, ['a'], { unique: 1 }),
      ['1 column', '0 without a choice', '1 stands out'],
    ],
    [
      planOf({}, ['a', { name: 'b', use: '' }, { name: 'c', use: '' }]),
      ['3 columns', '2 without a choice', '0 stand out'],
    ],
    [
      planOf({}, ['a', { name: 'b', use: '' }]),
      ['2 columns', '1 without a choice', '0 stand out'],
    ],
    [
      createItem(sheet, 'a', 'now'),
      ['0 columns', '0 without a choice', '0 stand out'],
    ],
    ...['many', '-1', '4.5'].map((unique) => [
      planOf({ unique }),
      ['1 column', '0 without a choice', '0 stand out'],
    ]),
  ])('case %#', (plan, words) => {
    expect(inBar(plan)).toEqual(words);
  });
});

test('AC-14: the suggestions fill in only what was noticed and is empty', () => {
  const plan = planOf({}, [
    ...['name', 'email', 'phone', 'address', 'id', 'card', 'birth', 'text'].map(
      (found) => ({ name: found, use: '', found }),
    ),
    { name: 'city', use: '' },
    { name: 'kept', use: 'keep', found: 'name' },
    { name: 'dob', use: 'month', found: 'birth' },
  ]);
  const before = structuredClone(plan);
  const next = withSuggestions(plan);
  expect(next.columns.map(({ use }) => use)).toEqual([
    'mask',
    'mask',
    'mask',
    'mask',
    'mask',
    'mask',
    'year',
    'remove',
    '',
    'keep',
    'month',
  ]);
  // Only the choices are different, and the plan it was given is as it was.
  expect({
    ...next,
    columns: next.columns.map((column, index) => ({
      ...column,
      use: before.columns[index].use,
    })),
  }).toEqual(before);
  expect(plan).toEqual(before);
});

test.each([
  ['one of them', ['city', { name: 'who', use: '', found: 'name' }], true],
  ['none, all have a choice', [{ name: 'who', found: 'name' }], false],
  ['none, nothing was noticed', [{ name: 'city', use: '' }], false],
])('R9: there is something to suggest for %s', (_, columns, is) => {
  expect(hasSuggestions(planOf({}, columns))).toBe(is);
});

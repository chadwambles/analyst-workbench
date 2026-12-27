import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { comparisonOf, ORDERS } from './testComparison.js';

const ALL = [
  'Open the old file',
  'Open the new file',
  'Add the columns',
  'Name every column',
  'Remove a duplicate column',
  'Say what makes a row unique',
  'Compare the files',
  'Look at the rows left out',
  'Look at a column',
  'Ready',
];
const statusOf = (...parts) => sheet.status(comparisonOf(...parts));
const messageOf = (...parts) => nextStep(comparisonOf(...parts))?.message;

test('the sheet has the names, limits and choices of the spec', () => {
  const same = { differ: 'Are different', same: 'Are the same' };
  expect(sheet).toMatchObject({
    key: 'comparisons',
    item: 'comparison',
    items: 'comparisons',
    untitled: 'Untitled comparison',
    column: 'comparison',
    ready: 'Ready',
    fields: {
      oldFile: { name: 'old file', limit: 200 },
      newFile: { name: 'new file', limit: 200 },
      letters: { name: 'paid and paid', choices: same, start: 'differ' },
      numbers: { name: '1.0 and 1', choices: same, start: 'differ' },
      both: { name: 'rows in both', limit: 9 },
      changed: { name: 'rows changed', limit: 9 },
      added: { name: 'rows added', limit: 9 },
      removed: { name: 'rows removed', limit: 9 },
      notCompared: { name: 'rows left out', limit: 9 },
      whyNot: { name: 'why those rows can be left out', limit: 200 },
      settings: { name: 'settings', limit: 20 },
    },
    tables: {
      columns: {
        item: 'column',
        items: 'columns',
        limit: 200,
        parts: {
          name: { name: 'column', limit: 200 },
          use: {
            name: 'what to do with it',
            choices: {
              compare: 'Compare',
              key: 'Makes a row unique',
              skip: 'Leave out',
            },
            start: 'compare',
          },
          why: { name: "why it's fine", limit: 200 },
          where: {
            name: 'found in',
            choices: {
              both: 'Both files',
              old: 'Only the old file',
              new: 'Only the new file',
              none: 'Neither file',
            },
          },
          changes: { name: 'rows changed in it', limit: 9 },
        },
      },
    },
  });
});

test('R7: in a new comparison both are different, and the rest is empty', () => {
  expect(createItem(sheet, 'a', 'now')).toEqual({
    id: 'a',
    title: 'Untitled comparison',
    oldFile: '',
    newFile: '',
    letters: 'differ',
    numbers: 'differ',
    both: '',
    changed: '',
    added: '',
    removed: '',
    notCompared: '',
    whyNot: '',
    settings: '',
    columns: [],
    updatedAt: 'now',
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
  const WHY_NOT = {
    action: 'Go to "Why those rows can be left out"',
    goTo: { part: 'whyNot' },
  };

  test.each([
    [
      'Open the old file',
      { oldFile: '  ', newFile: '' },
      [],
      {
        message:
          'Which two files do you want to compare? Start with the old one. Both stay on this device.',
        action: 'Open the old file',
      },
    ],
    [
      'Open the new file',
      { newFile: '  ' },
      [],
      {
        message: 'Now open the new one, to see what changed since then.',
        action: 'Open the new file',
      },
    ],
    [
      'Add the columns',
      {},
      [],
      {
        message:
          'Which columns do the files have? Add them, or open both files.',
        action: 'Add a column',
        goTo: 'columns',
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
      [{ name: 'order_id', use: 'compare' }, 'city', 'City', ' city '],
      {
        message:
          'Column 4, "city", is the same as column 2. Delete one of them.',
        ...inColumn(4),
      },
    ],
    [
      'Say what makes a row unique',
      { both: '' },
      [
        { name: 'order_id', use: 'compare' },
        { name: 'x', use: 'skip' },
      ],
      {
        message:
          'How can you tell that a row in one file is the same row in the other? Choose "Makes a row unique" for a column such as an order number. You can choose more than one.',
        ...inColumn(1),
      },
    ],
    [
      'Compare the files',
      { both: '', notCompared: '6' },
      ['order_id', { name: 'town', where: 'none' }],
      {
        message:
          'Everything is set. Compare the files to see what changed. After a refresh, open both files again first.',
        action: 'Compare the files',
      },
    ],
    [
      'Look at the rows left out',
      { notCompared: '6', whyNot: '  ' },
      ['order_id', { name: 'town', where: 'none' }],
      {
        message:
          "6 rows weren't compared, because the value that makes a row unique is missing or used more than once. Choose another column that makes a row unique, or say why they can be left out.",
        ...WHY_NOT,
      },
    ],
    [
      'Look at the rows left out',
      { notCompared: '1' },
      undefined,
      {
        message:
          "1 row wasn't compared, because the value that makes a row unique is missing or used more than once. Choose another column that makes a row unique, or say why it can be left out.",
        ...WHY_NOT,
      },
    ],
    [
      'Look at a column',
      {},
      ['order_id', 'b', { name: 'discount', where: 'new', why: ' ' }],
      {
        message:
          '"discount" is only in the new file. Did someone add it, or does it have another name in the old file? Say why it\'s fine, or choose "Leave out".',
        ...inColumn(3),
      },
    ],
    [
      'Look at a column',
      {},
      [
        'order_id',
        { name: 'region', where: 'old' },
        { name: 'discount', where: 'new' },
      ],
      {
        message:
          '"region" is only in the old file. Did someone remove it, or does it have another name in the new file? Say why it\'s fine, or choose "Leave out".',
        ...inColumn(2),
      },
    ],
    [
      'Look at a column',
      {},
      ['order_id', { name: 'town', where: 'none' }],
      {
        message:
          '"town" is in neither file. Check the name, delete it, or say why it\'s fine.',
        ...inColumn(2),
      },
    ],
  ])('%s, with %j and %j', (status, fields, columns, step) => {
    const comparison = comparisonOf(fields, columns);
    expect(sheet.status(comparison)).toBe(status);
    expect(nextStep(comparison)).toMatchObject(step);
  });

  test.each([
    ['the comparison of the spec', ORDERS],
    ['one key column alone', comparisonOf({}, ['order_id'])],
    [
      'names that differ in letter case',
      comparisonOf({}, ['order_id', 'city', 'City']),
    ],
    [
      'rows left out, with a reason',
      comparisonOf({ notCompared: '6', whyNot: 'Test orders' }),
    ],
    [
      'a column in one file, with a reason',
      comparisonOf({}, ['order_id', { name: 'a', where: 'old', why: 'Gone' }]),
    ],
    [
      'a column in one file that is left out',
      comparisonOf({}, ['order_id', { name: 'a', where: 'old', use: 'skip' }]),
    ],
    [
      'a column of which nobody knows where it is',
      comparisonOf({}, ['order_id', { name: 'a', where: '' }]),
    ],
  ])('AC-31: %s is Ready, without a callout', (_, comparison) => {
    expect(sheet.status(comparison)).toBe('Ready');
    expect(nextStep(comparison)).toBeNull();
  });

  test('0 rows in both files is a count, and a word is none', () => {
    expect(statusOf({ both: '0' })).toBe('Ready');
    expect(statusOf({ both: 'many' })).toBe('Compare the files');
  });

  test('R7: a name of 60 characters is whole in the callout, and a longer one is cut', () => {
    const column = (length) => [
      'order_id',
      { name: 'x'.repeat(length), where: 'none' },
    ];
    expect(messageOf({}, column(60))).toContain(`"${'x'.repeat(60)}" is in`);
    expect(messageOf({}, column(61))).toContain(`"${'x'.repeat(60)}..." is in`);
  });
});

describe('R4: the counts', () => {
  // A number and its words, as they are on the screen.
  const inBar = (comparison) =>
    counts(comparison).map(({ count, words }) => `${count} ${words}`);

  test.each([
    [ORDERS, ['5 columns', '40 changed', '12 added', '3 removed']],
    [
      comparisonOf({ changed: '1', added: '1', removed: '1' }, ['order_id']),
      ['1 column', '1 changed', '1 added', '1 removed'],
    ],
    [
      createItem(sheet, 'a', 'now'),
      ['0 columns', '0 changed', '0 added', '0 removed'],
    ],
    [
      comparisonOf({ changed: 'many', added: '-1', removed: '4.5' }),
      ['2 columns', '0 changed', '0 added', '0 removed'],
    ],
  ])('case %#', (comparison, words) => {
    expect(inBar(comparison)).toEqual(words);
  });
});

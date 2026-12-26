import { describe, expect, test } from 'vitest';
import { changesCsv, summaryPlain, summaryText } from './summary.js';
import { comparisonOf, ORDERS } from './testComparison.js';

// The lines with words in them.
const linesOf = (text) => text.split('\n').filter((line) => line !== '');
const plain = (...parts) => linesOf(summaryPlain(comparisonOf(...parts)));

const LONG = {
  ...comparisonOf({}, [
    'order_id',
    { name: 'total', changes: '4' },
    { name: 'status', changes: '38' },
    { name: 'city', changes: '0' },
    { name: 'notes', use: 'skip' },
    { name: 'updated_at', use: 'skip', where: 'new' },
    { name: 'region', where: 'old' },
    { name: 'town', where: 'none' },
  ]),
  title: ORDERS.title,
  oldFile: ORDERS.oldFile,
  newFile: ORDERS.newFile,
  both: '1201',
  changed: '40',
  added: '12',
  removed: '3',
  notCompared: '6',
  whyNot: 'Test orders.',
  letters: 'same',
  numbers: 'same',
};

describe('R12: the summary', () => {
  test('AC-27: has everything in the order of the spec', () => {
    expect(linesOf(summaryPlain(LONG))).toEqual([
      'Orders, May to June',
      'From: orders-may.csv: 1,204 rows, 4 columns.',
      'To: orders-june.csv: 1,213 rows, 5 columns.',
      '1,201 rows are in both files, and 40 of them changed. 12 rows were added, and 3 were removed.',
      'Rows were matched by order_id.',
      'Columns that changed',
      '- status: 38 rows',
      '- total: 4 rows',
      'Good to know',
      "- 6 rows weren't compared, because the value that makes a row unique is missing or used more than once. Our reason: Test orders.",
      '- region is only in the old file.',
      '- town is in neither file.',
      '- These columns were left out: notes, updated_at.',
      '- "Paid" and "paid" count as the same.',
      '- "1.0" and "1" count as the same.',
    ]);
  });

  test('R12: a column in one file has its reason with it', () => {
    expect(linesOf(summaryPlain(ORDERS))).toContainEqual(
      expect.stringMatching(
        /^- discount is only in the new file\. .*New since June/,
      ),
    );
  });

  test('is Markdown too, with marks', () => {
    const text = summaryText(LONG);
    expect(text).toMatch(/^# Orders, May to June\n/);
    expect(text).toContain('\n- status: 38 rows\n- total: 4 rows\n');
    expect(summaryPlain(LONG)).not.toMatch(/[#*\\]/);
  });

  test.each([
    [
      [1201, 0, 12, 3],
      '1,201 rows are in both files, and none of them changed. 12 rows were added, and 3 were removed.',
    ],
    [
      [1201, 1, 1, 1],
      '1,201 rows are in both files, and 1 of them changed. 1 row was added, and 1 was removed.',
    ],
    [
      [1, 1, 0, 0],
      '1 row is in both files, and it changed. No rows were added, and none were removed.',
    ],
    [
      [1, 0, 1, 0],
      "1 row is in both files, and it didn't change. 1 row was added, and none were removed.",
    ],
  ])('the counts %j in words', ([both, changed, added, removed], words) => {
    const counts = Object.fromEntries(
      Object.entries({ both, changed, added, removed }).map(([part, count]) => [
        part,
        `${count}`,
      ]),
    );
    expect(plain(counts)).toContain(words);
  });

  test('AC-18: names two key columns', () => {
    expect(plain({}, ['order_id', { name: 'line', use: 'key' }])).toContain(
      'Rows were matched by order_id and line.',
    );
  });

  test('one row is written as one row', () => {
    const lines = plain({ changed: '1', notCompared: '1' }, [
      'order_id',
      { name: 'status', changes: '1' },
    ]);
    expect(lines).toContain('- status: 1 row');
    expect(lines).toContainEqual(
      expect.stringMatching(/^- 1 row wasn't compared, because the value/),
    );
  });

  test('what is not true is left out, with its heading', () => {
    expect(plain()).toEqual([
      'Mine',
      'From: old.csv: 3 rows, 2 columns.',
      'To: new.csv: 3 rows, 2 columns.',
      '3 rows are in both files, and none of them changed. No rows were added, and none were removed.',
      'Rows were matched by order_id.',
    ]);
  });

  test.each([
    ['without counts', { both: '' }],
    ['with counts that are out of date', { settings: 'something else' }],
  ])('there is none %s', (_, fields) => {
    expect(summaryPlain(comparisonOf(fields))).toBe('');
    expect(summaryText(comparisonOf(fields))).toBe('');
  });
});

describe('R13: the changes as a CSV', () => {
  const changed = (key, before, after) => ({
    what: 'Changed',
    key,
    column: 'status',
    old: before,
    new: after,
  });
  const other = (what, key) => ({ what, key, column: '', old: '', new: '' });
  const csv = (columns, lines) =>
    changesCsv(comparisonOf({}, columns), lines).split('\r\n');

  test('AC-29: every line has its key, and an empty value is an empty cell', () => {
    expect(
      csv(
        ['order_id', 'status'],
        [
          changed(['A1'], 'Open', 'Paid'),
          changed(['A2'], '', 'Late, "very"'),
          other('Added', ['A4']),
          other('Removed', ['A3']),
          other('Not compared', ['A9']),
        ],
      ),
    ).toEqual([
      '\uFEFFwhat,order_id,column,old value,new value',
      'Changed,A1,status,Open,Paid',
      'Changed,A2,status,,"Late, ""very"""',
      'Added,A4,,,',
      'Removed,A3,,,',
      'Not compared,A9,,,',
      '',
    ]);
  });

  test('each key column has its own', () => {
    const keys = ['order', { name: 'line', use: 'key' }, 'status'];
    expect(csv(keys, [changed(['A', 'b'], 'x', 'y')]).slice(0, 2)).toEqual([
      '\uFEFFwhat,order,line,column,old value,new value',
      'Changed,A,b,status,x,y',
    ]);
  });

  test.each(['what', 'column', 'old value'])(
    'a key column that is called "%s" keeps its own values',
    (name) => {
      expect(csv([name, 'status'], [changed(['A1'], 'x', 'y')])).toEqual([
        `\uFEFFwhat,${name},column,old value,new value`,
        'Changed,A1,status,x,y',
        '',
      ]);
    },
  );

  test.each(['=1+1', '+a', '-a', '@a'])(
    'AC-29: %s is no formula, wherever it is',
    (risky) => {
      expect(csv([risky], [changed([risky], risky, risky)])).toEqual([
        `\uFEFFwhat,'${risky},column,old value,new value`,
        `Changed,'${risky},status,'${risky},'${risky}`,
        '',
      ]);
    },
  );
});

test('R13: what Excel would change stays as it is, and a plain number too', () => {
  const lines = [
    { what: 'Changed', key: ['007'], column: 'a', old: '1.0', new: '1' },
    { what: 'Changed', key: ['8'], column: 'a', old: '1-2', new: '-5' },
  ];
  expect(
    changesCsv(comparisonOf({}, ['id', 'a']), lines).split('\r\n'),
  ).toEqual([
    '\uFEFFwhat,id,column,old value,new value',
    "Changed,'007,a,'1.0,1",
    "Changed,8,a,'1-2,-5",
    '',
  ]);
});

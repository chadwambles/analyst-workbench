import { describe, expect, test } from 'vitest';
import { finish } from '../../lib/readCsv.js';
import {
  choicesOf,
  compareInSteps,
  isOutOfDate,
  withCode,
  withCounts,
} from './compare.js';
import { withFile } from './files.js';
import { sheet } from './logic.js';
import { comparisonOf, tableOf } from './testComparison.js';

const OLD = 'order_id,status,total\nA1,Open,10\nA2,Paid,20\nA3,Open,30\n';
const NEW = 'order_id,status,total\nA1,Paid,10\nA2,Paid,25\nA4,Open,40\n';
const key = (name) => ({ name, use: 'key' });
const skip = (name) => ({ name, use: 'skip' });

// Both files opened in a comparison with these columns. The rest of the columns in
// the files get "Compare".
function openBoth(oldText, newText, columns = ['order_id'], fields = {}) {
  const opened = { old: tableOf(oldText), new: tableOf(newText) };
  let count = 0;
  const makeId = () => `new${(count += 1)}`;
  const { comparison: first } = withFile(
    comparisonOf(fields, columns),
    'old',
    'old.csv',
    { ...opened, new: undefined },
    makeId,
  );
  const { comparison } = withFile(first, 'new', 'new.csv', opened, makeId);
  return { comparison, opened };
}
function compare(...files) {
  const { comparison, opened } = openBoth(...files);
  return finish(compareInSteps(comparison, opened));
}
const countsOf = (...files) => {
  const { both, changed, added, removed, notCompared } = compare(
    ...files,
  ).counts;
  return [both, changed, added, removed, notCompared];
};
const line = (what, ...own) => ({
  what,
  key: own,
  column: '',
  old: '',
  new: '',
});

describe('R9 and R11: the counts', () => {
  test('AC-17: added, removed and changed rows, and each column', () => {
    expect(compare(OLD, NEW)).toEqual({
      counts: { both: 2, changed: 2, added: 1, removed: 1, notCompared: 0 },
      changes: { status: 1, total: 1 },
      lines: [
        {
          what: 'Changed',
          key: ['A1'],
          column: 'status',
          old: 'Open',
          new: 'Paid',
        },
        { what: 'Changed', key: ['A2'], column: 'total', old: '20', new: '25' },
        line('Added', 'A4'),
        line('Removed', 'A3'),
      ],
    });
  });

  // In the order: in both, changed, added, removed, not compared.
  test.each([
    [
      'AC-19: another order of rows and columns is no change',
      [OLD, 'total,status,order_id\n30,Open,A3\n10,Open,A1\n20,Paid,A2\n'],
      [3, 0, 0, 0, 0],
    ],
    [
      'AC-18: with two keys, both have to be the same',
      [
        'order,line,qty\nA,1,5\nA,2,6\nB,1,7\n',
        'order,line,qty\nA,1,5\nA,3,6\nB,1,8\n',
        [key('order'), key('line')],
      ],
      [2, 1, 1, 1, 0],
    ],
    [
      'AC-18: the parts of a key do not run into each other',
      ['a,b,c\nx,"y, z",1\n', 'a,b,c\n"x, y",z,1\n', [key('a'), key('b')]],
      [0, 0, 1, 1, 0],
    ],
    [
      'a row with two changes is one changed row',
      ['id,a,b\n1,x,y\n', 'id,a,b\n1,p,q\n', ['id']],
      [1, 1, 0, 0, 0],
    ],
    [
      'AC-20: "Paid" and "paid", and "1.0" and "1", are changes',
      ['id,a,b\n1,Paid,1\n2,x,1.0\n', 'id,a,b\n1,paid,1\n2,x,1\n', ['id']],
      [2, 2, 0, 0, 0],
    ],
    [
      'AC-20: they are not when both choices are "Are the same"',
      [
        'id,a,b\n1,Paid,1\n2,x,1.0\n',
        'id,a,b\n1,paid,1\n2,x,1\n',
        ['id'],
        { letters: 'same', numbers: 'same' },
      ],
      [2, 0, 0, 0, 0],
    ],
    [
      'AC-21: a space behind a value is no change, also in a key',
      ['id,a\n1,Paid\n', 'id,a\n 1 ,Paid \n', ['id']],
      [1, 0, 0, 0, 0],
    ],
    [
      'R10: keys are different in another letter case, or as another number',
      ['id,a\nA1,x\n7,x\n', 'id,a\na1,x\n007,x\n', ['id']],
      [0, 0, 2, 2, 0],
    ],
    [
      'R10: the choices count for keys too',
      [
        'id,a\nA1,x\n7,x\n',
        'id,a\na1,x\n007,x\n',
        ['id'],
        { letters: 'same', numbers: 'same' },
      ],
      [2, 0, 0, 0, 0],
    ],
    [
      'R10: with a choice, two keys can become one that is shared',
      ['id,a\nA1,x\na1,x\nB,x\n', 'id,a\nB,x\n', ['id'], { letters: 'same' }],
      [1, 0, 0, 0, 2],
    ],
    [
      // Twice in the old file and once in the new one: 3.
      'AC-22: a key that is there twice in one file leaves out all its rows',
      ['id,a\n1,x\n1,y\n2,x\n', 'id,a\n1,x\n2,x\n', ['id']],
      [1, 0, 0, 0, 3],
    ],
    [
      'AC-22: a shared key that is in one file only is not a new row',
      ['id,a\n2,x\n', 'id,a\n2,x\n1,x\n1,x\n', ['id']],
      [1, 0, 0, 0, 2],
    ],
    [
      'AC-22: a row without a key is left out, in either file',
      ['id,a\n,x\n1,x\n', 'id,a\n"  ",x\n1,x\n', ['id']],
      [1, 0, 0, 0, 2],
    ],
    [
      'a key with one empty part is a key',
      ['a,b,c\nx,,1\n', 'a,b,c\nx,,2\n', [key('a'), key('b')]],
      [1, 1, 0, 0, 0],
    ],
    [
      'a row with nothing in it is not a row',
      ['id,a\n1,x\n,\n , \n', 'id,a\n1,x\n', ['id']],
      [1, 0, 0, 0, 0],
    ],
    [
      'a column that is left out is not compared',
      ['id,a,b\n1,x,y\n', 'id,a,b\n1,p,y\n', ['id', skip('a')]],
      [1, 0, 0, 0, 0],
    ],
    [
      'a column in only one file is not compared',
      ['id,a\n1,x\n', 'id,b\n1,x\n', ['id']],
      [1, 0, 0, 0, 0],
    ],
    [
      'words that a program knows are only text',
      [
        'id,constructor\n__proto__,x\nconstructor,x\n',
        'id,constructor\n__proto__,y\ntoString,x\n',
        ['id'],
      ],
      [1, 1, 1, 1, 0],
    ],
  ])('%s', (_, files, counts) => {
    expect(countsOf(...files)).toEqual(counts);
  });

  test('each column has its own count, and only one that is compared', () => {
    const { changes } = compare(
      'id,a,b,c,d\n1,x,x,x,x\n2,x,x,x,x\n',
      'id,a,b,c,e\n1,y,x,y,x\n2,y,x,y,x\n',
      ['id', skip('c')],
    );
    expect(changes).toMatchObject({ a: 2, b: 0 });
    for (const name of ['id', 'c', 'd', 'e']) {
      expect(changes[name] ?? '').toBe('');
    }
  });
});

describe('R9: what can not be compared', () => {
  test.each([
    ['old', 'order_id,a\n1,x\n', 'a\nx\n'],
    ['new', 'a\nx\n', 'order_id,a\n1,x\n'],
  ])('AC-23: a key that is only in the %s file', (_, oldText, newText) => {
    expect(compare(oldText, newText)).toEqual({
      problem:
        '"order_id" isn\'t in both files, so it can\'t make a row unique. Choose another column.',
    });
  });

  test('AC-23: one of two keys is enough to stop it', () => {
    const { problem, counts } = compare(
      'order,line\n1,1\n',
      'order,row\n1,1\n',
      [key('order'), key('line')],
    );
    expect(problem).toMatch(/^"line" isn't in both files/);
    expect(counts).toBeUndefined();
  });

  test('AC-16: without a key there are no counts', () => {
    const result = compare(OLD, NEW, [{ name: 'order_id', use: 'compare' }]);
    expect(result?.counts).toBeUndefined();
  });
});

describe('R13: the lines', () => {
  test('changed rows are in the order of the old file, then added, removed and not compared', () => {
    const { lines } = compare(
      'id,a,b\n4,x,x\n3,x,\n2,x,x\n1,x,x\n9,x,x\n9,x,x\n',
      'id,a,b\n5,x,x\n1,y,x\n2,x,x\n3,y,z\n',
      ['id'],
    );
    expect(lines).toEqual([
      { what: 'Changed', key: ['3'], column: 'a', old: 'x', new: 'y' },
      { what: 'Changed', key: ['3'], column: 'b', old: '', new: 'z' },
      { what: 'Changed', key: ['1'], column: 'a', old: 'x', new: 'y' },
      line('Added', '5'),
      line('Removed', '4'),
      line('Not compared', '9'),
      line('Not compared', '9'),
    ]);
  });

  test('a key has its parts in the order of the table', () => {
    const { lines } = compare(
      'line,order,a\n1,A,x\n',
      'line,order,a\n1,A,y\n',
      [key('order'), key('line')],
    );
    expect(lines).toEqual([
      { what: 'Changed', key: ['A', '1'], column: 'a', old: 'x', new: 'y' },
    ]);
  });
});

test('AC-26: a large file is compared a bit at a time', () => {
  const text = `order_id,a\n${Array.from({ length: 20000 }, (_, i) => `${i},x\n`).join('')}`;
  const { comparison, opened } = openBoth(text, text);
  const steps = compareInSteps(comparison, opened);
  expect(steps.next().done).toBe(false);
  // The rest still gives the whole answer.
  expect(finish(steps).counts).toMatchObject({ both: 20000, changed: 0 });
});

describe('R11: the counts in the comparison', () => {
  const { comparison, opened } = openBoth(
    OLD,
    'order_id,status,total,discount\nA1,Paid,10,1\nA2,Paid,20,1\nA4,Open,40,1\n',
    ['order_id', 'status', 'total', skip('notes'), skip('other')],
    { whyNot: 'Test orders' },
  );
  const done = withCounts(
    comparison,
    finish(compareInSteps(comparison, opened)),
  );
  const edit = (id, parts) => ({
    ...done,
    columns: done.columns.map((column) =>
      column.id === id ? { ...column, ...parts } : column,
    ),
  });
  const swap = (a, b, item = done) => {
    const columns = [...item.columns];
    [columns[a], columns[b]] = [columns[b], columns[a]];
    return { ...item, columns };
  };

  test('everything is saved as text', () => {
    expect(done).toMatchObject({
      title: 'Mine',
      whyNot: 'Test orders',
      both: '2',
      changed: '1',
      added: '1',
      removed: '1',
      notCompared: '0',
    });
    expect(done.columns.map(({ name, changes }) => [name, changes])).toEqual([
      ['order_id', ''],
      ['status', '1'],
      ['total', '0'],
      ['notes', ''],
      ['other', ''],
      ['discount', ''],
    ]);
    expect(done.settings).not.toBe('');
    expect(isOutOfDate(done)).toBe(false);
  });

  test.each([
    ['the title', { ...done, title: 'Other' }],
    ['a reason', edit('c2', { why: 'Because' })],
    ['the other reason', { ...done, whyNot: '' }],
    ['the name of a column that is left out', edit('c4', { name: 'x' })],
    [
      'a column that is left out and gone',
      { ...done, columns: done.columns.filter(({ id }) => id !== 'c4') },
    ],
    ['the order of the columns to compare', swap(1, 2)],
  ])('AC-25: %s makes no difference', (_, item) => {
    expect(isOutOfDate(item)).toBe(false);
  });

  test.each([
    ['a column that is left out now', edit('c2', { use: 'skip' })],
    ['a column that is compared now', edit('c4', { use: 'compare' })],
    ['another key column', edit('c2', { use: 'key' })],
    ['the name of a column to compare', edit('c2', { name: 'state' })],
    ['the name of the key', edit('c1', { name: 'id' })],
    ['the letter case of a name', edit('c2', { name: 'Status' })],
    ['"Paid and paid"', { ...done, letters: 'same' }],
    ['"1.0 and 1"', { ...done, numbers: 'same' }],
    ['no number for the rows in both files', { ...done, both: '' }],
  ])('AC-25: with %s, the files have to be compared again', (_, item) => {
    expect(isOutOfDate(item)).toBe(true);
    expect(sheet.status(item)).toBe('Compare the files');
  });

  // The same comparison, with these columns and the settings that go with them.
  const settled = (columns) =>
    withCounts(comparisonOf({}, columns), {
      counts: { both: 1, changed: 0, added: 0, removed: 0, notCompared: 0 },
      changes: {},
      lines: [],
    });

  test('the order of the key columns counts', () => {
    const two = settled([key('a'), key('b'), 'c']);
    expect(isOutOfDate(two)).toBe(false);
    expect(isOutOfDate(swap(0, 1, two))).toBe(true);
  });

  test('a comma in a name is not the end of it', () => {
    const { settings } = settled(['id', 'a', 'b,c']);
    const other = comparisonOf({ settings }, ['id', 'a,b', 'c']);
    expect(isOutOfDate(other)).toBe(true);
  });

  test('the code fits, also with 200 long names', () => {
    const { settings } = settled(
      Array.from({ length: 200 }, (_, i) => `${i}${'x'.repeat(190)}`),
    );
    expect(settings.length).toBeGreaterThan(0);
    expect(settings.length).toBeLessThanOrEqual(20);
  });

  test('AC-25: the counts stay with their columns', () => {
    const two = {
      ...withCounts(comparisonOf({}, ['id', 'a', 'b']), {
        counts: { both: 9, changed: 5, added: 0, removed: 0, notCompared: 0 },
        changes: { a: 5, b: 1 },
      }),
    };
    const [id, a, b] = two.columns;
    expect(isOutOfDate({ ...two, columns: [id, b, a] })).toBe(false);
    // Deleted, and typed again without its count.
    const again = { ...a, changes: '' };
    expect(isOutOfDate({ ...two, columns: [id, b, again] })).toBe(true);
    // The two names changed places, and the counts did not.
    const swapped = [id, { ...a, name: 'b' }, { ...b, name: 'a' }];
    expect(isOutOfDate({ ...two, columns: swapped })).toBe(true);
    // The choices alone are the same in all of these.
    expect(choicesOf({ ...two, columns: swapped })).toBe(choicesOf(two));
  });

  test('AC-25: counts that came in without a code get one', () => {
    const typed = comparisonOf({}, ['id', { name: 'a', changes: '3' }]);
    const next = sheet.settle(typed);
    expect(next.settings).not.toBe('');
    expect(isOutOfDate(next)).toBe(false);
    const [id, a] = next.columns;
    const other = [
      { ...id, use: 'compare' },
      { ...a, use: 'key' },
    ];
    expect(sheet.status({ ...next, columns: other })).toBe('Compare the files');
    // Nothing to give a code to.
    const empty = comparisonOf({ both: '' });
    expect(withCode(empty)).toBe(empty);
    // One that has a code keeps it.
    const own = comparisonOf({ settings: 'x' });
    expect(withCode(own)).toBe(own);
  });

  test.each([
    ['changed', '4000'],
    ['added', 'about 12'],
    ['removed', ''],
    ['notCompared', '-1'],
  ])('R11: "%s" with "%s" is no count', (part, text) => {
    expect(isOutOfDate(comparisonOf({ [part]: text }))).toBe(true);
  });

  test('without a code only the counts matter', () => {
    expect(isOutOfDate(comparisonOf())).toBe(false);
    expect(isOutOfDate(comparisonOf({ both: '' }))).toBe(true);
  });
});

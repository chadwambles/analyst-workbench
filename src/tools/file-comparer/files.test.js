import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { isOutOfDate } from './compare.js';
import { namesOf } from '../../lib/columnNames.js';
import { uniqueColumns, withFile, withSkipped } from './files.js';
import { sheet } from './logic.js';
import { comparisonOf, tableOf } from './testComparison.js';

const NEW = { ...createItem(sheet, 'mine', ''), title: 'Mine' };
const OLD_TEXT = 'order_id,status,region\nA1,Open,North\nA2,Paid,South\n';
const NEW_TEXT = 'discount,order_id,status\n5,A1,Paid\n';
const fresh = () => {
  let count = 0;
  return () => `new${(count += 1)}`;
};
const open = (comparison, side, text, other = {}, name = 'orders.csv') =>
  withFile(
    comparison,
    side,
    name,
    { old: undefined, new: undefined, ...other, [side]: tableOf(text) },
    fresh(),
  );
const partsOf = ({ columns }, ...parts) =>
  columns.map((column) => parts.map((part) => column[part]));
// A file with this many columns, named after the letter.
const wide = (letter, many) => {
  const names = Array.from({ length: many }, (_, i) => `${letter}${i}`).join();
  return `${names}\n${names}\n`;
};

describe('R8: the names of the columns', () => {
  const names = (...headings) => namesOf({ headings, rows: [] });

  test('one without a heading has its place, and a second one a number', () => {
    expect(names('city', 'city', '', 'City', 'na\u00efve')).toEqual([
      'city',
      'city (2)',
      'Column 3',
      'City',
      'na\u00efve',
    ]);
  });

  test('a heading is cut at 200 characters', () => {
    expect(names('x'.repeat(200), 'y'.repeat(201))).toEqual([
      'x'.repeat(200),
      'y'.repeat(200),
    ]);
  });

  test.each([
    ['three the same', ['a', 'a', 'a']],
    ['one that already has a number', ['a', 'a (2)', 'a']],
    ['one named after a place', ['Column 2', '']],
    [
      'long ones that are the same after the cut',
      [`${'x'.repeat(200)}1`, `${'x'.repeat(200)}2`],
    ],
  ])('%s get different names that fit', (_, headings) => {
    const all = names(...headings);
    expect(new Set(all).size).toBe(headings.length);
    for (const name of all) expect(name.length).toBeLessThanOrEqual(200);
  });
});

describe('R8: opening a file', () => {
  test('the first file gives its line and its columns', () => {
    const { comparison } = open(NEW, 'old', OLD_TEXT);
    expect(comparison).toMatchObject({
      oldFile: 'orders.csv: 2 rows, 3 columns.',
      newFile: '',
    });
    expect(partsOf(comparison, 'name', 'use', 'why', 'where')).toEqual([
      ['order_id', 'compare', '', ''],
      ['status', 'compare', '', ''],
      ['region', 'compare', '', ''],
    ]);
  });

  test.each([
    ['a\n1\n', '1 row, 1 column.'],
    [`a,b\n${'1,2\n'.repeat(1204)}`, '1,204 rows, 2 columns.'],
  ])('the line says how large it is, case %#', (text, size) => {
    expect(open(NEW, 'new', text).comparison.newFile).toBe(
      `orders.csv: ${size}`,
    );
  });

  test('a very long file name still fits', () => {
    const { comparison } = open(NEW, 'old', 'a\n1\n', {}, 'x'.repeat(255));
    expect(comparison.oldFile.length).toBeLessThanOrEqual(200);
  });

  test('AC-11: with both, every heading is there once, with where it is', () => {
    const first = open(
      { ...NEW, columns: comparisonOf({}, ['town']).columns },
      'old',
      OLD_TEXT,
    ).comparison;
    const { comparison } = open(first, 'new', NEW_TEXT, {
      old: tableOf(OLD_TEXT),
    });
    expect(partsOf(comparison, 'name', 'where')).toEqual([
      ['town', 'none'],
      ['order_id', 'both'],
      ['status', 'both'],
      ['region', 'old'],
      ['discount', 'new'],
    ]);
  });

  test('AC-12: choices stay, and the counts go', () => {
    const before = comparisonOf({ letters: 'same', numbers: 'same' }, [
      ' order_id ',
      { name: 'status', changes: '2' },
      { name: 'region', use: 'skip', why: 'We moved' },
    ]);
    const { comparison } = open(before, 'old', OLD_TEXT, {
      new: tableOf(OLD_TEXT),
    });
    expect(comparison).toMatchObject({
      letters: 'same',
      numbers: 'same',
      both: '',
      changed: '',
      added: '',
      removed: '',
      notCompared: '',
    });
    expect(partsOf(comparison, 'id', 'use', 'why', 'changes')).toEqual([
      ['c1', 'key', '', ''],
      ['c2', 'compare', '', ''],
      ['c3', 'skip', 'We moved', ''],
    ]);
    expect(isOutOfDate(comparison)).toBe(true);
  });

  test('a heading in another letter case is another column', () => {
    const before = comparisonOf({}, ['ORDER_ID']);
    const { comparison } = open(before, 'old', 'order_id\nA1\n');
    expect(partsOf(comparison, 'name')).toEqual([['ORDER_ID'], ['order_id']]);
  });

  test('200 columns fit, and with one more nothing is added', () => {
    const own = (many) =>
      comparisonOf(
        {},
        Array.from({ length: many }, (_, i) => `own${i}`),
      );
    expect(
      open(own(100), 'old', wide('a', 100)).comparison.columns,
    ).toHaveLength(200);
    expect(open(own(101), 'old', wide('a', 100))).toEqual({
      problem:
        "Together, these files have more than 200 columns. Delete the ones you don't need from the list, and open the file again.",
    });
  });
});

describe('R8: the columns that are different in every row', () => {
  const unique = (oldText, newText, fields = {}) => {
    const opened = { old: tableOf(oldText), new: tableOf(newText) };
    const first = open({ ...NEW, ...fields }, 'old', oldText).comparison;
    const { comparison } = withFile(first, 'new', 'n.csv', opened, fresh());
    return uniqueColumns(comparison, opened);
  };

  test('AC-11: only those in both files, never empty and never twice', () => {
    expect(
      unique(
        'id,twice,gone,empty,email,later\n1,a,1,x,b@x,p\n2,a,2,,c@x,q\n',
        // "later" is there twice in this one.
        'email,id,twice,empty,added,later\nb@x,1,a,x,1,p\nd@x,3,b,y,2,p\n',
      ),
    ).toEqual(['id', 'email']);
  });

  test('spaces around a value make no difference', () => {
    expect(unique('a,b,c\nx,x,1\nx ,"  ",2\n', 'a,b,c\nx,x,1\n')).toEqual([
      'c',
    ]);
  });

  test.each([
    ['letters', 'A', 'a'],
    ['numbers', '1.0', '1'],
  ])('R10: the choice for %s counts here too', (part, one, other) => {
    const text = `a,b\n${one},x\n${other},y\n`;
    expect(unique(text, text)).toEqual(['a', 'b']);
    expect(unique(text, text, { [part]: 'same' })).toEqual(['b']);
  });

  test('there are 5 at most', () => {
    expect(unique('a,b,c,d,e\n1,2,3,4,5\n', 'a,b,c,d,e\n1,2,3,4,5\n')).toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
    ]);
    const six = 'a,b,c,d,e,f\n1,2,3,4,5,6\n';
    expect(unique(six, six)).toHaveLength(5);
  });

  test('there can be none', () => {
    const text = 'a,b\nx,1\nx,2\ny,1\n';
    expect(unique(text, text)).toEqual([]);
  });
});

test('R9: a column that was deleted comes back as one that is left out', () => {
  const opened = {
    old: tableOf('id,a,b\n1,2,3\n'),
    new: tableOf('id,b\n1,3\n'),
  };
  const next = withSkipped(comparisonOf({}, ['id']), opened, fresh());
  expect(partsOf(next, 'name', 'use', 'where')).toEqual([
    ['id', 'key', 'both'],
    ['a', 'skip', 'old'],
    ['b', 'skip', 'both'],
  ]);
  const full = comparisonOf(
    {},
    Array.from({ length: 200 }, (_, i) => `own${i}`),
  );
  expect(withSkipped(full, opened, fresh()).columns).toHaveLength(200);
});

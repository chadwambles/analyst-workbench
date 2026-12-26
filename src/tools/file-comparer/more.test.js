import { describe, expect, test } from 'vitest';
import { finish } from '../../lib/readCsv.js';
import { compareInSteps, withCounts } from './compare.js';
import { linesOf, tablesOf } from './opened.js';
import { summaryPlain } from './summary.js';
import { comparisonOf, tableOf } from './testComparison.js';

const file = (line, text = 'id,a\n1,x\n') => ({ line, table: tableOf(text) });
const done = withCounts(comparisonOf({}, ['id', 'a']), {
  counts: { both: 1, changed: 1, added: 0, removed: 0, notCompared: 0 },
  changes: { a: 1 },
});

describe('R13: which changes are shown', () => {
  const lines = [{ what: 'Changed' }];
  const opened = {
    old: file(done.oldFile),
    new: file(done.newFile),
    lines,
    code: done.settings,
  };

  test('those of the files and the choices that are here', () => {
    expect(linesOf(done, opened)).toBe(lines);
    expect(tablesOf(done, opened)).toEqual({
      old: opened.old.table,
      new: opened.new.table,
    });
  });

  test.each([
    ['nothing was opened', done, {}],
    ['only the old file is here', done, { ...opened, new: undefined }],
    ['only the new file is here', done, { ...opened, old: undefined }],
    ['the files were not compared', done, { ...opened, lines: null }],
    ['the old file is another one', { ...done, oldFile: 'x' }, opened],
    ['the new file is another one', { ...done, newFile: 'x' }, opened],
    ['the choices are others', { ...done, letters: 'same' }, opened],
    ['the counts are gone', { ...done, both: '' }, opened],
    ['the lines are of another time', done, { ...opened, code: 'other' }],
  ])('none when %s', (_, comparison, kept) => {
    expect(linesOf(comparison, kept)).toBeNull();
  });
});

describe('R9: small things', () => {
  const run = (oldText, newText, columns) =>
    finish(
      compareInSteps(comparisonOf({}, columns), {
        old: tableOf(oldText),
        new: tableOf(newText),
      }),
    );

  test('without a key it says what to do', () => {
    expect(run('id\n1\n', 'id\n1\n', [{ name: 'id', use: 'compare' }])).toEqual(
      {
        problem:
          'Choose "Makes a row unique" for at least one column first, such as an order number.',
      },
    );
  });

  test('spaces around names and values are left out', () => {
    const { lines, changes, counts } = run('id,a\n 1 , x \n', 'id,a\n1, y \n', [
      ' id ',
      ' a ',
    ]);
    expect(lines).toEqual([
      { what: 'Changed', key: ['1'], column: 'a', old: 'x', new: 'y' },
    ]);
    const next = withCounts(comparisonOf({}, [' id ', ' a ']), {
      counts,
      changes,
    });
    expect(next.columns.map((own) => own.changes)).toEqual(['', '1']);
  });

  test('a column that is not compared gets no count, whatever its name', () => {
    const next = withCounts(
      comparisonOf({}, [
        'id',
        { name: 'a', use: 'skip', changes: '4' },
        { name: 'constructor', changes: '4' },
      ]),
      { counts: { both: 1 }, changes: { id: 7, a: 7 } },
    );
    expect(next.columns.map((own) => own.changes)).toEqual(['', '', '']);
  });

  test('the page gets a turn after a few thousand cells, not after each row', () => {
    const text = `id,a\n${Array.from({ length: 9000 }, (_, i) => `${i},x\n`).join('')}`;
    const steps = compareInSteps(comparisonOf({}, ['id', 'a']), {
      old: tableOf(text),
      new: tableOf(text),
    });
    let turns = 0;
    while (!steps.next().done) turns += 1;
    // 9,000 keys in each file, and two times two cells for each row.
    expect(turns).toBe(9);
  });
});

describe('R12: small things', () => {
  test('nothing in both files, and three keys', () => {
    const text = summaryPlain(
      comparisonOf({ both: '0', added: '2' }, [
        ' a ',
        { name: 'b', use: 'key' },
        { name: 'c', use: 'key' },
        { name: ' d ', use: 'skip' },
        { name: 'e', where: 'new', why: 'New' },
      ]),
    );
    expect(text).toContain(
      '\nNo rows are in both files. 2 rows were added, and none were removed.\n',
    );
    expect(text).toContain('\nRows were matched by a, b and c.\n');
    expect(text).toContain('\n- This column was left out: d.\n');
    expect(text).toContain('\n- e is only in the new file. Our reason: New.\n');
  });

  test('without a key there is none', () => {
    expect(summaryPlain(comparisonOf({}, [{ name: 'a', use: 'skip' }]))).toBe(
      '',
    );
  });
});

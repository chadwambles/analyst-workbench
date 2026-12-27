import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { countValues, withColumn, withCount } from './spellings.js';
import { hasNames, sqlFor, sqlNote } from './sql.js';
import { keepApart, looksLike, suggestionsOf } from './suggest.js';

// rows: [[spelling, count, group]]
const cleanupOf = (rows, fields = {}) => ({
  ...createItem(sheet, 'mine', '2027-06-01T09:00:00.000Z'),
  ...fields,
  spellings: rows.map(([spelling, count = '', group = ''], index) =>
    newRow(sheet, 'spellings', `s${index + 1}`, { spelling, count, group }),
  ),
});

test('a spelling with how often it is there', () => {
  expect(withCount({ spelling: ' NY ', count: '1204' })).toBe('NY (1,204)');
  expect(withCount({ spelling: 'NY', count: '0' })).toBe('NY (0)');
  expect(withCount({ spelling: 'NY', count: '' })).toBe('NY');
  expect(withCount({ spelling: 'NY', count: 'many' })).toBe('NY');
});

describe('what the page says about the SQL', () => {
  const FILL_IN = 'Fill in "Table" and "Column" above';
  test.each([
    ['orders', 'city', true],
    ['', 'city', false],
    ['orders', '', false],
    ['a..b', 'city', false],
    ['orders', 'a.b', false],
  ])('table "%s", column "%s"', (table, column, isUsable) => {
    const cleanup = cleanupOf([], { table, column });
    expect(hasNames(cleanup)).toBe(isUsable);
    expect(sqlNote(cleanup).includes(FILL_IN)).toBe(!isUsable);
  });

  test('all lines, with a space between them', () => {
    expect(sqlNote(cleanupOf([], { database: 'sqlserver' }))).toBe(
      'Fill in "Table" and "Column" above, and the SQL will use your names. Try it on a copy first. Values with a tab, a line break or an unusual space in them won\'t match, so they stay as they are. We haven\'t tested this SQL on a real SQL Server database.',
    );
  });

  test('only SQL Server was never tried', () => {
    for (const database of ['postgresql', 'mysql']) {
      expect(sqlNote(cleanupOf([], { database }))).not.toContain('tested');
    }
  });

  // Two rules for comparing in one COALESCE stop the query in these databases.
  test.each([
    ['postgresql', 'COALESCE(g.group_name, t.city) AS'],
    [
      'sqlserver',
      'COALESCE(g.group_name, t.city COLLATE Latin1_General_100_BIN2) AS',
    ],
    [
      'mysql',
      'COALESCE(g.group_name, CONVERT(t.city USING utf8mb4) COLLATE utf8mb4_bin) AS',
    ],
  ])('%s compares the group and the column in one way', (database, words) => {
    const fields = { table: 'orders', column: 'city', database };
    expect(sqlFor(cleanupOf([['NY', '1', 'New York']], fields))).toContain(
      words,
    );
  });
});

describe('one typing mistake', () => {
  test.each([
    ['Boston', 'Bsoton', 'typing'],
    ['Boston', 'Bostons', 'typing'],
    ['Boston', 'Bostonia', null],
    ['Boston', 'Bastin', null],
    ['Boston', 'Bsotan', null],
    ['Boston', 'Bsatan', null],
    ['Bostonian', 'Bsotoniaa', null],
    ['Boston', 'Bosnot', null],
    ['Paris', 'Parsi', 'typing'],
    ['Pari', 'Paris', null],
    ['Boston!', '-----', null],
  ])('%j and %j: %j', (a, b, why) => {
    expect(looksLike(a, b)).toBe(why);
    expect(looksLike(b, a)).toBe(why);
  });

  test('spaces around a spelling change nothing', () => {
    const cleanup = cleanupOf([
      ['  boston  ', '1'],
      ['Boston  ', '9'],
    ]);
    expect(suggestionsOf(cleanup)[0].group).toBe('Boston');
    const next = keepApart(cleanup, suggestionsOf(cleanup)[0]);
    expect(next.spellings.map(({ group }) => group)).toEqual([
      'boston',
      'Boston',
    ]);
  });

  test('one that is kept apart from another name keeps its own', () => {
    const cleanup = cleanupOf([
      ['Boston', '3', 'Boston'],
      ['boston', '9'],
    ]);
    const next = keepApart(cleanup, suggestionsOf(cleanup)[0]);
    expect(next.spellings[1].group).toBe('boston');
  });

  test('all spellings of a group count, not only the last', () => {
    const cleanup = cleanupOf([
      ['Big Apple', '3', 'New York'],
      ['Gotham', '2', 'New York'],
      ['big apple', '9'],
    ]);
    expect(suggestionsOf(cleanup)[0]).toMatchObject({
      group: 'New York',
      isNew: false,
      ids: ['s3'],
    });
  });
});

test('every kind of line break in a cell is a space', () => {
  const { spellings } = countValues(['A\rB', 'A\r\nB', 'A\nB']);
  expect(spellings).toEqual([{ spelling: 'A B', count: 3 }]);
});

test('spaces around a heading are left out, and all lines have one between', () => {
  const next = withColumn(
    { ...cleanupOf([]), title: sheet.untitled },
    { file: 'a.csv', heading: '  city ' },
    ['NY', ''],
    () => 'x',
  );
  expect(next.title).toBe('city');
  expect(next.column).toBe('city');
  expect(next.file).toMatch(/spelling\. 1 empty cell was left out\.$/);
});

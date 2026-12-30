// What the breaker found, each seen on the page before it was repaired.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import {
  nextStep,
  rowProblem,
  secondCellProblem,
  sheet,
  STATUS,
  withChoice,
  withFound,
  withTable,
} from './logic.js';
import { questions, workOut } from './match.js';
import { hasNoHeadings } from './tables.js';

const table = (columns, ...rows) => ({ columns, rows });
const GOOD = table(['ID', 'Back'], ['a', '1'], ['b', '2']);
const FIRST = table(['ID', 'Other'], ['a', 'x'], ['b', 'y']);
function build(first, second, parts = {}) {
  const start = createItem(sheet, 'l1', '2027-05-20T09:00:00.000Z');
  const pasted = withTable(withTable(start, 'first', first), 'second', second);
  const item = {
    ...pasted,
    find: 'ID',
    match: 'ID',
    sheet: 'Prices',
    ...parts,
    columns: pasted.columns.map((column) => ({
      ...column,
      bring: column.name === 'Back' ? 'yes' : 'no',
    })),
  };
  return withFound(item, { first, second });
}

describe('Ready is only for what was checked', () => {
  const ready = build(FIRST, GOOD);
  test('not after one new table, whatever was found before', () => {
    expect(sheet.status(ready)).toBe(STATUS.ready);
    const other = table(['ID', 'Back'], ['q', '1']);
    const pasted = withFound(withTable(ready, 'second', other), {
      second: other,
    });
    expect(sheet.status(pasted)).toBe(STATUS.look);
    expect(nextStep(pasted).message).toContain("weren't checked");
    const both = withFound(pasted, { first: FIRST, second: other });
    expect(both.noMatch).toBe('2');
  });
  test('not after another column without the rows, there and back', () => {
    const away = withChoice(ready, { find: 'Other' }, {});
    const back = withChoice(away, { find: 'ID' }, {});
    expect(sheet.status(back)).toBe(STATUS.look);
    expect(sheet.status({ ...back, keep: 'It was fine' })).toBe(STATUS.ready);
  });
  test('an imported lookup never had rows, and is', () => {
    const none = { rows: '', secondRows: '', noMatch: '', twice: '' };
    const item = { ...ready, ...none, other: '', lastRow: '90' };
    expect(sheet.status(item)).toBe(STATUS.ready);
  });
});

describe('Ready is only for a lookup with a formula', () => {
  test.each([
    ['the first cell', { firstCell: 'A0' }, 'firstCell'],
    ['the other first cell', { secondCell: '' }, 'secondCell'],
    ['a table past the last column', { secondCell: 'XFD2' }, 'secondCell'],
    ['a table past the last row', { secondCell: 'A1048576' }, 'secondCell'],
    ['the name of the sheet', { sheet: 'a:b' }, 'sheet'],
  ])('%s', (_, parts, part) => {
    const item = build(FIRST, GOOD, parts);
    expect(sheet.status(item)).toBe(STATUS.fix);
    expect(nextStep(item)).toMatchObject({ goTo: { part } });
    expect(sheet.status({ ...item, keep: 'Fine' })).toBe(STATUS.fix);
  });
  test('without the rows, it asks for the last one', () => {
    const none = { rows: '', secondRows: '', noMatch: '', twice: '' };
    const item = { ...build(FIRST, GOOD), ...none, other: '' };
    expect(nextStep(item)).toMatchObject({ goTo: { part: 'lastRow' } });
  });
  test('the last cells of a sheet are fine', () => {
    for (const secondCell of ['XFC2', 'A1048575'])
      expect(secondCellProblem(build(FIRST, GOOD, { secondCell }))).toBe(null);
    expect(rowProblem(build(FIRST, GOOD, { lastRow: '1048577' }))).toBe(
      'A sheet has 1,048,576 rows.',
    );
    expect(rowProblem(build(FIRST, GOOD, { lastRow: '1048576' }))).toBe(null);
  });
});

describe('a first row that is data', () => {
  test.each([
    ['an account number', ['Anna', 'NL91ABNA0417164300'], 'NL91ABNA0417164301'],
    ['a code', ['Apple', 'P-01'], 'P-02'],
  ])('%s above another one', (_, columns, next) => {
    expect(
      hasNoHeadings({
        columns,
        rows: [
          ['', ''],
          ['x', next],
        ],
      }),
    ).toBe(true);
  });
  test.each([
    ['Q1', '100'],
    ['Q1', 'P-01'],
    ['2027', '1500'],
    ['Name', 'Anna'],
    ['Price in 2027', ''],
  ])('the heading %s above %s is one', (heading, next) => {
    expect(
      hasNoHeadings({ columns: ['ID', heading], rows: [['a', next]] }),
    ).toBe(false);
  });
});

test('only a value under the first step is below it', () => {
  const first = table(['ID'], ['5'], ['-5'], ['abc']);
  const second = table(['ID', 'Back'], ['0', 'a'], ['10', 'b']);
  const kinds = { findKind: 'number', matchKind: 'number', mode: 'steps' };
  const { rows } = workOut(build(first, second, kinds), { first, second });
  expect(rows.map(({ isBelow }) => Boolean(isBelow))).toEqual([
    false,
    true,
    false,
  ]);
});

test('dates in both orders: it asks which, and the other one is a text', () => {
  const first = table(['ID'], ['13/04/2027'], ['04/13/2027']);
  const second = table(['ID', 'Back'], ['04/13/2027', 'a']);
  const kinds = { findKind: 'date', matchKind: 'date' };
  const tables = { first, second };
  const item = build(first, second, kinds);
  expect(questions(item, tables).map(({ kind }) => kind)).toContain('order');
  expect(sheet.status(item)).toBe(STATUS.kind);
  const said = { ...item, findOrder: 'month' };
  const { rows, findings } = workOut(said, tables);
  expect(rows.map(({ state }) => state)).toEqual(['none', 'found']);
  expect(findings[0].words).toContain('1 of the 2 values');
});

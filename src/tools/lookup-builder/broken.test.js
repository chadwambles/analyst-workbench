// What the breaker found, each seen on the page before it was repaired.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import {
  hasPlaces,
  nextStep,
  rowProblem,
  secondCellProblem,
  sheet,
  STATUS,
  tooFar,
  withChoice,
  withFound,
  withTable,
} from './logic.js';
import { questions, workOut } from './match.js';
import { hasNoHeadings } from '../../lib/columnNames.js';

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
    // A reason was about other rows.
    expect(sheet.status({ ...back, keep: 'It was fine' })).toBe(STATUS.look);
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

// What the reviewer found in the repairs.
describe('after the repairs', () => {
  test('the questions are about the rows above the last one', () => {
    const second = table(
      ['ID', 'Back'],
      ['3/4/2027', 'a'],
      ['5/4/2027', 'b'],
      ['13/4/2027', 'c'],
    );
    const first = table(['ID'], ['3/4/2027']);
    const kinds = { findKind: 'date', matchKind: 'date', findOrder: 'day' };
    const all = build(first, second, kinds);
    expect(sheet.status(all)).toBe(STATUS.ready);
    // Only 13/4 showed that the day comes first.
    const cut = withFound({ ...all, lastRow: '3' }, { first, second });
    expect(sheet.status(cut)).toBe(STATUS.kind);
    expect(nextStep(cut).goTo).toEqual({ part: 'matchOrder' });
  });
  test('with steps, an error in the first table is named', () => {
    const first = table(['ID'], ['100'], ['#N/A'], ['#REF!']);
    const second = table(['ID', 'Back'], ['0', 'a'], ['50', 'b']);
    const kinds = { findKind: 'number', matchKind: 'number', mode: 'steps' };
    const item = build(first, second, kinds);
    expect(sheet.status(item)).toBe(STATUS.look);
    const { findings } = workOut(item, { first, second });
    expect(findings.map(({ values }) => values)).toContainEqual([
      '#N/A',
      '#REF!',
    ]);
  });
  test.each(['5', '9999999'])('a last row of %s can not be', (lastRow) => {
    const none = { rows: '', secondRows: '', noMatch: '', twice: '' };
    const item = {
      ...build(FIRST, GOOD, { secondCell: 'C10' }),
      ...none,
      other: '',
      lastRow,
    };
    expect(sheet.status(item)).toBe(STATUS.fix);
    expect(nextStep(item)).toMatchObject({ goTo: { part: 'lastRow' } });
    expect(hasPlaces(item)).toBe(false);
  });
  test('a first table that does not fit on a sheet', () => {
    const item = build(FIRST, GOOD, { firstCell: 'XFD2' });
    expect(nextStep(item)).toMatchObject({ goTo: { part: 'firstCell' } });
  });
  test('each way to write a step that is there twice is named', () => {
    const first = table(['ID'], ['5000'], ['5,000']);
    const second = table(['ID', 'Back'], ['5000', 'a'], ['5000', 'b']);
    const kinds = { findKind: 'number', matchKind: 'number', mode: 'steps' };
    const { others } = workOut(build(first, second, kinds), { first, second });
    expect(others.map(({ value }) => value)).toEqual(['5000', '5,000']);
  });
  test('#N/A as the text for nothing found makes no difference', () => {
    const first = table(['ID'], ['q']);
    const item = build(first, GOOD, { none: '#N/A' });
    expect(workOut(item, { first, second: GOOD }).others).toEqual([]);
  });
});

test('after a refresh, it asks for the table that is still missing', () => {
  const ready = build(FIRST, GOOD);
  const ask = (item) => nextStep(item);
  const first = withFound(withTable(ready, 'first', FIRST), { first: FIRST });
  expect(ask(first).message).toContain('Paste the second table too');
  expect(ask(first).goTo).toEqual({ part: 'second-again' });
  const second = withFound(withTable(ready, 'second', GOOD), { second: GOOD });
  expect(ask(second).message).toContain('Paste the first table too');
  expect(ask(second).goTo).toEqual({ part: 'first-again' });
});

test('there is no formula for a table that does not fit on the sheet', () => {
  const fits = build(FIRST, GOOD);
  expect(hasPlaces(fits)).toBe(true);
  expect(tooFar(fits)).toBe(null);
  for (const [cell, which] of [
    ['secondCell', 'second'],
    ['firstCell', 'first'],
  ])
    for (const place of ['XFD2', 'A1048576']) {
      const item = { ...fits, [cell]: place };
      expect(hasPlaces(item)).toBe(false);
      expect(tooFar(item)).toBe(
        `From ${place} on, the ${which} table doesn't fit on a sheet.`,
      );
    }
});

// What the reviewer found, each proven before it was repaired.
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import {
  foundWords,
  rowProblem,
  sheet,
  sheetProblem,
  STATUS,
  withFound,
  withTable,
} from './logic.js';
import { areOnTop } from './formulas.js';
import { workOut } from './match.js';
import { namesFor, readTable } from './tables.js';

const table = (columns, ...rows) => ({ columns, rows });
function build(first, second, parts = {}) {
  const start = createItem(sheet, 'l1', '2027-05-20T09:00:00.000Z');
  const pasted = withTable(withTable(start, 'first', first), 'second', second);
  return withFound(
    {
      ...pasted,
      find: 'ID',
      match: 'ID',
      ...parts,
      columns: pasted.columns.map((column) => ({
        ...column,
        bring: column.name === 'Back' ? 'yes' : 'no',
      })),
    },
    { first, second },
  );
}
const LIST = table(['ID', 'Back'], ['a', '1'], ['b', '2'], ['c', '3']);

describe('a last row above the end of the rows', () => {
  const first = table(['ID'], ['a'], ['c']);
  test('leaves out the rows under it, as the formula does', () => {
    const item = build(first, LIST, { lastRow: '3' });
    const { rows, good } = workOut(item, { first, second: LIST });
    expect(rows.map(({ state }) => state)).toEqual(['found', 'none']);
    expect(good).toBe(null);
    expect(item.noMatch).toBe('1');
    expect(rowProblem(item)).toBe(
      "The rows you pasted go down to 4. Those under row 3 don't count now.",
    );
  });
  test('a higher one changes nothing', () => {
    const item = build(first, LIST, { lastRow: '100' });
    expect(item.noMatch).toBe('0');
    expect(rowProblem(item)).toBe(null);
  });
  test('it moves along with the first cell', () => {
    const item = build(first, LIST, { lastRow: '101', secondCell: 'A100' });
    expect(item.noMatch).toBe('1');
  });
});

describe('one table pasted again', () => {
  const first = table(['ID'], ['a'], ['x']);
  test('what was found the last time still counts until the other is there', () => {
    const item = build(first, LIST);
    expect(sheet.status(item)).toBe(STATUS.look);
    const again = withFound(withTable(item, 'first', first), { first });
    expect(sheet.status(again)).toBe(STATUS.look);
  });
  test('a question without an answer is still asked', () => {
    const numbers = table(['ID'], ['1'], ['2']);
    const item = build(numbers, table(['ID', 'Back'], ['1', 'x']));
    expect(sheet.status(item)).toBe(STATUS.kind);
    expect(sheet.status(withTable(item, 'first', numbers))).toBe(STATUS.kind);
  });
  test('an answer goes with its column', () => {
    const item = build(first, LIST, { findKind: 'text', findOrder: 'day' });
    const other = withTable(item, 'first', table(['Code'], ['1']));
    expect([other.find, other.findKind, other.findOrder]).toEqual(['', '', '']);
  });
});

describe('a step that is there twice', () => {
  const first = table(['ID'], ['7'], ['7'], ['12']);
  const numbers = { mode: 'steps', findKind: 'number', matchKind: 'number' };
  const othersOf = (second) => {
    const item = build(first, second, numbers);
    return workOut(item, { first, second }).others;
  };
  // Tried in Excel: XLOOKUP takes the first, MATCH and VLOOKUP the last.
  test('the other formulas take the last one', () => {
    const second = table(['ID', 'Back'], ['5', 'x'], ['5', 'y'], ['10', 'z']);
    expect(othersOf(second)).toEqual([{ value: '7', back: ['y'] }]);
  });
  test('it says nothing about steps that are out of order', () => {
    const second = table(['ID', 'Back'], ['5', 'x'], ['10', 'z'], ['5', 'y']);
    expect(othersOf(second)).toEqual([]);
  });
});

// Tried in Excel: MATCH("b~c") finds bc, and MATCH("a~") finds a.
test.each([
  ['b~c', 'bc'],
  ['~a', 'a'],
  ['a~', 'a'],
  ['~~a', '~a'],
])('in VLOOKUP, %s finds %s', (value, finds) => {
  const first = table(['ID'], [value]);
  const second = table(['ID', 'Back'], [finds, 'yes']);
  const item = build(first, second, { none: 'none' });
  expect(workOut(item, { first, second }).others).toEqual([
    { value, back: ['yes'] },
  ]);
});

test('after a refresh, a value that is there twice and is the same is still named', () => {
  const first = table(['ID'], ['a']);
  const second = table(['ID', 'Back'], ['a', '1'], ['a', '1']);
  const item = build(first, second);
  expect(sheet.status(item)).toBe(STATUS.ready);
  expect(foundWords(item)).toEqual([
    {
      id: 'twice',
      words: '1 value is in the second table more than once.',
      needsReason: false,
    },
  ]);
});

test('a long heading keeps its name when it is read twice', () => {
  const long = `${'x'.repeat(79)} and more`;
  const { columns } = readTable(`${long}\tb\n1\t2`, 'first');
  expect(namesFor(columns)).toEqual(columns);
});

describe('two tables on the same cells', () => {
  const first = table(['ID', 'x'], ['a', '1'], ['b', '2']);
  test.each([
    ['both at A2', {}, true],
    ['on another sheet', { sheet: 'Prices' }, false],
    ['beside it', { secondCell: 'C2' }, false],
    ['one column over it', { secondCell: 'B2' }, true],
    ['under it', { secondCell: 'A4' }, false],
    ['its last row', { secondCell: 'A3' }, true],
  ])('%s', (_, parts, is) => {
    expect(areOnTop(build(first, LIST, parts))).toBe(is);
  });
});

// Found by privacy-checker: '\\host\[a.xlsx]S'!A2 looks in a file on another computer.
describe('a sheet name that points somewhere else', () => {
  const first = table(['ID'], ['a']);
  const BAD = ['\\\\e.example.com\\s\\[a.xlsx]S', 'https://e.example.com/S'];
  test.each([...BAD, 'a:b', 'a?', 'a*'])(
    '%s gives no formula, also from a file',
    (name) => {
      const item = build(first, LIST, { sheet: name });
      expect(sheetProblem(item)).toContain("can't have");
      expect(toMarkdown(sheet, item)).not.toContain('=XLOOKUP');
      const file = toCsv(
        csvColumns(sheet),
        csvRows(sheet, { lookups: [item], selectedId: null }),
      );
      const [{ value }] = fromCsv(sheet, file).found;
      expect(value.sheet).toBe(name);
      expect(sheetProblem(value)).toContain("can't have");
    },
  );
  test("a name with other signs isn't, and Google Sheets has them", () => {
    for (const parts of [
      { sheet: "Year's prices (new) & more!" },
      { sheet: 'Q1: prices', program: 'sheets' },
    ]) {
      const item = build(first, LIST, parts);
      expect(sheetProblem(item)).toBe(null);
      expect(toMarkdown(sheet, item)).toContain('=XLOOKUP');
    }
  });
});

// What formula-checker proved wrong in the finished tool, and what Excel gave for it on
// 30 December 2026.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import {
  askedOf,
  nextStep,
  sheet,
  STATUS,
  withChoice,
  withFound,
  withTable,
} from './logic.js';
import { questions, resultCells, workOut } from './match.js';

const NUMBERS = { findKind: 'number', matchKind: 'number' };
const DATES = { findKind: 'date', matchKind: 'date' };
// rows: of the second table, [ID, what comes back].
function look(values, rows, parts = {}) {
  const tables = {
    first: { columns: ['ID'], rows: values.map((value) => [value]) },
    second: { columns: ['ID', 'Back'], rows },
  };
  const start = createItem(sheet, 'l1', '2027-05-20T09:00:00.000Z');
  const pasted = withTable(
    withTable(start, 'first', tables.first),
    'second',
    tables.second,
  );
  const item = withFound(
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
    tables,
  );
  const result = workOut(item, tables);
  return { item, tables, result, back: result?.rows.map((row) => row.back[0]) };
}
const point = ({ result }) =>
  result.findings.find(({ id }) => id === 'point')?.words;

describe('a point or a comma before the decimals', () => {
  const STEPS = [
    ['0', '10%'],
    ['1.000', '15%'],
    ['5.000', '20%'],
    ['10.000', '30%'],
  ];
  const steps = { mode: 'steps', ...NUMBERS };
  test('7.500,00 shows how all of them are written', () => {
    const found = look(['7.500,00', '900'], STEPS, steps);
    expect(found.back).toEqual(['20%', '10%']);
    expect(point(found)).toBe(undefined);
  });
  test('without such a number, it says how it reads them', () => {
    const found = look(['900'], STEPS, steps);
    // 1, 5 and 10.
    expect(found.back).toEqual(['30%']);
    expect(point(found)).toBe(
      '1.000 is read with a point before the decimals. Is it a thousand in your sheet? Then choose "My sheet uses ;".',
    );
    expect(sheet.status(found.item)).toBe(STATUS.ready);
  });
  test('with "My sheet uses ;", a point stands between thousands', () => {
    const found = look(['7500', '900'], STEPS, { ...steps, semicolon: 'yes' });
    expect(found.back).toEqual(['20%', '10%']);
    expect(point(found)).toBe(undefined);
    const comma = look(['1,000'], [['1', 'x']], {
      ...NUMBERS,
      semicolon: 'yes',
    });
    expect(comma.back).toEqual(['x']);
  });
  test('1,234.5 shows it too, also when the sheet uses ;', () => {
    const found = look(['1,234.5', '1.000'], [['1', 'x']], {
      ...NUMBERS,
      semicolon: 'yes',
    });
    expect(found.back).toEqual(['#N/A', 'x']);
  });
  test('a comma for thousands is still 1000', () => {
    const found = look(['1,000'], [['1000', 'x']], NUMBERS);
    expect(found.back).toEqual(['x']);
    expect(point(found)).toBe(undefined);
  });
  test('and so is a space', () => {
    expect(look(['1 000', '1 0'], [['1000', 'x']], NUMBERS).back).toEqual([
      'x',
      '#N/A',
    ]);
  });
});

describe('one word in a column of dates or numbers', () => {
  const rows = [
    ['4 March 2027', 'x'],
    ['5 March 2027', 'y'],
    ['Total', 'z'],
  ];
  test('the dates still match', () => {
    const { back, result } = look(['2027-03-04', 'TBD'], rows, DATES);
    expect(back).toEqual(['x', '#N/A']);
    expect(result.findings.map(({ words }) => words)).toEqual([
      "1 of the 2 values in ID in the first table is text. That one doesn't match a real date.",
      "1 of the 3 values in ID in the second table is text. That one doesn't match a real date.",
      '1 value has no match: TBD.',
    ]);
  });
  test('codes such as 101 beside A3 are asked about', () => {
    const codes = [
      ['A3', 'x'],
      ['101', 'y'],
    ];
    const { item, tables } = look(['101'], codes, { findKind: 'text' });
    expect(sheet.status(item)).toBe(STATUS.kind);
    // The first cell with a number, and not the A3 above it.
    expect(nextStep(item).message).toContain('=ISNUMBER(A3)');
    expect(questions(item, tables)[1].cell).toBe('A3');
    expect(askedOf(withChoice(item, { program: 'sheets' }, {}))[1].cell).toBe(
      'A3',
    );
    expect(
      look(['101'], codes, { findKind: 'text', matchKind: 'text' }).back,
    ).toEqual(['y']);
    expect(
      look(['101'], codes, { findKind: 'text', matchKind: 'number' }).back,
    ).toEqual(['#N/A']);
  });
});

test('times are numbers', () => {
  const rows = [
    ['09:00', 'x'],
    ['14:30', 'y'],
  ];
  const { back } = look(['9:00', '2:30 PM', '10:00'], rows, NUMBERS);
  expect(back).toEqual(['x', 'y', '#N/A']);
  expect(resultCells([{ nr: 1, back: ['9:00'] }])).toBe('9:00');
});

describe('an error in a cell', () => {
  const rows = [
    ['a', '#N/A'],
    ['b', '1'],
  ];
  test('#N/A that is brought back is hidden by IFNA, and not by XLOOKUP', () => {
    const { back, result } = look(['a', 'b'], rows, { none: 'missing' });
    expect(back).toEqual(['#N/A', '1']);
    expect(result.others).toEqual([{ value: 'a', back: ['missing'] }]);
    expect(look(['a', 'b'], rows).result.others).toEqual([]);
  });
  test('an error to find passes on, and never matches', () => {
    const { back, result } = look(['#N/A', '#REF!'], [['#N/A', 'x']], {
      none: 'missing',
    });
    expect(back).toEqual(['#N/A', '#REF!']);
    expect(result.others).toEqual([{ value: '#N/A', back: ['missing'] }]);
  });
});

describe('signs with a meaning', () => {
  const rows = [
    ['A1', '1'],
    ['A*', '2'],
  ];
  test.each(['excel', 'sheets'])('also in %s', (program) => {
    const { back, result } = look(['A*'], rows, { program });
    expect(back).toEqual(['2']);
    expect(result.others).toEqual([{ value: 'A*', back: ['1'] }]);
    expect(result.findings.map(({ id }) => id)).toContain('sign');
  });
  test('they find no number', () => {
    const { result } = look(['1*'], [['10', 'x']], { matchKind: 'number' });
    expect(result.findings.map(({ id }) => id)).not.toContain('sign');
    expect(result.others).toEqual([]);
  });
  test('Google Sheets has no limit of 255 characters that it says', () => {
    const { result } = look(['x'.repeat(256)], rows, { program: 'sheets' });
    expect(result.others).toEqual([]);
  });
});

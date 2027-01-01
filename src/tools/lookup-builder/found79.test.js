// What breaking the tool in milestone 79 showed: shortened numbers, and dates that Excel
// doesn't have.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import {
  foundWords,
  nextStep,
  sheet,
  STATUS,
  withFound,
  withTable,
} from './logic.js';
import { questions, workOut } from './match.js';

const table = (columns, ...rows) => ({ columns, rows });
function build(first, second, parts = {}) {
  const start = createItem(sheet, 'l1', '2027-05-20T09:00:00.000Z');
  const pasted = withTable(withTable(start, 'first', first), 'second', second);
  const item = {
    ...pasted,
    find: 'Key',
    match: 'Key',
    sheet: 'Prices',
    ...parts,
    columns: pasted.columns.map((column) => ({
      ...column,
      bring: column.name === 'Back' ? 'yes' : 'no',
    })),
  };
  return [withFound(item, { first, second }), { first, second }];
}
const NUMBERS = { findKind: 'number', matchKind: 'number' };
const DATES = {
  findKind: 'date',
  matchKind: 'date',
  findOrder: 'month',
  matchOrder: 'month',
};

describe('a long number that Excel copies as 1.23457E+11', () => {
  const first = table(['Key', 'Qty'], ['1.23457E+11', '3']);
  const second = table(['Key', 'Back'], ['1.23457E+11', 'Ann']);
  test('is asked about, as every number is', () => {
    const [item, tables] = build(first, second);
    expect(questions(item, tables).map(({ kind }) => kind)).toEqual([
      'number',
      'number',
    ]);
    expect(sheet.status(item)).toBe(STATUS.kind);
  });
  test('can be another one, so it is not ready without a reason', () => {
    const [item, tables] = build(first, second, NUMBERS);
    const result = workOut(item, tables);
    expect(result.good).toBe(null);
    expect(result.findings.map(({ words }) => words)).toEqual([
      '1 value is shortened: 1.23457E+11. Two long numbers can look the same like that, and match here and not in your sheet. Show all their digits in your sheet, and paste the rows again.',
    ]);
    expect(sheet.status(item)).toBe(STATUS.look);
    expect(nextStep(item).message).toBe(
      '1 value is shortened, such as 1.23457E+11, so it can match here and not in your sheet. Is that fine? If so, say why.',
    );
    expect(foundWords(item).map(({ words }) => words)).toEqual([
      '1 value is shortened, such as 1.23457E+11.',
    ]);
    expect(sheet.status({ ...item, keep: 'They are test numbers' })).toBe(
      STATUS.ready,
    );
  });
  test('is the number that it shows', () => {
    const list = table(['Key', 'Back'], ['123457000000', 'Ann'], ['5', 'Bob']);
    for (const text of ['1.23457E+11', '1,23457E+11', '1.23457e11']) {
      const [item, tables] = build(
        table(['Key'], [text], ['5']),
        list,
        NUMBERS,
      );
      const { rows, findings } = workOut(item, tables);
      expect(rows.map(({ back }) => back[0])).toEqual(['Ann', 'Bob']);
      expect(findings.map(({ id }) => id)).toEqual(['short']);
    }
  });
  test('two of them are two', () => {
    const own = table(['Key'], ['1.23457E+11'], ['1.5E-07'], ['1.23457E+11']);
    const [item, tables] = build(own, second, NUMBERS);
    const { findings } = workOut(item, tables);
    expect(findings.find(({ id }) => id === 'short').words).toMatch(
      /^2 values are shortened: 1.23457E\+11 and 1.5E-07\./,
    );
  });
  test('as a text it is what it says', () => {
    const kinds = { findKind: 'text', matchKind: 'text' };
    const [item, tables] = build(first, second, kinds);
    expect(workOut(item, tables).findings).toEqual([]);
    expect(sheet.status(item)).toBe(STATUS.ready);
  });
});

test('.5 is a number too', () => {
  const second = table(['Key', 'Back'], ['0.5', 'Half']);
  const [item, tables] = build(table(['Key'], ['.5']), second, NUMBERS);
  expect(workOut(item, tables).rows[0].back).toEqual(['Half']);
});

describe('a date before 1900', () => {
  const first = table(['Key'], ['5/4/1850'], ['5/4/1912']);
  const second = table(
    ['Key', 'Back'],
    ['1850-05-04', 'York'],
    ['1912-05-04', 'Hull'],
  );
  test('is a text in Excel, so another way to write it does not match', () => {
    const [item, tables] = build(first, second, { ...DATES, program: 'excel' });
    const { rows, findings, good } = workOut(item, tables);
    expect(rows.map(({ back }) => back[0])).toEqual(['#N/A', 'Hull']);
    expect(good).toBe(null);
    expect(findings.map(({ id }) => id)).toContain('kinds');
  });
  test('is a date in Google Sheets', () => {
    const [item, tables] = build(first, second, {
      ...DATES,
      program: 'sheets',
    });
    expect(workOut(item, tables).rows.map(({ back }) => back[0])).toEqual([
      'York',
      'Hull',
    ]);
  });
  test('the first day of Excel is one', () => {
    const list = table(['Key', 'Back'], ['1900-01-01', 'First']);
    const own = table(['Key'], ['1/1/1900']);
    const [item, tables] = build(own, list, { ...DATES, program: 'excel' });
    expect(workOut(item, tables).rows[0].back).toEqual(['First']);
  });
});

// AC-25: a real program calculates each formula, and has to give what the page says.
import { expect, test } from 'vitest';
import {
  calculateAll,
  differences,
  isExcel,
} from '../../../scripts/office/calculate.js';
import { makeWorkbook } from '../../../scripts/office/workbook.js';
import { createItem } from '../../lib/sheet/work.js';
import { letterOf } from './columns.js';
import { formulasFor } from './formulas.js';
import { sheet, withFound, withTable } from './logic.js';
import { workOut } from './match.js';

// find: the values of the first table. rows: of the second one, with the column to match
// first and then what comes back. A number here is a number in the sheet too.
const CASES = {
  'an exact match, with one that is missing and one that is there twice': {
    find: ['P-01', 'p-02', 'P-17', 'P-04'],
    rows: [
      ['P-01', 1.5],
      ['P-02', 'four'],
      ['P-04', 6.25],
      ['P-04', 7],
    ],
    none: 'not "found"',
  },
  'without a text for nothing found': {
    find: ['a', 'b'],
    rows: [['A', 1]],
  },
  'numbers, also when they are written another way': {
    find: [101, 5, 0.5, 9],
    rows: [
      [5, 'five'],
      [101, 'more'],
      [0.5, 'half'],
    ],
  },
  'a number never matches a text': {
    find: [101, 102],
    rows: [
      ['101', 'text'],
      ['102', 'text'],
    ],
    matchKind: 'text',
  },
  'spaces count': {
    find: ['AB1', 'AB2 ', 'AB3'],
    rows: [
      ['AB1 ', 1],
      ['AB2', 2],
      ['AB3', 3],
    ],
    none: '-',
  },
  'steps, also exactly on one and below the first': {
    find: [0, 4999, 5000, 12000, -1],
    rows: [
      [0, 0.01],
      [5000, 0.02],
      [10000, 0.03],
    ],
    mode: 'steps',
    none: 'below',
  },
  'steps without a text for nothing found': {
    find: [3, 7, 1],
    rows: [
      [2, 'two'],
      [7, 'seven'],
    ],
    mode: 'steps',
  },
  'an empty cell that is brought back is 0': {
    find: ['x', 'y'],
    rows: [
      ['x', ''],
      ['y', 1],
    ],
  },
  'a step that is there twice, where XLOOKUP takes the first': {
    find: [5, 7, 10, 12],
    rows: [
      [0, 'a'],
      [5, 'b'],
      [5, 'c'],
      [10, 'd'],
    ],
    mode: 'steps',
  },
  'a last row above the end': {
    find: ['a', 'c'],
    rows: [
      ['a', 1],
      ['b', 2],
      ['c', 3],
    ],
    lastRow: '3',
  },
  'a sign with a meaning': {
    find: ['A*', 'B?1', 'C~*', 'D-1', 'e~f'],
    rows: [
      ['Apple', 1],
      ['B21', 2],
      ['C*', 3],
      ['A*', 4],
      ['D-1', 5],
      ['ef', 6],
    ],
    none: 'none',
  },
  'a sheet with a quote in its name, and cells in another place': {
    find: ['x', 'z'],
    rows: [
      ['z', 1],
      ['x', 2],
    ],
    sheet: "It's 2027",
    firstCell: 'C5',
    secondCell: 'F9',
  },
  ...(isExcel && {
    'a value of more than 255 characters': {
      find: ['x'.repeat(256)],
      rows: [['x'.repeat(256), 1]],
      none: 'none',
    },
  }),
};

const text = (value) => String(value);
const kindOf = (values) =>
  values.every((value) => typeof value === 'number') ? 'number' : 'text';

function build({ find, rows, ...choices }) {
  const tables = {
    first: { columns: ['ID'], rows: find.map((value) => [text(value)]) },
    second: {
      columns: ['ID', 'Back'],
      rows: rows.map((row) => row.map(text)),
    },
  };
  const start = createItem(sheet, 'l1', '2027-05-20T09:00:00.000Z');
  const pasted = withTable(
    withTable(start, 'first', tables.first),
    'second',
    tables.second,
  );
  const item = {
    ...pasted,
    sheet: 'Prices',
    find: 'ID',
    match: 'ID',
    findKind: kindOf(find),
    matchKind: kindOf(rows.map(([key]) => key)),
    ...choices,
    columns: pasted.columns.map((column) => ({
      ...column,
      bring: column.name === 'Back' ? 'yes' : 'no',
    })),
  };
  return { item: withFound(item, tables), tables };
}
const placeOf = (cell) => {
  const [, letters, row] = cell.match(/^([A-Z])(\d+)$/);
  return [letters.charCodeAt(0) - 65, Number(row)];
};

// The sheets for a case, and what each cell with a formula has to be.
function made(one) {
  const { item, tables } = build(one);
  const { rows, others } = workOut(item, tables);
  const [left, top] = placeOf(item.firstCell);
  const [from, start] = placeOf(item.secondCell);
  const own = {};
  const second = {};
  const expected = {};
  one.find.forEach((value, index) => {
    own[`${letterOf(left)}${top + index}`] = value;
  });
  one.rows.forEach((row, index) =>
    row.forEach((value, at) => {
      if (value !== '')
        second[`${letterOf(from + at)}${start + index}`] = value;
    }),
  );
  // The cell of the second table that a text on the page came from, with its own kind.
  const realOf = (words) => {
    if (words === '#N/A') return { error: '#N/A' };
    if (words === '') return 0;
    return (
      one.rows.map(([, back]) => back).find((v) => text(v) === words) ?? words
    );
  };
  const [{ formulas }] = formulasFor(item);
  expect(formulas.map(({ id }) => id)).toEqual(['xlookup', 'index', 'vlookup']);
  const value = `${letterOf(left)}${top}`;
  for (const [at, { id, formula }] of formulas.entries()) {
    expect(formula.split(value)).toHaveLength(2);
    for (const [index, row] of rows.entries()) {
      const place = `${letterOf(left + 10 + at)}${top + index}`;
      own[place] = {
        formula: formula.replace(
          value,
          () => `${letterOf(left)}${top + index}`,
        ),
      };
      const other =
        id === 'xlookup'
          ? undefined
          : others.find((given) => given.value === row.value);
      expected[place] =
        other?.back === null
          ? { error: '#VALUE!' }
          : realOf((other?.back ?? row.back)[0]);
    }
  }
  return {
    book: makeWorkbook([
      { name: 'Orders', cells: own },
      { name: item.sheet, cells: second },
    ]),
    expected,
  };
}

// LibreOffice has rules of its own for signs in a file, and for steps that are there twice.
const ONLY_EXCEL = [
  'a sign with a meaning',
  'a step that is there twice, where XLOOKUP takes the first',
];
test('AC-25: every formula gives what the page says', () => {
  const all = Object.entries(CASES)
    .filter(([name]) => isExcel || !ONLY_EXCEL.includes(name))
    .map(([name, one]) => [name, made(one)]);
  const values = calculateAll(all.map(([, { book }]) => book));
  const wrong = all.flatMap(([name, { expected }], index) =>
    differences(expected, values[index].Orders).map(
      (words) => `${name}. ${words}`,
    ),
  );
  expect(wrong).toEqual([]);
});

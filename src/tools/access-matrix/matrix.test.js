import { describe, expect, test } from 'vitest';
import { newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import {
  cellCount,
  missingRows,
  openPairs,
  rolesOf,
  thingsOf,
  toTable,
  wholeMatrix,
} from './matrix.js';
import { INVOICES, matrixOf } from './testMatrix.js';

describe('roles and things', () => {
  test('are in the order they first come up, as first written', () => {
    const matrix = matrixOf([
      ['Manager', 'Order'],
      ['Clerk', 'Invoice'],
      ['MANAGER', 'invoice'],
      ['clerk', 'ORDER'],
      ['Caf\u00e9 \u{1F680}', '=Log'],
    ]);
    expect(rolesOf(matrix)).toEqual([
      'Manager',
      'Clerk',
      'Caf\u00e9 \u{1F680}',
    ]);
    expect(thingsOf(matrix)).toEqual(['Order', 'Invoice', '=Log']);
  });

  test('more spaces do not make another one', () => {
    const matrix = matrixOf([
      ['Shop owner', 'Price list'],
      [' shop   owner ', ' price   list '],
    ]);
    expect(rolesOf(matrix)).toEqual(['Shop owner']);
    expect(thingsOf(matrix)).toEqual(['Price list']);
  });

  test('an empty matrix has none', () => {
    expect(rolesOf(matrixOf([]))).toEqual([]);
    expect(thingsOf(matrixOf([]))).toEqual([]);
  });
});

describe('AC-17 and R8: the missing rows', () => {
  test('are in the order of the roles, and then of the things', () => {
    const matrix = matrixOf([
      ['Clerk', 'Invoice'],
      ['Guest', 'Order'],
      ['Boss', 'Log'],
    ]);
    // 3 roles x 3 things - 3 rows = 6
    expect(missingRows(matrix)).toEqual([
      { role: 'Clerk', thing: 'Order' },
      { role: 'Clerk', thing: 'Log' },
      { role: 'Guest', thing: 'Invoice' },
      { role: 'Guest', thing: 'Log' },
      { role: 'Boss', thing: 'Invoice' },
      { role: 'Boss', thing: 'Order' },
    ]);
  });

  test('a row in other letters is not missing', () => {
    const matrix = matrixOf([
      ['Clerk', 'Invoice'],
      ['Guest', 'Order'],
      ['CLERK', 'order'],
    ]);
    expect(missingRows(matrix)).toEqual([{ role: 'Guest', thing: 'Invoice' }]);
  });

  test.each([
    ['nothing in it', []],
    ['one row', [['Clerk', 'Invoice']]],
    [
      'every role with every thing',
      [
        ['Clerk', 'Invoice'],
        ['Guest', 'Invoice'],
      ],
    ],
  ])('there are none with %s', (_, rows) => {
    expect(missingRows(matrixOf(rows))).toEqual([]);
  });

  // Role 1 with Thing 1, Role 2 with Thing 2, and so on.
  const pairs = (number) =>
    Array.from({ length: number }, (_, i) => [
      `Role ${i + 1}`,
      `Thing ${i + 1}`,
    ]);

  test('all of them are there when they just fit', () => {
    // 14 x 14 = 196 rows, of which 14 are there.
    expect(missingRows(matrixOf(pairs(14)))).toHaveLength(182);
  });

  test('there are never more than fit in 200 rows', () => {
    // 15 x 15 = 225 rows. There is room for 200 - 15 = 185.
    const missing = missingRows(matrixOf(pairs(15)));
    expect(missing).toHaveLength(185);
    expect(missing[0]).toEqual({ role: 'Role 1', thing: 'Thing 2' });
    // Each role misses 14. 13 x 14 = 182, so the last is the third of role 14.
    expect(missing.at(-1)).toEqual({ role: 'Role 14', thing: 'Thing 3' });
  });

  test('a full matrix has no room for any', () => {
    // 199 things for one role, and a second role.
    const rows = Array.from({ length: 199 }, (_, i) => [
      'Clerk',
      `Thing ${i + 1}`,
    ]);
    const matrix = matrixOf([...rows, ['Guest', 'Thing 1']]);
    expect(missingRows(matrix)).toEqual([]);
  });
});

describe('R11: the whole matrix', () => {
  test('AC-24: a row for each thing and a column for each role', () => {
    const matrix = matrixOf([
      ['Manager', 'Order', 'YNNYN'],
      ['Clerk', 'Invoice', 'YYYNN'],
      ['manager', 'invoice', 'YNNYY', 'Drafts only'],
      ['Clerk', 'Order', 'NNNNN'],
    ]);
    expect(wholeMatrix(matrix)).toEqual({
      columns: ['Thing', 'Manager', 'Clerk'],
      rows: [
        ['Order', 'See, approve', 'Nothing'],
        ['Invoice', 'See, approve, delete', 'See, create, change'],
      ],
    });
  });

  test.each([
    ['YYYYY', 'See, create, change, approve, delete'],
    ['YNNNN', 'See'],
    ['NYNNY', 'Create, delete'],
    ['NNYNN', 'Change'],
    ['NNNYN', 'Approve'],
    ['NNNNY', 'Delete'],
    ['Y----', 'See'],
    ['NNNNN', 'Nothing'],
    ['-----', 'Nothing'],
    ['NN-N-', 'Nothing'],
    ['?????', 'Not decided'],
    ['?NNNN', 'Not decided'],
    ['YYYY?', 'Not decided'],
  ])('AC-24, AC-25: %s is "%s"', (answers, words) => {
    const matrix = matrixOf([['Clerk', 'Invoice', answers]]);
    expect(wholeMatrix(matrix).rows).toEqual([['Invoice', words]]);
  });

  test('AC-25: a role and a thing without a row are not decided', () => {
    const matrix = matrixOf([
      ['Clerk', 'Invoice', 'YYYYY'],
      ['Guest', 'Order', 'YNNNN'],
    ]);
    expect(wholeMatrix(matrix).rows).toEqual([
      ['Invoice', 'See, create, change, approve, delete', 'Not decided'],
      ['Order', 'Not decided', 'See'],
    ]);
  });

  test('of two rows about the same, the first one counts', () => {
    const matrix = matrixOf([
      ['Clerk', 'Invoice', 'YNNNN'],
      ['CLERK', 'invoice', 'YYYYY'],
    ]);
    expect(wholeMatrix(matrix)).toEqual({
      columns: ['Thing', 'Clerk'],
      rows: [['Invoice', 'See']],
    });
  });

  test('a row without a role or a thing is left out', () => {
    const matrix = matrixOf([
      ['Guest', '', 'YYYYY'],
      ['', 'Order', 'YYYYY'],
      ['Boss', '  ', 'YYYYY'],
      ['Clerk', 'Invoice', 'YNNNN'],
    ]);
    expect(wholeMatrix(matrix)).toEqual({
      columns: ['Thing', 'Clerk'],
      rows: [['Invoice', 'See']],
    });
  });
});

describe('AC-26: the table as Markdown', () => {
  const linesOf = (matrix) => toTable(matrix).trimEnd().split('\n');

  test('has the columns and the cells of the matrix', () => {
    expect(linesOf(INVOICES)).toEqual([
      '| Thing | Clerk | Manager |',
      '| --- | --- | --- |',
      '| Invoice | See, create, change | See, approve, delete |',
    ]);
  });

  test('a "|" in a name does not end the cell', () => {
    const matrix = matrixOf([['Clerk | day', 'In | out', 'NNNN?']]);
    expect(linesOf(matrix)).toEqual([
      '| Thing | Clerk \\| day |',
      '| --- | --- |',
      '| In \\| out | Not decided |',
    ]);
  });
});

test('names are the same apart from letter case and spaces around words', () => {
  const matrix = {
    rows: [
      { role: ' Sales  Rep ', thing: ' Price ' },
      { role: 'sales rep', thing: 'price list' },
      { role: 'Salesrep', thing: 'PRICE' },
    ].map((names, index) =>
      newRow(sheet, 'rows', `r${index}`, { ...names, see: 'yes' }),
    ),
  };
  expect(rolesOf(matrix)).toEqual(['Sales  Rep', 'Salesrep']);
  expect(thingsOf(matrix)).toEqual(['Price', 'price list']);
  expect(missingRows(matrix)).toEqual([
    { role: 'Salesrep', thing: 'price list' },
  ]);
});

test('200 rows that each name another role and thing are quick', () => {
  const matrix = matrixOf(
    Array.from({ length: 200 }, (_, index) => [
      `Role ${index}`,
      `Thing ${index}`,
    ]),
  );
  expect(cellCount(matrix)).toBe(40000);
  const start = performance.now();
  expect(wholeMatrix(matrix).rows).toHaveLength(200);
  expect(openPairs(matrix)).toHaveLength(39800);
  expect(performance.now() - start).toBeLessThan(1000);
});

test('an accent of its own makes no other name', () => {
  const matrix = matrixOf([
    ['Caf\u00e9', 'A'],
    ['Cafe\u0301', 'B'],
  ]);
  expect(rolesOf(matrix)).toHaveLength(1);
  expect(openPairs(matrix)).toEqual([]);
});

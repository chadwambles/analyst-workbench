import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { cellsIn, withCells } from './cells.js';
import { sheet } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const cellsOf = (formula, to = 'postgresql', from = 'excel') =>
  cellsIn({ formula, from, to });
const refsOf = (...given) => cellsOf(...given).map(({ ref }) => ref);
const itemWith = (formula, parts = {}) =>
  withCells({
    ...createItem(sheet, 'c1', NOW),
    to: 'postgresql',
    table: 'sales',
    ...parts,
    formula,
  });

describe('R8, AC-8: each different cell or range is asked for once', () => {
  test.each([
    ['in the order of the formula', '=C2*B2', ['C2', 'B2']],
    ['twice the same cell', '=B2*B2+C2', ['B2', 'C2']],
    ['with and without $', '=B2+$B2', ['B2']],
    ['with $ the first time', '=$B2+B2', ['$B2']],
    ['with every kind of $', '=B2+$B2+B$2', ['B2']],
    ['in capitals or not', '=b2*B2', ['b2']],
    ['a cell and its whole column', '=C2/SUM(C:C)', ['C2', 'C:C']],
    ['ranges', '=SUMIFS(C2:C500,A2:A500,"North")', ['C2:C500', 'A2:A500']],
    ['a range twice, once with $', '=SUM(C2:C9)/COUNT($C$2:$C$9)', ['C2:C9']],
    ['a cell on another sheet is another cell', '=B2*Tax!B2', ['B2', 'Tax!B2']],
    ['the name of a cell in a text', '="B2"&A2', ['A2']],
    [
      'INDEX and MATCH',
      '=INDEX(Products!B:B,MATCH(L2,Products!A:A,0))',
      ['Products!B:B', 'L2', 'Products!A:A'],
    ],
    ['no cells', '=TODAY()', []],
  ])('%s', (_, formula, refs) => {
    expect(refsOf(formula)).toEqual(refs);
  });

  test.each(['postgresql', 'sqlserver', 'mysql', 'dax'])('for %s', (to) => {
    expect(refsOf('=B2*C2', to)).toEqual(['B2', 'C2']);
  });

  test('from Google Sheets', () => {
    expect(refsOf('=COUNTUNIQUE(A2:A)', 'mysql', 'sheets')).toEqual(['A2:A']);
  });

  test.each([
    ['Google Sheets', '=B2*C2', 'sheets', 'excel'],
    ['Excel', '=B2*C2', 'excel', 'sheets'],
    ['SQL, when it is not closed', '=SUM(B2', 'postgresql', 'excel'],
    ['DAX, when a part is missing', '=B2*', 'dax', 'excel'],
    ['SQL, without a formula', '', 'mysql', 'excel'],
  ])('nothing is asked for %s', (_, formula, to, from) => {
    expect(cellsOf(formula, to, from)).toEqual([]);
  });
});

describe('R8: a range of several columns asks for the ones that are used', () => {
  test.each([
    [
      '=VLOOKUP(E2,A2:D500,3,FALSE)',
      ['E2', 'The first column of A2:D500', 'The third column of A2:D500'],
    ],
    [
      '=VLOOKUP(E2,$A$2:$D$500,3,FALSE)',
      [
        'E2',
        'The first column of $A$2:$D$500',
        'The third column of $A$2:$D$500',
      ],
    ],
    [
      '=VLOOKUP(E2,Products!A:C,2,FALSE)',
      [
        'E2',
        'The first column of Products!A:C',
        'The second column of Products!A:C',
      ],
    ],
    [
      '=VLOOKUP(E2,A2:Z500,10,FALSE)',
      ['E2', 'The first column of A2:Z500', 'The tenth column of A2:Z500'],
    ],
    [
      '=VLOOKUP(E2,A2:Z500,11,FALSE)',
      ['E2', 'The first column of A2:Z500', 'Column 11 of A2:Z500'],
    ],
    ['=VLOOKUP(E2,A2:D500,1,FALSE)', ['E2', 'The first column of A2:D500']],
  ])('%s', (formula, refs) => {
    expect(refsOf(formula)).toEqual(refs);
  });
});

describe('R8, R9: a column, or one value', () => {
  test.each([
    ['a formula about a row', '=B2*C2', { B2: 'column', C2: 'column' }],
    ['$ in front of the letter only', '=$B2*2', { $B2: 'column' }],
    ['$ in front of both', '=B2*$F$2', { B2: 'column', $F$2: 'value' }],
    [
      '$ in front of the row number only',
      '=B2*F$2',
      { B2: 'column', F$2: 'value' },
    ],
    [
      'a cell in a condition of a total',
      '=SUMIFS(C:C,B:B,">="&F1)',
      { 'C:C': 'column', 'B:B': 'column', F1: 'value' },
    ],
    [
      'a range with $',
      '=C2/SUM($C$2:$C$9)',
      { C2: 'column', '$C$2:$C$9': 'column' },
    ],
  ])('%s', (_, formula, needs) => {
    const found = Object.fromEntries(
      cellsOf(formula).map((one) => [one.ref, one.needs]),
    );
    expect(found).toEqual(needs);
  });
});

describe('R8, AC-9: what is filled in', () => {
  test.each([
    ['a table name', '=SUM(Sales[Amount])', 'Sales[Amount]', 'Sales', 'Amount'],
    [
      'a column with a space',
      '=SUM(Sales[Order date])',
      'Sales[Order date]',
      'Sales',
      'Order date',
    ],
    ['another sheet', '=SUM(Products!A:A)', 'Products!A:A', 'Products', ''],
    [
      'a sheet with a space',
      "=SUM('Price list'!A2:A9)",
      "'Price list'!A2:A9",
      'Price list',
      '',
    ],
    [
      'a sheet with an apostrophe',
      "=SUM('Bob''s list'!A2:A9)",
      "'Bob''s list'!A2:A9",
      "Bob's list",
      '',
    ],
    ['nothing for a cell', '=B2*2', 'B2', '', ''],
  ])('%s', (_, formula, ref, table, column) => {
    expect(cellsOf(formula)).toEqual([
      expect.objectContaining({ ref, needs: 'column', table, column }),
    ]);
  });

  test('a lookup on another sheet names it for each of its columns', () => {
    const tables = cellsOf('=VLOOKUP(E2,Products!A:C,2,FALSE)').map(
      ({ table }) => table,
    );
    expect(tables).toEqual(['', 'Products', 'Products']);
  });
});

describe('R8: the rows of "What each cell is"', () => {
  test('a new row has the table of the conversion, and no answers yet', () => {
    const { refs } = itemWith('=B2*C2');
    expect(refs).toEqual(
      ['B2', 'C2'].map((ref) => ({
        id: expect.any(String),
        ref,
        table: 'sales',
        column: '',
        kind: '',
        value: '',
        empties: '',
      })),
    );
    expect(new Set(refs.map(({ id }) => id)).size).toBe(2);
    expect(refs.every(({ id }) => id !== '')).toBe(true);
  });

  test('AC-9: a table name in the formula goes before that of the conversion', () => {
    expect(itemWith('=SUM(Orders[Amount])').refs).toMatchObject([
      { ref: 'Orders[Amount]', table: 'Orders', column: 'Amount' },
    ]);
  });

  test('there is no table without a name for it', () => {
    expect(itemWith('=B2*2', { table: '' }).refs).toMatchObject([
      { ref: 'B2', table: '' },
    ]);
  });

  const filled = (item) => ({
    ...item,
    refs: item.refs.map((row) => ({
      ...row,
      table: 'orders',
      column: `column ${row.ref}`,
      kind: 'whole',
      empties: 'no',
    })),
  });

  test('a cell that stays keeps everything, also in another place', () => {
    const item = filled(itemWith('=B2*C2'));
    const [first, second] = item.refs;
    const { refs } = withCells({ ...item, formula: '=C2+D2+B2' });
    expect(refs.map(({ ref }) => ref)).toEqual(['C2', 'D2', 'B2']);
    expect(refs[0]).toEqual(second);
    expect(refs[1]).toMatchObject({ table: 'sales', column: '', kind: '' });
    expect(refs[2]).toEqual(first);
    expect(new Set(refs.map(({ id }) => id)).size).toBe(3);
  });

  test('a cell that is gone goes', () => {
    const item = filled(itemWith('=B2*C2'));
    expect(withCells({ ...item, formula: '=C2*2' }).refs).toEqual([
      item.refs[1],
    ]);
  });

  test.each(['=$B2*2', '=b2*2'])(
    'AC-8: B2 keeps its column when it becomes %s',
    (formula) => {
      const item = filled(itemWith('=B2*2'));
      const { id } = item.refs[0];
      expect(withCells({ ...item, formula }).refs).toMatchObject([
        { id, table: 'orders', column: 'column B2', kind: 'whole' },
      ]);
    },
  );

  test('a second time changes nothing, and the item it gets stays as it is', () => {
    const item = filled(itemWith('=B2*C2'));
    const before = structuredClone(item);
    expect(withCells(item)).toEqual(before);
    withCells({ ...item, formula: '=D2' });
    expect(item).toEqual(before);
  });
});

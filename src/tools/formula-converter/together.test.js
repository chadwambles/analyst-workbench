// Which cells belong together, where each is in the formula, and what stays while somebody
// types. R8 and R9 in specs/formula-converter.md.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import {
  cellsIn,
  complete,
  isSheetProgram,
  placesIn,
  plainRef,
  tablesIn,
  withCells,
} from './cells.js';
import { convert } from './convert.js';
import { askedOf, nextStep, sheet } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const itemWith = (formula, own = {}) =>
  withCells({
    ...createItem(sheet, 'c1', NOW),
    to: 'postgresql',
    table: 'sales',
    ...own,
    formula,
  });
const refsOf = (rows) => rows.map(({ ref }) => ref);
const seen = (item) => {
  const { main, others } = tablesIn(item);
  return {
    main: refsOf(main),
    others: others.map(({ id, isLookup, rows }) => [
      id,
      isLookup,
      ...refsOf(rows),
    ]),
  };
};
const asked = (formula) =>
  cellsIn({ formula, from: 'excel', to: 'mysql' }).map(({ ref }) => ref);

describe('R8: the cells of another table are together', () => {
  test.each([
    [
      'the table of VLOOKUP',
      '=VLOOKUP(A2,Products!A:C,2,FALSE)+B2',
      ['A2', 'B2'],
      [
        [
          '1',
          true,
          'The first column of Products!A:C',
          'The second column of Products!A:C',
        ],
      ],
    ],
    [
      'only the table of VLOOKUP, also when it looks for a range',
      '=VLOOKUP(A2:A9,F:G,1,FALSE)',
      ['A2:A9'],
      [['1', true, 'The first column of F:G']],
    ],
    [
      'both columns of XLOOKUP, on the same sheet too',
      '=XLOOKUP(A2:A9,F:F,G:G,H2:H9)',
      ['A2:A9', 'H2:H9'],
      [['1', true, 'F:F', 'G:G']],
    ],
    [
      'INDEX with MATCH',
      '=INDEX(G:G,MATCH(A2:A9,F:F,0))',
      ['A2:A9'],
      [['1', true, 'G:G', 'F:F']],
    ],
    ['INDEX with a number is no lookup', '=INDEX(G:G,3)', ['G:G'], []],
    [
      'INDEX with another function is no lookup',
      '=INDEX(G:G,MAX(F2:F9))',
      ['G:G', 'F2:F9'],
      [],
    ],
    [
      'MATCH in another function is no lookup',
      '=SUM(G:G,MATCH(A2,F:F,0))',
      ['G:G', 'A2', 'F:F'],
      [],
    ],
    [
      'another sheet, in capitals or not',
      '=B2*Tax!B2+TAX!C2',
      ['B2'],
      [['=tax', false, 'Tax!B2', 'TAX!C2']],
    ],
    ['the only sheet there is', '=Tax!B2*2', ['Tax!B2'], []],
    [
      'the first of two other sheets',
      '=Tax!B2*Rates!C2',
      ['Tax!B2'],
      [['=rates', false, 'Rates!C2']],
    ],
    [
      'one value goes with the first table',
      '=$F$2*Tax!B2*Rates!C2',
      ['$F$2', 'Tax!B2'],
      [['=rates', false, 'Rates!C2']],
    ],
    [
      'a lookup alone leaves the first table empty',
      '=XLOOKUP("x",F:F,G:G)',
      [],
      [['1', true, 'F:F', 'G:G']],
    ],
  ])('%s', (_, formula, main, others) => {
    expect(seen(itemWith(formula))).toEqual({ main, others });
  });

  test('each lookup has its own number, and a column stays with the first', () => {
    expect(seen(itemWith('=XLOOKUP(A2,F:F,G:G)+XLOOKUP(A2,F:F,H:H)'))).toEqual({
      main: ['A2'],
      others: [
        ['1', true, 'F:F', 'G:G'],
        ['2', true, 'H:H'],
      ],
    });
  });

  test('from Google Sheets, a range without an end', () => {
    const item = itemWith('=XLOOKUP(A2,F2:F,G2:G)', { from: 'sheets' });
    expect(seen(item)).toEqual({
      main: ['A2'],
      others: [['1', true, 'F2:F', 'G2:G']],
    });
  });

  test('while the formula cannot be read, the names say what is together', () => {
    const row = (ref, table, kind = '') => ({ ref, table, kind });
    const item = {
      ...itemWith('=A2+('),
      refs: [
        row('A2', 'sales'),
        row('B2', ''),
        row('C2', 'products'),
        row('$F$2', 'stock', 'value'),
        row('D2', 'stock'),
        row('E2', 'products'),
      ],
    };
    expect(seen(item)).toEqual({
      main: ['A2', 'B2', '$F$2'],
      others: [
        ['1', true, 'C2', 'E2'],
        ['2', true, 'D2'],
      ],
    });
  });
});

describe('R8: which columns of a range are asked for', () => {
  test.each([
    ['=VLOOKUP(E2,A2:D500,0,FALSE)', ['E2', 'A2:D500']],
    ['=VLOOKUP(E2,A2:D500,1.5,FALSE)', ['E2', 'A2:D500']],
    ['=VLOOKUP(E2,A2:D500,B2,FALSE)', ['E2', 'A2:D500', 'B2']],
    ['=VLOOKUP(E2,A2:D500,5,FALSE)', ['E2', 'A2:D500']],
    ['=HLOOKUP(E2,A2:D500,2,FALSE)', ['E2', 'A2:D500']],
    ['=VLOOKUP(E2,A2,1,FALSE)', ['E2', 'A2']],
    [
      '=VLOOKUP(E2,2:9,3,FALSE)',
      ['E2', 'The first column of 2:9', 'The third column of 2:9'],
    ],
    [
      '=VLOOKUP(E2, A2:D500 ,2,FALSE)',
      ['E2', 'The first column of A2:D500', 'The second column of A2:D500'],
    ],
    [
      '=[@Amount]/SUM(Sales[Amount])+Sales[@Amount]',
      ['[@Amount]', 'Sales[Amount]', 'Sales[@Amount]'],
    ],
  ])('%s', (formula, refs) => {
    expect(asked(formula)).toEqual(refs);
  });

  test('R9: only the condition is one value, not what is counted in', () => {
    const needs = cellsIn({
      formula: '=COUNTIF(TRIM(B2),">"&F1)',
      from: 'excel',
      to: 'mysql',
    }).map((cell) => [cell.ref, cell.needs, cell.says]);
    expect(needs).toEqual([
      ['B2', 'column', 'Which column is B2?'],
      ['F1', 'value', 'Which value is F1?'],
    ]);
  });
});

describe('where each cell is in the formula', () => {
  test.each([
    ['=B2*C2+$B2', { B2: ['B2', '$B2'], C2: ['C2'] }],
    ['= B2 * C2 ', { B2: ['B2'], C2: ['C2'] }],
    [
      '=VLOOKUP(E2,A2:Z500,11,FALSE)',
      {
        E2: ['E2'],
        'The first column of A2:Z500': ['A2:Z500'],
        'Column 11 of A2:Z500': ['A2:Z500'],
      },
    ],
    [
      "=VLOOKUP(E2,'#1'!A:C,2,FALSE)",
      {
        E2: ['E2'],
        "The first column of '#1'!A:C": ["'#1'!A:C"],
        "The second column of '#1'!A:C": ["'#1'!A:C"],
      },
    ],
  ])('%s', (formula, expected) => {
    const places = placesIn({ formula, from: 'excel' });
    const words = Object.entries(places).map(([ref, all]) => [
      ref,
      all.map(({ from, to }) => formula.slice(from, to)),
    ]);
    expect(Object.fromEntries(words)).toEqual(expected);
  });

  test('from Google Sheets, and nothing when it cannot be read', () => {
    expect(placesIn({ formula: '=SUM(A2:A)', from: 'sheets' })).toEqual({
      'A2:A': [{ from: 5, to: 9 }],
    });
    expect(placesIn({ formula: '=SUM(A2', from: 'excel' })).toEqual({});
  });
});

describe('R8: what stays while somebody types', () => {
  test.each([
    [' $B$2 ', 'b2'],
    ["'A $x'!$B$2", "'a $x'!b2"],
    [' Sales[US $] ', 'sales[us $]'],
  ])('%s is found again as %s', (ref, plain) => {
    expect(plainRef(ref)).toBe(plain);
  });

  const filled = (formula) => {
    const item = itemWith(formula);
    return {
      ...item,
      refs: item.refs.map((row) => ({ ...row, column: `the ${row.ref}` })),
    };
  };
  test('a cell keeps its answers under its new name', () => {
    const { refs } = withCells({ ...filled('=B2*2'), formula: '=$B2*2' });
    expect(refs).toMatchObject([{ ref: '$B2', column: 'the B2' }]);
  });
  test('a cell that did not change is the same one', () => {
    const item = filled('=B2*C2');
    expect(withCells(item).refs[0]).toBe(item.refs[0]);
  });
  test('a cell of a moment ago comes back', () => {
    const [b2] = filled('=B2').refs;
    const { refs } = withCells(itemWith('=C2'), [b2]);
    expect(refsOf(refs)).toEqual(['C2']);
    expect(
      withCells({ ...itemWith('=C2'), formula: '=B2' }, [b2]).refs,
    ).toEqual([b2]);
  });
  test.each([
    ['a formula that is not finished', { formula: '=B2*(' }],
    ['another sheet program', { to: 'sheets' }],
    ['no program yet', { to: '' }],
  ])('%s changes nothing', (_, change) => {
    const item = { ...filled('=B2*C2'), ...change };
    expect(withCells(item)).toBe(item);
  });
  test('a formula without cells has no rows', () => {
    const item = { ...filled('=B2*C2'), formula: '=TODAY()' };
    expect(withCells(item).refs).toEqual([]);
  });
  test('a second table on the same sheet does not get the name of the first', () => {
    const { refs } = itemWith('=XLOOKUP(A2,F:F,G:G)');
    expect(refs.map(({ table }) => table)).toEqual(['sales', '', '']);
  });
  test('one value has no table', () => {
    expect(itemWith('=B2*$F$2').refs).toMatchObject([
      { table: 'sales', kind: '' },
      { table: '', kind: 'value' },
    ]);
  });
  test('without saved rows, the same ones are made each time', () => {
    const item = { ...itemWith('=B2*$C2'), refs: [] };
    expect(complete(item).refs.map(({ id }) => id)).toEqual([
      'cell-b2',
      'cell-c2',
    ]);
  });
  test('Excel and Google Sheets are the two sheet programs', () => {
    expect(['excel', 'sheets', 'dax', ''].map(isSheetProgram)).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
});

describe('R3, R9: what is asked about a cell', () => {
  const rowOf = (item, ref) => item.refs.find((row) => row.ref === ref);
  test.each([
    [
      '=B2*$F$2',
      '$F$2',
      { kind: '' },
      {
        part: 'kind',
        ask: '$F$2 stays the same for every row. Which value is it?',
      },
    ],
    [
      '=B2*$F$2',
      '$F$2',
      { kind: 'value' },
      { part: 'value', ask: 'Which value is $F$2?' },
    ],
    [
      '=SUMIFS(C:C,B:B,">="&F1)',
      'F1',
      { kind: '' },
      { part: 'value', ask: 'Which value is F1?' },
    ],
    [
      '=B2*2',
      'B2',
      { column: 'price' },
      { part: 'kind', ask: 'What kind of column is B2?' },
    ],
  ])('%s, %s with %j', (formula, ref, own, expected) => {
    const item = itemWith(formula);
    expect(askedOf(item, { ...rowOf(item, ref), ...own })).toEqual(expected);
  });

  test('"The" in the name of a sheet stays as it is', () => {
    expect(nextStep(itemWith("='Over The top'!B2*2"))).toMatchObject({
      message: "Which column is 'Over The top'!B2?",
      action: "Go to 'Over The top'!B2",
    });
  });

  test('R13: spaces around how it was tried are left out of a text file', () => {
    const item = { ...itemWith('=B2*2'), tested: 'yes', testedNote: ' March ' };
    expect(sheet.text.forFiles(item).tested).toBe('Yes, March');
  });

  test('an answer is the same one until something changes', () => {
    const item = itemWith('=B2*2');
    expect(convert(structuredClone(item))).toBe(convert(item));
    expect(convert({ ...item, formula: '=B2+' }).problem).not.toBeNull();
  });
});

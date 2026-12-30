import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { formulasFor, isCell, quotedSheet } from './formulas.js';
import { sheet, withFound, withTable } from './logic.js';
import { readTable } from './tables.js';

// "My sheet uses ;" has no place in "Data" of the spec yet: see the notes. This is the
// only line to change when it has a name.
const USES_SEMICOLONS = { semicolon: 'yes' };

const PRICES = ['ID', 'Name', 'Price'];
const fill = (columns, count) => ({
  columns,
  rows: Array.from({ length: count }, (_, nr) =>
    columns.map((name) => `${name} ${nr + 1}`),
  ),
});

// As in the example of the spec: 89 rows from A2 on end in row 90.
function lookup(parts = {}) {
  const {
    first = fill(['ID'], 3),
    second = fill(PRICES, 89),
    bring = ['Price'],
    ...choices
  } = parts;
  const pasted = withTable(
    withTable(
      createItem(sheet, 'l1', '2027-05-20T09:00:00.000Z'),
      'first',
      first,
    ),
    'second',
    second,
  );
  return withFound(
    {
      ...pasted,
      sheet: 'Prices',
      none: 'not found',
      find: 'ID',
      match: 'ID',
      ...choices,
      columns: pasted.columns.map((column) => ({
        ...column,
        bring:
          column.table === 'second' && bring.includes(column.name)
            ? 'yes'
            : 'no',
      })),
    },
    { first, second },
  );
}
// { xlookup, index, vlookup } of the first column to bring back.
const formulasOf = (parts) =>
  Object.fromEntries(
    formulasFor(lookup(parts))[0].formulas.map(({ id, formula }) => [
      id,
      formula,
    ]),
  );
const STEPS = { mode: 'steps', findKind: 'number', matchKind: 'number' };

describe('AC-20: the three formulas', () => {
  test('an exact match', () => {
    expect(formulasOf()).toEqual({
      xlookup: '=XLOOKUP(A2,Prices!$A$2:$A$90,Prices!$C$2:$C$90,"not found")',
      index:
        '=IFNA(INDEX(Prices!$C$2:$C$90,MATCH(A2,Prices!$A$2:$A$90,0)),"not found")',
      vlookup: '=IFNA(VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE),"not found")',
    });
  });

  test('AC-16: steps', () => {
    expect(formulasOf(STEPS)).toEqual({
      xlookup:
        '=XLOOKUP(A2,Prices!$A$2:$A$90,Prices!$C$2:$C$90,"not found",-1)',
      index:
        '=IFNA(INDEX(Prices!$C$2:$C$90,MATCH(A2,Prices!$A$2:$A$90,1)),"not found")',
      vlookup: '=IFNA(VLOOKUP(A2,Prices!$A$2:$C$90,3,TRUE),"not found")',
    });
  });

  test('an exact match without a text for nothing found', () => {
    expect(formulasOf({ none: '' })).toEqual({
      xlookup: '=XLOOKUP(A2,Prices!$A$2:$A$90,Prices!$C$2:$C$90)',
      index: '=INDEX(Prices!$C$2:$C$90,MATCH(A2,Prices!$A$2:$A$90,0))',
      vlookup: '=VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE)',
    });
  });

  test('AC-16: steps without that text keep the empty part', () => {
    expect(formulasOf({ ...STEPS, none: '' })).toEqual({
      xlookup: '=XLOOKUP(A2,Prices!$A$2:$A$90,Prices!$C$2:$C$90,,-1)',
      index: '=INDEX(Prices!$C$2:$C$90,MATCH(A2,Prices!$A$2:$A$90,1))',
      vlookup: '=VLOOKUP(A2,Prices!$A$2:$C$90,3,TRUE)',
    });
  });

  test('they are the same for Google Sheets', () => {
    expect(formulasOf({ program: 'sheets' })).toEqual(formulasOf());
  });

  test('each one says where it works', () => {
    const [{ name, formulas, left }] = formulasFor(lookup());
    expect(name).toBe('Price');
    expect(left).toBeNull();
    expect(
      Object.fromEntries(formulas.map(({ id, worksIn }) => [id, worksIn])),
    ).toEqual({
      xlookup: 'Excel 2021 or newer, Microsoft 365, Google Sheets',
      index: 'Every version. IFNA needs Excel 2013',
      vlookup: 'Every version. IFNA needs Excel 2013',
    });
  });

  test('each column to bring back has its own', () => {
    const all = formulasFor(lookup({ bring: ['Price', 'Name'] }));
    expect(all.map(({ name }) => name)).toEqual(['Name', 'Price']);
    const xlookups = all.map(
      ({ formulas }) => formulas.find(({ id }) => id === 'xlookup').formula,
    );
    expect(xlookups).toEqual([
      '=XLOOKUP(A2,Prices!$A$2:$A$90,Prices!$B$2:$B$90,"not found")',
      '=XLOOKUP(A2,Prices!$A$2:$A$90,Prices!$C$2:$C$90,"not found")',
    ]);
  });

  test('without anything to bring back there are none', () => {
    expect(formulasFor(lookup({ bring: [] }))).toEqual([]);
  });

  test('AC-8: they are the same after a refresh', () => {
    const item = lookup();
    expect(formulasFor(JSON.parse(JSON.stringify(item)))).toEqual(
      formulasFor(item),
    );
  });
});

describe('R12: the text for nothing found', () => {
  test.each([
    ['say "no"', '"say ""no"""'],
    ['"', '""""'],
    ['not found, sorry', '"not found, sorry"'],
    ['=1+1', '"=1+1"'],
    ['Não há 🙂', '"Não há 🙂"'],
    ['0', '"0"'],
  ])('%j', (none, words) => {
    expect(formulasOf({ none })).toEqual({
      xlookup: `=XLOOKUP(A2,Prices!$A$2:$A$90,Prices!$C$2:$C$90,${words})`,
      index: `=IFNA(INDEX(Prices!$C$2:$C$90,MATCH(A2,Prices!$A$2:$A$90,0)),${words})`,
      vlookup: `=IFNA(VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE),${words})`,
    });
  });
});

describe('R12: where the tables are', () => {
  test('the value to find is in the column to match, not always in A', () => {
    const first = fill(['Order', 'Date', 'ID'], 3);
    expect(formulasOf({ first, none: '' }).xlookup).toBe(
      '=XLOOKUP(C2,Prices!$A$2:$A$90,Prices!$C$2:$C$90)',
    );
    // From D7 on, the third column is F.
    expect(formulasOf({ first, firstCell: 'D7', none: '' }).xlookup).toBe(
      '=XLOOKUP(F7,Prices!$A$2:$A$90,Prices!$C$2:$C$90)',
    );
  });

  test('the second table can start in another cell', () => {
    // Three rows from row 5 on end in row 7. D, E and F are its columns.
    const parts = { second: fill(PRICES, 3), secondCell: 'D5', none: '' };
    expect(formulasOf(parts)).toEqual({
      xlookup: '=XLOOKUP(A2,Prices!$D$5:$D$7,Prices!$F$5:$F$7)',
      index: '=INDEX(Prices!$F$5:$F$7,MATCH(A2,Prices!$D$5:$D$7,0))',
      vlookup: '=VLOOKUP(A2,Prices!$D$5:$F$7,3,FALSE)',
    });
  });

  test('the column after Z is AA', () => {
    const parts = { second: fill(PRICES, 3), secondCell: 'Z2', none: '' };
    expect(formulasOf(parts)).toEqual({
      xlookup: '=XLOOKUP(A2,Prices!$Z$2:$Z$4,Prices!$AB$2:$AB$4)',
      index: '=INDEX(Prices!$AB$2:$AB$4,MATCH(A2,Prices!$Z$2:$Z$4,0))',
      vlookup: '=VLOOKUP(A2,Prices!$Z$2:$AB$4,3,FALSE)',
    });
  });

  test('VLOOKUP starts and counts at the column to match', () => {
    const second = fill(['Color', 'ID', 'Name', 'Price'], 3);
    // B, C and D: Price is the third.
    expect(formulasOf({ second, none: '' }).vlookup).toBe(
      '=VLOOKUP(A2,Prices!$B$2:$D$4,3,FALSE)',
    );
  });

  test('one row', () => {
    expect(formulasOf({ second: fill(PRICES, 1), none: '' }).index).toBe(
      '=INDEX(Prices!$C$2:$C$2,MATCH(A2,Prices!$A$2:$A$2,0))',
    );
  });

  test('empty rows in between are counted', () => {
    // Row 2 and 3, an empty row 4, and row 5.
    const second = readTable(
      'ID\tName\tPrice\nP-01\ta\t1\nP-02\tb\t2\n\t\t\nP-03\tc\t3\n',
      'second',
    );
    expect(formulasOf({ second, none: '' }).xlookup).toBe(
      '=XLOOKUP(A2,Prices!$A$2:$A$5,Prices!$C$2:$C$5)',
    );
  });

  test('without the name of a sheet, it is the same sheet', () => {
    expect(formulasOf({ sheet: '', secondCell: 'F2' })).toEqual({
      xlookup: '=XLOOKUP(A2,$F$2:$F$90,$H$2:$H$90,"not found")',
      index: '=IFNA(INDEX($H$2:$H$90,MATCH(A2,$F$2:$F$90,0)),"not found")',
      vlookup: '=IFNA(VLOOKUP(A2,$F$2:$H$90,3,FALSE),"not found")',
    });
  });
});

describe('AC-21: to the left', () => {
  const second = fill(['Price', 'ID', 'Name'], 89);

  test('VLOOKUP is not offered, and a line says why', () => {
    const [{ formulas, left }] = formulasFor(lookup({ second, none: '' }));
    expect(left).toBe("VLOOKUP can't look to the left, so it isn't offered.");
    expect(
      Object.fromEntries(formulas.map(({ id, formula }) => [id, formula])),
    ).toEqual({
      xlookup: '=XLOOKUP(A2,Prices!$B$2:$B$90,Prices!$A$2:$A$90)',
      index: '=INDEX(Prices!$A$2:$A$90,MATCH(A2,Prices!$B$2:$B$90,0))',
    });
  });

  test('a column to the right still has it', () => {
    const all = formulasFor(lookup({ second, bring: ['Price', 'Name'] }));
    expect(
      all.map(({ name, left, formulas }) => [
        name,
        left === null,
        formulas.some(({ id }) => id === 'vlookup'),
      ]),
    ).toEqual([
      ['Price', false, false],
      ['Name', true, true],
    ]);
  });
});

test.each([{}, { none: '' }, { program: 'sheets' }, { sheet: '' }])(
  'AC-22: an exact match is asked for with %j',
  (parts) => {
    const { xlookup, index, vlookup } = formulasOf(parts);
    expect(vlookup).toMatch(/,3,FALSE\)/);
    expect(index).toMatch(/,0\)\)/);
    // For XLOOKUP, leaving out the match mode asks for an exact match.
    expect(xlookup).not.toMatch(/-1\)$/);
    expect(vlookup).not.toContain('TRUE');
  },
);

describe('AC-23: the name of a sheet', () => {
  test("It's 2027", () => {
    expect(quotedSheet("It's 2027")).toBe("'It''s 2027'");
    expect(formulasOf({ sheet: "It's 2027", none: '' })).toEqual({
      xlookup: "=XLOOKUP(A2,'It''s 2027'!$A$2:$A$90,'It''s 2027'!$C$2:$C$90)",
      index:
        "=INDEX('It''s 2027'!$C$2:$C$90,MATCH(A2,'It''s 2027'!$A$2:$A$90,0))",
      vlookup: "=VLOOKUP(A2,'It''s 2027'!$A$2:$C$90,3,FALSE)",
    });
  });

  test.each([
    ['Prices', 'Prices'],
    ['prices', 'prices'],
    ['RCA', 'RCA'],
    ['Trues', 'Trues'],
    ['2027', "'2027'"],
    ['Q1', "'Q1'"],
    ['A1', "'A1'"],
    ['Prices2', "'Prices2'"],
    ['RC', "'RC'"],
    ['rc', "'rc'"],
    ['TRUE', "'TRUE'"],
    ['true', "'true'"],
    ['FALSE', "'FALSE'"],
    ['Price list', "'Price list'"],
    ['Price-list', "'Price-list'"],
    ['Price_list', "'Price_list'"],
    ['Price.list', "'Price.list'"],
    ['=Prices', "'=Prices'"],
    ["a''b", "'a''''b'"],
    ['Prices 🙂', "'Prices 🙂'"],
  ])('%s is %s', (name, quoted) => {
    expect(quotedSheet(name)).toBe(quoted);
  });
});

describe('AC-24: "My sheet uses ;"', () => {
  test('every formula has ; between its parts', () => {
    expect(formulasOf(USES_SEMICOLONS)).toEqual({
      xlookup: '=XLOOKUP(A2;Prices!$A$2:$A$90;Prices!$C$2:$C$90;"not found")',
      index:
        '=IFNA(INDEX(Prices!$C$2:$C$90;MATCH(A2;Prices!$A$2:$A$90;0));"not found")',
      vlookup: '=IFNA(VLOOKUP(A2;Prices!$A$2:$C$90;3;FALSE);"not found")',
    });
  });

  test('also for steps, with the empty part', () => {
    expect(formulasOf({ ...USES_SEMICOLONS, ...STEPS, none: '' })).toEqual({
      xlookup: '=XLOOKUP(A2;Prices!$A$2:$A$90;Prices!$C$2:$C$90;;-1)',
      index: '=INDEX(Prices!$C$2:$C$90;MATCH(A2;Prices!$A$2:$A$90;1))',
      vlookup: '=VLOOKUP(A2;Prices!$A$2:$C$90;3;TRUE)',
    });
  });

  test('a comma in a text or in the name of a sheet stays', () => {
    const parts = { ...USES_SEMICOLONS, none: 'no, sorry', sheet: 'A, B' };
    expect(formulasOf(parts).xlookup).toBe(
      `=XLOOKUP(A2;'A, B'!$A$2:$A$90;'A, B'!$C$2:$C$90;"no, sorry")`,
    );
  });
});

describe('R7: the address of a cell', () => {
  test.each(['A1', 'A2', 'Z9', 'AA10', 'XFD1048576'])('%s is one', (text) => {
    expect(isCell(text)).toBe(true);
  });

  test.each([
    '',
    '   ',
    'A',
    '2',
    'A0',
    '2A',
    'A-2',
    'A2:B3',
    'A 2',
    'A2.5',
    'Prices!A2',
    '=A2',
    'ZZZZ1',
    'A99999999',
    'É2',
  ])('%j is not', (text) => {
    expect(isCell(text)).toBe(false);
  });
});

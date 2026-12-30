// What formula-checker proved wrong in the finished rules, on 30 December 2026. What a real
// Excel says about it was looked up in one.
import { describe, expect, test } from 'vitest';
import { findIn } from './find.js';
import { whatToDo } from './say.js';
import { bookFrom } from './testBook.js';

// { sheet: { cell: value } } gives [[kind, place, detail]].
const found = (cells, ...kinds) =>
  findIn(bookFrom({ Costs: cells }))
    .findings.filter(({ kind }) => kinds.includes(kind))
    .map(({ kind, place, detail }) => [kind, place, detail]);
const MONTHS = {
  ...{ B2: 10, C2: 20, D2: 30, E2: 40, F2: 50 },
  ...{ B3: 5, C3: 6, D3: 7, E3: 8, F3: 9 },
};

describe('a number typed over a formula', () => {
  test('in a row of totals, with numbers right above it', () => {
    const totals = { B4: '=B2+B3', C4: '=C2+C3', E4: '=E2+E3', F4: '=F2+F3' };
    expect(found({ ...MONTHS, ...totals, D4: 99 }, 'typed')).toEqual([
      ['typed', 'D4', '=D2+D3'],
    ]);
  });
  const LINES = {
    ...{ B2: 1, C2: 5, D2: '=B2*C2', B3: 2, C3: 5, D3: '=B3*C3' },
    ...{ B4: 3, C4: 5, D4: '=B4*C4', A5: 'Shipping', D5: 25 },
    D6: '=SUM(D2:D5)',
  };
  test('not for shipping under the lines of an invoice', () => {
    expect(found(LINES, 'typed')).toEqual([]);
    expect(found({ ...LINES, B5: 4, C5: 5 }, 'typed')).toEqual([
      ['typed', 'D5', '=B5*C5'],
    ]);
  });
});

test('a subtotal with plus signs is no odd one out, and another sign is', () => {
  const rows = Object.fromEntries(
    [2, 3, 4, 6, 7, 8].flatMap((row) => [
      [`B${row}`, row],
      [`C${row}`, 5],
      [`D${row}`, `=B${row}*C${row}`],
    ]),
  );
  expect(found({ ...rows, D5: '=D2+D3+D4' }, 'differs')).toEqual([]);
  for (const other of ['=B5+C5', '=D3-D4'])
    expect(found({ ...rows, B5: 1, C5: 2, D5: other }, 'differs')).toHaveLength(
      1,
    );
});

describe('a total that leaves out rows', () => {
  const total = (cells) => found(cells, 'total').map(([, place]) => place);
  const HOURS = { B2: 8, B3: 7, B4: 6, B5: '=SUM(B2:B4)' };
  test.each([
    ['a date above it', { ...HOURS, B1: { value: 46388, isDate: true } }],
    ['a month above it', { ...HOURS, A1: 'Month', B1: 1 }],
    [
      'weeks above it',
      { B1: 28, C1: 29, B2: 8, C2: 9, B3: '=SUM(B2:B2)', C3: '=SUM(C2:C2)' },
    ],
    [
      'costs under the sales, with a profit',
      { B2: 900, B3: 10, B4: 20, B5: '=SUM(B3:B4)', B6: '=B2-B5' },
    ],
    [
      'a gross profit above it',
      {
        ...{ B2: 900, B3: 100, B4: '=B2-B3', B5: 10, B6: 20 },
        ...{ B7: '=SUM(B5:B6)', B8: '=B4-B7' },
      },
    ],
    [
      'numbers of employees',
      { A1: 'Employee', A2: 1026, B2: 4, C2: 5, D2: '=SUM(B2:C2)' },
    ],
    [
      'a # above the numbers',
      { A1: '#', A2: 3, B2: 4, C2: 5, D2: '=SUM(B2:C2)' },
    ],
  ])('not with %s', (_, cells) => expect(total(cells)).toEqual([]));
  test.each([
    ['a number above it', { ...HOURS, B1: 5 }, 'B5'],
    [
      'an average of all of them',
      { ...HOURS, B1: 5, B6: '=B5/COUNT(B1:B4)' },
      'B5',
    ],
    ['a 2010 under it', { B2: 5, B3: 6, B4: 2010, B5: '=SUM(B2:B3)' }, 'B5'],
  ])('but it is with %s', (_, cells, place) =>
    expect(total(cells)).toEqual([place]),
  );
});

describe('numbers stored as text', () => {
  const texts = (...all) =>
    found(
      Object.fromEntries([
        ['A1', 'Amount'],
        ...all.map((own, index) => [
          `A${index + 2}`,
          typeof own === 'string' ? { text: own } : own,
        ]),
      ]),
      'text',
    ).map(([, place]) => place);
  // Excel puts its sign on each of these.
  test.each(['1,250', '$40', '12%', '(500)', '1,950.00', '-45', ' 40 '])(
    '%s is one',
    (text) => expect(texts(5, text, 7)).toEqual(['A3']),
  );
  test.each(['EUR 5', '1,25,0', '12 kg', 'n/a'])('%s is not', (text) =>
    expect(texts(5, text, 7)).toEqual([]),
  );
  test.each(['02139', '10235B', 'AB-1023'])(
    'none is with a code such as %s in the column',
    (code) => expect(texts('90210', code, '10001', '60601')).toEqual([]),
  );
});

test('a number to a power stands beside the * too', () => {
  const cells = { A2: 5, B2: '=A2*1.05^3', C2: '=A2*10^3', D2: '=A2*(1.05^3)' };
  expect(found(cells, 'fixed')).toEqual([
    ['fixed', 'B2', '1.05 in =A2*1.05^3'],
    ['fixed', 'D2', '1.05 in =A2*(1.05^3)'],
  ]);
});

describe('what to do', () => {
  const todo = (kind, detail, more = {}) =>
    whatToDo({ kind, detail, sheet: 'Costs', place: 'B2', ...more });
  test('a formula with a lost cell is where the error starts', () => {
    expect(todo('error', '#REF! in =IFERROR(#REF!*A3,0)')).toMatch(
      /It points to a cell that was deleted\./,
    );
    expect(todo('error', '#N/A in =A1')).toMatch(
      /Look for the cell where the error starts\.$/,
    );
  });
  test('OFFSET gives the same answer tomorrow', () => {
    expect(todo('volatile', 'OFFSET in =OFFSET(A1,1,0)')).toMatch(
      /makes a large file slow/,
    );
    expect(todo('volatile', 'TODAY and OFFSET in =TODAY()')).toMatch(
      /from day to day\.$/,
    );
  });
  test('Edit Links has another name now, and finds no cell', () => {
    expect(todo('link', 'Prices.xlsx')).toMatch(
      /Data, Workbook Links shows the files\. In older versions it is Data, Edit Links\.$/,
    );
    expect(todo('link', 'Prices.xlsx', { place: '', sheet: '' })).toBe(
      'It can be in a name, a chart or a shape. In Excel, look in Formulas, Name Manager first.',
    );
  });
});

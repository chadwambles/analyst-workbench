import { describe, expect, test } from 'vitest';
import { findIn, KINDS } from './find.js';
import { bookFrom } from './testBook.js';

// Cells under each other from a row on. "~" is the number of the row.
const down = (column, row, all) =>
  Object.fromEntries(
    all.map((what, index) => [
      `${column}${row + index}`,
      typeof what === 'string' ? what.replaceAll('~', row + index) : what,
    ]),
  );
// Cells next to each other from column B on. "~" is the letter of the column.
const across = (row, all) =>
  Object.fromEntries(
    all.map((what, index) => {
      const letter = 'BCDEFGHIJ'[index];
      return [
        `${letter}${row}`,
        typeof what === 'string' ? what.replaceAll('~', letter) : what,
      ];
    }),
  );
const inPrices = (cells, about) => [
  { Prices: cells },
  about && { sheets: { Prices: about } },
];

const PRODUCT = '=B~*C~';
const SUM_OF_TWO = '=B~+C~';
const LEFT_OVER = '=~3-~4';
const RATE = '=B~*$G$1';

const ofKind = (kind, [sheets, more]) =>
  findIn(bookFrom(sheets, more ?? {})).findings.filter(
    (one) => one.kind === kind,
  );
// What a visitor sees of a finding: sheet, place, count, detail and value.
const seen = ({ sheet, place, count, detail, value }) => [
  sheet,
  place,
  count,
  detail,
  value,
];
const flags = (kind, book, ...expected) =>
  expect(ofKind(kind, book).map(seen)).toEqual(expected);
const leavesAlone = (kind, book) =>
  expect(ofKind(kind, book).map(seen)).toEqual([]);

test('R10: the 12 kinds are in the order and the words of the spec', () => {
  expect(Object.entries(KINDS).map(([kind, { name }]) => [kind, name])).toEqual(
    [
      ['typed', 'A number typed over a formula'],
      ['differs', 'A formula that differs from its neighbors'],
      ['total', 'A total that leaves out rows'],
      ['error', 'An error'],
      ['text', 'Numbers stored as text'],
      ['fixed', 'A fixed number in a formula'],
      ['link', 'A link to another file'],
      ['sheet', 'A hidden sheet'],
      ['rows', 'Hidden rows or columns'],
      ['volatile', 'It recalculates all the time'],
      ['macros', 'It has macros'],
      ['manual', "It doesn't calculate by itself"],
    ],
  );
  for (const { why } of Object.values(KINDS)) {
    expect(why.trim()).not.toBe('');
    expect(why).not.toContain('\u2014');
  }
});

describe('AC-12: a number typed over a formula', () => {
  test.each([
    [
      'between formulas',
      inPrices(down('D', 2, [PRODUCT, PRODUCT, 5, PRODUCT, PRODUCT])),
      ['Prices', 'D4', '1', '=B4*C4', '5'],
    ],
    [
      'the last one',
      inPrices(down('D', 2, [PRODUCT, PRODUCT, PRODUCT, 9])),
      ['Prices', 'D5', '1', '=B5*C5', '9'],
    ],
    [
      'exactly 3 formulas',
      inPrices(down('D', 2, [PRODUCT, 5, PRODUCT, PRODUCT])),
      ['Prices', 'D3', '1', '=B3*C3', '5'],
    ],
    [
      'in a row',
      inPrices(across(5, [LEFT_OVER, LEFT_OVER, 7, LEFT_OVER])),
      ['Prices', 'D5', '1', '=D3-D4', '7'],
    ],
    [
      'two below each other',
      inPrices(down('D', 2, [PRODUCT, PRODUCT, 5, 6, PRODUCT])),
      ['Prices', 'D4 to D5', '2', '=B4*C4', '5'],
    ],
    [
      'a zero, with a $ in the formulas',
      inPrices(down('D', 2, [RATE, RATE, 0, RATE])),
      ['Prices', 'D4', '1', '=B4*$G$1', '0'],
    ],
    [
      'a minus',
      inPrices(down('D', 2, [PRODUCT, PRODUCT, -3.5, PRODUCT])),
      ['Prices', 'D4', '1', '=B4*C4', '-3.5'],
    ],
    [
      'a sheet with an apostrophe',
      [
        {
          "Dana's list": down('D', 2, [
            "='Dana''s list'!B~*2",
            "='Dana''s list'!B~*2",
            5,
            "='Dana''s list'!B~*2",
          ]),
        },
      ],
      ["Dana's list", 'D4', '1', "='Dana''s list'!B4*2", '5'],
    ],
  ])('finds %s', (_, book, finding) => flags('typed', book, finding));

  test.each([
    ['only 2 formulas', inPrices(down('D', 2, [PRODUCT, 5, PRODUCT]))],
    [
      'the last after 2 formulas',
      inPrices(down('D', 2, [PRODUCT, PRODUCT, 5])),
    ],
    [
      'the first, such as an opening balance',
      inPrices({ D2: 100, D3: '=D2+C3', D4: '=D3+C4', D5: '=D4+C5' }),
    ],
    [
      'a year as a heading',
      inPrices({ D1: 2027, ...down('D', 2, [PRODUCT, PRODUCT, PRODUCT]) }),
    ],
    [
      'an answer of an array formula',
      inPrices(down('D', 2, [PRODUCT, PRODUCT, PRODUCT, '=B5:B6*C5:C6', 8]), {
        arrays: ['D5:D6'],
      }),
    ],
    [
      'an answer of a spill',
      inPrices(
        down('D', 2, [PRODUCT, PRODUCT, PRODUCT, '=SEQUENCE(2,1,5)', 6]),
        { arrays: ['D5:D6'] },
      ),
    ],
    [
      'a subtotal between formulas',
      inPrices(
        down('D', 2, [
          PRODUCT,
          PRODUCT,
          PRODUCT,
          '=SUBTOTAL(9,D2:D4)',
          PRODUCT,
          PRODUCT,
          PRODUCT,
        ]),
      ),
    ],
    [
      'a text between formulas',
      inPrices(down('D', 2, [PRODUCT, PRODUCT, 'none', PRODUCT])),
    ],
    ['only numbers', inPrices(down('D', 2, [1, 2, 3, 4, 5]))],
  ])('leaves alone %s', (_, book) => leavesAlone('typed', book));
});

describe('AC-12: a formula that differs from its neighbors', () => {
  test.each([
    [
      'another sign',
      inPrices(
        down('D', 2, [
          PRODUCT,
          PRODUCT,
          { formula: '=B4+C4', value: 8 },
          PRODUCT,
          PRODUCT,
        ]),
      ),
      ['Prices', 'D4', '1', '=B4+C4, in place of =B4*C4', '8'],
    ],
    [
      'in a row',
      inPrices(
        across(5, [LEFT_OVER, LEFT_OVER, '=~3+~4', LEFT_OVER, LEFT_OVER]),
      ),
      ['Prices', 'D5', '1', '=D3+D4, in place of =D3-D4', '1'],
    ],
    [
      'a $ that is missing',
      inPrices(down('D', 2, [RATE, RATE, '=B~*G1', RATE, RATE])),
      ['Prices', 'D4', '1', '=B4*G1, in place of =B4*$G$1', '1'],
    ],
    [
      'two below each other',
      inPrices(
        down('D', 2, [
          PRODUCT,
          PRODUCT,
          PRODUCT,
          SUM_OF_TWO,
          SUM_OF_TWO,
          PRODUCT,
          PRODUCT,
          PRODUCT,
        ]),
      ),
      ['Prices', 'D5 to D6', '2', '=B5+C5, in place of =B5*C5', '1'],
    ],
  ])('finds %s', (_, book, finding) => flags('differs', book, finding));

  test.each([
    [
      'formulas that are all the same',
      inPrices(down('D', 2, Array(5).fill(PRODUCT))),
    ],
    [
      'one with only one formula above it',
      inPrices(down('D', 2, [PRODUCT, SUM_OF_TWO, PRODUCT, PRODUCT])),
    ],
    [
      'one with only one formula below it',
      inPrices(down('D', 2, [PRODUCT, PRODUCT, SUM_OF_TWO, PRODUCT])),
    ],
    [
      'a total at the end',
      inPrices(
        down('D', 2, [PRODUCT, PRODUCT, PRODUCT, PRODUCT, '=SUM(D2:D5)']),
      ),
    ],
    [
      'a subtotal at the end',
      inPrices(down('D', 2, [PRODUCT, PRODUCT, PRODUCT, '=SUBTOTAL(9,D2:D4)'])),
    ],
    [
      'one between two kinds of formulas',
      inPrices(
        down('D', 2, [PRODUCT, PRODUCT, '=B~-C~', SUM_OF_TWO, SUM_OF_TWO]),
      ),
    ],
    [
      'an array formula that fills the column',
      inPrices(down('D', 2, ['=B2:B6*C2:C6', 2, 3, 4, 5]), {
        arrays: ['D2:D6'],
      }),
    ],
    [
      'a spill',
      inPrices(down('A', 2, ['=SEQUENCE(5)', 2, 3, 4, 5]), {
        arrays: ['A2:A6'],
      }),
    ],
  ])('leaves alone %s', (_, book) => leavesAlone('differs', book));
});

describe('AC-12: a total that leaves out rows', () => {
  test('AC-15: =SUM(D2:D29) in D31 leaves out the number in D30', () => {
    const cells = {
      ...down('D', 2, Array(29).fill(5)),
      D31: { formula: '=SUM(D2:D29)', value: 140 },
    };
    flags('total', inPrices(cells), [
      'Prices',
      'D31',
      '1',
      '=SUM(D2:D29), without row 30',
      '140',
    ]);
  });

  test.each(['SUM', 'AVERAGE', 'COUNT', 'MIN', 'MAX'])('finds %s', (name) => {
    const book = inPrices(down('D', 2, [5, 6, 7, 8, `=${name}(D2:D4)`]));
    flags('total', book, [
      'Prices',
      'D6',
      '1',
      `=${name}(D2:D4), without row 5`,
      '1',
    ]);
  });

  test.each([
    [
      'SUBTOTAL',
      down('D', 2, [5, 6, 7, 8, '=SUBTOTAL(9,D2:D4)']),
      ['D6', '=SUBTOTAL(9,D2:D4), without row 5'],
    ],
    [
      'two rows',
      down('D', 2, [5, 6, 7, 8, '=SUM(D2:D3)']),
      ['D6', '=SUM(D2:D3), without rows 4 to 5'],
    ],
    [
      'a row above the range',
      { D1: 'Price', ...down('D', 2, [5, 6, 7, 8, '=SUM(D3:D5)']) },
      ['D6', '=SUM(D3:D5), without row 2'],
    ],
    [
      'a number that comes from a formula',
      down('D', 2, [PRODUCT, PRODUCT, PRODUCT, PRODUCT, '=SUM(D2:D4)']),
      ['D6', '=SUM(D2:D4), without row 5'],
    ],
    [
      'a range with a $',
      down('D', 2, [5, 6, 7, 8, '=SUM(D$2:D$4)']),
      ['D6', '=SUM(D$2:D$4), without row 5'],
    ],
    [
      'a column, for a total in a row',
      across(2, [5, 6, 7, 8, '=SUM(B2:D2)']),
      ['F2', '=SUM(B2:D2), without column E'],
    ],
    [
      'two columns, for a total in a row',
      across(2, [5, 6, 7, 8, 9, '=SUM(B2:D2)']),
      ['G2', '=SUM(B2:D2), without columns E to F'],
    ],
  ])('finds %s', (_, cells, [place, detail]) =>
    flags('total', inPrices(cells), ['Prices', place, '1', detail, '1']),
  );

  test.each([
    ['a total over all rows', down('D', 2, [5, 6, 7, 8, '=SUM(D2:D5)'])],
    [
      'a year as a heading',
      { D1: 2027, ...down('D', 2, [5, 6, 7, '=SUM(D2:D4)']) },
    ],
    [
      'a year in front of a row',
      { A2: 2027, ...across(2, [5, 6, 7, '=SUM(B2:D2)']) },
    ],
    [
      'a heading of text',
      { D1: 'Price', ...down('D', 2, [5, 6, 7, '=SUM(D2:D4)']) },
    ],
    [
      'the total of the group above',
      down('D', 2, [5, 6, '=SUM(D2:D3)', 7, 8, '=SUM(D5:D6)']),
    ],
    [
      'the subtotal of the group above',
      down('D', 2, [5, 6, '=SUBTOTAL(9,D2:D3)', 7, 8, '=SUBTOTAL(9,D5:D6)']),
    ],
    [
      'an empty cell under the range',
      { ...down('D', 2, [5, 6, 7]), D6: '=SUM(D2:D4)' },
    ],
    ['a text under the range', down('D', 2, [5, 6, 7, 'Total', '=SUM(D2:D4)'])],
    [
      'a number below the total itself',
      down('D', 2, [5, 6, 7, '=SUM(D2:D4)', 9]),
    ],
    [
      'a range in another column',
      { ...down('C', 2, [5, 6, 7, 8]), D6: '=SUM(C2:C4)' },
    ],
    [
      'a range on another sheet',
      { ...down('D', 2, [5, 6, 7, 8]), D6: '=SUM(Costs!D2:D4)' },
    ],
  ])('leaves alone %s', (_, cells) => leavesAlone('total', inPrices(cells)));

  test.each([
    ['an array formula', ['=B2:B5*C2:C5', 6, 7, 8, '=SUM(D2:D5)']],
    ['a spill', ['=SEQUENCE(4)', 2, 3, 4, '=SUM(D2:D5)']],
  ])('leaves alone a total over all answers of %s', (_, cells) =>
    leavesAlone('total', inPrices(down('D', 2, cells), { arrays: ['D2:D5'] })),
  );
});

describe('AC-12: an error', () => {
  test.each([
    '#N/A',
    '#REF!',
    '#VALUE!',
    '#NAME?',
    '#DIV/0!',
    '#NUM!',
    '#NULL!',
    '#SPILL!',
    '#CALC!',
  ])('finds %s as the answer of a formula', (error) => {
    flags('error', inPrices({ D5: { formula: '=A2/B2', error } }), [
      'Prices',
      'D5',
      '1',
      `${error} in =A2/B2`,
      '',
    ]);
  });

  test.each([
    ['an error that was typed', { D5: { error: '#N/A' } }, ['D5', '1', '#N/A']],
    [
      '#REF! in a formula that has an answer',
      { D5: { formula: '=IFERROR(#REF!+A2,0)', value: 0 } },
      ['D5', '1', '#REF! in =IFERROR(#REF!+A2,0)'],
    ],
    [
      'the same error in a copied formula',
      {
        D2: { formula: '=A2/B2', error: '#DIV/0!' },
        D3: { formula: '=A3/B3', error: '#DIV/0!' },
        D4: { formula: '=A4/B4', error: '#DIV/0!' },
      },
      ['D2 to D4', '3', '#DIV/0! in =A2/B2'],
    ],
  ])('finds %s', (_, cells, [place, count, detail]) =>
    flags('error', inPrices(cells), ['Prices', place, count, detail, '']),
  );

  test('two errors in one copied formula are two findings', () => {
    const cells = {
      D2: { formula: '=A2/B2', error: '#DIV/0!' },
      D3: { formula: '=A3/B3', error: '#N/A' },
    };
    flags(
      'error',
      inPrices(cells),
      ['Prices', 'D2', '1', '#DIV/0! in =A2/B2', ''],
      ['Prices', 'D3', '1', '#N/A in =A3/B3', ''],
    );
  });

  test.each([
    ['a hidden error', { D2: { formula: '=IFERROR(A2/B2,0)', value: 0 } }],
    ['a text that looks like one', { D2: { text: '#N/A' } }],
    [
      'a question about an error',
      { D2: { formula: '=ISERROR(A2)', value: true } },
    ],
    ['a subtotal', { D2: 5, D3: '=SUBTOTAL(9,D2:D2)' }],
  ])('leaves alone %s', (_, cells) => leavesAlone('error', inPrices(cells)));

  test('leaves alone a spill with answers', () => {
    const cells = down('D', 2, ['=SEQUENCE(3)', 2, 3]);
    leavesAlone('error', inPrices(cells, { arrays: ['D2:D4'] }));
  });
});

describe('AC-12: numbers stored as text', () => {
  test.each([
    [
      'one between numbers',
      { A1: 'Size', A2: 5, A3: { text: '6' }, A4: 7 },
      ['A3', '1', '', '6'],
    ],
    [
      'three without any number',
      down('A', 1, ['Size', { text: '12' }, { text: '13' }, { text: '14' }]),
      ['A2 to A4', '3', '', '12'],
    ],
    [
      'one with a minus',
      { A1: 'Size', A2: 5, A3: { text: '-6' }, A4: 7 },
      ['A3', '1', '', '-6'],
    ],
    [
      'one with a point',
      { A1: 'Size', A2: 5, A3: { text: '6.5' }, A4: 7 },
      ['A3', '1', '', '6.5'],
    ],
    [
      'one of 15 digits',
      { A1: 'Size', A2: 5, A3: { text: '123456789012345' }, A4: 7 },
      ['A3', '1', '', '123456789012345'],
    ],
  ])('finds %s', (_, cells, [place, count, detail, value]) =>
    flags('text', inPrices(cells), ['Prices', place, count, detail, value]),
  );

  test.each([
    ['AC-16: 00123', { A1: 'Code', A2: 5, A3: { text: '00123' }, A4: 7 }],
    [
      'AC-16: a column of codes with zeros in front',
      down('A', 1, ['Code', { text: '001' }, { text: '002' }, { text: '003' }]),
    ],
    [
      '16 digits',
      { A1: 'Card', A2: 5, A3: { text: '1234567890123456' }, A4: 7 },
    ],
    [
      'only two, without any number',
      down('A', 1, ['Size', { text: '12' }, { text: '13' }]),
    ],
    [
      'a year as a heading',
      {
        A1: { text: '2027' },
        B1: { text: '2028' },
        A2: 5,
        A3: 6,
        B2: 7,
        B3: 8,
      },
    ],
    [
      'texts with a number in them',
      down('A', 1, ['Size', 5, '12 kg', 'A12', '1 of 2']),
    ],
    ['real numbers', down('A', 1, ['Size', 5, 6, 7])],
  ])('leaves alone %s', (_, cells) => leavesAlone('text', inPrices(cells)));
});

describe('AC-12: a fixed number in a formula', () => {
  const inOne = (formula) => inPrices({ D2: formula });

  test.each([
    ['=A2*1.07', '1.07'],
    ['=1.07*A2', '1.07'],
    ['=A2/3', '3'],
    ['=A2+3', '3'],
    ['=A2-3', '3'],
    ['=3-A2', '3'],
    ['=A2*0.5', '0.5'],
    ['=A2*11', '11'],
    ['=A2*13', '13'],
    ['=A2*101', '101'],
    ['=A2*1001', '1001'],
    ['=A2*(1+0.07)', '0.07'],
    ['=SUM(A2:A9)/3', '3'],
    ['=A2*1.07+3.5', '1.07 and 3.5'],
    ['=A2*7%', '7%'],
    ['=A2*10%', '10%'],
    ['=A2*100%', '100%'],
  ])('AC-17: finds the number in %s', (formula, numbers) =>
    flags('fixed', inOne(formula), [
      'Prices',
      'D2',
      '1',
      `${numbers} in ${formula}`,
      '1',
    ]),
  );

  test.each([0, 1, 2, 7, 10, 12, 24, 30, 52, 60, 100, 360, 365, 1000, 1440])(
    'AC-17: leaves alone %d',
    (number) => {
      for (const sign of ['*', '/', '+', '-'])
        leavesAlone('fixed', inOne(`=A2${sign}${number}`));
    },
  );

  test('AC-17: nothing at all is said about =A2*12 and =A2/100', () => {
    for (const formula of ['=A2*12', '=A2/100']) {
      expect(findIn(bookFrom({ Prices: { A2: 5, B2: formula } }))).toEqual({
        findings: [],
        more: {},
      });
    }
  });

  test.each([
    ['a number that a function needs', '=ROUND(A2,3)'],
    ['a formula without a cell', '=1.07*3'],
    ['a sum inside a text', '=A2&" 5*3"'],
    ['a comparison', '=IF(A2>5,B2,C2)'],
    ['a function with a number in its name', '=LOG10(A2)*B2'],
    ['a sheet with a number in its name', "='Sales 2027'!A2*B2"],
    ['a sheet with a sum in its name', "='5*3'!A2*B2"],
    ['a subtotal', '=SUBTOTAL(9,D3:D5)'],
  ])('leaves alone %s', (_, formula) => leavesAlone('fixed', inOne(formula)));

  test.each([
    ['an array formula', '=A2:A4*B2:B4'],
    ['a spill', '=SEQUENCE(3)'],
  ])('leaves alone %s without one', (_, formula) =>
    leavesAlone(
      'fixed',
      inPrices(down('D', 2, [formula, 5, 6]), { arrays: ['D2:D4'] }),
    ),
  );
});

describe('AC-12: a link to another file', () => {
  const LINK = "='[Prices.xlsx]Sheet1'!A~*B~";

  test.each([
    ['a formula', { D2: "='[Prices.xlsx]Sheet1'!A1*B2" }, ['D2', '1']],
    ['one without quotes', { D2: '=[Prices.xlsx]Sheet1!A1' }, ['D2', '1']],
    ['a copied formula', down('D', 2, [LINK, LINK, LINK]), ['D2 to D4', '3']],
  ])('finds %s', (_, cells, [place, count]) =>
    flags(
      'link',
      [{ Costs: cells }, { links: ['Prices.xlsx'] }],
      ['Costs', place, count, 'Prices.xlsx', ''],
    ),
  );

  test('finds a name that points to another file', () => {
    const names = [
      { name: 'Rates', formula: "='[Prices.xlsx]Sheet1'!$A$1:$B$9" },
    ];
    expect(ofKind('link', [{ Costs: { A1: 5 } }, { names }]).map(seen)).toEqual(
      [['', '', '', 'Prices.xlsx in the name Rates', '']],
    );
  });

  test('finds a link that no cell uses', () => {
    const book = [{ Costs: { A1: 5 } }, { links: ['Prices.xlsx'] }];
    flags('link', book, ['', '', '', 'Prices.xlsx', '']);
  });

  test.each([
    ['another sheet', { D2: '=Prices!A1*B2' }],
    ['a text that looks like one', { D2: '=A2&"[Prices.xlsx]Sheet1!A1"' }],
    ['a column of a table', { D2: '=SUM(Sales[Price])' }],
    ['this row of a table', { D2: '=Sales[[#This Row],[Price]]*B2' }],
    ['a website', { D2: '=HYPERLINK("https://example.com/","Rates")' }],
  ])('leaves alone %s', (_, cells) => leavesAlone('link', [{ Costs: cells }]));

  test('leaves alone a name for cells in this file', () => {
    const names = [{ name: 'Rates', formula: '=Costs!$A$1:$B$9' }];
    leavesAlone('link', [{ Costs: { A1: '=SUM(Rates)' } }, { names }]);
  });
});

describe('AC-12: a hidden sheet', () => {
  const withState = (state, cells = { A1: 5 }) => [
    { Prices: { A1: 5 }, Old: cells },
    { sheets: { Old: { state } } },
  ];

  test.each([
    ['a hidden one', withState('hidden'), 'Hidden'],
    ['AC-14: a very hidden one', withState('veryHidden'), 'Very hidden'],
    ['an empty one', withState('hidden', {}), 'Hidden'],
  ])('finds %s', (_, book, detail) =>
    flags('sheet', book, ['Old', '', '', detail, '']),
  );

  test.each([
    ['a sheet that shows', withState('visible')],
    ['a sheet that is called Hidden', [{ Hidden: { A1: 5 } }]],
    ['a sheet with hidden rows', inPrices({ A5: 5 }, { hiddenRows: [[5, 5]] })],
  ])('leaves alone %s', (_, book) => leavesAlone('sheet', book));
});

describe('AC-12: hidden rows or columns', () => {
  const FILLED = Object.fromEntries(
    Array.from({ length: 40 }, (_, index) => index + 1).flatMap((row) =>
      ['A', 'B', 'C', 'D'].map((column) => [`${column}${row}`, 5]),
    ),
  );
  const BY_FILTER = 'Probably hidden by the filter';

  test.each([
    ['rows', { hiddenRows: [[5, 9]] }, ['Rows 5 to 9', '5', '']],
    ['one row', { hiddenRows: [[5, 5]] }, ['Row 5', '1', '']],
    ['one column', { hiddenColumns: [[3, 3]] }, ['Column C', '1', '']],
    ['columns', { hiddenColumns: [[3, 4]] }, ['Columns C to D', '2', '']],
    [
      'rows in the range of a filter that is on',
      { hiddenRows: [[5, 9]], filters: ['A1:D20'] },
      ['Rows 5 to 9', '5', BY_FILTER],
    ],
    [
      'rows below the range of a filter',
      { hiddenRows: [[30, 31]], filters: ['A1:D20'] },
      ['Rows 30 to 31', '2', ''],
    ],
    [
      'columns in the range of a filter',
      { hiddenColumns: [[3, 3]], filters: ['A1:D20'] },
      ['Column C', '1', ''],
    ],
  ])('finds %s', (_, about, [place, count, detail]) =>
    flags('rows', inPrices(FILLED, about), [
      'Prices',
      place,
      count,
      detail,
      '',
    ]),
  );

  test.each([
    ['rows with nothing in them', { A1: 5 }, { hiddenRows: [[5, 9]] }],
    ['columns with nothing in them', { A1: 5 }, { hiddenColumns: [[3, 4]] }],
    ['a filter that hides nothing', FILLED, { filters: ['A1:D20'] }],
    ['a sheet where everything shows', FILLED, {}],
  ])('leaves alone %s', (_, cells, about) =>
    leavesAlone('rows', inPrices(cells, about)),
  );
});

describe('AC-12: it recalculates all the time', () => {
  test.each([
    ['TODAY', '=TODAY()-A2'],
    ['NOW', '=NOW()-A2'],
    ['RAND', '=RAND()*A2'],
    ['RANDBETWEEN', '=RANDBETWEEN(1,6)'],
    ['RANDARRAY', '=SUM(RANDARRAY(3))'],
    ['OFFSET', '=SUM(OFFSET(A2,1,0))'],
    ['INDIRECT', '=INDIRECT("A"&B2)'],
    ['CELL', '=CELL("row",A2)'],
    ['INFO', '=INFO("release")'],
  ])('finds %s', (name, formula) =>
    flags('volatile', inPrices({ D2: { formula, value: 8 } }), [
      'Prices',
      'D2',
      '1',
      `${name} in ${formula}`,
      '8',
    ]),
  );

  test.each([
    ['its name in a text', '=A2&"TODAY()"'],
    ['a name that starts the same', '=TODAY_RATE*A2'],
    ['a sheet with that name', "='NOW()'!A2+B2"],
    ['a date that is fixed', '=DATE(2027,1,1)-A2'],
    ['a subtotal', '=SUBTOTAL(9,D3:D5)'],
  ])('leaves alone %s', (_, formula) =>
    leavesAlone('volatile', inPrices({ D2: formula })),
  );

  test.each([
    ['an array formula', '=A2:A4*B2:B4'],
    ['a spill', '=SEQUENCE(3)'],
  ])('leaves alone %s', (_, formula) =>
    leavesAlone(
      'volatile',
      inPrices(down('D', 2, [formula, 5, 6]), { arrays: ['D2:D4'] }),
    ),
  );
});

describe('AC-12: macros, and calculating by hand', () => {
  const MACRO_SHEET = { sheets: { Macro1: { isMacro: true } } };

  test.each([
    [
      'a part with macros',
      [{ Prices: { A1: 5 } }, { hasMacros: true }],
      ['', '', '', 'Macros', ''],
    ],
    [
      'a sheet with macros of Excel 4.0',
      [{ Prices: { A1: 5 }, Macro1: {} }, MACRO_SHEET],
      ['Macro1', '', '', 'Excel 4.0 macros', ''],
    ],
    [
      'macros in a file with nothing else in it',
      [{ Prices: {} }, { hasMacros: true }],
      ['', '', '', 'Macros', ''],
    ],
  ])('finds %s', (_, book, finding) => flags('macros', book, finding));

  test.each([
    ['a file without them', [{ Prices: { A1: 5 } }]],
    ['a sheet called Macros', [{ Macros: { A1: 'Macros' } }]],
    ['a file that calculates by hand', [{ Prices: {} }, { isManual: true }]],
  ])('leaves alone %s', (_, book) => leavesAlone('macros', book));

  test.each([
    ['a sheet with numbers', { Prices: { A1: 5 } }],
    ['an empty sheet', { Prices: {} }],
    ['two sheets', { Prices: { A1: 5 }, Costs: { A1: '=Prices!A1' } }],
  ])('finds calculating by hand, with %s', (_, sheets) =>
    flags('manual', [sheets, { isManual: true }], ['', '', '', '', '']),
  );

  test.each([
    ['a file that calculates by itself', [{ Prices: { A1: '=B1*C1' } }]],
    ['one that recalculates all the time', [{ Prices: { A1: '=NOW()' } }]],
    ['one with macros', [{ Prices: {} }, { hasMacros: true }]],
  ])('leaves alone %s', (_, book) => leavesAlone('manual', book));
});

describe('AC-18: cells that are one finding', () => {
  const RAISED = '=A~*1.07';

  test.each([
    [
      '7 cells under each other',
      down('D', 14, Array(7).fill(RAISED)),
      ['D14 to D20', '7', '1.07 in =A14*1.07'],
    ],
    [
      'cells in a row',
      across(5, ['=~2*1.07', '=~2*1.07', '=~2*1.07']),
      ['B5 to D5', '3', '1.07 in =B2*1.07'],
    ],
    [
      'a cell with a $ in it',
      down('D', 14, ['=$A$2*1.07', '=$A$2*1.07']),
      ['D14 to D15', '2', '1.07 in =$A$2*1.07'],
    ],
  ])('%s', (_, cells, [place, count, detail]) =>
    flags('fixed', inPrices(cells), ['Prices', place, count, detail, '1']),
  );

  test.each([
    ['an empty cell between them', { D2: '=A2*1.07', D4: '=A4*1.07' }],
    ['another number', { D2: '=A2*1.07', D3: '=A3*1.08' }],
    ['a formula that points elsewhere', { D2: '=A2*1.07', D3: '=A2*1.07' }],
    ['a formula with another $', { D2: '=A$2*1.07', D3: '=A3*1.07' }],
    ['another column and row', { D2: '=A2*1.07', E3: '=B3*1.07' }],
  ])('not with %s', (_, cells) => {
    const found = ofKind('fixed', inPrices(cells));
    expect(found.map(({ place, count }) => [place, count])).toEqual(
      Object.keys(cells).map((place) => [place, '1']),
    );
  });

  test('not when they are on two sheets', () => {
    const cells = { D2: '=A2*1.07' };
    flags(
      'fixed',
      [{ Prices: cells, Costs: cells }],
      ['Prices', 'D2', '1', '1.07 in =A2*1.07', '1'],
      ['Costs', 'D2', '1', '1.07 in =A2*1.07', '1'],
    );
  });
});

describe('R10: the order and the limits', () => {
  // Cells with an empty one after each, so that none are joined.
  const spaced = (length, make) =>
    Object.fromEntries(
      Array.from({ length }, (_, index) => index * 2 + 2).map((row) => [
        `A${row}`,
        make(row),
      ]),
    );
  const fixed = (length) => spaced(length, (row) => `=B${row}*1.07`);
  // A text that is a number after each real number.
  const texts = (length) => ({
    A1: 'Size',
    ...Object.fromEntries(
      Array.from({ length }, (_, index) => index * 2 + 2).flatMap((row) => [
        [`A${row}`, 5],
        [`A${row + 1}`, { text: '6' }],
      ]),
    ),
  });
  const FIVE_TIMES_60 = {
    Errors: spaced(60, () => ({ error: '#N/A' })),
    Texts: texts(60),
    Fixed: fixed(60),
    Links: spaced(60, (row) => `=[Prices.xlsx]Sheet1!B${row}`),
    Volatile: spaced(60, (row) => `=TODAY()-B${row}`),
  };

  test('by kind, then by sheet, then from top to bottom', () => {
    const { findings } = findIn(
      bookFrom(
        {
          Second: { A9: '=B9*1.07', A5: { error: '#N/A' }, A2: '=B2*1.07' },
          First: { A3: '=B3*1.07', A1: { error: '#N/A' } },
        },
        { hasMacros: true, isManual: true },
      ),
    );
    expect(
      findings.map(({ kind, sheet, place }) => [kind, sheet, place]),
    ).toEqual([
      ['error', 'Second', 'A5'],
      ['error', 'First', 'A1'],
      ['fixed', 'Second', 'A2'],
      ['fixed', 'Second', 'A9'],
      ['fixed', 'First', 'A3'],
      ['macros', '', ''],
      ['manual', '', ''],
    ]);
  });

  test('60 of a kind are all kept', () => {
    const { findings, more } = findIn(bookFrom({ Prices: fixed(60) }));
    expect(findings).toHaveLength(60);
    expect(more).toEqual({});
  });

  test('of 61 of a kind, the first 60 are kept and the other is counted', () => {
    const { findings, more } = findIn(bookFrom({ Prices: fixed(61) }));
    expect(findings).toHaveLength(60);
    // The first is in row 2 and each next one two lower, so the 60th is in 2 + 59 * 2.
    expect(findings.at(-1).place).toBe('A120');
    expect(more).toEqual({ fixed: 1 });
  });

  test('the ones that are left out are counted: 274 - 60 = 214', () => {
    const { findings, more } = findIn(bookFrom({ Prices: texts(274) }));
    expect(findings).toHaveLength(60);
    expect(more).toEqual({ text: 214 });
  });

  test('300 in all are kept', () => {
    const { findings, more } = findIn(
      bookFrom(FIVE_TIMES_60, { links: ['Prices.xlsx'] }),
    );
    expect(findings).toHaveLength(300);
    expect(more).toEqual({});
  });

  test('of 301 in all, 300 are kept and one is counted', () => {
    const { findings, more } = findIn(
      bookFrom(FIVE_TIMES_60, { links: ['Prices.xlsx'], isManual: true }),
    );
    expect(findings).toHaveLength(300);
    const leftOut = Object.values(more).reduce((sum, one) => sum + one, 0);
    expect(leftOut).toBe(1);
  });

  test('a long formula is cut, so that "detail" has at most 200 characters', () => {
    const formula = `=A2*1.07&"${'x'.repeat(300)}"`;
    const [{ detail }] = ofKind('fixed', inPrices({ D2: formula }));
    expect(detail.length).toBeLessThanOrEqual(200);
    expect(detail.startsWith('1.07 in =A2*1.07&"xxx')).toBe(true);
  });
});

test.each([
  ['a book without a sheet', {}],
  ['a sheet without a cell', { Prices: {} }],
  ['one cell', { Prices: { A1: 'Price' } }],
  [
    'texts with accents, emoji and signs',
    { Été: { A1: '🧾', A2: '-', A3: '@' } },
  ],
  [
    'AC-19: an ordinary sheet',
    {
      Prices: {
        ...down('A', 1, ['Product', 'Pen', 'Book', 'Lamp', 'Total']),
        ...down('B', 1, ['Number', 3, 4, 5]),
        ...down('C', 1, ['Price', 2, 12, 30]),
        ...down('D', 1, ['Amount', PRODUCT, PRODUCT, PRODUCT, '=SUM(D2:D4)']),
      },
    },
  ],
])('nothing is found in %s', (_, sheets) => {
  expect(findIn(bookFrom(sheets))).toEqual({ findings: [], more: {} });
});

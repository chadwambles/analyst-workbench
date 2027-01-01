// R10 and R12: formulas that were said to be the same in Excel and Google Sheets, and
// aren't. Found by using the tool before it opened.
import { describe, expect, test } from 'vitest';
import { convert } from './convert.js';

const OTHER = { excel: 'sheets', sheets: 'excel' };
const made = (to, formula, more = {}) =>
  convert({ from: OTHER[to], to, formula, table: 't', refs: [], ...more });
const idsOf = (to, formula) => made(to, formula).differs.map(({ id }) => id);

test.each([
  'SUM(LARGE(B2:B9,ROW(1:3)))',
  'SUM(VLOOKUP(A1,B1:E9,COLUMN(B1:D1),FALSE))',
  'SUM(ROW(A1:A3))',
  'ROW(A2:A9)',
  'ROW(A2:A9)-1',
  'SUM(--MID(A1,ROW(1:5),1))',
  'SUM(--MID(A1,ROW(INDIRECT("1:"&LEN(A1))),1))',
  'TEXTJOIN("",TRUE,MID(A1,ROW(1:5),1))',
  'SUM(SMALL(A1:A9,ROW(A1:A3)))',
  'RANK(A1:A3,A1:A9)',
  'RANK.EQ(A1:A3,A1:A9)',
  'PERCENTILE.INC(A1:A9,{0.1,0.9})',
  'LOOKUP(A1:A3,B1:B9)',
  'VLOOKUP(A1,CHOOSE({1,2},B1:B9,A1:A9),2,0)',
  'SUM(CHOOSE(2,A1:A9,B1:B9)*2)',
  'SUM(INDIRECT("A1:A9")*2)',
  'SUM(SUBTOTAL({9,1},A1:A9))',
  'SUM(ROW(Sales[Price]))',
  'SUM(COLUMN(Sales[[Price]:[Cost]]))',
  'SUM(ROW(A1:INDEX(A:A,9)))',
  'SUM(ROW(A:A))',
  'SUM(INDEX(A1:C9,2,0)*2)',
  'SUM(INDEX(A1:C9,2,)*2)',
  'SUM(OFFSET(A1,0,0,3)*2)',
  'SUM(A1:INDEX(A:A,9)*2)',
])('to Google Sheets, %s gets ARRAYFORMULA', (formula) =>
  expect(made('sheets', `=${formula}`).text).toBe(`=ARRAYFORMULA(${formula})`),
);
test.each([
  '=ROW()-1',
  '=ROW(A2)-1',
  '=LARGE(B2:B9,ROW(A1))',
  '=INDEX(A1:C9,2,COLUMN(B:B))',
  '=CHOOSE(2,A1,B1)*2',
  '=INDIRECT("A"&ROW())*2',
  '=SUM(INDIRECT("A1:A9"))',
  '=SUMPRODUCT(ROW(A1:A9)*B1:B9)',
  '=RANK(A1,A1:A9)',
  '=COLUMN(Sales[Price])*2',
  '=COLUMN(B1:B9)*2',
  '=ROW(A1:C1)*2',
  '=ROW(2:2)*2',
  '=ROW(INDIRECT("A"&B1))*2',
  '=OFFSET(A1,1,1)*2',
  '=INDEX(A1:A9,3)*2',
  '=INDEX(A1:A9,B1)*2',
  '=INDIRECT(B1)*2',
  '=ROUND(SUM(A1:A9),2)*2',
])('to Google Sheets, %s gives one value and stays', (formula) =>
  expect(made('sheets', formula).text).toBe(formula),
);

describe('what gives one value there, and more in Excel, is refused', () => {
  test.each([
    ['sheets', '=SUM(INDEX(B1:B9,{1,3}))', 'INDEX(B1:B9,{1,3})'],
    [
      'sheets',
      '=INDEX(B1:B9,MATCH(A1:A3,C1:C9,0))',
      'INDEX(B1:B9,MATCH(A1:A3,C1:C9,0))',
    ],
    [
      'excel',
      '=ARRAYFORMULA(INDEX(B1:B9,MATCH(A1:A3,C1:C9,0)))',
      'INDEX(B1:B9,MATCH(A1:A3,C1:C9,0))',
    ],
    ['sheets', '=SUM(OFFSET(A1,ROW(1:3),0))', 'OFFSET(A1,ROW(1:3),0)'],
    ['sheets', '=SUM(INDEX(A1:C9,{1,2},2))', 'INDEX(A1:C9,{1,2},2)'],
    ['sheets', '=SUM(INDEX(A1:C9,2,{1,2}))', 'INDEX(A1:C9,2,{1,2})'],
  ])('to %s: %s', (to, formula, part) =>
    expect(made(to, formula).refused).toMatchObject({
      part,
      why: expect.stringContaining('only the first'),
    }),
  );
  test.each([
    '=INDEX(A1:A9,MATCH(1,(B1:B9="x")*(C1:C9="y"),0))',
    '=INDEX(A1:C9,2,0)',
    '=INDEX(A1:E9,2,COLUMN(Sales[Price]))',
    '=INDEX(A1:Z9,2,COLUMN(INDIRECT(B1&"1")))',
    '=INDEX(A:A,ROW(INDIRECT("A"&B1)))',
    '=INDEX(A1:E9,2,COLUMN(Price))',
    '=INDEX(A1:C9,MATCH(E1,A1:A9,0),3)',
  ])('%s has one place', (formula) =>
    expect(made('sheets', formula).refused).toBeNull(),
  );
});

test.each([
  ['=SUM(A1:C3 B2:B9)', 'A1:C3 B2:B9', 'cross'],
  ['=RANK(A1,(A1:A3,C1:C3))', 'A1:A3,C1:C3', 'joins'],
  ['=SORTBY(A1:E1,A2:E2)', 'SORTBY(A1:E1,A2:E2)', 'only sorts the rows'],
  ['=SORTBY(A1:E9,LEN(1:1))', 'SORTBY(A1:E9,LEN(1:1))', 'only sorts the rows'],
  [
    '=SORTBY(A2:B9,B2:B9,1,C1:E1,1)',
    'SORTBY(A2:B9,B2:B9,1,C1:E1,1)',
    'only sorts the rows',
  ],
])('to Google Sheets, %s is refused', (formula, part, why) => {
  const { refused } = made('sheets', formula);
  expect(refused?.why).toContain(why);
  expect(refused.part).toBe(part);
});

test('SORTBY with cells next to each other inside its key still sorts rows', () => {
  for (const key of ['MATCH(B2:B9,$F$1:$H$1,0)', 'COUNTIF(E1:H1,A2:A9)'])
    expect(made('sheets', `=SORTBY(A2:B9,${key})`).text).toBe(
      `=ARRAYFORMULA(SORT(A2:B9,${key},TRUE))`,
    );
});

test.each([
  ['=SORTBY(A1:E1,A2:A9)', '=SORT(A1:E1,A2:A9,TRUE)'],
  ['=SORTBY(A2:B9,Sales[Price])', '=SORT(A2:B9,Sales[Price],TRUE)'],
  ['=SORTBY(A:B,B:B,-1)', '=SORT(A:B,B:B,FALSE)'],
  ['=SORTBY(A1:B1,B1:B1)', '=SORT(A1:B1,B1:B1,TRUE)'],
  ['=SORTBY(A2:B9,B2)', '=SORT(A2:B9,B2,TRUE)'],
])('to Google Sheets, %s becomes %s', (formula, text) =>
  expect(made('sheets', formula).text).toBe(text),
);

describe('empty dates', () => {
  test.each([
    '=SUMPRODUCT((MONTH(A2:A9)=1)*B2:B9)',
    '=YEAR(A1)',
    '=DAY(A1+1)',
    '=EOMONTH(A1,0)',
    '=WEEKNUM(Sales[Date])',
    '=TEXT(A1,"mmm yyyy")',
    '=TEXT(A1,"d h:mm")',
    '=TEXT(A1,"yyyy")',
    '=TEXT(A1,"mmm")',
    '=TEXT(A1,B1)',
  ])('%s says that an empty date differs, both ways', (formula) => {
    expect(idsOf('sheets', formula)).toContain('emptydate');
    expect(idsOf('excel', formula)).toContain('emptydate');
  });
  test.each([
    '=YEAR(TODAY())',
    '=MONTH(DATE(2027,3,4))',
    '=TEXT(A1,"0.00")',
    '=TEXT(A1,"h:mm")',
    '=TEXT(A1,"h:mm:ss AM/PM")',
    '=TEXT(A1,"mm:ss")',
    '=TEXT(A1,"hh:mm")',
    '=TEXT(A1,"[hh]:mm")',
    '=TEXT(A1,"hmm")',
    '=TEXT(A1,"mmss")',
    '=SUM(A1:A9)',
  ])('%s has none', (formula) =>
    expect(idsOf('sheets', formula)).not.toContain('emptydate'),
  );
});

describe('SEARCH with a sign that can stand for letters', () => {
  test.each([
    ['sheets', '=ISNUMBER(SEARCH("n*h",A1))'],
    ['excel', '=ISNUMBER(SEARCH("?",A1))'],
    ['sheets', '=SEARCH("~?",A1)'],
  ])('to %s, %s is refused', (to, formula) =>
    expect(made(to, formula).refused.why).toContain('Use FIND'),
  );
  test('of a cell it is said, and of a plain text nothing is', () => {
    expect(idsOf('sheets', '=SEARCH(B1,A1)')).toContain('searchsigns');
    expect(idsOf('excel', '=SEARCH(B1,A1)')).toContain('searchsigns');
    expect(idsOf('sheets', '=SEARCH("north",A1)')).toEqual([]);
  });
});

describe('CHAR', () => {
  test.each([
    ['sheets', '=A1&CHAR(149)', '=A1&UNICHAR(8226)'],
    ['sheets', '=CHAR(128)', '=UNICHAR(8364)'],
    ['sheets', '=CHAR(150)', '=UNICHAR(8211)'],
    ['sheets', '=CHAR(10)', '=CHAR(10)'],
    ['sheets', '=CHAR(233)', '=CHAR(233)'],
    ['sheets', '=CHAR(129)', '=CHAR(129)'],
    ['sheets', '=CHAR(255)', '=CHAR(255)'],
    ['excel', '=CHAR(8364)', '=UNICHAR(8364)'],
    ['excel', '=CHAR(150)', '=UNICHAR(150)'],
    ['excel', '=CHAR(10)', '=CHAR(10)'],
    ['excel', '=CHAR(A1)', '=UNICHAR(A1)'],
  ])('to %s, %s becomes %s', (to, formula, text) => {
    expect(made(to, formula).text).toBe(text);
    expect(idsOf(to, formula)).toEqual([]);
  });
  test('of a cell it is said', () =>
    expect(idsOf('sheets', '=CHAR(A1)')).toEqual(['signcodes']));
  test.each([256, 300])('%s is an error in Excel', (code) =>
    expect(made('sheets', `=CHAR(${code})`).refused.why).toContain('255'),
  );
});

describe('an answer that is left empty', () => {
  test.each([
    ['sheets', '=IF(A1>1,"a",)', '=IF(A1>1,"a",0)'],
    ['sheets', '=IF(A1>1,,"a")', '=IF(A1>1,0,"a")'],
    ['sheets', '=IFERROR(A1/B1,)', '=IFERROR(A1/B1,0)'],
    ['sheets', '=IFS(A1>1,,TRUE,1)', '=IFS(A1>1,0,TRUE,1)'],
    ['sheets', '=SWITCH(A1,1,,2,"b",)', '=SWITCH(A1,1,0,2,"b",0)'],
    ['sheets', '=SWITCH(A1,,1,2)', '=SWITCH(A1,,1,2)'],
    ['sheets', '=SWITCH(A1,1,2,,3)', '=SWITCH(A1,1,2,,3)'],
    ['sheets', '=CHOOSE(A1,,2)', '=CHOOSE(A1,0,2)'],
    ['excel', '=IF(A1>1,"a",)', '=IF(A1>1,"a","")'],
    ['excel', '=IF(A1>1,5,)*2', '=IF(A1>1,5,0)*2'],
    ['excel', '=SUM(IF(A1>1,5,),1)', '=SUM(IF(A1>1,5,0),1)'],
    ['excel', '=IFERROR(A1/B1,)', '=IFERROR(A1/B1,"")'],
  ])('to %s, %s becomes %s', (to, formula, text) =>
    expect(made(to, formula).text).toBe(text),
  );
  test('where it matters which one it is, it is refused', () =>
    expect(made('excel', '=COUNTA(IF(A1>1,5,))').refused.why).toContain(
      'Write what it should be',
    ));
});

test.each([
  ['=SUMPRODUCT(A1:A9="x")', true],
  ['=SUMPRODUCT((A1:A9="x"),B1:B9)', true],
  ['=SUMPRODUCT(ISNUMBER(A1:A9))', true],
  ['=SUMPRODUCT(A1:A9<>"x")', true],
  ['=SUMPRODUCT(A1:A9<5)', true],
  ['=SUMPRODUCT(A1:A9>5)', true],
  ['=SUMPRODUCT(A1:A9<=5)', true],
  ['=SUMPRODUCT(A1:A9>=5)', true],
  ['=SUMPRODUCT(ROUND(A1:A9,0))', false],
  ['=SUMPRODUCT(--(A1:A9="x"))', false],
  ['=SUMPRODUCT((A1:A9="x")*B1:B9)', false],
])('TRUE in %s: said %s, both ways', (formula, isSaid) => {
  expect(idsOf('sheets', formula).includes('trues')).toBe(isSaid);
  expect(idsOf('excel', formula).includes('trues')).toBe(isSaid);
});

test.each([
  ['=VLOOKUP(A1,B:D,2,FALSE)', true],
  ['=IF(A1>1,B1,0)', true],
  ['=IFERROR(INDEX(B1:B9,2),"")', true],
  ['=LET(a,1,XLOOKUP(a,B:B,C:C))', true],
  ['=LET(x,XLOOKUP(A1,B:B,C:C),x)', true],
  ['=LET(x,XLOOKUP(A1,B:B,C:C),IF(x>1,x,0))', true],
  ['=LET(x,1,y,x,y)', false],
  ['=LET(X,B1,x)', true],
  ['=LET(x,B1,1)', false],
  ['=LET(x,B1,x+1)', false],
  ['=Sales[Price]', true],
  ['=IFNA(B1,0)', true],
  ['=IF(B1,"a","b")', false],
  ['=CHOOSE(B1,1,2)', false],
  ['=CHOOSE(1,B1,2)', true],
  ['=IFS(B1,1,C1,2)', false],
  ['=IFS(A1>1,B1)', true],
  ['=SWITCH(A1,B1,1,2)', false],
  ['=SWITCH(A1,1,B1)', true],
  ['=SWITCH(A1,1,2,B1)', true],
  ['=SWITCH(A1,1,2,B1,3)', false],
  ['=ROUND(B1,0)', false],
  ['=VLOOKUP(A1,B:D,2,FALSE)*2', false],
  ['=SUM(A1:A9)', false],
  ['=IF(B1>1,"a","b")', false],
])('an empty cell as the answer of %s: said %s', (formula, isSaid) => {
  expect(idsOf('sheets', formula).includes('blankanswer')).toBe(isSaid);
  expect(idsOf('excel', formula).includes('blankanswer')).toBe(isSaid);
});

describe('two ranges of a table with other rows', () => {
  const ref = (at, column) => ({
    ref: at,
    table: 'sales',
    column,
    kind: 'number',
    value: '',
    empties: 'no',
  });
  const toTable = (to, formula, refs) =>
    convert({ from: 'excel', to, formula, table: 'sales', refs });
  test.each(['postgresql', 'sqlserver', 'mysql', 'dax'])(
    'are refused for %s, because a table has no such rows',
    (to) => {
      for (const [formula, refs] of [
        [
          '=SUM(B2:B9)-SUM(B10:B20)',
          [ref('B2:B9', 'amount'), ref('B10:B20', 'amount')],
        ],
        [
          '=SUM(B2:B9)/SUM(C2:C20)',
          [ref('B2:B9', 'amount'), ref('C2:C20', 'cost')],
        ],
      ]) {
        const { refused, text } = toTable(to, formula, refs);
        expect(refused?.why).toContain('other rows');
        expect(text).toBe('');
      }
    },
  );
  test('the name of the table is the same in capitals and with spaces', () =>
    expect(
      toTable('postgresql', '=SUM(B2:B9)-SUM(B10:B20)', [
        ref('B2:B9', 'amount'),
        { ...ref('B10:B20', 'amount'), table: ' Sales ' },
      ]).refused?.why,
    ).toContain('other rows'));
  test('another table can have other rows', () =>
    expect(
      toTable('postgresql', '=SUM(B2:B9)-SUM(D2:D20)', [
        ref('B2:B9', 'amount'),
        { ...ref('D2:D20', 'cost'), table: 'costs' },
      ]).refused?.why ?? '',
    ).not.toContain('other rows'));
  test('the same rows, or a whole column, are fine', () => {
    for (const second of ['C2:C9', 'C$2:C$9', 'C:C'])
      expect(
        toTable('postgresql', `=SUM(B2:B9)/SUM(${second})`, [
          ref('B2:B9', 'amount'),
          ref(second, 'cost'),
        ]).refused,
      ).toBeNull();
  });
});

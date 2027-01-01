// Every row of the tables in R10, on the same rows in a sheet and in the databases. AC-11
// in specs/formula-converter.md. rules.json has what a sheet gives: Excel calculated it,
// and LibreOffice does again at GitHub.
const day = (date) => ({ date });

// The letter of each column in the sheet: its name in "sales", its kind and its rows,
// from row 2. An empty cell is null.
export const SALES = {
  A: ['region', 'text', ['North', 'South', null, 'North', 'East', 'South']],
  B: ['quantity', 'whole', [5, -7, null, 0, 12, 3]],
  C: ['price', 'number', [2.5, 0.1, 4, null, -1.25, 100]],
  D: ['discount', 'number', [0.5, null, 0.3, 2, 0, 1]],
  E: [
    'ordered',
    'date',
    [
      '2027-01-31',
      '2028-02-29',
      '2026-12-25',
      '2027-03-01',
      '2027-11-30',
      '2024-02-29',
    ].map(day),
  ],
  F: [
    'delivered',
    'date',
    [
      '2027-02-28',
      '2028-03-01',
      '2027-01-02',
      '2027-03-01',
      '2027-11-29',
      '2025-02-28',
    ].map(day),
  ],
  G: ['paid', 'yesno', [true, false, null, true, true, false]],
  H: [
    'note',
    'text',
    ['  a  b ', "O'Brien", null, '100% [new]_x', 'a-b-c', 'back\\slash'],
  ],
  I: ['weight', 'whole', [2, 3, 1, 4, 5, 2]],
  L: ['code', 'text', ['P-01', 'P-03', 'P-02', 'P-09', 'P-01', 'P-04']],
  M: ['team', 'text', ['red', 'blue', 'red', 'red', 'blue', 'red']],
};
export const PRODUCTS = {
  A: ['code', 'text', ['P-01', 'P-02', 'P-03', 'P-04']],
  B: ['name', 'text', ['Cap', 'Mug', null, 'Pen']],
  C: ['weight', 'whole', [120, 300, 45, null]],
};
const NEVER_EMPTY = ['E', 'F', 'I', 'L', 'M', 'Products!A'];

// values: [cell, what it is] of a cell that is one value for all rows.
export const VALUES = { $O$1: 0.5, P1: 3 };

const ONE_ROW = `
  =B2+C2
  =B2-C2
  =B2*C2
  =C2*1.21
  =(B2+C2)*D2
  =B2+C2*D2
  =B2-(C2-D2)
  =B2-(C2+D2)-I2
  =B2-(-3)
  =B2/I2
  =C2/D2
  =(B2+C2)/I2
  =B2*C2/I2
  =B2/I2/4
  =B2/(I2/4)
  =B2/(C2+D2)
  =I2/3
  =B2^I2
  =2^-2
  =-B2^2
  =-(B2+C2)
  =-(-3)*I2
  =B2%
  =C2*21%
  =ROUND(C2,1)
  =ROUND(B2*C2,0)
  =ROUND(I2/3,10)
  =ROUND(B2/2,0)
  =ROUND(B2*123,-2)
  =INT(C2)
  =INT(B2/I2)
  =ABS(B2)
  =SQRT(I2)
  =MOD(B2,3)
  =MOD(B2,-3)
  =MOD(B2,I2)
  =I2-MOD(B2,I2)
  =MOD(B2,B2)
  =B2*$O$1
  =I2^$O$1
  =IFERROR(B2/C2,0)
  =IFERROR(C2/D2,-1)
  =IFERROR((B2+1)/(D2-D2),7)
  =B2=C2
  =B2>=0
  =ISBLANK(B2)
  =ISBLANK(A2)
  =AND(B2>1,C2>1)
  =OR(B2>1,C2>1)
  =NOT(B2>1)
  =IF(B2>4,"big","small")
  =IF(B2>4,C2*0.9,C2)
  =IF(A2="North",1,0)
  =IF(A2<>"North",1,0)
  =IF(A2="",1,0)
  =IF(B2="",1,0)
  =IF(B2<>"",1,0)
  =IF(E2>F2,1,0)
  =IF(E2>=DATE(2027,3,1),"new","old")
  =IF(G2,1,0)
  =IF(G2=TRUE,1,0)
  =IF(G2=FALSE,1,0)
  =IF(NOT(G2),1,0)
  =IF(AND(G2,I2>1),1,0)
  =IF(OR(G2,I2>4),1,0)
  =IF(AND(B2>=3,OR(A2="North",A2="South")),C2*0.9,C2)
  =IF(AND(NOT(A2="North"),B2<5),1,0)
  =IF(B2,1,0)
  =IF(AND(B2,I2),1,0)
  =(B2>1)*C2
  =--(A2="North")
  =IF((B2>1)=(C2>1),1,0)
  =IFS(B2>4,"big",B2>1,"middle",TRUE,"small")
  =IF(B2>100,"big",IF(B2>1,"middle","small"))
  =SWITCH(I2,1,"one",2,"two","other")
  =SWITCH(A2,"North","N","South","S","?")
  =SWITCH(TRUE,B2>4,"big",B2>1,"middle","small")
  =A2&H2
  =A2&"-"&B2
  =CONCATENATE(A2,": ",I2)
  =A2&(B2*2)
  ="x"&F2-E2
  =LEFT(A2,3)
  =LEFT(A2)
  =LEFT(A2,0)
  =RIGHT(A2,3)
  =RIGHT(A2)
  =MID(A2,2,3)
  =MID(A2,4,50)
  =LEN(A2)
  =LEN(H2)
  =LEN(H2&" ")
  =UPPER(A2)
  =LOWER(A2)
  =TRIM(H2)
  =LEN(TRIM(H2))
  =SUBSTITUTE(H2,"-","")
  =SUBSTITUTE(H2,"B","x")
  =SUBSTITUTE(H2,"\\","/")
  =SUBSTITUTE(SUBSTITUTE(H2,"-",""),"b","B")
  =IF(SUBSTITUTE(H2,"-","")="abc",1,0)
  =UPPER(LEFT(A2,1))&LOWER(MID(A2,2,50))
  =E2+30
  =E2-30
  =30+E2
  =E2+B2
  =E2-B2
  =E2+I2*7
  =F2-E2
  =F2-E2+1
  =(F2-E2)/7
  =DAYS(F2,E2)
  =YEAR(E2)
  =MONTH(E2)
  =DAY(E2)
  =YEAR(E2)*100+MONTH(E2)
  =WEEKDAY(E2)
  =WEEKDAY(E2,1)
  =WEEKDAY(E2,2)
  =WEEKDAY(E2,2)*2
  =IF(WEEKDAY(E2,2)>5,"weekend","week")
  =EDATE(E2,1)
  =EDATE(E2,-12)
  =EDATE(E2,I2)
  =EDATE(E2,B2)
  =EDATE(E2,-I2)
  =EDATE(E2,I2+1)
  =EOMONTH(E2,0)
  =EOMONTH(E2,-1)
  =EOMONTH(E2,I2)
  =EOMONTH(E2,B2-1)
  =EOMONTH(E2,0)-E2
  =LET(x,B2+1,y,x*2,y*x)
  =LET(n,2,ROUND(C2/I2,n))
  =XLOOKUP(L2,Products!A:A,Products!B:B)
  =XLOOKUP(L2,Products!A:A,Products!C:C,0)
  =XLOOKUP(L2,Products!A:A,Products!B:B,"none")
  =VLOOKUP(L2,Products!A:C,3,FALSE)
  =VLOOKUP(L2,Products!A:C,1,FALSE)
  =IFNA(VLOOKUP(L2,Products!A:C,2,FALSE),"none")
  =IFERROR(VLOOKUP(L2,Products!A:C,3,FALSE),-1)
  =INDEX(Products!C:C,MATCH(L2,Products!A:A,0))
  =I2*VLOOKUP(L2,Products!A:C,3,FALSE)
  =XLOOKUP("P-0"&I2,Products!A:A,Products!C:C,-1)
  =C2/SUM(C:C)
  =C2-AVERAGE(C:C)
  =C2-MIN(C:C)
  =C2-MAX(C:C)
  =B2/COUNT(B:B)
  =I2/COUNTA(L:L)
  =SUMIFS(C:C,M:M,M2)
  =SUMIF(M:M,M2,B:B)
  =COUNTIF(M:M,M2)
  =AVERAGEIFS(C:C,M:M,M2)
  =MAXIFS(C:C,M:M,M2)
  =I2/SUMIFS(I:I,M:M,M2)
`;
const TOTALS = `
  =SUM(C2:C7)
  =SUM(B2:B7)
  =MIN(C2:C7)
  =MAX(C2:C7)
  =MIN(E2:E7)
  =MAX(E2:E7)
  =MAX(E2:E7)-MIN(E2:E7)
  =AVERAGE(C2:C7)
  =AVERAGE(B2:B7)
  =COUNT(C2:C7)
  =COUNT(E2:E7)
  =COUNTA(A2:A7)
  =ROWS(A2:A7)
  =ROWS(UNIQUE(A2:A7))
  =SUMPRODUCT(B2:B7,C2:C7)
  =SUMPRODUCT(B2:B7,I2:I7)
  =SUM(B2:B7)/COUNT(B2:B7)
  =ROUND(SUM(C2:C7)*1.21,2)
  =SUMIF(A2:A7,"North",C2:C7)
  =SUMIF(C2:C7,">1")
  =SUMIFS(C2:C7,A2:A7,"South")
  =SUMIFS(C2:C7,A2:A7,"West")
  =SUMIFS(C2:C7,A2:A7,"<>North")
  =SUMIFS(C2:C7,A2:A7,"<>North",B2:B7,">0")
  =SUMIFS(C2:C7,B2:B7,">="&P1)
  =SUMIFS(C2:C7,E2:E7,">="&DATE(2027,1,31),E2:E7,"<"&DATE(2027,11,30))
  =SUMIFS(C2:C7,E2:E7,DATE(2027,3,1))
  =SUMIFS(C2:C7,A2:A7,"North")/SUMIFS(C2:C7,A2:A7,"South")
  =SUMIFS(C2:C7,A2:A7,"North")/SUM(C2:C7)
  =SUMIFS(B2:B7,A2:A7,"North")+COUNTIF(A2:A7,"North")
  =SUMIFS(B2:B7,A2:A7,"North")/COUNTIFS(A2:A7,"South")
  =AVERAGEIF(A2:A7,"South",C2:C7)-AVERAGE(C2:C7)
  =AVERAGEIF(A2:A7,"South",C2:C7)
  =AVERAGEIFS(C2:C7,A2:A7,"South",B2:B7,">0")
  =AVERAGEIFS(C2:C7,A2:A7,"West")
  =MINIFS(C2:C7,A2:A7,"South")
  =MAXIFS(C2:C7,A2:A7,"West")
  =COUNTIF(B2:B7,0)
  =COUNTIF(B2:B7,"<100")
  =COUNTIF(B2:B7,"<=0")
  =COUNTIF(B2:B7,"<>0")
  =COUNTIF(A2:A7,"")
  =COUNTIF(A2:A7,"=")
  =COUNTIF(A2:A7,"<>")
  =COUNTIF(B2:B7,"<>")
  =COUNTIF(G2:G7,TRUE)
  =COUNTIF(G2:G7,FALSE)
  =COUNTIF(A2:A7,"N*")
  =COUNTIF(A2:A7,"*th")
  =COUNTIF(A2:A7,"*o*")
  =COUNTIF(A2:A7,"?????")
  =COUNTIF(A2:A7,"<>*th")
  =COUNTIF(A2:A7,"<>?????")
  =COUNTIF(H2:H7,"*%*")
  =COUNTIF(H2:H7,"*_*")
  =COUNTIF(H2:H7,"*[new]*")
  =COUNTIF(H2:H7,"*\\*")
  =COUNTIF(H2:H7,"O'Brien")
  =COUNTIF(H2:H7,"a~*")
`;
const linesOf = (text) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
export const RULES = [
  ...linesOf(ONE_ROW).map((formula) => ({ formula, isTotal: false })),
  ...linesOf(TOTALS).map((formula) => ({ formula, isTotal: true })),
];
export const ROWS = 6;

// The item for a formula, with every cell filled in.
export function filled(item, table = 'sales') {
  return {
    ...item,
    table,
    refs: item.refs.map((row) => {
      const plain = row.ref.replaceAll('$', '');
      const nth = plain.match(/^The (\w+) column of Products!/)?.[1];
      const letter = nth
        ? { first: 'A', second: 'B', third: 'C' }[nth]
        : plain.replace('Products!', '').match(/^[A-Z]+/)[0];
      const isSecond = plain.includes('Products!');
      if (row.ref in VALUES)
        return {
          ...row,
          ...{ table: '', column: '', kind: 'value', empties: '' },
          value: String(VALUES[row.ref]),
        };
      const [column, kind] = (isSecond ? PRODUCTS : SALES)[letter];
      const place = isSecond ? `Products!${letter}` : letter;
      return {
        ...row,
        ...{ table: isSecond ? 'products' : table, column, kind, value: '' },
        empties: NEVER_EMPTY.includes(place) ? 'no' : 'yes',
      };
    }),
  };
}

export const tables = Object.fromEntries(
  Object.entries({ sales: SALES, products: PRODUCTS }).map(
    ([name, columns]) => [
      name,
      Object.fromEntries(
        Object.values(columns).map(([column, kind, values]) => [
          column,
          { kind, values },
        ]),
      ),
    ],
  ),
);

// The sheets, with every formula in a column of its own from S on: for each of the rows,
// or once.
export function sheetsOf(letterAt) {
  const own = {};
  const serial = (date) => Date.parse(date) / 86400000 + 25569;
  const put = (cells, columns) => {
    for (const [letter, [, , values]] of Object.entries(columns))
      values.forEach((value, at) => {
        if (value !== null)
          cells[`${letter}${at + 2}`] = value.date
            ? { date: serial(value.date) }
            : value;
      });
    return cells;
  };
  put(own, SALES);
  for (const [place, value] of Object.entries(VALUES))
    own[place.replaceAll('$', '')] = value;
  RULES.forEach(({ formula, isTotal }, at) => {
    for (let row = 0; row < (isTotal ? 1 : ROWS); row += 1)
      own[`${letterAt(at)}${row + 2}`] = {
        formula: movedDown(formula, row),
        ...(formula.startsWith('=LET(') && { names: ['x', 'y', 'n'] }),
      };
  });
  return [
    { name: 'Sales', cells: own },
    { name: 'Products', cells: put({}, PRODUCTS) },
  ];
}

// The formula as it is some rows lower. Texts and whole columns stay as they are.
export const movedDown = (formula, rows) =>
  formula
    .split(/("(?:[^"]|"")*")/)
    .map((part, at) =>
      at % 2 === 1
        ? part
        : part.replace(
            /(?<![A-Za-z$:!])([A-Z])2(?![\d:(])/g,
            (_, letter) => `${letter}${2 + rows}`,
          ),
    )
    .join('');

// What a sheet gives, as a database has to: no answer where the sheet has an error.
export const asInDatabase = (value) =>
  value !== null && typeof value === 'object' ? null : value;

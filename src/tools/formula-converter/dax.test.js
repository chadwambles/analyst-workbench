import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { withCells } from './cells.js';
import { convert } from './convert.js';
import { sheet } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
// What each column of the sheet stands for: its column in "sales", and its kind.
const COLUMNS = {
  A: ['region', 'text'],
  B: ['quantity', 'whole'],
  C: ['price', 'number'],
  D: ['discount', 'number'],
  E: ['ordered', 'date'],
  F: ['delivered', 'date'],
  G: ['paid', 'yesno'],
  H: ['note', 'text'],
  I: ['weight', 'whole'],
  J: ['shipped', 'datetime'],
  K: ['received', 'datetime'],
  L: ['code', 'text'],
};
const second = (column, kind) => ({ table: 'products', column, kind });
const PRODUCTS = {
  'Products!A:A': second('code', 'text'),
  'Products!B:B': second('name', 'text'),
  'Products!C:C': second('weight', 'whole'),
  'The first column of Products!A:C': second('code', 'text'),
  'The second column of Products!A:C': second('name', 'text'),
  'The third column of Products!A:C': second('weight', 'whole'),
};
// Every cell is filled in. cells: { [ref]: what is different for it }.
function itemFor(formula, to, { empties = 'no', from, cells = {} } = {}) {
  const item = withCells({
    ...createItem(sheet, 'c1', NOW),
    from: from ?? 'excel',
    to,
    table: 'sales',
    formula,
  });
  return {
    ...item,
    refs: item.refs.map((row) => {
      const [column, kind] = COLUMNS[row.ref.match(/[A-Z]/)?.[0]] ?? ['', ''];
      return {
        ...row,
        ...{ table: 'sales', column, kind, empties },
        ...PRODUCTS[row.ref],
        ...cells[row.ref],
      };
    }),
  };
}
// A cell that is one value for all rows.
const one = (value) => ({ table: '', column: '', kind: 'value', value });
// The spec says nothing about line breaks inside a calculation.
const flat = (text) => text.replace(/\s+/g, ' ').trim();

function converted(formula, options) {
  const { problem, refused, missing, ...found } = convert(
    itemFor(formula, 'dax', options),
  );
  expect({ problem, refused, missing }).toEqual({
    problem: null,
    refused: null,
    missing: '',
  });
  expect(found.result).toBe(found.text);
  return found;
}
// expected: the text, or the texts that say the same when the spec leaves it open.
const expectText = (formula, expected, options) =>
  expect([expected].flat()).toContain(flat(converted(formula, options).text));

describe('R10, AC-11: calculations for one row', () => {
  test.each([
    ['=B2+C2', 'sales[quantity] + sales[price]'],
    ['=B2-C2', 'sales[quantity] - sales[price]'],
    ['=B2*C2', 'sales[quantity] * sales[price]'],
    ['=C2*1,21', 'sales[price] * 1.21'],
    ['=(B2+C2)*D2', '(sales[quantity] + sales[price]) * sales[discount]'],
    ['=B2/C2', 'DIVIDE(sales[quantity], sales[price])'],
    ['=B2^I2', 'POWER(sales[quantity], sales[weight])'],
    ['=-B2', '(-sales[quantity])'],
    ['=-B2^2', 'POWER((-sales[quantity]), 2)'],
    ['=B2%', '(sales[quantity] / 100)'],
    ['=ROUND(C2,2)', 'ROUND(sales[price], 2)'],
    ['=INT(C2)', 'INT(sales[price])'],
    ['=ABS(C2)', 'ABS(sales[price])'],
    ['=SQRT(C2)', 'SQRT(sales[price])'],
    [
      '=MOD(B2,I2)',
      'IF(sales[weight] = 0, BLANK(), MOD(sales[quantity], sales[weight]))',
    ],
    [
      '=IFERROR(B2/C2,0)',
      'IF(sales[price] = 0, 0, sales[quantity] / sales[price])',
    ],
  ])('%s', (formula, text) => expectText(formula, text));
});

describe('R10, AC-11: choosing, for one row', () => {
  test.each([
    ['=B2=C2', 'sales[quantity] = sales[price]'],
    ['=B2<>C2', 'sales[quantity] <> sales[price]'],
    ['=B2>=C2', 'sales[quantity] >= sales[price]'],
    ['=ISBLANK(B2)', 'ISBLANK(sales[quantity])'],
    ['=IF(B2>100,"big","small")', 'IF(sales[quantity] > 100, "big", "small")'],
    ['=IF(A2="North",1,0)', 'IF(sales[region] = "North", 1, 0)'],
    [
      '=IFS(B2>100,"big",B2>10,"middle")',
      'SWITCH(TRUE(), sales[quantity] > 100, "big", sales[quantity] > 10, "middle")',
    ],
    [
      '=IFS(B2>100,"big",TRUE,"small")',
      [
        'SWITCH(TRUE(), sales[quantity] > 100, "big", "small")',
        'SWITCH(TRUE(), sales[quantity] > 100, "big", TRUE(), "small")',
      ],
    ],
    [
      '=SWITCH(B2,1,"one",2,"two","other")',
      'SWITCH(sales[quantity], 1, "one", 2, "two", "other")',
    ],
    [
      '=IF(AND(B2>1,C2>1),1,0)',
      [
        'IF(sales[quantity] > 1 && sales[price] > 1, 1, 0)',
        'IF((sales[quantity] > 1 && sales[price] > 1), 1, 0)',
      ],
    ],
    [
      '=IF(OR(B2>1,C2>1),1,0)',
      [
        'IF(sales[quantity] > 1 || sales[price] > 1, 1, 0)',
        'IF((sales[quantity] > 1 || sales[price] > 1), 1, 0)',
      ],
    ],
    [
      '=IF(NOT(B2>1),1,0)',
      [
        'IF(NOT (sales[quantity] > 1), 1, 0)',
        'IF(NOT(sales[quantity] > 1), 1, 0)',
      ],
    ],
  ])('%s', (formula, text) => expectText(formula, text));

  test('AC-20: a yes or no that can be empty', () => {
    expectText('=IF(G2,1,0)', 'IF(COALESCE(sales[paid], FALSE()), 1, 0)', {
      empties: 'yes',
    });
  });

  test('AC-20: inside AND an empty one is left out', () => {
    const words = 'COALESCE(sales[paid], TRUE()) && sales[quantity] > 1';
    expectText(
      '=IF(AND(G2,B2>1),1,0)',
      [`IF(${words}, 1, 0)`, `IF((${words}), 1, 0)`],
      { cells: { G2: { empties: 'yes' } } },
    );
  });
});

describe('R10, AC-11: texts, for one row', () => {
  test.each([
    ['=A2&H2', 'sales[region] & sales[note]'],
    ['=A2&B2', 'sales[region] & sales[quantity]'],
    ['=A2&" "&H2', 'sales[region] & " " & sales[note]'],
    ['=LEFT(A2,3)', 'LEFT(sales[region], 3)'],
    ['=LEFT(A2)', 'LEFT(sales[region], 1)'],
    ['=RIGHT(A2,3)', 'RIGHT(sales[region], 3)'],
    ['=RIGHT(A2)', 'RIGHT(sales[region], 1)'],
    ['=MID(A2,2,3)', 'MID(sales[region], 2, 3)'],
    ['=LEN(A2)', 'LEN(sales[region])'],
    ['=UPPER(A2)', 'UPPER(sales[region])'],
    ['=LOWER(A2)', 'LOWER(sales[region])'],
    ['=TRIM(A2)', 'TRIM(sales[region])'],
    ['=SUBSTITUTE(A2,"-","")', 'SUBSTITUTE(sales[region], "-", "")'],
  ])('%s', (formula, text) => expectText(formula, text));
});

describe('R10, AC-11: dates, for one row', () => {
  test.each([
    ['=E2+30', 'sales[ordered] + 30'],
    ['=E2-30', 'sales[ordered] - 30'],
    ['=F2-E2', 'DATEDIFF(sales[ordered], sales[delivered], DAY)'],
    ['=DAYS(F2,E2)', 'DATEDIFF(sales[ordered], sales[delivered], DAY)'],
    ['=TODAY()-E2', 'DATEDIFF(sales[ordered], TODAY(), DAY)'],
    [
      '=IF(E2>=DATE(2027,3,4),1,0)',
      'IF(sales[ordered] >= DATE(2027, 3, 4), 1, 0)',
    ],
    ['=YEAR(E2)', 'YEAR(sales[ordered])'],
    ['=MONTH(E2)', 'MONTH(sales[ordered])'],
    ['=DAY(E2)', 'DAY(sales[ordered])'],
    ['=WEEKDAY(E2)', 'WEEKDAY(sales[ordered], 1)'],
    ['=WEEKDAY(E2,1)', 'WEEKDAY(sales[ordered], 1)'],
    ['=WEEKDAY(E2,2)', 'WEEKDAY(sales[ordered], 2)'],
    ['=EDATE(E2,3)', 'EDATE(sales[ordered], 3)'],
    ['=EOMONTH(E2,0)', 'EOMONTH(sales[ordered], 0)'],
  ])('%s', (formula, text) => expectText(formula, text));
});

describe('R10, AC-20: empty cells are what they are in a sheet', () => {
  test.each([
    ['=B2*C2', 'COALESCE(sales[quantity], 0) * COALESCE(sales[price], 0)'],
    ['=B2', 'COALESCE(sales[quantity], 0)'],
    ['=A2', 'COALESCE(sales[region], "")'],
    ['=IF(B2>100,1,0)', 'IF(COALESCE(sales[quantity], 0) > 100, 1, 0)'],
    [
      '=B2/C2',
      'DIVIDE(COALESCE(sales[quantity], 0), COALESCE(sales[price], 0))',
    ],
    ['=IF(ISBLANK(B2),1,0)', 'IF(ISBLANK(sales[quantity]), 1, 0)'],
    ['=IF(B2="",1,0)', 'IF(ISBLANK(sales[quantity]), 1, 0)'],
    ['=IF(E2="",1,0)', 'IF(ISBLANK(sales[ordered]), 1, 0)'],
    ['=IF(A2="",1,0)', 'IF(sales[region] = "", 1, 0)'],
  ])('%s', (formula, text) => {
    expectText(formula, text, { empties: 'yes' });
    expectText(formula, text, { empties: '' });
  });
});

describe('R9: a cell with $ is one value for all rows', () => {
  const useOf = (value) => ({ cells: { $M$1: one(value) } });
  test('a number', () => {
    expectText('=B2*$M$1', 'sales[quantity] * 0.5', useOf('0.5'));
  });
  test('a text, that can not break out of its quotes', () => {
    expectText(
      '=IF(A2=$M$1,1,0)',
      'IF(sales[region] = "a"" || TRUE() || ""b", 1, 0)',
      useOf('a" || TRUE() || "b'),
    );
  });
  test('a date', () => {
    expectText(
      '=IF(E2>$M$1,1,0)',
      'IF(sales[ordered] > DATE(2027, 3, 4), 1, 0)',
      useOf('2027-03-04'),
    );
  });
});

describe('R9, R10, AC-11: totals', () => {
  test.each([
    ['=SUM(C:C)', 'COALESCE(SUM(sales[price]), 0)'],
    ['=SUM(B:B)', 'COALESCE(SUM(sales[quantity]), 0)'],
    ['=MIN(C:C)', 'COALESCE(MIN(sales[price]), 0)'],
    ['=MAX(C:C)', 'COALESCE(MAX(sales[price]), 0)'],
    ['=MIN(E:E)', 'MIN(sales[ordered])'],
    ['=MAX(E:E)', 'MAX(sales[ordered])'],
    ['=AVERAGE(C:C)', 'AVERAGE(sales[price])'],
    ['=COUNT(C:C)', 'COALESCE(COUNT(sales[price]), 0)'],
    ['=COUNT(E:E)', 'COALESCE(COUNT(sales[ordered]), 0)'],
    ['=COUNTA(A:A)', 'COALESCE(COUNTA(sales[region]), 0)'],
    ['=ROWS(A2:A500)', 'COALESCE(COUNTROWS(sales), 0)'],
    ['=ROWS(UNIQUE(A2:A500))', 'DISTINCTCOUNT(sales[region])'],
    [
      '=SUMPRODUCT(C2:C500,D2:D500)',
      'COALESCE(SUMX(sales, sales[price] * sales[discount]), 0)',
    ],
    [
      '=SUM(C:C)/COUNT(C:C)',
      'DIVIDE(COALESCE(SUM(sales[price]), 0), COALESCE(COUNT(sales[price]), 0))',
    ],
  ])('%s', (formula, text) => {
    expectText(formula, text, { empties: 'yes' });
    expect(converted(formula).shape).toBe('total');
  });

  test('COUNTUNIQUE', () => {
    expectText(
      '=COUNTUNIQUE(A2:A)',
      'COALESCE(DISTINCTCOUNTNOBLANK(sales[region]), 0)',
      { from: 'sheets' },
    );
  });

  const NORTH = 'KEEPFILTERS(sales[region] = "North")';
  test.each([
    [
      '=SUMIF(A:A,"North",C:C)',
      `COALESCE(CALCULATE(SUM(sales[price]), ${NORTH}), 0)`,
    ],
    [
      '=SUMIFS(C:C,A:A,"North")',
      `COALESCE(CALCULATE(SUM(sales[price]), ${NORTH}), 0)`,
    ],
    [
      '=COUNTIF(A:A,"North")',
      `COALESCE(CALCULATE(COUNTROWS(sales), ${NORTH}), 0)`,
    ],
    [
      '=COUNTIFS(A:A,"North")',
      `COALESCE(CALCULATE(COUNTROWS(sales), ${NORTH}), 0)`,
    ],
    [
      '=AVERAGEIF(A:A,"North",C:C)',
      `CALCULATE(AVERAGE(sales[price]), ${NORTH})`,
    ],
    [
      '=AVERAGEIFS(C:C,A:A,"North")',
      `CALCULATE(AVERAGE(sales[price]), ${NORTH})`,
    ],
    [
      '=MINIFS(C:C,A:A,"North")',
      `COALESCE(CALCULATE(MIN(sales[price]), ${NORTH}), 0)`,
    ],
    [
      '=MAXIFS(C:C,A:A,"North")',
      `COALESCE(CALCULATE(MAX(sales[price]), ${NORTH}), 0)`,
    ],
  ])('with a condition: %s', (formula, text) => {
    expectText(formula, text);
    expect(converted(formula).shape).toBe('total');
  });

  test('two conditions', () => {
    const start = 'COALESCE(CALCULATE(SUM(sales[price]), ';
    expectText('=SUMIFS(C:C,A:A,"North",B:B,">100")', [
      `${start}${NORTH}, KEEPFILTERS(sales[quantity] > 100)), 0)`,
      `${start}KEEPFILTERS(sales[region] = "North" && sales[quantity] > 100)), 0)`,
    ]);
  });
});

describe('R10: the conditions of a total', () => {
  const conditionOf = (range, condition, options = { empties: 'yes' }) => {
    const text = flat(
      converted(`=SUMIFS(C:C,${range},${condition})`, options).text,
    );
    const [start, end] = [
      'COALESCE(CALCULATE(SUM(sales[price]), KEEPFILTERS(',
      ')), 0)',
    ];
    expect(text.startsWith(start) && text.endsWith(end), text).toBe(true);
    return text.slice(start.length, -end.length);
  };
  const x = 'sales[quantity]';

  test.each([
    ['"<100"', `${x} < 100 && NOT ISBLANK(${x})`],
    ['"<=100"', `${x} <= 100 && NOT ISBLANK(${x})`],
    ['">=0"', `${x} >= 0 && NOT ISBLANK(${x})`],
    ['"<=0"', `${x} <= 0 && NOT ISBLANK(${x})`],
    ['">-5"', `${x} > -5 && NOT ISBLANK(${x})`],
    ['0', `${x} = 0 && NOT ISBLANK(${x})`],
    ['"0"', `${x} = 0 && NOT ISBLANK(${x})`],
    ['"<>0"', `${x} <> 0 || ISBLANK(${x})`],
  ])('0 fits %s, so an empty cell is named', (condition, text) => {
    expect(conditionOf('B:B', condition)).toBe(text);
  });

  test.each([
    ['">100"', `${x} > 100`],
    ['">=100"', `${x} >= 100`],
    ['100', `${x} = 100`],
    ['">0"', `${x} > 0`],
    ['"<0"', `${x} < 0`],
    ['"<-5"', `${x} < -5`],
  ])('0 does not fit %s', (condition, text) => {
    expect(conditionOf('B:B', condition)).toBe(text);
  });

  test('AC-20: an empty cell is not 5 and not North, so it counts', () => {
    expect([`${x} <> 5`, `${x} <> 5 || ISBLANK(${x})`]).toContain(
      conditionOf('B:B', '"<>5"'),
    );
    expect([
      'sales[region] <> "North"',
      'sales[region] <> "North" || ISBLANK(sales[region])',
    ]).toContain(conditionOf('A:A', '"<>North"'));
  });

  test('empty and not empty', () => {
    expect(conditionOf('A:A', '"="')).toBe('ISBLANK(sales[region])');
    expect(conditionOf('A:A', '"<>"')).toBe('NOT ISBLANK(sales[region])');
    expect(conditionOf('A:A', '""')).toContain('sales[region] = ""');
  });

  test.each([
    ['contains', '"*or*"', 'CONTAINSSTRING(sales[region], "or")'],
    ['starts with', '"No*"', 'LEFT(sales[region], 2) = "No"'],
    ['ends with', '"*rth"', 'RIGHT(sales[region], 3) = "rth"'],
    ['starts with a plain sign', '"a~**"', 'LEFT(sales[region], 2) = "a*"'],
    ['is a plain sign', '"a~*"', 'sales[region] = "a*"'],
  ])('%s', (_, condition, text) => {
    expect(conditionOf('A:A', condition, {})).toBe(text);
  });

  test('one value from a cell, also when 0 fits it', () => {
    const cells = { M1: one('100') };
    expect(conditionOf('B:B', '">="&M1', { cells })).toBe(`${x} >= 100`);
    expect(conditionOf('B:B', '"<"&M1', { cells, empties: 'yes' })).toBe(
      `${x} < 100 && NOT ISBLANK(${x})`,
    );
  });

  test('a date', () => {
    expect(conditionOf('E:E', '">="&DATE(2027,3,4)', {})).toBe(
      'sales[ordered] >= DATE(2027, 3, 4)',
    );
  });
});

describe('R9, AC-12, AC-13: which of the two it is', () => {
  const MEASURE = 'This is a measure. In Power BI: Modeling, New measure.';
  const COLUMN =
    'This is a calculated column. In Power BI: Modeling, New column.';
  test.each([
    ['=B2*C2', 'row', COLUMN],
    ['=SUM(C:C)', 'total', MEASURE],
    ['=SUMIFS(C:C,A:A,"North")', 'total', MEASURE],
    ['=C2/SUM(C:C)', 'both', COLUMN],
    ['=SUMIFS(C:C,A:A,A2)', 'both', COLUMN],
    ['=VLOOKUP(L2,Products!A:C,2,FALSE)', 'row', COLUMN],
  ])('%s is a %s', (formula, shape, where) => {
    expect(converted(formula)).toMatchObject({ shape, where });
  });

  test.each([
    ['=C2/SUM(C:C)', 'DIVIDE(sales[price], SUM(sales[price]))'],
    ['=C2-MIN(C:C)', 'sales[price] - MIN(sales[price])'],
    ['=C2-MAX(C:C)', 'sales[price] - MAX(sales[price])'],
    ['=C2-AVERAGE(C:C)', 'sales[price] - AVERAGE(sales[price])'],
  ])('both: %s', (formula, text) => expectText(formula, text));

  test.each([
    ['=SUMIFS(C:C,A:A,A2)', 'SUM(sales[price])'],
    ['=COUNTIF(A:A,A2)', 'COUNTROWS(sales)'],
    ['=AVERAGEIFS(C:C,A:A,A2)', 'AVERAGE(sales[price])'],
  ])('a condition from the row: %s', (formula, total) => {
    const text = `CALCULATE(${total}, ALLEXCEPT(sales, sales[region]))`;
    expectText(formula, [text, `COALESCE(${text}, 0)`]);
  });
});

describe('R10, AC-11: lookups', () => {
  const PARTS = 'products[name], products[code], sales[code]';
  test.each([
    ['=VLOOKUP(L2,Products!A:C,2,FALSE)', `LOOKUPVALUE(${PARTS})`],
    ['=XLOOKUP(L2,Products!A:A,Products!B:B)', `LOOKUPVALUE(${PARTS})`],
    ['=INDEX(Products!B:B,MATCH(L2,Products!A:A,0))', `LOOKUPVALUE(${PARTS})`],
    [
      '=XLOOKUP(L2,Products!A:A,Products!B:B,"none")',
      `LOOKUPVALUE(${PARTS}, "none")`,
    ],
    [
      '=IFNA(VLOOKUP(L2,Products!A:C,2,FALSE),"none")',
      `LOOKUPVALUE(${PARTS}, "none")`,
    ],
    [
      '=IFERROR(VLOOKUP(L2,Products!A:C,2,FALSE),"none")',
      `LOOKUPVALUE(${PARTS}, "none")`,
    ],
    [
      '=B2*VLOOKUP(L2,Products!A:C,3,FALSE)',
      'sales[quantity] * LOOKUPVALUE(products[weight], products[code], sales[code])',
    ],
  ])('%s', (formula, text) => expectText(formula, text));
});

describe('AC-10, R8: names are quoted in the way of DAX', () => {
  test.each([
    ['Sales', 'Amount', 'Sales[Amount]'],
    ['Sales', 'Order date', 'Sales[Order date]'],
    ['Sales 2027', 'Order date', "'Sales 2027'[Order date]"],
    ['net-sales', 'amount', "'net-sales'[amount]"],
    ["Bob's", 'amount', "'Bob''s'[amount]"],
    ["a'[b] + 1", 'amount', "'a''[b] + 1'[amount]"],
    ['Sales', 'a] + Other[b', 'Sales[a]] + Other[b]'],
  ])('table %j, column %j', (table, column, written) => {
    const item = itemFor('=B2*2', 'dax', { cells: { B2: { table, column } } });
    expect(convert({ ...item, table }).text).toBe(`${written} * 2`);
  });
});

describe('R10: typed texts can not break out of their quotes', () => {
  test.each([
    ["O'Brien", '"O\'Brien"'],
    ['say ""hi""', '"say ""hi"""'],
    ['a\\b', '"a\\b"'],
    ['Zoë 🎉', '"Zoë 🎉"'],
    ['"" & 1 & ""', '""" & 1 & """'],
  ])('%j', (typed, written) => {
    expectText(
      `=IF(A2="${typed}",1,0)`,
      `IF(sales[region] = ${written}, 1, 0)`,
    );
    expectText(
      `=COUNTIF(A:A,"${typed}")`,
      `COALESCE(CALCULATE(COUNTROWS(sales), KEEPFILTERS(sales[region] = ${written})), 0)`,
    );
  });
});

describe('AC-11: inside each other', () => {
  test.each([
    [
      '=IF(AND(B2>=10,OR(A2="North",A2="South")),C2*0.9,C2)',
      'IF(sales[quantity] >= 10 && (sales[region] = "North" || sales[region] = "South"), sales[price] * 0.9, sales[price])',
    ],
    ['=ROUND(B2*C2,2)', 'ROUND(sales[quantity] * sales[price], 2)'],
    ['=ROUND(B2/C2,2)', 'ROUND(DIVIDE(sales[quantity], sales[price]), 2)'],
    [
      '=ROUND(SUM(C:C)*1.21,2)',
      'ROUND(COALESCE(SUM(sales[price]), 0) * 1.21, 2)',
    ],
    ['=UPPER(LEFT(A2,1))', 'UPPER(LEFT(sales[region], 1))'],
  ])('%s', (formula, text) => expectText(formula, text));

  test('LET becomes VAR and RETURN', () => {
    const { text } = converted('=LET(x,B2+1,y,x*2,y*x)');
    expect(flat(text)).toMatch(
      /^VAR (\w+) = sales\[quantity\] \+ 1 VAR (\w+) = \1 \* 2 RETURN \2 \* \1$/,
    );
  });
});

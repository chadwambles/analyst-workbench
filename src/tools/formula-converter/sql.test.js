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

const SQL = ['postgresql', 'sqlserver', 'mysql'];
function converted(formula, to, options) {
  const { problem, refused, missing, ...found } = convert(
    itemFor(formula, to, options),
  );
  expect({ problem, refused, missing }).toEqual({
    problem: null,
    refused: null,
    missing: '',
  });
  return found;
}
// expected: the text, or the texts that say the same when the spec leaves it open.
const expectText = (formula, to, expected, options) =>
  expect([expected].flat()).toContain(
    flat(converted(formula, to, options).text),
  );
// A row is the formula and its text in PostgreSQL, SQL Server and MySQL. One text is for
// all three.
const inEach = (rows) =>
  rows.flatMap(([formula, ...texts]) =>
    SQL.map((to, index) => [formula, to, texts[index] ?? texts[0]]),
  );
// A row is the formula and what is behind WHERE.
const whereOf = (formula, to, options) => {
  const { result } = converted(formula, to, options);
  return flat(result).split(' WHERE ')[1];
};

describe('R10, AC-11: calculations for one row', () => {
  test.each(
    inEach([
      ['=B2+C2', 'quantity + price'],
      ['=B2-C2', 'quantity - price'],
      ['=B2*C2', 'quantity * price'],
      ['=C2*1.21', 'price * 1.21'],
      ['=C2*1,21', 'price * 1.21'],
      ['=(B2+C2)*D2', '(quantity + price) * discount'],
      ['=B2+C2*D2', 'quantity + price * discount'],
      ['=B2-(C2-D2)', 'quantity - (price - discount)'],
      [
        '=B2/C2',
        'quantity::numeric / NULLIF(price, 0)',
        'CAST(quantity AS float) / NULLIF(price, 0)',
        'quantity * 1.0e0 / NULLIF(price, 0)',
      ],
      [
        '=(B2+C2)/D2',
        '(quantity + price)::numeric / NULLIF(discount, 0)',
        [
          'CAST((quantity + price) AS float) / NULLIF(discount, 0)',
          'CAST(quantity + price AS float) / NULLIF(discount, 0)',
        ],
        '(quantity + price) * 1.0e0 / NULLIF(discount, 0)',
      ],
      [
        '=B2/(C2+D2)',
        [
          'quantity::numeric / NULLIF(price + discount, 0)',
          'quantity::numeric / NULLIF((price + discount), 0)',
        ],
        [
          'CAST(quantity AS float) / NULLIF(price + discount, 0)',
          'CAST(quantity AS float) / NULLIF((price + discount), 0)',
        ],
        [
          'quantity * 1.0e0 / NULLIF(price + discount, 0)',
          'quantity * 1.0e0 / NULLIF((price + discount), 0)',
        ],
      ],
      [
        '=B2^I2',
        'POWER(quantity::numeric, weight)',
        'POWER(CAST(quantity AS float), weight)',
        'POWER(quantity, weight)',
      ],
      ['=-B2', '(-quantity)'],
      [
        '=-B2^2',
        'POWER((-quantity)::numeric, 2)',
        'POWER(CAST((-quantity) AS float), 2)',
        'POWER((-quantity), 2)',
      ],
      ['=B2%', '(quantity / 100.0)'],
      ['=C2*21%', 'price * (21 / 100.0)'],
      [
        '=ROUND(C2,2)',
        'ROUND(price::numeric, 2)',
        'ROUND(CAST(price AS decimal(38, 10)), 2)',
        'ROUND(CAST(price AS DECIMAL(38, 10)), 2)',
      ],
      ['=INT(C2)', 'FLOOR(price)'],
      ['=ABS(C2)', 'ABS(price)'],
      ['=SQRT(C2)', 'SQRT(price)'],
      [
        '=MOD(B2,I2)',
        'quantity - weight * FLOOR(quantity::numeric / NULLIF(weight, 0))',
        'quantity - weight * FLOOR(CAST(quantity AS float) / NULLIF(weight, 0))',
        'quantity - weight * FLOOR(quantity * 1.0e0 / NULLIF(weight, 0))',
      ],
      [
        '=IFERROR(B2/C2,0)',
        'CASE WHEN price = 0 THEN 0 ELSE quantity::numeric / price END',
        'CASE WHEN price = 0 THEN 0 ELSE CAST(quantity AS float) / price END',
        'CASE WHEN price = 0 THEN 0 ELSE quantity * 1.0e0 / price END',
      ],
    ]),
  )('%s, %s', expectText);
});

describe('R10, AC-11: choosing, for one row', () => {
  const truth = (words) => [
    words,
    `CASE WHEN ${words} THEN 1 ELSE 0 END`,
    words,
  ];
  test.each(
    inEach([
      ['=B2=C2', ...truth('quantity = price')],
      ['=B2<>C2', ...truth('quantity <> price')],
      ['=B2<C2', ...truth('quantity < price')],
      ['=B2<=C2', ...truth('quantity <= price')],
      ['=B2>C2', ...truth('quantity > price')],
      ['=B2>=C2', ...truth('quantity >= price')],
      ['=ISBLANK(B2)', ...truth('quantity IS NULL')],
      [
        '=IF(B2>100,"big","small")',
        "CASE WHEN quantity > 100 THEN 'big' ELSE 'small' END",
      ],
      [
        '=IF(B2>100;C2*0,9;C2)',
        'CASE WHEN quantity > 100 THEN price * 0.9 ELSE price END',
      ],
      ['=IF(A2="North",1,0)', "CASE WHEN region = 'North' THEN 1 ELSE 0 END"],
      ['=IF(E2>F2,1,0)', 'CASE WHEN ordered > delivered THEN 1 ELSE 0 END'],
      [
        '=IFS(B2>100,"big",B2>10,"middle")',
        "CASE WHEN quantity > 100 THEN 'big' WHEN quantity > 10 THEN 'middle' END",
      ],
      [
        '=SWITCH(B2,1,"one",2,"two","other")',
        "CASE WHEN quantity = 1 THEN 'one' WHEN quantity = 2 THEN 'two' ELSE 'other' END",
      ],
      ['=SWITCH(B2,1,"one")', "CASE WHEN quantity = 1 THEN 'one' END"],
      [
        '=IF(AND(B2>1,C2>1),1,0)',
        [
          'CASE WHEN quantity > 1 AND price > 1 THEN 1 ELSE 0 END',
          'CASE WHEN (quantity > 1 AND price > 1) THEN 1 ELSE 0 END',
        ],
      ],
      [
        '=IF(OR(B2>1,C2>1),1,0)',
        [
          'CASE WHEN quantity > 1 OR price > 1 THEN 1 ELSE 0 END',
          'CASE WHEN (quantity > 1 OR price > 1) THEN 1 ELSE 0 END',
        ],
      ],
      [
        '=IF(NOT(B2>1),1,0)',
        [
          'CASE WHEN NOT (quantity > 1) THEN 1 ELSE 0 END',
          'CASE WHEN NOT(quantity > 1) THEN 1 ELSE 0 END',
        ],
      ],
    ]),
  )('%s, %s', expectText);

  test.each(
    inEach([
      [
        '=IFS(B2>100,"big",TRUE,"small")',
        [
          "CASE WHEN quantity > 100 THEN 'big' ELSE 'small' END",
          "CASE WHEN quantity > 100 THEN 'big' WHEN TRUE THEN 'small' END",
        ],
        // SQL Server has no TRUE.
        [
          "CASE WHEN quantity > 100 THEN 'big' ELSE 'small' END",
          "CASE WHEN quantity > 100 THEN 'big' WHEN 1 = 1 THEN 'small' END",
        ],
      ],
    ]),
  )('TRUE as the last case: %s, %s', expectText);

  test.each(
    inEach([
      [
        '=IF(G2,1,0)',
        'CASE WHEN COALESCE(paid, FALSE) THEN 1 ELSE 0 END',
        'CASE WHEN COALESCE(paid, 0) = 1 THEN 1 ELSE 0 END',
      ],
      [
        '=IF(G2=TRUE,1,0)',
        'CASE WHEN COALESCE(paid, FALSE) THEN 1 ELSE 0 END',
        'CASE WHEN COALESCE(paid, 0) = 1 THEN 1 ELSE 0 END',
      ],
    ]),
  )('AC-20: a yes or no that can be empty: %s, %s', (formula, to, text) => {
    expectText(formula, to, text, { empties: 'yes' });
  });

  test.each([
    ['postgresql', 'COALESCE(paid, TRUE)'],
    ['sqlserver', 'COALESCE(paid, 1) = 1'],
    ['mysql', 'COALESCE(paid, TRUE)'],
  ])('AC-20: inside AND an empty one is left out, %s', (to, words) => {
    const { text } = converted('=IF(AND(G2,B2>1),1,0)', to, {
      cells: { G2: { empties: 'yes' } },
    });
    expect([
      `CASE WHEN ${words} AND quantity > 1 THEN 1 ELSE 0 END`,
      `CASE WHEN (${words} AND quantity > 1) THEN 1 ELSE 0 END`,
    ]).toContain(flat(text));
  });
});

describe('R10, AC-11: texts, for one row', () => {
  test.each(
    inEach([
      ['=LEFT(A2,3)', 'LEFT(region, 3)'],
      ['=LEFT(A2)', 'LEFT(region, 1)'],
      ['=LEFT(A2,0)', 'LEFT(region, 0)'],
      ['=RIGHT(A2,3)', 'RIGHT(region, 3)'],
      ['=RIGHT(A2)', 'RIGHT(region, 1)'],
      ['=MID(A2,2,3)', 'SUBSTRING(region, 2, 3)'],
      ['=MID(A2,1,3)', 'SUBSTRING(region, 1, 3)'],
      [
        '=LEN(A2)',
        'LENGTH(region)',
        "LEN(region + '.') - 1",
        'CHAR_LENGTH(region)',
      ],
      ['=UPPER(A2)', 'UPPER(region)'],
      ['=LOWER(A2)', 'LOWER(region)'],
      [
        '=TRIM(A2)',
        "TRIM(REGEXP_REPLACE(region, ' +', ' ', 'g'))",
        "TRIM(REPLACE(REPLACE(REPLACE(region, ' ', ' ' + CHAR(7)), CHAR(7) + ' ', ''), CHAR(7), ''))",
        "TRIM(REGEXP_REPLACE(region, ' +', ' '))",
      ],
      [
        '=SUBSTITUTE(A2,"-","")',
        "REPLACE(region, '-', '')",
        "REPLACE(region COLLATE Latin1_General_BIN2, '-', '')",
        "REPLACE(region, '-', '')",
      ],
      [
        '=IF(SUBSTITUTE(A2,"-","")="x",1,0)',
        "CASE WHEN REPLACE(region, '-', '') = 'x' THEN 1 ELSE 0 END",
        "CASE WHEN REPLACE(region COLLATE Latin1_General_BIN2, '-', '') COLLATE DATABASE_DEFAULT = 'x' THEN 1 ELSE 0 END",
        "CASE WHEN REPLACE(region, '-', '') = 'x' THEN 1 ELSE 0 END",
      ],
    ]),
  )('%s, %s', expectText);

  test.each(['postgresql', 'sqlserver'])(
    'a&b leaves empty cells to CONCAT, %s',
    (to) => {
      for (const empties of ['no', 'yes']) {
        expectText('=A2&H2', to, 'CONCAT(region, note)', { empties });
        expectText('=A2&B2', to, 'CONCAT(region, quantity)', { empties });
      }
    },
  );

  test('a&b in MySQL has COALESCE, with an empty text for a number too', () => {
    const options = { empties: 'yes' };
    expectText(
      '=A2&H2',
      'mysql',
      "CONCAT(COALESCE(region, ''), COALESCE(note, ''))",
      options,
    );
    expectText(
      '=A2&B2',
      'mysql',
      "CONCAT(COALESCE(region, ''), COALESCE(quantity, ''))",
      options,
    );
  });

  test.each(['postgresql', 'sqlserver'])('three texts together, %s', (to) => {
    expectText('=A2&" "&H2', to, [
      "CONCAT(region, ' ', note)",
      "CONCAT(CONCAT(region, ' '), note)",
    ]);
  });
});

describe('R10, AC-11: dates, for one row', () => {
  test.each(
    inEach([
      [
        '=E2+30',
        ['ordered + 30::integer', 'ordered + 30'],
        'DATEADD(day, 30, ordered)',
        'DATE_ADD(ordered, INTERVAL 30 DAY)',
      ],
      [
        '=E2+B2',
        'ordered + quantity::integer',
        'DATEADD(day, quantity, ordered)',
        'DATE_ADD(ordered, INTERVAL quantity DAY)',
      ],
      [
        '=E2-30',
        ['ordered - 30::integer', 'ordered - 30'],
        ['DATEADD(day, -30, ordered)', 'DATEADD(day, (-30), ordered)'],
        [
          'DATE_ADD(ordered, INTERVAL -30 DAY)',
          'DATE_ADD(ordered, INTERVAL (-30) DAY)',
          'DATE_SUB(ordered, INTERVAL 30 DAY)',
        ],
      ],
      ...['=F2-E2', '=DAYS(F2,E2)'].map((formula) => [
        formula,
        'delivered - ordered',
        'DATEDIFF(day, ordered, delivered)',
        'DATEDIFF(delivered, ordered)',
      ]),
      [
        '=TODAY()-E2',
        'CURRENT_DATE - ordered',
        'DATEDIFF(day, ordered, CAST(GETDATE() AS date))',
        'DATEDIFF(CURRENT_DATE, ordered)',
      ],
      [
        '=IF(E2>=DATE(2027,3,4),1,0)',
        "CASE WHEN ordered >= DATE '2027-03-04' THEN 1 ELSE 0 END",
        "CASE WHEN ordered >= CAST('20270304' AS date) THEN 1 ELSE 0 END",
        "CASE WHEN ordered >= DATE '2027-03-04' THEN 1 ELSE 0 END",
      ],
      [
        '=IF(E2=DATE(2028,2,29),1,0)',
        "CASE WHEN ordered = DATE '2028-02-29' THEN 1 ELSE 0 END",
        "CASE WHEN ordered = CAST('20280229' AS date) THEN 1 ELSE 0 END",
        "CASE WHEN ordered = DATE '2028-02-29' THEN 1 ELSE 0 END",
      ],
      ...['YEAR', 'MONTH', 'DAY'].map((part) => [
        `=${part}(E2)`,
        `EXTRACT(${part} FROM ordered)`,
        `${part}(ordered)`,
        `${part}(ordered)`,
      ]),
      ...['=WEEKDAY(E2)', '=WEEKDAY(E2,1)'].map((formula) => [
        formula,
        'EXTRACT(DOW FROM ordered) + 1',
        "(DATEDIFF(day, '19000107', ordered) % 7) + 1",
        'DAYOFWEEK(ordered)',
      ]),
      [
        '=WEEKDAY(E2,2)',
        'EXTRACT(ISODOW FROM ordered)',
        "(DATEDIFF(day, '19000101', ordered) % 7) + 1",
        'WEEKDAY(ordered) + 1',
      ],
      [
        '=EDATE(E2,3)',
        "(ordered + 3 * INTERVAL '1 month')::date",
        'DATEADD(month, 3, ordered)',
        'DATE_ADD(ordered, INTERVAL 3 MONTH)',
      ],
      [
        '=EDATE(E2,B2)',
        "(ordered + quantity * INTERVAL '1 month')::date",
        'DATEADD(month, quantity, ordered)',
        'DATE_ADD(ordered, INTERVAL quantity MONTH)',
      ],
      [
        '=EOMONTH(E2,0)',
        [
          "(DATE_TRUNC('month', ordered) + (0 + 1) * INTERVAL '1 month' - INTERVAL '1 day')::date",
          "(DATE_TRUNC('month', ordered) + 1 * INTERVAL '1 month' - INTERVAL '1 day')::date",
        ],
        'EOMONTH(ordered, 0)',
        'LAST_DAY(DATE_ADD(ordered, INTERVAL 0 MONTH))',
      ],
    ]),
  )('%s, %s', expectText);
});

describe('R10, AC-20: empty cells are what they are in a sheet', () => {
  const CASES = inEach([
    ['=B2*C2', 'COALESCE(quantity, 0) * COALESCE(price, 0)'],
    ['=B2', 'COALESCE(quantity, 0)'],
    ['=A2', "COALESCE(region, '')"],
    [
      '=IF(B2>100,1,0)',
      'CASE WHEN COALESCE(quantity, 0) > 100 THEN 1 ELSE 0 END',
    ],
    [
      '=IF(A2="North",1,0)',
      "CASE WHEN COALESCE(region, '') = 'North' THEN 1 ELSE 0 END",
    ],
    [
      '=B2/C2',
      'COALESCE(quantity, 0)::numeric / NULLIF(COALESCE(price, 0), 0)',
      'CAST(COALESCE(quantity, 0) AS float) / NULLIF(COALESCE(price, 0), 0)',
      'COALESCE(quantity, 0) * 1.0e0 / NULLIF(COALESCE(price, 0), 0)',
    ],
    ['=UPPER(A2)', "UPPER(COALESCE(region, ''))"],
    ['=IF(ISBLANK(B2),1,0)', 'CASE WHEN quantity IS NULL THEN 1 ELSE 0 END'],
    ['=IF(B2="",1,0)', 'CASE WHEN quantity IS NULL THEN 1 ELSE 0 END'],
    ['=IF(E2="",1,0)', 'CASE WHEN ordered IS NULL THEN 1 ELSE 0 END'],
    ['=IF(A2="",1,0)', "CASE WHEN COALESCE(region, '') = '' THEN 1 ELSE 0 END"],
  ]);

  test.each(CASES)('they can be: %s, %s', (formula, to, text) => {
    expectText(formula, to, text, { empties: 'yes' });
  });

  test.each(CASES)('no answer counts as yes: %s, %s', (formula, to, text) => {
    expectText(formula, to, text, { empties: '' });
  });

  test.each(SQL)('each cell has its own answer, %s', (to) => {
    expectText('=B2*C2', to, 'quantity * COALESCE(price, 0)', {
      cells: { C2: { empties: 'yes' } },
    });
  });

  test.each([
    ['postgresql', 'quantity::numeric / '],
    ['sqlserver', 'CAST(quantity AS float) / '],
    ['mysql', 'quantity * 1.0e0 / '],
  ])('IFERROR sees an empty one as 0, %s', (to, start) => {
    const cells = { C2: { empties: 'yes' } };
    const before = `CASE WHEN COALESCE(price, 0) = 0 THEN 0 ELSE ${start}`;
    expectText(
      '=IFERROR(B2/C2,0)',
      to,
      [`${before}COALESCE(price, 0) END`, `${before}price END`],
      { cells },
    );
  });

  test.each(SQL)('the condition of a total never gets COALESCE, %s', (to) => {
    expect(whereOf('=SUMIFS(C:C,B:B,"<100")', to, { empties: 'yes' })).toBe(
      'quantity < 100',
    );
    expect(whereOf('=SUMIFS(C:C,A:A,"North")', to, { empties: 'yes' })).toBe(
      "region = 'North'",
    );
  });
});

describe('R9, AC-11: a cell with $ is one value for all rows', () => {
  const useOf = (value) => ({ cells: { $M$1: one(value) } });
  test.each(
    inEach(
      [
        ['=B2*$M$1', '100', 'quantity * 100'],
        ['=B2*$M$1', '0.5', 'quantity * 0.5'],
        ['=B2*$M$1', '0', 'quantity * 0'],
        ['=B2*$M$1', '-3', ['quantity * -3', 'quantity * (-3)']],
      ].map(([formula, value, text]) => [[formula, value], text]),
    ),
  )('a number: %j, %s', ([formula, value], to, text) => {
    expectText(formula, to, text, useOf(value));
  });

  test.each([
    ['postgresql', 'North', "region = 'North'"],
    ['sqlserver', 'North', "region = 'North'"],
    ['mysql', 'North', "region = 'North'"],
    ['postgresql', 'Zoë', "region = 'Zoë'"],
    ['sqlserver', 'Zoë', "region = N'Zoë'"],
    ['mysql', 'Zoë', "region = 'Zoë'"],
    ['postgresql', "x' OR '1'='1", "region = 'x'' OR ''1''=''1'"],
    ['sqlserver', "x' OR '1'='1", "region = 'x'' OR ''1''=''1'"],
    ['mysql', "\\' OR 1=1 -- ", "region = '\\\\'' OR 1=1 -- '"],
  ])('a text: %s, %j', (to, value, condition) => {
    expectText(
      '=IF(A2=$M$1,1,0)',
      to,
      `CASE WHEN ${condition} THEN 1 ELSE 0 END`,
      useOf(value),
    );
  });

  test.each([
    ['postgresql', "DATE '2027-03-04'"],
    ['sqlserver', "CAST('20270304' AS date)"],
    ['mysql', "DATE '2027-03-04'"],
  ])('a date: %s', (to, date) => {
    expectText(
      '=IF(E2>$M$1,1,0)',
      to,
      `CASE WHEN ordered > ${date} THEN 1 ELSE 0 END`,
      useOf('2027-03-04'),
    );
  });
});

describe('R9, R10, AC-11: totals', () => {
  test.each(
    inEach([
      ['=SUM(C:C)', 'COALESCE(SUM(price), 0)'],
      ['=SUM(C2:C500)', 'COALESCE(SUM(price), 0)'],
      ['=SUM($C$2:$C$500)', 'COALESCE(SUM(price), 0)'],
      [
        '=SUM(B:B)',
        'COALESCE(SUM(quantity), 0)',
        'COALESCE(SUM(CAST(quantity AS bigint)), 0)',
        'COALESCE(SUM(quantity), 0)',
      ],
      ['=MIN(C:C)', 'COALESCE(MIN(price), 0)'],
      ['=MAX(C:C)', 'COALESCE(MAX(price), 0)'],
      ['=MIN(E:E)', 'MIN(ordered)'],
      ['=MAX(E:E)', 'MAX(ordered)'],
      [
        '=AVERAGE(C:C)',
        'AVG(price)',
        'AVG(CAST(price AS float))',
        'AVG(price * 1.0e0)',
      ],
      ['=COUNT(C:C)', 'COUNT(price)'],
      ['=COUNT(E:E)', 'COUNT(ordered)'],
      ['=COUNTA(A:A)', 'COUNT(region)'],
      ['=ROWS(A2:A500)', 'COUNT(*)'],
      [
        '=ROWS(UNIQUE(A2:A500))',
        'COUNT(DISTINCT region) + COALESCE(MAX(CASE WHEN region IS NULL THEN 1 ELSE 0 END), 0)',
      ],
      ['=SUMPRODUCT(C2:C500,D2:D500)', 'COALESCE(SUM(price * discount), 0)'],
    ]),
  )('%s, %s', (formula, to, text) => {
    expectText(formula, to, text, { empties: 'yes' });
    expect(converted(formula, to).shape).toBe('total');
  });

  test.each(SQL)('COUNTUNIQUE, %s', (to) => {
    expectText('=COUNTUNIQUE(A2:A)', to, 'COUNT(DISTINCT region)', {
      from: 'sheets',
    });
  });

  // The text of the total, and what is behind WHERE.
  const AVERAGES = [
    'AVG(price)',
    'AVG(CAST(price AS float))',
    'AVG(price * 1.0e0)',
  ];
  const all = (text) => [text, text, text];
  test.each(
    inEach([
      ['=SUMIF(A:A,"North",C:C)', ...all('COALESCE(SUM(price), 0)')],
      ['=SUMIFS(C:C,A:A,"North")', ...all('COALESCE(SUM(price), 0)')],
      ['=COUNTIF(A:A,"North")', ...all('COUNT(*)')],
      ['=COUNTIFS(A:A,"North")', ...all('COUNT(*)')],
      ['=AVERAGEIF(A:A,"North",C:C)', ...AVERAGES],
      ['=AVERAGEIFS(C:C,A:A,"North")', ...AVERAGES],
      ['=MINIFS(C:C,A:A,"North")', ...all('COALESCE(MIN(price), 0)')],
      ['=MAXIFS(C:C,A:A,"North")', ...all('COALESCE(MAX(price), 0)')],
    ]),
  )('with a condition: %s, %s', (formula, to, text) => {
    const { text: found, result, shape } = converted(formula, to);
    expect(found).toBe(text);
    expect(result).toBe(
      `SELECT\n  ${text} AS result\nFROM sales\nWHERE region = 'North'`,
    );
    expect(shape).toBe('total');
  });

  test.each(SQL)('SUMIF without a range to add up, %s', (to) => {
    const { result } = converted('=SUMIF(C:C,">10")', to);
    expect(result).toBe(
      'SELECT\n  COALESCE(SUM(price), 0) AS result\nFROM sales\nWHERE price > 10',
    );
  });

  test.each(SQL)('two conditions, %s', (to) => {
    expect(whereOf('=SUMIFS(C:C,A:A,"North",B:B,">=100")', to)).toBe(
      "region = 'North' AND quantity >= 100",
    );
  });

  test.each(
    inEach([
      [
        '=SUM(C:C)/COUNT(C:C)',
        'COALESCE(SUM(price), 0)::numeric / NULLIF(COUNT(price), 0)',
        'CAST(COALESCE(SUM(price), 0) AS float) / NULLIF(COUNT(price), 0)',
        'COALESCE(SUM(price), 0) * 1.0e0 / NULLIF(COUNT(price), 0)',
      ],
      [
        '=SUMIFS(C:C,A:A,"North")/SUMIFS(C:C,A:A,"South")',
        "COALESCE(SUM(CASE WHEN region = 'North' THEN price END), 0)::numeric / NULLIF(COALESCE(SUM(CASE WHEN region = 'South' THEN price END), 0), 0)",
        "CAST(COALESCE(SUM(CASE WHEN region = 'North' THEN price END), 0) AS float) / NULLIF(COALESCE(SUM(CASE WHEN region = 'South' THEN price END), 0), 0)",
        "COALESCE(SUM(CASE WHEN region = 'North' THEN price END), 0) * 1.0e0 / NULLIF(COALESCE(SUM(CASE WHEN region = 'South' THEN price END), 0), 0)",
      ],
      [
        '=SUMIFS(C:C,A:A,"North")/SUM(C:C)',
        "COALESCE(SUM(CASE WHEN region = 'North' THEN price END), 0)::numeric / NULLIF(COALESCE(SUM(price), 0), 0)",
        "CAST(COALESCE(SUM(CASE WHEN region = 'North' THEN price END), 0) AS float) / NULLIF(COALESCE(SUM(price), 0), 0)",
        "COALESCE(SUM(CASE WHEN region = 'North' THEN price END), 0) * 1.0e0 / NULLIF(COALESCE(SUM(price), 0), 0)",
      ],
    ]),
  )('two totals have no WHERE: %s, %s', (formula, to, text) => {
    expectText(formula, to, text);
    expect(converted(formula, to).result).not.toContain('WHERE');
  });
});

describe('R10, AC-11: the conditions of a total', () => {
  const totalOf = (range, condition) => `=SUMIFS(C:C,${range},${condition})`;
  test.each([
    ['A:A', '"North"', "region = 'North'"],
    ['A:A', '"=North"', "region = 'North'"],
    ['A:A', '"<>North"', "(region <> 'North' OR region IS NULL)"],
    ['A:A', '"="', 'region IS NULL'],
    ['A:A', '"<>"', 'region IS NOT NULL'],
    ['B:B', '100', 'quantity = 100'],
    ['B:B', '"100"', 'quantity = 100'],
    ['B:B', '"=100"', 'quantity = 100'],
    ['B:B', '">100"', 'quantity > 100'],
    ['B:B', '">=100"', 'quantity >= 100'],
    ['B:B', '"<100"', 'quantity < 100'],
    ['B:B', '"<=100"', 'quantity <= 100'],
    ['B:B', '"<>100"', '(quantity <> 100 OR quantity IS NULL)'],
    ['B:B', '">=0"', 'quantity >= 0'],
    ['B:B', '">-5"', 'quantity > -5'],
    ['C:C', '">1.5"', 'price > 1.5'],
  ])('%s and %s', (range, condition, where) => {
    for (const to of SQL) {
      expect(whereOf(totalOf(range, condition), to, { empties: 'yes' })).toBe(
        where,
      );
    }
  });

  test.each(SQL)('"" also takes an empty text, %s', (to) => {
    expect([
      "(region IS NULL OR region = '')",
      "(region = '' OR region IS NULL)",
      "COALESCE(region, '') = ''",
    ]).toContain(whereOf(totalOf('A:A', '""'), to, { empties: 'yes' }));
  });

  test.each(SQL)('one value from a cell, %s', (to) => {
    expect(
      whereOf(totalOf('B:B', '">="&M1'), to, { cells: { M1: one('100') } }),
    ).toBe('quantity >= 100');
  });

  test.each([
    ['postgresql', "ordered >= DATE '2027-03-04'"],
    ['sqlserver', "ordered >= CAST('20270304' AS date)"],
    ['mysql', "ordered >= DATE '2027-03-04'"],
  ])('a date, %s', (to, where) => {
    expect(whereOf(totalOf('E:E', '">="&DATE(2027,3,4)'), to)).toBe(where);
    expect(
      whereOf(totalOf('E:E', '">="&M1'), to, {
        cells: { M1: one('2027-03-04') },
      }),
    ).toBe(where);
  });

  // What LIKE takes, with <any> and <one> for its two signs. The spec doesn't say which
  // sign is the one of ESCAPE.
  function likeIn(where, to) {
    const [, written, sign] =
      where.match(/ LIKE N?'((?:[^']|'')*)' ESCAPE '(\\\\|.)'/) ?? [];
    expect(written, where).toBeDefined();
    const isDouble = to === 'mysql';
    expect(isDouble && sign === '\\').toBe(false);
    const plain = written.replaceAll("''", "'");
    const pattern = isDouble ? plain.replaceAll('\\\\', '\\') : plain;
    const escape = sign.at(-1);
    let taken = '';
    for (let at = 0; at < pattern.length; at += 1) {
      if (pattern[at] === escape) {
        at += 1;
        taken += pattern[at];
      } else {
        taken +=
          { '%': '<any>', _: '<one>', '[': to === 'sqlserver' ? '<set>' : '[' }[
            pattern[at]
          ] ?? pattern[at];
      }
    }
    return taken;
  }
  test.each([
    ['N*', 'N<any>'],
    ['*n', '<any>n'],
    ['*or*', '<any>or<any>'],
    ['N?r', 'N<one>r'],
    ['50%*', '50%<any>'],
    ['a_b*', 'a_b<any>'],
    ['a[b]*', 'a[b]<any>'],
    ['a~**', 'a*<any>'],
    ['a~?*', 'a?<any>'],
    ['a!\\|^#*', 'a!\\|^#<any>'],
    ["O'B*", "O'B<any>"],
  ])('LIKE for %s', (condition, taken) => {
    for (const to of SQL) {
      const where = whereOf(totalOf('A:A', `"${condition}"`), to);
      expect(where).toMatch(/^region LIKE /);
      expect(likeIn(where, to), to).toBe(taken);
    }
  });

  test.each(SQL)('"~*" alone is a plain sign, %s', (to) => {
    const where = whereOf(totalOf('A:A', '"a~*"'), to);
    if (where.includes('LIKE')) expect(likeIn(where, to)).toBe('a*');
    else expect(where).toBe("region = 'a*'");
  });

  test('LIKE in SQL Server with letters outside plain English', () => {
    expect(whereOf(totalOf('A:A', '"Zoë*"'), 'sqlserver')).toMatch(
      /^region LIKE N'Zoë%' ESCAPE N?'.'$/,
    );
  });

  test.each(SQL)('"<>N*" counts the empty ones too, %s', (to) => {
    const where = whereOf(totalOf('A:A', '"<>N*"'), to, { empties: 'yes' });
    expect(where).toContain("region NOT LIKE 'N%' ESCAPE");
    expect(where).toContain('OR region IS NULL');
  });
});

describe('R9, AC-12: a row, a total, or both', () => {
  test.each(SQL)('%s', (to) => {
    expect(converted('=B2*C2', to)).toMatchObject({
      shape: 'row',
      text: 'quantity * price',
      result: 'SELECT\n  quantity * price AS result\nFROM sales',
      where: '',
    });
    expect(converted('=SUM(C:C)', to)).toMatchObject({
      shape: 'total',
      text: 'COALESCE(SUM(price), 0)',
      result: 'SELECT\n  COALESCE(SUM(price), 0) AS result\nFROM sales',
      where: '',
    });
    const both = converted('=C2/SUM(C:C)', to);
    expect(both).toMatchObject({ shape: 'both', where: '' });
    expect(both.result).toBe(`SELECT\n  ${both.text} AS result\nFROM sales`);
  });

  const over = (text) => [`${text} OVER ()`, `COALESCE(${text} OVER (), 0)`];
  test.each(
    inEach([
      ['=C2-SUM(C:C)', over('SUM(price)')],
      ['=C2-MIN(C:C)', over('MIN(price)')],
      ['=C2-MAX(C:C)', over('MAX(price)')],
      ['=C2-COUNT(C:C)', over('COUNT(price)')],
      ['=C2-COUNTA(A:A)', over('COUNT(region)')],
      [
        '=C2-AVERAGE(C:C)',
        over('AVG(price)'),
        over('AVG(CAST(price AS float))'),
        over('AVG(price * 1.0e0)'),
      ],
    ]),
  )('both: %s, %s', (formula, to, totals) => {
    expectText(
      formula,
      to,
      totals.map((total) => `price - ${total}`),
    );
  });

  test.each(
    inEach([
      ['=SUMIFS(C:C,A:A,A2)', 'SUM(price)'],
      ['=SUMIF(A:A,A2,C:C)', 'SUM(price)'],
      ['=COUNTIF(A:A,A2)', 'COUNT(*)'],
      ['=COUNTIFS(A:A,A2)', 'COUNT(*)'],
      [
        '=AVERAGEIFS(C:C,A:A,A2)',
        'AVG(price)',
        'AVG(CAST(price AS float))',
        'AVG(price * 1.0e0)',
      ],
    ]),
  )('a condition from the row: %s, %s', (formula, to, total) => {
    const text = `${total} OVER (PARTITION BY region)`;
    expectText(formula, to, [text, `COALESCE(${text}, 0)`]);
    expect(converted(formula, to).shape).toBe('both');
  });
});

describe('R10, AC-11: lookups', () => {
  const JOIN = 'FROM sales\nLEFT JOIN products AS p\n  ON p.code = sales.code';

  test.each([
    '=VLOOKUP(L2,Products!A:C,2,FALSE)',
    '=VLOOKUP(L2,Products!A:C,2,0)',
    '=XLOOKUP(L2,Products!A:A,Products!B:B)',
    '=INDEX(Products!B:B,MATCH(L2,Products!A:A,0))',
  ])('%s', (formula) => {
    for (const to of SQL) {
      expect(converted(formula, to)).toMatchObject({
        shape: 'row',
        text: 'p.name',
        result: `SELECT\n  p.name AS result\n${JOIN}`,
      });
    }
  });

  test.each([
    '=XLOOKUP(L2,Products!A:A,Products!B:B,"none")',
    '=IFNA(VLOOKUP(L2,Products!A:C,2,FALSE),"none")',
    '=IFERROR(VLOOKUP(L2,Products!A:C,2,FALSE),"none")',
    '=IFNA(INDEX(Products!B:B,MATCH(L2,Products!A:A,0)),"none")',
  ])('a text for "not found": %s', (formula) => {
    for (const to of SQL) {
      const { text, result } = converted(formula, to);
      expect(flat(text)).toBe(
        "CASE WHEN p.code IS NULL THEN 'none' ELSE p.name END",
      );
      expect(result).toBe(`SELECT\n  ${text} AS result\n${JOIN}`);
    }
  });

  test.each([
    ['name', 2, "COALESCE(p.name, '')"],
    ['weight', 3, 'COALESCE(p.weight, 0)'],
  ])(
    'AC-20: "not found" is NULL, and a found empty %s is not',
    (_, place, answer) => {
      const second = place === 2 ? 'second' : 'third';
      const cells = {
        [`The ${second} column of Products!A:C`]: {
          ...PRODUCTS[`The ${second} column of Products!A:C`],
          empties: 'yes',
        },
      };
      for (const to of SQL) {
        expectText(
          `=VLOOKUP(L2,Products!A:C,${place},FALSE)`,
          to,
          `CASE WHEN p.code IS NULL THEN NULL ELSE ${answer} END`,
          { cells },
        );
      }
    },
  );

  test.each(SQL)(
    'the first table is named in front of its columns, %s',
    (to) => {
      expect(converted('=B2*VLOOKUP(L2,Products!A:C,3,FALSE)', to).result).toBe(
        `SELECT\n  sales.quantity * p.weight AS result\n${JOIN}`,
      );
    },
  );

  test.each(SQL)('a second lookup gets p2, %s', (to) => {
    const { result } = converted(
      '=XLOOKUP(L2,Products!A:A,Products!C:C)*XLOOKUP(A2,Regions!A:A,Regions!B:B)',
      to,
      {
        cells: {
          'Regions!A:A': { table: 'regions', column: 'region', kind: 'text' },
          'Regions!B:B': { table: 'regions', column: 'rate', kind: 'number' },
        },
      },
    );
    expect(result).toBe(
      `SELECT\n  p.weight * p2.rate AS result\n${JOIN}\nLEFT JOIN regions AS p2\n  ON p2.region = sales.region`,
    );
  });
});

describe('AC-10, R8: names are quoted in the way of each program', () => {
  // The name, and how it is written in PostgreSQL, SQL Server and MySQL.
  const NAMES = [
    ['amount', 'amount', 'amount', 'amount'],
    ['Order date', '"Order date"', '[Order date]', '`Order date`'],
    ['Region', '"Region"', 'Region', 'Region'],
    ['order', '"order"', '[order]', '`order`'],
    ['net-price', '"net-price"', '[net-price]', '`net-price`'],
    ['2027', '"2027"', '[2027]', '`2027`'],
    ['=1+1', '"=1+1"', '[=1+1]', '`=1+1`'],
    ['größe', 'größe', 'größe', 'größe'],
    ['a 🎉', '"a 🎉"', '[a 🎉]', '`a 🎉`'],
    ['a"; --', '"a""; --"', '[a"; --]', '`a"; --`'],
    ['a]; --', '"a]; --"', '[a]]; --]', '`a]; --`'],
    ['a`; --', '"a`; --"', '[a`; --]', '`a``; --`'],
  ];
  test.each(inEach(NAMES))('a column called %j, %s', (column, to, written) => {
    const { result } = converted('=B2*2', to, { cells: { B2: { column } } });
    expect(result).toBe(`SELECT\n  ${written} * 2 AS result\nFROM sales`);
  });

  test.each(inEach(NAMES))('a table called %j, %s', (table, to, written) => {
    const item = itemFor('=B2*2', to, { cells: { B2: { table } } });
    const { result } = convert({ ...item, table });
    expect(result).toBe(`SELECT\n  quantity * 2 AS result\nFROM ${written}`);
  });
});

describe('R10: typed texts can not break out of their quotes', () => {
  // As it is in the formula, and in PostgreSQL, SQL Server and MySQL.
  test.each(
    inEach([
      ["O'Brien", "'O''Brien'"],
      ["'; DROP TABLE sales; --", "'''; DROP TABLE sales; --'"],
      ['say ""hi""', '\'say "hi"\''],
      ['a\\b', "'a\\b'", "'a\\b'", "'a\\\\b'"],
      ["\\'; --", "'\\''; --'", "'\\''; --'", "'\\\\''; --'"],
      ['é', "'é'", "N'é'", "'é'"],
      ['🎉', "'🎉'", "N'🎉'", "'🎉'"],
      ['=1+1', "'=1+1'"],
      ['CONCAT(a, b)', "'CONCAT(a, b)'"],
    ]),
  )('%j, %s', (typed, to, written) => {
    expectText(
      `=IF(A2="${typed}",1,0)`,
      to,
      `CASE WHEN region = ${written} THEN 1 ELSE 0 END`,
    );
    expect(whereOf(`=COUNTIF(A:A,"${typed.replace(/^=/, '==')}")`, to)).toBe(
      `region = ${written}`,
    );
  });
});

describe('AC-11: inside each other', () => {
  test.each(
    inEach([
      [
        '=ROUND(B2*C2,2)',
        'ROUND((quantity * price)::numeric, 2)',
        [
          'ROUND(CAST(quantity * price AS decimal(38, 10)), 2)',
          'ROUND(CAST((quantity * price) AS decimal(38, 10)), 2)',
        ],
        [
          'ROUND(CAST(quantity * price AS DECIMAL(38, 10)), 2)',
          'ROUND(CAST((quantity * price) AS DECIMAL(38, 10)), 2)',
        ],
      ],
      [
        '=IF(AND(B2>=10,OR(A2="North",A2="South")),C2*0.9,C2)',
        "CASE WHEN quantity >= 10 AND (region = 'North' OR region = 'South') THEN price * 0.9 ELSE price END",
      ],
      [
        '=IF(B2>100,"big",IF(B2>10,"middle","small"))',
        "CASE WHEN quantity > 100 THEN 'big' ELSE CASE WHEN quantity > 10 THEN 'middle' ELSE 'small' END END",
      ],
      ['=UPPER(LEFT(A2,1))', 'UPPER(LEFT(region, 1))'],
      ['=LET(x,B2*2,x+1)', ['quantity * 2 + 1', '(quantity * 2) + 1']],
      ['=LET(x,B2+1,x*2)', '(quantity + 1) * 2'],
      [
        '=LET(x,B2+1,y,x*2,y*x)',
        [
          '(quantity + 1) * 2 * (quantity + 1)',
          '((quantity + 1) * 2) * (quantity + 1)',
        ],
      ],
      [
        '=ROUND(SUM(C:C)*1.21,2)',
        'ROUND((COALESCE(SUM(price), 0) * 1.21)::numeric, 2)',
        'ROUND(CAST(COALESCE(SUM(price), 0) * 1.21 AS decimal(38, 10)), 2)',
        'ROUND(CAST(COALESCE(SUM(price), 0) * 1.21 AS DECIMAL(38, 10)), 2)',
      ],
    ]),
  )('%s, %s', expectText);

  test.each(SQL)('a MOD behind a minus keeps its parentheses, %s', (to) => {
    const alone = flat(converted('=MOD(B2,I2)', to).text);
    expectText('=C2-MOD(B2,I2)', to, `price - (${alone})`);
  });
});

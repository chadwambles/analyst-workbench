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

const TARGETS = ['postgresql', 'sqlserver', 'mysql', 'dax'];

// Nothing that is refused has a text or a result.
function refusedOf(formula, to, options) {
  const { problem, refused, text, result } = convert(
    itemFor(formula, to, options),
  );
  expect(problem).toBeNull();
  expect(refused, `${formula} to ${to}`).not.toBeNull();
  expect({ text, result }).toEqual({ text: '', result: '' });
  expect(formula.slice(refused.from, refused.to)).toBe(refused.part);
  return refused;
}
function expectPart(formula, part, why, options) {
  for (const to of TARGETS) {
    expect(refusedOf(formula, to, options)).toMatchObject({ part, why });
  }
}
// For what the spec refuses without saying which piece of it is marked: that is in here.
function expectInside(formula, piece, why, options) {
  for (const to of TARGETS) {
    const { part, why: found } = refusedOf(formula, to, options);
    expect(part).not.toBe('');
    expect(piece).toContain(part);
    if (why) expect(found).toBe(why);
    else expect(found.trim()).not.toBe('');
  }
}

const PLACE =
  'It is about the place of a cell. A table in a database has no places.';
const NEAR =
  'It takes the nearest value below or above. In a database that is a join on a range, and you have to choose what to do with ties.';
const LIST =
  'It gives more than one value. In a database that is a query of its own.';
const SEARCH =
  'A database has no first or last row, and reads no signs with a meaning.';
const NO_EQUAL = 'There is no equal that gives the same answer.';
const LAYOUT =
  'Each program has its own codes for how a number or a date looks. Do that where it is shown.';
const HIDES =
  'It hides every error, and a database stops at an error. Which one do you expect?';
const NOT_SEEN = "The tool can't see what it stands for.";
const TWO_KINDS =
  'One of these is a number and the other is a text. Which one should it be?';

describe('R11, AC-14: a function that is named with its reason', () => {
  test.each([
    ['OFFSET', '=OFFSET(B2,1,0)', PLACE],
    ['OFFSET', '=SUM(OFFSET(B2,0,0,5,1))', PLACE],
    ['INDIRECT', '=INDIRECT("B2")', PLACE],
    ['ROW', '=ROW(B2)', PLACE],
    ['ROW', '=ROW()', PLACE],
    ['COLUMN', '=COLUMN(B2)', PLACE],
    ['ADDRESS', '=ADDRESS(1,2)', PLACE],
    ['CELL', '=CELL("row",B2)', PLACE],
    ['FILTER', '=FILTER(B2:B9,C2:C9>1)', LIST],
    ['FILTER', '=SUM(FILTER(B2:B9,C2:C9>1))', LIST],
    ['SORT', '=SORT(B2:B9)', LIST],
    ['UNIQUE', '=UNIQUE(A2:A9)', LIST],
    ['SEQUENCE', '=SEQUENCE(5)', LIST],
    ['TEXT', '=TEXT(E2,"dd-mm-yyyy")', LAYOUT],
    ['TEXT', '=A2&TEXT(C2,"0.00")', LAYOUT],
    ['LAMBDA', '=LAMBDA(x,x*2)(B2)', NOT_SEEN],
    ['TaxRate', '=B2*TaxRate', NOT_SEEN],
    ['[Budget.xlsx]Jan!B2', '=B2*[Budget.xlsx]Jan!B2', NOT_SEEN],
  ])('%s in %s', (part, formula, why) => {
    expectPart(formula, part, why);
  });
});

describe('R11, AC-14: a part of a function', () => {
  const lookup = (name, ...parts) => `${name}(L2,${parts.join(',')})`;
  const BOTH = 'Products!A:A,Products!B:B';
  test.each([
    [lookup('VLOOKUP', 'Products!A:C', 2), NEAR],
    [lookup('VLOOKUP', 'Products!A:C', 2, 'TRUE'), NEAR],
    [lookup('VLOOKUP', 'Products!A:C', 2, 1), NEAR],
    [lookup('HLOOKUP', 'Products!A1:C9', 2, 'TRUE'), NEAR],
    [lookup('XLOOKUP', BOTH, '', -1), NEAR],
    [lookup('XLOOKUP', BOTH, '', 1), NEAR],
    [lookup('LOOKUP', BOTH), NEAR],
    [`INDEX(Products!B:B,${lookup('MATCH', 'Products!A:A')})`, NEAR],
    [`INDEX(Products!B:B,${lookup('MATCH', 'Products!A:A', 1)})`, NEAR],
    [`INDEX(Products!B:B,${lookup('MATCH', 'Products!A:A', -1)})`, NEAR],
    [lookup('XLOOKUP', BOTH, '', 0, -1), SEARCH],
    [lookup('XLOOKUP', BOTH, '', 2), SEARCH],
    ['VLOOKUP(L2&"*",Products!A:C,2,FALSE)', SEARCH],
    ['INDEX(Products!B:B,MATCH("*"&L2,Products!A:A,0))', SEARCH],
    ['SUBSTITUTE(A2,"-","",2)', NO_EQUAL],
    ['WEEKDAY(E2,3)', NO_EQUAL],
    ['WEEKDAY(E2,11)', NO_EQUAL],
    ['MID(A2,0,2)', NO_EQUAL],
    ['EDATE(E2,1.5)', NO_EQUAL],
    ['EOMONTH(E2,0.5)', NO_EQUAL],
    ['IFERROR(B2*C2,0)', HIDES],
    ['IFERROR(SQRT(C2),0)', HIDES],
  ])('%s', (call, why) => {
    expectInside(`=${call}`, call, why);
  });

  test.each([
    ['30 February', 'DATE(2027,2,30)'],
    ['29 February without a leap year', 'DATE(2027,2,29)'],
    ['month 13', 'DATE(2027,13,1)'],
    ['before 1900', 'DATE(1899,12,31)'],
    ['made from cells', 'DATE(B2,3,4)'],
  ])('a DATE that has no equal: %s', (_, call) => {
    expectInside(`=IF(E2>${call},1,0)`, call, NO_EQUAL);
  });

  test.each([
    ['a number of letters from a cell', 'LEFT(A2,B2)'],
    ['a minus', 'LEFT(A2,-1)'],
    ['a minus for RIGHT', 'RIGHT(A2,-1)'],
    ['a start from a cell', 'MID(A2,B2,2)'],
    ['a type of WEEKDAY from a cell', 'WEEKDAY(E2,B2)'],
  ])('R10: what is not in its tables: %s', (_, call) => {
    expectInside(`=${call}`, call);
  });
});

describe('R11, AC-15: a function without a rule', () => {
  test.each([
    ['MEDIAN', '=MEDIAN(C:C)'],
    ['MEDIAN', '=ROUND(1+MEDIAN(C:C),2)'],
    ['LARGE', '=LARGE(C:C,2)'],
    ['RANK', '=RANK(C2,C:C)'],
    ['SUBTOTAL', '=SUBTOTAL(9,C:C)'],
    ['PRODUCT', '=PRODUCT(C:C)'],
    ['ROUNDUP', '=ROUNDUP(C2,2)'],
    ['TRUNC', '=TRUNC(C2)'],
    ['CEILING', '=CEILING(C2,5)'],
    ['RAND', '=RAND()*C2'],
    ['XOR', '=XOR(B2>1,C2>1)'],
    ['CHOOSE', '=CHOOSE(B2,"a","b")'],
    ['PROPER', '=PROPER(A2)'],
    ['FIND', '=FIND("a",A2)'],
    ['TEXTJOIN', '=TEXTJOIN(",",TRUE,A2:A9)'],
    ['NOW', '=NOW()'],
    ['WEEKNUM', '=WEEKNUM(E2)'],
    ['DATEDIF', '=DATEDIF(E2,F2,"M")'],
    ['NETWORKDAYS', '=NETWORKDAYS(E2,F2)'],
    ['ISNUMBER', '=ISNUMBER(C2)'],
    ['COUNTBLANK', '=COUNTBLANK(C:C)'],
    ['MYTAX', '=MYTAX(C2)'],
  ])('%s in %s', (part, formula) => {
    expectPart(formula, part, `There is no rule for ${part} yet.`);
  });
});

describe('R9: a row or a total', () => {
  test.each(['=B3-B2', '=B2-B1', '=IF(A2=A1,0,1)', '=B2+C3'])(
    'AC-16: cells of two rows: %s',
    (formula) => {
      expectInside(
        formula,
        formula,
        'This looks at the row above. A table has no row above, unless you say in which order. The window function builder does that.',
      );
    },
  );

  test.each(['SUM(B$2:B2)', 'SUM($B$2:B2)', 'AVERAGE(B$2:B2)'])(
    'a running total: %s',
    (call) => {
      for (const to of TARGETS) {
        const { part, why } = refusedOf(`=${call}`, to);
        expect(call).toContain(part);
        expect(why).toContain('The window function builder does that.');
      }
    },
  );

  test('more than one column', () => {
    expectInside(
      '=SUM(B2:D2)',
      'SUM(B2:D2)',
      'This adds up more than one column. Add them one by one: B2+C2+D2.',
    );
    for (const to of TARGETS) {
      const { part, why } = refusedOf('=SUM(B2:C500)', to);
      expect('SUM(B2:C500)').toContain(part);
      expect(why).toMatch(/^This adds up more than one column\./);
    }
  });

  test('a typed value to find', () => {
    for (const call of [
      'VLOOKUP("P-01",Products!A:C,2,FALSE)',
      'XLOOKUP("P-01",Products!A:A,Products!B:B)',
    ]) {
      expectInside(`=${call}`, call);
    }
  });

  test('totals from two tables', () => {
    const formula = '=SUM(C:C)/SUM(Products!C:C)';
    expectInside(formula, formula);
  });

  test('a condition from the row, for another column or one that can be empty', () => {
    const other = 'SUMIFS(C:C,H:H,A2)';
    expectInside(`=${other}`, other);
    const same = 'SUMIFS(C:C,A:A,A2)';
    for (const empties of ['yes', '']) {
      expectInside(`=${same}`, same, undefined, { empties });
    }
  });

  test.each(['MEDIAN(C:C)', 'SUMIFS(C:C,A:A,"North")', 'ROWS(C:C)'])(
    'both at once is only for six functions, without conditions: %s',
    (call) => {
      expectInside(`=C2/${call}`, `C2/${call}`);
    },
  );
});

describe('R10: kinds that do not mix', () => {
  test.each([
    ['two answers of one IF', 'IF(B2>1,"many",0)'],
    ['two answers from cells', 'IF(B2>1,A2,C2)'],
    ['two answers of SWITCH', 'SWITCH(B2,1,"one",0)'],
    ['a text compared with a number', 'IF(A2>5,1,0)'],
    ['a number compared with a text', 'IF(B2="many",1,0)'],
    ['a text function on a number', 'LEFT(B2,1)'],
    ['LEN of a number', 'LEN(C2)'],
    ['a number looked up in a text column', 'VLOOKUP(B2,Products!A:C,2,FALSE)'],
  ])('%s: %s', (_, call) => {
    expectInside(`=${call}`, call, TWO_KINDS);
  });

  test('an IF without a last answer', () => {
    const call = 'IF(B2>1,C2)';
    expectInside(
      `=${call}`,
      call,
      'What should show otherwise? A sheet says FALSE.',
    );
  });

  test.each([
    ['a date', 'A2&E2'],
    ['a yes or no', 'A2&G2'],
    ['a number with decimals', 'A2&C2'],
  ])('"&" with %s', (_, call) => {
    expectInside(`=${call}`, call);
  });

  test('R8: a calculation with two dates with a time', () => {
    expectInside('=K2-J2', 'K2-J2');
  });

  test.each(['E2+30', 'F2-E2', 'IF(E2>F2,1,0)'])(
    'an empty date: %s',
    (call) => {
      for (const empties of ['yes', '']) {
        expectInside(
          `=${call}`,
          call,
          'An empty date counts as 0 in a sheet. What should it be?',
          { empties },
        );
      }
    },
  );
});

describe('R10: totals and conditions', () => {
  const ONLY = 'These only take numbers, so this is 0 or an error in a sheet.';
  test.each(
    ['SUM', 'AVERAGE', 'MIN', 'MAX'].flatMap((name) => [
      `${name}(A:A)`,
      `${name}(G:G)`,
    ]),
  )('%s of a text or a yes or no', (call) => {
    expectInside(`=${call}`, call, ONLY);
  });

  test.each(['COUNT(A:A)', 'COUNT(G:G)'])('%s names COUNTA', (call) => {
    expectInside(`=${call}`, call, `${ONLY} Did you mean COUNTA?`);
  });

  test('a date in a text', () => {
    for (const to of TARGETS) {
      const formula = '=COUNTIF(E:E,">=3/4/2027")';
      const { part, why } = refusedOf(formula, to);
      expect(formula).toContain(part);
      expect(part).toContain('3/4/2027');
      expect(why).toBe('Is that March 4 or April 3? Write DATE(2027,3,4).');
    }
  });

  test.each(['"a*b"', '"a?"', '"?a"', '"*a?"', '"a*b*"'])(
    'signs that DAX can not say: %s',
    (condition) => {
      const call = `COUNTIF(A:A,${condition})`;
      expect(call).toContain(refusedOf(`=${call}`, 'dax').part);
      const { refused, text } = convert(itemFor(`=${call}`, 'postgresql'));
      expect(refused).toBeNull();
      expect(text).toBe('COUNT(*)');
    },
  );
});

describe('R11: a refusal deep inside another formula', () => {
  const REFUSED = [
    'OFFSET(B2,1,0)',
    'INDIRECT("B2")',
    'VLOOKUP(L2,Products!A:C,3,TRUE)',
    'SUM(FILTER(B2:B9,C2:C9>1))',
    'WEEKDAY(E2,3)',
    'IFERROR(B2*C2,0)',
    'MEDIAN(C2)',
    'MYTAX(C2)',
    'TaxRate',
    'LEN(TEXT(C2,"0"))',
    'IF(B2>1,C2)',
  ];
  const AROUND = [
    ['as one part of a sum', (one) => `=C2+${one}`],
    ['in two functions', (one) => `=ROUND(ABS(${one}),2)`],
    ['as the answer that is used', (one) => `=IF(B2>1,${one},0)`],
    ['as the other answer', (one) => `=IF(B2>1,0,${one})`],
    ['in the condition', (one) => `=IF(AND(B2>1,${one}>1),1,0)`],
    ['in a name of LET', (one) => `=LET(x,${one},x+C2)`],
  ];
  test.each(
    REFUSED.flatMap((one) =>
      AROUND.map(([words, around]) => [one, words, around(one)]),
    ),
  )('%s, %s', (_, __, formula) => {
    for (const to of TARGETS) refusedOf(formula, to);
  });
});

test.each(TARGETS)('R1: it is refused before a cell is asked for, %s', (to) => {
  const item = withCells({
    ...createItem(sheet, 'c1', NOW),
    to,
    formula: '=OFFSET(B2,1,0)*C2',
  });
  const { refused, text, result } = convert(item);
  expect(refused).toMatchObject({ part: 'OFFSET', why: PLACE });
  expect({ text, result }).toEqual({ text: '', result: '' });
});

test.each(TARGETS)('one value is no reason to refuse, %s', (to) => {
  const cells = { $M$1: one('2') };
  expect(convert(itemFor('=B2*$M$1', to, { cells })).refused).toBeNull();
});

describe('R10: between Excel and Google Sheets', () => {
  test.each([
    ['sheets', '=AGGREGATE(9,6,A1:A9)'],
    ['sheets', '=IF(A1>1,SUM(A2#),0)'],
    ['sheets', '=ROUND(@A1:A9,2)'],
    ['sheets', '=SUM(Sales[@Amount],1)'],
    ['sheets', '=ABS(NUMBERVALUE(A1))'],
    ['sheets', '=ROWS(SORT(A2:B9,2,1,TRUE))'],
    ['sheets', '=LEN(REGEXEXTRACT(A1,"(a)"))'],
    ['excel', '=ROWS(QUERY(A1:C9,"select A"))'],
    ['excel', '=IFERROR(IMPORTRANGE("address","A1:B9"),"")'],
    ['excel', '=IF(A1>1,IFNA(SUM(FILTER(A2:A9,B2:B9="x")),0),1)'],
    ['excel', '=IF(A1>1,1,MYTAX(A1))'],
  ])('to %s: %s', (to, formula) => {
    const item = {
      ...createItem(sheet, 'c1', NOW),
      from: to === 'excel' ? 'sheets' : 'excel',
      to,
      formula,
    };
    const { refused, text, result } = convert(item);
    expect(refused).not.toBeNull();
    expect(formula.slice(refused.from, refused.to)).toBe(refused.part);
    expect(refused.why.trim()).not.toBe('');
    expect({ text, result }).toEqual({ text: '', result: '' });
  });
});

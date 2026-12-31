// What kind of answer each part gives, and whether it can be an error. R10 and R11 in
// specs/formula-converter.md.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { withCells } from './cells.js';
import { convert } from './convert.js';
import { sheet } from './logic.js';

const COLUMNS = {
  A: ['region', 'text'],
  B: ['quantity', 'whole'],
  C: ['price', 'number'],
  E: ['ordered', 'date'],
  G: ['paid', 'yesno'],
  I: ['weight', 'whole'],
  J: ['shipped', 'datetime'],
};
const second = (column, kind) => ({ table: 'products', column, kind });
const PRODUCTS = {
  'Products!A:A': second('code', 'text'),
  'Products!B:B': second('name', 'text'),
  'Products!C:C': second('weight', 'whole'),
};
const converted = (
  formula,
  to,
  { from = 'excel', table = 'sales', cells } = {},
) => {
  const item = withCells({
    ...createItem(sheet, 'c1', '2027-05-20T09:00:00.000Z'),
    ...{ from, to, table, formula },
  });
  const refs = item.refs.map((row) => {
    const [column, kind] = COLUMNS[row.ref.match(/[A-Z]/)?.[0]] ?? ['', ''];
    return {
      ...row,
      ...{ table, column, kind, empties: 'no' },
      ...PRODUCTS[row.ref],
      ...cells?.[row.ref],
    };
  });
  return convert({ ...item, refs });
};
const whyOf = (...given) => converted(...given).refused?.why ?? '';
const textOf = (...given) => {
  const { problem, refused, missing, text } = converted(...given);
  expect({ problem, refused, missing }).toEqual({
    problem: null,
    refused: null,
    missing: '',
  });
  return text.replace(/\s+/g, ' ').trim();
};
const ALL = ['postgresql', 'sqlserver', 'mysql', 'dax'];

const mixed = (one, two) =>
  `One of these is ${one} and the other is ${two}. Which one should it be?`;
describe.each(ALL)('R10: two kinds in one formula are refused for %s', (to) => {
  test.each([
    'SQRT(C2)',
    'C2^2',
    'LEN(A2)',
    'YEAR(E2)',
    'WEEKDAY(E2)',
    'DAYS(E2,E2)',
    'E2-E2',
    'MOD(B2,2)',
    'MOD(C2,2)',
    'INT(C2)',
    'ROUND(C2,1)',
    'ABS(C2)',
    'B2/I2',
    'B2+I2',
    '-B2',
    'B2%',
  ])('%s is a number', (part) => {
    expect(whyOf(`=IF(G2,${part},"x")`, to)).toBe(mixed('a number', 'a text'));
  });
  test.each([
    'SUM(C:C)',
    'SUM(B:B)',
    'AVERAGE(C:C)',
    'MAX(C:C)',
    'COUNT(C:C)',
    'COUNTA(A:A)',
    'COUNTIF(A:A,"x")',
    'ROWS(A2:A9)',
    'ROWS(UNIQUE(A2:A9))',
    'SUMPRODUCT(B2:B9,C2:C9)',
    'SUMPRODUCT(B2:B9,I2:I9)',
  ])('%s is a number', (part) => {
    expect(whyOf(`=IF(SUM(B:B)>1,${part},"x")`, to)).toBe(
      mixed('a number', 'a text'),
    );
  });
  test.each([
    'TRIM(A2)',
    'LEFT(A2,2)',
    'MID(A2,1,2)',
    'A2&"x"',
    'SUBSTITUTE(A2,"a","b")',
  ])('%s is a text', (part) => {
    expect(whyOf(`=IF(G2,${part},1)`, to)).toBe(mixed('a number', 'a text'));
  });
  test.each(['B2>1', 'AND(G2,B2>1)', 'NOT(G2)', 'ISBLANK(A2)', 'TRUE'])(
    '%s is a yes or no',
    (part) => {
      expect(whyOf(`=IF(G2,${part},1)`, to)).toBe(
        mixed('a number', 'a yes or no'),
      );
    },
  );
  test.each(['DAYS(A2,E2)', 'DAYS(E2,A2)'])('%s needs two dates', (part) => {
    expect(whyOf(`=${part}`, to)).toBe(mixed('a text', 'a date'));
  });
});

const HIDES =
  'It hides every error, and a database stops at an error. Which one do you expect?';
// A lookup without "if not found" can be an error, and so can everything made with it.
const WEIGHT = 'XLOOKUP(A2,Products!A:A,Products!C:C)';
const NAME = 'XLOOKUP(A2,Products!A:A,Products!B:B)';
describe.each(ALL)('R11: IFERROR may not hide another error, for %s', (to) => {
  test.each([
    WEIGHT,
    `(${WEIGHT}+1)`,
    `ABS(${WEIGHT})`,
    `ROUND(${WEIGHT},1)`,
    `INT(${WEIGHT})`,
    `LEN(${NAME})`,
    `LEN(TRIM(${NAME}))`,
    `LEN(LEFT(${NAME},2))`,
    `LEN(SUBSTITUTE(${NAME},"a","b"))`,
    `LEN(${NAME}&"x")`,
    `DAYS(E2+${WEIGHT},E2)`,
    `DAYS(E2,E2+${WEIGHT})`,
    `YEAR(E2+${WEIGHT})`,
    `WEEKDAY(E2-${WEIGHT})`,
    `YEAR(EDATE(E2+${WEIGHT},1))`,
    `IF(${WEIGHT}>1,1,0)`,
    `IF(1<${WEIGHT},1,0)`,
    `IF(${WEIGHT},1,0)`,
    `IF(${NAME}="x",1,0)`,
    `IF(${NAME}="",1,0)`,
    `IF(AND(G2,${WEIGHT}>1),1,0)`,
    `IF(OR(${WEIGHT}>1,G2),1,0)`,
    `IF(NOT(${WEIGHT}>1),1,0)`,
    `IF(G2,${WEIGHT},0)`,
    `IF(G2,1,${WEIGHT})`,
  ])('%s', (part) => {
    expect(textOf(`=${part}*B2`, to)).not.toBe('');
    expect(whyOf(`=IFERROR(${part}/B2,0)`, to)).toBe(HIDES);
  });
  test('the average of nothing is an error too', () => {
    expect(whyOf('=IFERROR(AVERAGE(B:B)/SUM(B:B),0)', to)).toBe(HIDES);
  });
  test.each([
    'B2',
    'LEN(A2)',
    'YEAR(E2)',
    'DAYS(E2+B2,E2)',
    'IF(B2>1,1,0)',
    'IF(A2="",1,0)',
    'IF(AND(G2,B2>1),1,0)',
  ])('%s has no other error to hide', (part) => {
    expect(textOf(`=IFERROR(${part}/B2,0)`, to)).not.toBe('');
  });
});

describe('R10: the names that the result gives by itself', () => {
  const LOOKUP = '=XLOOKUP(A2,Products!A:A,Products!B:B,"none")';
  test.each([
    ['sales', 'p'],
    ['p', 'q'],
    ['P2', 'q'],
    ['q', 'p'],
    ['pay', 'p'],
  ])('a table called %s: the second one is %s', (table, letter) => {
    const { result } = converted(LOOKUP, 'mysql', { table });
    expect(result).toContain(`LEFT JOIN products AS ${letter}\n`);
  });

  test('two lookups in the same table by the same column share one join', () => {
    const { result } = converted(
      '=XLOOKUP(A2,Products!A:A,Products!B:B,"")&VLOOKUP(A2,Products!A2:C9,2,FALSE)',
      'mysql',
      {
        cells: {
          'The first column of Products!A2:C9': second(' code ', 'text'),
          'The second column of Products!A2:C9': {
            ...second('name', 'text'),
            table: ' Products ',
          },
        },
      },
    );
    expect(result.match(/LEFT JOIN/g)).toHaveLength(1);
  });

  test('DAX: two names of LET that would become the same one stay apart', () => {
    expect(textOf('=LET(a.b,B2*2,a_b,I2*3,a.b+a_b)', 'dax')).toBe(
      'VAR a_b = sales[quantity] * 2 VAR a_b_ = sales[weight] * 3 RETURN a_b + a_b_',
    );
  });

  test('a name with spaces around it is written without them', () => {
    const cells = { B2: { column: ' order size ' } };
    expect(textOf('=B2*2', 'postgresql', { cells })).toBe('"order size" * 2');
  });
});

describe('R10: conditions that are put together', () => {
  test.each(ALL)('two signs in front of a day are refused for %s', (to) => {
    expect(whyOf('=COUNTIFS(E:E,">"&"="&DATE(2027,3,4))', to)).toBe(
      'The tool can only read a typed condition, one value, or a day.',
    );
  });
  test.each([
    ['=COUNTIF(B:B;">"&12,25)', '> 12.25'],
    ['=COUNTIF(B:B;">12,25")', '> 12.25'],
    ['=COUNTIF(B:B;">"&-1,5)', '> -1.5'],
    ['=COUNTIF(B:B;">"&0,00000015)', '> 1.5e-7'],
    ['=COUNTIF(A:A;1,5&"b")', "= '1,5b'"],
    ['=COUNTIF(A:A;"1.5"&"b")', "= '1.5b'"],
    ['=COUNTIF(A:A;"v1.5"&"b")', "= 'v1.5b'"],
    ['=COUNTIF(A:A;"1.5x"&"b")', "= '1.5xb'"],
  ])('with a decimal comma: %s', (formula, words) => {
    expect(converted(formula, 'postgresql').result).toContain(words);
  });
  test.each(ALL)(
    'with a decimal comma "1.5" in a text is no number, for %s',
    (to) => {
      expect(whyOf('=COUNTIF(B:B;">1.5")', to)).toBe(
        mixed('a number', 'a text'),
      );
      expect(whyOf('=COUNTIF(B:B;">"&"1.5")', to)).toBe(
        mixed('a number', 'a text'),
      );
      expect(whyOf('=COUNTIF(A:A;"1.5")', to)).toContain('007');
      expect(whyOf('=COUNTIF(E:E;">1.5")', to)).toContain('Which day is this?');
      expect(converted('=COUNTIF(B:B,">1.5")', to).result).toContain('> 1.5');
    },
  );
  test.each(['1.000', '-12.500', '1.000.000'])(
    'with a decimal comma %s as the value of a cell is no small number',
    (value) => {
      const cells = { F1: { column: '', kind: 'value', value } };
      const why = mixed('a number', 'a text');
      const formula = '=COUNTIF(B:B;">"&F1)';
      expect(whyOf(formula, 'mysql', { cells })).toBe(why);
      expect(whyOf('=B2*F1+0,5', 'mysql', { cells })).toBe(why);
    },
  );
  test.each([
    ['=COUNTIF(B:B;">"&F1)', '1,5', '> 1.5'],
    ['=COUNTIF(B:B;">"&F1)', '1.5', '> 1.5'],
    ['=COUNTIF(B:B;">"&F1)', '0.125', '> 0.125'],
    ['=COUNTIF(B:B;">"&F1)', '1000', '> 1000'],
    ['=COUNTIF(B:B,">"&F1)', '1.125', '> 1.125'],
  ])('%s with %s as the value of the cell', (formula, value, words) => {
    const cells = { F1: { column: '', kind: 'value', value } };
    expect(converted(formula, 'mysql', { cells }).result).toContain(words);
  });
  test('the column of the row may have spaces around its name', () => {
    const cells = { A2: { column: ' Region ' }, 'A:A': { column: 'region ' } };
    expect(textOf('=COUNTIF(A:A,A2)', 'mysql', { cells })).toContain('OVER');
  });
  test.each(['A2', 'A:A'])('it is refused when %s can be empty', (ref) => {
    const cells = { [ref]: { empties: 'yes' } };
    expect(whyOf('=COUNTIF(A:A,A2)', 'mysql', { cells })).toMatch(
      /^The condition comes from the row/,
    );
  });
  test('a day is found in a column with days and times', () => {
    const cells = { 'Products!A:A': second('made', 'datetime') };
    expect(
      converted('=XLOOKUP(E2,Products!A:A,Products!B:B,"")', 'mysql', { cells })
        .result,
    ).toContain('ON p.made = sales.ordered');
  });
});

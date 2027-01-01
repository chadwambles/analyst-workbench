// What formula-checker proved wrong in the finished causes, and what Excel gave for it on
// 30 December 2026.
import { describe, expect, test } from 'vitest';
import { causesOf } from './causes.js';

const causes = (error, formula, program = 'excel', cell = '') =>
  causesOf({ program, error, formula, cell });
const cause = (...about) => {
  const [id, ...rest] = about;
  return causes(...rest).find((one) => one.id === id);
};
const ids = (...about) => causes(...about).map(({ id }) => id);

test('every range that moves gets its $, not only the first one', () => {
  const { fix } = cause('list-moved', 'na', '=LOOKUP(A2,B2:B9,C2:C9)');
  expect(fix).toBe(
    'In the first row with this formula, put $ in each range: `$B$2:$B$9` and `$C$2:$C$9`. Then copy it down again.',
  );
  expect(cause('list-moved', 'na', '=XLOOKUP(A2,B2:B9,C2:C9)').fix).toContain(
    '`$C$2:$C$9`',
  );
});

describe('dates', () => {
  test('DATEVALUE gives #VALUE! for a real date', () => {
    for (const program of ['excel', 'sheets']) {
      const { check, fix } = cause(
        'real-date',
        'value',
        '=DATEVALUE(A2)',
        program,
      );
      expect(check).toContain('`=ISNUMBER(A2)`');
      expect(fix).toContain('Leave DATEVALUE out');
    }
    expect(cause('date-text', 'value', '=DATEVALUE(A2)').fix).toContain(
      'leave DATEVALUE out',
    );
  });
  test('a function that takes one date gets a range', () => {
    expect(cause('one-cell', 'value', '=EDATE(A2:A9,1)').check).toContain(
      'A2:A9',
    );
    expect(ids('value', '=EDATE(+A2:A9,1)')).not.toContain('one-cell');
    expect(ids('value', '=YEAR(A2:A9)')).not.toContain('one-cell');
    expect(ids('value', '=EDATE(A2:A2,1)')).not.toContain('one-cell');
  });
  test('TODAY() has no spaces and no signs', () => {
    const all = ids('na', '=MATCH(TODAY(),$A$2:$A$90,0)');
    expect(all).not.toContain('space');
    expect(all).not.toContain('sign');
    expect(cause('not-in-list', 'na', '=MATCH(TODAY(),A:A,0)').check).toContain(
      'with a time',
    );
  });
});

test('OFFSET past the edge comes before a cell with the same error', () => {
  expect(ids('ref', '=OFFSET(A1,-1,0)')[0]).toBe('offset');
});

test('HLOOKUP with a row that is not there, in Google Sheets', () => {
  const { check } = cause(
    'below-one',
    'value',
    '=HLOOKUP(A2,A1:D3,5,FALSE)',
    'sheets',
  );
  expect(check).toContain('has 3 rows, and the formula asks for row 5');
  expect(
    cause('below-one', 'value', '=HLOOKUP(A2,A1:D3,3,FALSE)', 'sheets').check,
  ).toContain('0 or negative');
});

test('a LAMBDA that is not used needs its values', () => {
  expect(cause('list-in-list', 'calc', '=LAMBDA(x,x+1)').fix).toBe(
    'Put the values behind the LAMBDA.',
  );
});

describe('an error that is counted, or in a list with conditions, stays there', () => {
  test.each([
    ['=COUNTIF(A2:A9,"x")', null],
    ['=SUM(B2:B9)/COUNTA(A2:A9)', ['B2:B9']],
    ['=SUMIFS(C2:C9,A2:A9,"x")', ['C2:C9']],
    ['=SUMIF(A2:A9,"x",C2:C9)', ['C2:C9']],
    ['=SUMIF(A2:A9,">1")', ['A2:A9']],
    ['=ROW(A2)', null],
  ])('%s', (formula, parts) => {
    expect(cause('other-cell', 'na', formula)?.parts ?? null).toEqual(parts);
  });
});

describe('a cause that cannot be', () => {
  test('SUM has room for its one answer', () => {
    expect(ids('ref', '=SUM(B2:B11)', 'sheets')).not.toContain('no-room');
    expect(ids('spill', '=SUM(A2:A9)')).toEqual([]);
    expect(ids('ref', '=SORT(A2:A9)', 'sheets')).toContain('no-room');
  });
  test('IMPORTRANGE uses no cell of this file', () => {
    const formula = '=IMPORTRANGE("https://example.com","Sales!A1:D50")';
    expect(ids('ref', formula, 'sheets')[0]).toBe('not-allowed');
    expect(ids('ref', formula, 'sheets')).not.toContain('own-cell');
  });
  test('ROW only asks where a cell is', () => {
    expect(
      cause('own-cell', 'circular', '=ROW(D10)', 'excel', 'D10').check,
    ).toContain("isn't in a range");
    expect(
      cause('own-cell', 'circular', '=SUM(D1:D10)', 'excel', 'D10').check,
    ).toContain('its own answer');
  });
  test('a name in a calculation is no text', () => {
    expect(ids('name', '=SUM(Sales2025*TaxRate)')).not.toContain('no-quotes');
    expect(ids('name', '=IF(A2=Paid,1,0)')).toContain('no-quotes');
    expect(ids('name', '=SUM(B2B20)')[0]).toBe('colon');
  });
});

test('a bracket has no capital letter, and two texts have an order', () => {
  const { check, fix } = cause(
    'not-in-text',
    'value',
    '=MID(A2,FIND("(",A2)+1,FIND(")",A2)-FIND("(",A2)-1)',
  );
  expect(check).toBe(
    'Are "(" and ")" in A2, and in the right order? If not, this is it.',
  );
  expect(fix).not.toContain('SEARCH');
  expect(cause('not-in-text', 'value', '=FIND("a",A2)').fix).toContain(
    'SEARCH',
  );
});

test('a text of more than 255 characters in a condition', () => {
  expect(
    cause('long-condition', 'value', '=COUNTIF(A2:A9,B2)').check,
  ).toContain('`=LEN(B2)`');
  expect(ids('value', '=COUNTIF(A2:A9,"x")')).not.toContain('long-condition');
});

test('an apostrophe that is there comes first', () => {
  expect(ids('text', "'=SUM(A1:A9)")[0]).toBe('sign-in-front');
  expect(ids('text', '=SUM(A1:A9)')[0]).toBe('set-to-text');
});
test('nobody can fill in a COUNTIF', () => {
  const { fix } = cause('divide', 'div0', '=A2/COUNTIF(B2:B9,"yes")');
  expect(fix).toMatch(/^Find out why it is 0\./);
});
test('FILTER in Google Sheets needs lists of the same length', () => {
  expect(
    cause('sizes', 'na', '=FILTER(A2:A10,B2:B9>5)', 'sheets').check,
  ).toContain('A2:A10 has 9 rows and B2:B9 has 8 rows');
});

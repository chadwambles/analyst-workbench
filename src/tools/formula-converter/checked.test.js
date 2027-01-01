// What checking the finished converter in real programs showed. The answers are those of
// Excel, PostgreSQL and SQL Server.
import { describe, expect, test } from 'vitest';
import { convert } from './convert.js';

import { createItem } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { withCells } from './cells.js';

const KINDS = { A: 'text', B: 'number', C: 'whole', D: 'date', F: 'yesno' };
const made = (formula, to, { from = 'excel', empties = 'no' } = {}) => {
  const item = withCells({
    ...createItem(sheet, 'x', '2027-01-01T00:00:00.000Z'),
    ...{ from, to, formula, table: 'sales' },
  });
  return convert({
    ...item,
    refs: item.refs.map((row) => {
      const letter = row.ref.match(/[A-Z]/)[0];
      const own = { column: letter.toLowerCase(), kind: KINDS[letter] };
      return { ...row, table: 'sales', ...own, empties };
    }),
  });
};
const ids = (...given) => made(...given).differs.map(({ id }) => id);
const why = (...given) => made(...given).refused?.why ?? '';

describe('a text that is compared with nothing', () => {
  test.each([
    ['=TRIM(A2)=""', "= ''"],
    ['=LEFT(A2,1)<>""', "<> ''"],
    ['=""=UPPER(A2)', "= ''"],
    ['=A2&A3=""', "= ''"],
  ])('%s keeps the comparison', (formula, end) => {
    const own = formula.replace('A3', '"x"');
    for (const to of ['postgresql', 'sqlserver', 'mysql'])
      expect(made(own, to).text).toContain(end);
    expect(made(own, 'dax').text).toContain(end.replace("''", '""'));
  });
  test('and works inside IF, AND, NOT and SWITCH', () => {
    for (const formula of [
      '=IF(TRIM(A2)="",1,0)',
      '=IF(AND(TRIM(A2)="",B2<0),1,0)',
      '=IF(NOT(TRIM(A2)=""),1,0)',
      '=SWITCH(TRIM(A2),"",1,2)',
    ])
      expect(made(formula, 'postgresql').text).toContain(") = ''");
  });
  test('SWITCH on a cell that can be empty is refused', () => {
    const formula = '=SWITCH(A2,"",1,2)';
    expect(why(formula, 'mysql', { empties: 'yes' })).toContain('SWITCH');
    expect(made(formula, 'mysql').refused).toBeNull();
  });
});

describe('what a sheet does otherwise has a line', () => {
  test.each([
    ['codes', '=COUNTIF(A:A,A2)', true],
    ['codes', '=SUMIFS(B:B,A:A,A2)', true],
    ['codes', '=SUMIFS(B:B,C:C,C2)', false],
    ['codes', '=COUNTIF(A2:A9,"North")', false],
    ['heading', '=COUNTA(A:A)-1', true],
    ['heading', '=COUNTA(A1:A9)', true],
    ['heading', '=COUNTA(A2:A9)', false],
    ['heading', '=COUNTIF(A:A,"<>North")', true],
    ['heading', '=COUNTIF(A:A,"")', true],
    ['heading', '=COUNTIF(A:A,"North")', false],
    ['heading', '=SUM(B:B)', false],
    ['heading', '=ROWS(UNIQUE(A:A))', true],
    ['nodate', '=MAXIFS(D2:D9,A2:A9,"North")', true],
    ['nodate', '=MAXIFS(B2:B9,A2:A9,"North")', false],
    ['olddates', '=D2-DATE(1900,1,1)', true],
    ['olddates', '=D2-DATE(1900,3,1)', false],
  ])('%s, %s: %s', (id, formula, isThere) => {
    for (const to of ['postgresql', 'dax'])
      expect(ids(formula, to).includes(id)).toBe(isThere);
  });
  test('AND and OR of only cells that can be empty', () => {
    const empty = { empties: 'yes' };
    expect(ids('=AND(F2,F3)', 'mysql', empty)).not.toContain('nodate');
    expect(ids('=AND(C2,B2)', 'mysql', empty)).toContain('onlyempty');
    expect(ids('=AND(C2,B2>1)', 'mysql', empty)).not.toContain('onlyempty');
    expect(ids('=AND(C2,B2)', 'mysql')).not.toContain('onlyempty');
  });
  test('Google Sheets counts from another day, so it has no leap year too many', () => {
    const sheets = { from: 'sheets' };
    expect(ids('=D2-DATE(1900,1,1)', 'mysql', sheets)).not.toContain(
      'olddates',
    );
  });
});

describe('a refusal says the real reason', () => {
  test.each([
    ['=SUM(B2:B9*C2:C9)', 'SUMPRODUCT'],
    ['=COUNTIF(A2:A9,"100")', 'as the same'],
  ])('%s', (formula, words) => {
    expect(why(formula, 'postgresql')).toContain(words);
  });
});

describe('from Google Sheets to Excel', () => {
  const toExcel = (formula) => made(formula, 'excel', { from: 'sheets' });
  test('ranges in { } are refused, and typed values stay', () => {
    expect(toExcel('={A2:A9,B2:B9}').refused.why).toContain('HSTACK');
    expect(toExcel('=SUM({A2:A5;B2:B5})').refused.why).toContain('VSTACK');
    expect(toExcel('=SUM({1,2,3})').text).toBe('=SUM({1,2,3})');
  });
  test('INDEX with only a row gives that whole row', () => {
    expect(toExcel('=INDEX(A2:B9,2)').text).toBe('=INDEX(A2:B9,2,0)');
    expect(toExcel('=INDEX(A2:A9,2)').text).toBe('=INDEX(A2:A9,2)');
    expect(toExcel('=INDEX(A2:C2,2)').text).toBe('=INDEX(A2:C2,2)');
  });
  test('IFERROR without an answer counts as 0 in a sum', () => {
    expect(toExcel('=IFERROR(A2/B2)+1').text).toBe('=IFERROR(A2/B2,0)+1');
    expect(toExcel('=IFERROR(A2/B2)').text).toBe('=IFERROR(A2/B2,"")');
  });
  test('an older Excel can show a number for a whole column', () => {
    const version = (formula) =>
      toExcel(formula).differs.find(({ id }) => id === 'version').example;
    expect(version('=ARRAYFORMULA(SUM(B2:B9*C2:C9))')).toContain('same row');
    expect(version('=UNIQUE(A2:A9)')).toContain('#NAME?');
  });
});
test('to Google Sheets: a name for a range is a range too', () => {
  const formula = '=LET(a,A2:A4,SUM(a*2))';
  expect(made(formula, 'sheets').text).toBe(
    '=ARRAYFORMULA(LET(a,A2:A4,SUM(a*2)))',
  );
});

// What Google Sheets really gives for the open points of docs/check-in-google-sheets.csv,
// tried on 31 December 2026. The numbers are those of the rows in that file.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { toMarkdown as asMarkdown } from '../../lib/sheet/out.js';
import { explain } from './explain.js';
import { sheet } from './logic.js';
import { findTraps } from './traps.js';

const SHEETS = { program: 'sheets' };
const partsOf = (text, options) =>
  explain(text, options).steps.map(({ from, to }) => text.slice(from, to));
const saysOf = (text, options = SHEETS) =>
  explain(text, options)
    .steps.map(({ says }) => says)
    .join('\n');

describe('AC-64: two powers in a row, row 2', () => {
  test('from the left in Excel, and from the right in Google Sheets', () => {
    expect(partsOf('=2^3^2')).toEqual(['2^3', '2^3^2']);
    expect(partsOf('=2^3^2', SHEETS)).toEqual(['3^2', '2^3^2']);
    expect(explain('=2^3^2', SHEETS).steps[1].says).toBe(
      'raises 2 to the power the answer of step 1.',
    );
    expect(partsOf('=A1^B1^C1^D1', SHEETS)).toEqual([
      'C1^D1',
      'B1^C1^D1',
      'A1^B1^C1^D1',
    ]);
  });
  test('a minus, a % and the other signs keep their place', () => {
    expect(partsOf('=-A1^2^3', SHEETS)).toEqual(['-A1', '2^3', '-A1^2^3']);
    expect(partsOf('=8/4/2', SHEETS)).toEqual(['8/4', '8/4/2']);
    expect(partsOf('=2*3^2^2*5', SHEETS)).toEqual([
      '2^2',
      '3^2^2',
      '2*3^2^2',
      '2*3^2^2*5',
    ]);
    expect(partsOf('=(2^3)^2', SHEETS)).toEqual(['2^3', '(2^3)^2']);
  });
});

describe('without ARRAYFORMULA only the first answer counts, rows 36 and 38', () => {
  const NEEDS = 'needs ARRAYFORMULA around it in Google Sheets';
  const FIRST = 'Without that, only the first answer counts.';
  test.each([
    '=SUM(FILTER(A2:A9,B2:B9>0)*2)',
    '=SUM(SEQUENCE(3)*2)',
    '=SUM(2+UNIQUE(A2:A9))',
    '=SUM(LEN(UNIQUE(A2:A9)))',
    '=SORT(A2:A9)&"x"',
    '=IF(UNIQUE(A2:A9),"x","y")',
    '=SUM(IFERROR(FILTER(A2:A9,B2:B9>0),0)*2)',
    '=SUM((IFNA(FILTER(A2:A9,B2:B9>0),0))*2)',
    '=SUM(IF(D1>0,FILTER(A2:A9,B2:B9>0),0)*2)',
    '=IFERROR(FILTER(A2:A9,B2:B9>0)*2,"")',
  ])('%s', (formula) => {
    expect(saysOf(formula)).toContain(NEEDS);
    expect(saysOf(formula)).toContain(FIRST);
    expect(saysOf(formula, { program: 'excel' })).not.toContain('ARRAYFORMULA');
  });
  test.each([
    '=ARRAYFORMULA(SUM(FILTER(A2:A9,B2:B9>0)*2))',
    '=SUM(FILTER(A2:A9,B2:B9>0))*2',
    '=SUMPRODUCT(SEQUENCE(3)*2)',
    '=ROWS(UNIQUE(A2:A9))',
    '=IFERROR(FILTER(A2:A9,B2:B9>1),"")',
    '=IF(C1=1,FILTER(A2:A9,B2:B9>1),"")',
    '=SUM(A2*2)',
    '=SUM(IF(SUM(UNIQUE(A2:A9))>1,A2,0)*2)',
  ])('%s is fine', (formula) => {
    expect(saysOf(formula)).not.toContain(FIRST);
  });
});

describe('AC-65: a list between braces, rows 40 to 44', () => {
  const ONLY =
    'In Google Sheets only the first value between the braces counts, also with ARRAYFORMULA.';
  test('SUMIFS takes only the first value', () => {
    for (const formula of [
      '=SUM(SUMIFS(C2:C9,A2:A9,{"x","y"}))',
      '=ARRAYFORMULA(SUM(SUMIFS(C2:C9,A2:A9,{"x","y"})))',
      '=SUMIFS(C2:C9,A2:A9,{"x","y"},B2:B9,{1;2})',
    ]) {
      expect(saysOf(formula)).toContain(ONLY);
      expect(saysOf(formula)).not.toMatch(/gives \d+ answers/);
    }
  });
  test('the ones that nobody tried say that it can happen', () => {
    for (const name of ['AVERAGEIFS', 'MINIFS', 'MAXIFS'])
      expect(saysOf(`=SUM(${name}(C2:C9,A2:A9,{"x","y"}))`)).toContain(
        'In Google Sheets it can be that only the first value between the braces counts, also with ARRAYFORMULA.',
      );
  });
  test('COUNTIFS and COUNTIF take all of them, with ARRAYFORMULA', () => {
    for (const name of ['COUNTIFS', 'COUNTIF'])
      expect(saysOf(`=SUM(${name}(A2:A9,{"x","y"}))`)).toContain(
        'With ARRAYFORMULA around the formula it gives 2 answers',
      );
  });
  test('Excel takes all of them', () => {
    const excel = saysOf('=SUM(SUMIFS(C2:C9,A2:A9,{"x","y"}))', {
      program: 'excel',
    });
    expect(excel).toContain('It gives 2 answers');
    expect(excel).not.toContain('Google Sheets');
  });
  test('without a list nothing is said about it', () => {
    expect(saysOf('=SUMIFS(C2:C9,A2:A9,"x")')).not.toContain('braces');
  });
});

test('SORT with -1 goes up, row 56', () => {
  const says = saysOf('=SORT(A2:A9,1,-1)');
  expect(says).toContain('going up');
  expect(says).toContain('FALSE');
  expect(saysOf('=SORT(A2:A9,1,-1)', { program: 'excel' })).toContain(
    'going down',
  );
});

test('IF with a typed text, rows 68 to 70', () => {
  const error = 'gives an error, because "5" is a text and no condition.';
  expect(saysOf('=IF("5",1,0)')).toContain(error);
  expect(saysOf('=IF("",1,0)')).not.toContain('error');
  expect(saysOf('=IF("TRUE",1,0)')).not.toContain('error');
});

// What somebody who used the tool for the first time ran into.
describe('advice that fits the program', () => {
  const checkOf = (formula, about, id) =>
    findTraps(formula, { version: '365', ...about }).find(
      (one) => one.id === id,
    ).check;
  test('a formula of Google Sheets is not broken, only read as Excel', () => {
    expect(
      checkOf('=ARRAYFORMULA(A2:A9*2)', { program: 'excel' }, 'missing'),
    ).toBe(
      'Is this formula from Google Sheets? Then choose that under "For". Otherwise, choose another function.',
    );
    expect(checkOf('=AGGREGATE(9,6,A2:A9)', SHEETS, 'missing')).toBe(
      'Is this formula from Excel? Then choose that under "For". Otherwise, choose another function.',
    );
  });
  test('no version of Excel for Google Sheets', () => {
    for (const version of ['365', '2019']) {
      const about = { ...SHEETS, version };
      expect(checkOf('=VLOOKUP(A2,C2:E9,3,FALSE)', about, 'column')).toBe(
        'Use INDEX with MATCH, or XLOOKUP. Or check it each time a column is added.',
      );
      expect(checkOf('=HLOOKUP(A2,C2:E9,3,FALSE)', about, 'column')).toBe(
        'Use INDEX with MATCH, or XLOOKUP. Or check it each time a row is added.',
      );
    }
  });
});

test('AC-66: no Microsoft 365 in the text of a Google Sheets formula', () => {
  const item = {
    ...createItem(sheet, 'f1', '2027-05-20T09:00:00.000Z'),
    title: 'Price',
    formula: '=SUM(A2:A9)',
  };
  expect(asMarkdown(sheet, item)).toContain('Microsoft 365');
  const other = asMarkdown(sheet, { ...item, program: 'sheets' });
  expect(other).toContain('Google Sheets');
  expect(other).not.toMatch(/Version|Microsoft/);
  expect(
    asMarkdown(sheet, { ...item, program: 'sheets', version: '2019' }),
  ).toContain('Excel 2019');
});

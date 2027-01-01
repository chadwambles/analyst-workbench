import { describe, expect, test } from 'vitest';
import { explain } from './explain.js';
import { copiedNote } from './logic.js';
import { findTraps } from './traps.js';

// What formula-checker found in the second check of the finished explanations. The answers
// of Excel were tried in the real one.

const lastOf = (formula, program = 'excel') =>
  explain(formula, { program }).steps.at(-1).says;
const saysOf = (formula, program = 'excel') =>
  explain(formula, { program })
    .steps.map(({ says }) => says)
    .join(' ');

describe('What counts in a calculation with whole ranges', () => {
  test.each([
    [
      '=SUM(A2:A20)',
      /Texts and empty cells in a range are skipped/,
      /counts as/,
    ],
    [
      '=SUM(A2:A20*B2:B20)',
      /An empty cell of A2:A20 and B2:B20 counts as 0 here, and a text gives #VALUE!/,
      /skipped/,
    ],
    [
      '=AVERAGE(IF(A2:A50=D2,B2:B50))',
      /empty cell that IF gives counts as 0/,
      /skipped/,
    ],
    ['=SUM(A2:A50="x")', /those don't count here\. Put --/, /skipped/],
    ['=SUM(--(A2:A50="x"))', /^adds up/, /skipped|count|#VALUE!/],
    ['=MAX(LEN(A2:A9))', /when there is none\.$/, /skipped/],
  ])('%s', (formula, must, mustNot) => {
    expect(lastOf(formula)).toMatch(must);
    expect(lastOf(formula)).not.toMatch(mustNot);
  });
});

describe('Two lists between braces', () => {
  test.each([
    ['{"red","blue"}', '{"x","y"}', /gives 2 answers.*go in pairs/],
    [
      '{"red","blue"}',
      '{"x";"y"}',
      /gives 4 answers, one for each combination/,
    ],
    ['{"red","blue"}', '"x"', /gives 2 answers, one for each value/],
  ])('%s with %s', (one, other, must) => {
    expect(saysOf(`=SUM(COUNTIFS(A2:A50,${one},B2:B50,${other}))`)).toMatch(
      must,
    );
  });

  test('In Google Sheets it needs ARRAYFORMULA', () => {
    expect(saysOf('=SUM(COUNTIF(A2:A50,{"red","blue"}))', 'sheets')).toMatch(
      /With ARRAYFORMULA around the formula it gives 2 answers/,
    );
  });
});

describe('One answer for a whole range', () => {
  test.each([
    [
      '=ARRAYFORMULA(IF(AND(A2:A9>1,B2:B9>1),"y","n"))',
      'sheets',
      /one value, and not one for each row, because of AND/,
    ],
    [
      '=ARRAYFORMULA(LOOKUP(2,1/(A2:A9=1),B2:B9))',
      'sheets',
      /one value.*because of LOOKUP/,
    ],
    ['=ARRAYFORMULA(IF(A2:A9>1,"y","n"))', 'sheets', /for each row/],
    ['=ARRAYFORMULA(LOOKUP(A2:A9,D2:D9,E2:E9))', 'sheets', /for each row/],
    ['=ARRAYFORMULA(IF(AND(D1>1,E1>1),A2:A9,0))', 'sheets', /for each row/],
    [
      '=FILTER(A2:A9,AND(B2:B9>1,C2:C9="x"))',
      'excel',
      /all of A2:A9 or no row at all, because AND/,
    ],
    [
      '=FILTER(A2:A9,(B2:B9>1)*(C2:C9="x"))',
      'excel',
      /^gives the rows of A2:A9/,
    ],
  ])('%s', (formula, program, must) => {
    expect(lastOf(formula, program)).toMatch(must);
  });
});

test.each([
  ['=AGGREGATE(9,6,B2:B50/(A2:A50=E1))', /^gives #VALUE!, because kind 9/],
  ['=AGGREGATE(9,6,B2:B50)', /numbers added up/],
  ['=AGGREGATE(14,6,B2:B50/(A2:A50=E1),1)', /skips errors/],
  [
    '=AGGREGATE(14,3,A1:A9*(A1:A9>0),1)',
    /skips errors.*Hidden rows count too, because this is a calculation/,
  ],
  ['=AGGREGATE(14,5,A1:A9,1)', /skips hidden rows\.$/],
  ['=AGGREGATE(19,6,B2:B50,1)', /QUARTILE\.EXC, which has none for 0 and 4/],
  ['=WEEKDAY(A2,4)', /^gives #NUM!, because there is no kind 4/],
  ['=WEEKDAY(A2,11)', /day of the week/],
  ['=WEEKNUM(A2,3)', /^gives #NUM!, because there is no kind 3/],
  ['=WEEKNUM(A2,21)', /^gives the/],
  ['=TEXTBEFORE(A2,"-",0)', /^gives #VALUE!, because there is no number 0/],
  ['=OR("red","blue")', /^gives #VALUE!, because there is no condition in it/],
  [
    '=AND("red")',
    /^gives #VALUE!, because there is no condition in it, only a text/,
  ],
  ['=XLOOKUP(3,A1:A5,B1:B5,,0,-2)', /it can be any of those/],
  ['=XLOOKUP(3,A1:A5,B1:B5,,0,-1)', /from the last row/],
])('%s', (formula, must) => {
  expect(lastOf(formula)).toMatch(must);
});

describe('Dividing by zero, with a condition around it', () => {
  test.each([
    ['=IF(OR(B2=0,C2=0),"",A2/(B2*C2))', false],
    ['=IF(B2=0,"",A2/(B2*C2))', true],
    ['=IF(AND(B2<>0,C2>1),A2/B2,"")', false],
    ['=IF(OR(B2<>0,C2<>0),A2/B2,"")', true],
    ['=IF(AND(B2=0,C2=0),"",A2/B2)', true],
  ])('%s: %s', (formula, isFound) => {
    expect(findTraps(formula).some(({ id }) => id === 'zero')).toBe(isFound);
  });
});

describe('A range that gets shorter', () => {
  const moves = (formula, copied) =>
    findTraps(formula, { copied }).filter(({ id }) => id === 'moves');
  test.each([
    ['=MATCH(A2,D2:$D$50,0)', 'down', 'Write $D$2:$D$50.'],
    [
      '=VLOOKUP($A2,Prices!A$2:$F$90,2,FALSE)',
      'right',
      'Write Prices!$A$2:$F$90.',
    ],
  ])('%s', (formula, copied, must) => {
    expect(moves(formula, copied)).toHaveLength(1);
    expect(moves(formula, copied)[0].check).toContain(must);
  });
  test('One that is made to grow is left alone', () => {
    expect(moves('=COUNTIF($A$2:A2,A2)', 'down')).toHaveLength(0);
  });
});

describe('The words of a trap are about the formula', () => {
  const trap = (formula, id, options) =>
    findTraps(formula, options).find((one) => one.id === id);
  test('A near match only speaks of its own function', () => {
    const { why, check } = trap('=VLOOKUP(A2,B2:C9,2)', 'near');
    expect(`${why} ${check}`).not.toMatch(/MATCH|XLOOKUP/);
    expect(trap('=MATCH(A2,B2:B9,-1)', 'near').check).toMatch(/go down/);
  });
  test('The known LOOKUP(2,1/...) has words of its own', () => {
    expect(trap('=LOOKUP(2,1/(A2:A9=D2),B2:B9)', 'near').why).toMatch(
      /last one that fits/,
    );
  });
  test.each([
    ['2016', false],
    ['2019', false],
    ['2021', true],
  ])('Excel %s gets the advice XLOOKUP: %s', (version, isThere) => {
    const { check } = trap('=VLOOKUP(A2,B2:C9,2,FALSE)', 'column', { version });
    expect(check.includes('XLOOKUP')).toBe(isThere);
  });
});

test('Copying says how many traps are left out', () => {
  const item = { program: 'excel', version: '365', copied: 'no', keeps: [] };
  expect(copiedNote({ ...item, formula: '=VLOOKUP(A2,$B$2:$C$9,2)' })).toBe(
    "2 traps aren't in it, because they have no reason yet.",
  );
  expect(copiedNote({ ...item, formula: '=SUM(A2:A9)' })).toBe('');
});

describe('What the reviewer found next to those', () => {
  test.each([
    ['=AVERAGE(IF(D1="x",B2:B9,C2:C9))', /are skipped/, /counts as 0/],
    ['=AVERAGE(IFERROR(B2:B9,0))', /IFERROR gives counts as 0/, /skipped/],
    ['=SUM((A2:A9="x")*B2:B9)', /empty cell of B2:B9 counts/, /A2:A9/],
    [
      '=SUM(Sales[Qty]*Sales[Price])',
      /Sales\[Qty\] and Sales\[Price\] counts as 0/,
      /skipped/,
    ],
    ['=SUM(Qty*Price)', /^adds up/, /skipped/],
    ['=SUM((A1:A5,C1:C5))', /are skipped/, /counts/],
    ['=AGGREGATE(9,6,(A1:A5,C1:C5))', /added up/, /#VALUE!/],
    ['=AGGREGATE(14,6,B2:B50,1)', /says which\. It skips/, /which\.It/],
    ['=OR("TRUE","FALSE")', /./, /#VALUE!/],
    [
      '=FILTER(A2:A9,AND(B2:B9>1,C2:C9="x"),"none")',
      /gives "none" when no row/,
      /#CALC!/,
    ],
  ])('%s', (formula, must, mustNot) => {
    expect(lastOf(formula)).toMatch(must);
    expect(lastOf(formula)).not.toMatch(mustNot);
  });

  test.each([
    [
      '=ARRAYFORMULA(LOOKUP(ROW(A2:A9),D2:D9,E2:E9))',
      /for each row, and fills/,
    ],
    ['=ARRAYFORMULA(LOOKUP(Keys,D2:D9,E2:E9))', /for each row, and fills/],
    [
      '=ARRAYFORMULA(VLOOKUP(A2:A9,D2:F9,IF(OR(H1:H3="x"),2,3),FALSE))',
      /for each row, and fills/,
    ],
    ['=ARRAYFORMULA(SUM(A2:A9*B2:B9))', /one value.*because of SUM/],
    [
      '=FILTER(A2:A9,B2:B9>1,OR(C2:C9="x",D2:D9="y"))',
      /can't choose rows, because OR/,
    ],
    ['=WEEKDAY(A2,11)', /^gives the day of the week/],
    ['=WEEKDAY(A2,)', /^gives the day of the week/],
  ])('%s in Google Sheets', (formula, must) => {
    expect(lastOf(formula, 'sheets')).toMatch(must);
  });

  test('With a range as another condition, no number of answers is named', () => {
    expect(
      saysOf('=SUM(COUNTIFS(A2:A50,{"red","blue"},B2:B50,D2:D4))'),
    ).not.toMatch(/2 answers/);
  });

  test.each([
    ['=IF(OR(B2>0,B2<0),A2/B2,"")', false],
    ['=IF(OR(B2>0,B2<1),A2/B2,"")', true],
    ['=IF(OR(B2>0,C2<0),A2/B2,"")', true],
  ])('%s can divide by zero: %s', (formula, isFound) => {
    expect(findTraps(formula).some(({ id }) => id === 'zero')).toBe(isFound);
  });

  const checkOf = (formula, id, options) => {
    const found = findTraps(formula, options).find((one) => one.id === id);
    return `${found.why} ${found.check}`;
  };
  test.each([
    ['=LOOKUP(B2,D2:D9/100,E2:E9)', 'near', {}, /list has to go up/],
    ['=HLOOKUP(A2,B1:H3,3)', 'near', {}, /takes the column with/],
    ['=MATCH(A2,B1:H1)', 'near', {}, /takes the nearest smaller value/],
    [
      '=VLOOKUP(A2;Prices!A2:C90;2;FALSE)',
      'moves',
      { copied: 'down' },
      /Write Prices!\$A\$2:\$C\$90\./,
    ],
    [
      '=VLOOKUP(A2,Prices!A:C,2,FALSE)',
      'moves',
      { copied: 'right' },
      /Write Prices!\$A:\$C\./,
    ],
  ])('%s: the words of %s', (formula, id, options, must) => {
    expect(checkOf(formula, id, options)).toMatch(must);
  });
  test('HLOOKUP in Excel 2016 gets no advice about XLOOKUP', () => {
    const words = checkOf('=HLOOKUP(A2,B1:H3,3,FALSE)', 'column', {
      version: '2016',
    });
    expect(words).not.toMatch(/XLOOKUP/);
    expect(words).toMatch(/a row is added/);
  });

  test("The step agrees that a product can't be 0", () => {
    const says = saysOf('=IF(OR(B2=0,C2=0),"",A2/(B2*C2))');
    expect(says).toMatch(/isn't 0/);
    expect(says).not.toMatch(/#DIV\/0!/);
  });

  test("A function that the tool doesn't know is no trap to copy", () => {
    const item = { program: 'excel', version: '365', copied: 'no', keeps: [] };
    expect(copiedNote({ ...item, formula: '=MYTAX(A2)' })).toBe('');
  });
});

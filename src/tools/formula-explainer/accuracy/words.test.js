// The questions of the closed half whose words were wrong or missing at the first try, on
// 30 December 2026. formula-checker read them. The other questions are in
// questions.test.js.
import { describe, expect, test } from 'vitest';
import { explain } from '../explain.js';
import { findTraps } from '../traps.js';

const wordsFor = (formula, options = {}) => {
  const { sentence, steps } = explain(formula, options);
  return [
    sentence,
    ...steps.map(({ says }) => says),
    ...findTraps(formula, options).flatMap(({ name, why, check, ask }) => [
      name,
      why,
      check,
      ask,
    ]),
  ].join('\n');
};

test.each([
  // [id, formula, options, what has to be there, what may not]
  [
    'c1',
    '=XMATCH(F6,Heights!B2:B400,0,2)',
    {},
    /when the list isn't in order, it can miss a value that is there/i,
    /near match|value of another row/,
  ],
  [
    'c3',
    '=MAXIFS(B2:B9,A2:A9,"x")',
    { version: '2016' },
    /came with Excel 2019, so Excel 2016 gives #NAME\?/,
    null,
  ],
  [
    'c12',
    '=Parcels[@Weight]*4.5',
    { program: 'sheets' },
    /the Weight of its own row in Parcels[\s\S]*Only Excel can take the own row/,
    null,
  ],
  [
    'c18',
    '=AGGREGATE(9,6,D2:D80)',
    {},
    /skips errors\. Hidden rows count too\./,
    null,
  ],
  [
    'c21',
    '=SUMIF($B$2:B2,B2,$D$2:D2)',
    { copied: 'down' },
    /\$B\$2:B2 and \$D\$2:D2 still start at row 2 and end one row lower each time/,
    null,
  ],
  ['c32', '=IF(C6<>0,B6/C6,"")', {}, /C6 isn't 0 or empty here/, /DIV\/0/],
  [
    'c34',
    '=IF(E6>=18,IF(E6<12,"Child","Adult"),"Minor")',
    {},
    /can't be true together with the condition around it/,
    /strictest/,
  ],
  [
    'c43',
    '=TEXTSPLIT(B2,";")',
    { version: '2021' },
    /came with Excel 2024, so Excel 2021 gives #NAME\?/,
    null,
  ],
  [
    'c45',
    '=REGEXMATCH(A2,"^[A-Z]{3}")',
    {},
    /Only Google Sheets has it, so Excel gives #NAME\?/,
    /newer version|version your readers/,
  ],
  [
    'c46',
    '=SUM(North:West!D8)',
    {},
    /D8 of every sheet from North up to and including West/,
    null,
  ],
  [
    'c52',
    '=AVERAGE(OFFSET(Meters!$B$1,1,0,7,1))',
    {},
    /at every change in the file/,
    /without anyone changing|type the date/,
  ],
  [
    'c50, borderline',
    '=IF(H4>="500","Big","Small")',
    {},
    /every number in H4 is less than it/,
    null,
  ],
  [
    'c14, borderline',
    '=A2/SUM(E2:E20)',
    {},
    /When it comes to 0, this gives #DIV\/0!/,
    /empty cell counts as 0, so this/,
  ],
  ['c23, borderline', '=ROUND(A2/B2;1)', {}, /=IF\(B2=0;"";A2\/B2\)/, /=0,""/],
])('%s: %s', (_, formula, options, must, mustNot) => {
  const words = wordsFor(formula, options);
  expect(words).toMatch(must);
  if (mustNot) expect(words).not.toMatch(mustNot);
});

describe('a division and the condition around it', () => {
  test.each([
    ['=IF(C6=0,"",B6/C6)', true],
    ['=IF(C6>0,B6/C6,"")', true],
    ['=IFS(C6=0,"",TRUE,B6/C6)', true],
    ['=IF(C6>-5,B6/C6,"")', false],
    ['=IF(C6=0,B6/C6,"")', false],
    ['=IF(D6<>0,B6/C6,"")', false],
    ['=IF(C6<>0,B6/C6,"")+B6/C6', false],
    ['=B6/C6', false],
  ])('%s: safe is %s', (formula, isSafe) => {
    const words = wordsFor(formula);
    expect(words.includes("isn't 0 or empty here")).toBe(isSafe);
    expect(/gives #DIV\/0! when C6 is 0/.test(words)).toBe(!isSafe);
  });
});

// What formula-checker found in the finished tool with formulas of its own. The facts
// about Excel were tried in Excel itself, on 30 December 2026.
describe('found in the finished tool', () => {
  const OLD = { version: '2016' };
  const SHEETS = { program: 'sheets' };
  test.each([
    ['=SUMPRODUCT(A2:A9="x",C2:C9)', {}, /the total is always 0\. Put -- in/],
    ['=SUM(A2:A9*B2:B9)', OLD, /needs Ctrl\+Shift\+Enter in Excel 2019/],
    ['=SUM(A2:A9*B2:B9)', SHEETS, /needs ARRAYFORMULA around it/],
    ['=SUM(IF(A2:A9>5,B2:B9))', OLD, /needs Ctrl\+Shift\+Enter/],
    ['=SUMPRODUCT(IF(A2:A9>5,B2:B9))', OLD, /needs Ctrl\+Shift\+Enter/],
    [
      '=INDEX(C2:C9,MATCH(1,(A2:A9="x")*(B2:B9="y"),0))',
      OLD,
      /only 1 when both are true[\s\S]*needs Ctrl\+Shift\+Enter/,
    ],
    ['=LEN(A2:A9)', { version: '2019' }, /for each cell by itself/],
    ['=IF(OR(A2="a","b"),"yes","no")', {}, /"b" is a text and no condition/],
    ['=SUBTOTAL(9,Jan:Dec!A1)', {}, /gives an error, because SUBTOTAL/],
    ['=SUM(Jan:Dec!A1)', SHEETS, /isn't in your program/],
    ['=FILTER(A2:C9,B2:B9="x","none")', SHEETS, /"none" isn't a condition/],
    ['=SORT(A2:B9,2,FALSE)', {}, /gives #VALUE!, because the order/],
    ['=TEXTBEFORE(A2,"-",3)', {}, /fewer than 3 of "-"/],
    ['=VLOOKUP(B3&"*",F2:G9,2,FALSE)', {}, /The \* in it stands for any text/],
    ['=WEEKDAY(A2,)', {}, /Gives #NUM!/],
    ['=(A2="Open")+(A2="New")', {}, /when at least one of the two is true/],
    ['=[@Qty]*2', {}, /the Qty of its own row/],
    ['=COUNTIF(A2:A9,{"Open","New"})', {}, /gives 2 answers/],
    ['=LOOKUP(2,1/(A2:A9<>""),A2:A9)', {}, /Errors in .* are skipped/],
    [
      '=IF(SUM(B2:B9)=0,0,C2/SUM(B2:B9))',
      {},
      /The answer of step 1 isn't 0 or empty here/,
    ],
  ])('%s %o', (formula, options, words) => {
    expect(wordsFor(formula, options)).toMatch(words);
  });

  test.each([
    ['=SUM(A2:A9*B2:B9)', {}],
    ['=SUMPRODUCT(LEN(A2:A9))', OLD],
    ['=SUMPRODUCT((A2:A9="x")*(B2:B9="y"))', OLD],
    ['{=SUM(A2:A9*B2:B9)}', OLD],
    ['=SUM({1,2}*{3,4})', OLD],
    ['=ARRAYFORMULA(SUM(A2:A9*B2:B9))', SHEETS],
    ['=SUM(A2:A9)', OLD],
  ])('%s %o works by itself', (formula, options) => {
    expect(wordsFor(formula, options)).not.toMatch(/needs (Ctrl|ARRAY)/);
  });

  test('XLOOKUP with a near match says which one, and what it gives without', () => {
    const words = wordsFor('=XLOOKUP(C4,A2:A9,B2:B9,"none",1)');
    expect(words).toMatch(/it takes the next larger value, without an error/);
    expect(words).not.toMatch(/tax band|only gives #N\/A|VLOOKUP/);
  });

  test.each([
    ['=IF(B2=0,A2/B2,0)', true],
    ['=IF(B2>0,"",A2/B2)', true],
    ['=IF(B2>0,A2/B2,"")', false],
    ['=IF(B2="","",A2/B2)', false],
    ['=IF(COUNT(B2:B9)=0,"",A2/COUNT(B2:B9))', false],
    ['=LOOKUP(2,1/(A2:A9<>""),A2:A9)', false],
    ['=AGGREGATE(14,6,B2:B9/(A2:A9="x"),1)', false],
    ['=AGGREGATE(14,4,B2:B9/(A2:A9="x"),1)', true],
  ])('%s can divide by zero: %s', (formula, isFound) => {
    const ids = findTraps(formula).map(({ id }) => id);
    expect(ids.includes('zero')).toBe(isFound);
  });

  test.each([
    ['=VLOOKUP(A2,$C2:$D9,1,0)', /starts one row lower/, /column to the right/],
    ['=VLOOKUP(A2,C$2:D$9,1,0)', /column to the right/, /row lower/],
  ])('%s says how it moves', (formula, must, mustNot) => {
    const { why } = findTraps(formula, { copied: 'both' }).find(
      ({ id }) => id === 'moves',
    );
    expect(why).toMatch(must);
    expect(why).not.toMatch(mustNot);
  });
});

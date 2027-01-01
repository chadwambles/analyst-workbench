import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { readFormula } from '../../lib/formula/read.js';
import { aboutProgram, causesOf, ERRORS } from './causes.js';

const PROGRAMS = ['excel', 'sheets'];
const COMES_FROM = 'It comes from a cell it uses';

const find = (error, formula, program = 'excel', cell = '') =>
  causesOf({ program, error, formula, cell });
const namesOf = (...given) => find(...given).map(({ name }) => name);
const oneOf = (name, ...given) => {
  const found = find(...given).find((one) => one.name === name);
  expect(found, `${name} for ${given[1]}`).toBeDefined();
  return found;
};
const wordsOf = ({ name, check, fix }) => [name, check, fix].join('\n');

// R7: [code, shown, in words, programs].
const SEEN = [
  ['na', '#N/A', "A value wasn't found", PROGRAMS],
  ['ref', '#REF!', "A cell or range isn't there any more", PROGRAMS],
  [
    'value',
    '#VALUE!',
    'A part is of the wrong kind, such as a text where a number should be',
    PROGRAMS,
  ],
  ['name', '#NAME?', "A name or function isn't known", PROGRAMS],
  ['div0', '#DIV/0!', 'A number is divided by zero', PROGRAMS],
  ['num', '#NUM!', "A number isn't possible", PROGRAMS],
  ['null', '#NULL!', "Two ranges don't cross", PROGRAMS],
  ['spill', '#SPILL!', 'There is no room for the answers', ['excel']],
  [
    'calc',
    '#CALC!',
    "Excel can't work this out, often because the answer is an empty list",
    ['excel'],
  ],
  ['error', '#ERROR!', "The formula can't be read", ['sheets']],
  [
    'hashes',
    '#####',
    'The column is too narrow, or a date is negative',
    PROGRAMS,
  ],
  [
    'circular',
    'A message about a circular reference, or a 0 where you expect a number',
    'The formula uses its own cell',
    PROGRAMS,
  ],
  [
    'text',
    'The formula itself, as text',
    'The cell shows =SUM(A1:A9) and no answer',
    PROGRAMS,
  ],
];

describe('R7: what you see', () => {
  test('there are 13 errors', () => {
    expect(Object.keys(ERRORS).toSorted()).toEqual(
      SEEN.map(([code]) => code).toSorted(),
    );
  });

  test.each(SEEN)('AC-6: %s is %s', (code, shown, words, programs) => {
    expect(ERRORS[code]).toMatchObject({ shown, words });
    expect([ERRORS[code].programs].flat().toSorted()).toEqual(programs);
  });

  test('AC-7: Google Sheets shows another error than #SPILL!', () => {
    expect(aboutProgram({ program: 'sheets', error: 'spill' })).toBe(
      "Google Sheets doesn't show #SPILL!. It shows #REF! when there is no room.",
    );
  });

  test.each([
    ['sheets', 'calc', "Google Sheets doesn't show #CALC!."],
    ['excel', 'error', "Excel doesn't show #ERROR!."],
  ])('%s says that it never shows %s', (program, error, start) => {
    expect(aboutProgram({ program, error }).startsWith(start)).toBe(true);
  });

  test.each(
    SEEN.flatMap(([code, , , programs]) =>
      programs.map((program) => [program, code]),
    ),
  )('nothing is said about %s and %s', (program, error) => {
    expect(aboutProgram({ program, error })).toBeNull();
  });
});

// The rows of the table in R9: [error, name, when].
const CODES = {
  ...Object.fromEntries(SEEN.map(([code, shown]) => [shown, code])),
  Circular: 'circular',
  'As text': 'text',
};
const table = readFileSync(
  new URL('../../../specs/formula-error.md', import.meta.url),
  'utf8',
)
  .split('### R9.')[1]
  .split('### R10.')[0]
  .split('\n')
  .filter((line) => line.startsWith('| ') && !/^\| (?:Error|---) /.test(line))
  .map((line) => line.slice(2, -2).split(' | '))
  .map(([shown, name, when]) => [CODES[shown], name, when]);

// For each row: shown and never are formulas, in every program of "programs", or in
// both. only: the other program never shows it, also with the same formula.
const LOOKUP = '=VLOOKUP(A2,F2:H9,3,FALSE)';
const CASES = [
  {
    error: 'na',
    name: "The value isn't in the list",
    shown: [
      LOOKUP,
      '=HLOOKUP(A2,B1:H3,3,FALSE)',
      '=XLOOKUP(A2,F2:F9,G2:G9)',
      '=INDEX(G2:G9,MATCH(A2,F2:F9,0))',
      '=XMATCH(A2,F2:F9)',
      '=vlookup(A2;F2:H9;3;FALSE)',
      '=IF(B2>0,VLOOKUP(A2,F2:H9,3,FALSE),0)',
    ],
    // LOOKUP takes the largest value that isn't larger, so the value needn't be there.
    never: ['=LOOKUP(A2,F2:F9,G2:G9)', '=A2+B2', '=IF(A2="VLOOKUP(",B2,C2)'],
  },
  {
    error: 'na',
    name: 'One is a number and the other is text',
    shown: [LOOKUP, '=MATCH(A2,F2:F9,0)'],
    never: ['=A2+B2'],
  },
  {
    error: 'na',
    name: 'There is a space too many',
    shown: [LOOKUP, '=XLOOKUP(A2,F2:F9,G2:G9)'],
    never: ['=A2+B2'],
  },
  {
    error: 'na',
    name: 'The list moved when the formula was copied',
    shown: [LOOKUP, '=VLOOKUP($A2,Prices!A2:C90,3,FALSE)'],
    never: [
      '=VLOOKUP(A2,$F$2:$H$9,3,FALSE)',
      '=VLOOKUP(A2,F:H,3,FALSE)',
      '=SUM(F2:H9)',
    ],
  },
  {
    error: 'na',
    name: "The value isn't in the first column or row of the range",
    shown: [LOOKUP, '=HLOOKUP(A2,B1:H3,3,FALSE)'],
    never: ['=XLOOKUP(A2,F2:F9,G2:G9)', '=MATCH(A2,F2:F9,0)'],
  },
  {
    error: 'na',
    name: 'It looks for a near match',
    shown: [
      '=VLOOKUP(A2,F2:H9,3)',
      '=VLOOKUP(A2,F2:H9,3,TRUE)',
      '=VLOOKUP(A2,F2:H9,3,1)',
      '=HLOOKUP(A2,B1:H3,3)',
      '=HLOOKUP(A2,B1:H3,3,TRUE)',
      '=MATCH(A2,F2:F9)',
      '=MATCH(A2,F2:F9,1)',
      '=MATCH(A2,F2:F9,-1)',
      '=LOOKUP(A2,F2:F9,G2:G9)',
      '=LOOKUP(A2,F2:G9)',
    ],
    never: [
      LOOKUP,
      '=VLOOKUP(A2,F2:H9,3,0)',
      '=HLOOKUP(A2,B1:H3,3,FALSE)',
      '=MATCH(A2,F2:F9,0)',
      '=XLOOKUP(A2,F2:F9,G2:G9)',
    ],
  },
  {
    error: 'na',
    name: 'No rule fits',
    shown: ['=IFS(A2>9,"high",A2>5,"low")', '=SWITCH(A2,1,"one",2,"two")'],
    never: ['=IF(A2>9,"high","low")', LOOKUP],
  },
  {
    error: 'na',
    name: 'The value has a sign with a meaning',
    shown: [LOOKUP, '=MATCH(A2,F2:F9,0)'],
    // The signs only have a meaning in an exact match, says Microsoft's page of MATCH.
    never: [
      '=XLOOKUP(A2,F2:F9,G2:G9)',
      '=LOOKUP(A2,F2:F9,G2:G9)',
      '=VLOOKUP(A2,F2:H9,3)',
      '=MATCH(A2,F2:F9,1)',
    ],
  },
  {
    error: 'na',
    name: "The ranges don't have the same size",
    shown: ['=SUM(A2:A10*B2:B11)', '=A2:A10+B2:B11'],
    never: ['=A2:A10*2', '=A2+B2', LOOKUP],
  },
  {
    error: 'na',
    name: 'FILTER found nothing',
    programs: ['sheets'],
    only: true,
    shown: ['=FILTER(A2:A9,B2:B9="x")', '=SUM(FILTER(A2:A9,B2:B9>5))'],
    never: [LOOKUP],
  },
  {
    error: 'na',
    name: 'QUERY found nothing',
    programs: ['sheets'],
    only: true,
    shown: ['=QUERY(A1:B9,"select A")'],
    never: [LOOKUP, '=FILTER(A2:A9,B2:B9=1)'],
  },
  {
    error: 'na',
    name: "The LAMBDA isn't used",
    programs: ['sheets'],
    only: true,
    shown: ['=LAMBDA(x,x+1)'],
    never: ['=LAMBDA(x,x+1)(5)', LOOKUP],
  },
  {
    error: 'na',
    name: 'No number is there twice',
    shown: ['=MODE(A2:A9)', '=MODE.MULT(A2:A9)'],
    never: ['=MEDIAN(A2:A9)', LOOKUP],
  },
  {
    error: 'ref',
    name: 'A cell, row, column or sheet was deleted',
    shown: ['=A2+#REF!', '=SUM(#REF!A1:A9)', '=VLOOKUP(A2,#REF!,2,FALSE)'],
    never: ['=A2+B2', '=INDIRECT(A2)'],
  },
  {
    error: 'ref',
    name: 'The number of the column or row is larger than the range',
    shown: [
      '=VLOOKUP(A2,F2:G9,3,FALSE)',
      '=INDEX(B2:B9,12)',
      '=INDEX(B2:C9,1,5)',
    ],
    never: ['=VLOOKUP(A2,F2:G9,C1,FALSE)', '=MATCH(12,A1:A9,0)', '=A2+12'],
  },
  {
    error: 'ref',
    name: 'The number of the column or row is larger than the range',
    programs: ['excel'],
    shown: ['=HLOOKUP(A2,B1:H2,3,FALSE)'],
    never: ['=HLOOKUP(A2,B1:H2,C1,FALSE)'],
  },
  {
    error: 'ref',
    name: 'It was copied past the edge of the sheet',
    shown: ['=A2+#REF!', '=SUM(#REF!)'],
    never: ['=A2+B2'],
  },
  {
    error: 'ref',
    name: "INDIRECT makes an address that isn't there",
    shown: ['=INDIRECT("A"&B2)', '=SUM(INDIRECT(A2&"!B2:B9"))'],
    never: ['=A2+B2', '=INDEX(B2:B9,C2)'],
  },
  {
    error: 'ref',
    name: 'OFFSET goes past the edge of the sheet',
    shown: ['=OFFSET(A1,-1,0)', '=SUM(OFFSET(A2,B2,0))'],
    never: ['=SUM(A1:A9)', '=INDEX(A1:B9,2,3)'],
  },
  {
    error: 'ref',
    name: 'The formula uses its own cell',
    programs: ['sheets'],
    only: true,
    shown: ['=SUM(D1:D9)', '=A2+B2'],
    never: [],
  },
  {
    error: 'ref',
    name: "The other file isn't allowed yet",
    programs: ['sheets'],
    shown: ['=IMPORTRANGE(A2,"Sheet1!A1:C9")'],
    never: ['=A2+B2'],
  },
  {
    error: 'ref',
    name: 'There is no room for the answers',
    programs: ['sheets'],
    only: true,
    shown: ['=SORT(A2:A9)', '=A2+B2'],
    never: [],
  },
  {
    error: 'value',
    name: 'A text is used as a number',
    shown: ['=A2+B2', '=A2-1', '=A2*B2', '=A2/B2', '=A2^2', '=IF(A2+1>5,1,0)'],
    never: ['=UPPER(A2)', '=A2&B2', '=1+2', '=FIND("a+b",A2)'],
  },
  {
    error: 'value',
    name: 'The function takes one cell, and gets a range',
    programs: ['excel'],
    only: true,
    shown: ['=EDATE(A2:A9,1)', '=WEEKNUM(A2:A9)'],
    never: ['=EDATE(A2,1)', '=SUM(A2:A9)'],
  },
  {
    error: 'value',
    name: 'It is a real date already',
    // Google Sheets gives the date back. Tried there on 31 December 2026.
    programs: ['excel'],
    only: true,
    shown: ['=DATEVALUE(A2)', '=DATEVALUE(A2)+1'],
    never: ['=DATEVALUE("2027-03-04")', '=A2+1'],
  },
  {
    error: 'value',
    name: 'A date is text',
    shown: ['=EDATE(A2,1)', '=DATEDIF(A2,B2,"d")', '=YEAR(A2)', '=B2-A2'],
    never: ['=UPPER(A2)', '=FIND("-",A2)'],
  },
  {
    error: 'value',
    name: "The text to find isn't there",
    shown: ['=FIND("-",A2)', '=SEARCH("-",A2)', '=LEFT(A2,FIND("-",A2)-1)'],
    never: ['=LEFT(A2,3)', '=A2+B2'],
  },
  {
    error: 'value',
    name: "The ranges don't have the same size",
    programs: ['excel'],
    shown: [
      '=SUMIFS(C2:C10,A2:A11,"x")',
      '=COUNTIFS(A2:A10,"x",B2:B11,"y")',
      '=AVERAGEIFS(C2:C10,A2:A11,"x")',
      '=SUMPRODUCT(A2:A10,B2:B11)',
      '=FILTER(A2:A10,B2:B11="x")',
      '=XLOOKUP(A2,F2:F10,G2:G11)',
    ],
    never: ['=A2+B2', '=SUMIF(A2:A10,"x",B2:B11)'],
  },
  {
    error: 'value',
    name: 'A cell only looks empty',
    shown: ['=A2+B2', '=A2*2'],
    never: ['=UPPER(A2)'],
  },
  {
    error: 'value',
    name: 'The number of the column is below 1, or the value is too long',
    shown: ['=VLOOKUP(A2,F2:H9,0,FALSE)', LOOKUP, '=MATCH(A2,F2:F9,0)'],
    never: ['=XLOOKUP(A2,F2:F9,G2:G9)', '=A2+B2'],
  },
  {
    error: 'value',
    name: 'The text to look for is too long',
    programs: ['excel'],
    only: true,
    shown: ['=COUNTIF(A2:A9,B2)', '=SUMIFS(C2:C9,A2:A9,D2)'],
    never: ['=COUNTIF(A2:A9,"x")', '=A2+1'],
  },
  {
    error: 'value',
    name: 'The other file is closed',
    programs: ['excel'],
    only: true,
    shown: [
      '=SUMIF([Sales.xlsx]May!A2:A9,"x",[Sales.xlsx]May!B2:B9)',
      '=SUMIFS([Sales.xlsx]May!B2:B9,[Sales.xlsx]May!A2:A9,"x")',
      '=COUNTIF([Sales.xlsx]May!A2:A9,"x")',
      '=COUNTIFS(\'C:\\Files\\[Sales.xlsx]May\'!A2:A9,"x")',
    ],
    never: [
      '=SUMIF(May!A2:A9,"x",May!B2:B9)',
      '=SUM([Sales.xlsx]May!A2:A9)',
      '=[Sales.xlsx]May!A2+1',
    ],
  },
  {
    error: 'value',
    name: 'It needs to be entered as an array',
    programs: ['excel'],
    only: true,
    shown: ['=SUM(A2:A9*B2:B9)', '=MAX(A2:A9-B2:B9)'],
    never: ['=A2*B2', '=UPPER(A2)'],
  },
  {
    error: 'name',
    name: "A function is misspelled, or isn't in this program",
    shown: ['=MYTAX(A2)', '=VLOKUP(A2,F2:H9,3,FALSE)', '=SUM(MYTAX(A2),1)'],
    never: ['=SUM(A2:A9)', '=vlookup(A2,F2:H9,3,FALSE)', '=A2&"MYTAX(A2)"'],
  },
  {
    error: 'name',
    name: 'The function is only in newer versions',
    programs: ['excel'],
    shown: [
      '=XLOOKUP(A2,F2:F9,G2:G9)',
      '=IFS(A2>9,"high",TRUE,"low")',
      '=TEXTJOIN(",",TRUE,A2:A9)',
      '=TEXTSPLIT(A2,",")',
      // Only in Google Sheets.
      '=COUNTUNIQUE(A2:A9)',
    ],
    // IFNA came in 2013, and is in Excel 2016.
    never: [LOOKUP, '=IFNA(A2,0)', '=SUM(A2:A9)'],
  },
  {
    error: 'name',
    name: 'The function is only in newer versions',
    programs: ['sheets'],
    // Not in Google Sheets.
    shown: ['=TEXTSPLIT(A2,",")', '=NUMBERVALUE(A2,",")'],
    never: [LOOKUP, '=COUNTUNIQUE(A2:A9)'],
  },
  {
    error: 'name',
    name: 'A text has no quotes',
    shown: ['=IF(A2=Paid,1,0)', '=COUNTIF(A2:A9,Paid)'],
    never: ['=IF(A2="Paid",1,0)', '=IF(A2,TRUE,FALSE)', '=SUM(A2:A9)'],
  },
  {
    error: 'name',
    name: 'A named range was deleted or is misspelled',
    shown: ['=SUM(Sales_May)', '=IF(A2=Paid,1,0)'],
    never: ['=SUM(A2:A9)', '=IF(A2="Paid",1,0)'],
  },
  {
    error: 'name',
    name: 'The name of a sheet has no quotes',
    shown: ['=SUM(My sheet!A1:A9)', '=My sheet!A1'],
    never: ["=SUM('My sheet'!A1:A9)", '=IF(A2=Paid,1,0)', '=SUM(A2:A9)'],
  },
  {
    error: 'name',
    name: 'An add-in is off',
    programs: ['excel'],
    only: true,
    shown: ['=MYTAX(A2)'],
    never: ['=SUM(A2:A9)', '=IF(A2=Paid,1,0)'],
  },
  {
    error: 'name',
    name: 'The colon is missing in a range',
    shown: ['=SUM(A1A9)', '=AVERAGE(B2B40)'],
    never: ['=SUM(A1:A9)', '=IF(A2=Paid,1,0)'],
  },
  {
    error: 'name',
    name: 'The quotes are curly',
    shown: ['=IF(A2=\u201cPaid\u201d,1,0)'],
    never: ['=IF(A2="Paid",1,0)', '=MYTAX(A2)'],
  },
  {
    error: 'div0',
    name: 'The number you divide by is 0 or empty',
    shown: ['=A2/B2', '=MOD(A2,B2)', '=QUOTIENT(A2,B2)', '=SUM(A2:A9)/B2'],
    never: ['=AVERAGE(A2:A9)', '=A2&"/"&AVERAGE(B2:B9)'],
  },
  {
    error: 'div0',
    name: 'There is nothing to average',
    shown: [
      '=AVERAGE(A2:A9)',
      '=AVERAGEIF(A2:A9,"x",B2:B9)',
      '=AVERAGEIFS(B2:B9,A2:A9,"x")',
    ],
    never: ['=A2/B2', '=SUM(A2:A9)/B2'],
  },
  {
    error: 'num',
    name: 'The first date is after the last one',
    shown: ['=DATEDIF(A2,B2,"d")'],
    never: ['=DAYS(B2,A2)', '=B2-A2'],
  },
  {
    error: 'num',
    name: "The root or the power isn't possible",
    shown: ['=SQRT(A2)', '=POWER(A2,B2)', '=LN(A2)', '=LOG(A2)', '=A2^B2'],
    never: ['=A2*B2', '=A2&"^"'],
  },
  {
    error: 'num',
    name: 'It asks for more than there is',
    shown: ['=LARGE(A2:A9,20)', '=SMALL(A2:A9,B2)'],
    never: ['=MAX(A2:A9)'],
  },
  {
    error: 'num',
    name: "The part of a percentile isn't between 0 and 1",
    shown: ['=PERCENTILE(A2:A9,90)'],
    never: ['=MEDIAN(A2:A9)'],
  },
  {
    error: 'num',
    name: 'There are too few numbers for that percentile',
    shown: ['=PERCENTILE.EXC(A2:A9,0.05)', '=PERCENTILE.EXC(A2:A9,B2)'],
    never: ['=PERCENTILE.EXC(A2:A9,0)', '=PERCENTILE(A2:A9,0.05)'],
  },
  {
    error: 'num',
    name: "It can't find an answer",
    shown: ['=IRR(A2:A9)', '=XIRR(A2:A9,B2:B9)', '=RATE(A2,B2,C2)'],
    never: ['=SUM(A2:A9)'],
  },
  {
    error: 'num',
    name: "The number is too large, or the date isn't possible",
    always: true,
    shown: ['=A2*B2', '=SQRT(A2)'],
    never: [],
  },
  {
    error: 'null',
    name: 'There is a space in place of a comma or a colon',
    shown: ['=SUM(A1:A9 C1:C9)', '=SUM(A1 A9)'],
    never: ['=SUM(A1:A9, C1:C9)', '=SUM( A1:A9 )', '=SUM(A1:A9)'],
  },
  {
    error: 'spill',
    name: 'Something is in the way',
    programs: ['excel'],
    always: true,
    shown: ['=SORT(A2:A9)', '=A2+1'],
    never: [],
  },
  {
    error: 'spill',
    name: 'The cell is in a table',
    programs: ['excel'],
    always: true,
    shown: ['=SORT(A2:A9)', '=A2+1'],
    never: [],
  },
  {
    error: 'spill',
    name: 'There are merged cells',
    programs: ['excel'],
    always: true,
    shown: ['=SORT(A2:A9)', '=A2+1'],
    never: [],
  },
  {
    error: 'spill',
    name: "It doesn't fit on the sheet, or its size keeps changing",
    programs: ['excel'],
    shown: [
      '=SEQUENCE(A2)',
      '=FILTER(A2:A9,B2:B9="x")',
      '=UNIQUE(A2:A9)',
      '=SEQUENCE(RANDBETWEEN(1,9))',
    ],
    never: ['=A2+1', '=SUM(A2:A9)'],
  },
  {
    error: 'spill',
    name: 'It uses a whole column',
    programs: ['excel'],
    shown: ['=VLOOKUP(A:A,F2:H9,3,FALSE)', '=XLOOKUP(A:A,F2:F9,G2:G9)'],
    never: ['=VLOOKUP(A2,F:H,3,FALSE)', '=SUM(A:A)', '=SORT(A2:A9)'],
  },
  {
    error: 'calc',
    name: 'FILTER found nothing',
    programs: ['excel'],
    shown: ['=FILTER(A2:A9,B2:B9="x")', '=SUM(FILTER(A2:A9,B2:B9="x"))'],
    never: ['=FILTER(A2:A9,B2:B9="x","none")', '=A2+1'],
  },
  {
    error: 'calc',
    name: "A list inside a list, or a LAMBDA that isn't used",
    programs: ['excel'],
    shown: [
      '=LAMBDA(x,x+1)',
      '=BYROW(A2:C9,LAMBDA(r,SORT(r,,-1,TRUE)))',
      '=MAP(A2:A9,LAMBDA(a,SEQUENCE(a)))',
    ],
    // Excel gives an answer for the last three. Tried on 30 December 2026.
    never: [
      '=A2+1',
      '=FILTER(A2:A9,B2:B9="x")',
      '=LAMBDA(x,x+1)(5)',
      '=SORT(UNIQUE(A2:A9))',
      '=REDUCE(0,A2:A9,LAMBDA(a,b,a+b))',
    ],
  },
  {
    error: 'error',
    name: "Something isn't closed, or a sign is missing",
    programs: ['sheets'],
    always: true,
    shown: ['=SUM(A2:A9', '=SUM(A2:A9)'],
    never: [],
  },
  {
    error: 'error',
    name: 'The sign between the parts is the wrong one',
    programs: ['sheets'],
    always: true,
    shown: ['=SUM(A2:A9', '=SUM(A2;A9)'],
    never: [],
  },
  {
    error: 'error',
    name: 'There is a space in place of a comma or a colon',
    programs: ['sheets'],
    shown: ['=SUM(A1:A9 C1:C9)'],
    never: ['=SUM(A1:A9, C1:C9)'],
  },
  {
    error: 'hashes',
    name: 'The column is too narrow',
    always: true,
    shown: ['', '=B2-A2'],
    never: [],
  },
  {
    error: 'hashes',
    name: 'A date or time is negative',
    always: true,
    shown: ['', '=B2-A2'],
    never: [],
  },
  {
    error: 'circular',
    name: 'The formula uses its own cell',
    always: true,
    shown: ['=SUM(D1:D9)', '=A2+1'],
    never: [],
  },
  {
    error: 'circular',
    name: 'Two formulas use each other',
    always: true,
    shown: ['=SUM(D1:D9)', '=A2+1'],
    never: [],
  },
  {
    error: 'text',
    name: 'The cell is set to Text',
    always: true,
    shown: ['=SUM(A1:A9)', '=A2+1'],
    never: [],
  },
  {
    error: 'text',
    name: 'There is a sign in front of =',
    always: true,
    shown: ['=SUM(A1:A9)', "'=A2+1"],
    never: [],
  },
  {
    error: 'text',
    name: 'The sheet shows formulas',
    always: true,
    shown: ['=SUM(A1:A9)', '=A2+1'],
    never: [],
  },
];

const rowsOf = (list) =>
  CASES.flatMap(({ error, name, programs = PROGRAMS, ...more }) =>
    programs.flatMap((program) =>
      more[list].map((formula) => [error, name, program, formula]),
    ),
  );

describe('AC-16: every row of R9', () => {
  test('there is a case for every row of the table, and for no other', () => {
    const keyOf = (error, name) => `${error}: ${name}`;
    const rows = table.map(([error, name]) => keyOf(error, name));
    expect(rows).toHaveLength(67);
    expect([
      ...new Set(CASES.map(({ error, name }) => keyOf(error, name))),
    ]).toEqual(rows);
  });

  test.each(table)('%s, "%s" has both sides, unless it is %s', (...row) => {
    const [error, name, when] = row;
    const cases = CASES.filter(
      (one) => one.error === error && one.name === name,
    );
    for (const one of cases) {
      expect(one.shown.length).toBeGreaterThan(0);
      expect(Boolean(one.always)).toBe(when === 'Always');
      // "For Google Sheets" alone: Excel is the side that doesn't show it.
      if (one.never.length === 0)
        expect(Boolean(one.always || one.only)).toBe(true);
    }
  });

  test.each(rowsOf('shown'))('%s, "%s" shows in %s for %s', (...row) => {
    const [error, name, program, formula] = row;
    expect(namesOf(error, formula, program)).toContain(name);
  });

  test.each(rowsOf('never'))('%s, "%s" is not in %s for %s', (...row) => {
    const [error, name, program, formula] = row;
    expect(namesOf(error, formula, program)).not.toContain(name);
  });

  test.each(
    CASES.filter(({ only }) => only).flatMap(
      ({ error, name, programs: [own], shown }) =>
        PROGRAMS.filter((one) => one !== own).flatMap((other) =>
          shown.map((formula) => [error, name, own, other, formula]),
        ),
    ),
  )('%s, "%s" is for %s, so not in %s: %s', (...row) => {
    const [error, name, , other, formula] = row;
    expect(namesOf(error, formula, other)).not.toContain(name);
  });
});

test('R9: HLOOKUP knows no signs in Google Sheets', () => {
  const NAME = 'The value has a sign with a meaning';
  const FORMULA = '=HLOOKUP(A2,B1:H3,3,FALSE)';
  expect(namesOf('na', FORMULA, 'excel')).toContain(NAME);
  expect(namesOf('na', FORMULA, 'sheets')).not.toContain(NAME);
});

describe('R9: it comes from a cell it uses', () => {
  const PASS_ON = [
    ['na', LOOKUP, PROGRAMS],
    ['ref', '=VLOOKUP(A2,F2:G9,3,FALSE)', PROGRAMS],
    ['value', '=A2+B2', PROGRAMS],
    ['name', '=MYTAX(A2)', PROGRAMS],
    ['div0', '=A2/B2', PROGRAMS],
    ['num', '=SQRT(A2)', PROGRAMS],
    ['null', '=SUM(A1:A9 C1:C9)', PROGRAMS],
    ['calc', '=FILTER(A2:A9,B2:B9="x")', ['excel']],
  ];

  test.each(
    PASS_ON.flatMap(([error, formula, programs]) =>
      programs.map((program) => [error, program, formula]),
    ),
  )('it is second for %s in %s', (error, program, formula) => {
    const names = namesOf(error, formula, program);
    expect(names.indexOf(COMES_FROM)).toBe(1);
  });

  test.each([
    ['spill', '=SORT(A2:A9)', 'excel'],
    ['error', '=SUM(A2:A9)', 'sheets'],
    ['hashes', '=B2-A2', 'excel'],
    ['circular', '=SUM(D1:D9)', 'excel'],
    ['text', '=SUM(A1:A9)', 'excel'],
  ])("%s can't pass on", (error, formula, program) => {
    expect(namesOf(error, formula, program)).not.toContain(COMES_FROM);
  });

  test('it asks about the cells of this formula', () => {
    const { check } = oneOf(COMES_FROM, 'value', '=D7+E8');
    expect(check).toContain('Does one of these cells show the same error?');
    expect(check).toContain('D7');
    expect(check).toContain('E8');
  });
});

const without = (names) => names.filter((name) => name !== COMES_FROM);

describe('R9: the most likely first', () => {
  test.each([
    [
      'na',
      LOOKUP,
      PROGRAMS,
      [
        "The value isn't in the list",
        COMES_FROM,
        'One is a number and the other is text',
        'There is a space too many',
        'The list moved when the formula was copied',
        "The value isn't in the first column or row of the range",
        'The value has a sign with a meaning',
      ],
    ],
    [
      'na',
      '=LOOKUP(A2,F2:F9,G2:G9)',
      PROGRAMS,
      [
        'It looks for a near match',
        COMES_FROM,
        'One is a number and the other is text',
        'There is a space too many',
        'The list moved when the formula was copied',
      ],
    ],
    [
      'ref',
      '=VLOOKUP(A2,F2:G9,3,FALSE)+INDIRECT(#REF!)',
      ['excel'],
      [
        'A cell, row, column or sheet was deleted',
        COMES_FROM,
        'The number of the column or row is larger than the range',
        'It was copied past the edge of the sheet',
        "INDIRECT makes an address that isn't there",
      ],
    ],
    [
      'ref',
      '=VLOOKUP(A2,F2:G9,3,FALSE)+INDIRECT(#REF!)',
      ['sheets'],
      [
        'A cell, row, column or sheet was deleted',
        COMES_FROM,
        'The number of the column or row is larger than the range',
        'It was copied past the edge of the sheet',
        "INDIRECT makes an address that isn't there",
        'The formula uses its own cell',
        'There is no room for the answers',
      ],
    ],
    [
      'value',
      '=A2+B2',
      PROGRAMS,
      [
        'A text is used as a number',
        COMES_FROM,
        'A date is text',
        'A cell only looks empty',
      ],
    ],
    [
      'div0',
      '=A2/AVERAGE(B2:B9)',
      PROGRAMS,
      [
        'The number you divide by is 0 or empty',
        COMES_FROM,
        'There is nothing to average',
      ],
    ],
    [
      'num',
      '=DATEDIF(A2,B2,"d")^LARGE(C2:C9,1)',
      PROGRAMS,
      [
        'The first date is after the last one',
        COMES_FROM,
        "The root or the power isn't possible",
        'It asks for more than there is',
        "The number is too large, or the date isn't possible",
      ],
    ],
    [
      'spill',
      '=SEQUENCE(A2)',
      ['excel'],
      [
        'Something is in the way',
        'The cell is in a table',
        'There are merged cells',
        "It doesn't fit on the sheet, or its size keeps changing",
      ],
    ],
    [
      'error',
      '=SUM(A2:A9)',
      ['sheets'],
      [
        "Something isn't closed, or a sign is missing",
        'The sign between the parts is the wrong one',
      ],
    ],
    [
      'hashes',
      '',
      PROGRAMS,
      ['The column is too narrow', 'A date or time is negative'],
    ],
    [
      'circular',
      '=SUM(D1:D9)',
      PROGRAMS,
      ['The formula uses its own cell', 'Two formulas use each other'],
    ],
    [
      'text',
      '=SUM(A1:A9)',
      PROGRAMS,
      [
        'The cell is set to Text',
        'There is a sign in front of =',
        'The sheet shows formulas',
      ],
    ],
  ])('%s and %s, in %j', (error, formula, programs, names) => {
    for (const program of programs)
      expect(namesOf(error, formula, program)).toEqual(names);
  });

  test.each(['=VLOOKUP(A2,$F$2:$H$9,3)', '=HLOOKUP(A2,$B$1:$H$3,3)'])(
    'a near match is the second when the last part is left out: %s',
    (formula) => {
      expect(without(namesOf('na', formula))).toEqual([
        "The value isn't in the list",
        'It looks for a near match',
        'One is a number and the other is text',
        'There is a space too many',
        "The value isn't in the first column or row of the range",
      ]);
    },
  );

  test('the same for MATCH', () => {
    expect(without(namesOf('na', '=MATCH(A2,$F$2:$F$9)'))).toEqual([
      "The value isn't in the list",
      'It looks for a near match',
      'One is a number and the other is text',
      'There is a space too many',
    ]);
  });

  test('a near match that is asked for has its place in the table', () => {
    expect(without(namesOf('na', '=VLOOKUP(A2,$F$2:$H$9,3,TRUE)'))).toEqual([
      "The value isn't in the list",
      'One is a number and the other is text',
      'There is a space too many',
      "The value isn't in the first column or row of the range",
      'It looks for a near match',
    ]);
  });

  test('#SPILL! starts with the whole column, when there is one', () => {
    expect(namesOf('spill', '=VLOOKUP(A:A,F2:H9,3,FALSE)').slice(0, 4)).toEqual(
      [
        'It uses a whole column',
        'Something is in the way',
        'The cell is in a table',
        'There are merged cells',
      ],
    );
  });

  test.each([
    [
      '=XLOOKUP(A2,F2:F9,Paid)',
      ['excel'],
      'The function is only in newer versions',
    ],
    [
      '=VLOKUP(A2,F2:H9,3,Paid)',
      PROGRAMS,
      "A function is misspelled, or isn't in this program",
    ],
    ['=IF(A2=\u201cPaid\u201d,1,0)', PROGRAMS, 'The quotes are curly'],
  ])('AC-13: #NAME? and %s', (formula, programs, name) => {
    for (const program of programs)
      expect(namesOf('name', formula, program)[0]).toBe(name);
  });
});

describe('the words are about this formula', () => {
  test('AC-9: the first cause names the cell and the range', () => {
    const formula = '=VLOOKUP(D7,Stock!$B$3:$E$40,2,FALSE)';
    const [first] = find('na', formula);
    expect(first.name).toBe("The value isn't in the list");
    expect(wordsOf(first)).toContain('D7');
    expect(wordsOf(first)).toContain('Stock!$B$3:$E$40');
  });

  test.each([
    ['na', '=A2+B2'],
    ['na', '=IFS(A2>9,"high",A2>5,"low")'],
    ['value', '=A2+B2'],
  ])('AC-10: nothing about a lookup for %s and %s', (error, formula) => {
    for (const program of PROGRAMS)
      expect(find(error, formula, program).map(wordsOf).join('\n')).not.toMatch(
        /lookup|\bMATCH\b|the list/i,
      );
  });

  test.each([
    [
      '=VLOOKUP(A2,F2:G9,3,FALSE)',
      'The range has 2 columns, and the formula asks for column 3.',
    ],
    [
      '=VLOOKUP(A2;F2:G9;3;FALSE)',
      'The range has 2 columns, and the formula asks for column 3.',
    ],
    [
      "=VLOOKUP(A2,'Price list'!$A:$C,12,FALSE)",
      'The range has 3 columns, and the formula asks for column 12.',
    ],
  ])('AC-11: %s says both numbers', (formula, words) => {
    for (const program of PROGRAMS)
      expect(
        oneOf(
          'The number of the column or row is larger than the range',
          'ref',
          formula,
          program,
        ).check,
      ).toContain(words);
  });

  test.each([
    // Rows 1 and 2.
    ['=HLOOKUP(A2,B1:H2,3,FALSE)', '2 rows', 'row 3'],
    // Rows 2 to 9.
    ['=INDEX(B2:C9,12,1)', '8 rows', 'row 12'],
    // Columns B and C.
    ['=INDEX(B2:C9,1,5)', '2 columns', 'column 5'],
  ])('AC-11: %s has %s, and asks for %s', (formula, size, asked) => {
    const { check } = oneOf(
      'The number of the column or row is larger than the range',
      'ref',
      formula,
    );
    expect(check).toContain(size);
    expect(check).toContain(asked);
  });

  // 2 to 10 is 9 rows, and 2 to 11 is 10.
  test.each([
    ['value', '=SUMIFS(C2:C10,A2:A11,"x")', 'C2:C10', 'A2:A11'],
    ['na', '=SUM(D2:D10*E2:E11)', 'D2:D10', 'E2:E11'],
  ])('AC-12: %s and %s name both ranges', (error, formula, one, other) => {
    const { check } = oneOf(
      "The ranges don't have the same size",
      error,
      formula,
    );
    expect(check).toContain(one);
    expect(check).toContain(other);
  });

  test.each([
    [
      'na',
      'One is a number and the other is text',
      '=VLOOKUP(D7,F2:H9,3,FALSE)',
      'check',
      '=ISNUMBER(D7)',
    ],
    [
      'na',
      'There is a space too many',
      '=VLOOKUP(D7,F2:H9,3,FALSE)',
      'check',
      '=LEN(D7)',
    ],
    ['value', 'A text is used as a number', '=D7*2', 'check', '=D7+0'],
    ['value', 'A date is text', '=EDATE(D7,1)', 'check', '=D7+0'],
    ['value', 'A cell only looks empty', '=D7*2', 'check', '=LEN(D7)'],
    [
      'value',
      'The number of the column is below 1, or the value is too long',
      '=MATCH(D7,F2:F9,0)',
      'check',
      '=LEN(D7)',
    ],
    [
      'name',
      "A function is misspelled, or isn't in this program",
      '=GETVAT(D7)',
      'check',
      'Is GETVAT the right name?',
    ],
    [
      'name',
      'A text has no quotes',
      '=IF(D7=Open,1,0)',
      'check',
      'Is Open a text?',
    ],
    ['name', 'A text has no quotes', '=IF(D7=Open,1,0)', 'fix', '"Open"'],
    [
      'name',
      'The name of a sheet has no quotes',
      '=Sales May!B7',
      'fix',
      "'Sales May'!B7",
    ],
    [
      'name',
      'The colon is missing in a range',
      '=SUM(B2B40)',
      'check',
      'Should it be B2:B40?',
    ],
    [
      'div0',
      'The number you divide by is 0 or empty',
      '=D7/E8',
      'check',
      'Look at E8.',
    ],
    [
      'div0',
      'The number you divide by is 0 or empty',
      '=D7/E8',
      'fix',
      '=IF(E8=0,"",D7/E8)',
    ],
    [
      'null',
      'There is a space in place of a comma or a colon',
      '=SUM(D3:D9 F3:F9)',
      'check',
      'Look at the space between D3:D9 and F3:F9.',
    ],
    [
      'spill',
      'It uses a whole column',
      '=VLOOKUP(E:E,G3:H9,2,FALSE)',
      'fix',
      '@E:E',
    ],
  ])('%s, "%s" for %s: the %s has %s', (error, name, formula, part, words) => {
    expect(oneOf(name, error, formula)[part]).toContain(words);
  });

  test('a known name that is close is named', () => {
    const name = "A function is misspelled, or isn't in this program";
    const close = wordsOf(oneOf(name, 'name', '=VLOKUP(D7,F2:H9,3,FALSE)'));
    expect(close).toContain('Did you mean');
    expect(close).toContain('VLOOKUP');
    expect(wordsOf(oneOf(name, 'name', '=GETVAT(D7)'))).not.toContain(
      'Did you mean',
    );
  });

  test.each([
    ['na', '=VLOOKUP(D7,Stock!B3:E40,2)'],
    ['na', '=SUM(D3:D9*E3:E10)'],
    ['ref', '=VLOOKUP(D7,F3:G9,3,FALSE)'],
    ['value', '=D7*E7'],
    ['value', '=EDATE(D7,1)'],
    ['name', '=GETVAT(D7,Open)'],
    ['div0', '=D7/E7'],
    ['div0', '=AVERAGE(D3:D9)'],
    ['num', '=SQRT(D7)'],
    ['null', '=SUM(D3:D9 F3:F9)'],
    ['circular', '=SUM(D3:D9)'],
  ])('the cells of the examples are not in %s for %s', (error, formula) => {
    for (const program of PROGRAMS)
      expect(find(error, formula, program).map(wordsOf).join('\n')).not.toMatch(
        /\b(?:A2|B2|Prices|Paid|MYTAX|A1:A9|C1:C9)\b/,
      );
  });

  test('a cause that fits more parts is there once, and names three', () => {
    const name = 'The number you divide by is 0 or empty';
    const formula = '=A1/B1+A2/C2+A3/D3+A4/E4';
    expect(
      namesOf('div0', formula).filter((found) => found === name),
    ).toHaveLength(1);
    const { check, parts } = oneOf(name, 'div0', formula);
    expect(parts).toHaveLength(3);
    for (const cell of ['B1', 'C2', 'D3']) expect(check).toContain(cell);
    expect(check).not.toContain('E4');
  });

  test('two parts are both named', () => {
    const { check, parts } = oneOf(
      'The number you divide by is 0 or empty',
      'div0',
      '=A1/B1+A2/C2',
    );
    expect(parts).toHaveLength(2);
    expect(check).toContain('B1');
    expect(check).toContain('C2');
  });
});

describe('R9: a menu is of the chosen program', () => {
  test.each([
    [
      'name',
      'The function is only in newer versions',
      '=TEXTSPLIT(A2,",")',
      'File, then Account',
      null,
    ],
    [
      'name',
      'A named range was deleted or is misspelled',
      '=SUM(Sales)',
      'Name Manager',
      'Named ranges',
    ],
    [
      'circular',
      'Two formulas use each other',
      '=SUM(D1:D9)',
      'Error Checking',
      'point at the cell',
    ],
    ['text', 'The cell is set to Text', '=SUM(A1:A9)', 'General', 'Automatic'],
    [
      'text',
      'The sheet shows formulas',
      '=SUM(A1:A9)',
      'Show Formulas',
      'View, Show, Formulas',
    ],
  ])('%s, "%s"', (error, name, formula, excel, sheets) => {
    const [inExcel, inSheets] = PROGRAMS.map((program) =>
      wordsOf(oneOf(name, error, formula, program)),
    );
    expect(inExcel).toContain(excel);
    expect(inSheets).not.toContain(excel);
    if (sheets) {
      expect(inSheets.toLowerCase()).toContain(sheets.toLowerCase());
      expect(inExcel.toLowerCase()).not.toContain(sheets.toLowerCase());
    }
  });
});

describe('AC-14: a circular reference and "In cell"', () => {
  const NAME = 'The formula uses its own cell';
  // The text without the range and the cell in it.
  const said = (formula, range, cell) =>
    oneOf(NAME, 'circular', formula, 'excel', cell)
      .check.replaceAll(range, 'RANGE')
      .replaceAll(cell || 'nothing', 'CELL');
  const inside = said('=SUM(D1:D10)', 'D1:D10', 'D5');
  const outside = said('=SUM(D1:D10)', 'D1:D10', 'E5');
  const unknown = said('=SUM(D1:D10)', 'D1:D10', '');

  test('it says something else inside, outside and without a cell', () => {
    expect(new Set([inside, outside, unknown]).size).toBe(3);
    expect(inside).toContain('CELL');
    expect(outside).toContain('CELL');
  });

  test.each([
    ['the first cell', 'D1:D10', 'D1'],
    ['the last cell', 'D1:D10', 'D10'],
    ['a range with $', '$D$1:$D$10', 'D10'],
    ['more columns', 'B2:F20', 'D10'],
    ['a whole column', 'D:D', 'D10'],
    ['whole rows', '9:11', 'D10'],
  ])('inside: %s', (_, range, cell) => {
    const formula = `=SUM(${range})`;
    expect(said(formula, range, cell)).toBe(inside);
    expect(oneOf(NAME, 'circular', formula, 'excel', cell).parts).toContain(
      range,
    );
  });

  test.each([
    ['one row below', 'D1:D9', 'D10'],
    ['one row above', 'D11:D20', 'D10'],
    ['one column to the right', 'A1:C20', 'D10'],
    ['another whole column', 'E:E', 'D10'],
  ])('outside: %s', (_, range, cell) => {
    expect(said(`=SUM(${range})`, range, cell)).toBe(outside);
  });
});

const seenIn = PROGRAMS.flatMap((program) =>
  SEEN.filter(([, , , programs]) => programs.includes(program)).map(
    ([error]) => [error, program],
  ),
);

describe("AC-15: a formula that can't be read", () => {
  test.each(seenIn)('%s in %s still has causes', (error, program) => {
    expect(find(error, '=VLOOKUP(A2,F2:H9,3', program)).not.toEqual([]);
  });

  test('a lookup is still seen', () => {
    expect(namesOf('na', '=VLOOKUP(A2,F2:H9,3')).toContain(
      "The value isn't in the list",
    );
  });

  test.each([
    ['name', 'excel'],
    ['name', 'sheets'],
    ['error', 'sheets'],
    ['text', 'excel'],
    ['text', 'sheets'],
  ])('R8: %s in %s starts with where it stops', (error, program) => {
    // "=SUM" is four characters, so the parenthesis is the fifth.
    expect(wordsOf(find(error, '=SUM(A1:A3', program)[0])).toContain(
      'character 5',
    );
  });
});

describe('without a formula there is only something for #####', () => {
  test.each(seenIn.filter(([error]) => error !== 'hashes'))(
    '%s in %s has no causes',
    (error, program) => {
      expect(find(error, '', program)).toEqual([]);
      expect(find(error, '  \n ', program)).toEqual([]);
    },
  );
});

// Every formula of the cases, and odd ones, with every error of every program.
const ODD = [
  'hello',
  '=',
  "'=A2+1",
  '  =A2/B2  ',
  '=VLOOKUP(\n  A2,\r\n\tF2:H9,\r\n  3)',
  '="\u{1F600} caf\u00e9"&A2/B2+C2/D2',
  '="e\u0301"&VLOOKUP(A2,Caf\u00e9!A2:C9,3)',
  '-A2/B2',
  '+A2/B2',
  '@A2',
  '=A2/A2+A2/A2',
  '=SUM(A2:A9',
  '=\u{1F600}',
  '\u201c',
  `=${'a'.repeat(8191)}`,
];
const EVERY = [
  ...new Set([...CASES.flatMap((one) => [...one.shown, ...one.never]), ...ODD]),
];
const everyCause = seenIn.flatMap(([error, program]) =>
  EVERY.map((formula) => ({
    error,
    program,
    formula,
    causes: find(error, formula, program),
  })),
);

describe('for every formula in these tests', () => {
  test('a cause is there once, and has something to check and to do', () => {
    for (const { causes, formula } of everyCause) {
      const names = causes.map(({ name }) => name);
      expect(names, formula).toEqual([...new Set(names)]);
      for (const cause of causes) {
        expect(cause.check.trim(), cause.name).not.toBe('');
        // The spec doesn't say what to do about a cell that it comes from.
        if (cause.name !== COMES_FROM)
          expect(cause.fix.trim(), cause.name).not.toBe('');
        expect(wordsOf(cause)).not.toMatch(/undefined|\bNaN\b|\u2014/);
      }
    }
  });

  // What formula-checker proved to be missing after the table was approved. These wait for
  // approval to get their own rows in the spec.
  const PROVEN = [
    ['ref', 'OFFSET goes past the edge of the sheet'],
    ['value', 'The function takes one cell, and gets a range'],
    ['value', 'It is a real date already'],
    ['value', 'The text to look for is too long'],
  ];
  test('a cause is of the table, for this error', () => {
    const readable = everyCause.filter(
      ({ formula, program }) => !readFormula(formula, { program }).problem,
    );
    expect(readable.length).toBeGreaterThan(1000);
    for (const { error, causes, formula } of readable) {
      const own = [...table, ...PROVEN].filter(([code]) => code === error);
      for (const { name } of causes)
        expect([COMES_FROM, ...own.map(([, one]) => one)], formula).toContain(
          name,
        );
    }
  });

  test('an id is short, is of one cause, and stays the same', () => {
    const nameOf = new Map();
    for (const { causes, error, formula, program } of everyCause) {
      const ids = causes.map(({ id }) => id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(find(error, formula, program).map(({ id }) => id)).toEqual(ids);
      for (const { id, name } of causes) {
        expect(id).not.toBe('');
        expect(id.length).toBeLessThanOrEqual(40);
        if (!nameOf.has(id)) nameOf.set(id, name);
        expect(name).toBe(nameOf.get(id));
      }
    }
  });

  test('AC-20: IFERROR and IFNA are only there when the formula has them', () => {
    const others = everyCause.filter(
      ({ formula }) => !/IFERROR|IFNA/i.test(formula),
    );
    expect(others.length).toBeGreaterThan(1000);
    for (const { causes } of others)
      expect(causes.map(wordsOf).join('\n')).not.toMatch(/IFERROR|IFNA/i);
  });

  test('R8: up to three parts, each marked where it is in the text', () => {
    for (const { causes, formula } of everyCause) {
      for (const { name, parts, marks } of causes) {
        const about = `${name}: ${formula}`;
        const marked = marks.map(({ from, to }) => formula.slice(from, to));
        expect(parts.length, about).toBeLessThanOrEqual(3);
        expect(parts, about).not.toContain('');
        expect(new Set(marked), about).toEqual(new Set(parts));
      }
    }
  });
});

test('R8: the parts that a cause is about are marked, also behind spaces', () => {
  const formula = '  = A2 /\n B2';
  const { marks } = oneOf(
    'The number you divide by is 0 or empty',
    'div0',
    formula,
  );
  expect(marks.length).toBeGreaterThan(0);
  const at = formula.indexOf('B2');
  expect(marks.some(({ from, to }) => from <= at && at + 2 <= to)).toBe(true);
});

import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { explain } from './explain.js';
import { findTraps, movesIfCopied, TRAPS } from './traps.js';

const EXCEL = { program: 'excel', version: '365', copied: 'no' };
const SHEETS = { ...EXCEL, program: 'sheets' };
const VERSIONS = ['2016', '2019', '2021', '2024', '365'];
const inVersion = (version) => ({ ...EXCEL, version });
const copied = (way, options = EXCEL) => ({ ...options, copied: way });

const IDS = [
  'near',
  'column',
  'hides',
  'moves',
  'never',
  'quotes',
  'always',
  'missing',
  'zero',
  'empty',
  'signs',
];

// What this trap is found on. Other traps do not count here.
const partsOf = (id, formula, options = EXCEL) =>
  findTraps(formula, options)
    .filter((one) => one.id === id)
    .map(({ part }) => part);
const idsOf = (formula, options = EXCEL) =>
  findTraps(formula, options).map(({ id }) => id);
const wordsOf = ({ name, why, check }) => [name, why, check].join('\n');

// The rows of the table in R12: [number, name, when, why, check].
const table = readFileSync(
  new URL('../../../specs/formula-explainer.md', import.meta.url),
  'utf8',
)
  .split('### R12.')[1]
  .split('### R13.')[0]
  .split('\n')
  .filter((line) => /^\| \d+ \|/.test(line))
  .map((line) =>
    line
      .slice(2, -2)
      .split(' | ')
      .map((cell) => cell.replaceAll('`', '').trim()),
  );

test('R12: there are 11 traps in the order of the table, and an unknown function', () => {
  expect(table).toHaveLength(11);
  expect(TRAPS.map(({ id }) => id)).toEqual([...IDS, 'unknown']);
});

test.each(table)('R12: trap %s is called "%s"', (nr, name, _, why, check) => {
  expect(TRAPS[nr - 1]).toMatchObject({ name, why, check });
});

test('AC-28: correct, right and safe are never said', () => {
  expect(
    TRAPS.map(wordsOf).join('\n').replaceAll('to the right', ''),
  ).not.toMatch(/\b(correct|correctly|right|safe|safely)\b/i);
});

// id: { flagged: [what, formula, parts, options], alone: [what, formula, options] }.
const CASES = {
  // Trap 1. AC-21.
  near: {
    flagged: [
      [
        'VLOOKUP without its last part',
        '=VLOOKUP(A2,F2:H9,3)',
        ['VLOOKUP(A2,F2:H9,3)'],
      ],
      [
        'VLOOKUP with TRUE',
        '=VLOOKUP(A2,F2:H9,3,TRUE)',
        ['VLOOKUP(A2,F2:H9,3,TRUE)'],
      ],
      [
        'VLOOKUP with 1, in small letters',
        '=vlookup(A2,F2:H9,3,1)',
        ['vlookup(A2,F2:H9,3,1)'],
      ],
      [
        'HLOOKUP without its last part',
        '=HLOOKUP(A2,B1:H3,3)',
        ['HLOOKUP(A2,B1:H3,3)'],
      ],
      [
        'MATCH without its third part, in INDEX',
        '=INDEX(G2:G9,MATCH(A2,F2:F9))',
        ['MATCH(A2,F2:F9)'],
      ],
      ['MATCH with 1', '=MATCH(A2,F2:F9,1)', ['MATCH(A2,F2:F9,1)']],
      ['MATCH with -1', '=MATCH(A2,F2:F9,-1)', ['MATCH(A2,F2:F9,-1)']],
      [
        'XLOOKUP with match mode -1',
        '=XLOOKUP(A2,F2:F9,G2:G9,"none",-1)',
        ['XLOOKUP(A2,F2:F9,G2:G9,"none",-1)'],
      ],
      [
        'XLOOKUP with match mode 1',
        '=XLOOKUP(A2,F2:F9,G2:G9,"none",1)',
        ['XLOOKUP(A2,F2:F9,G2:G9,"none",1)'],
      ],
      [
        'XLOOKUP with search mode 2',
        '=XLOOKUP(A2,F2:F9,G2:G9,"none",0,2)',
        ['XLOOKUP(A2,F2:F9,G2:G9,"none",0,2)'],
      ],
      [
        'XMATCH with match mode -1',
        '=XMATCH(A2,F2:F9,-1)',
        ['XMATCH(A2,F2:F9,-1)'],
      ],
      [
        'XMATCH with search mode -2',
        '=XMATCH(A2,F2:F9,0,-2)',
        ['XMATCH(A2,F2:F9,0,-2)'],
      ],
      ['LOOKUP', '=LOOKUP(A2,F2:F9,G2:G9)', ['LOOKUP(A2,F2:F9,G2:G9)']],
      [
        'with ; in Google Sheets',
        '=VLOOKUP(A2;F2:H9;3;TRUE)',
        ['VLOOKUP(A2;F2:H9;3;TRUE)'],
        SHEETS,
      ],
    ],
    alone: [
      ['VLOOKUP with FALSE', '=VLOOKUP(A2,F2:H9,3,FALSE)'],
      ['VLOOKUP with 0', '=VLOOKUP(A2,F2:H9,3,0)'],
      ['VLOOKUP with an empty last part', '=VLOOKUP(A2,F2:H9,3,)'],
      ['HLOOKUP with FALSE', '=HLOOKUP(A2,B1:H3,3,FALSE)'],
      ['MATCH with 0', '=MATCH(A2,F2:F9,0)'],
      ['MATCH with an empty last part', '=MATCH(A2,F2:F9,)'],
      ['XLOOKUP without a match mode', '=XLOOKUP(A2,F2:F9,G2:G9)'],
      ['XLOOKUP from the last one', '=XLOOKUP(A2,F2:F9,G2:G9,"none",0,-1)'],
      ['XMATCH without a match mode', '=XMATCH(A2,F2:F9)'],
      ['a text', '="VLOOKUP(A2,F2:H9,3)"'],
      ['with ;', '=VLOOKUP(A2;F2:H9;3;FALSE)', SHEETS],
    ],
  },
  // Trap 2.
  column: {
    flagged: [
      ['VLOOKUP', '=VLOOKUP(A2,F2:H9,3,FALSE)', ['VLOOKUP(A2,F2:H9,3,FALSE)']],
      [
        'HLOOKUP, by its row',
        '=HLOOKUP(A2,B1:H3,3,FALSE)',
        ['HLOOKUP(A2,B1:H3,3,FALSE)'],
      ],
      [
        'VLOOKUP in another function, in Google Sheets',
        '=IFNA(VLOOKUP(A2;F2:H9;2;FALSE);"none")',
        ['VLOOKUP(A2;F2:H9;2;FALSE)'],
        SHEETS,
      ],
    ],
    alone: [
      ['a column that is worked out', '=VLOOKUP(A2,F2:H9,COLUMN(C1),FALSE)'],
      [
        'a column that is looked up',
        '=VLOOKUP(A2,F2:H9,MATCH(B1,F1:H1,0),FALSE)',
      ],
      ['a column in a cell', '=VLOOKUP(A2,F2:H9,B1,FALSE)'],
      ['INDEX with MATCH', '=INDEX(G2:G9,MATCH(A2,F2:F9,0))'],
      ['XLOOKUP', '=XLOOKUP(A2,F2:F9,G2:G9)'],
    ],
  },
  // Trap 3.
  hides: {
    flagged: [
      [
        'a lookup',
        '=IFERROR(VLOOKUP(A2,F2:H9,3,FALSE),"none")',
        ['IFERROR(VLOOKUP(A2,F2:H9,3,FALSE),"none")'],
      ],
      [
        'more than one calculation',
        '=IFERROR((A2+B2)/C2,0)',
        ['IFERROR((A2+B2)/C2,0)'],
      ],
      [
        'one calculation with a function in it',
        '=IFERROR(SUM(B2:B9)/C2,0)',
        ['IFERROR(SUM(B2:B9)/C2,0)'],
      ],
      [
        'one part in Google Sheets',
        '=1+IFERROR(SUM(B2:B9))',
        ['IFERROR(SUM(B2:B9))'],
        SHEETS,
      ],
    ],
    alone: [
      ['one division', '=IFERROR(A2/B2,0)'],
      ['one division that shows nothing', '=IFERROR(A2/B2,"")'],
      ['one division with ;', '=IFERROR(A2/B2;0)', SHEETS],
      ['a cell', '=IFERROR(A2,0)'],
      ['IFNA', '=IFNA(VLOOKUP(A2,F2:H9,3,FALSE),"none")'],
    ],
  },
  // Trap 4. AC-25.
  moves: {
    flagged: [
      [
        'a lookup that is copied down',
        '=VLOOKUP(A2,F2:H9,3,FALSE)',
        ['F2:H9'],
        copied('down'),
      ],
      [
        'with its sheet',
        '=VLOOKUP(A2,Prices!A2:B50,2,FALSE)',
        ['Prices!A2:B50'],
        copied('down'),
      ],
      [
        'only $ in front of the columns, down',
        '=COUNTIF($A2:$A9,"x")',
        ['$A2:$A9'],
        copied('down'),
      ],
      [
        'only $ in front of the rows, to the right',
        '=VLOOKUP($A2,F$2:H$9,3,FALSE)',
        ['F$2:H$9'],
        copied('right'),
      ],
      [
        'whole columns, to the right',
        '=VLOOKUP($A2,F:H,3,FALSE)',
        ['F:H'],
        copied('right'),
      ],
      [
        'both ranges of SUMIF, both ways',
        '=SUMIF(A2:A9,"x",C2:C9)',
        ['A2:A9', 'C2:C9'],
        copied('both'),
      ],
      ['RANK', '=RANK(B2,B2:B9)', ['B2:B9'], copied('down')],
      ['LARGE', '=LARGE(B2:B9,1)', ['B2:B9'], copied('down')],
      [
        'INDEX and MATCH',
        '=INDEX(G2:G9,MATCH(A2,F2:F9,0))',
        ['G2:G9', 'F2:F9'],
        copied('down'),
      ],
      [
        'the columns of a table, to the right',
        '=SUMIF(Sales[City],"Paris",Sales[Amount])',
        ['Sales[City]', 'Sales[Amount]'],
        copied('right'),
      ],
      [
        'in Google Sheets, with ;',
        '=COUNTIF(A2:A9;"x")',
        ['A2:A9'],
        copied('down', SHEETS),
      ],
    ],
    alone: [
      ['it is not copied', '=VLOOKUP(A2,F2:H9,3,FALSE)', copied('no')],
      ['nobody said yet', '=VLOOKUP(A2,F2:H9,3,FALSE)', copied('')],
      ['$ everywhere', '=VLOOKUP(A2,$F$2:$H$9,3,FALSE)', copied('both')],
      ['$ for the rows, down', '=VLOOKUP(A2,F$2:H$9,3,FALSE)', copied('down')],
      [
        '$ for the columns, to the right',
        '=VLOOKUP(A2,$F2:$H9,3,FALSE)',
        copied('right'),
      ],
      ['whole columns, down', '=VLOOKUP(A2,F:H,3,FALSE)', copied('down')],
      [
        'the columns of a table, down',
        '=SUMIF(Sales[City],"Paris",Sales[Amount])',
        copied('down'),
      ],
      ['a range that is made to grow', '=COUNTIF($A$2:A2,A2)', copied('down')],
      ['SUM', '=SUM(B2:D2)', copied('down')],
      ['one cell', '=VLOOKUP(A2,$F$2:$H$9,B2,FALSE)', copied('both')],
    ],
  },
  // Trap 5. AC-23.
  never: {
    flagged: [
      [
        'the example of the spec',
        '=IF(A1>50,"middle",IF(A1>90,"top","low"))',
        ['A1>90'],
      ],
      ['in IFS', '=IFS(A1>50,"middle",A1>90,"top")', ['A1>90']],
      ['smaller', '=IFS(A1<10,"low",A1<5,"lowest")', ['A1<5']],
      ['the same number', '=IFS(A1>=50,"a",A1>50,"b")', ['A1>50']],
      ['one value', '=IF(A1>50,"a",IF(A1=60,"b","c"))', ['A1=60']],
      ['under zero', '=IFS(A1>-5,"a",A1>-1,"b")', ['A1>-1']],
      ['a condition after TRUE', '=IFS(TRUE,"a",A1>5,"b")', ['A1>5']],
      [
        'by a condition further back',
        '=IF(A1>50,"a",IF(A1<10,"b",IF(A1>90,"c","d")))',
        ['A1>90'],
      ],
      [
        'two that can not both be true',
        '=IF(A1>50,IF(A1<20,"a","b"),"c")',
        ['A1<20'],
      ],
      ['a decimal comma', '=IFS(A1>0,5;"a";A1>0,9;"b")', ['A1>0,9'], SHEETS],
    ],
    alone: [
      ['the example of the spec', '=IF(A1>50,IF(A1>90,"top","middle"),"low")'],
      ['the strictest first', '=IFS(A1>90,"a",A1>50,"b",TRUE,"c")'],
      ['another cell', '=IF(A1>50,"a",IF(B1>90,"b","c"))'],
      ['one more value', '=IFS(A1>50,"a",A1>=50,"b")'],
      // 45 is in the second and 55 in the first, so only together they take all.
      [
        'two that only take everything together',
        '=IFS(A1>50,"a",A1<60,"b",A1>40,"c")',
      ],
      ['a decimal comma', '=IFS(A1>0,9;"a";A1>0,5;"b")', SHEETS],
    ],
  },
  // Trap 6.
  quotes: {
    flagged: [
      ['the answers of IF', '=IF(A1>1,"5","6")', ['"5"', '"6"']],
      ['compared with =', '=IF(A1="5",B1,C1)', ['"5"']],
      ['compared with >', '=A1>"100"', ['"100"']],
      ['an answer of IFS', '=IFS(A1>1,"5",TRUE,6)', ['"5"']],
      ['the cases of SWITCH', '=SWITCH(A2,"1","a","2","b")', ['"1"', '"2"']],
      ['instead of an error', '=IFERROR(A2/B2,"5")', ['"5"']],
      ['when nothing is found', '=XLOOKUP(A2,F2:F9,G2:G9,"5")', ['"5"']],
      ['15 digits', '=A1="123456789012345"', ['"123456789012345"']],
      ['with ;', '=IF(A1>1;"5";6)', ['"5"'], SHEETS],
    ],
    alone: [
      ['a number', '=IF(A1>1,5,6)'],
      ['a word', '=IF(A1="Paris","yes","no")'],
      ['nothing', '=IF(A1="","",B1)'],
      ['a zero in front', '=IF(A1="007",B1,C1)'],
      ['16 digits', '=A1="1234567890123456"'],
      ['compared with LEFT', '=LEFT(A2,1)="5"'],
      ['a condition of COUNTIF', '=COUNTIF(A2:A9,"5")'],
      ['a layout', '=TEXT(A2,"0")'],
    ],
  },
  // Trap 7.
  always: {
    flagged: [
      ['TODAY', '=A2-TODAY()', ['TODAY()']],
      ['NOW in Google Sheets', '=NOW()', ['NOW()'], SHEETS],
      ['RAND', '=RAND()*10', ['RAND()']],
      ['RANDBETWEEN', '=RANDBETWEEN(1,6)', ['RANDBETWEEN(1,6)']],
      ['OFFSET', '=SUM(OFFSET(A1,2,3))', ['OFFSET(A1,2,3)']],
      ['INDIRECT', '=INDIRECT("A"&B2)', ['INDIRECT("A"&B2)']],
    ],
    alone: [
      ['OFFSET in Google Sheets', '=SUM(OFFSET(A1,2,3))', SHEETS],
      ['INDIRECT in Google Sheets', '=INDIRECT("A"&B2)', SHEETS],
      ['a typed date', '=A2-DATE(2027,5,20)'],
      ['a text', '="TODAY()"'],
      ['a name', '=A2-today_date'],
    ],
  },
  // Trap 8, other than the versions, which have a table of their own.
  missing: {
    flagged: [
      [
        'a third value for CONCAT',
        '=CONCAT(A2,B2,C2)',
        ['CONCAT(A2,B2,C2)'],
        SHEETS,
      ],
      ['IFERROR with one part', '=IFERROR(B2/C2)', ['IFERROR(B2/C2)']],
      ['ROUND with one part', '=ROUND(B2)', ['ROUND(B2)']],
      [
        'four parts for FILTER',
        '=FILTER(A2:B9,C2:C9="x",D2:D9="y",E2:E9="z")',
        ['FILTER(A2:B9,C2:C9="x",D2:D9="y",E2:E9="z")'],
      ],
      ['a range without an end', '=SUM(A2:A)', ['A2:A']],
      ['what spilled', '=SUM(A1#)', ['A1#'], SHEETS],
      ['what spilled, in 2019', '=SUM(A1#)', ['A1#'], inVersion('2019')],
      ['this row of a table', '=Sales[@Amount]*2', ['Sales[@Amount]'], SHEETS],
    ],
    alone: [
      ['three values for CONCAT', '=CONCAT(A2,B2,C2)'],
      ['two values for CONCAT', '=CONCAT(A2,B2)', SHEETS],
      ['IFERROR with one part', '=IFERROR(B2/C2)', SHEETS],
      ['a range without an end', '=SUM(A2:A)', SHEETS],
      ['what spilled, in 2021', '=SUM(A1#)', inVersion('2021')],
      ['this row of a table', '=Sales[@Amount]*2', inVersion('2016')],
      ['a column of a table', '=SUM(Sales[Amount])', SHEETS],
      ['a function that nobody knows', '=MYTAX(A2)'],
    ],
  },
  // Trap 9.
  zero: {
    flagged: [
      ['a cell', '=A2/B2', ['B2']],
      ['a function', '=A2/SUM(B2:B9)', ['SUM(B2:B9)']],
      ['a name', '=A2/total', ['total']],
      ['a typed 0', '=A2/0', ['0']],
      ['MOD', '=MOD(A2,B2)', ['B2']],
      ['an IF about another cell', '=IF(C2=1,"",A2/B2)', ['B2']],
      ['IFNA', '=IFNA(A2/B2,0)', ['B2']],
      ['in Google Sheets, with ;', '=ROUND(A2/B2;0)', ['B2'], SHEETS],
    ],
    alone: [
      ['a typed number', '=A2/2'],
      ['a decimal comma', '=A2/0,5', SHEETS],
      ['MOD with a number', '=MOD(A2,3)'],
      ['IFERROR', '=IFERROR(A2/B2,0)'],
      ['an IF for that cell', '=IF(B2=0,"",A2/B2)'],
      ['the other way around', '=IF(B2<>0,A2/B2,"")'],
      [
        'an IF about the same words',
        '=IF(COUNT(B2:B9)=0,"",SUM(B2:B9)/COUNT(B2:B9))',
      ],
      ['a text', '="km/h"'],
    ],
  },
  // Trap 10.
  empty: {
    flagged: [
      ['=', '=IF(A2=0,"none","some")', ['A2=0']],
      ['<', '=IF(A2<0,"a","b")', ['A2<0']],
      ['<=', '=IF(A2<=0,"a","b")', ['A2<=0']],
      ['>=', '=IF(A2>=0,"a","b")', ['A2>=0']],
      ['a check of another cell', '=IF(B2="","",IF(A2=0,"a","b"))', ['A2=0']],
      ['a division by another cell', '=IF(B2=0,"",C2/D2)', ['B2=0']],
      ['with ;', '=IF(A2=0;"a";"b")', ['A2=0'], SHEETS],
    ],
    alone: [
      ['>', '=IF(A2>0,"a","b")'],
      ['another number', '=IF(A2=10,"a","b")'],
      ['a check around it', '=IF(A2="","",IF(A2=0,"a","b"))'],
      ['ISBLANK around it', '=IF(ISBLANK(A2),"",IF(A2=0,"a","b"))'],
      ['a check in the same AND', '=IF(AND(A2<>"",A2=0),"a","b")'],
      ['the advice of trap 9', '=IF(B2=0,"",A2/B2)'],
      ['a function', '=IF(SUM(A2:A9)=0,"a","b")'],
    ],
  },
  // Trap 11.
  signs: {
    flagged: [
      ['VLOOKUP', '=VLOOKUP("A*",F2:H9,3,FALSE)', ['"A*"']],
      ['HLOOKUP', '=HLOOKUP("A?",B1:H3,3,FALSE)', ['"A?"']],
      ['MATCH', '=MATCH("A?",F2:F9,0)', ['"A?"']],
      ['XLOOKUP', '=XLOOKUP("A*",F2:F9,G2:G9,"none",2)', ['"A*"']],
      ['XMATCH', '=XMATCH("A*",F2:F9,2)', ['"A*"']],
      ['COUNTIF', '=COUNTIF(A2:A9,"*x*")', ['"*x*"']],
      ['joined to a cell', '=COUNTIF(A2:A9,"*"&D2&"?")', ['"*"', '"?"']],
      ['COUNTIFS', '=COUNTIFS(A2:A9,"x*")', ['"x*"']],
      ['SUMIF', '=SUMIF(A2:A9,"x*",C2:C9)', ['"x*"']],
      ['SUMIFS', '=SUMIFS(C2:C9,A2:A9,"x*")', ['"x*"']],
      ['AVERAGEIF', '=AVERAGEIF(A2:A9,"x*",C2:C9)', ['"x*"']],
      ['AVERAGEIFS', '=AVERAGEIFS(C2:C9,A2:A9,"x*")', ['"x*"']],
      ['MINIFS', '=MINIFS(C2:C9,A2:A9,"x*")', ['"x*"']],
      ['MAXIFS', '=MAXIFS(C2:C9,A2:A9,"x*")', ['"x*"']],
      ['SEARCH', '=SEARCH("?",A2)', ['"?"']],
      ['with ;', '=COUNTIF(A2:A9;"x*")', ['"x*"'], SHEETS],
    ],
    alone: [
      ['SEARCH in Google Sheets', '=SEARCH("?",A2)', SHEETS],
      ['FIND', '=FIND("?",A2)'],
      ['SUBSTITUTE', '=SUBSTITUTE(A2,"*","x")'],
      ['~ in front', '=COUNTIF(A2:A9,"~*")'],
      ['XLOOKUP without match mode 2', '=XLOOKUP("A*",F2:F9,G2:G9)'],
      ['VLOOKUP with TRUE', '=VLOOKUP("A*",F2:H9,3,TRUE)'],
      ['MATCH with 1', '=MATCH("A*",F2:F9,1)'],
      ['no sign', '=COUNTIF(A2:A9,"Paris")'],
      ['compared with =', '=A2="*"'],
    ],
  },
};

test('AC-22: every trap has three formulas or more on both sides', () => {
  expect(Object.keys(CASES)).toEqual(IDS);
  for (const { flagged, alone } of Object.values(CASES)) {
    expect(flagged.length).toBeGreaterThanOrEqual(3);
    expect(alone.length).toBeGreaterThanOrEqual(3);
  }
});

describe.each(Object.entries(CASES))('%s', (id, { flagged, alone }) => {
  test.each(flagged)('is found: %s, in %s', (_, formula, parts, options) => {
    expect(partsOf(id, formula, options)).toEqual(parts);
    // Each has its place and its words.
    for (const one of findTraps(formula, options)) {
      expect(formula.slice(one.from, one.to)).toBe(one.part);
      expect([one.name, one.why, one.check]).not.toContain('');
    }
  });

  test.each(alone)('is left alone: %s, in %s', (_, formula, options) => {
    // It can be read, so that is not why nothing is found.
    expect(explain(formula, options).problem).toBeNull();
    expect(partsOf(id, formula, options)).toEqual([]);
  });
});

test('the words say row for HLOOKUP, and column for VLOOKUP', () => {
  const nameOf = (formula) =>
    findTraps(formula, EXCEL).find(({ id }) => id === 'column').name;
  expect(nameOf('=VLOOKUP(A2,F2:H9,3,FALSE)')).toBe(
    'The column number is typed in',
  );
  expect(nameOf('=HLOOKUP(A2,B1:H3,3,FALSE)')).toMatch(/row number/i);
});

// The versions of Excel that don't have it, and whether Google Sheets doesn't.
const OLD = ['2016'];
const BEFORE_2021 = ['2016', '2019'];
const BEFORE_2024 = ['2016', '2019', '2021'];
const BEFORE_365 = ['2016', '2019', '2021', '2024'];

describe('AC-24: a function that is not in the program', () => {
  test.each([
    ['AGGREGATE', '=AGGREGATE(14,6,B2:B9,2)', [], true],
    ['RANK.EQ', '=RANK.EQ(B2,$B$2:$B$9)', [], false],
    ['STDEV.S', '=STDEV.S(B2:B9)', [], false],
    ['PERCENTILE.INC', '=PERCENTILE.INC(B2:B9,0.9)', [], false],
    ['XOR', '=XOR(A2>1,B2>1)', [], false],
    ['IFNA', '=IFNA(A2,0)', [], false],
    ['ISOWEEKNUM', '=ISOWEEKNUM(A2)', [], false],
    ['DAYS', '=DAYS(B2,A2)', [], false],
    ['NUMBERVALUE', '=NUMBERVALUE(A2,",",".")', [], true],
    ['IFS', '=IFS(A2>1,"a",TRUE,"b")', OLD, false],
    ['SWITCH', '=SWITCH(A2,1,"a","b")', OLD, false],
    ['MINIFS', '=MINIFS(C2:C9,A2:A9,"x")', OLD, false],
    ['MAXIFS', '=MAXIFS(C2:C9,A2:A9,"x")', OLD, false],
    ['TEXTJOIN', '=TEXTJOIN(",",TRUE,A2:A9)', OLD, false],
    ['CONCAT', '=CONCAT(A2,B2)', OLD, false],
    ['XLOOKUP', '=XLOOKUP(A2,F2:F9,G2:G9)', BEFORE_2021, false],
    ['XMATCH', '=XMATCH(A2,F2:F9)', BEFORE_2021, false],
    ['FILTER', '=FILTER(A2:B9,C2:C9="x")', BEFORE_2021, false],
    ['SORT', '=SORT(A2:B9,2,1)', BEFORE_2021, false],
    ['SORTBY', '=SORTBY(A2:B9,B2:B9)', BEFORE_2021, true],
    ['UNIQUE', '=UNIQUE(A2:A9)', BEFORE_2021, false],
    ['SEQUENCE', '=SEQUENCE(5)', BEFORE_2021, false],
    ['LET', '=LET(total,A2,total*2)', BEFORE_2021, false],
    ['LAMBDA', '=LAMBDA(x,x*2)(A2)', BEFORE_2024, false],
    ['TEXTBEFORE', '=TEXTBEFORE(A2,"-")', BEFORE_2024, true],
    ['TEXTAFTER', '=TEXTAFTER(A2,"-")', BEFORE_2024, true],
    ['TEXTSPLIT', '=TEXTSPLIT(A2,"-")', BEFORE_2024, true],
    ['REGEXEXTRACT', '=REGEXEXTRACT(A2,"[0-9]+")', BEFORE_365, false],
    ['REGEXREPLACE', '=REGEXREPLACE(A2,"[0-9]+","x")', BEFORE_365, false],
    ['REGEXMATCH', '=REGEXMATCH(A2,"[0-9]+")', VERSIONS, false],
    ['SPLIT', '=SPLIT(A2,"-")', VERSIONS, false],
    ['COUNTUNIQUE', '=COUNTUNIQUE(A2:A9)', VERSIONS, false],
    ['ARRAYFORMULA', '=ARRAYFORMULA(A2:A9*2)', VERSIONS, false],
    ['QUERY', '=QUERY(A2:C9,"select A")', VERSIONS, false],
    ['IMPORTRANGE', '=IMPORTRANGE("abc","Data!A1:B9")', VERSIONS, false],
    // Not in the table, so in every version.
    ['VLOOKUP', '=VLOOKUP(A2,F2:H9,3,FALSE)', [], false],
    ['SUMIFS', '=SUMIFS(C2:C9,A2:A9,"x")', [], false],
  ])('%s: %s', (_, formula, versions, isNotInSheets) => {
    const isMissing = (options) => partsOf('missing', formula, options).length;
    expect(VERSIONS.filter((version) => isMissing(inVersion(version)))).toEqual(
      versions,
    );
    expect(isMissing(SHEETS)).toBe(isNotInSheets ? 1 : 0);
  });

  test('Google Sheets has no versions', () => {
    const options = { ...SHEETS, version: '2016' };
    expect(partsOf('missing', '=XLOOKUP(A2,F2:F9,G2:G9)', options)).toEqual([]);
  });
});

describe('R10: a function that nobody knows', () => {
  test.each([
    ['MYTAX', '=MYTAX(A2)'],
    ['VLOKUP', '=IFNA(VLOKUP(A2,F2:H9,3,FALSE),0)'],
    ['SVERWEIS', '=SVERWEIS(A2;B:C;2;0)'],
  ])('%s is found in %s', (name, formula) => {
    const [found, ...others] = findTraps(formula, EXCEL).filter(
      ({ id }) => id === 'unknown',
    );
    expect(others).toEqual([]);
    expect(found.part.startsWith(name)).toBe(true);
    expect(found.from).toBe(formula.indexOf(name));
    expect(wordsOf(found)).toContain(
      'Look it up in the help of your program. It can also be a function that someone made for this file.',
    );
  });

  test.each([
    ['a known one', '=SUM(A1:A3)'],
    ['a name of LET', '=LET(f,LAMBDA(x,x*2),f(A1))'],
    ['a text', '="MYTAX(A2)"'],
    ['one that another program has', '=TEXTSPLIT(A2,"-")', SHEETS],
  ])('%s is left alone: %s', (_, formula, options) => {
    expect(partsOf('unknown', formula, options)).toEqual([]);
  });
});

describe('the order', () => {
  test('is that of the formula, and for one place that of the table', () => {
    // IFERROR, then twice VLOOKUP, then its range, and TODAY at the end.
    expect(
      idsOf('=IFERROR(VLOOKUP(A2,F2:H9,3),0)-TODAY()', copied('down')),
    ).toEqual(['hides', 'near', 'column', 'moves', 'always']);
  });

  test('puts an unknown function in its place', () => {
    expect(idsOf('=TODAY()+MYTAX(NOW())')).toEqual([
      'always',
      'unknown',
      'always',
    ]);
  });
});

test.each([
  ['a function twice', '=TODAY()-A1+TODAY()', ['always']],
  [
    'two traps on a function that is there twice',
    '=VLOOKUP(A2,F2:H9,3)*VLOOKUP(A2,F2:H9,3)',
    ['near', 'column'],
  ],
  ['other words', '=NOW()-TODAY()', ['always', 'always']],
])('R12: the same words count once: %s', (_, formula, ids) => {
  expect(idsOf(formula)).toEqual(ids);
});

test.each([
  ['a parenthesis that is open', '=VLOOKUP(A2,F2:H9,3'],
  ['a quote that is open', '=TODAY()&"x'],
  ['nothing', ''],
])('AC-10: nothing is found with %s', (_, formula) => {
  expect(findTraps(formula, EXCEL)).toEqual([]);
});

// The list doesn't say whether it is the words or a place, so both will do.
const rangeOf = (formula, options) => {
  const range = movesIfCopied(formula, options);
  if (range === null || typeof range === 'string') return range;
  return formula.slice(range.from, range.to);
};

test.each([
  ['the first one', '=SUMIF(A2:A9,"x",C2:C9)', 'A2:A9'],
  ['only down', '=COUNTIF($A2:$A9,"x")', '$A2:$A9'],
  ['only to the right', '=COUNTIF(A$2:A$9,"x")', 'A$2:A$9'],
  ['a whole column', '=COUNTIF(A:A,"x")', 'A:A'],
  ['a column of a table', '=COUNTIF(Sales[City],"x")', 'Sales[City]'],
  ['the first that moves', '=SUMIF($A$2:$A$9,"x",C2:C9)', 'C2:C9'],
  ['$ everywhere', '=COUNTIF($A$2:$A$9,"x")', null],
  ['a range that grows', '=COUNTIF($A$2:A2,A2)', null],
  ['SUM', '=SUM(B2:D2)', null],
  ['no range', '=A1*2', null],
])('R1: the range that would move: %s', (_, formula, range) => {
  expect(rangeOf(formula, { program: 'excel', version: '365' })).toBe(range);
});

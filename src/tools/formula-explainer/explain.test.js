import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { explain } from './explain.js';

const SHEETS = { program: 'sheets' };

const namesOf = (text, options) =>
  explain(text, options).steps.map(({ name }) => name);
// The step of the function around everything, which comes last.
const lastOf = (text, options) => explain(text, options).steps.at(-1);
const partsOf = (text, options) =>
  explain(text, options).steps.map(({ from, to }) => text.slice(from, to));
// The spec writes a step with a space behind its commas, and without.
const tight = (written) => written.replace(/\s+/g, '');
const wordsOf = ({ sentence, steps }) =>
  [sentence, ...steps.map(({ says }) => says)].join('\n');

function expectWords(says, words) {
  for (const one of words) {
    if (typeof one === 'string') expect(says).toContain(one);
    else expect(says).toMatch(one);
  }
}

const ADDS = /\badd|\bsum\b|total/i;
const UP = /ascending|smallest|lowest|A to Z/i;
const DOWN = /descending|largest|highest|Z to A/i;
const EXACT = /exact/i;
const NEAREST = /nearest smaller/i;

// A formula for every function of R9, and what its step has to say: its parts, and
// the words for what it does.
const EVERY = [
  // Adding and rounding.
  ['SUM', '=SUM(B2:B9)', ['B2:B9', ADDS]],
  ['SUMIF', '=SUMIF(A2:A9,"Paris",C2:C9)', ['A2:A9', '"Paris"', 'C2:C9', ADDS]],
  [
    'SUMIFS',
    '=SUMIFS(C2:C9,A2:A9,"Paris",B2:B9,">5")',
    ['C2:C9', 'A2:A9', '"Paris"', 'B2:B9', '5', ADDS],
  ],
  [
    'SUMPRODUCT',
    '=SUMPRODUCT(B2:B9,C2:C9)',
    ['B2:B9', 'C2:C9', /multipl|times/i, ADDS],
  ],
  ['SUBTOTAL', '=SUBTOTAL(9,B2:B9)', ['B2:B9', ADDS, /hidden/i]],
  // 14 is LARGE, and 6 leaves out errors.
  [
    'AGGREGATE',
    '=AGGREGATE(14,6,B2:B9,2)',
    ['B2:B9', '2', /largest|highest|LARGE/, /error/i],
  ],
  ['PRODUCT', '=PRODUCT(B2:B9)', ['B2:B9', /multipl/i]],
  ['ROUND', '=ROUND(B2,2)', ['B2', /round/i, /decimal/i]],
  ['ROUNDUP', '=ROUNDUP(B2,2)', ['B2', /\bup\b|away from/i, /decimal/i]],
  ['ROUNDDOWN', '=ROUNDDOWN(B2,2)', ['B2', /down|toward/i, /decimal/i]],
  ['MROUND', '=MROUND(B2,5)', ['B2', '5', /multiple|nearest|closest/i]],
  ['INT', '=INT(B2)', ['B2', /down/i, /whole/i]],
  ['TRUNC', '=TRUNC(B2,1)', ['B2', '1', /decimal/i]],
  ['MOD', '=MOD(A2,3)', ['A2', '3', /left|remain|rest/i]],
  ['ABS', '=ABS(B2)', ['B2', /minus|negative|sign|absolute/i]],
  ['CEILING', '=CEILING(B2,5)', ['B2', '5', /\bup\b/i]],
  ['FLOOR', '=FLOOR(B2,5)', ['B2', '5', /down/i]],
  ['SQRT', '=SQRT(B2)', ['B2', /square root/i]],
  ['POWER', '=POWER(B2,3)', ['B2', '3', /power|itself/i]],
  ['RAND', '=RAND()', [/random/i, /0|zero/i, /1|one/i]],
  ['RANDBETWEEN', '=RANDBETWEEN(1,6)', ['1', '6', /random/i]],
  // Counting and averages.
  ['COUNT', '=COUNT(B2:B9)', ['B2:B9', /number/i]],
  ['COUNTA', '=COUNTA(B2:B9)', ['B2:B9', /empty|filled|something/i]],
  ['COUNTBLANK', '=COUNTBLANK(B2:B9)', ['B2:B9', /empty/i]],
  ['COUNTIF', '=COUNTIF(A2:A9,"Paris")', ['A2:A9', '"Paris"', /count|many/i]],
  [
    'COUNTIFS',
    '=COUNTIFS(A2:A9,"Paris",B2:B9,">5")',
    ['A2:A9', '"Paris"', 'B2:B9', '5', /count|many/i],
  ],
  ['AVERAGE', '=AVERAGE(B2:B9)', ['B2:B9', /average/i]],
  [
    'AVERAGEIF',
    '=AVERAGEIF(A2:A9,"Paris",C2:C9)',
    ['A2:A9', '"Paris"', 'C2:C9', /average/i],
  ],
  [
    'AVERAGEIFS',
    '=AVERAGEIFS(C2:C9,A2:A9,"Paris",B2:B9,">5")',
    ['C2:C9', 'A2:A9', '"Paris"', 'B2:B9', '5', /average/i],
  ],
  ['MIN', '=MIN(B2:B9)', ['B2:B9', /smallest|lowest/i]],
  ['MAX', '=MAX(B2:B9)', ['B2:B9', /largest|highest/i]],
  [
    'MINIFS',
    '=MINIFS(C2:C9,A2:A9,"Paris")',
    ['C2:C9', 'A2:A9', '"Paris"', /smallest|lowest/i],
  ],
  [
    'MAXIFS',
    '=MAXIFS(C2:C9,A2:A9,"Paris")',
    ['C2:C9', 'A2:A9', '"Paris"', /largest|highest/i],
  ],
  ['MEDIAN', '=MEDIAN(B2:B9)', ['B2:B9', /middle|median/i]],
  ['LARGE', '=LARGE(B2:B9,2)', ['B2:B9', /2|second/i, /largest|highest/i]],
  ['SMALL', '=SMALL(B2:B9,2)', ['B2:B9', /2|second/i, /smallest|lowest/i]],
  [
    'RANK',
    '=RANK(B2,$B$2:$B$9,1)',
    ['B2', '$B$2:$B$9', /rank|place|position/i],
  ],
  [
    'RANK.EQ',
    '=RANK.EQ(B2,$B$2:$B$9,1)',
    ['B2', '$B$2:$B$9', /rank|place|position/i],
  ],
  [
    'STDEV.S',
    '=STDEV.S(B2:B9)',
    ['B2:B9', /standard deviation|spread|far|apart/i],
  ],
  ['PERCENTILE.INC', '=PERCENTILE.INC(B2:B9,0.9)', ['B2:B9', /0\.9|90/]],
  [
    'COUNTUNIQUE',
    '=COUNTUNIQUE(A2:A9)',
    ['A2:A9', /different|unique|distinct/i],
    SHEETS,
  ],
  // Choosing.
  ['IF', '=IF(A2="","none",B2)', ['step 1', '"none"', 'B2']],
  [
    'IFS',
    '=IFS(A2>90,"top",A2>50,"middle")',
    ['step 1', '"top"', 'step 2', '"middle"', '#N/A'],
  ],
  [
    'SWITCH',
    '=SWITCH(A2,1,"one",2,"two","other")',
    ['A2', '"one"', '"two"', '"other"'],
  ],
  [
    'AND',
    '=AND(A2>1,B2>1)',
    ['step 1', 'step 2', 'TRUE', /both|all|every|each/i],
  ],
  ['OR', '=OR(A2>1,B2>1)', ['step 1', 'step 2', 'TRUE', /one|either|any/i]],
  ['NOT', '=NOT(A2>1)', ['step 1', /TRUE|opposite|around/]],
  [
    'XOR',
    '=XOR(A2>1,B2>1)',
    ['step 1', 'step 2', 'TRUE', /odd|only one|exactly one|not both/i],
  ],
  ['IFERROR', '=IFERROR(B2/C2,0)', ['step 1', '0', /error/i]],
  [
    'IFNA',
    '=IFNA(VLOOKUP(A2,F2:H9,3,FALSE),"none")',
    ['step 1', '"none"', '#N/A'],
  ],
  ['LET', '=LET(total,SUM(A1:A3),total*2)', ['total']],
  ['CHOOSE', '=CHOOSE(A2,"a","b","c")', ['A2', '"a"', '"b"', '"c"']],
  // Looking up.
  [
    'VLOOKUP',
    '=VLOOKUP(A2,F2:H9,3,FALSE)',
    ['A2', 'F2:H9', 'column 3', '#N/A', EXACT],
  ],
  [
    'HLOOKUP',
    '=HLOOKUP(A2,B1:H3,3,FALSE)',
    ['A2', 'B1:H3', 'row 3', '#N/A', EXACT],
  ],
  [
    'XLOOKUP',
    '=XLOOKUP(A2,F2:F9,G2:G9,"none")',
    ['A2', 'F2:F9', 'G2:G9', '"none"', EXACT],
  ],
  [
    'LOOKUP',
    '=LOOKUP(A2,F2:F9,G2:G9)',
    ['A2', 'F2:F9', 'G2:G9', /nearest|smaller/i],
  ],
  ['INDEX', '=INDEX(B2:D9,2,3)', ['B2:D9', /row 2/i, /column 3/i]],
  [
    'MATCH',
    '=MATCH(A2,F2:F9,0)',
    ['A2', 'F2:F9', '#N/A', EXACT, /place|position|number/i],
  ],
  [
    'XMATCH',
    '=XMATCH(A2,F2:F9)',
    ['A2', 'F2:F9', '#N/A', EXACT, /place|position|number/i],
  ],
  ['OFFSET', '=OFFSET(A1,2,3)', ['A1', '2', '3', /row|down/i, /column|right/i]],
  ['INDIRECT', '=INDIRECT(A2)', ['A2', /address|reference|text/i]],
  ['ROW', '=ROW(A5)', ['A5', /row/i]],
  ['ROWS', '=ROWS(A2:A9)', ['A2:A9', /rows/i]],
  ['COLUMN', '=COLUMN(C1)', ['C1', /column/i]],
  ['COLUMNS', '=COLUMNS(A2:D2)', ['A2:D2', /columns/i]],
  ['FILTER', '=FILTER(A2:B9,C2:C9="x","none")', ['A2:B9', 'step 1', '"none"']],
  ['SORT', '=SORT(A2:B9,2,-1)', ['A2:B9', /column 2|second column/i, DOWN]],
  ['SORTBY', '=SORTBY(A2:B9,B2:B9,-1)', ['A2:B9', 'B2:B9', DOWN]],
  ['UNIQUE', '=UNIQUE(A2:A9)', ['A2:A9', /once|unique|different/i]],
  ['SEQUENCE', '=SEQUENCE(5)', [/5|five/, /1|one/]],
  ['TRANSPOSE', '=TRANSPOSE(A2:B9)', ['A2:B9', /row/i, /column/i]],
  // Text.
  ['LEFT', '=LEFT(A2,3)', ['A2', '3', /first|start|left/i]],
  ['RIGHT', '=RIGHT(A2,3)', ['A2', '3', /last|end/i]],
  ['MID', '=MID(A2,2,5)', ['A2', '2', '5']],
  ['LEN', '=LEN(A2)', ['A2', /how many|number of|long|count|length/i]],
  ['TRIM', '=TRIM(A2)', ['A2', /space/i]],
  ['CLEAN', '=CLEAN(A2)', ['A2', /print|line break|see/i]],
  ['UPPER', '=UPPER(A2)', ['A2', /capital|upper/i]],
  ['LOWER', '=LOWER(A2)', ['A2', /small|lower/i]],
  ['PROPER', '=PROPER(A2)', ['A2', /capital|upper/i, /word/i]],
  ['FIND', '=FIND("-",A2)', ['"-"', 'A2', '#VALUE!']],
  ['SEARCH', '=SEARCH("-",A2)', ['"-"', 'A2', '#VALUE!']],
  ['SUBSTITUTE', '=SUBSTITUTE(A2,"-","/")', ['A2', '"-"', '"/"']],
  ['REPLACE', '=REPLACE(A2,2,5,"x")', ['A2', '2', '5', '"x"']],
  ['CONCATENATE', '=CONCATENATE(A2,B2)', ['A2', 'B2']],
  ['CONCAT', '=CONCAT(A2,B2)', ['A2', 'B2']],
  ['TEXTJOIN', '=TEXTJOIN(", ",TRUE,A2:A9)', ['", "', 'A2:A9', /empty/i]],
  ['TEXT', '=TEXT(A2,"0.00")', ['A2', '"0.00"', /text/i]],
  ['VALUE', '=VALUE(A2)', ['A2', /number/i]],
  ['NUMBERVALUE', '=NUMBERVALUE(A2,",",".")', ['A2', /number/i, /decimal/i]],
  ['REPT', '=REPT("x",A2)', ['"x"', 'A2', /repeat|times/i]],
  ['EXACT', '=EXACT(A2,B2)', ['A2', 'B2', /capital|case/i]],
  ['CHAR', '=CHAR(10)', [/10|line break/i]],
  ['TEXTBEFORE', '=TEXTBEFORE(A2,"-")', ['A2', '"-"', /before|in front/i]],
  ['TEXTAFTER', '=TEXTAFTER(A2,"-")', ['A2', '"-"', /after|behind/i]],
  ['TEXTSPLIT', '=TEXTSPLIT(A2,"-")', ['A2', '"-"', /split|cut|apart|column/i]],
  ['SPLIT', '=SPLIT(A2,"-")', ['A2', '"-"', /split|cut|apart|column/i], SHEETS],
  [
    'REGEXMATCH',
    '=REGEXMATCH(A2,"[0-9]+")',
    ['A2', '"[0-9]+"', 'TRUE'],
    SHEETS,
  ],
  ['REGEXEXTRACT', '=REGEXEXTRACT(A2,"[0-9]+")', ['A2', '"[0-9]+"', /first/i]],
  ['REGEXREPLACE', '=REGEXREPLACE(A2,"[0-9]+","x")', ['A2', '"[0-9]+"', '"x"']],
  // Dates.
  ['TODAY', '=TODAY()', [/today|date/i]],
  ['NOW', '=NOW()', [/time/i]],
  ['DATE', '=DATE(A2,B2,C2)', ['A2', 'B2', 'C2', /date/i]],
  ['DATEVALUE', '=DATEVALUE(A2)', ['A2', /date/i]],
  ['TIME', '=TIME(A2,B2,C2)', ['A2', 'B2', 'C2', /time/i]],
  ['YEAR', '=YEAR(A2)', ['A2', /year/i]],
  ['MONTH', '=MONTH(A2)', ['A2', /month/i]],
  ['DAY', '=DAY(A2)', ['A2', /day/i]],
  ['HOUR', '=HOUR(A2)', ['A2', /hour/i]],
  ['MINUTE', '=MINUTE(A2)', ['A2', /minute/i]],
  // With 2, Monday is 1.
  ['WEEKDAY', '=WEEKDAY(A2,2)', ['A2', 'Monday']],
  ['WEEKNUM', '=WEEKNUM(A2,2)', ['A2', /week/i, 'Monday']],
  ['ISOWEEKNUM', '=ISOWEEKNUM(A2)', ['A2', /week/i]],
  ['EDATE', '=EDATE(A2,3)', ['A2', '3', /month/i]],
  ['EOMONTH', '=EOMONTH(A2,1)', ['A2', '1', /last day|end of/i]],
  ['DATEDIF', '=DATEDIF(A2,B2,"Y")', ['A2', 'B2', /year/i]],
  ['DAYS', '=DAYS(B2,A2)', ['A2', 'B2', /days/i]],
  [
    'NETWORKDAYS',
    '=NETWORKDAYS(A2,B2,F2:F9)',
    ['A2', 'B2', 'F2:F9', /weekend|Saturday/i],
  ],
  ['WORKDAY', '=WORKDAY(A2,10)', ['A2', '10', /weekend|Saturday/i]],
  // Checking a cell.
  ['ISBLANK', '=ISBLANK(A2)', ['A2', /empty/i, 'TRUE']],
  ['ISNUMBER', '=ISNUMBER(A2)', ['A2', /number/i, 'TRUE']],
  ['ISTEXT', '=ISTEXT(A2)', ['A2', /text/i, 'TRUE']],
  ['ISERROR', '=ISERROR(A2)', ['A2', /error/i, 'TRUE']],
  ['ISNA', '=ISNA(A2)', ['A2', '#N/A', 'TRUE']],
  ['N', '=N(A2)', ['A2', /number/i]],
  ['NA', '=NA()', ['#N/A']],
  // Google Sheets only.
  ['ARRAYFORMULA', '=ARRAYFORMULA(A2:A9*2)', ['step 1'], SHEETS],
  [
    'QUERY',
    '=QUERY(A2:C9,"select A where B > 5")',
    ['A2:C9', '"select A where B > 5"'],
    SHEETS,
  ],
  [
    'IMPORTRANGE',
    '=IMPORTRANGE("https://docs.google.com/spreadsheets/d/abc","Data!A1:B9")',
    ['Data!A1:B9', /file|spreadsheet/i],
    SHEETS,
  ],
];

// The program differs from the function above, or a part is left out.
const DEFAULTS = [
  ['VLOOKUP without its last part', '=VLOOKUP(A2,F2:H9,3)', [NEAREST]],
  ['HLOOKUP without its last part', '=HLOOKUP(A2,B1:H3,3)', [NEAREST]],
  ['MATCH without its last part', '=MATCH(A2,F2:F9)', [NEAREST]],
  ['VLOOKUP with an empty last part', '=VLOOKUP(A2,F2:H9,3,)', [EXACT, '#N/A']],
  ['XLOOKUP with three parts', '=XLOOKUP(A2,F2:F9,G2:G9)', [EXACT, '#N/A']],
  ['IF without its last part', '=IF(A2>1,"a")', ['"a"', 'FALSE']],
  ['SWITCH without a last answer', '=SWITCH(A2,1,"one")', ['#N/A']],
  ['LEFT without a number', '=LEFT(A2)', [/\b(one|1|first)\b/i]],
  ['RIGHT without a number', '=RIGHT(A2)', [/\b(one|1|last)\b/i]],
  [
    'SUBSTITUTE without a number',
    '=SUBSTITUTE(A2,"-","/")',
    [/every|each|all/i],
  ],
  ['TRUNC without a number', '=TRUNC(B2)', [/whole|decimal/i]],
  ['ROUND with an empty number', '=ROUND(B2,)', [/whole/i]],
  ['WEEKDAY without a type', '=WEEKDAY(A2)', ['Sunday']],
  ['WEEKNUM without a type', '=WEEKNUM(A2)', ['Sunday']],
  [
    'NETWORKDAYS without holidays',
    '=NETWORKDAYS(A2,B2)',
    [/weekend|Saturday/i],
  ],
  ['RANK without an order', '=RANK(B2,$B$2:$B$9)', [DOWN]],
  ['SUMIF without a range to add', '=SUMIF(A2:A9,">5")', ['A2:A9', ADDS]],
  ['OFFSET without a size', '=OFFSET(A1,2,3)', [/size|as large/i]],
  ['SORT with one part', '=SORT(A2:B9)', [/first column|column 1/i, UP]],
  ['SORTBY without an order', '=SORTBY(A2:B9,B2:B9)', [UP]],
  ['TEXTBEFORE without a number', '=TEXTBEFORE(A2,"-")', [/first/i]],
  ['FILTER with two parts', '=FILTER(A2:B9,C2:C9="x")', ['#CALC!']],
  [
    'FILTER with two parts in Google Sheets',
    '=FILTER(A2:B9,C2:C9="x")',
    ['#N/A'],
    SHEETS,
  ],
  [
    'IFERROR with one part in Google Sheets',
    '=IFERROR(B2/C2)',
    [/empty|blank|nothing/i],
    SHEETS,
  ],
  [
    'CEILING with one part in Google Sheets',
    '=CEILING(B2)',
    [/\b(whole|1|one)\b/i],
    SHEETS,
  ],
  [
    'REGEXREPLACE in Excel',
    '=REGEXREPLACE(A2,"[0-9]+","x")',
    [/every|each|all/i],
  ],
];

describe('AC-17: every function has words of its own', () => {
  test('and this list has every function of R9', () => {
    const spec = readFileSync(
      new URL('../../../specs/formula-explainer.md', import.meta.url),
      'utf8',
    );
    const [groups] = spec.split('### R9.')[1].split('When a function came');
    const listed = groups
      .split('\n')
      .filter((line) => line.startsWith('| '))
      .slice(2)
      .flatMap((line) => line.split('|')[2].split(','))
      .map((name) => name.trim());
    // LAMBDA has a test of its own, because it is called at once.
    expect([...EVERY.map(([name]) => name), 'LAMBDA'].toSorted()).toEqual(
      listed.toSorted(),
    );
  });

  test.each(EVERY)('%s: %s', (name, formula, words, options) => {
    const { problem, unknown, steps } = explain(formula, options);
    expect(problem).toBeNull();
    expect(unknown).toEqual([]);
    const step = steps.at(-1);
    expect(step.name).toBe(name);
    expect(formula.slice(step.from, step.to)).toBe(formula.slice(1));
    expectWords(step.says, words);
  });

  test('LAMBDA that is called at once', () => {
    const { problem, unknown, steps } = explain('=LAMBDA(x,x*2)(A2)');
    expect(problem).toBeNull();
    expect(unknown).toEqual([]);
    expect(steps.map(({ name }) => name)).toContain('LAMBDA');
    expect(steps.find(({ name }) => name === 'LAMBDA').says).toMatch(/\bx\b/);
  });

  test.each(DEFAULTS)(
    'its default is said: %s',
    (_, formula, words, options) => {
      expect(explain(formula, options).problem).toBeNull();
      expectWords(lastOf(formula, options).says, words);
    },
  );
});

describe('AC-15: the steps go from the inside out', () => {
  test('and each says which earlier step it uses', () => {
    const formula =
      '=IFERROR(VLOOKUP(TRIM(A2),Prices!$A$2:$C$90,3,FALSE),"not found")';
    const { steps } = explain(formula);
    expect(steps.map(({ nr, name }) => [nr, name])).toEqual([
      [1, 'TRIM'],
      [2, 'VLOOKUP'],
      [3, 'IFERROR'],
    ]);
    expect(steps.map(({ written }) => tight(written))).toEqual([
      'TRIM(A2)',
      'VLOOKUP(step1,Prices!$A$2:$C$90,3,FALSE)',
      'IFERROR(step2,"notfound")',
    ]);
    expect(steps[1].says).toContain('step 1');
    expect(steps[2].says).toContain('step 2');
    expect(partsOf(formula)).toEqual([
      'TRIM(A2)',
      'VLOOKUP(TRIM(A2),Prices!$A$2:$C$90,3,FALSE)',
      formula.slice(1),
    ]);
  });

  test('a step is written as in the spec', () => {
    const { steps } = explain(
      '=IFERROR(VLOOKUP(A2,F2:H9,3,FALSE),"not found")',
    );
    expect(steps[1].written).toBe('IFERROR(step 1, "not found")');
    expect(steps[1].says).toContain('the answer of step 1');
  });

  test.each([
    ['from left to right', '=SUM(A1:A3)+MAX(B1:B3)', ['SUM', 'MAX', '+']],
    ['a condition first', '=IF(A1>1,ABS(B1),C1)', ['>', 'ABS', 'IF']],
    ['times goes before plus', '=2+3*4', ['*', '+']],
    ['but not parentheses', '=(2+3)*4', ['+', '*']],
    ['AC-14: a minus in front goes before ^', '=-2^2', ['-', '^']],
    ['a minus between two', '=A1-B1', ['-']],
    ['a percentage', '=A1*10%', ['%', '*']],
    ['joined, and then compared', '=A1&B1="ab"', ['&', '=']],
    ['a division', '=A1/B1', ['/']],
    ['small letters', '=sum(a1:a3)', ['SUM']],
    ['a cell', '=A1', []],
    ['a number', '=5', []],
    ['a text', '="Paris"', []],
  ])('%s: %s', (_, formula, names) => {
    expect(namesOf(formula)).toEqual(names);
  });

  test.each(['<>', '<', '>', '<=', '>=', '='])('%s is a step', (sign) => {
    const [step] = explain(`=A1${sign}B1`).steps;
    expect(step).toMatchObject({ nr: 1, name: sign });
    expectWords(step.says, ['A1', 'B1']);
  });

  test('64 functions inside each other are 64 steps', () => {
    const { steps } = explain(`=${'ABS('.repeat(64)}A1${')'.repeat(64)}`);
    expect(steps).toHaveLength(64);
    expect(steps[63].written).toBe('ABS(step 63)');
  });

  test('AC-20: all 74 steps are there', () => {
    // 73 times ABS and the SUM around them.
    const parts = Array.from(
      { length: 73 },
      (_, index) => `ABS(A${index + 1})`,
    );
    const { steps } = explain(`=SUM(${parts.join(',')})`);
    expect(steps.map(({ nr }) => nr)).toEqual(
      Array.from({ length: 74 }, (_, index) => index + 1),
    );
    expect(steps[73].name).toBe('SUM');
  });
});

describe('R11: steps with the same words', () => {
  test('are one step', () => {
    const { steps } = explain('=IF(SUM(A1:A3)>10,SUM(A1:A3),0)');
    expect(steps.map(({ name }) => name)).toEqual(['SUM', '>', 'IF']);
    expect(tight(steps[2].written)).toBe('IF(step2,step1,0)');
  });

  test('are two when a part differs', () => {
    expect(namesOf('=SUM(A1:A3)/SUM(B1:B3)')).toEqual(['SUM', 'SUM', '/']);
  });
});

describe('the sentence for the whole formula', () => {
  test('is about its outermost part', () => {
    const { sentence } = explain(
      '=IFERROR(VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE),"not found")',
    );
    expectWords(sentence, ['A2', '"not found"', /error/i]);
  });

  test('is there for a cell on its own', () => {
    expect(explain('=A1').sentence).toContain('A1');
  });

  test.each(EVERY)('is one sentence for %s: %s', (_, formula, __, options) => {
    const { sentence } = explain(formula, options);
    expect(sentence).toMatch(/\.$/);
    expect(sentence).not.toMatch(/\n|[.!?]\s+[A-Z]/);
  });
});

describe('R11: what a step has to say', () => {
  test.each([
    [
      'VLOOKUP',
      '=VLOOKUP(A2,F2:H9,3,FALSE)',
      'the first row where it finds it',
    ],
    ['XLOOKUP', '=XLOOKUP(A2,F2:F9,G2:G9)', 'the first row where it finds it'],
    [
      'VLOOKUP',
      '=VLOOKUP(A2,F2:H9,3,FALSE)',
      'a number and a text never match, also when they look the same',
    ],
    [
      'XLOOKUP',
      '=XLOOKUP(A2,F2:F9,G2:G9)',
      'a number and a text never match, also when they look the same',
    ],
    [
      'MATCH',
      '=MATCH(A2,F2:F9,0)',
      'a number and a text never match, also when they look the same',
    ],
  ])('%s: %s says %j', (_, formula, words) => {
    expect(lastOf(formula).says.toLowerCase()).toContain(words);
  });

  test('SUBTOTAL says whether hidden rows count', () => {
    const counts = lastOf('=SUBTOTAL(9,B2:B9)').says;
    const skips = lastOf('=SUBTOTAL(109,B2:B9)').says;
    expect(counts).toMatch(/hidden/i);
    expect(skips).toMatch(/hidden/i);
    expect(counts).not.toBe(skips);
  });

  test('SUMIF says what happens with ranges of another size', () => {
    expect(lastOf('=SUMIF(A2:A10,"x",C2:C5)').says).toMatch(
      /size|as large|as many|shape/i,
    );
  });

  test('DATEDIF with "MD" says that Microsoft warns about it', () => {
    expectWords(lastOf('=DATEDIF(A2,B2,"MD")').says, ['Microsoft', /warn/i]);
    expect(lastOf('=DATEDIF(A2,B2,"D")').says).not.toContain('Microsoft');
  });

  test('a calculation with a range says how many answers come back', () => {
    expect(lastOf('=A1:A10*2').says).toContain(
      'In Excel 2021 or newer it fills 10 cells. In Excel 2019 and 2016 it gives one, unless it is entered with Ctrl+Shift+Enter. In Google Sheets it needs ARRAYFORMULA.',
    );
    // 10 rows of 2 columns.
    expect(lastOf('=A1:B10*2').says).toContain('fills 20 cells');
    expect(lastOf('=A1:A10*2', SHEETS).says).toContain('needs ARRAYFORMULA');
    expect(lastOf('=A1*2').says).not.toContain('fills');
  });
});

describe('R9: the same name with other parts', () => {
  test('the third part of FILTER', () => {
    const excel = lastOf('=FILTER(A2:B9,C2:C9="x","none")').says;
    expect(excel).toMatch(/"none"[^.]*(nothing|no )|(nothing|no )[^.]*"none"/i);
    const formula = '=FILTER(A2:B9,C2:C9="x",D2:D9>5)';
    expect(namesOf(formula, SHEETS)).toEqual(['=', '>', 'FILTER']);
    const { says } = lastOf(formula, SHEETS);
    expectWords(says, ['step 1', 'step 2']);
    expect(says).not.toMatch(/step 2[^.]*nothing|nothing[^.]*step 2/i);
  });

  test('the order of SORT', () => {
    const excel = (order) => lastOf(`=SORT(A2:B9,2,${order})`).says;
    const sheets = (order) => lastOf(`=SORT(A2:B9,2,${order})`, SHEETS).says;
    expect(excel(1)).toMatch(UP);
    expect(excel(-1)).toMatch(DOWN);
    expect(excel(1)).not.toBe(excel(-1));
    expect(sheets('TRUE')).toMatch(UP);
    expect(sheets('FALSE')).toMatch(DOWN);
    expect(sheets('TRUE')).not.toBe(sheets('FALSE'));
  });
});

describe('R11: a long text or range is cut in a step', () => {
  // With its quotes this is 60 characters, and the next one is over 60 without them.
  test.each([
    ['58 characters', 58, false],
    ['61 characters', 61, true],
    ['200 characters without a space', 200, true],
  ])('%s', (_, length, isCut) => {
    const formula = `=IF(A1>1,"${'x'.repeat(length)}",B1)`;
    const step = lastOf(formula);
    for (const words of [step.written, step.says]) {
      expect(words.includes('x'.repeat(Math.min(length, 61)))).toBe(!isCut);
      expect(words.includes('...')).toBe(isCut);
    }
    // The place is still all of it.
    expect(formula.slice(step.from, step.to)).toBe(formula.slice(1));
  });

  test('a range in another file', () => {
    const range =
      "'C:\\Files\\Reports of the year\\[Prices of every product.xlsx]January'!$A$2:$C$90";
    const { says } = lastOf(`=SUM(${range})`);
    expect(says).toContain('...');
    expect(says).not.toContain(range);
  });
});

describe('AC-9: LET and LAMBDA', () => {
  test('the names of LET are not unknown', () => {
    const { unknown, steps } = explain('=LET(total,SUM(A1:A3),total*2)');
    expect(unknown).toEqual([]);
    expect(steps.map(({ name }) => name)).toEqual(['SUM', '*', 'LET']);
  });

  test('a name from LET that is used as a function is a step', () => {
    const { unknown, steps } = explain('=LET(f,LAMBDA(x,x*2),f(A1))');
    expect(unknown).toEqual([]);
    expect(
      steps.map(({ name, says }) => `${name} ${says}`).join('\n'),
    ).toContain('f, the LAMBDA of this formula');
  });
});

describe('AC-18: a function that it does not know', () => {
  test('is named, and the steps around it and in it are explained', () => {
    const formula = '=ROUND(MYTAX(A2*2),0)';
    const { steps, unknown, problem } = explain(formula);
    expect(problem).toBeNull();
    expect(steps.map(({ name }) => name)).toEqual(['*', 'MYTAX', 'ROUND']);
    expect(steps[1].says).toBe(
      "the tool doesn't know this function, so it can't say what this part does.",
    );
    expect(steps[2].says).toContain('the answer of MYTAX');
    expect(unknown).toEqual([
      {
        name: 'MYTAX',
        from: formula.indexOf('MYTAX'),
        to: expect.any(Number),
        like: [],
      },
    ]);
  });

  test('a name in another language is one too', () => {
    const { unknown } = explain('=SVERWEIS(A2;B:C;2;0)');
    expect(unknown.map(({ name }) => name)).toEqual(['SVERWEIS']);
  });

  test('the names of functions in a text are not', () => {
    expect(explain('="MYTAX(A2)"').unknown).toEqual([]);
  });
});

test.each([
  ['a letter is missing', 'VLOKUP', ['VLOOKUP']],
  ['a letter too many', 'ROUNDD', ['ROUND']],
  ['another letter', 'AVERAGA', ['AVERAGE']],
  ['two letters changed places', 'VLOOKPU', ['VLOOKUP']],
  ['small letters', 'vlokup', ['VLOOKUP']],
  ['two names as close', 'COUNTIFF', ['COUNTIF', 'COUNTIFS']],
  ['two letters away', 'VLOKP', []],
  ['three letters', 'SMU', []],
  ['nothing like it', 'MYTAX', []],
])('AC-19: %s in %s', (_, name, like) => {
  const { unknown, steps } = explain(`=${name}(A2)`);
  expect(unknown).toHaveLength(1);
  expect(unknown[0].name).toBe(name.toUpperCase());
  expect(unknown[0].like.toSorted()).toEqual(like);
  // It is never explained as if that were true.
  expect(steps[0].says).toContain(
    "the tool doesn't know this function, so it can't say what this part does.",
  );
});

describe('the other ways to write it', () => {
  const same = (text) =>
    explain(text).steps.map(({ nr, name, says }) => [nr, name, says]);

  test.each([
    ['AC-7: with ;', '=IF(A1>1;"a";"b")'],
    ['AC-6: without =', 'IF(A1>1,"a","b")'],
    [
      'AC-6: with line breaks and spaces',
      '=IF(\n  A1 > 1,\r\n  "a",\n  "b"\n)',
    ],
    ['AC-6: with an apostrophe in front', `'=IF(A1>1,"a","b")`],
  ])('%s', (_, text) => {
    expect(same(text)).toEqual(same('=IF(A1>1,"a","b")'));
    // The places are those of the text as it is given.
    const [first, last] = partsOf(text);
    expect(tight(first)).toBe('A1>1');
    expect(last).toBe(text.slice(text.indexOf('IF')));
  });

  test('places count an emoji and an accent as the text does', () => {
    expect(partsOf('="😀 é"&UPPER(A1)')).toEqual([
      'UPPER(A1)',
      '"😀 é"&UPPER(A1)',
    ]);
  });

  test('R8: a comma that could be both has a note', () => {
    expect(explain('=SUM(1,5)').note).toBe('Read as two numbers, 1 and 5.');
    expect(explain('=SUM(A1,5)').note).toBeNull();
    expect(explain('=ROUND(1,5;0)').note).toBeNull();
  });
});

test.each([
  ['a parenthesis', '=SUM(A1:A3'],
  ['a quote', '=IF(A1>1,"yes'],
  ['one parenthesis too many', '=SUM(A1:A3))'],
  ['a sign without a part behind it', '=SUM(A1:A3)+'],
  ['too few parts', '=VLOOKUP(A2,F2:H9)'],
  ['8,193 characters', `=SUM(${' '.repeat(8193 - 11)}A1:A3)`],
  [
    '65 functions inside each other',
    `=${'ABS('.repeat(65)}A1${')'.repeat(65)}`,
  ],
])('AC-10: nothing is explained with %s', (_, formula) => {
  const { problem, sentence, steps } = explain(formula);
  expect(problem).not.toBeNull();
  expect(sentence).toBe('');
  expect(steps).toEqual([]);
});

// The names RIGHT and "to the right" say where something is.
const withoutPlaces = (words) =>
  words.replace(/\bRIGHT\b|\b(to|from|on|at) the right\b/g, '');

test.each([...EVERY, ...DEFAULTS])(
  'AC-28: correct, right and safe are never said of %s: %s',
  (_, formula, __, options) => {
    expect(withoutPlaces(wordsOf(explain(formula, options)))).not.toMatch(
      /\b(correct|correctly|right|safe|safely)\b/i,
    );
  },
);

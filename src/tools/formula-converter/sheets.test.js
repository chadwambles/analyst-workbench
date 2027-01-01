import { describe, expect, test } from 'vitest';
import { FUNCTIONS } from '../../lib/formula/functions.js';
import { createItem } from '../../lib/sheet/work.js';
import { convert } from './convert.js';
import { sheet } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const OTHER = { excel: 'sheets', sheets: 'excel' };
// to: 'sheets' is from Excel to Google Sheets, and 'excel' the other way.
const convertTo = (to, formula) =>
  convert({
    ...createItem(sheet, 'c1', NOW),
    from: OTHER[to],
    to,
    formula,
  });
function expectText(to, formula, text) {
  const { problem, refused, ...found } = convertTo(to, formula);
  expect({ problem, refused }).toEqual({ problem: null, refused: null });
  expect(found).toMatchObject({
    text,
    result: text,
    shape: 'sheet',
    missing: '',
    where: '',
  });
}
const idsOf = (to, formula) =>
  convertTo(to, formula).differs.map(({ id }) => id);

// Each function that both programs have with the same parts.
const SHARED = Object.entries(FUNCTIONS).filter(
  ([, { excel, sheets, parts }]) =>
    excel !== null &&
    sheets &&
    JSON.stringify(parts.excel) === JSON.stringify(parts.sheets),
);
// These two need a name in them.
const WITH_NAMES = {
  LET: '=LET(x,A1,x+1)',
  LAMBDA: '=LAMBDA(x,x+1)(A1)',
  // From 128 on the two differ, and of a cell nobody knows. See silent.test.js.
  CHAR: '=CHAR(65)',
};
// Such as =SUMIFS(A1,B1,C1), with only the parts that it needs.
const smallest = (name, parts) =>
  WITH_NAMES[name] ??
  `=${name}(${parts
    .filter(({ optional }) => !optional)
    .map((_, index) => `${'ABCDEFGH'[index]}1`)
    .join(',')})`;

describe('R10, AC-11: a function with the same parts in both stays the same', () => {
  test('there are many of them', () => {
    const names = SHARED.map(([name]) => name);
    expect(names).toEqual(
      expect.arrayContaining(['SUM', 'SUMIFS', 'XLOOKUP', 'LET', 'TEXT', 'NA']),
    );
    expect(names).not.toContain('CONCAT');
    expect(names).not.toContain('FILTER');
  });

  test.each(SHARED.map(([name, { parts }]) => [name, parts.excel]))(
    '%s',
    (name, parts) => {
      const formula = smallest(name, parts);
      expectText('sheets', formula, formula);
      expectText('excel', formula, formula);
    },
  );
});

describe('R10: what stays the same, both ways', () => {
  test.each([
    ['only the parts that both have', '=ROUND(A1,2)'],
    ['an answer for an error', '=IFERROR(A1/B1,0)'],
    ['a row and a column', '=INDEX(A1:B9,2,1)'],
    ['a condition', '=FILTER(A2:B9,A2:A9="x")'],
    ['two parts of CONCAT', '=CONCAT(A1,B1)'],
    ['a comma in a text', '=IF(A1="a, b",1,2)'],
    ['a quote in a text', '=A1&"say ""SORT(A1:B9,2,-1)"""'],
    ['functions in a text', '="QUERY(A2:A) ARRAYFORMULA( COUNTUNIQUE(A1) A2#"'],
    ['texts on one side', "='FILTER(a,b)'!A1+1"],
    ['spaces', '=SUM( A1 ,  B1 )'],
    ['line breaks', '=IF(A1>1,\n  "yes",\n  "no"\n)'],
    ['small letters', '=sum(a1:a3)'],
    ['accents and emoji', '=IF(A1="Zoë 🎉",1,2)'],
    ['";" between the parts', '=SUM(A1;1,5)'],
    ['a whole column', '=SUM(A:A)'],
    ['a place, which only SQL and DAX refuse', '=OFFSET(A1,1,0)'],
    ['a cell from another row', '=B3-B2'],
    ['a near match', '=VLOOKUP(A2,D2:F9,3,TRUE)'],
    ['two kinds in one IF', '=IF(A1>1,"many",0)'],
  ])('%s', (_, formula) => {
    expectText('sheets', formula, formula);
    expectText('excel', formula, formula);
  });

  test('"=" is put in front when it was not there', () => {
    expectText('sheets', 'SUM(A1:A3)', '=SUM(A1:A3)');
    expectText('excel', 'SUM(A1:A3)', '=SUM(A1:A3)');
  });
});

describe('R10, AC-11: from Excel to Google Sheets', () => {
  test.each([
    ['a calculation on a range', '=A1:A10*2', '=ARRAYFORMULA(A1:A10*2)'],
    [
      'one value from it',
      '=SUM(A1:A3*B1:B3)',
      '=ARRAYFORMULA(SUM(A1:A3*B1:B3))',
    ],
    ['braces around it', '{=A1:A3*2}', '=ARRAYFORMULA(A1:A3*2)'],
    ['CONCAT of three', '=CONCAT(A1,B1,C1)', '=CONCATENATE(A1,B1,C1)'],
    ['CONCAT of one', '=CONCAT(A1)', '=CONCATENATE(A1)'],
    ['CONCAT of a range', '=CONCAT(A1:A9)', '=TEXTJOIN("",FALSE,A1:A9)'],
    [
      'CONCAT of a range and a text',
      '=CONCAT(A1:A9,"x")',
      '=TEXTJOIN("",FALSE,A1:A9,"x")',
    ],
    [
      'FILTER with a value for nothing',
      '=FILTER(A2:B9,A2:A9="x","none")',
      '=IFNA(FILTER(A2:B9,A2:A9="x"),"none")',
    ],
    ['SORT down', '=SORT(A2:B9,2,-1)', '=SORT(A2:B9,2,FALSE)'],
    ['SORT up', '=SORT(A2:B9,2,1)', '=SORT(A2:B9,2,TRUE)'],
    ['SORTBY down', '=SORTBY(A2:B9,B2:B9,-1)', '=SORT(A2:B9,B2:B9,FALSE)'],
    ['SORTBY up', '=SORTBY(A2:B9,B2:B9,1)', '=SORT(A2:B9,B2:B9,TRUE)'],
    [
      'SORTBY without an order goes up',
      '=SORTBY(A2:B9,B2:B9)',
      '=SORT(A2:B9,B2:B9,TRUE)',
    ],
    ['TEXTBEFORE', '=TEXTBEFORE(A1,"-")', '=LEFT(A1,FIND("-",A1)-1)'],
    [
      'IFNA around TEXTBEFORE',
      '=IFNA(TEXTBEFORE(A1,"-"),"")',
      '=IFERROR(LEFT(A1,FIND("-",A1)-1),"")',
    ],
    ['TEXTSPLIT', '=TEXTSPLIT(A1,",")', '=SPLIT(A1,",",FALSE,FALSE)'],
    [
      'REGEXEXTRACT without a group',
      '=REGEXEXTRACT(A1,"[0-9]+")',
      '=REGEXEXTRACT(A1,"[0-9]+")',
    ],
  ])('%s', (_, formula, text) => {
    expectText('sheets', formula, text);
  });

  test.each([
    ['one letter', '"-"', ['1', 'LEN("-")']],
    ['three letters', '" - "', ['3', 'LEN(" - ")']],
  ])('TEXTAFTER becomes MID with FIND: %s', (_, sign, lengths) => {
    const { refused, text } = convertTo('sheets', `=TEXTAFTER(A1,${sign})`);
    expect(refused).toBeNull();
    // The spec names the two functions, and not how the end is found.
    expect(
      lengths.some((length) =>
        text.startsWith(`=MID(A1,FIND(${sign},A1)+${length},`),
      ),
    ).toBe(true);
    const caught = convertTo('sheets', `=IFNA(TEXTAFTER(A1,${sign}),"")`);
    expect(caught.text).toBe(`=IFERROR(${text.slice(1)},"")`);
  });

  test('SUMPRODUCT calculates with ranges by itself, so both are right', () => {
    const { text } = convertTo('sheets', '=SUMPRODUCT(A1:A3*B1:B3)');
    expect([
      '=SUMPRODUCT(A1:A3*B1:B3)',
      '=ARRAYFORMULA(SUMPRODUCT(A1:A3*B1:B3))',
    ]).toContain(text);
  });
});

describe('R10, AC-11: from Google Sheets to Excel', () => {
  test.each([
    ['a calculation on a range', '=A1:A10*2', '=A1:A10*2'],
    ['ARRAYFORMULA', '=ARRAYFORMULA(A1:A10*2)', '=A1:A10*2'],
    [
      'ARRAYFORMULA around one value',
      '=ARRAYFORMULA(SUM(A1:A3*B1:B3))',
      '=SUM(A1:A3*B1:B3)',
    ],
    [
      'ARRAYFORMULA in a calculation keeps what belongs together',
      '=2*ARRAYFORMULA(A1:A3+1)',
      '=2*(A1:A3+1)',
    ],
    [
      'IFNA around FILTER',
      '=IFNA(FILTER(A2:B9,A2:A9="x"),"none")',
      '=FILTER(A2:B9,A2:A9="x","none")',
    ],
    [
      'IFERROR around FILTER, which catches #CALC! too',
      '=IFERROR(FILTER(A2:B9,A2:A9="x"),"none")',
      '=IFERROR(FILTER(A2:B9,A2:A9="x"),"none")',
    ],
    [
      'FILTER with two conditions',
      '=FILTER(A2:C9,A2:A9="x",B2:B9>1)',
      '=FILTER(A2:C9,(A2:A9="x")*(B2:B9>1))',
    ],
    [
      'FILTER with three conditions',
      '=FILTER(A2:C9,A2:A9="x",B2:B9>1,C2:C9<5)',
      '=FILTER(A2:C9,(A2:A9="x")*(B2:B9>1)*(C2:C9<5))',
    ],
    [
      'FILTER with two conditions and IFNA',
      '=IFNA(FILTER(A2:C9,A2:A9="x",B2:B9>1),"none")',
      '=FILTER(A2:C9,(A2:A9="x")*(B2:B9>1),"none")',
    ],
    ['SORT down', '=SORT(A2:B9,2,FALSE)', '=SORT(A2:B9,2,-1)'],
    ['SORT up', '=SORT(A2:B9,2,TRUE)', '=SORT(A2:B9,2,1)'],
    ['SORT by a range', '=SORT(A2:B9,B2:B9,FALSE)', '=SORTBY(A2:B9,B2:B9,-1)'],
    [
      'SORT by two ranges',
      '=SORT(A2:C9,B2:B9,TRUE,C2:C9,FALSE)',
      '=SORTBY(A2:C9,B2:B9,1,C2:C9,-1)',
    ],
    [
      'COUNTUNIQUE',
      '=COUNTUNIQUE(A2:A9)',
      '=SUMPRODUCT((A2:A9<>"")/COUNTIF(A2:A9,A2:A9&""))',
    ],
    [
      'COUNTUNIQUE of a whole column',
      '=COUNTUNIQUE(A:A)',
      '=ROWS(UNIQUE(FILTER(A:A,A:A<>"")))',
    ],
    [
      'COUNTUNIQUE of a range without an end',
      '=COUNTUNIQUE(A2:A)',
      '=ROWS(UNIQUE(FILTER(A2:A1048576,A2:A1048576<>"")))',
    ],
    ['SPLIT', '=SPLIT(A1,",")', '=TEXTSPLIT(A1,",",,TRUE)'],
    [
      'SPLIT with two signs',
      '=SPLIT(A1,", ")',
      '=TEXTSPLIT(A1,{","," "},,TRUE)',
    ],
    ['REGEXMATCH', '=REGEXMATCH(A1,"^a")', '=REGEXTEST(A1,"^a")'],
    [
      'REGEXEXTRACT without a group',
      '=REGEXEXTRACT(A1,"[0-9]+")',
      '=REGEXEXTRACT(A1,"[0-9]+")',
    ],
    [
      'REGEXEXTRACT with one group',
      '=REGEXEXTRACT(A1,"no ([0-9]+)")',
      '=REGEXEXTRACT(A1,"no ([0-9]+)",2)',
    ],
    [
      'REGEXEXTRACT with parentheses that are no group',
      '=REGEXEXTRACT(A1,"\\([0-9]+(?:a|b)[(]")',
      '=REGEXEXTRACT(A1,"\\([0-9]+(?:a|b)[(]")',
    ],
    ['a range without an end', '=SUM(A2:A)', '=SUM(A2:A1048576)'],
    [
      'a range without an end on another sheet',
      '=SUM(Data!A2:A)',
      '=SUM(Data!A2:A1048576)',
    ],
    ['a wide one', '=COUNTA(A2:C)', '=COUNTA(A2:C1048576)'],
  ])('%s', (_, formula, text) => {
    expectText('excel', formula, text);
  });

  test('SORT by two column numbers becomes SORTBY', () => {
    const { refused, text } = convertTo('excel', '=SORT(A2:C9,2,TRUE,3,FALSE)');
    expect(refused).toBeNull();
    expect(text).toMatch(/^=SORTBY\(A2:C9,.+,1,.+,-1\)$/);
  });

  test.each(['=ROUND(A1)', '=CEILING(A1)', '=FLOOR(A1)', '=IFERROR(A1)'])(
    '%s needs one more part in Excel, so it does not go over as it is',
    (formula) => {
      expect(convertTo('excel', formula).text).not.toBe(formula);
    },
  );
});

describe('R10: only what changes is changed', () => {
  test.each([
    [
      'sheets',
      '=ROWS( SORT(A2:B9,2,-1) ) + LEN("SORT(A2:B9,2,-1), ""x""")',
      '=ROWS( SORT(A2:B9,2,FALSE) ) + LEN("SORT(A2:B9,2,-1), ""x""")',
    ],
    [
      'sheets',
      '=IF(A1>1,\n  CONCAT(A1,B1,C1),\n  "CONCAT(A1,B1,C1)")',
      '=IF(A1>1,\n  CONCATENATE(A1,B1,C1),\n  "CONCAT(A1,B1,C1)")',
    ],
    ['sheets', '=SORT(A2:B9;2;-1)', '=SORT(A2:B9;2;FALSE)'],
    [
      'excel',
      '=IF(A1="A2:A",\n  SUM(A2:A),\n  0)',
      '=IF(A1="A2:A",\n  SUM(A2:A1048576),\n  0)',
    ],
    [
      'excel',
      '=IF(REGEXMATCH(A1,"a,b ""c"""),"REGEXMATCH(", B1)',
      '=IF(REGEXTEST(A1,"a,b ""c"""),"REGEXMATCH(", B1)',
    ],
    ['excel', '=SORT(A2:B9;2;FALSE)', '=SORT(A2:B9;2;-1)'],
    ['excel', '=SUM(A2:A)+SUM(B2:B)', '=SUM(A2:A1048576)+SUM(B2:B1048576)'],
  ])('to %s: %j', (to, formula, text) => {
    expectText(to, formula, text);
  });
});

describe('R10: the lines that it names', () => {
  test.each([
    ['sheets', '=FILTER(A2:B9,A2:A9="x","none")', 'likehidden'],
    ['sheets', '=TEXTSPLIT(A1,",")', 'texts'],
    ['excel', '=SPLIT(A1,",")', 'texts'],
    ['excel', '=COUNTUNIQUE(A2:A9)', 'slow'],
  ])('to %s: %s', (to, formula, id) => {
    expect(idsOf(to, formula)).toContain(id);
    expect(idsOf(to, '=SUM(A1:A3)')).not.toContain(id);
  });

  test.each([
    ['=A1:A10*2', '2021'],
    ['=ARRAYFORMULA(A1:A10*2)', '2021'],
    ['=COUNTUNIQUE(A:A)', '2021'],
    ['=XLOOKUP(A1,B1:B9,C1:C9)', '2021'],
    ['=SPLIT(A1,",")', '2024'],
    ['=REGEXMATCH(A1,"a")', '365'],
    ['=REGEXEXTRACT(A1,"(a)")', '365'],
  ])('the version of Excel for %s is %s', (formula, version) => {
    const line = convertTo('excel', formula).differs.find(
      ({ id }) => id === 'version',
    );
    expect(line?.words).toContain(version);
  });
});

describe('R10: what is refused', () => {
  function expectRefused(to, formula) {
    const { refused, text, result } = convertTo(to, formula);
    expect(refused, formula).not.toBeNull();
    expect({ text, result }).toEqual({ text: '', result: '' });
    expect(formula.slice(refused.from, refused.to)).toBe(refused.part);
    return refused;
  }

  test.each([
    ['sheets', 'AGGREGATE', '=AGGREGATE(9,6,A1:A9)'],
    ['sheets', 'AGGREGATE', '=ROUND(1+AGGREGATE(9,6,A1:A9),2)'],
    ['sheets', 'A2#', '=SUM(A2#)'],
    ['sheets', 'MYTAX', '=MYTAX(A1)'],
    ['excel', 'QUERY', '=QUERY(A1:C9,"select A")'],
    ['excel', 'IMPORTRANGE', '=IMPORTRANGE("address","A1:B9")'],
    ['excel', 'IMPORTRANGE', '=SUM(IMPORTRANGE("address","A1:B9"))'],
    ['excel', 'MYTAX', '=MYTAX(A1)'],
  ])('to %s: %s in %s', (to, part, formula) => {
    expect(expectRefused(to, formula).part).toBe(part);
  });

  test('NUMBERVALUE, with where to go', () => {
    expect(expectRefused('sheets', '=NUMBERVALUE(A1,",")')).toMatchObject({
      part: 'NUMBERVALUE',
      why: 'What VALUE gives depends on the country of the sheet. The date and number fixer makes a formula for this.',
    });
  });

  // What the spec leaves open is which piece of it is marked.
  test.each([
    ['sheets', '@A1:A9', '=@A1:A9'],
    ['sheets', 'Sales[@Amount]', '=Sales[@Amount]*2'],
    ['sheets', 'SORT(A2:B9,2,-1,TRUE)', '=SORT(A2:B9,2,-1,TRUE)'],
    ['sheets', 'TEXTBEFORE(A1,"-",2)', '=TEXTBEFORE(A1,"-",2)'],
    ['sheets', 'TEXTAFTER(A1,"-",2)', '=TEXTAFTER(A1,"-",2)'],
    ['sheets', 'TEXTSPLIT(A1,",",";")', '=TEXTSPLIT(A1,",",";")'],
    ['sheets', 'REGEXEXTRACT(A1,"(a)")', '=REGEXEXTRACT(A1,"(a)")'],
    ['sheets', 'REGEXEXTRACT(A1,"a",1)', '=REGEXEXTRACT(A1,"a",1)'],
    ['excel', 'REGEXEXTRACT(A1,"(a)(b)")', '=REGEXEXTRACT(A1,"(a)(b)")'],
    ['excel', 'COUNTUNIQUE(A2:B9)', '=COUNTUNIQUE(A2:B9)'],
    ['excel', 'COUNTUNIQUE(A2:A9,C2:C9)', '=COUNTUNIQUE(A2:A9,C2:C9)'],
    ['excel', 'SPLIT(A1,", ",FALSE)', '=SPLIT(A1,", ",FALSE)'],
  ])('to %s: something in %s', (to, piece, formula) => {
    const { part } = expectRefused(to, formula);
    expect(part).not.toBe('');
    expect(piece).toContain(part);
  });

  test.each([
    '=IFNA(SUM(FILTER(A2:A9,B2:B9="x")),0)',
    '=IFNA(ROWS(FILTER(A2:A9,B2:B9="x")),0)',
  ])('IFNA with a FILTER deeper inside, to Excel: %s', (formula) => {
    expect(expectRefused('excel', formula).why).toBe(
      "Excel gives #CALC! when nothing is found, and IFNA doesn't catch that.",
    );
  });
});

describe('AC-7: a formula that is not closed', () => {
  test.each(['sheets', 'excel'])('to %s', (to) => {
    const { problem, refused, text, result } = convertTo(to, '=SUM(A1');
    expect(problem.at).toBe(4);
    expect(problem.message).toMatch(
      /^The parenthesis at character 5 is never closed/,
    );
    expect({ refused, text, result }).toEqual({
      refused: null,
      text: '',
      result: '',
    });
  });
});

describe('R10: SORT by more than one column, to Excel', () => {
  test.each([
    ['=SORT(A2:C5,2,TRUE,3,FALSE)', '=SORTBY(A2:C5,B2:B5,1,C2:C5,-1)'],
    [
      "=SORT('My sales'!$Y$2:$AB$5,3,TRUE,1,TRUE)",
      "=SORTBY('My sales'!$Y$2:$AB$5,'My sales'!$AA$2:$AA$5,1,'My sales'!$Y$2:$Y$5,1)",
    ],
    // A number in a cell can be any column, and the fourth of three is an error.
    [
      '=SORT(A2:C5,E1,TRUE,4,FALSE)',
      '=SORTBY(A2:C5,INDEX(A2:C5,,E1),1,INDEX(A2:C5,,4),-1)',
    ],
  ])('%s', (formula, text) => expectText('excel', formula, text));
});

// 8,192 characters is the most a formula can have.
describe('R10: a very long calculation never makes it stop with an error', () => {
  const long = (part, sign) => Array(4000).fill(part).join(sign);
  test.each([
    ['a sum', `=${long('1', '+')}`],
    ['texts', `=${Array(2700).fill('A2').join('&')}`],
    ['minus', `=${'-'.repeat(8000)}A2`],
    ['percent', `=A2${'%'.repeat(8000)}`],
    ['a comparison', `=${long('1', '=')}`],
    ['a name', `=LET(x,${long('1', '+')},x)`],
  ])('%s', (name, formula) => {
    expectText('sheets', formula, formula);
    expectText('excel', formula, formula);
  });

  test('a range at its far end is still found', () => {
    const own = `B2:B9*${long('2', '*')}`;
    expectText('sheets', `=SUM(${own})`, `=ARRAYFORMULA(SUM(${own}))`);
  });
});

test('R10: a name for a range inside the value of another name is found', () => {
  const own = 'LET(y,LET(x,A2:A4,x*2),SUM(y))';
  expectText('sheets', `=${own}`, `=ARRAYFORMULA(${own})`);
});

describe('R10: IFERROR without a second part, to Excel', () => {
  test.each([
    ['=IFERROR(A1/B1)', '=IFERROR(A1/B1,"")'],
    ['=(IFERROR(A1/B1))', '=(IFERROR(A1/B1,""))'],
    ['=IF(C1>0,IFERROR(A1/B1),0)', '=IF(C1>0,IFERROR(A1/B1,""),0)'],
    ['=IF(C1>0,0,IFERROR(A1/B1))', '=IF(C1>0,0,IFERROR(A1/B1,""))'],
    ['=LET(x,A1,IFERROR(x/B1))', '=LET(x,A1,IFERROR(x/B1,""))'],
    ['=ARRAYFORMULA(IFERROR(A1:A3/B1:B3))', '=IFERROR(A1:A3/B1:B3,"")'],
    ['=IFERROR(A1/B1)%', '=IFERROR(A1/B1,0)%'],
    ['=1+IFERROR(A1/B1)', '=1+IFERROR(A1/B1,0)'],
    ['=1-IFERROR(A1/B1)', '=1-IFERROR(A1/B1,0)'],
    ['=2*IFERROR(A1/B1)', '=2*IFERROR(A1/B1,0)'],
    ['=IFERROR(A1/B1)/2', '=IFERROR(A1/B1,0)/2'],
    ['=IFERROR(A1/B1)^2', '=IFERROR(A1/B1,0)^2'],
    ['=2*(IFERROR(A1/B1))', '=2*(IFERROR(A1/B1,0))'],
    ['="x"&IFERROR(A1/B1)', '="x"&IFERROR(A1/B1,"")'],
    ['=CONCATENATE("x",IFERROR(A1/B1))', '=CONCATENATE("x",IFERROR(A1/B1,""))'],
    [
      '=TEXTJOIN("-",TRUE,IFERROR(A1/B1))',
      '=TEXTJOIN("-",TRUE,IFERROR(A1/B1,""))',
    ],
  ])('%s', (formula, text) => {
    expectText('excel', formula, text);
  });
  test.each([
    '=IF(IFERROR(A1/B1),1,2)',
    '=LET(x,IFERROR(A1/B1),x)',
    '=SUM(IFERROR(A1/B1),1)',
    '=IFERROR(A1/B1)=0',
  ])('%s: Excel has no empty cell for it', (formula) => {
    const { refused, result } = convertTo('excel', formula);
    expect(result).toBe('');
    expect(refused).toMatchObject({ part: 'IFERROR(A1/B1)' });
    expect(refused.why).toContain('empty cell in Google Sheets');
  });
});

describe('R10, R12: only what is there counts', () => {
  test('of two parts that are refused, the first one is named', () => {
    const part = (formula) => convertTo('excel', formula).refused.part;
    expect(part('=QUERY(IMPORTRANGE("a","b"),"x")')).toBe('QUERY');
    expect(part('=IMPORTRANGE("a","b")+QUERY(A1:B2,"x")')).toBe('IMPORTRANGE');
  });
  test.each([
    ['=2*ARRAYFORMULA(-A1:A3)', '=2*(-A1:A3)'],
    ['=2*ARRAYFORMULA(A1:A3%)', '=2*(A1:A3%)'],
    ['=2*ARRAYFORMULA(A1:A3+1)', '=2*(A1:A3+1)'],
    ['=2*ARRAYFORMULA(ABS(A1:A3))', '=2*ABS(A1:A3)'],
    ['=2*ABS(A1)', '=2*ABS(A1)'],
    ['=2*SUM(A1+1)', '=2*SUM(A1+1)'],
  ])('%s keeps together what belongs together', (formula, text) => {
    expectText('excel', formula, text);
  });
  test.each([
    ['=DATE(1900,1,5)', true],
    ['=DATE(1900,2,28)', true],
    ['=DATE(1900,3,5)', false],
    ['=DATE(1901,1,5)', false],
    ['=SUM(1900,1)', false],
  ])('the days that both programs count differently: %s', (formula, isOld) => {
    expect(idsOf('sheets', formula).includes('olddates')).toBe(isOld);
  });
  test.each([
    ['=FILTER(A1:A9,B1:B9>1)', true],
    ['="a""b"&IFNA(FILTER(A1:A9,B1:B9>1),"")', true],
    ['="FILTER("&A1', false],
    ['="say ""FILTER("""&A1', false],
    ["='My FILTER(x'!A1", false],
    ["='It''s FILTER('!A1", false],
  ])('%s needs a newer Excel: %s', (formula, isNewer) => {
    expect(idsOf('excel', formula).includes('version')).toBe(isNewer);
  });
  test('a sheet whose name only looks like a file is no other file', () => {
    const formula = "='My.xlsx plan'!Total";
    expectText('sheets', formula, formula);
  });
  test.each([
    ['=SUM(Sales[Amount])', 'sheets', '=SUM(Sales[Amount])'],
    ['=SUM(Sales[Amount])', 'excel', '=SUM(Sales[Amount])'],
  ])('%s to %s', (formula, to, text) => {
    expectText(to, formula, text);
  });
});

describe('R10: when a formula becomes ARRAYFORMULA', () => {
  test.each([
    ['=INDEX(A1:C9,0,2)*2', true],
    ['=INDEX(A1:C9,,2)*2', true],
    ['=INDEX(A1:C9,2,2)*2', false],
    ['=LET(x,A1:A3,x*2)', true],
    ['=LET(x,A1,y,A1:A3,x*2)', false],
    ['=LET(x,A1,SUM(A1:A3)*x)', false],
    ['=LET(x,A1:A3,y,x*2,y+1)', true],
    ['=SUM(1,2)*2', false],
    ['=LEN(A1:A3)', true],
    ['=A1:A3*2', true],
    ['=A1*2', false],
  ])('%s: %s', (formula, isList) => {
    const { text } = convertTo('sheets', formula);
    expect(text).toBe(isList ? `=ARRAYFORMULA(${formula.slice(1)})` : formula);
  });
});

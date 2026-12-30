// What the mutation tests showed that no other test noticed. The answers come from
// specs/formula-error.md, and from how Excel counts cells.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { CAUSES, causesAreFor, causesOf } from './causes.js';
import { cellOf, factsOf, holds, sizeOf, withoutTexts } from './facts.js';
import {
  answer,
  counts,
  expected,
  nextStep,
  sheet,
  spareFor,
} from './logic.js';
import { count, differ, lookAt, short, withFixed } from './parts.js';

const find = (id, error, formula, { program = 'excel', cell = '' } = {}) =>
  causesOf({ program, error, formula, cell }).find((one) => one.id === id);
const itemOf = (error, formula, parts = {}) => ({
  ...createItem(sheet, 'e1', '2027-05-20T09:00:00.000Z'),
  error,
  formula,
  ...parts,
});
const LOOKUP = '=VLOOKUP(D7,Prices!B3:E40,2,FALSE)';

describe('R10: "The cause" and the answer that filled it in', () => {
  const start = itemOf('na', LOOKUP);
  const found = answer(start, 'space', 'yes', '');

  test.each([
    ['taken away', ''],
    ['"Not this"', 'no'],
  ])("the tool's own words go when the answer is %s", (_, result) => {
    expect(found.cause).toBe('There is a space too many');
    expect(answer(found, 'space', result, '').cause).toBe('');
  });
  test.each(['', 'no'])('words of the visitor stay, for "%s"', (result) => {
    const own = { ...found, cause: 'A space from the website' };
    expect(answer(own, 'space', result, '').cause).toBe(own.cause);
  });
  test('they stay when another cause is answered', () => {
    expect(answer(found, 'sign', 'no', '').cause).toBe(found.cause);
    // Written by hand, without a "This is it".
    const typed = { ...start, cause: CAUSES.space };
    expect(answer(typed, 'space', 'no', '').cause).toBe(CAUSES.space);
  });
  test('a note does not fill in a cause that the visitor emptied', () => {
    const emptied = { ...found, cause: '' };
    const { cause, checks } = answer(emptied, 'space', 'yes', 'LEN gives 6');
    expect(cause).toBe('');
    expect(checks[0]).toMatchObject({ result: 'yes', note: 'LEN gives 6' });
  });
  test('only the answer that changes is another one', () => {
    const two = answer(found, 'sign', 'no', 'No star');
    const { checks } = answer(two, 'space', 'no', 'LEN is right');
    expect(checks.map((one) => [one.cause, one.result, one.note])).toEqual([
      ['space', 'no', 'LEN is right'],
      ['sign', 'no', 'No star'],
    ]);
  });
});

test('an answer that still fits never makes room for another one', () => {
  const now = causesOf(itemOf('na', LOOKUP)).map(({ id }) => id);
  const old = Object.keys(CAUSES).filter((id) => !now.includes(id));
  // The first one fits this formula and has no note. The others have one.
  const checks = [now[0], ...old.slice(0, 19)].map((cause, index) => ({
    id: `c${index}`,
    cause,
    result: 'no',
    note: index === 0 ? '' : 'Seen',
  }));
  expect(spareFor(itemOf('na', LOOKUP, { checks }), now[1]).id).toBe('c1');
});

describe('R3: the callout', () => {
  test.each([
    [
      'na',
      LOOKUP,
      'Check first: is the value of D7 really in the first column of Prices!B3:E40?',
    ],
    ['value', '=D7*2', 'Check first: does =D7+0 show #VALUE! too?'],
    ['div0', '=D7/0', 'Check first: should it really divide by 0?'],
    ['circular', '=SUM(D1:D9)', 'Check first: in which cell is the formula?'],
  ])('%s for %s', (error, formula, message) => {
    expect(nextStep(itemOf(error, formula)).message).toBe(message);
  });
  test('a cell, a function or a range at the start keeps its capitals', () => {
    for (const [cell, message] of [
      [
        'D5',
        'Check first: D5 is in D1:D9, so the formula adds up its own answer.',
      ],
      ['E5', "Check first: E5 isn't in a range of this formula."],
    ])
      expect(
        nextStep(itemOf('circular', '=SUM(D1:D9)', { cell })).message,
      ).toBe(message);
  });
  test('it goes to that check, and marks its part', () => {
    expect(nextStep(itemOf('div0', '=D7/E8')).goTo).toEqual({
      place: 'cause-divide',
      marks: [{ from: 4, to: 6 }],
    });
  });
  const HOW =
    'Calculate a part of the formula at a time, from the inside out, and write down what you find.';
  test('it says so when no cause fits', () => {
    // SUM gives one answer, so it always has room.
    expect(nextStep(itemOf('spill', '=SUM(D2:D9)')).message).toBe(
      `The tool knows no cause that fits this formula. ${HOW}`,
    );
  });
  test('it says that none of them was it', () => {
    const none = causesOf(itemOf('hashes', '')).reduce(
      (item, { id }) => answer(item, id, 'no', ''),
      itemOf('hashes', ''),
    );
    expect(nextStep(none).message).toBe(`None of these was it. ${HOW}`);
  });
});

test('R4: the counts have a name of their own', () => {
  expect(counts(itemOf('hashes', ''))).toEqual([
    { id: 'causes', count: 2, words: 'causes' },
    { id: 'checked', count: 0, words: 'checked' },
  ]);
});

describe('R11: when an error is expected', () => {
  test('a division and an average are both said', () => {
    expect(
      expected(itemOf('div0', '=D7/E8+AVERAGE(F2:F9)', { cause: 'Empty' })),
    ).toBe(
      'If an empty cell is normal here, check for it: `=IF(E8=0,"",D7/E8)`. If no row is normal here, count first: `=IF(COUNT(F2:F9)=0,"",AVERAGE(F2:F9))`. IFERROR hides every error, also the next one that nobody expects.',
    );
  });
  test('only the sentence that fits', () => {
    expect(expected(itemOf('div0', '=D7/E8', { cause: 'Empty' }))).toBe(
      'If an empty cell is normal here, check for it: `=IF(E8=0,"",D7/E8)`. IFERROR hides every error, also the next one that nobody expects.',
    );
    expect(expected(itemOf('div0', '=AVERAGE()', { cause: 'x' }))).toBe(null);
  });
  test('a formula with ; gets an example with ;', () => {
    const item = itemOf('div0', '=ROUND(D7/E8;2,5)', { cause: 'Empty' });
    for (const program of ['excel', 'sheets'])
      expect(expected({ ...item, program })).toContain('`=IF(E8=0;"";D7/E8)`');
  });
});

describe('the example of a check for 0', () => {
  // =IF(E8=0,"",/E8) is 16 characters, so 104 more make 120.
  const formulaOf = (length) => `=${'D'.repeat(length - 16)}/E8`;
  test('it is there up to 120 characters', () => {
    expect(find('divide', 'div0', formulaOf(120)).fix).toContain(
      `\`=IF(E8=0,"",${formulaOf(120).slice(1)})\``,
    );
  });
  test.each([
    ['121 characters', formulaOf(121)],
    ['two lines', '=D7\n/E8'],
  ])('with %s it is in words', (_, formula) => {
    expect(find('divide', 'div0', formula).fix).toBe(
      'Fill it in. If it may be empty, say what should show then, with IF. A "" there is a text, so a calculation with + that uses this cell gives #VALUE!.',
    );
  });
});

describe('R9: an IF that asks for 0', () => {
  test.each([
    // The division is before, behind or outside of the part that is safe.
    '=IF(E8>0,1,D7/E8)',
    '=IF(D7/E8,E8=0,1)',
    '=IF(E8=0,"")+D7/E8',
    '=IFS(E8,D7/E8)',
    '=IF(E8=0,D7/E8,D7/E8)',
  ])('%s can still divide by 0', (formula) => {
    expect(find('divide', 'div0', formula)).toBeDefined();
  });
  test('small letters are the same cell', () => {
    expect(find('divide', 'div0', '=if(e8=0,"",D7/E8)')).toBe(undefined);
    expect(find('divide', 'div0', '=IF(E8,D7/E8)')).toBe(undefined);
  });
});

describe('AC-14: "In cell"', () => {
  const check = (formula, cell) =>
    find('own-cell', 'circular', formula, { cell }).check;
  test.each([
    ['=SUM(D1:D9)', ' d5 ', 'D5 is in `D1:D9`, so the formula adds up'],
    ['= sum(D1:D9)', 'D5', 'D5 is in `D1:D9`, so the formula adds up'],
    ['=D5+1', 'D5', 'D5 is in `D5`, so the formula uses'],
    ['=ROUND(SUM(D1:D9),2)', 'D5', 'D5 is in `D1:D9`, so the formula uses'],
    [
      '=AVERAGE(D1:D9)/SUM(E1:E9)',
      'D5',
      'D5 is in `D1:D9`, so the formula uses',
    ],
    ['=SUM(AA1:AC20)', 'AB12', 'AB12 is in `AA1:AC20`, so the formula adds up'],
    // The range without a sheet is surely on this one.
    [
      '=SUM(Data!D1:D9,D2:D8)',
      'D5',
      'D5 is in `D2:D8`, so the formula adds up',
    ],
    ['=SUM(Sales,D1:D9)', 'D5', 'D5 is in `D1:D9`, so the formula adds up'],
    ['=MAX(ROW(D5),D5)', 'D5', 'D5 is in `D5`, so the formula uses'],
  ])('%s in %s', (formula, cell, words) => {
    expect(check(formula, cell)).toBe(`${words} its own answer.`);
  });
  test('the parts are those on this sheet, or all when there are none', () => {
    const parts = (formula) =>
      find('own-cell', 'circular', formula, { cell: 'D5' }).parts;
    expect(parts('=SUM(Data!D1:D9,D2:D8)')).toEqual(['D2:D8']);
    expect(parts('=SUM(Data!D1:D9)')).toEqual(['Data!D1:D9']);
    expect(parts('=SUM(Sales,E1:E9)')).toEqual(['Sales']);
  });
  test('a range on another sheet', () => {
    expect(check('=SUM(Data!D1:D9)', 'D5')).toBe(
      'D5 is in Data!D1:D9. Is the formula on that sheet? Then it uses its own answer.',
    );
  });
  test.each([
    ['=SUM(Sales,Costs)', 'Sales and Costs stand'],
    ['=OFFSET(A1,1,1)', 'OFFSET(A1,1,1) stands'],
  ])("%s has cells that the formula doesn't show", (formula, words) => {
    expect(check(formula, 'D5')).toBe(
      `The tool can't see which cells ${words} for. Is D5 one of them?`,
    );
  });
  test.each([
    '=SUM(E1:E9)',
    '=SUM([Book.xlsx]Data!D1:D9)',
    '=ROW(D5)',
    '=ROWS(D1:D9)',
    '=COLUMN(D5)',
    '=COLUMNS(D1:F9)',
  ])('%s does not use D5', (formula) => {
    expect(find('own-cell', 'circular', formula, { cell: 'D5' })).toMatchObject(
      {
        check: "D5 isn't in a range of this formula. Look at the next cause.",
        fix: '',
        parts: [],
      },
    );
  });
  test.each(['D', '5', 'D5:D6', 'my D5', 'D5 too', 'XFE1', 'A1048577'])(
    '"%s" is not one cell of a sheet',
    (cell) => {
      expect(
        find('own-cell', 'circular', '=SUM(D1:D9)', { cell }),
      ).toMatchObject({
        check: 'Write one cell at "In cell", such as D10.',
        fix: 'Take the cell out of the range.',
        parts: ['D1:D9'],
      });
    },
  );
  test('only spaces are nothing', () => {
    expect(check('=SUM(D1:D9)', '  ')).toBe(
      'In which cell is the formula? Fill it in at "In cell", and the tool looks whether it is in one of the ranges.',
    );
  });
});

describe('cells and ranges', () => {
  test.each([
    ['A1', 1, 1],
    ['Z9', 26, 9],
    ['AA1', 27, 1],
    [' $ab$12 ', 28, 12],
    // The last cell of a sheet in Excel.
    ['XFD1048576', 16384, 1048576],
  ])('%s is column %i and row %i', (text, column, row) => {
    expect(cellOf(text)).toEqual({ column, row });
  });
  test.each(['', 'A0', 'XFE1', 'A1048577', 'xA1!', 'A1 B2'])(
    '"%s" is no cell',
    (text) => {
      expect(cellOf(text)).toBe(null);
    },
  );

  const partOf = (formula) => lookAt(formula, 'excel').refs[0];
  test.each([
    ['=B2:D9', 8, 3],
    ['=D9:B2', 8, 3],
    ['=B2', 1, 1],
    ['=B:D', 1048576, 3],
    ['=2:4', 3, 16384],
  ])('%s has %i rows and %i columns', (formula, rows, columns) => {
    expect(sizeOf(partOf(formula))).toEqual({ rows, columns });
  });
  test('the size of D2# and of a name is not in the formula', () => {
    expect(sizeOf(partOf('=D2#'))).toBe(null);
    expect(sizeOf(lookAt('=Sales', 'excel').names[0])).toBe(null);
    expect(sizeOf(undefined)).toBe(null);
  });
  test('whole rows and columns hold every cell of theirs', () => {
    expect(holds(partOf('=2:4'), { column: 900, row: 4 })).toBe(true);
    expect(holds(partOf('=2:4'), { column: 1, row: 5 })).toBe(false);
    expect(holds(partOf('=B:D'), { column: 4, row: 9000 })).toBe(true);
    expect(holds(partOf('=B:D'), { column: 5, row: 1 })).toBe(false);
  });
});

test('what is between quotes is no formula, also without the last quote', () => {
  expect(withoutTexts('=A2&"b""c"&D2')).toBe('=A2&      &D2');
  expect(withoutTexts('=A2&"#REF!')).toBe('=A2&      ');
  expect(find('deleted', 'ref', '=D7&"#REF!')).toBe(undefined);
});

describe('which sizes belong together', () => {
  const nodesOf = (formula) => lookAt(formula, 'excel').refs;
  test.each([
    ['XLOOKUP', '=XLOOKUP(1,F2:F9,G2:H9)', false],
    ['XLOOKUP', '=XLOOKUP(1,B1:H1,B2:H4)', false],
    ['XLOOKUP', '=XLOOKUP(1,B1:H1,B2:G4)', true],
    ['XLOOKUP', '=XLOOKUP(1,F2:F9,G2:H8)', true],
    ['FILTER', '=FILTER(D2:F9,E2:E9)', false],
    ['FILTER', '=FILTER(D2:F9,D1:F1)', false],
    ['FILTER', '=FILTER(D2:F9,D1:E1)', true],
    ['SUMPRODUCT', '=SUMPRODUCT(D2:D9,E2:E9,F2:F9)', false],
    // One of the three is enough.
    ['SUMPRODUCT', '=SUMPRODUCT(D2:D9,E2:E9,F2:F8)', true],
    ['SUMPRODUCT', '=SUMPRODUCT(D2:D9,E2:F9)', true],
    ['SUMPRODUCT', '=SUMPRODUCT(D2:D9)', false],
  ])('%s: %s differs is %s', (name, formula, differs) => {
    expect(differ(name, nodesOf(formula))).toBe(differs);
  });
});

test('a part of more than 60 characters is cut', () => {
  expect(short('a'.repeat(60))).toBe('a'.repeat(60));
  expect(short('a'.repeat(61))).toBe(`${'a'.repeat(57)}...`);
});

test('one is "1 row", and thousands have a comma', () => {
  expect(count(1, 'row')).toBe('1 row');
  expect(count(0, 'row')).toBe('0 rows');
  expect(count(1048576, 'row')).toBe('1,048,576 rows');
});

test.each([
  ['B3:E40', '$B$3:$E$40'],
  ['$B3:E$40', '$B$3:$E$40'],
  ['AA10:AB200', '$AA$10:$AB$200'],
  ['Q1!B3:E40', 'Q1!$B$3:$E$40'],
])('%s with its $ is %s', (text, fixed) => {
  expect(withFixed(text)).toBe(fixed);
});

describe('R9: a value goes in a formula to type only when it fits there', () => {
  const said = (value) =>
    find('space', 'na', `=VLOOKUP(${value},F2:G9,2,0)`).check.split(' give')[0];
  test.each([
    ['D7', 'Does `=LEN(D7)`'],
    [' D7 ', 'Does `=LEN(D7)`'],
    // One cell of a range, and of a whole column none that is sure.
    ['D7:D9', 'Does `=LEN(D7)`'],
    ['D:D', 'Does LEN of the cell'],
    ['D7&E7', 'Does `=LEN(D7&E7)`'],
    ['D7&\nE7', 'Does LEN of the cell'],
    [`"${'a'.repeat(38)}"`, `Does \`=LEN("${'a'.repeat(38)}")\``],
    [`"${'a'.repeat(39)}"`, 'Does LEN of the cell'],
  ])('%j', (value, words) => {
    expect(said(value)).toBe(words);
  });
  test('a name that only a LAMBDA has means nothing in a cell', () => {
    const inMap = (value) =>
      find('space', 'na', `=MAP(D2:D9,LAMBDA(a,VLOOKUP(${value},F2:G9,2,0)))`)
        .check;
    expect(inMap('a')).toContain('LEN of the cell');
    expect(inMap('a&E7')).toContain('LEN of the cell');
    expect(inMap('E7')).toContain('`=LEN(E7)`');
  });
});

describe('MATCH with conditions', () => {
  test.each([
    ['=MATCH(TRUE,ISNUMBER(B2:B9),0)', true],
    ['=MATCH(1,Table1[Total],0)', false],
    ['=MATCH(1,TEXTSPLIT(B2,"-"),0)', false],
    ['=MATCH(2,--(B2:B9>5),0)', false],
    ['=MATCH(1,,0)', false],
    ['=MATCH(1)', false],
  ])('%s has them is %s', (formula, has) => {
    expect(lookAt(formula, 'excel').hasConditions).toBe(has);
  });
});

describe('AC-13: the name of a sheet without quotes', () => {
  const found = (formula) => find('sheet-quotes', 'name', formula);
  test('it goes up to the end of the range, and no further', () => {
    const formula = '=Sales May!$B$7:B9+Open';
    expect(found(formula)).toMatchObject({
      fix: "Write 'Sales May'!$B$7:B9.",
      parts: ['Sales May!$B$7:B9'],
      marks: [{ from: 1, to: 18 }],
    });
    // The words of the sheet are no names, and Open is.
    expect(find('named-range', 'name', formula).parts).toEqual(['Open']);
    expect(find('named-range', 'name', '=Open+Sales May!B7').parts).toEqual([
      'Open',
    ]);
  });
  test('nothing behind the !', () => {
    expect(found('=Sales May!').fix).toBe("Write 'Sales May'!.");
    expect(found('=Sales May!+B7').parts).toEqual(['Sales May!']);
  });
  test('a year is a name with a number in front', () => {
    expect(found('=SUM(2026!B2:B9)').fix).toBe("Write '2026'!B2:B9.");
    expect(found('=SUM(May!B2:B9)')).toBe(undefined);
  });
  test('A1 Sheet2!B1 is where two ranges cross', () => {
    expect(found('=D7 May!B2')).toBe(undefined);
  });
});

describe('AC-15: a formula that cannot be read', () => {
  // [ is never closed, so nothing can be seen but the names, the ranges and the functions.
  const BROKEN = '=vlookup(D7}, F2:H9, Sales)*#REF!*[[';
  test('its functions, ranges, names and errors are seen', () => {
    const facts = factsOf(BROKEN, { program: 'excel' });
    expect(facts.isRead).toBe(false);
    const partsOf = (nodes) => nodes.map(facts.wrote);
    expect(partsOf(facts.calls('VLOOKUP'))).toEqual(['vlookup']);
    expect(partsOf(facts.refs)).toEqual(['D7', 'F2:H9']);
    expect(partsOf(facts.names)).toEqual(['Sales']);
    expect(facts.nodes.map(({ type }) => type)).toEqual([
      'call',
      'ref',
      'ref',
      'name',
      'error',
    ]);
    expect(facts.calls('VLOOKUP')[0]).toMatchObject({
      parts: [],
      isLoose: true,
    });
  });
  test.each([
    ['one ) too many', '=VLOOKUP(D7,F2:H9,3,FALSE))'],
    ['one ) too many in the middle', '=VLOOKUP(D7,F2:H9,3,FALSE))+E7'],
    ['no )', '=VLOOKUP(D7,F2:H9,3,FALSE'],
    ['two ) missing', '=ROUND(VLOOKUP(D7,F2:H9,3,FALSE'],
    ['no quote', '=VLOOKUP(D7,F2:H9,3,FALSE)&"x'],
    ['curly quotes', '=VLOOKUP(D7,F2:H9,3,FALSE)&\u201cx\u201d'],
  ])('%s: the lookup keeps its value and its list', (_, formula) => {
    const { check, parts } = find('not-in-list', 'na', formula);
    expect(check).toContain(
      'Is the value of D7 really in the first column of F2:H9?',
    );
    expect(parts).toEqual(['D7', 'F2:H9']);
  });
  test('the place where it stops is marked, unless that is the end', () => {
    expect(find('unclosed', 'text', '=SUM(D2:D9')).toMatchObject({
      parts: ['('],
      marks: [{ from: 4, to: 5 }],
    });
    expect(find('unclosed', 'text', '=SUM(D2:D9))').marks).toEqual([
      { from: 11, to: 12 },
    ]);
  });
});

describe('R8: every place of a part is marked once, from left to right', () => {
  test.each([
    [
      'divide',
      'div0',
      '=D7/E8+E8',
      [
        [4, 6],
        [7, 9],
      ],
    ],
    [
      'divide',
      'div0',
      '=E8+D7/E8',
      [
        [1, 3],
        [7, 9],
      ],
    ],
    [
      'divide',
      'div0',
      '=MOD(D7,E7)/D8',
      [
        [8, 10],
        [12, 14],
      ],
    ],
    [
      'other-cell',
      'na',
      '=D7+E7+D7',
      [
        [1, 3],
        [4, 6],
        [7, 9],
      ],
    ],
  ])('%s in %s: %s', (id, error, formula, marks) => {
    expect(
      find(id, error, formula).marks.map(({ from, to }) => [from, to]),
    ).toEqual(marks);
  });
  test('a cause about nothing marks nothing', () => {
    expect(find('too-big', 'num', '=SQRT(D7)')).toMatchObject({
      parts: [],
      marks: [],
    });
  });
});

test('what is divided by is named in the order of the formula', () => {
  expect(find('divide', 'div0', '=MOD(D8,E8)+D7/E7+QUOTIENT(D9,E9)').ask).toBe(
    'Is E8 or E7 or E9 0 or empty?',
  );
});
test('cells and tables are named in the order of the formula', () => {
  expect(find('other-cell', 'na', '=Table1[Total]+D7').ask).toBe(
    'Does Table1[Total] or D7 show the same error?',
  );
});

test('without an error that it knows, the causes are for the chosen program', () => {
  expect(causesAreFor({ program: 'sheets', error: '' })).toBe(null);
  expect(causesOf({ program: 'excel', error: '', formula: '=D7' })).toEqual([]);
});

// What writing sentences.test.js showed.
describe('a cause fits the formula', () => {
  const list = (error, formula, more) =>
    causesOf({ program: 'excel', error, formula, ...more });
  const cause = (error, formula, id, more) =>
    list(error, formula, more).find((one) => one.id === id);

  test('a percentile of 90% is fine, and PERCENTILE.EXC never takes 0 or 1', () => {
    expect(cause('num', '=PERCENTILE(D2:D9,90%)', 'percentile')).toBe(
      undefined,
    );
    expect(cause('num', '=PERCENTILE(D2:D9,190%)', 'percentile')).toBeDefined();
    expect(cause('num', '=PERCENTILE(D2:D9,1)', 'percentile')).toBe(undefined);
    expect(cause('num', '=PERCENTILE.EXC(D2:D9,1)', 'percentile').check).toBe(
      'Is 1 larger than 0 and smaller than 1? If not, this is it.',
    );
  });
  test('one row or column is repeated, so its size is fine', () => {
    for (const formula of ['=SUM(D2:D9*E1:H1)', '=SUM(D2:D9*E2:F9)'])
      expect(cause('na', formula, 'sizes')).toBe(undefined);
    expect(cause('na', '=SUM(D1:F1*D2:E9)', 'sizes')).toMatchObject({
      ask: 'Do D1:F1 and D2:E9 have the same number of columns?',
      check:
        'Count the columns of each range. D1:F1 has 1 row and 3 columns and D2:E9 has 8 rows and 2 columns.',
      fix: 'Give them the same first and last column.',
    });
  });
  test('it asks for the columns when those differ', () => {
    expect(cause('value', '=XLOOKUP(D7,B1:H1,B2:G4)', 'sizes').ask).toBe(
      'Do the ranges have the same number of columns?',
    );
    expect(cause('value', '=SUMPRODUCT(D2:D9,E2:F9)', 'sizes')).toMatchObject({
      check:
        'Count the columns of each range. D2:D9 has 8 rows and 1 column and E2:F9 has 8 rows and 2 columns.',
      fix: 'Give them the same first and last column.',
    });
    expect(cause('value', '=SUMPRODUCT(D2:D9,E2:F8)', 'sizes').ask).toBe(
      'Do the ranges have the same number of rows and columns?',
    );
  });
  test('each condition of FILTER in Google Sheets has to fit', () => {
    const formula = '=FILTER(D2:D9,E2:E9="x",F2:F8=1)';
    expect(cause('na', formula, 'sizes', { program: 'sheets' }).ask).toBe(
      'Do D2:D9 and F2:F8 have the same number of rows?',
    );
  });
  test('a whole row asks for the cell in the same column', () => {
    expect(list('spill', '=1:1*2')[0].check).toContain('in the same column');
    expect(list('spill', '=D:D*2')[0].check).toContain('on the same row');
  });
  test('with two MATCHes, it is about the first', () => {
    const [near] = list('na', '=MATCH(D7,F2:F9,1)+MATCH(D8,G2:G9,-1)').filter(
      ({ id }) => id === 'near',
    );
    expect(near.check).toBe(
      'Is D7 smaller than all of the list, or is the list out of order? It has to go up.',
    );
  });
  test('only a power that is no whole number asks for below zero', () => {
    expect(cause('num', '=POWER(D7,-1)', 'root')).toBe(undefined);
    expect(cause('num', '=D7^0', 'root').check).toBe(
      "Is D7 0 or empty? 0 to the power 0 isn't possible.",
    );
    expect(cause('num', '=D7^0.5', 'root').check).toBe('Is D7 below zero?');
  });
  test('the words are whole', () => {
    expect(cause('ref', '=OFFSET(B4,,-3)', 'offset').check).toContain(
      'Count from B4: -3 columns to the right.',
    );
    const inCell = list('circular', '=SUM(E1:E9)/D5', { cell: 'D5' });
    expect(JSON.stringify(inCell)).not.toContain('adds up');
    const formula = '=_xlfn.XLOOKUP(D7,F2:F9,G2:G9)';
    expect(cause('name', formula, 'newer').parts).toEqual(['_xlfn.XLOOKUP']);
    const long = `=1/E8+1/TEXTJOIN("${'on '.repeat(40)}",TRUE,D1:D9)`;
    expect(JSON.stringify(list('div0', long))).not.toContain('....');
  });
});

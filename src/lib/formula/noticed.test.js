import { describe, expect, test } from 'vitest';
import { fits, isIn, likelyMeant } from './functions.js';
import { plain, readFormula, sayProblem } from './read.js';
import { bare, numberSame, remember, typedValue } from './tree.js';

// What the mutation tests found without a test on a computer with time to spare. On a
// busy one, tests that took too long hid it.

const tree = (text, options) => {
  const read = readFormula(text, options);
  expect(read.problem, text).toBeUndefined();
  return read.tree;
};
const problem = (text, options) => readFormula(text, options).problem;

describe('functions', () => {
  test('a function is there from its version on, and in its program', () => {
    expect(isIn('NOPE', 'excel')).toBe(false);
    expect(isIn('NOPE', 'sheets')).toBe(false);
    expect(isIn('XLOOKUP', 'excel', '2019')).toBe(false);
    expect(isIn('XLOOKUP', 'excel', '2021')).toBe(true);
    expect(isIn('XLOOKUP', 'excel')).toBe(true);
    expect(isIn('QUERY', 'excel')).toBe(false);
    expect(isIn('QUERY', 'sheets')).toBe(true);
  });

  test.each([
    ['SUMIFS', 3, true],
    ['SUMIFS', 4, false],
    ['SUMIFS', 5, true],
    ['COUNTIFS', 3, false],
    ['IFS', 2, true],
    ['IFS', 3, false],
    ['SWITCH', 4, true],
    ['SUM', 9, true],
    ['ABS', 0, false],
    ['ABS', 2, false],
    ['XLOOKUP', 6, true],
    ['XLOOKUP', 7, false],
    ['NOPE', 1, false],
    ['QUERY', 2, false],
  ])('%s with %i parts in Excel: %s', (name, count, answer) => {
    expect(fits(name, count, 'excel')).toBe(answer);
  });

  test.each([
    ['one letter too few', 'VLOKUP', ['VLOOKUP']],
    ['one too many', 'VOLOKUP', ['VLOOKUP']],
    ['two that changed places at the end', 'VLOOKPU', ['VLOOKUP']],
    ['two that changed places inside', 'AVEARGE', ['AVERAGE']],
    ['small letters', 'roudn', ['ROUND']],
    ['two letters too many', 'VLOOKUPPP', []],
    ['a name that is too short', 'SMU', []],
    ['a short name that is meant', 'SUMM', []],
    ['a function that is there', 'SUMIF', []],
  ])('what was meant: %s', (_, typed, meant) => {
    expect(likelyMeant(typed)).toEqual(meant);
  });
});

describe('what a piece is', () => {
  test('TRUE and FALSE with and without parentheses, and names like them', () => {
    expect(tree('=TRUE()')).toMatchObject({ type: 'yesno', value: true });
    expect(tree('=FALSE()')).toMatchObject({ type: 'yesno', value: false });
    expect(tree('=true')).toMatchObject({ type: 'yesno', value: true });
    expect(tree('=TRUE(1)')).toMatchObject({ type: 'call', name: 'TRUE' });
    expect(tree('=TRUEX()')).toMatchObject({ type: 'call', name: 'TRUEX' });
    expect(tree('=XTRUE()')).toMatchObject({ type: 'call', name: 'XTRUE' });
    expect(tree('=TRUES')).toMatchObject({ type: 'name', name: 'TRUES' });
    expect(tree('=XTRUE')).toMatchObject({ type: 'name', name: 'XTRUE' });
  });

  test('a name of another sheet or file keeps where it is', () => {
    expect(tree('=Sheet1!Total')).toEqual({
      ...{ type: 'name', from: 1, to: 13 },
      ...{ name: 'Total', sheet: 'Sheet1', file: null },
    });
    expect(tree('=[Book2.xlsx]Sheet1!Total')).toMatchObject({
      sheet: 'Sheet1',
      file: 'Book2.xlsx',
    });
    expect(tree('=Total')).toEqual({
      ...{ type: 'name', from: 1, to: 6, name: 'Total' },
    });
    expect(tree("='it''s'!A1")).toMatchObject({ sheet: "it's", file: null });
  });

  test('an error of a sheet, and what stays of a deleted one', () => {
    expect(tree('=Sheet1!#ref!')).toEqual({
      ...{ type: 'error', from: 1, to: 13, value: '#REF!' },
    });
    expect(tree('=#REF!A1')).toMatchObject({ type: 'error', from: 1, to: 8 });
    expect(problem('=#N/A A1')).toMatchObject({ kind: 'odd', at: 6 });
  });

  test('a table, with its rows and its columns', () => {
    const own = (text) => {
      const { table, columns, items, thisRow } = tree(text);
      return [table, columns, items, thisRow];
    };
    expect(own('=Sheet1!Sales[Amount]')).toEqual([
      ...['Sales', ['Amount'], [], false],
    ]);
    expect(own('=Sales[ @Amount ]')).toEqual(['Sales', ['Amount'], [], true]);
    expect(own('=Sales[[#This Row],[Amount]]')).toEqual([
      ...['Sales', ['Amount'], ['#This Row'], true],
    ]);
    expect(own('=Sales[[#All],[A],[B]]')).toEqual([
      ...['Sales', ['A', 'B'], ['#All'], false],
    ]);
    expect(own("=Sales[It'[s]")).toEqual(['Sales', ['It[s'], [], false]);
    expect(own("=Sales['#x]")).toEqual(['Sales', ['#x'], [], false]);
    expect(own('=[Amount]')).toEqual(['', ['Amount'], [], false]);
    expect(own('=Sales[]')).toEqual(['Sales', [], [], false]);
  });

  test('everything that spilled, and only from one cell', () => {
    expect(tree('=Sheet1!B2#')).toMatchObject({ kind: 'spill', to: 11 });
    expect(tree('=Sheet1!B2')).toMatchObject({ kind: 'cell', to: 10 });
    expect(tree('=B2#')).toMatchObject({ kind: 'spill', to: 4 });
    expect(problem('=B2:B9#')).toMatchObject({ kind: 'odd' });
    expect(tree('=ANCHORARRAY(A1:B2)')).toMatchObject({ type: 'call' });
    expect(tree('=ANCHORARRAY(A1)')).toMatchObject({ kind: 'spill' });
  });

  test('the last cell of each program', () => {
    expect(tree('=XFD1048576')).toMatchObject({ type: 'ref' });
    expect(tree('=XFE1')).toMatchObject({ type: 'name' });
    expect(tree('=A1048577')).toMatchObject({ type: 'name' });
    expect(tree('=A1:A1048577')).toMatchObject({ type: 'sign', sign: ':' });
    expect(tree('=XFE1', { program: 'sheets' })).toMatchObject({ type: 'ref' });
  });

  test.each([
    ['=12.25', 12.25],
    ['=12.', 12],
    ['=.75', 0.75],
    ['=1.5e3', 1500],
    ['=1e+12', 1e12],
    ['=25e-10', 25e-10],
  ])('the number %s', (text, value) => {
    expect(tree(text)).toEqual({
      ...{ type: 'number', from: 1, to: text.length, value },
    });
  });
});

describe('what goes together', () => {
  test('a space is only a crossing between two ranges', () => {
    const crossing = { type: 'sign', sign: ' ' };
    expect(tree('=A1:A9 B1:B9')).toMatchObject(crossing);
    expect(tree('=INDEX(A1:B9,2) Total')).toMatchObject(crossing);
    expect(tree('=SUM(A1:A3 (B1:B3))').parts).toMatchObject([crossing]);
    expect(problem('=A1 TRUE')).toEqual({ kind: 'odd', at: 4, sign: '' });
    expect(problem('=A1 "x"')).toEqual({ kind: 'odd', at: 4, sign: '' });
    expect(problem('=SQRT(4) Total')).toEqual({ kind: 'odd', at: 9, sign: '' });
    expect(problem('=1 A1')).toEqual({ kind: 'odd', at: 3, sign: '' });
    expect(problem('=(A1)(B1)')).toEqual({ kind: 'odd', at: 5, sign: '(' });
  });

  test('":" and the comma that joins are between two ranges', () => {
    expect(tree('=INDEX(A1:A9,1):B2')).toMatchObject({ sign: ':' });
    expect(problem('="a":A1')).toEqual({ kind: 'odd', at: 4, sign: ':' });
    expect(problem('=A1:"a"')).toEqual({ kind: 'odd', at: 3, sign: ':' });
    expect(tree('=(A1,B1)').of).toMatchObject({ type: 'sign', sign: ',' });
    expect(tree('=((A1),B1:B2 B2,C1:INDEX(D1:D9,1))').of).toMatchObject({
      sign: ',',
    });
    expect(problem('=(A1,2)')).toEqual({ kind: 'odd', at: 5, sign: '' });
    expect(problem('=(A1+1,B1)')).toEqual({ kind: 'odd', at: 2, sign: '' });
  });

  test('something that is missing is said of the sign in front of it', () => {
    expect(problem('=A1+')).toEqual({ kind: 'missing', at: 3, sign: '+' });
    expect(problem('=A1:')).toEqual({ kind: 'missing', at: 3, sign: ':' });
    expect(problem('=SUM(-,1)')).toEqual({ kind: 'missing', at: 5, sign: '-' });
    expect(problem('=IF(A1,=2)')).toEqual({
      kind: 'missing',
      at: 6,
      sign: ',',
    });
    expect(problem('=()')).toEqual({ kind: 'odd', at: 2, sign: ')' });
    expect(problem('={}')).toEqual({ kind: 'odd', at: 2, sign: '}' });
    expect(problem('=1%*')).toEqual({ kind: 'missing', at: 3, sign: '*' });
  });

  test('an empty part, at the start and at the end', () => {
    const types = (text) => tree(text).parts.map(({ type }) => type);
    expect(types('=SUM(A1,)')).toEqual(['ref', 'empty']);
    expect(types('=SUM(,A1)')).toEqual(['empty', 'ref']);
    expect(types('=RAND()')).toEqual([]);
  });

  test('two formulas, and one with a comparison on its second line', () => {
    expect(problem('=1\n=2')).toEqual({ kind: 'several', at: 3, count: 2 });
    expect(problem('=1\n=2\n=3')).toMatchObject({ count: 3 });
    expect(tree('=A1\n+(1\n=2)')).toMatchObject({ sign: '+' });
    expect(tree('=SUM({1,2})\n+(1\n=2)')).toMatchObject({ sign: '+' });
    expect(tree('A1\n=2')).toMatchObject({ sign: '=' });
    expect(tree('=A1 =2')).toMatchObject({ sign: '=' });
    expect(problem('=SUM(1)\n=2')).toMatchObject({ kind: 'several' });
    expect(problem('={1}\n=2')).toMatchObject({ kind: 'several' });
  });
});

describe('names of the formula itself', () => {
  test('a LAMBDA with an optional part', () => {
    expect(tree('=LAMBDA(x,[y],x+y)(1)').what.parts.slice(0, 2)).toEqual([
      { type: 'name', from: 8, to: 9, name: 'x', isOwn: true },
      {
        ...{ type: 'name', from: 10, to: 13, name: 'y' },
        ...{ isOptional: true, isOwn: true },
      },
    ]);
  });

  test('what is no name', () => {
    const odd = (at, name) => ({ kind: 'odd', at, sign: '', name });
    expect(problem('=LAMBDA(1,2)')).toEqual(odd(8, 'LAMBDA'));
    expect(problem('=LAMBDA(x,A[y],x)')).toEqual(odd(10, 'LAMBDA'));
    expect(problem('=LAMBDA([a],[[b],[c]],1)')).toEqual(odd(12, 'LAMBDA'));
    expect(problem('=LET(5,1,2)')).toEqual(odd(5, 'LET'));
    expect(problem('=LET(Sheet1!x,1,2)')).toEqual(odd(5, 'LET'));
  });
});

describe('a comma in a number', () => {
  const how = (text) => {
    const { decimalComma, note } = readFormula(text);
    return [decimalComma, note];
  };
  test.each([
    ['=ABS(1,5)', true, 'Read as one number: 1,5.'],
    ['=ABS(1,5e2)', true, 'Read as one number: 1,5e2.'],
    ['=ABS(12,34e-10)', true, 'Read as one number: 12,34e-10.'],
    ['=SUM(1,5)', false, 'Read as two numbers, 1 and 5.'],
    ['=SUM(1,5)+SUM(A1)', false, 'Read as two numbers, 1 and 5.'],
    ['=SUM(1,5)+SUM(2,6)', false, 'Read as two numbers, 1 and 5.'],
    ['=SUM(1.5,2)', false, null],
    ['=SUM(1,5)*1.5', false, null],
    ['=SUM(A1,1,5)', false, null],
    ['=SUM(1, 5)', false, null],
    ['={1,5}', false, null],
    ['=SUM({1,5})', false, null],
    ['=SUM({1,5},2,6)', false, null],
    ['=ROUND(1,5)', false, null],
    ['=1,5+2', true, null],
    ['=SUM(1;2,5)', true, null],
    ['={1\\2}', true, null],
    ['={1;2}', false, null],
  ])('%s', (text, decimalComma, note) => {
    expect(how(text)).toEqual([decimalComma, note]);
  });

  test('with a space it is no number, so there is one part too many', () => {
    expect(problem('=ABS(1, 5)')).toEqual({
      kind: 'parts',
      at: 1,
      name: 'ABS',
    });
    expect(problem('=ABS(A1,5)')).toEqual({
      kind: 'parts',
      at: 1,
      name: 'ABS',
    });
    expect(problem('=SUM(1;ABS(1;2))')).toMatchObject({ kind: 'parts', at: 7 });
  });

  test('and with ";" between the parts, a comma that is none is said', () => {
    expect(problem('=SUM(1;2,A1)')).toEqual({
      kind: 'mixed',
      at: 8,
      sign: ',',
    });
  });
});

describe('what is in front and behind', () => {
  test.each([
    ["  '=SUM(A1)", 'call'],
    ["'  =A1", 'ref'],
    ["'x'!A1", 'ref'],
    ['  =  A1  ', 'ref'],
    ['{ =A1 }', 'array'],
    ['{=SUM({1,2})}', 'array'],
    ['{1,2}', 'list'],
    ['=SUM({1,2})', 'call'],
  ])('%j', (text, type) => {
    expect(tree(text).type).toBe(type);
  });

  test('nothing at all', () => {
    for (const text of ['', '=', '  ', "'", '{=}'])
      expect(problem(text)).toMatchObject({ kind: 'empty' });
  });
});

describe('the sentences', () => {
  const say = (text) => sayProblem(problem(text));
  test.each([
    ['', "Paste the formula you want to understand. It's never calculated."],
    [
      '=\u201cNorth\u201d',
      'The \u201c at character 2 is a curly quote. A formula only takes straight ones: "',
    ],
    [
      '=SUM([Amount)',
      'The bracket at character 6 is never closed, so nothing is explained yet.',
    ],
    [
      '=Sheet1!Sales[Amount',
      'The bracket at character 14 is never closed, so nothing is explained yet.',
    ],
    [
      '=SUM(1;2,A1)',
      'This formula has ";" between its parts, so the comma at character 9 can\'t be read. Use one of the two.',
    ],
    [
      '=1 2',
      "The part at character 4 can't be there. Is a sign missing, or is there one too many?",
    ],
  ])('%j', (text, words) => {
    expect(say(text)).toBe(words);
  });
});

describe('the same words', () => {
  test('spaces and letter case count in a text, and not around it', () => {
    expect(plain(' a b " c d" \'my s\'!a1 t[ x y ]')).toBe(
      'AB" c d"\'MY S\'!A1T[ X Y ]',
    );
    expect(plain('a\u00a0 b')).toBe('AB');
  });

  // The same number for the same words.
  const same = (text, options) => {
    const top = tree(text);
    const numbers = numberSame(top, text, options);
    return numbers.get(top.left) === numbers.get(top.right);
  };
  test.each([
    ['=(A1)=a1', true],
    ['=+A1=A1', true],
    ['=-A1=A1', false],
    ['="a"="A"', false],
    ['="1"=1', false],
    ['=SUM(A1)=MAX(A1)', false],
    ['=(A1+B1)=(A1-B1)', false],
    ['=(A1+B1)=(a1 + b1)', true],
    ['={1,2;3,4}={1,2,3,4}', false],
    ['={1,2;3,4}={1,2;3,4}', true],
    ['=$A1=A1', false],
  ])('%s: %s', (text, answer) => {
    expect(same(text)).toBe(answer);
  });
  test('by cell, a "$" makes no difference, except in the name of a sheet', () => {
    expect(same('=$A1=A1', { byCell: true })).toBe(true);
    expect(same("='$x'!$A1='$x'!A1", { byCell: true })).toBe(true);
    expect(same("='$x'!A1='x'!A1", { byCell: true })).toBe(false);
  });

  test('what is typed, also in parentheses or with a sign in front', () => {
    const value = (text) => typedValue(tree(text));
    expect(value('=5')).toBe(5);
    expect(value('=(5)')).toBe(5);
    expect(value('=+5')).toBe(5);
    expect(value('=-(5)')).toBe(-5);
    expect(value('=@5')).toBeUndefined();
    expect(value('=-A1')).toBeUndefined();
    expect(value('{=5}')).toBe(5);
    expect(value('=TRUE')).toBe(true);
    expect(bare(tree('{=(A1)}')).type).toBe('ref');
    expect(bare(tree('=-A1')).type).toBe('before');
  });

  test('the last answers are kept, and the oldest one goes', () => {
    const asked = [];
    const work = remember((text) => {
      asked.push(text);
      return text;
    }, 2);
    for (const text of ['a', 'a', 'b', 'a', 'c', 'b', 'c', 'a']) work(text);
    expect(asked).toEqual(['a', 'b', 'c', 'a']);
    work('a', { program: 'sheets' });
    expect(asked).toHaveLength(5);
  });
});

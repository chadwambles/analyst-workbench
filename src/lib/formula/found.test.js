// What reviews found after read.test.js was written.
import { describe, expect, test } from 'vitest';
import { allNodes, readFormula, sameWords, sayProblem } from './read.js';

const SHEETS = { program: 'sheets' };
const read = (text, options) => {
  const { problem, tree } = readFormula(text, options);
  expect(problem).toBeUndefined();
  return tree;
};
const typesOf = (text, options) =>
  allNodes(read(text, options)).map(({ type }) => type);

describe('"\\" between two columns of a list', () => {
  test.each([
    ['={TRUE\\FALSE}', ['list', 'yesno', 'yesno']],
    ['={A1\\B1}', ['list', 'ref', 'ref']],
    ['={1\\A1}', ['list', 'number', 'ref']],
    [
      '=VLOOKUP(D2;{B2:B\\A2:A};2;FALSE)',
      ['call', 'ref', 'list', 'ref', 'ref', 'number', 'yesno'],
    ],
  ])('%s', (text, types) => {
    expect(typesOf(text, SHEETS)).toEqual(types);
  });

  test('a name of LET is found in it', () => {
    const names = allNodes(read('=LET(a;A1;b;B1;{a\\b})', SHEETS)).filter(
      ({ type }) => type === 'name',
    );
    expect(names.map(({ isOwn }) => isOwn)).toEqual([true, true, true, true]);
  });
});

describe('AC-13: more than one formula', () => {
  test.each([
    ['=A1\n=B1\n=C1', 3, 4],
    ['=A1+1\r\n=B1+1', 2, 7],
    ['=SUM(A1:A3)\n\n  =MAX(A1:A3)', 2, 15],
  ])('%j', (text, count, at) => {
    const { problem } = readFormula(text);
    expect(problem).toEqual({ kind: 'several', count, at });
    expect(sayProblem(problem)).toBe(
      `These are ${count} formulas. Paste one at a time, or import them as a list.`,
    );
  });

  test.each(['=IF(A1\n=B1,1,2)', 'A1\n=B1', '="a\n=b"', '=A1=B1'])(
    'one formula: %j',
    (text) => {
      read(text);
    },
  );
});

describe('":" and "," between ranges', () => {
  test.each([
    ['=SUM(A1:"x")', 7],
    ['=A1:5.5', 3],
    ['=SUM((1,"a"))', 6],
  ])('%s can not be read', (text, at) => {
    expect(readFormula(text).problem).toMatchObject({ kind: 'odd', at });
  });

  test.each([
    '=SUM((A1:A5,C1:C5))',
    '=SUM(A1:INDEX(A1:A9,3))',
    '=SUM(#REF!:A3)',
    '=SUM(A1:first)',
    '=SUM((A1):(A5))',
  ])('%s can', (text) => {
    read(text);
  });

  test('a range to the end of a row', () => {
    const [, ref] = allNodes(read('=SUM(B2:2)', SHEETS));
    expect(ref).toMatchObject({ type: 'ref', kind: 'open' });
  });

  test.each(['=SUM(A1.:.A9)', '=SUM(A2:.A9)', '=SUM(A.:.A)'])(
    'without the empty rows: %s',
    (text) => {
      const [, ref] = allNodes(read(text));
      expect(ref).toMatchObject({ type: 'ref', isTrimmed: true });
    },
  );
});

describe('a decimal comma that nothing else shows', () => {
  test.each([
    ['=ABS(1,5)', [1.5], 'Read as one number: 1,5.'],
    ['=INT(A1*1,21)', [1.21], 'Read as one number: 1,21.'],
    ['=SUM(1,5)*1,21', [1.5, 1.21], null],
  ])('%s', (text, numbers, note) => {
    const result = readFormula(text);
    expect(
      allNodes(result.tree)
        .filter(({ type }) => type === 'number')
        .map(({ value }) => value),
    ).toEqual(numbers);
    expect(result.note).toBe(note);
  });

  test('still too many parts', () => {
    expect(readFormula('=IF(1,2,3,4,5)').problem.kind).toBe('parts');
  });
});

describe('what is in another file, or was deleted', () => {
  test.each([
    ['=#REF!A1', ['error']],
    ['=SUM(#REF!A:B)', ['call', 'error']],
    ['=SUM(Book2.xlsx!Sales[Amount])', ['call', 'table']],
  ])('%s', (text, types) => {
    expect(typesOf(text)).toEqual(types);
  });

  test('a function', () => {
    expect(read('=PERSONAL.XLSB!MyTax(A1)')).toMatchObject({
      type: 'call',
      name: 'PERSONAL.XLSB!MYTAX',
    });
  });
});

test('a LAMBDA of LET that gives another one', () => {
  read('=LET(f,LAMBDA(x,LAMBDA(y,x+y)),f(1)(2))');
});

test('a column with a # in its name', () => {
  const [, table] = allNodes(read("=SUM(Sales['# of units])"));
  expect(table).toMatchObject({ columns: ['# of units'], items: [] });
});

test('letters with a mark behind them', () => {
  expect(read('=cafe\u0301')).toMatchObject({ type: 'name' });
});

test('a space in the name of a column counts', () => {
  expect(sameWords('Sales[Unit price]', 'Sales[Unitprice]')).toBe(false);
  expect(sameWords('SUM( Sales[Amount] )', 'sum(sales[amount])')).toBe(true);
});

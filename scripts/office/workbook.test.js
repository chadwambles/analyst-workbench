import { expect, test } from 'vitest';
import { differences, valuesIn } from './calculate.js';
import { forFile, makeWorkbook } from './workbook.js';

test.each([
  ['=XLOOKUP(A1,B:B,C:C)', '_xlfn.XLOOKUP(A1,B:B,C:C)'],
  ['=SUM(filter(A:A,B:B>1))', 'SUM(_xlfn._xlws.FILTER(A:A,B:B>1))'],
  ['=IFS(A1="IFS(",1)', '_xlfn.IFS(A1="IFS(",1)'],
  ["='LET(a)'!A1", "'LET(a)'!A1"],
  ['=SUMIFS(A:A,B:B,1)+MYLET(1)', 'SUMIFS(A:A,B:B,1)+MYLET(1)'],
])('%s in a file', (formula, text) => {
  expect(forFile(formula)).toBe(text);
});

test('the names that LET makes have a mark of their own', () => {
  expect(forFile('=LET(x,A1,x*2&"x")', ['x'])).toBe(
    '_xlfn.LET(_xlpm.x,A1,_xlpm.x*2&"x")',
  );
});

test('a workbook holds what was put in it, in the order of a file', () => {
  const cells = { B10: 1, B9: 'a & <b>', AA1: true, C1: { date: 5 }, A1: null };
  const file = makeWorkbook([
    { name: 'One "a" & b', cells },
    { name: 'Two', cells: { A1: { formula: '=1<2' } } },
  ]);
  expect(valuesIn(file)).toEqual({
    'One "a" & b': { C1: 5, AA1: true, B9: 'a & <b>', B10: 1 },
    Two: {},
  });
});

test('what differs is named, and a last digit is not a difference', () => {
  expect(differences({ A1: 0.3, A2: 0 }, { A1: 0.1 + 0.2, A2: 0 })).toEqual([]);
  expect(differences({ A1: 1, A2: null }, { A2: 0 })).toHaveLength(2);
  expect(differences({ A1: null }, {})).toEqual([]);
  // The code of the product beside it.
  expect(
    differences({ A1: 4006381333931 }, { A1: 4006381333932 }),
  ).toHaveLength(1);
});

test('nothing to compare is a mistake in the test', () => {
  expect(() => differences({ A1: 1 }, undefined)).toThrow('no such sheet');
  expect(() => differences({}, {})).toThrow('Nothing was expected');
  expect(() => differences({ A1: undefined }, {})).toThrow('missing');
  expect(() => differences({ A1: 1 / 0 }, { A1: 5 })).toThrow('no number');
});

test.each([[NaN], [Infinity], ['a\u0000'], [{ formla: '=1' }]])(
  '%j can not be in a workbook',
  (value) => {
    expect(() => makeWorkbook([{ name: 'One', cells: { B2: value } }])).toThrow(
      "B2 can't hold",
    );
  },
);

import process from 'node:process';
import { describe, expect, test } from 'vitest';
import { allNodes, readFormula, sameWords, sayProblem } from './read.js';

const SHEETS = { program: 'sheets' };
const wordsOf = (text, { from, to }) => text.slice(from, to);

// A tree in short. NAME(a; b) is a function, (a + b) a sign, [-a] a sign in
// front, [a%] a percent, <a> parentheses, {a | b / c | d} a list and _ an empty
// part. Cells, names, tables and errors are cut from the formula by their place.
const draw = (text, node) => {
  const one = (part) => draw(text, part);
  const all = (parts) => parts.map(one).join('; ');
  switch (node.type) {
    case 'call':
      return `${node.name}(${all(node.parts)})`;
    case 'apply':
      return `${one(node.what)} with (${all(node.parts)})`;
    case 'empty':
      return '_';
    case 'number':
      return String(node.value);
    case 'text':
      return `"${node.value}"`;
    case 'yesno':
      return node.value === true ? 'TRUE' : 'FALSE';
    case 'list':
      return `{${node.rows.map((row) => row.map(one).join(' | ')).join(' / ')}}`;
    case 'sign':
      return `(${one(node.left)} ${node.sign} ${one(node.right)})`;
    case 'before':
      return `[${node.sign}${one(node.of)}]`;
    case 'percent':
      return `[${one(node.of)}%]`;
    case 'group':
      return `<${one(node.of)}>`;
    case 'array':
      return `{=${one(node.of)}}`;
    default:
      return wordsOf(text, node);
  }
};
const read = (text, options) => {
  const { problem, tree } = readFormula(text, options);
  expect(problem).toBeUndefined();
  return tree;
};
const shown = (text, options) => draw(text, read(text, options));
const problemOf = (text, options) => {
  const { problem, tree } = readFormula(text, options);
  expect(tree).toBeUndefined();
  return problem;
};

describe('AC-6: what is in front and in between', () => {
  test.each([
    ['with =', '=SUM(A1,B1)'],
    ['without =', 'SUM(A1,B1)'],
    ['an apostrophe', "'=SUM(A1,B1)"],
    ['an apostrophe without =', "'SUM(A1,B1)"],
    ['spaces', '  = SUM( A1 , B1 )  '],
    ['line breaks', '\n=SUM(\n  A1,\n  B1\n)\n'],
    ['line breaks of Windows', '=SUM(\r\n\tA1,\r\n\tB1)\r\n'],
    ['small letters', '=sum(A1,B1)'],
  ])('%s is read the same', (_, text) => {
    const tree = read(text);
    expect(draw(text, tree)).toBe('SUM(A1; B1)');
    // Every place counts from the start of the text as given.
    expect(tree.from).toBe(text.search(/sum/i));
    expect(tree.to).toBe(text.indexOf(')') + 1);
    expect(tree.parts[0].from).toBe(text.indexOf('A1'));
    expect(tree.parts[1].from).toBe(text.indexOf('B1'));
  });

  test('a sheet in quotes at the start is not an apostrophe in front', () => {
    const texts = ["='My sheet'!A1", "'My sheet'!A1", "'='My sheet'!A1"];
    for (const text of texts) {
      const tree = read(text);
      expect(tree).toMatchObject({ type: 'ref', sheet: 'My sheet' });
      expect(wordsOf(text, tree)).toBe("'My sheet'!A1");
    }
  });

  test.each([
    ['a minus', '-A1', '[-A1]'],
    ['a plus', '+A1', '[+A1]'],
    ['an @', '@A1:A9', '[@A1:A9]'],
  ])('%s can come first, with and without =', (_, text, expected) => {
    expect(shown(text)).toBe(expected);
    expect(shown(`=${text}`)).toBe(expected);
  });

  test('the braces of an older Excel', () => {
    const text = '{=SUM(A1:A3*2)}';
    const tree = read(text);
    expect(tree).toMatchObject({ type: 'array', from: 0, to: text.length });
    expect(wordsOf(text, tree.of)).toBe('SUM(A1:A3*2)');
    expect(shown(text)).toBe('{=SUM((A1:A3 * 2))}');
    expect(shown(`'${text}`)).toBe('{=SUM((A1:A3 * 2))}');
  });

  test.each(['', '=', '   ', '\n', "'", "'=", ' = '])(
    'nothing in %j is empty',
    (text) => {
      expect(problemOf(text)).toMatchObject({ kind: 'empty', at: 0 });
    },
  );
});

describe('AC-7: two ways to write a list', () => {
  test('both ways give the same', () => {
    const comma = '=IF(A1>1,"a","b")';
    const semicolon = '=IF(A1>1;"a";"b")';
    expect(shown(comma)).toBe('IF((A1 > 1); "a"; "b")');
    expect(shown(semicolon)).toBe('IF((A1 > 1); "a"; "b")');
    expect(readFormula(comma).decimalComma).toBe(false);
    expect(readFormula(semicolon).decimalComma).toBe(true);
  });

  test.each([
    ['one and a half', '=ROUND(1,5;0)', 'ROUND(1.5; 0)'],
    ['two of them', '=SUM(1,5;22,75)', 'SUM(1.5; 22.75)'],
    ['deeper', '=IF(A1;SUM(B1*1,21;2);0)', 'IF(A1; SUM((B1 * 1.21); 2); 0)'],
    ['outside every function', '=A1*1,21', '(A1 * 1.21)'],
    ['in parentheses alone', '=(1,5+A1)*2', '(<(1.5 + A1)> * 2)'],
    ['in a list', '=SUM({1,5\\2;3\\4};1)', 'SUM({1.5 | 2 / 3 | 4}; 1)'],
    ['in rows', '=SUM({1,5;2};1)', 'SUM({1.5 / 2}; 1)'],
  ])('a decimal comma: %s', (_, text, expected) => {
    expect(shown(text)).toBe(expected);
    expect(readFormula(text)).toMatchObject({ decimalComma: true, note: null });
  });

  test.each([
    ['in a text', '=IF(A1=";","a;b","c")', 'IF((A1 = ";"); "a;b"; "c")'],
    ['in a list', '=INDEX({1,2;3,4},1,2)', 'INDEX({1 | 2 / 3 | 4}; 1; 2)'],
    ['in a sheet name', "=SUM('a;b'!A1,2)", "SUM('a;b'!A1; 2)"],
  ])('a ; %s says nothing about it', (_, text, expected) => {
    expect(shown(text)).toBe(expected);
    expect(readFormula(text)).toMatchObject({
      decimalComma: false,
      note: null,
    });
  });

  test.each([
    ['in a text', '=IF(A1="1,5";"a,b";2)', 'IF((A1 = "1,5"); "a,b"; 2)'],
    ['in a sheet name', "=SUM('a,b'!A1;2)", "SUM('a,b'!A1; 2)"],
  ])('a comma %s is no decimal comma', (_, text, expected) => {
    expect(shown(text)).toBe(expected);
  });

  test.each([
    ['=SUM(1,5)', 'SUM(1; 5)', 'Read as two numbers, 1 and 5.'],
    ['=SUM(10,25)', 'SUM(10; 25)', 'Read as two numbers, 10 and 25.'],
    ['=2*MAX(0,5)', '(2 * MAX(0; 5))', 'Read as two numbers, 0 and 5.'],
  ])('%s could be both, and says so', (text, expected, note) => {
    expect(shown(text)).toBe(expected);
    expect(readFormula(text)).toMatchObject({ note, decimalComma: false });
  });

  // Each of these can be read in one way only.
  test.each([
    ['another comma is between parts', '=VLOOKUP(A2,B:C,2,0)'],
    ['a cell in front', '=SUM(A1,5)'],
    ['a cell behind', '=SUM(1,A5)'],
    ['a space behind it', '=SUM(1, 5)'],
    ['a point in the number', '=SUM(1.5,2)'],
    ['one part is too few', '=ROUND(1,5)'],
    ['no comma', '=SUM(A1)'],
  ])('no note when %s', (_, text) => {
    expect(readFormula(text).problem).toBeUndefined();
    expect(readFormula(text).note).toBeNull();
  });
});

// A place as [column, row], with $ in front of what is fixed.
const placeOf = ({ column, row, columnFixed, rowFixed }) =>
  `${columnFixed ? '$' : ''}${column}, ${rowFixed ? '$' : ''}${row}`;

describe('AC-8: cells and ranges', () => {
  test.each([
    ['A1', 'cell', '1, 1', '1, 1'],
    ['a1', 'cell', '1, 1', '1, 1'],
    ['$A$1', 'cell', '$1, $1', '$1, $1'],
    ['$B7', 'cell', '$2, 7', '$2, 7'],
    ['B$7', 'cell', '2, $7', '2, $7'],
    ['Z1', 'cell', '26, 1', '26, 1'],
    ['AA1', 'cell', '27, 1', '27, 1'],
    // 1 x 676 + 2 x 26 + 3
    ['ABC1', 'cell', '731, 1', '731, 1'],
    // 20 x 676 + 1 x 26 + 24
    ['TAX2027', 'cell', '13570, 2027', '13570, 2027'],
    // 24 x 676 + 6 x 26 + 4
    ['XFD1048576', 'cell', '16384, 1048576', '16384, 1048576'],
    ['A1:B9', 'range', '1, 1', '2, 9'],
    ['$A$2:A2', 'range', '$1, $2', '1, 2'],
    ['A:A', 'columns', '1, null', '1, null'],
    ['$A:C', 'columns', '$1, null', '3, null'],
    ['2:2', 'rows', 'null, 2', 'null, 2'],
    ['$2:$15', 'rows', 'null, $2', 'null, $15'],
    ['A2:A', 'open', '1, 2', '1, null'],
    ['$A$2:$C', 'open', '$1, $2', '$3, null'],
  ])('%s', (words, kind, start, end) => {
    const text = `=SUM(B5,${words})`;
    for (const options of [undefined, SHEETS]) {
      const node = read(text, options).parts[1];
      expect(node).toMatchObject({
        type: 'ref',
        kind,
        sheet: null,
        file: null,
      });
      expect(placeOf(node.start)).toBe(start);
      expect(placeOf(node.end)).toBe(end);
      expect(node.from).toBe(text.indexOf(words));
      expect(node.to).toBe(text.indexOf(words) + words.length);
    }
  });

  test.each([
    ['A1#', null, '1, 1'],
    ['$B$2#', null, '$2, $2'],
    ['Sheet2!C3#', 'Sheet2', '3, 3'],
  ])('%s is everything that spilled', (words, sheet, start) => {
    const text = `=SUM(${words})`;
    const [node] = read(text).parts;
    expect(node).toMatchObject({ type: 'ref', kind: 'spill', sheet });
    expect(placeOf(node.start)).toBe(start);
    expect(wordsOf(text, node)).toBe(words);
  });

  test.each([
    ['Sheet2!A1', 'cell', 'Sheet2', null],
    ['Größe!A1', 'cell', 'Größe', null],
    ["'My sheet'!A1:B9", 'range', 'My sheet', null],
    ["'My sheet'!A:A", 'columns', 'My sheet', null],
    ["'It''s mine'!A1", 'cell', "It's mine", null],
    ["'a (b), c; \"d'!A1", 'cell', 'a (b), c; "d', null],
    ["'Café 😀'!A1", 'cell', 'Café 😀', null],
    ['[Book2.xlsx]Sheet1!A1', 'cell', 'Sheet1', 'Book2.xlsx'],
    ["'[My book.xlsx]My sheet'!A1", 'cell', 'My sheet', 'My book.xlsx'],
    ['Jan:Dec!B2', 'cell', 'Jan:Dec', null],
    ["'Jan:Dec'!B2", 'cell', 'Jan:Dec', null],
    ["'Jan 26:Dec 26'!B2:B9", 'range', 'Jan 26:Dec 26', null],
  ])('%s is on another sheet', (words, kind, sheet, file) => {
    const text = `=SUM(B5,${words},"x")`;
    const node = read(text).parts[1];
    expect(node).toMatchObject({ type: 'ref', kind, sheet, file });
    expect(wordsOf(text, node)).toBe(words);
  });

  test('a file with a folder', () => {
    const text = "='C:\\Files\\[Book2.xlsx]Sheet1'!A1";
    const tree = read(text);
    expect(tree).toMatchObject({ type: 'ref', kind: 'cell', sheet: 'Sheet1' });
    expect(tree.file).toMatch(/Book2\.xlsx$/);
    expect(tree.file).not.toMatch(/[[\]']/);
    expect(wordsOf(text, tree)).toBe(text.slice(1));
  });
});

describe('AC-8: names', () => {
  test.each([
    'Rate',
    'tax_rate',
    '_total',
    'Sales.2026',
    'Größe',
    'XFE1',
    'XFD1048577',
    'TAX2027000',
    'ABCD1',
    'R1C1',
    'TRUENESS',
    `long${'x'.repeat(200)}`,
  ])('%s is a name', (name) => {
    const text = `=SUM(1.5,${name})`;
    const node = read(text).parts[1];
    expect(node).toMatchObject({ type: 'name', name });
    expect(node.isOwn).toBeFalsy();
    expect(wordsOf(text, node)).toBe(name);
  });

  test('a function with a name like a cell is a function', () => {
    expect(shown('=LOG10(A1)')).toBe('LOG10(A1)');
    expect(shown('=MYTAX(A1,,2)')).toBe('MYTAX(A1; _; 2)');
    expect(shown('=MYTAX()')).toBe('MYTAX()');
  });

  test('a function keeps how it was written', () => {
    expect(read('=Sum(A1)')).toMatchObject({ name: 'SUM', written: 'Sum' });
    expect(read('=rank.eq(A1,B:B)')).toMatchObject({ name: 'RANK.EQ' });
  });
});

describe('AC-8: tables', () => {
  test.each([
    ['Sales[Amount]', 'Sales', ['Amount'], [], false],
    ['Sales[Unit price]', 'Sales', ['Unit price'], [], false],
    ['Sales[Größe]', 'Sales', ['Größe'], [], false],
    ['Sales[@Amount]', 'Sales', ['Amount'], [], true],
    ['Sales[@[Unit price]]', 'Sales', ['Unit price'], [], true],
    ['[@Amount]', '', ['Amount'], [], true],
    ['Sales[#All]', 'Sales', [], ['#All'], false],
    ['Sales[[#Totals],[Amount]]', 'Sales', ['Amount'], ['#Totals'], false],
    [
      'Sales[[#Headers],[#Data],[Amount]]',
      'Sales',
      ['Amount'],
      ['#Headers', '#Data'],
      false,
    ],
    ['Sales[[Price, net (x)]]', 'Sales', ['Price, net (x)'], [], false],
  ])('%s', (words, table, columns, items, thisRow) => {
    const text = `=SUM(B5,${words},2)`;
    const { parts } = read(text);
    expect(parts).toHaveLength(3);
    expect(parts[1]).toMatchObject({ type: 'table', table, columns, items });
    expect(parts[1].thisRow).toBe(thisRow);
    expect(wordsOf(text, parts[1])).toBe(words);
  });
});

describe('AC-8: values and lists', () => {
  test.each([
    ['0', 0],
    ['1.5', 1.5],
    ['.5', 0.5],
    ['1E5', 100000],
    ['1.5e-3', 0.0015],
    ['2E+3', 2000],
    ['999999999999999', 999999999999999],
  ])('the number %s', (words, value) => {
    const text = `=SUM(A1,${words})`;
    const node = read(text).parts[1];
    expect(node).toMatchObject({ type: 'number', value });
    expect(wordsOf(text, node)).toBe(words);
  });

  test.each([
    ['an empty one', '""', ''],
    ['only spaces', '"  "', '  '],
    ['signs of a formula', '"),(;{}[]\'%=A1"', "),(;{}[]'%=A1"],
    ['two quotes', '"say ""hi"""', 'say "hi"'],
    ['only a quote', '""""', '"'],
    ['a line break', '"a\nb"', 'a\nb'],
    ['accents and an emoji', '"é 😀"', 'é 😀'],
  ])('a text: %s', (_, words, value) => {
    const text = `=MYTAX(${words},A1)`;
    const { parts } = read(text);
    expect(parts).toHaveLength(2);
    expect(parts[0]).toMatchObject({ type: 'text', value });
    expect(wordsOf(text, parts[0])).toBe(words);
    expect(wordsOf(text, parts[1])).toBe('A1');
  });

  test.each([
    ['TRUE', true],
    ['FALSE', false],
    ['true', true],
  ])('%s', (words, value) => {
    const text = `=IF(${words},1,2)`;
    const [node] = read(text).parts;
    expect(node).toMatchObject({ type: 'yesno', value });
    expect(wordsOf(text, node)).toBe(words);
  });

  test.each([
    '#N/A',
    '#REF!',
    '#DIV/0!',
    '#VALUE!',
    '#NAME?',
    '#NUM!',
    '#NULL!',
    '#SPILL!',
    '#CALC!',
    '#FIELD!',
    '#BLOCKED!',
    '#CONNECT!',
    '#UNKNOWN!',
    '#BUSY!',
  ])('the error %s', (value) => {
    const text = `=IF(A1=${value},1,2)`;
    const node = read(text).parts[0].right;
    expect(node).toMatchObject({ type: 'error', value });
    expect(wordsOf(text, node)).toBe(value);
  });

  test.each([
    ['={1,2;3,4}', '{1 | 2 / 3 | 4}'],
    ['={1\\2;3\\4}', '{1 | 2 / 3 | 4}'],
    ['={1;2}', '{1 / 2}'],
    ['={"a","b"}', '{"a" | "b"}'],
    ['={-1,TRUE}', '{[-1] | TRUE}'],
  ])('the list %s', (text, expected) => {
    expect(shown(text)).toBe(expected);
    expect(wordsOf(text, read(text))).toBe(text.slice(1));
  });

  test('a list of ranges in Google Sheets', () => {
    expect(shown('={A1:A3,B1:B3;C1:C3,D1:D3}', SHEETS)).toBe(
      '{A1:A3 | B1:B3 / C1:C3 | D1:D3}',
    );
  });

  test('a part with nothing in it is there, and empty', () => {
    const text = '=VLOOKUP(A2,B:C,2,)';
    const { parts } = read(text);
    const at = text.indexOf(')');
    expect(parts).toHaveLength(4);
    expect(parts[3]).toMatchObject({ type: 'empty', from: at, to: at });
    expect(read('=VLOOKUP(A2,B:C,2)').parts).toHaveLength(3);
    expect(shown('=IF(A1,,1)')).toBe('IF(A1; _; 1)');
    expect(shown('=ROUND(B2,)')).toBe('ROUND(B2; _)');
    expect(shown('=IF(A1;;1)')).toBe('IF(A1; _; 1)');
    expect(shown('=TODAY()')).toBe('TODAY()');
    expect(shown('=TODAY( )')).toBe('TODAY()');
  });
});

describe('AC-8: the prefixes of a file', () => {
  test.each([
    ['=_xlfn.XLOOKUP(A1,B:B,C:C)', 'XLOOKUP(A1; B:B; C:C)'],
    ['=_xlfn._xlws.FILTER(A1:A9,B1:B9)', 'FILTER(A1:A9; B1:B9)'],
    ['=_xlfn.STDEV.S(A1:A9)', 'STDEV.S(A1:A9)'],
  ])('%s', (text, expected) => {
    expect(shown(text)).toBe(expected);
    expect(wordsOf(text, read(text))).toBe(text.slice(1));
  });

  test('SINGLE is an @ in front', () => {
    const text = '=_xlfn.SINGLE(A1:A9)';
    const tree = read(text);
    expect(tree).toMatchObject({ type: 'before', sign: '@' });
    expect(tree.of).toMatchObject({ type: 'ref', kind: 'range' });
    expect(wordsOf(text, tree.of)).toBe('A1:A9');
  });

  test('ANCHORARRAY is everything that spilled', () => {
    const tree = read('=_xlfn.ANCHORARRAY(B2)');
    expect(tree).toMatchObject({ type: 'ref', kind: 'spill' });
    expect(placeOf(tree.start)).toBe('2, 2');
  });
});

describe('AC-9: the names that LET and LAMBDA make', () => {
  // The words of every name, with a star behind those of the formula itself.
  const namesIn = (text) =>
    allNodes(read(text))
      .filter(({ type }) => type === 'name')
      .map(({ name, isOwn }) => (isOwn ? `${name}*` : name))
      .join(' ');

  test.each([
    ['LET', '=LET(x,5,y,x+1,x*y)', 'x* y* x* x* y*'],
    ['with ;', '=LET(x;5;x+1)', 'x* x*'],
    ['LAMBDA', '=LAMBDA(a,b,a+b)(1,2)', 'a* b* a* b*'],
    ['in any letter case', '=LET(Tax,5,TAX+tax)', 'Tax* TAX* tax*'],
    ['other names are not', '=LET(x,Rate,x*Rate)', 'x* Rate x* Rate'],
    ['nor the same name outside it', '=LET(x,1,x)+x', 'x* x* x'],
    ['one in the other', '=LET(x,1,LAMBDA(y,x+y)(2))', 'x* y* x* y*'],
    ['in another function', '=MAP(A1:A3,LAMBDA(v,v*2))', 'v* v*'],
    ['with prefixes', '=_xlfn.LET(_xlpm.x,1,_xlpm.x+1)', 'x* x*'],
  ])('%s', (_, text, expected) => {
    expect(namesIn(text)).toBe(expected);
  });

  test('a LAMBDA that is used at once', () => {
    const text = '=LAMBDA(x,x*2)(A1)';
    const tree = read(text);
    expect(shown(text)).toBe('LAMBDA(x; (x * 2)) with (A1)');
    expect(tree).toMatchObject({ type: 'apply', from: 1, to: text.length });
    expect(wordsOf(text, tree.what)).toBe('LAMBDA(x,x*2)');
  });

  test('a name that is used as a function is one of the formula', () => {
    const text = '=LET(f,LAMBDA(x,x*2),f(3))';
    const own = allNodes(read(text)).filter(({ isOwn }) => isOwn);
    expect(own.map(({ from }) => from)).toEqual([
      text.indexOf('f,'),
      text.indexOf('x,'),
      text.indexOf('x*'),
      text.indexOf('f(3'),
    ]);
  });
});

describe('AC-14: the order of signs', () => {
  test.each([
    ['a minus in front before ^', '=-2^2', '([-2] ^ 2)'],
    ['also with a cell', '=-A1^2', '([-A1] ^ 2)'],
    ['also behind another sign', '=2*-3^2', '(2 * ([-3] ^ 2))'],
    ['a minus between two is last', '=5-2^2', '(5 - (2 ^ 2))'],
    ['a minus behind ^', '=2^-2', '(2 ^ [-2])'],
    ['two of them', '=--A1', '[-[-A1]]'],
    ['a minus before %', '=-5%', '[[-5]%]'],
    ['% before ^', '=2^50%', '(2 ^ [50%])'],
    ['^ before *', '=2*3^2', '(2 * (3 ^ 2))'],
    ['* before +', '=1+2*3', '(1 + (2 * 3))'],
    ['/ before -', '=8/4-1', '((8 / 4) - 1)'],
    ['+ before &', '="a"&1+2', '("a" & (1 + 2))'],
    ['& before a comparison', '=A1>1&"a"', '(A1 > (1 & "a"))'],
    ['* and / from the left', '=8/4*2', '((8 / 4) * 2)'],
    ['+ and - from the left', '=9-3+2', '((9 - 3) + 2)'],
    ['comparisons from the left', '=1<2=TRUE', '((1 < 2) = TRUE)'],
    ['^ from the left in Excel', '=2^3^2', '((2 ^ 3) ^ 2)'],
    ['parentheses first', '=(1+2)*3', '(<(1 + 2)> * 3)'],
    ['@ before the rest', '=@A1:A9*2', '([@A1:A9] * 2)'],
    [
      'ranges that cross before the rest',
      '=A1:C1 B1:B9*2',
      '((A1:C1   B1:B9) * 2)',
    ],
  ])('%s', (_, text, expected) => {
    expect(shown(text)).toBe(expected);
  });

  test.each(['+', '-', '*', '/', '^', '&', '=', '<>', '<', '>', '<=', '>='])(
    'the sign %s, with and without spaces',
    (sign) => {
      expect(shown(`=A1${sign}B1`)).toBe(`(A1 ${sign} B1)`);
      expect(shown(`=A1 ${sign} B1`)).toBe(`(A1 ${sign} B1)`);
    },
  );
});

describe('AC-8: signs between ranges', () => {
  test('a space is where two ranges cross', () => {
    const text = '=SUM(A1:C3 B2:D4)';
    const [node] = read(text).parts;
    expect(node).toMatchObject({ type: 'sign', sign: ' ' });
    expect(wordsOf(text, node.left)).toBe('A1:C3');
    expect(wordsOf(text, node.right)).toBe('B2:D4');
    expect(wordsOf(text, node)).toBe('A1:C3 B2:D4');
  });

  test('a comma in parentheses joins two ranges', () => {
    const text = '=SUM((A1:A5,C1:C5))';
    const { parts } = read(text);
    expect(parts).toHaveLength(1);
    expect(parts[0]).toMatchObject({
      type: 'group',
      of: { type: 'sign', sign: ',' },
    });
    expect(wordsOf(text, parts[0])).toBe('(A1:A5,C1:C5)');
    expect(wordsOf(text, parts[0].of)).toBe('A1:A5,C1:C5');
    expect(readFormula(text).note).toBeNull();
  });
});

describe('AC-8: every part, the outer one first', () => {
  test.each([
    [
      '=IF(A1>1,"a",SUM(B1,C1:C2))',
      ['A1>1', 'A1', '1', '"a"', 'SUM(B1,C1:C2)', 'B1', 'C1:C2'],
    ],
    ['=(A1+1)*2', ['(A1+1)', 'A1+1', 'A1', '1', '2']],
    ['=-A1%', ['-A1', 'A1']],
    ['=IF(A1,,1)', ['A1', '', '1']],
    ['={1,2;3,4}', ['1', '2', '3', '4']],
    ['=LAMBDA(x,x*2)(5)', ['LAMBDA(x,x*2)', 'x', 'x*2', 'x', '2', '5']],
    ['=A1', []],
  ])('%s', (text, inside) => {
    const words = allNodes(read(text)).map((node) => wordsOf(text, node));
    expect(words).toEqual([text.slice(1), ...inside]);
  });

  test('and what is in the braces of an older Excel', () => {
    const text = '{=SUM(A1)}';
    const words = allNodes(read(text)).map((node) => wordsOf(text, node));
    expect(words).toEqual([text, 'SUM(A1)', 'A1']);
  });
});

describe('AC-10: what is not closed, or is closed too often', () => {
  // The place is where the last one of the sign is, unless a place is given.
  test.each([
    ['a parenthesis', '=SUM(A1', '('],
    ['the last one that was opened', '=IF(A1,SUM(B1', '('],
    ['the one that has no other half', '=IF(SUM(A1),2', '(', 3],
    ['a quote', '="abc', '"'],
    ['a quote behind a closed one', '="a"&"b', '"'],
    ['two quotes do not close it', '="a""', '"', 1],
    ['a quote before a parenthesis', '=SUM("a)', '"'],
    ['a quote after a parenthesis', '=IF(SUM(A1,"b', '"'],
    ['the quote of a sheet', "=SUM(A1,'My sheet!A1)", "'"],
    ['a bracket', '=SUM(Sales[Amount', '['],
    ['a brace', '=SUM({1,2', '{'],
    ['a parenthesis in a brace', '={1,(2', '('],
    ['the brace around it', '{=SUM(A1)', '{'],
    ['behind an apostrophe', "'=SUM(A1", '('],
    ['behind line breaks', '\n\n = SUM(A1', '('],
  ])('%s: %s', (_, text, sign, at = text.lastIndexOf(sign)) => {
    expect(problemOf(text)).toMatchObject({ kind: 'open', sign, at });
  });

  test.each([
    ['a parenthesis', '=SUM(A1))', ')'],
    ['one alone', '=A1)', ')'],
    ['a bracket', '=A1]', ']'],
    ['a brace', '=A1}', '}'],
    ['one that does not fit', '=(1]', ']'],
    ['one that does not fit a brace', '=SUM({1,2)', ')'],
    ['one that does not fit a function', '=SUM(A1}', '}'],
  ])('too many, %s: %s', (_, text, sign) => {
    const at = text.lastIndexOf(sign);
    expect(problemOf(text)).toMatchObject({ kind: 'close', sign, at });
  });

  test.each([
    ['at the end', '=A1+', '+'],
    ['with a space behind it', '=A1+ ', '+'],
    ['before a parenthesis', '=SUM(A1*)', '*'],
    ['before a comma', '=IF(A1>,1,2)', '>'],
    ['before a ;', '=IF(A1>=;1;2)', '>='],
    ['a minus alone', '=-', '-'],
    ['an @ alone', '=@', '@'],
    ['a & at the end', '="a"&', '&'],
    ['in a list', '={1,}', ','],
    ['a row in a list', '={1;}', ';'],
  ])('nothing behind a sign, %s: %s', (_, text, sign) => {
    const at = text.lastIndexOf(sign);
    expect(problemOf(text)).toMatchObject({ kind: 'missing', sign, at });
  });

  test('nothing between two commas of a list', () => {
    const text = '={1,,2}';
    expect(problemOf(text)).toMatchObject({
      kind: 'missing',
      sign: ',',
      at: text.indexOf(','),
    });
  });

  test.each([['=IF(A1>1;"a","b")'], ['=SUM(A1;B1,C1)'], ['=ROUND(1, 5;0)']])(
    'a comma that cannot be read: %s',
    (text) => {
      const at = text.indexOf(',');
      expect(problemOf(text)).toMatchObject({ kind: 'mixed', at });
    },
  );

  test.each([
    ['too few', '=MID(A1,2)', 'MID'],
    ['too many', '=ABS(A1,2)', 'ABS'],
    ['none', '=1+SUM()', 'SUM'],
    ['some where none fit', '=TODAY(1)', 'TODAY'],
    ['half a pair', '=SUMIFS(A:A,B:B,1,C:C)', 'SUMIFS'],
    ['deeper', '=SUM(A1,VLOOKUP(A1,B:C),2)', 'VLOOKUP'],
  ])('%s parts: %s', (_, text, name) => {
    const at = text.indexOf(name);
    expect(problemOf(text)).toMatchObject({ kind: 'parts', name, at });
    expect(problemOf(text, SHEETS)).toMatchObject({ kind: 'parts', name, at });
  });

  test.each([
    ['CONCAT with three in Google Sheets', '=CONCAT(A1,B1,C1)', SHEETS],
    ['FILTER with four in Excel', '=FILTER(A:A,B:B,C:C,D:D)', undefined],
    ['IFERROR with one in Excel', '=IFERROR(A1)', undefined],
    ['AGGREGATE in Google Sheets', '=AGGREGATE(9,6,A1:A9)', SHEETS],
    ['QUERY in Excel', '=QUERY(A1:B9,"select A")', undefined],
  ])('%s is read, because the other program takes it', (_, text, options) => {
    expect(read(text, options).type).toBe('call');
  });

  test.each([
    ['two numbers', '=5 6', '6'],
    ['a cell and a text', '=A1 "x"', '"x"'],
    ['two texts', '="a" "b"', '"b"'],
    ['a number behind %', '=5% 6', '6'],
    ['a sign that no formula has', '=A1|B1', '|'],
    ['a question mark', '=SUM(A1?)', '?'],
    ['curly quotes', '=“a”', '“'],
  ])('something that cannot be there, %s: %s', (_, text, words) => {
    const at = text.indexOf(words);
    expect(problemOf(text)).toMatchObject({ kind: 'odd', at });
  });

  test.each(['=*2', '==A1', '=()', '=SUM(A1,B1)+*2', '=A1,B1', '=A1;B1'])(
    '%s is not read',
    (text) => {
      expect(problemOf(text)).toBeTruthy();
    },
  );
});

describe('AC-10: the sentence for what is wrong', () => {
  test.each([
    [
      { kind: 'open', sign: '(', at: 11 },
      'The parenthesis at character 12 is never closed, so nothing is explained yet.',
    ],
    [
      { kind: 'open', sign: '"', at: 29 },
      'The quote at character 30 is never closed, so nothing is explained yet.',
    ],
    [
      { kind: 'open', sign: "'", at: 0 },
      'The quote at character 1 is never closed, so nothing is explained yet.',
    ],
    [
      { kind: 'open', sign: '[', at: 6 },
      'The bracket at character 7 is never closed, so nothing is explained yet.',
    ],
    [
      { kind: 'open', sign: '{', at: 1 },
      'The brace at character 2 is never closed, so nothing is explained yet.',
    ],
    [
      { kind: 'missing', sign: ',', at: 17 },
      'Something is missing after the comma at character 18.',
    ],
  ])('%j', (problem, sentence) => {
    expect(sayProblem(problem)).toBe(sentence);
  });

  test.each([
    ['=SUM(A1))', /\bcharacter 9\b/],
    ['=A1+', /^Something is missing after .*\bcharacter 4\b/],
    ['=SUM(A1;B1,C1)', /\bcharacter 11\b/],
    ['=1+MID(A1,2)', /\bMID\b/],
    ['=5 6', /\bcharacter 4\b/],
  ])('%s', (text, words) => {
    const sentence = sayProblem(problemOf(text));
    expect(sentence).toMatch(words);
    expect(sentence).not.toMatch(/undefined|null|\u2014/);
  });
});

const functions = (many) => `=${'ABS('.repeat(many)}A1${')'.repeat(many)}`;
const parts = (many) => `=SUM(${Array(many).fill('A1').join(',')})`;
// 1 for the =, 2 for the quotes, and the rest between them.
const long = (many) => `="${'x'.repeat(many - 3)}"`;

describe('AC-11: the limits', () => {
  test.each([['excel'], ['sheets']])('up to each limit in %s', (program) => {
    expect(long(8192)).toHaveLength(8192);
    expect(read(long(8192), { program }).value).toHaveLength(8189);
    expect(allNodes(read(functions(64), { program }))).toHaveLength(65);
    expect(read(parts(255), { program }).parts).toHaveLength(255);
  });

  test.each([['excel'], ['sheets']])('one past each in %s', (program) => {
    expect(problemOf(long(8193), { program })).toMatchObject({
      kind: 'characters',
      at: 8192,
    });

    // Its name or its parenthesis: 1 for the =, and 4 for each ABS( before it.
    const levels = problemOf(functions(65), { program });
    expect(levels.kind).toBe('levels');
    expect(levels.at).toBeGreaterThanOrEqual(1 + 64 * 4);
    expect(levels.at).toBeLessThanOrEqual(1 + 64 * 4 + 3);

    // Its comma or the part itself: 5 for =SUM( and 3 for each A1, before it.
    const inside = problemOf(parts(256), { program });
    expect(inside.kind).toBe('inside');
    expect(inside.at).toBeGreaterThanOrEqual(5 + 255 * 3 - 1);
    expect(inside.at).toBeLessThanOrEqual(5 + 255 * 3);
  });

  test('a function that nobody knows counts too', () => {
    const deep = (many) => `=${'MYTAX('.repeat(many)}1${')'.repeat(many)}`;
    expect(read(deep(64)).name).toBe('MYTAX');
    expect(problemOf(deep(65)).kind).toBe('levels');
    const wide = (many) => parts(many).replace('SUM', 'MYTAX');
    expect(read(wide(255)).parts).toHaveLength(255);
    expect(problemOf(wide(256)).kind).toBe('inside');
  });

  test('levels are of functions inside each other, not beside each other', () => {
    const beside = Array(100).fill('ABS(A1)').join('+');
    expect(read(`=${beside}`).type).toBe('sign');
    const groups = `=${'('.repeat(100)}A1${')'.repeat(100)}`;
    expect(read(groups).type).toBe('group');
  });

  test.each([
    [long(8193), /8,192/],
    [functions(65), /\b64\b/],
    [parts(256), /\b255\b/],
  ])(
    'the message names the limit, and that it is that of Excel',
    (text, limit) => {
      const sentence = sayProblem(problemOf(text));
      expect(sentence).toMatch(limit);
      expect(sentence).toMatch(/Excel/);
    },
  );
});

describe('AC-12: a long formula is read within a tenth of a second', () => {
  const MOST = 8192;
  // The best of three, so that a busy computer doesn't count.
  // The mutation tests run a slower copy of the code.
  const SOON = process.env.FOLDER ? 1000 : 100;
  const timeOf = (work) => {
    const times = [1, 2, 3].map(() => {
      const start = performance.now();
      work();
      return performance.now() - start;
    });
    return Math.min(...times);
  };
  // The start, then as many of the same as fit, then the end: 8,192 in all.
  const fill = (start, same, end) => {
    const room = MOST - start.length - end.length;
    const many = Math.floor(room / same.length);
    const spaces = ' '.repeat(room - many * same.length);
    return `${start}${spaces}${same.repeat(many)}${end}`;
  };

  test.each([
    ['a sign too many', fill('=', 'A1+', 'A1+'), 'missing', MOST - 1],
    ['a quote', fill('=', '"a"&', '"a'), 'open', MOST - 2],
    ['quotes in a quote', fill('="', '""', 'a'), 'open', 1],
    ['a parenthesis', fill('=', 'ABS(A1)+', '(A1'), 'open', MOST - 3],
    ['one too many', fill('=', 'ABS(A1)+', 'A1)'), 'close', MOST - 1],
    ['only parentheses', fill('=', '(', ''), 'open', MOST - 1],
    ['parentheses in each other', fill('=', '(', '1]'), 'close', MOST - 1],
    ['only braces', fill('=', '{', ''), 'open', MOST - 1],
    ['one long name', fill('=', 'x', '+'), 'missing', MOST - 1],
    ['one long number', fill('=', '1', '+'), 'missing', MOST - 1],
    ['only spaces before it', fill('=', ' ', 'A1)'), 'close', MOST - 1],
    ['minus signs', fill('=', '-', ''), 'missing', MOST - 1],
    ['sheets', fill('=', "'a b'!A1+", 'A1+'), 'missing', MOST - 1],
    ['tables', fill('=', 'T[@a]+', 'T[a'), 'open', MOST - 2],
  ])('wrong at the end: %s', (_, text, kind, at) => {
    expect(text).toHaveLength(MOST);
    expect(problemOf(text)).toMatchObject({ kind, at });
    expect(timeOf(() => readFormula(text))).toBeLessThan(SOON);
  });

  // 1 for the =, and 4,095 on each side of a 1, is 8,192.
  const deep = `=${'('.repeat(4095)}1${')'.repeat(4095)}`;
  test.each([
    ['parentheses in each other', deep, 4096],
    ['minus signs', `=${'-'.repeat(8190)}1`, 8191],
    ['a long sum', `=${'1+'.repeat(4095)}1`, 8191],
  ])('with nothing wrong: %s', (_, text, many) => {
    expect(text).toHaveLength(MOST);
    expect(allNodes(read(text))).toHaveLength(many);
    expect(timeOf(() => allNodes(readFormula(text).tree))).toBeLessThan(SOON);
  });
});

describe('the same words in two pieces', () => {
  test.each([
    ['the same', 'A1+B1', 'A1+B1', true],
    ['spaces', 'SUM( A1 , B1 )', 'SUM(A1,B1)', true],
    ['line breaks', 'SUM(A1,\n  B1)', 'SUM(A1,B1)', true],
    ['letter case', 'sum(a1,Rate)', 'SUM(A1,RATE)', true],
    ['another cell', 'A1+B1', 'A1+B2', false],
    ['a $', '$A$1', 'A1', false],
    ['letter case in a text', '"a"', '"A"', false],
    ['spaces in a text', '"a b"', '"ab"', false],
    ['a text with quotes', '"a "" B"&C1', '"a "" B" & c1', true],
    ['letter case behind a quote in a text', '"a""b"', '"a""B"', false],
    ['spaces in a sheet name', "'My sheet'!A1", "'Mysheet'!A1", false],
    ['a text and a name', '"a"', 'a', false],
  ])('%s: %s and %s', (_, one, two, expected) => {
    expect(sameWords(one, two)).toBe(expected);
    expect(sameWords(two, one)).toBe(expected);
  });
});

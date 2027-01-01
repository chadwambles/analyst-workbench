import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { formulasFor, rangesProblem } from './formula.js';
import { sheet } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const NAMES = { number: 'Total', date: 'Day', text: 'Region' };
const TOTAL = { kind: 'total', total: 'sum', add: 'D2:D9' };

// kinds: that of each column. rules: [conditions, answer, kind of answer]. The
// conditions are one [op, a, b], or a list with one for each column.
function setOf(kinds, rules, parts = {}) {
  const { cells, ...fields } = parts;
  return {
    ...createItem(sheet, 's1', NOW),
    program: 'excel',
    kind: 'label',
    total: 'sum',
    otherwiseKind: fields.otherwise ? 'text' : 'empty',
    ...fields,
    columns: [kinds].flat().map((kind, nr) => ({
      id: `c${nr + 1}`,
      name: NAMES[kind],
      kind,
      cell:
        cells?.[nr] ??
        'ABC'[nr] + (fields.kind === 'total' ? `2:${'ABC'[nr]}9` : '2'),
    })),
    rules: rules.map(([conditions, answer = '', answerKind = 'text'], nr) => {
      const all = Array.isArray(conditions[0]) ? conditions : [conditions];
      const rule = { id: `r${nr + 1}`, answer, answerKind };
      for (const at of [0, 1, 2]) {
        const [op = 'any', a = '', b = ''] = all[at] ?? [];
        Object.assign(rule, {
          [`op${at + 1}`]: op,
          [`a${at + 1}`]: a,
          [`b${at + 1}`]: b,
        });
      }
      return rule;
    }),
  };
}

const formulasOf = (set) =>
  Object.fromEntries(formulasFor(set).map(({ id, formula }) => [id, formula]));
// The condition of one rule in IFS, on A2.
const conditionOf = (kind, condition, parts) => {
  const { ifs } = formulasOf(setOf(kind, [[condition, 'X']], parts));
  const [, words] = /^=IFS\((.*)[,;]"X"\)$/.exec(ifs) ?? [];
  return words;
};
const totalFor = (kinds, conditions, parts) =>
  formulasOf(setOf(kinds, [[conditions]], { ...TOTAL, ...parts })).total;
// The condition of one rule in a count, on A2:A9.
const pairOf = (kind, condition) =>
  /^=COUNTIFS\((.*)\)$/.exec(
    totalFor(kind, condition, { total: 'count', add: '' }),
  )?.[1];

const SIZES = [
  [['under', '100'], 'Low'],
  [['most', '500'], 'Middle'],
];

describe('AC-18: a label', () => {
  test('has IFS, and IF in IF, with the versions they need', () => {
    const set = setOf('number', SIZES, { otherwise: 'High' });
    expect(formulasFor(set).map(({ id }) => id)).toEqual(['ifs', 'if']);
    expect(formulasOf(set)).toEqual({
      ifs: '=IFS(A2<100,"Low",A2<=500,"Middle",TRUE,"High")',
      if: '=IF(A2<100,"Low",IF(A2<=500,"Middle","High"))',
    });
    const [ifs, nested] = formulasFor(set);
    expect(ifs.worksIn).toBe(
      'Excel 2019 or newer, Microsoft 365, Google Sheets',
    );
    expect(nested.worksIn).toContain('Excel 2007 or newer, Google Sheets');
  });

  test('without "Otherwise" the last part is left out', () => {
    const rules = [
      [['under', '100'], 'Low'],
      [['least', '100'], 'High'],
    ];
    expect(formulasOf(setOf('number', rules))).toEqual({
      ifs: '=IFS(A2<100,"Low",A2>=100,"High")',
      if: '=IF(A2<100,"Low",IF(A2>=100,"High"))',
    });
  });

  test('one rule', () => {
    const set = setOf('text', [[['is', 'North'], 'N']], { otherwise: 'Other' });
    expect(formulasOf(set)).toEqual({
      ifs: '=IFS(A2="North","N",TRUE,"Other")',
      if: '=IF(A2="North","N","Other")',
    });
  });

  test('AC-13: "Otherwise" is at the end, also as a number or a cell', () => {
    const endOf = (otherwise, otherwiseKind) =>
      formulasOf(
        setOf('number', [[['under', '5'], 'Low']], {
          otherwise,
          otherwiseKind,
        }),
      );
    expect(endOf('0', 'number')).toEqual({
      ifs: '=IFS(A2<5,"Low",TRUE,0)',
      if: '=IF(A2<5,"Low",0)',
    });
    expect(endOf('C2', 'cell')).toEqual({
      ifs: '=IFS(A2<5,"Low",TRUE,C2)',
      if: '=IF(A2<5,"Low",C2)',
    });
  });

  test('more conditions are joined with AND', () => {
    const conditions = [
      ['over', '500'],
      ['is', 'North'],
    ];
    const set = setOf(['number', 'text'], [[conditions, 'A']], {
      otherwise: 'B',
    });
    expect(formulasOf(set)).toEqual({
      ifs: '=IFS(AND(A2>500,B2="North"),"A",TRUE,"B")',
      if: '=IF(AND(A2>500,B2="North"),"A","B")',
    });
  });

  test('"anything" is left out', () => {
    const conditions = [['any'], ['is', 'North']];
    const set = setOf(['number', 'text'], [[conditions, 'A']], {
      otherwise: 'B',
    });
    expect(formulasOf(set).ifs).toBe('=IFS(B2="North","A",TRUE,"B")');
  });
});

describe('R8: a condition in a label', () => {
  test.each([
    ['number', ['is', '5'], 'A2=5'],
    ['number', ['not', '5'], 'A2<>5'],
    ['number', ['under', '-5'], 'A2<-5'],
    ['number', ['most', '0.5'], 'A2<=0.5'],
    ['number', ['over', '0'], 'A2>0'],
    ['number', ['least', '100'], 'A2>=100'],
    ['number', ['between', '100', '500'], 'AND(A2>=100,A2<=500)'],
    ['number', ['blank'], 'A2=""'],
    ['number', ['filled'], 'A2<>""'],
    ['text', ['is', 'North'], 'A2="North"'],
    ['text', ['not', 'North'], 'A2<>"North"'],
    ['text', ['blank'], 'A2=""'],
    ['text', ['filled'], 'A2<>""'],
  ])('%s %j', (kind, condition, words) => {
    expect(conditionOf(kind, condition)).toBe(words);
  });

  test.each([
    ['5" pipe', 'A2="5"" pipe"'],
    ['A*', 'A2="A*"'],
    ['What?', 'A2="What?"'],
    ['~old', 'A2="~old"'],
    ['>5', 'A2=">5"'],
    ['=1+1', 'A2="=1+1"'],
    ['Zürich 🙂', 'A2="Zürich 🙂"'],
  ])('AC-21: %s means itself', (text, words) => {
    expect(conditionOf('text', ['is', text])).toBe(words);
  });

  test.each([
    [['is', '2027-03-04'], 'AND(A2>=DATE(2027,3,4),A2<DATE(2027,3,5))'],
    [['under', '2027-03-04'], 'A2<DATE(2027,3,4)'],
    [['most', '2027-03-04'], 'A2<DATE(2027,3,5)'],
    [['over', '2027-03-04'], 'A2>=DATE(2027,3,5)'],
    [['least', '2027-03-04'], 'A2>=DATE(2027,3,4)'],
    [
      ['between', '2027-03-01', '2027-03-31'],
      'AND(A2>=DATE(2027,3,1),A2<DATE(2027,4,1))',
    ],
    [['most', '2027-12-31'], 'A2<DATE(2028,1,1)'],
    [['most', '2028-02-28'], 'A2<DATE(2028,2,29)'],
    [['most', '9999-12-30'], 'A2<DATE(9999,12,31)'],
    [['most', '9999-12-31'], 'A2<DATE(9999,12,31)+1'],
  ])('AC-10: a date, %j', (condition, words) => {
    expect(conditionOf('date', condition)).toBe(words);
  });
});

describe('R13: the answer in the formula', () => {
  const answerIn = (answer, kind, parts) =>
    /^=IFS\(A2=5,(.*)\)$/.exec(
      formulasOf(setOf('number', [[['is', '5'], answer, kind]], parts)).ifs,
    )?.[1];

  test.each([
    ['a text', 'Low', 'text', '"Low"'],
    ['a text with a quote', '5" pipe', 'text', '"5"" pipe"'],
    ['a text that is only a quote', '"', 'text', '""""'],
    ['a text that starts with =', '=1+1', 'text', '"=1+1"'],
    ['a number as a text', '5', 'text', '"5"'],
    ['a number', '0.05', 'number', '0.05'],
    ['a minus', '-2', 'number', '-2'],
    ['a cell', 'B2', 'cell', 'B2'],
  ])('%s', (_, answer, kind, words) => {
    expect(answerIn(answer, kind)).toBe(words);
  });

  test('"Keep the same cell in every row" writes $B$2', () => {
    expect(answerIn('B2', 'cell', { sameCell: 'yes' })).toBe('$B$2');
    // Only an answer that is a cell.
    expect(answerIn('B2', 'text', { sameCell: 'yes' })).toBe('"B2"');
  });
});

describe('AC-19: a total', () => {
  test('adds up, with the numbers in front', () => {
    const conditions = [
      ['least', '100'],
      ['is', 'North'],
    ];
    const set = setOf(['number', 'text'], [[conditions]], {
      ...TOTAL,
      add: 'C2:C500',
      cells: ['A2:A500', 'B2:B500'],
    });
    expect(formulasOf(set)).toEqual({
      total: '=SUMIFS(C2:C500,A2:A500,">=100",B2:B500,"North")',
    });
    expect(formulasFor(set)[0].worksIn).toBe(
      'Every version since Excel 2007, Google Sheets',
    );
  });

  test('counts, without numbers', () => {
    const month = ['between', '2027-03-01', '2027-03-31'];
    const parts = { total: 'count', cells: ['A2:A500'] };
    const formula =
      '=COUNTIFS(A2:A500,">="&DATE(2027,3,1),A2:A500,"<"&DATE(2027,4,1))';
    expect(totalFor('date', month, { ...parts, add: '' })).toBe(formula);
    // A range that was typed for another total makes no difference.
    expect(totalFor('date', month, { ...parts, add: 'C2:C5' })).toBe(formula);
  });

  test('averages', () => {
    const parts = { total: 'average', add: 'C2:C500', cells: ['A2:A500'] };
    expect(totalFor('number', ['over', '0'], parts)).toBe(
      '=AVERAGEIFS(C2:C500,A2:A500,">0")',
    );
  });

  test('"anything" is left out', () => {
    const conditions = [['any'], ['is', 'North']];
    expect(totalFor(['number', 'text'], conditions)).toBe(
      '=SUMIFS(D2:D9,B2:B9,"North")',
    );
  });

  test('R7: only the first rule is in it', () => {
    const set = setOf('number', [[['under', '10']], [['least', '10']]], TOTAL);
    expect(formulasOf(set)).toEqual({ total: '=SUMIFS(D2:D9,A2:A9,"<10")' });
  });

  test('"I will copy it" gives every range a $', () => {
    const conditions = [
      ['least', '100'],
      ['is', 'North'],
    ];
    expect(totalFor(['number', 'text'], conditions, { copies: 'yes' })).toBe(
      '=SUMIFS($D$2:$D$9,$A$2:$A$9,">=100",$B$2:$B$9,"North")',
    );
    expect(
      totalFor('number', ['over', '0'], {
        copies: 'yes',
        add: 'C:C',
        cells: ['A:A'],
      }),
    ).toBe('=SUMIFS($C:$C,$A:$A,">0")');
  });
});

describe('R8: a condition in a total', () => {
  test.each([
    ['number', ['under', '100'], 'A2:A9,"<100"'],
    ['number', ['most', '-5'], 'A2:A9,"<=-5"'],
    ['number', ['over', '0.5'], 'A2:A9,">0.5"'],
    ['number', ['least', '100'], 'A2:A9,">=100"'],
    ['number', ['not', '0'], 'A2:A9,"<>0"'],
    ['number', ['between', '100', '500'], 'A2:A9,">=100",A2:A9,"<=500"'],
    ['text', ['is', 'North'], 'A2:A9,"North"'],
    ['text', ['not', 'North'], 'A2:A9,"<>North"'],
    ['text', ['blank'], 'A2:A9,""'],
    ['text', ['filled'], 'A2:A9,"<>"'],
    [
      'date',
      ['is', '2027-03-04'],
      'A2:A9,">="&DATE(2027,3,4),A2:A9,"<"&DATE(2027,3,5)',
    ],
    ['date', ['under', '2027-03-04'], 'A2:A9,"<"&DATE(2027,3,4)'],
    ['date', ['most', '2027-03-04'], 'A2:A9,"<"&DATE(2027,3,5)'],
    ['date', ['over', '2027-03-04'], 'A2:A9,">="&DATE(2027,3,5)'],
    ['date', ['least', '2027-03-04'], 'A2:A9,">="&DATE(2027,3,4)'],
    ['date', ['most', '9999-12-31'], 'A2:A9,"<"&DATE(9999,12,31)+1'],
  ])('%s %j', (kind, condition, words) => {
    expect(pairOf(kind, condition)).toBe(words);
  });

  // In real Excel a ~ only has a meaning when there is a * or a ? too.
  test.each([
    ['A*', '"A~*"', '"<>A~*"'],
    ['What?', '"What~?"', '"<>What~?"'],
    ['b~c', '"b~c"', '"<>b~c"'],
    ['~old', '"~old"', '"<>~old"'],
    ['b~c*', '"b~~c~*"', '"<>b~~c~*"'],
    ['5" pipe', '"5"" pipe"', '"<>5"" pipe"'],
    // <> is already in front of the second one, so it needs no = too.
    ['>5', '"=>5"', '"<>>5"'],
    ['<5', '"=<5"', '"<><5"'],
    ['=1+1', '"==1+1"', '"<>=1+1"'],
    ['>*', '"=>~*"', '"<>>~*"'],
    ['5>', '"5>"', '"<>5>"'],
  ])('AC-21: %s means itself', (text, is, not) => {
    expect(pairOf('text', ['is', text])).toBe(`A2:A9,${is}`);
    expect(pairOf('text', ['not', text])).toBe(`A2:A9,${not}`);
  });
});

describe('"is not" a date in a total', () => {
  const NOT = ['not', '2027-03-04'];
  const parts = { cells: ['D2:D9'], add: 'C2:C9' };
  const thatDay = 'D2:D9,">="&DATE(2027,3,4),D2:D9,"<"&DATE(2027,3,5)';

  test('is every row less that day', () => {
    expect(totalFor('date', NOT, { ...parts, total: 'count' })).toBe(
      `=ROWS(D2:D9)-COUNTIFS(${thatDay})`,
    );
    expect(totalFor('date', NOT, parts)).toBe(
      `=SUM(C2:C9)-SUMIFS(C2:C9,${thatDay})`,
    );
  });

  test('keeps the other condition in both', () => {
    const conditions = [['is', 'North'], NOT];
    const two = { ...parts, cells: ['A2:A9', 'D2:D9'] };
    expect(
      totalFor(['text', 'date'], conditions, { ...two, total: 'count' }),
    ).toBe(`=COUNTIFS(A2:A9,"North")-COUNTIFS(A2:A9,"North",${thatDay})`);
    expect(totalFor(['text', 'date'], conditions, two)).toBe(
      `=SUMIFS(C2:C9,A2:A9,"North")-SUMIFS(C2:C9,A2:A9,"North",${thatDay})`,
    );
  });

  test('gives no average', () => {
    const set = setOf('date', [[NOT]], {
      ...TOTAL,
      ...parts,
      total: 'average',
    });
    expect(formulasFor(set)).toEqual([]);
    expect(rangesProblem(set)).toBeNull();
  });
});

describe('AC-22: "My sheet uses ;"', () => {
  const semicolon = 'yes';

  test('a label', () => {
    const set = setOf(
      'number',
      [
        [['under', '1.5'], 'a, b'],
        [['between', '1.5', '2'], '0.05', 'number'],
      ],
      { otherwise: '1.5', otherwiseKind: 'text', semicolon },
    );
    // A text stays as it was typed.
    expect(formulasOf(set)).toEqual({
      ifs: '=IFS(A2<1,5;"a, b";AND(A2>=1,5;A2<=2);0,05;TRUE;"1.5")',
      if: '=IF(A2<1,5;"a, b";IF(AND(A2>=1,5;A2<=2);0,05;"1.5"))',
    });
  });

  test('a date', () => {
    expect(conditionOf('date', ['is', '2027-03-04'], { semicolon })).toBe(
      'AND(A2>=DATE(2027;3;4);A2<DATE(2027;3;5))',
    );
  });

  test('a total, also inside the quotes', () => {
    const conditions = [
      ['least', '1.5'],
      ['is', 'v1.5, new'],
    ];
    expect(totalFor(['number', 'text'], conditions, { semicolon })).toBe(
      '=SUMIFS(D2:D9;A2:A9;">=1,5";B2:B9;"v1.5, new")',
    );
  });

  test('without it, there are commas and points', () => {
    expect(totalFor('number', ['least', '1.5'])).toBe(
      '=SUMIFS(D2:D9,A2:A9,">=1.5")',
    );
  });
});

describe('AC-20: the ranges', () => {
  const problemOf = (cells, add, parts) => {
    const kinds = cells.map(() => 'number');
    const conditions = cells.map(() => ['over', '5']);
    const set = setOf(kinds, [[conditions]], {
      ...TOTAL,
      ...parts,
      cells,
      add,
    });
    const problem = rangesProblem(set);
    expect(formulasFor(set).length).toBe(problem === null ? 1 : 0);
    return problem;
  };

  test.each([
    ['the same rows', ['A2:A500'], 'C2:C500'],
    ['one row', ['A2:A2'], 'C2:C2'],
    ['whole columns', ['A:A'], 'C:C'],
    ['the same with $', ['$A$2:$A$500'], 'C2:C500'],
    ['two columns', ['A2:A500', 'B2:B500'], 'C2:C500'],
  ])('%s is fine', (_, cells, add) => {
    expect(problemOf(cells, add)).toBeNull();
  });

  test('both are named when the rows differ', () => {
    // 500 - 2 + 1, and 400 - 2 + 1.
    expect(problemOf(['B2:B500'], 'C2:C400')).toBe(
      'B2:B500 has 499 rows and C2:C400 has 399. They have to be the same.',
    );
    expect(problemOf(['B2:B500', 'C2:C400'], '', { total: 'count' })).toBe(
      'B2:B500 has 499 rows and C2:C400 has 399. They have to be the same.',
    );
  });

  test.each([
    ['one row more', ['A2:A500'], 'C2:C501', 'C2:C501'],
    ['a whole column and a part', ['A:A'], 'C2:C500', 'A:A'],
    ['another number of columns', ['A2:B500'], 'C2:C500', 'A2:B500'],
    ['the second column', ['A2:A500', 'B2:B499'], 'C2:C500', 'B2:B499'],
  ])('%s is refused', (_, cells, add, named) => {
    expect(problemOf(cells, add)).toContain(named);
  });

  test('a sum and an average need numbers, a count does not', () => {
    for (const add of ['', '  ']) {
      expect(problemOf(['A2:A9'], add)).toEqual(expect.any(String));
      expect(problemOf(['A2:A9'], add, { total: 'average' })).toEqual(
        expect.any(String),
      );
      expect(problemOf(['A2:A9'], add, { total: 'count' })).toBeNull();
    }
  });

  test('a label has no ranges', () => {
    expect(rangesProblem(setOf('number', SIZES))).toBeNull();
  });
});

describe('when there is a formula', () => {
  const nameless = setOf('number', SIZES);
  nameless.columns[0].name = ' ';

  test.each([
    ['a column has no name', nameless],
    ['there are no columns', { ...setOf('number', SIZES), columns: [] }],
    ['there are no rules', setOf('number', [], { otherwise: 'High' })],
    ['a condition has no value', setOf('number', [[['under'], 'Low']])],
    ['a number is wrong', setOf('number', [[['under', '1,200'], 'Low']])],
    ['a rule has no answer', setOf('number', [[['under', '5'], '  ']])],
    ['a total has no value', setOf('number', [[['under']]], TOTAL)],
  ])('not when %s', (_, set) => {
    expect(formulasFor(set)).toEqual([]);
  });

  test.each([
    [
      'something is not covered',
      setOf('number', [
        [['under', '100'], 'Low'],
        [['over', '100'], 'High'],
      ]),
    ],
    [
      'a rule never counts',
      setOf('number', [
        [['any'], 'Low'],
        [['over', '100'], 'High'],
      ]),
    ],
    [
      'an empty cell gets a rule',
      setOf('number', [[['under', '100'], 'Low']], { otherwise: 'High' }),
    ],
  ])('also when %s', (_, set) => {
    expect(formulasFor(set).map(({ id }) => id)).toEqual(['ifs', 'if']);
  });
});

describe('AC-24: the limit of Excel', () => {
  // 20 rules on three texts. Each has 80 + 80 + 80 characters of conditions and an
  // answer of 120, and AND(A2="",B2="",C2=""),"", around them, which is 26. So with
  // =IFS( it is 5 + 20 * (26 + 360) = 7725. A quote in an answer is written twice, so
  // each quote adds one: 467 of them make 8192.
  const long = (quotes) =>
    setOf(
      ['text', 'text', 'text'],
      Array.from({ length: 20 }, (_, nr) => {
        const name = 'abcdefghijklmnopqrst'[nr].repeat(80);
        const own = Math.min(120, Math.max(0, quotes - nr * 120));
        const condition = ['is', name];
        return [
          [condition, condition, condition],
          '"'.repeat(own).padEnd(120, 'x'),
        ];
      }),
    );

  test('8,192 characters is fine', () => {
    expect(formulasOf(long(467)).ifs).toHaveLength(8192);
  });

  test('one more is not given', () => {
    expect(formulasOf(long(468)).ifs).toBeUndefined();
  });

  test('nothing over it is given', () => {
    expect(formulasFor(long(2400))).toEqual([]);
  });
});

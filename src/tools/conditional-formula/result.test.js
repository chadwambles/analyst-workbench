import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { answerFor, counts, totalOf, tryRows } from './result.js';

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

const NONE = { rule: null, gives: { error: '#N/A' } };
const EMPTY_TEXT = { formula: '=""' };
// 4 March 2027 is day 46450.
const DAY = 46450;
const day = (days) => ({ date: days });

// Whether one condition in a label fits a cell.
const fits = (kind, condition, cell) =>
  answerFor(setOf(kind, [[condition, 'Yes']], { otherwise: 'No' }), [cell])
    .gives === 'Yes';
// Whether one condition in a total does.
const isCounted = (kind, condition, cell) =>
  counts(setOf(kind, [[condition]], TOTAL), [cell]);

const SIZES = [
  [['under', '100'], 99, 'Low', 1],
  [['under', '100'], 100, 'High', 'otherwise'],
];

describe('R7: the first rule that fits wins', () => {
  const rules = [
    [['under', '100'], 'Low'],
    [['most', '500'], 'Middle'],
  ];

  test.each([
    [99.99, 1, 'Low'],
    [100, 2, 'Middle'],
    [500, 2, 'Middle'],
    [500.01, 'otherwise', 'High'],
  ])('%s', (cell, rule, gives) => {
    const set = setOf('number', rules, { otherwise: 'High' });
    expect(answerFor(set, [cell])).toEqual({ rule, gives });
  });

  test('in another order, another one wins', () => {
    const set = setOf('number', rules.toReversed(), { otherwise: 'High' });
    expect(answerFor(set, [99])).toEqual({ rule: 1, gives: 'Middle' });
  });

  test('without "Otherwise", what nothing covers is #N/A', () => {
    const set = setOf('number', rules);
    expect(answerFor(set, [501])).toEqual(NONE);
    expect(answerFor(set, [500])).toEqual({ rule: 2, gives: 'Middle' });
  });

  test('AC-13: with it, every other row gets that', () => {
    for (const [condition, cell, gives, rule] of SIZES)
      expect(
        answerFor(
          setOf('number', [[condition, 'Low']], { otherwise: 'High' }),
          [cell],
        ),
      ).toEqual({ rule, gives });
  });

  test('all the conditions of a rule have to fit', () => {
    const set = setOf(
      ['number', 'text'],
      [
        [
          [
            ['over', '500'],
            ['is', 'North'],
          ],
          'A',
        ],
      ],
    );
    expect(answerFor(set, [501, 'North'])).toEqual({ rule: 1, gives: 'A' });
    expect(answerFor(set, [500, 'North'])).toEqual(NONE);
    expect(answerFor(set, [501, 'South'])).toEqual(NONE);
  });

  test('also on three columns', () => {
    const set = setOf(
      ['number', 'text', 'date'],
      [[[['any'], ['is', 'North'], ['is', '2027-03-04']], 'A']],
    );
    expect(answerFor(set, [1, 'North', day(DAY)]).rule).toBe(1);
    expect(answerFor(set, [1, 'North', day(DAY + 1)]).rule).toBeNull();
    expect(answerFor(set, [1, 'South', day(DAY)]).rule).toBeNull();
  });
});

describe('the answer', () => {
  const answered = (answer, kind, others) =>
    answerFor(setOf('text', [[['is', 'Yes'], answer, kind]]), ['Yes'], others)
      .gives;

  test('is a text or a number', () => {
    expect(answered('Low', 'text')).toBe('Low');
    expect(answered('0.05', 'number')).toBe(0.05);
    expect(answered('-2', 'number')).toBe(-2);
    expect(answered('0', 'number')).toBe(0);
    expect(answered('5', 'text')).toBe('5');
    expect(answered('=1+1', 'text')).toBe('=1+1');
    expect(answered('5" pipe', 'text')).toBe('5" pipe');
  });

  test('R11: is what is in a cell, and 0 when that is empty', () => {
    expect(answered('B2', 'cell', { B2: 12.5 })).toBe(12.5);
    expect(answered('B2', 'cell', { B2: 'Low' })).toBe('Low');
    expect(answered('B2', 'cell', { B2: null })).toBe(0);
  });

  test('"Otherwise" can be a number or a cell too', () => {
    const otherwise = (text, otherwiseKind, others) =>
      answerFor(
        setOf('text', [[['is', 'Yes'], 'A']], {
          otherwise: text,
          otherwiseKind,
        }),
        ['No'],
        others,
      );
    expect(otherwise('0', 'number')).toEqual({ rule: 'otherwise', gives: 0 });
    expect(otherwise('B2', 'cell', { B2: 7 })).toEqual({
      rule: 'otherwise',
      gives: 7,
    });
    expect(otherwise('B2', 'cell', { B2: null }).gives).toBe(0);
  });
});

describe('R8: a number in a label', () => {
  test.each([
    [['is', '5'], [5], [4.99, 5.01]],
    [['not', '5'], [4.99, 5.01], [5]],
    [
      ['under', '5'],
      [4.99, -100],
      [5, 5.01],
    ],
    [['most', '5'], [4.99, 5], [5.01]],
    [['over', '5'], [5.01], [5, 4.99]],
    [['least', '5'], [5, 5.01], [4.99]],
    [
      ['between', '5', '7'],
      [5, 6, 7],
      [4.99, 7.01],
    ],
    [['between', '5', '5'], [5], [4.99, 5.01]],
    [['between', '7', '5'], [], [5, 6, 7]],
    [
      ['between', '-10', '-0.5'],
      [-10, -0.5],
      [-10.1, -0.4, 0],
    ],
    [['any'], [5, null, 'x'], []],
    [['blank'], [null, EMPTY_TEXT], [0, 5, ' ']],
    [['filled'], [0, 5, ' '], [null, EMPTY_TEXT]],
  ])('%j', (condition, yes, no) => {
    for (const cell of yes)
      expect(fits('number', condition, cell), JSON.stringify(cell)).toBe(true);
    for (const cell of no)
      expect(fits('number', condition, cell), JSON.stringify(cell)).toBe(false);
  });
});

describe('R11: what is not a number, in a label', () => {
  test.each([
    [['under', '100'], true],
    [['under', '0'], false],
    [['most', '0'], true],
    [['is', '0'], true],
    [['not', '0'], false],
    [['not', '5'], true],
    [['over', '-1'], true],
    [['least', '1'], false],
    [['between', '-1', '1'], true],
    [['between', '1', '5'], false],
  ])('an empty cell counts as 0 for %j: %s', (condition, expected) => {
    expect(fits('number', condition, null)).toBe(expected);
  });

  test.each([
    [['under', '100'], false],
    [['most', '100'], false],
    [['over', '100'], true],
    [['least', '100'], true],
    [['between', '1', '100'], false],
    [['is', '90'], false],
    [['not', '90'], true],
  ])('a text is larger than every number for %j: %s', (condition, expected) => {
    // "" from a formula is a text too, and not an empty cell.
    for (const cell of ['many', '90', EMPTY_TEXT])
      expect(fits('number', condition, cell), JSON.stringify(cell)).toBe(
        expected,
      );
  });

  test('an error comes back when a condition looks at it', () => {
    const error = { error: '#N/A' };
    const rule = [[['under', '5']], 'Low'];
    const set = setOf(['number', 'text'], [rule], { otherwise: 'High' });
    expect(answerFor(set, [error, 'x'])).toEqual({ rule: null, gives: error });
    expect(answerFor(set, [{ error: '#DIV/0!' }, 'x']).gives).toEqual({
      error: '#DIV/0!',
    });
    expect(answerFor(set, [4, error])).toEqual({ rule: 1, gives: 'Low' });
  });
});

describe('AC-10: a date takes the whole day', () => {
  // The day before at noon, the day at midnight, at 18:00 and the day after.
  const CELLS = [DAY - 0.5, DAY, DAY + 0.75, DAY + 1].map(day);
  const DATES = [
    ['is', [false, true, true, false]],
    ['not', [true, false, false, true]],
    ['under', [true, false, false, false]],
    ['most', [true, true, true, false]],
    ['over', [false, false, false, true]],
    ['least', [false, true, true, true]],
  ];

  test.each(DATES)('%s, in a label', (op, expected) => {
    expect(CELLS.map((cell) => fits('date', [op, '2027-03-04'], cell))).toEqual(
      expected,
    );
  });

  test.each(DATES)('%s, in a total', (op, expected) => {
    expect(
      CELLS.map((cell) => isCounted('date', [op, '2027-03-04'], cell)),
    ).toEqual(expected);
  });

  test('between, with both days in it', () => {
    const march = ['between', '2027-03-01', '2027-03-31'];
    // 1 March is day 46447, and 31 March is day 46477.
    const cells = [46446.99, 46447, 46477.75, 46478].map(day);
    for (const check of [fits, isCounted])
      expect(cells.map((cell) => check('date', march, cell))).toEqual([
        false,
        true,
        true,
        false,
      ]);
  });

  test('an empty cell is before every date in a label', () => {
    expect(fits('date', ['under', '2027-03-04'], null)).toBe(true);
    expect(fits('date', ['not', '2027-03-04'], null)).toBe(true);
    expect(fits('date', ['is', '2027-03-04'], null)).toBe(false);
  });

  test('a date that is a text is after every date in a label', () => {
    expect(fits('date', ['over', '2027-03-04'], '2027-03-01')).toBe(true);
    expect(fits('date', ['under', '2027-03-04'], '2027-03-01')).toBe(false);
  });
});

describe('R8: a text', () => {
  test.each([
    ['fits', fits],
    ['counts', isCounted],
  ])('capital letters make no difference, a space does: %s', (_, check) => {
    const yes = ['North', 'north', 'NORTH'];
    const no = ['North ', ' North', 'South', 'Nort'];
    for (const cell of yes) {
      expect(check('text', ['is', 'North'], cell), cell).toBe(true);
      expect(check('text', ['not', 'North'], cell), cell).toBe(false);
    }
    for (const cell of [...no, null]) {
      expect(check('text', ['is', 'North'], cell), cell).toBe(false);
      expect(check('text', ['not', 'North'], cell), cell).toBe(true);
    }
  });

  test.each([
    ['fits', fits],
    ['counts', isCounted],
  ])('AC-21: a sign means itself: %s', (_, check) => {
    for (const [text, others] of [
      ['A*', ['AB', 'A', 'A**']],
      ['What?', ['Whats', 'What']],
      ['~old', ['old', '~~old']],
      ['b~c*', ['b~cd', 'bc*', 'b~~c*']],
      ['>5', [6, '=>5']],
      ['<5', [4, '=<5']],
      ['=1+1', [2, '1+1']],
      ['5" pipe', ['5 pipe', '5"" pipe']],
    ]) {
      expect(check('text', ['is', text], text), text).toBe(true);
      expect(check('text', ['not', text], text), text).toBe(false);
      for (const other of others) {
        expect(check('text', ['is', text], other), `${other}`).toBe(false);
        expect(check('text', ['not', text], other), `${other}`).toBe(true);
      }
    }
  });

  test('a formula that gives "" is empty in a label', () => {
    expect(fits('text', ['blank'], EMPTY_TEXT)).toBe(true);
    expect(fits('text', ['filled'], EMPTY_TEXT)).toBe(false);
  });

  test('a space is not empty', () => {
    for (const check of [fits, isCounted]) {
      expect(check('text', ['blank'], ' ')).toBe(false);
      expect(check('text', ['filled'], ' ')).toBe(true);
    }
  });
});

describe('R11: what counts in a total', () => {
  test.each([
    ['an empty cell for "under 100"', ['under', '100'], null, false],
    ['0 for "under 100"', ['under', '100'], 0, true],
    ['an empty cell for "is 0"', ['is', '0'], null, false],
    ['0 for "is 0"', ['is', '0'], 0, true],
    ['an empty cell for "at most 0"', ['most', '0'], null, false],
    ['an empty cell for "is not 0"', ['not', '0'], null, true],
    ['0 for "is not 0"', ['not', '0'], 0, false],
    ['a text for "is not 0"', ['not', '0'], 'open', true],
    ['90 as a text for "is 90"', ['is', '90'], '90', true],
    ['a text for "over 5"', ['over', '5'], 'many', false],
    ['90 as a text for "over 5"', ['over', '5'], '90', false],
    ['a text for "between 5 and 100"', ['between', '5', '100'], '90', false],
    ['the start of "between"', ['between', '5', '7'], 5, true],
    ['the end of "between"', ['between', '5', '7'], 7, true],
    ['just past "between"', ['between', '5', '7'], 7.01, false],
    ['an empty cell for "is empty"', ['blank'], null, true],
    ['"" from a formula for "is empty"', ['blank'], EMPTY_TEXT, true],
    ['0 for "is empty"', ['blank'], 0, false],
    ['an empty cell for "is filled in"', ['filled'], null, false],
    ['"" from a formula for "is filled in"', ['filled'], EMPTY_TEXT, true],
    ['an error for "over 5"', ['over', '5'], { error: '#N/A' }, false],
  ])('%s', (_, condition, cell, expected) => {
    expect(isCounted('number', condition, cell)).toBe(expected);
  });

  test('an empty date only counts for "is not"', () => {
    expect(isCounted('date', ['under', '2027-03-04'], null)).toBe(false);
    expect(isCounted('date', ['not', '2027-03-04'], null)).toBe(true);
    expect(isCounted('date', ['not', '2027-03-04'], 'later')).toBe(true);
  });

  test('all conditions have to fit', () => {
    const conditions = [
      ['least', '100'],
      ['is', 'North'],
    ];
    const set = setOf(['number', 'text'], [[conditions]], TOTAL);
    expect(counts(set, [100, 'north'])).toBe(true);
    expect(counts(set, [99, 'North'])).toBe(false);
    expect(counts(set, [100, 'South'])).toBe(false);
  });

  test('R7: only the first rule counts', () => {
    const set = setOf('number', [[['under', '10']], [['least', '10']]], TOTAL);
    expect(counts(set, [9])).toBe(true);
    expect(counts(set, [10])).toBe(false);
  });
});

describe('the total', () => {
  const total = (kind, rows) =>
    totalOf(
      setOf('number', [[['over', '0']]], { ...TOTAL, total: kind }),
      rows.map(([cell, add]) => ({ cells: [cell], add })),
    );
  const ROWS = [
    [1, 10],
    [2, 20],
    [0, 90],
    [3, null],
    [4, 'n/a'],
    [-1, 50],
  ];

  test('adds up the numbers of the rows that fit', () => {
    // 10 + 20. An empty cell and a text add nothing.
    expect(total('sum', ROWS)).toBe(30);
    expect(total('sum', [[0, 90]])).toBe(0);
    expect(total('sum', [])).toBe(0);
    // 5 - 7.
    expect(
      total('sum', [
        [1, 5],
        [1, -7],
      ]),
    ).toBe(-2);
  });

  test('counts the rows that fit, also without a number', () => {
    expect(total('count', ROWS)).toBe(4);
    expect(total('count', [[0, 1]])).toBe(0);
  });

  test('R13: averages only the numbers', () => {
    // (10 + 20) / 2.
    expect(total('average', ROWS)).toBe(15);
    expect(total('average', [[1, 0]])).toBe(0);
  });

  test.each([
    ['no row fits', [[0, 5]]],
    ['there are no rows', []],
    [
      'no row that fits has a number',
      [
        [1, null],
        [2, 'n/a'],
        [0, 5],
      ],
    ],
  ])('R13: an average is #DIV/0! when %s', (_, rows) => {
    expect(total('average', rows)).toEqual({ error: '#DIV/0!' });
  });
});

describe('R12: "Try it"', () => {
  // Compared as text, because a cell can be { date }.
  const rowWith = (rows, ...cells) =>
    rows.find((row) => JSON.stringify(row.cells) === JSON.stringify(cells));

  test('AC-23: a value below, on and above each limit, with its answer', () => {
    const rows = tryRows(
      setOf(
        'number',
        [
          [['under', '100'], 'Low'],
          [['most', '500'], 'Middle'],
        ],
        { otherwise: 'High' },
      ),
    );
    for (const [cell, rule, gives] of [
      [99, 1, 'Low'],
      [100, 2, 'Middle'],
      [101, 2, 'Middle'],
      [499, 2, 'Middle'],
      [500, 2, 'Middle'],
      [501, 'otherwise', 'High'],
      [null, 1, 'Low'],
    ])
      expect(rowWith(rows, cell), `${cell}`).toEqual({
        cells: [cell],
        rule,
        gives,
      });
  });

  test('both ends of "between" are limits', () => {
    const rows = tryRows(
      setOf('number', [[['between', '-5', '5'], 'Near']], { otherwise: 'Far' }),
    );
    const given = [-6, -5, -4, 4, 5, 6].map(
      (cell) => rowWith(rows, cell)?.gives,
    );
    expect(given).toEqual(['Far', 'Near', 'Near', 'Near', 'Near', 'Far']);
  });

  test('a limit with decimals goes by its last one', () => {
    const rows = tryRows(
      setOf('number', [
        [['most', '1.5'], 'Light'],
        [['least', '4999.99'], 'Heavy'],
      ]),
    );
    const given = [1.4, 1.5, 1.6, 4999.98, 4999.99, 5000].map(
      (cell) => rowWith(rows, cell)?.rule,
    );
    expect(given).toEqual([1, 1, null, null, 2, 2]);
    expect(rowWith(rows, 1.6).gives).toEqual({ error: '#N/A' });
  });

  test('a date has the day before and after', () => {
    const rows = tryRows(
      setOf('date', [[['most', '2027-03-04'], 'Early']], { otherwise: 'Late' }),
    );
    const given = [DAY - 1, DAY, DAY + 1].map(
      (days) => rowWith(rows, day(days))?.gives,
    );
    expect(given).toEqual(['Early', 'Early', 'Late']);
    expect(rowWith(rows, null).gives).toBe('Early');
  });

  test('AC-17: a text in a column of numbers has a row', () => {
    const rows = tryRows(
      setOf('number', [[['under', '100'], 'Low']], { otherwise: 'High' }),
    );
    const texts = rows.filter(({ cells: [cell] }) => typeof cell === 'string');
    expect(texts.length).toBeGreaterThan(0);
    for (const row of texts)
      expect(row).toMatchObject({ rule: 'otherwise', gives: 'High' });
  });

  test('a text has the text itself, another one and an empty cell', () => {
    const rows = tryRows(
      setOf('text', [[['is', 'North'], 'N']], { otherwise: 'Other' }),
    );
    expect(rowWith(rows, 'North')).toMatchObject({ rule: 1, gives: 'N' });
    expect(rowWith(rows, null)).toMatchObject({ gives: 'Other' });
    expect(
      rows.some(
        ({ cells: [cell], gives }) =>
          typeof cell === 'string' &&
          cell.trim().toLowerCase() !== 'north' &&
          gives === 'Other',
      ),
    ).toBe(true);
  });

  test('with more columns, the others fit the first rule', () => {
    const rows = tryRows(
      setOf(
        ['number', 'text'],
        [
          [
            [
              ['over', '500'],
              ['is', 'North'],
            ],
            'A',
          ],
        ],
        { otherwise: 'B' },
      ),
    );
    for (const row of rows) expect(row.cells).toHaveLength(2);
    expect(rowWith(rows, 499, 'North')?.gives).toBe('B');
    expect(rowWith(rows, 500, 'North')?.gives).toBe('B');
    expect(rowWith(rows, 501, 'North')?.gives).toBe('A');
    expect(rowWith(rows, null, 'North')?.gives).toBe('B');
    const empty = rows.find(({ cells }) => cells[1] === null);
    expect(empty.cells[0]).toBeGreaterThan(500);
    expect(empty.gives).toBe('B');
  });

  test('a total says what counts', () => {
    const rows = tryRows(setOf('number', [[['least', '100']]], TOTAL));
    const given = [99, 100, 101, null].map(
      (cell) => rowWith(rows, cell)?.counts,
    );
    expect(given).toEqual([false, true, true, false]);
    const texts = rows.filter(({ cells: [cell] }) => typeof cell === 'string');
    expect(texts.length).toBeGreaterThan(0);
    for (const row of texts) expect(row.counts).toBe(false);
    for (const row of rows) expect(row).toHaveProperty('add');
  });
});

test('with two columns, each rule that can be reached has a row', () => {
  const rows = tryRows({
    kind: 'label',
    program: 'sheets',
    otherwise: '',
    otherwiseKind: 'empty',
    columns: [
      { id: 'a', name: 'Amount', kind: 'number', cell: 'B2' },
      { id: 'b', name: 'Country', kind: 'text', cell: 'C2' },
    ],
    rules: [
      ['Check VAT', 'over', '500', 'is', 'Germany'],
      ['Small', 'under', '100', 'any', ''],
      ['Medium', 'most', '500', 'any', ''],
      ['Large', 'over', '500', 'any', ''],
    ].map(([answer, op1, a1, op2, a2]) => ({
      id: answer,
      answer,
      answerKind: 'text',
      op1,
      a1,
      b1: '',
      op2,
      a2,
      b2: '',
      op3: 'any',
      a3: '',
      b3: '',
    })),
  });
  expect(new Set(rows.map(({ rule }) => rule))).toEqual(new Set([1, 2, 3, 4]));
});

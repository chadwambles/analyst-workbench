import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { emptyGets, never, twoFit, uncovered } from './cover.js';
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

const cellsOf = (set) => uncovered(set).map(({ cells }) => cells);
const neverOf = (set) =>
  never(set).map(({ number, by }) => [number, by.toSorted((a, b) => a - b)]);

describe('AC-11: what no rule covers', () => {
  test('exactly 100, between under and over', () => {
    const [first, ...others] = uncovered(
      setOf('number', [
        [['under', '100'], 'Low'],
        [['over', '100'], 'High'],
      ]),
    );
    expect(first.cells).toEqual([100]);
    expect(first.words).toContain('exactly 100');
    expect(others).toEqual([]);
  });

  test.each([
    [
      'under and at least',
      [
        ['under', '100'],
        ['least', '100'],
      ],
    ],
    [
      'three that meet',
      [
        ['under', '100'],
        ['between', '100', '500'],
        ['over', '500'],
      ],
    ],
    ['anything', [['any']]],
    ['is empty and is filled in', [['blank'], ['filled']]],
    [
      'is and is not',
      [
        ['is', '5'],
        ['not', '5'],
      ],
    ],
  ])('nothing with %s', (_, conditions) => {
    const rules = conditions.map((condition) => [condition, 'X']);
    expect(uncovered(setOf('number', rules))).toEqual([]);
  });

  test('each kind of case is there once', () => {
    // Below 5, between 5 and 6, above 6, and an empty cell.
    const cells = cellsOf(
      setOf('number', [
        [['is', '5'], 'A'],
        [['is', '6'], 'B'],
      ]),
    ).map(([cell]) => cell);
    expect(cells).toHaveLength(4);
    expect(cells).toContain(null);
    const [below, between, above] = cells
      .filter((cell) => cell !== null)
      .toSorted((a, b) => a - b);
    expect(below).toBeLessThan(5);
    expect(between > 5 && between < 6).toBe(true);
    expect(above).toBeGreaterThan(6);
  });

  test('between two limits with decimals', () => {
    const [[cell], ...others] = cellsOf(
      setOf('number', [
        [['most', '4999.98'], 'A'],
        [['least', '4999.99'], 'B'],
      ]),
    );
    expect(cell > 4999.98 && cell < 4999.99).toBe(true);
    expect(others).toEqual([]);
  });

  test('an empty cell is one, when only that is left', () => {
    expect(cellsOf(setOf('number', [[['filled'], 'A']]))).toEqual([[null]]);
    expect(
      cellsOf(
        setOf('number', [
          [['under', '-5'], 'A'],
          [['over', '-5'], 'B'],
          [['is', '-5'], 'C'],
        ]),
      ),
    ).toEqual([]);
    // Empty is 0, which is at least -5 and not under it.
    const cells = cellsOf(setOf('number', [[['least', '-5'], 'A']]));
    expect(cells).toHaveLength(1);
    expect(cells[0][0]).toBeLessThan(-5);
  });

  test('a day is one kind of case, and there is nothing between two', () => {
    const two = [
      [['most', '2027-03-04'], 'A'],
      [['least', '2027-03-05'], 'B'],
    ];
    expect(uncovered(setOf('date', two))).toEqual([]);
    // Only 5 March, which is day 46451.
    const gap = [two[0], [['least', '2027-03-06'], 'B']];
    const [[cell], ...others] = cellsOf(setOf('date', gap));
    expect(Math.floor(cell.date)).toBe(46451);
    expect(others).toEqual([]);
  });

  test('a text that is named, any other text and an empty cell', () => {
    const cells = cellsOf(
      setOf('text', [
        [['is', 'North'], 'N'],
        [['is', 'NORTH'], 'N'],
      ]),
    ).map(([cell]) => cell);
    expect(cells).toHaveLength(2);
    expect(cells).toContain(null);
    // A space at the end makes it another text.
    expect(
      cellsOf(
        setOf('text', [
          [['not', 'North '], 'A'],
          [['is', 'North'], 'B'],
        ]),
      ),
    ).toEqual([['North ']]);
  });

  test('another text is never one that is named', () => {
    const named = ['Other', 'Another', 'Other text', 'Another text', 'x', 'a'];
    const others = cellsOf(
      setOf(
        'text',
        named.map((name) => [['is', name], 'A']),
      ),
    ).filter(([cell]) => cell !== null);
    expect(others).toHaveLength(1);
    expect(others[0][0].trim()).not.toBe('');
    expect(named.map((name) => name.toLowerCase())).not.toContain(
      others[0][0].toLowerCase(),
    );
  });

  test('AC-13: "Otherwise" does not hide them', () => {
    const rules = [
      [['under', '100'], 'Low'],
      [['over', '100'], 'High'],
    ];
    expect(cellsOf(setOf('number', rules, { otherwise: 'Check' }))).toEqual([
      [100],
    ]);
  });

  test('a total has none', () => {
    const set = setOf('number', [[['least', '100']]], TOTAL);
    expect(uncovered(set)).toEqual([]);
    expect(never(set)).toEqual([]);
    expect(twoFit(set)).toEqual([]);
  });

  test('an unfinished rule set has none', () => {
    const sets = [
      createItem(sheet, 's1', NOW),
      setOf('number', [], { otherwise: 'Check' }),
      setOf('number', [
        [['under', '1,200'], 'Small'],
        [['least', '1200'], 'Large'],
      ]),
      setOf('date', [[['under', 'Marhc 3'], 'Early']]),
    ];
    for (const set of sets) {
      expect(uncovered(set)).toEqual([]);
      expect(never(set)).toEqual([]);
      expect(twoFit(set)).toEqual([]);
      expect(emptyGets(set)).toBeNull();
    }
  });
});

describe('AC-12: more columns', () => {
  test('one that is left has a value for both', () => {
    const set = setOf(
      ['number', 'text'],
      [
        [[['most', '500'], ['any']], 'A'],
        [
          [
            ['over', '500'],
            ['not', 'North'],
          ],
          'B',
        ],
      ],
    );
    set.columns[0].name = 'Price';
    const [{ cells, words }, ...others] = uncovered(set);
    expect(cells[0]).toBeGreaterThan(500);
    expect(cells[1].toLowerCase()).toBe('north');
    expect(words).toMatch(/a price over 500 with the region North/i);
    expect(others).toEqual([]);
  });

  test('all of them together', () => {
    // Below, on and above 100 and empty, with North, another text and empty: 4 * 3.
    // The rule takes above 100 with North.
    const conditions = [
      ['over', '100'],
      ['is', 'North'],
    ];
    const cells = cellsOf(setOf(['number', 'text'], [[conditions, 'A']]));
    expect(cells).toHaveLength(11);
    expect(cells).toContainEqual([null, null]);
  });

  test('all are in the list, also when there are more than ten', () => {
    // Ten numbers: one below, nine between, one above and an empty cell.
    const rules = Array.from({ length: 10 }, (_, nr) => [
      ['is', String((nr + 1) * 10)],
      'A',
    ]);
    expect(uncovered(setOf('number', rules))).toHaveLength(12);
  });

  test('20 rules on three columns can be worked out', () => {
    // Each column has 20 numbers, 19 places between them, below, above and an empty
    // cell, which is 42. So 42 * 42 * 42 - 20.
    const rules = Array.from({ length: 20 }, (_, nr) => {
      const condition = ['is', String((nr + 1) * 10)];
      return [[condition, condition, condition], 'A'];
    });
    const set = setOf(['number', 'number', 'number'], rules);
    expect(uncovered(set)).toHaveLength(74068);
  });
});

describe('AC-14: a rule that is never reached', () => {
  test('one earlier rule takes it', () => {
    const [found, ...others] = never(
      setOf('number', [
        [['under', '100'], 'Low'],
        [['least', '500'], 'High'],
        [['under', '50'], 'Very low'],
      ]),
    );
    expect(found).toMatchObject({ number: 3, by: [1] });
    expect(found.words).toBe(
      'Rule 3 is never reached. Everything that fits it already fits rule 1.',
    );
    expect(others).toEqual([]);
  });

  test('two earlier rules take it together', () => {
    const set = setOf('number', [
      [['most', '100'], 'Letter'],
      [['over', '100'], 'Parcel'],
      [['between', '50', '150'], 'Check'],
    ]);
    expect(neverOf(set)).toEqual([[3, [1, 2]]]);
    expect(never(set)[0].words).toContain('Rule 3 is never reached.');
  });

  test('two rules leave one day', () => {
    const third = [['between', '2027-03-01', '2027-03-15'], 'C'];
    const until = [['under', '2027-03-10'], 'A'];
    const from = (date) => [['least', date], 'B'];
    expect(neverOf(setOf('date', [until, from('2027-03-10'), third]))).toEqual([
      [3, [1, 2]],
    ]);
    expect(neverOf(setOf('date', [until, from('2027-03-11'), third]))).toEqual(
      [],
    );
  });

  test('a rule that still gets one number is reached', () => {
    const set = setOf('number', [
      [['under', '100'], 'A'],
      [['over', '100'], 'B'],
      [['between', '50', '150'], 'C'],
    ]);
    expect(never(set)).toEqual([]);
  });

  test('a condition that can not be true', () => {
    const between = (a, b) => setOf('number', [[['between', a, b], 'A']]);
    expect(neverOf(between('10', '5'))).toEqual([[1, []]]);
    expect(neverOf(between('5', '5'))).toEqual([]);
    expect(
      neverOf(setOf('date', [[['between', '2027-03-31', '2027-03-01'], 'A']])),
    ).toEqual([[1, []]]);
  });

  test('the same text with other capital letters', () => {
    const set = setOf('text', [
      [['is', 'North'], 'A'],
      [['is', 'NORTH'], 'B'],
      [['is', 'North '], 'C'],
    ]);
    expect(neverOf(set)).toEqual([[2, [1]]]);
  });

  test('on two columns', () => {
    const set = setOf(
      ['number', 'text'],
      [
        [
          [
            ['over', '10'],
            ['is', 'VIP'],
          ],
          'A',
        ],
        [[['any'], ['is', 'VIP']], 'B'],
        [
          [
            ['most', '10'],
            ['is', 'VIP'],
          ],
          'C',
        ],
        [
          [
            ['most', '10'],
            ['is', 'Basic'],
          ],
          'D',
        ],
      ],
    );
    expect(neverOf(set)).toEqual([[3, [2]]]);
  });

  test('everything after "anything"', () => {
    const set = setOf('number', [
      [['any'], 'A'],
      [['under', '5'], 'B'],
      [['blank'], 'C'],
    ]);
    expect(neverOf(set)).toEqual([
      [2, [1]],
      [3, [1]],
    ]);
  });
});

describe('AC-15: two rules fit the same case', () => {
  test('and the first one wins', () => {
    const [found, ...others] = twoFit(
      setOf('number', [
        [['most', '100'], 'Low'],
        [['least', '100'], 'High'],
      ]),
    );
    expect(found).toEqual({
      cells: [100],
      first: 1,
      second: 2,
      words: '100 fits rule 1 and rule 2. The first one wins, so it gets Low.',
    });
    expect(others).toEqual([]);
  });

  test('says nothing when they give the same answer', () => {
    const set = setOf('number', [
      [['most', '100'], 'Low'],
      [['least', '100'], 'Low'],
    ]);
    expect(twoFit(set)).toEqual([]);
  });

  test('says nothing when no case fits both', () => {
    const set = setOf('number', [
      [['under', '100'], 'Low'],
      [['least', '100'], 'High'],
    ]);
    expect(twoFit(set)).toEqual([]);
  });

  test('an empty cell can be one', () => {
    const set = setOf('number', [
      [['blank'], 'None'],
      [['between', '-1', '1'], 'Small'],
    ]);
    expect(twoFit(set)).toMatchObject([{ cells: [null], first: 1, second: 2 }]);
  });
});

describe('AC-16: what an empty cell gets', () => {
  const rulesOf = (kind, conditions, parts) =>
    setOf(
      kind,
      conditions.map((condition, nr) => [condition, `Answer ${nr + 1}`]),
      parts,
    );

  test.each([
    ['under 100', 'number', [['under', '100']], 1],
    [
      'at most 0',
      'number',
      [
        ['under', '0'],
        ['most', '0'],
      ],
      2,
    ],
    [
      'is 0',
      'number',
      [
        ['not', '0'],
        ['is', '0'],
      ],
      2,
    ],
    [
      'is not 5',
      'number',
      [
        ['is', '5'],
        ['not', '5'],
      ],
      2,
    ],
    ['between -1 and 1', 'number', [['between', '-1', '1']], 1],
    [
      'before a date',
      'date',
      [
        ['least', '2027-03-04'],
        ['under', '2027-03-04'],
      ],
      2,
    ],
    ['is not a date', 'date', [['not', '2027-03-04']], 1],
    [
      'is not North',
      'text',
      [
        ['is', 'North'],
        ['not', 'North'],
      ],
      2,
    ],
  ])('%s gets it', (_, kind, conditions, rule) => {
    const found = emptyGets(rulesOf(kind, conditions));
    expect(found.rule).toBe(rule);
    expect(found.words).toContain(`Answer ${rule}`);
  });

  test.each([
    ['over 0', 'number', [['over', '0']]],
    ['under 0', 'number', [['under', '0']]],
    ['is not 0', 'number', [['not', '0']]],
    ['from a date', 'date', [['least', '2027-03-04']]],
    ['is a text', 'text', [['is', 'North']]],
    ['"anything"', 'number', [['any']]],
    ['a rule for empty cells first', 'number', [['blank'], ['under', '100']]],
    ['a rule for what is filled in', 'number', [['filled']]],
  ])('%s does not', (_, kind, conditions) => {
    expect(emptyGets(rulesOf(kind, conditions))).toBeNull();
  });

  test('"Otherwise" and a reason make no difference', () => {
    const parts = { otherwise: 'High', keep: 'It is always filled in' };
    expect(emptyGets(rulesOf('number', [['under', '5']], parts)).rule).toBe(1);
  });

  test('on the second column', () => {
    const conditions = [
      ['is', 'North'],
      ['under', '5'],
    ];
    const set = setOf(['text', 'number'], [[conditions, 'Low']]);
    expect(emptyGets(set).rule).toBe(1);
  });

  test('in a total, only "is not"', () => {
    const total = (kind, condition) =>
      emptyGets(setOf(kind, [[condition]], TOTAL));
    expect(total('number', ['under', '100'])).toBeNull();
    expect(total('number', ['is', '0'])).toBeNull();
    expect(total('number', ['not', '0']).rule).toBe(1);
    expect(total('text', ['not', 'North']).rule).toBe(1);
  });
});

describe('random rules', () => {
  const SETS = 300;
  const LIMITS = {
    number: ['-2', '0', '1', '1.5', '2', '2.5', '3', '10'],
    date: [
      '2027-03-04',
      '2027-03-05',
      '2027-03-06',
      '2027-03-10',
      '2027-04-01',
    ],
    text: ['North', 'NORTH', 'North ', 'South', '5', 'A*'],
  };
  const DAYS = {
    '2027-03-04': 46450,
    '2027-03-05': 46451,
    '2027-03-06': 46452,
    '2027-03-10': 46456,
    '2027-04-01': 46478,
  };
  const EMPTY = { formula: '=""' };

  // The same numbers on every run.
  let seed = 73;
  const random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const oneOf = (list) => list[Math.floor(random() * list.length)];

  const randomCondition = (kind) => {
    const op = oneOf(
      kind === 'text'
        ? ['any', 'is', 'is', 'not', 'blank', 'filled']
        : [
            'any',
            'any',
            'is',
            'not',
            'under',
            'most',
            'over',
            'least',
            'between',
            'blank',
            'filled',
          ],
    );
    if (['any', 'blank', 'filled'].includes(op)) return [op];
    return [
      op,
      oneOf(LIMITS[kind]),
      op === 'between' ? oneOf(LIMITS[kind]) : '',
    ];
  };
  const randomSet = () => {
    const kinds = Array.from({ length: 1 + Math.floor(random() * 3) }, () =>
      oneOf(['number', 'date', 'text']),
    );
    const rules = Array.from({ length: 1 + Math.floor(random() * 8) }, () => [
      kinds.map(randomCondition),
      oneOf(['Low', 'Middle', 'High']),
    ]);
    return { kinds, rules, set: setOf(kinds, rules) };
  };

  const limitOf = (kind, text) => (kind === 'date' ? DAYS[text] : Number(text));

  // Whether a cell fits, written out from R8 and R11.
  function fitsCell(kind, [op, a, b], cell) {
    const isEmpty = cell === null || cell === EMPTY;
    if (op === 'any') return true;
    if (op === 'blank') return isEmpty;
    if (op === 'filled') return !isEmpty;
    if (kind === 'text') {
      const isSame = !isEmpty && cell.toLowerCase() === a.toLowerCase();
      return op === 'is' ? isSame : !isSame;
    }
    // Empty is 0, and a text is larger than every number.
    const plain = cell?.date ?? cell ?? 0;
    const size = typeof plain === 'number' ? plain : Infinity;
    const from = limitOf(kind, a);
    // Where the limit ends: a day has 24 hours.
    const isPast = (limit) =>
      kind === 'date' ? size >= limit + 1 : size > limit;
    if (op === 'under') return size < from;
    if (op === 'least') return size >= from;
    if (op === 'over') return isPast(from);
    if (op === 'most') return !isPast(from);
    if (op === 'between') return size >= from && !isPast(limitOf(kind, b));
    const isOn = size >= from && !isPast(from);
    return op === 'is' ? isOn : !isOn;
  }

  // Every value to try in a column, and the kind of case each one is.
  function columnOf(kind, conditions) {
    const texts = conditions.flatMap(([, a, b]) => [a, b].filter(Boolean));
    const isUsed = conditions.some(([op]) => op !== 'any');
    const limits =
      kind === 'text' ? [] : texts.map((text) => limitOf(kind, text));
    const values = {
      number: () => [
        -50,
        50,
        ...limits.flatMap((n) => [n - 0.01, n, n + 0.01]),
      ],
      date: () =>
        [
          40000,
          50000,
          ...limits.flatMap((n) => [n - 0.5, n, n + 0.5, n + 1]),
        ].map((date) => ({ date })),
      text: () => [...texts, 'Something else'],
    }[kind]();
    if (kind !== 'text') values.push('a text', EMPTY);
    const kindOf = (cell) => {
      if (!isUsed) return '';
      if (cell === null || cell === EMPTY) return 'empty';
      if (kind === 'text') {
        const isNamed = texts.some(
          (text) => text.toLowerCase() === cell.toLowerCase(),
        );
        return isNamed ? cell.toLowerCase() : '(another)';
      }
      const plain = cell.date === undefined ? cell : Math.floor(cell.date);
      const size = typeof plain === 'number' ? plain : Infinity;
      const place = new Set(limits.filter((limit) => limit < size)).size;
      return limits.includes(size) ? `on ${size}` : `after ${place}`;
    };
    // The rules that fit, as bits: 1 for the first rule, 2 for the second, then 4.
    const bitsOf = (cell) =>
      conditions.reduce(
        (bits, condition, nr) =>
          bits + (fitsCell(kind, condition, cell) ? 2 ** nr : 0),
        0,
      );
    return {
      isUsed,
      kindOf,
      bitsOf,
      cells: [null, ...values].map((cell) => ({
        bits: bitsOf(cell),
        name: kindOf(cell),
        isOdd: cell === EMPTY,
      })),
    };
  }

  const numbersIn = (bits) =>
    [1, 2, 3, 4, 5, 6, 7, 8].filter((number) => bits & (2 ** (number - 1)));

  // A formula that gives "" is odd: it is empty and larger than every number. The spec
  // does not say if it counts for "never reached", so both answers are fine there.
  function tryAll({ kinds, rules }) {
    const columns = kinds.map((kind, at) =>
      columnOf(
        kind,
        rules.map(([conditions]) => conditions[at]),
      ),
    );
    let combined = new Map([['', { bits: 2 ** rules.length - 1, names: [] }]]);
    for (const { cells } of columns) {
      const next = new Map();
      for (const one of combined.values())
        for (const { bits, name, isOdd } of cells) {
          const both = {
            bits: one.bits & bits,
            names: [...one.names, name],
            isOdd: one.isOdd || isOdd,
          };
          next.set(JSON.stringify(both), both);
        }
      combined = next;
    }
    const all = [...combined.values()].map((one) => ({
      ...one,
      fitting: numbersIn(one.bits),
    }));
    return { columns, all, usual: all.filter(({ isOdd }) => !isOdd) };
  }

  const answersDiffer = (rules, a, b) => rules[a - 1][1] !== rules[b - 1][1];

  const made = Array.from({ length: SETS }, randomSet).map((one) => ({
    ...one,
    ...tryAll(one),
  }));
  const bitsOfCells = (columns, cells) =>
    columns.reduce((bits, { bitsOf }, at) => bits & bitsOf(cells[at]), 255);
  const wordsOf = ({ kinds, rules }) => JSON.stringify({ kinds, rules });
  const sorted = (names) => [...new Set(names)].toSorted();

  test('there is enough of everything', () => {
    const left = made.filter(({ usual }) => usual.some(({ bits }) => !bits));
    expect(left.length).toBeGreaterThan(50);
    expect(made.length - left.length).toBeGreaterThan(50);
    for (const size of [1, 2, 3])
      expect(
        made.filter(({ kinds }) => kinds.length === size).length,
      ).toBeGreaterThan(50);
  });

  test('uncovered has every kind of case that no rule fits, once', () => {
    for (const one of made) {
      const { columns, set, usual } = one;
      const found = uncovered(set).map(({ cells }) => {
        expect(cells, wordsOf(one)).toHaveLength(columns.length);
        return columns.map(({ kindOf }, at) => kindOf(cells[at])).join(' | ');
      });
      const expected = usual
        .filter(({ bits }) => bits === 0)
        .map(({ names }) => names.join(' | '));
      expect(sorted(found), wordsOf(one)).toEqual(sorted(expected));
      // A column with only "anything" has no kinds to tell apart.
      if (columns.every(({ isUsed }) => isUsed))
        expect(found, wordsOf(one)).toHaveLength(sorted(expected).length);
    }
  });

  test('never has every rule that is never the first to fit', () => {
    for (const one of made) {
      const { all, rules, set, usual } = one;
      const found = never(set);
      const reached = (cases, number) =>
        cases.some(({ fitting }) => fitting[0] === number);
      for (let number = 1; number <= rules.length; number += 1) {
        const isFound = found.some((rule) => rule.number === number);
        const usually = !reached(usual, number);
        if (usually === !reached(all, number))
          expect(isFound, `rule ${number}: ${wordsOf(one)}`).toBe(usually);
      }
      for (const { number, by } of found) {
        const cases = usual.filter(({ fitting }) => fitting.includes(number));
        expect(by.length === 0, wordsOf(one)).toBe(cases.length === 0);
        expect(by.every((earlier) => earlier < number)).toBe(true);
        for (const { fitting } of cases)
          expect(
            by.some((earlier) => fitting.includes(earlier)),
            wordsOf(one),
          ).toBe(true);
      }
    }
  });

  test('twoFit has a case that fits both, and the first one wins', () => {
    for (const one of made) {
      const { all, columns, rules, set, usual } = one;
      const found = twoFit(set);
      const isThere = (cases) =>
        cases.some(({ fitting: [first, ...later] }) =>
          later.some((second) => answersDiffer(rules, first, second)),
        );
      if (isThere(usual) === isThere(all))
        expect(found.length > 0, wordsOf(one)).toBe(isThere(usual));
      for (const { cells, first, second } of found) {
        const fitting = numbersIn(bitsOfCells(columns, cells));
        expect(fitting[0], wordsOf(one)).toBe(first);
        expect(fitting.slice(1), wordsOf(one)).toContain(second);
        expect(answersDiffer(rules, first, second), wordsOf(one)).toBe(true);
      }
    }
  });
});

import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { formulasFor } from './formula.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';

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

const LOW_HIGH = [
  [['under', '100'], 'Low'],
  [['least', '100'], 'High'],
];
const withColumn = (set, parts) => ({
  ...set,
  columns: [{ ...set.columns[0], ...parts }, ...set.columns.slice(1)],
});
const expectStep = (set, [status, message, action]) => {
  expect(sheet.status(set)).toBe(status);
  expect(nextStep(set)).toMatchObject({ message, action });
};

describe('the rule set', () => {
  // What a part can hold: the start, or one of the choices.
  const valuesOf = ({ start = '', choices }) => [
    start,
    ...Object.keys(choices),
  ];

  test('AC-6: the sheet has the names and limits of the spec', () => {
    expect(sheet).toMatchObject({
      key: 'sets',
      item: 'rule set',
      items: 'rule sets',
      untitled: 'Untitled rule set',
      ready: 'Ready',
      fields: {
        add: { limit: 80 },
        otherwise: { limit: 120 },
        keep: { limit: 200 },
      },
      tables: {
        columns: {
          limit: 3,
          parts: { name: { limit: 80 }, cell: { limit: 80 } },
        },
        rules: { limit: 20, parts: { answer: { limit: 120 } } },
      },
    });
    for (const nr of [1, 2, 3])
      for (const part of [`a${nr}`, `b${nr}`])
        expect(sheet.tables.rules.parts[part].limit, part).toBe(80);
  });

  test('the choices are those of the spec', () => {
    const { fields, tables } = sheet;
    const { columns, rules } = tables;
    for (const [shape, values] of [
      [fields.program, ['excel', 'sheets']],
      [fields.kind, ['label', 'total']],
      [fields.total, ['sum', 'count', 'average']],
      [fields.otherwiseKind, ['empty', 'text', 'number', 'cell']],
      [fields.copies, ['yes', '']],
      [fields.sameCell, ['yes', '']],
      [fields.semicolon, ['yes', '']],
      [columns.parts.kind, ['number', 'date', 'text']],
      [rules.parts.answerKind, ['text', 'number', 'cell']],
      ...['op1', 'op2', 'op3'].map((op) => [
        rules.parts[op],
        [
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
      ]),
    ])
      expect(valuesOf(shape)).toEqual(expect.arrayContaining(values));
  });

  test('R7: a new one gives each row a label or a number', () => {
    expect(createItem(sheet, 's1', NOW)).toMatchObject({
      title: 'Untitled rule set',
      kind: 'label',
      add: '',
      otherwise: '',
      keep: '',
      copies: '',
      sameCell: '',
      semicolon: '',
      columns: [],
      rules: [],
    });
  });
});

test('R1: there are nine statuses', () => {
  expect(STATUS).toEqual({
    columns: 'Name the columns',
    rule: 'Add a rule',
    condition: 'Finish every condition',
    answer: 'Fill in every answer',
    ranges: 'Fix the ranges',
    never: 'Fix a rule that never counts',
    otherwise: 'Say what happens otherwise',
    empty: 'Say what an empty cell gets',
    ready: 'Ready',
  });
});

describe('AC-26: the status and the callout', () => {
  const COLUMNS = [
    'Name the columns',
    'Which column do the rules look at, and in which cell is its first value?',
    'Go to the first column',
  ];

  test.each([
    ['a new rule set', createItem(sheet, 's1', NOW)],
    ['no name', withColumn(setOf('number', LOW_HIGH), { name: '' })],
    ['a name of spaces', withColumn(setOf('number', LOW_HIGH), { name: '  ' })],
    ['no cell', withColumn(setOf('number', LOW_HIGH), { cell: '' })],
    ['a cell of spaces', withColumn(setOf('number', LOW_HIGH), { cell: ' ' })],
    ['no name and no rules', withColumn(setOf('number', []), { name: '' })],
  ])('%s', (_, set) => {
    expectStep(set, COLUMNS);
  });

  test('the second column has no name', () => {
    const set = setOf(['number', 'text'], [[[['any'], ['any']], 'A']]);
    set.columns[1].name = '';
    expect(sheet.status(set)).toBe('Name the columns');
  });

  test.each([
    ['no rules', setOf('number', [])],
    ['no rules, but "Otherwise"', setOf('number', [], { otherwise: 'Check' })],
    [
      'a total without a rule or a range',
      setOf('number', [], { ...TOTAL, add: '' }),
    ],
  ])('%s', (_, set) => {
    expectStep(set, ['Add a rule', 'What is the first rule?', 'Add a rule']);
  });

  test('a condition without a value', () => {
    // Rule 1 has no answer, which comes later in R1.
    const set = setOf('number', [
      [['least', '100'], ''],
      [['under'], 'Low'],
    ]);
    expectStep(set, [
      'Finish every condition',
      'Rule 2 has no number behind "under".',
      'Go to rule 2',
    ]);
  });

  test('AC-8: a date that is not one', () => {
    const set = setOf('date', [
      [['least', '2027-03-03'], 'Late'],
      [['under', 'Marhc 3'], 'Early'],
    ]);
    expectStep(set, [
      'Finish every condition',
      `"Marhc 3" isn't a date. Write it as 2027-03-03.`,
      'Go to rule 2',
    ]);
  });

  test('AC-8: a number with a dollar and a comma', () => {
    const set = setOf('number', [[['under', '$1,200'], 'Small']]);
    expect(sheet.status(set)).toBe('Finish every condition');
    expect(nextStep(set).message).toMatch(/1200/);
    expect(nextStep(set).action).toBe('Go to rule 1');
  });

  test('a condition on the second column', () => {
    const conditions = [['under', '5'], ['is']];
    const set = setOf(['number', 'text'], [[conditions, 'A']]);
    expect(sheet.status(set)).toBe('Finish every condition');
    expect(nextStep(set).action).toBe('Go to rule 1');
  });

  test('an average that leaves out one day', () => {
    const set = setOf('date', [[['not', '2027-03-04']]], {
      ...TOTAL,
      total: 'average',
    });
    expect(sheet.status(set)).toBe('Finish every condition');
    expect(nextStep(set).message).toMatch(
      /^An average can't leave out one day/,
    );
    for (const total of ['sum', 'count'])
      expect(sheet.status({ ...set, total })).toBe('Ready');
  });

  test.each([
    ['nothing', ''],
    ['only spaces', '   '],
  ])('an answer of %s', (_, answer) => {
    // Rule 2 is never reached too, which comes later in R1.
    const set = setOf('number', [
      [['under', '100'], 'Low'],
      [['under', '50'], answer],
    ]);
    expectStep(set, [
      'Fill in every answer',
      'What does a row get when it fits rule 2?',
      'Go to rule 2',
    ]);
  });

  test('AC-20: ranges that differ', () => {
    const set = setOf('number', [[['over', '5']]], {
      ...TOTAL,
      cells: ['B2:B500'],
      add: 'C2:C400',
    });
    expectStep(set, [
      'Fix the ranges',
      'B2:B500 has 499 rows and C2:C400 has 399. They have to be the same.',
      'Go to the ranges',
    ]);
    expect(formulasFor(set)).toEqual([]);
  });

  test('a total without numbers', () => {
    const set = setOf('number', [[['over', '5']]], { ...TOTAL, add: ' ' });
    expect(sheet.status(set)).toBe('Fix the ranges');
    expect(nextStep(set).action).toBe('Go to the ranges');
    expect(sheet.status({ ...set, total: 'average' })).toBe('Fix the ranges');
    expect(sheet.status({ ...set, total: 'count' })).toBe('Ready');
  });

  test('AC-14: a rule that is never reached', () => {
    // 500 is not covered either, which comes later in R1.
    const set = setOf('number', [
      [['under', '100'], 'Low'],
      [['over', '500'], 'High'],
      [['under', '50'], 'Very low'],
    ]);
    expectStep(set, [
      'Fix a rule that never counts',
      'Rule 3 is never reached. Everything that fits it already fits rule 1.',
      'Go to rule 3',
    ]);
  });

  test('a rule that can not be true', () => {
    const set = setOf('number', [[['between', '10', '5'], 'A']]);
    expect(sheet.status(set)).toBe('Fix a rule that never counts');
    expect(nextStep(set).action).toBe('Go to rule 1');
  });

  test('AC-11: something that is not covered', () => {
    // An empty cell gets Low, which comes later in R1.
    const rules = [
      [['under', '100'], 'Low'],
      [['over', '100'], 'High'],
    ];
    const step = [
      'Say what happens otherwise',
      'No rule covers exactly 100. What should it get?',
      'Go to "Otherwise"',
    ];
    expectStep(setOf('number', rules), step);
    // The reason is only about empty cells.
    expectStep(setOf('number', rules, { keep: 'It is fine' }), step);
    expectStep(
      { ...setOf('number', rules, { otherwise: '  ' }), otherwiseKind: 'text' },
      step,
    );
  });

  test('AC-16: an empty cell gets the answer of a rule', () => {
    const step = [
      'Say what an empty cell gets',
      `An empty cell counts as 0, so it gets "Low". Add a rule for empty cells, or say why it's fine.`,
      'Go to "Empty cells"',
    ];
    expectStep(setOf('number', LOW_HIGH), step);
    expectStep(setOf('number', LOW_HIGH, { keep: '   ' }), step);
    expectStep(
      setOf('number', LOW_HIGH.slice(0, 1), { otherwise: 'High' }),
      step,
    );
  });

  test('also with dates', () => {
    const set = setOf('date', [
      [['under', '2027-03-04'], 'Early'],
      [['least', '2027-03-04'], 'Late'],
    ]);
    expect(sheet.status(set)).toBe('Say what an empty cell gets');
  });
});

describe('AC-27: everything is there', () => {
  test.each([
    [
      'a rule for empty cells',
      setOf('number', [[['blank'], 'None'], ...LOW_HIGH]),
    ],
    ['a reason', setOf('number', LOW_HIGH, { keep: 'Always filled in' })],
    [
      'AC-13: "Otherwise" for what is left',
      setOf('number', [[['over', '100'], 'High']], { otherwise: 'Low' }),
    ],
    [
      'an empty cell that gets "Otherwise"',
      setOf('text', [[['is', 'North'], 'N']], { otherwise: 'Other' }),
    ],
    [
      'an empty cell that is not North',
      setOf('text', [
        [['not', 'North'], 'Elsewhere'],
        [['is', 'North'], 'Home'],
      ]),
    ],
    [
      'two rules that fit the same number',
      setOf(
        'number',
        [
          [['over', '100'], 'High'],
          [['over', '50'], 'Middle'],
        ],
        { otherwise: 'Low' },
      ),
    ],
    ['a sum', setOf('number', [[['over', '5']]], TOTAL)],
    [
      'a count',
      setOf('number', [[['over', '5']]], { ...TOTAL, total: 'count', add: '' }),
    ],
    [
      'an average',
      setOf('number', [[['over', '5']]], { ...TOTAL, total: 'average' }),
    ],
    ['a total with "is not 0"', setOf('number', [[['not', '0']]], TOTAL)],
    [
      'R7: a total with a second rule that is not finished',
      setOf('number', [[['over', '5']], [['under']]], TOTAL),
    ],
  ])('%s', (_, set) => {
    expect(sheet.status(set)).toBe('Ready');
    expect(nextStep(set)).toBeNull();
    expect(formulasFor(set).length).toBeGreaterThan(0);
  });
});

describe('R4: the counts', () => {
  const wordsOf = (set) =>
    counts(set).map(({ count, words }) => `${count} ${words}`);

  test.each([
    ['a new one', createItem(sheet, 's1', NOW), ['0 rules', '0 not covered']],
    [
      'one rule',
      // On 5 and above it.
      setOf('number', [[['under', '5'], 'Low']]),
      ['1 rule', '2 not covered'],
    ],
    [
      'two rules and one case',
      setOf('number', [
        [['under', '100'], 'Low'],
        [['over', '100'], 'High'],
      ]),
      ['2 rules', '1 not covered'],
    ],
    ['all covered', setOf('number', LOW_HIGH), ['2 rules', '0 not covered']],
  ])('%s', (_, set, words) => {
    expect(wordsOf(set)).toEqual(words);
  });
});

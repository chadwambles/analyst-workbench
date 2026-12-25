import { describe, expect, test } from 'vitest';
import {
  combinationsOf,
  conditionProblem,
  conditionsOf,
  missingRows,
  toTable,
} from './combinations.js';

const TEN = 'A, B, C, D, E, F, G, H, I, J';
const MEMBER = ['Member', 'Yes, No'];
const ORDER = ['Order', 'Under 50, 50 or more'];

// conditions: [[name, answers]]. rows: [[outcome, ...answers]]. Their ids are r1, r2.
const ruleOf = (conditions, ...rows) => {
  const at = (index) => conditions[index] ?? ['', ''];
  return {
    id: 'a',
    title: 'Shipping',
    condition1: at(0)[0],
    answers1: at(0)[1],
    condition2: at(1)[0],
    answers2: at(1)[1],
    condition3: at(2)[0],
    answers3: at(2)[1],
    condition4: at(3)[0],
    answers4: at(3)[1],
    rows: rows.map(
      ([outcome, when1 = '', when2 = '', when3 = '', when4 = ''], index) => ({
        id: `r${index + 1}`,
        outcome,
        when1,
        when2,
        when3,
        when4,
      }),
    ),
    updatedAt: '2027-05-20T09:00:00.000Z',
  };
};
const answersOf = (text) => conditionsOf(ruleOf([['Member', text]]))[0].answers;
const when = (when1, when2 = '', when3 = '', when4 = '') => ({
  when1,
  when2,
  when3,
  when4,
});

describe('R1 and R7: the conditions in use', () => {
  test('one with a name or answers is in use, and keeps its number', () => {
    expect(
      conditionsOf(
        ruleOf([
          ['', ''],
          [' Member ', ''],
          ['  ', '\n'],
          ['', 'Yes'],
        ]),
      ),
    ).toEqual([
      { number: 2, name: 'Member', answers: [] },
      { number: 4, name: '', answers: ['Yes'] },
    ]);
  });

  test('a new rule has none, and one can have four', () => {
    expect(conditionsOf(ruleOf([]))).toEqual([]);
    expect(
      conditionsOf(
        ruleOf([MEMBER, ORDER, ['Day', 'Work, Free'], ['Abroad', 'Yes, No']]),
      ).map(({ number, name }) => [number, name]),
    ).toEqual([
      [1, 'Member'],
      [2, 'Order'],
      [3, 'Day'],
      [4, 'Abroad'],
    ]);
  });

  test.each([
    ['Yes, No', ['Yes', 'No']],
    ['Yes,No', ['Yes', 'No']],
    ['  Yes  ,  No  ', ['Yes', 'No']],
    ['Yes', ['Yes']],
    [',Yes,, ,No,', ['Yes', 'No']],
    ['Yes;No', ['Yes', 'No']],
    [';Yes; ;No;', ['Yes', 'No']],
    ['Under 1,000; 1,000 or more', ['Under 1,000', '1,000 or more']],
    ['Yes, always;', ['Yes, always']],
    ['=1, +2, -3, @4', ['=1', '+2', '-3', '@4']],
    ['0, -1, 1.5', ['0', '-1', '1.5']],
    ['Café, \u{1F680}', ['Café', '\u{1F680}']],
  ])('AC-14: the answers in %j', (text, answers) => {
    expect(answersOf(text)).toEqual(answers);
  });
});

describe('R1 and R3: what is wrong with the conditions', () => {
  const FINISH = 'Finish the conditions';
  const TWICE = 'Say it once';
  const x = (length) => 'x'.repeat(length);

  test.each([
    [
      'nothing is filled in',
      [],
      'Add a condition',
      1,
      'What does the outcome depend on?',
      'condition1',
    ],
    [
      'there are only spaces',
      [['  ', ' \n ']],
      'Add a condition',
      1,
      'What does the outcome depend on?',
      'condition1',
    ],
    [
      'the second has no name',
      [MEMBER, [' ', 'Yes, No']],
      FINISH,
      2,
      'Condition 2 has no name. What does the outcome depend on?',
      'condition2',
    ],
    [
      'AC-12: there is one answer',
      [['Member', 'Yes']],
      FINISH,
      1,
      '"Member" needs at least two answers, such as Yes, No.',
      'answers1',
    ],
    [
      'the second has no answers',
      [MEMBER, [' Order ', '']],
      FINISH,
      2,
      '"Order" needs at least two answers, such as Yes, No.',
      'answers2',
    ],
    [
      'there are 11 answers',
      [['Member', `${TEN}, K`]],
      FINISH,
      1,
      '"Member" has more than 10 answers. Which ones have the same outcome?',
      'answers1',
    ],
    [
      'an answer is 61 characters',
      [['Member', `Yes, ${x(61)}`]],
      FINISH,
      1,
      'An answer of "Member" is over 60 characters. Can you say it shorter?',
      'answers1',
    ],
    [
      'AC-13: two have the same name',
      [MEMBER, ['Member', 'Gold, Silver']],
      TWICE,
      2,
      'Two conditions are called "Member". What is the difference?',
      'condition2',
    ],
    [
      'AC-13: an answer is there twice',
      [ORDER, ['Member', 'Yes, No, Yes']],
      TWICE,
      2,
      '"Member" has the answer "Yes" twice.',
      'answers2',
    ],
    [
      'AC-15: there are 240 combinations',
      // 10 x 8 x 3 = 240
      [
        ['Region', TEN],
        ['Size', 'A, B, C, D, E, F, G, H'],
        ['Day', 'A, B, C'],
      ],
      'Split the rule',
      1,
      'There are 240 combinations, and 200 is the most. Which condition can have a rule of its own?',
      'condition1',
    ],
  ])('%s', (_, conditions, status, number, message, part) => {
    expect(conditionProblem(ruleOf(conditions))).toEqual({
      status,
      number,
      message,
      part,
    });
  });

  test.each([
    ['one condition with two answers', [MEMBER]],
    ['10 answers', [['Member', TEN]]],
    ['an answer of 60 characters', [['Member', `Yes, ${x(60)}`]]],
    ['the same answers in two conditions', [MEMBER, ['Abroad', 'Yes, No']]],
    ['only the second and the fourth', [['', ''], MEMBER, ['', ''], ORDER]],
    [
      '200 combinations',
      // 10 x 10 x 2 = 200
      [['Region', TEN], ['Size', TEN], MEMBER],
    ],
  ])('nothing is wrong with %s', (_, conditions) => {
    expect(conditionProblem(ruleOf(conditions))).toBeNull();
  });

  test.each([
    ['a name in capitals', [MEMBER, ['MEMBER', 'Gold, Silver']]],
    [
      'a name with other spaces',
      [
        ['Order size', 'Low, High'],
        [' order  size ', 'Yes, No'],
      ],
    ],
    ['an answer in capitals', [['Member', 'Yes, YES']]],
    ['an answer with other spaces', [['Order', 'Under 50; under  50; Over']]],
  ])('AC-13: %s is still the same', (_, conditions) => {
    expect(conditionProblem(ruleOf(conditions)).status).toBe(TWICE);
  });

  test.each([
    [
      'an unfinished one comes before one that is there twice',
      [
        ['Member', 'Yes, Yes'],
        ['Order', ''],
      ],
      FINISH,
    ],
    [
      'one that is there twice comes before too many',
      // 10 x 10 x 3 = 300
      [
        ['Region', TEN],
        ['Region', TEN],
        ['Day', 'A, B, C'],
      ],
      TWICE,
    ],
    [
      'the first product over 200 is too many',
      // 10 x 7 x 3 = 210
      [
        ['Region', TEN],
        ['Size', 'A, B, C, D, E, F, G'],
        ['Day', 'A, B, C'],
      ],
      'Split the rule',
    ],
  ])('%s', (_, conditions, status) => {
    expect(conditionProblem(ruleOf(conditions)).status).toBe(status);
  });

  test('AC-15: the most there can be is counted right', () => {
    // 10 x 10 x 10 x 10 = 10000
    const four = ['One', 'Two', 'Three', 'Four'].map((name) => [name, TEN]);
    expect(conditionProblem(ruleOf(four)).message).toMatch(
      /^There are 10,?000 combinations, and 200 is the most\./,
    );
  });
});

describe('R8: every combination', () => {
  test('AC-24: the last condition changes first, and answers keep their order', () => {
    const rule = ruleOf([MEMBER, ['Size', 'Small, Large, Medium']]);
    expect(combinationsOf(rule).map(({ answers }) => answers)).toEqual([
      ['Yes', 'Small'],
      ['Yes', 'Large'],
      ['Yes', 'Medium'],
      ['No', 'Small'],
      ['No', 'Large'],
      ['No', 'Medium'],
    ]);
  });

  test('a condition that is not in use has no answer in it', () => {
    const rule = ruleOf(
      [['', ''], MEMBER, ['', ''], ['Abroad', 'Yes, No']],
      ['Free', '', 'No', '', 'Yes'],
    );
    expect(combinationsOf(rule)).toEqual([
      { answers: ['Yes', 'Yes'], rows: [], outcomes: [] },
      { answers: ['Yes', 'No'], rows: [], outcomes: [] },
      { answers: ['No', 'Yes'], rows: [1], outcomes: ['Free'] },
      { answers: ['No', 'No'], rows: [], outcomes: [] },
    ]);
  });

  test('AC-15: 200 are all there, and more than that gives none', () => {
    const all = combinationsOf(
      ruleOf([['Region', TEN], ['Size', TEN], MEMBER]),
    );
    expect(all).toHaveLength(200);
    expect(all[0].answers).toEqual(['A', 'A', 'Yes']);
    expect(all[2].answers).toEqual(['A', 'B', 'Yes']);
    expect(all[199].answers).toEqual(['J', 'J', 'No']);
    expect(
      combinationsOf(
        ruleOf([
          ['Region', TEN],
          ['Size', TEN],
          ['Day', 'A, B, C'],
        ]),
      ),
    ).toEqual([]);
  });

  test.each([
    ['no condition', []],
    ['one answer', [['Member', 'Yes']]],
    ['an answer twice', [['Member', 'Yes, Yes']]],
  ])('there are none with %s', (_, conditions) => {
    expect(combinationsOf(ruleOf(conditions, ['Free']))).toEqual([]);
  });

  test('AC-17: "Any" covers every answer, and only "Any" covers them all', () => {
    const rule = ruleOf([MEMBER, ORDER], ['Free', 'Yes'], ['Free', '', '  ']);
    expect(combinationsOf(rule)).toEqual([
      { answers: ['Yes', 'Under 50'], rows: [1, 2], outcomes: ['Free'] },
      { answers: ['Yes', '50 or more'], rows: [1, 2], outcomes: ['Free'] },
      { answers: ['No', 'Under 50'], rows: [2], outcomes: ['Free'] },
      { answers: ['No', '50 or more'], rows: [2], outcomes: ['Free'] },
    ]);
  });

  test.each(['under 50', ' UNDER  50 ', 'Under\n50'])(
    'a row with %j covers "Under 50"',
    (answer) => {
      const rule = ruleOf([ORDER], ['Free', answer]);
      expect(combinationsOf(rule).map(({ rows }) => rows)).toEqual([[1], []]);
    },
  );

  test('a row with an answer that is gone, or without an outcome, covers nothing', () => {
    const rule = ruleOf(
      [MEMBER],
      ['Free', 'Maybe'],
      ['', 'Yes'],
      ['  ', ''],
      ['Free', 'No'],
    );
    expect(combinationsOf(rule)).toEqual([
      { answers: ['Yes'], rows: [], outcomes: [] },
      { answers: ['No'], rows: [4], outcomes: ['Free'] },
    ]);
  });
});

describe('R9: outcomes that disagree', () => {
  const only = (...outcomes) =>
    combinationsOf(
      ruleOf([MEMBER], ...outcomes.map((outcome) => [outcome, 'Yes'])),
    )[0];

  test('AC-19: different outcomes are all there, in the order of the rows', () => {
    expect(only('Free', ' 5 dollars ', 'Free', 'Ask')).toEqual({
      answers: ['Yes'],
      rows: [1, 2, 3, 4],
      outcomes: ['Free', '5 dollars', 'Ask'],
    });
  });

  test('AC-20: the same outcome is there once, apart from letter case and spaces', () => {
    expect(only('Free of charge', ' free  OF charge ')).toEqual({
      answers: ['Yes'],
      rows: [1, 2],
      outcomes: ['Free of charge'],
    });
  });

  test('almost the same is different', () => {
    expect(only('Free', 'Free.').outcomes).toEqual(['Free', 'Free.']);
  });
});

describe('R11: "Add the missing ones"', () => {
  test('AC-25: gives a row for each combination without an outcome', () => {
    expect(missingRows(ruleOf([MEMBER, ORDER], ['Free', 'Yes']))).toEqual([
      when('No', 'Under 50'),
      when('No', '50 or more'),
    ]);
  });

  test('without rows it gives all of them, in the places of the conditions', () => {
    expect(
      missingRows(ruleOf([['', ''], MEMBER, ['', ''], ['Day', 'Work, Free']])),
    ).toEqual([
      when('', 'Yes', '', 'Work'),
      when('', 'Yes', '', 'Free'),
      when('', 'No', '', 'Work'),
      when('', 'No', '', 'Free'),
    ]);
  });

  test('a combination that has a row without an outcome is not added again', () => {
    expect(
      missingRows(ruleOf([MEMBER, ORDER], ['', 'yes', 'Under 50'])),
    ).toEqual([
      when('Yes', '50 or more'),
      when('No', 'Under 50'),
      when('No', '50 or more'),
    ]);
  });

  test('there are none when all are covered, also when rows disagree', () => {
    expect(missingRows(ruleOf([MEMBER], ['Free', ''], ['Ask', 'Yes']))).toEqual(
      [],
    );
  });

  test('there are none while a condition is not finished', () => {
    expect(missingRows(ruleOf([]))).toEqual([]);
    expect(missingRows(ruleOf([['Member', 'Yes']]))).toEqual([]);
  });

  test.each([
    [197, [when('No', 'Under 50'), when('No', '50 or more')]],
    [198, [when('No', 'Under 50'), when('No', '50 or more')]],
    [199, [when('No', 'Under 50')]],
    [200, []],
  ])('with %i rows, only as many as 200 allow', (number, added) => {
    const rows = Array(number).fill(['Free', 'Yes']);
    expect(missingRows(ruleOf([MEMBER, ORDER], ...rows))).toEqual(added);
  });
});

describe('R11: "Copy table"', () => {
  // The spec does not say if the last line ends with a line break.
  const linesOf = (rule) => toTable(rule).trimEnd().split('\n');

  test('AC-27: is a Markdown table with a line for each combination', () => {
    const rule = ruleOf(
      [MEMBER, ORDER],
      ['Free', 'Yes'],
      ['5 dollars', 'No', 'Under 50'],
      ['Free', 'Yes', '50 or more'],
      ['Ask', '', 'Under 50'],
    );
    expect(linesOf(rule)).toEqual([
      '| Member | Order | Outcome | Rows |',
      '| --- | --- | --- | --- |',
      '| Yes | Under 50 | Two outcomes: "Free" and "Ask" | 1, 4 |',
      '| Yes | 50 or more | Free | 1, 3 |',
      '| No | Under 50 | Two outcomes: "5 dollars" and "Ask" | 2, 4 |',
      '| No | 50 or more | No outcome yet |  |',
    ]);
  });

  test('text that means something in Markdown stays text', () => {
    const rule = ruleOf(
      [['A | B', '-5, *all*']],
      ['`x` | [y]', '-5'],
      ['=1+1', '*all*'],
    );
    expect(linesOf(rule)).toEqual([
      '| A \\| B | Outcome | Rows |',
      '| --- | --- | --- |',
      '| \\-5 | \\`x\\` \\| \\[y\\] | 1 |',
      '| \\*all\\* | =1+1 | 2 |',
    ]);
  });
});

test('three different outcomes for one combination are counted and all named', () => {
  const rule = ruleOf(
    [MEMBER],
    ['Free', 'Yes'],
    ['Ask', 'Yes'],
    ['Refuse', ''],
    ['free', 'Yes'],
  );
  expect(toTable(rule)).toContain(
    '| Yes | 3 outcomes: "Free", "Ask" and "Refuse" | 1, 2, 3, 4 |',
  );
});

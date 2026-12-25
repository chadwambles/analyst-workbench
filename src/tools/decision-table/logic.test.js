import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet } from './logic.js';

const TEN = 'A, B, C, D, E, F, G, H, I, J';
const MEMBER = { condition1: 'Member', answers1: 'Yes, No' };
const BOTH = {
  ...MEMBER,
  condition2: 'Order',
  answers2: 'Under 50, 50 or more',
};
const row = (outcome, when1 = '', when2 = '', when3 = '', when4 = '') => ({
  outcome,
  when1,
  when2,
  when3,
  when4,
});

// A rule with these fields and rows. The ids of the rows are r1, r2.
const ruleOf = (fields, ...rows) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  ...fields,
  rows: rows.map((parts, index) =>
    newRow(sheet, 'rows', `r${index + 1}`, parts),
  ),
});
const goToRow = (number, part) => ({
  action: `Go to row ${number}`,
  goTo: { row: `r${number}`, part },
});
const addThis = (when1, when2 = '', when3 = '', when4 = '') => ({
  action: 'Add this combination',
  goTo: { add: 'rows', parts: { when1, when2, when3, when4 } },
});

test('the sheet has the names and limits of the spec', () => {
  const condition = (number) => ({
    [`condition${number}`]: { name: `condition ${number}`, limit: 60 },
    [`answers${number}`]: { name: `answers ${number}`, limit: 300 },
  });
  expect(sheet).toMatchObject({
    key: 'rules',
    item: 'rule',
    items: 'rules',
    untitled: 'Untitled rule',
    column: 'rule',
    ready: 'Ready',
    fields: {
      ...condition(1),
      ...condition(2),
      ...condition(3),
      ...condition(4),
    },
    tables: {
      rows: {
        item: 'row',
        items: 'rows',
        limit: 200,
        parts: {
          outcome: { name: 'outcome', limit: 200 },
          when1: { name: 'when 1', limit: 60 },
          when2: { name: 'when 2', limit: 60 },
          when3: { name: 'when 3', limit: 60 },
          when4: { name: 'when 4', limit: 60 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['rows']);
  // The order of the columns in the CSV.
  expect(Object.keys(sheet.fields)).toEqual([
    'condition1',
    'answers1',
    'condition2',
    'answers2',
    'condition3',
    'answers3',
    'condition4',
    'answers4',
  ]);
  expect(Object.keys(sheet.tables.rows.parts)).toEqual([
    'outcome',
    'when1',
    'when2',
    'when3',
    'when4',
  ]);
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'a new rule',
      ruleOf({}),
      'Add a condition',
      {
        message: 'What does the outcome depend on?',
        action: 'Go to condition 1',
        goTo: { part: 'condition1' },
      },
    ],
    [
      'a condition without a name',
      ruleOf({ ...MEMBER, answers2: 'Yes, No' }),
      'Finish the conditions',
      {
        message: 'Condition 2 has no name. What does the outcome depend on?',
        action: 'Go to condition 2',
        goTo: { part: 'condition2' },
      },
    ],
    [
      'AC-12: one answer',
      ruleOf({ condition1: 'Member', answers1: 'Yes' }),
      'Finish the conditions',
      {
        message: '"Member" needs at least two answers, such as Yes, No.',
        action: 'Go to the answers',
        goTo: { part: 'answers1' },
      },
    ],
    [
      '11 answers',
      ruleOf({ ...MEMBER, condition2: 'Region', answers2: `${TEN}, K` }),
      'Finish the conditions',
      {
        message:
          '"Region" has more than 10 answers. Which ones have the same outcome?',
        action: 'Go to the answers',
        goTo: { part: 'answers2' },
      },
    ],
    [
      'an answer of 61 characters',
      ruleOf({ condition1: 'Member', answers1: `Yes, ${'x'.repeat(61)}` }),
      'Finish the conditions',
      {
        message:
          'An answer of "Member" is over 60 characters. Can you say it shorter?',
        action: 'Go to the answers',
        goTo: { part: 'answers1' },
      },
    ],
    [
      'AC-13: a name twice',
      ruleOf({ ...MEMBER, condition2: 'Member', answers2: 'Gold, Silver' }),
      'Say it once',
      {
        message: 'Two conditions are called "Member". What is the difference?',
        action: 'Go to condition 2',
        goTo: { part: 'condition2' },
      },
    ],
    [
      'AC-13: an answer twice',
      ruleOf({ condition1: 'Member', answers1: 'Yes, No, Yes' }),
      'Say it once',
      {
        message: '"Member" has the answer "Yes" twice.',
        action: 'Go to the answers',
        goTo: { part: 'answers1' },
      },
    ],
    [
      'AC-15: 240 combinations',
      // 10 x 8 x 3 = 240
      ruleOf({
        condition1: 'Region',
        answers1: TEN,
        condition2: 'Size',
        answers2: 'A, B, C, D, E, F, G, H',
        condition3: 'Day',
        answers3: 'A, B, C',
      }),
      'Split the rule',
      {
        message:
          'There are 240 combinations, and 200 is the most. Which condition can have a rule of its own?',
        action: 'Go to condition 1',
        goTo: { part: 'condition1' },
      },
    ],
    [
      'AC-16: no rows',
      ruleOf(BOTH),
      'Add a row',
      {
        message: 'When Member is Yes and Order is Under 50, what happens?',
        ...addThis('Yes', 'Under 50'),
      },
    ],
    [
      'no rows, with one condition in the second place',
      ruleOf({ condition2: ' Member ', answers2: 'Yes, No' }),
      'Add a row',
      {
        message: 'When Member is Yes, what happens?',
        ...addThis('', 'Yes'),
      },
    ],
    [
      'AC-21: an answer that is gone',
      ruleOf(BOTH, row('Free', 'Yes'), row('Ask', 'Maybe')),
      'Fix a row',
      {
        message: 'Row 2 has "Maybe", which is not an answer of "Member" now.',
        ...goToRow(2, 'when1'),
      },
    ],
    [
      'an answer for a condition that is not in use',
      ruleOf(BOTH, row('Free'), row('Free', 'Yes', '', 'Yes')),
      'Fix a row',
      {
        message:
          'Row 2 has "Yes" for condition 3, which has no name or answers.',
        ...goToRow(2, 'when3'),
      },
    ],
    [
      'AC-22: a row without an outcome',
      ruleOf(BOTH, row('Free'), row('  ', 'Yes')),
      'Write every outcome',
      {
        message: 'Row 2 has no outcome. What happens then?',
        ...goToRow(2, 'outcome'),
      },
    ],
    [
      'AC-19: two outcomes for one combination',
      ruleOf(
        BOTH,
        row('Free', 'Yes'),
        row('Ask', 'No'),
        row('5 dollars', '', 'Under 50'),
      ),
      'Rows disagree',
      {
        message:
          'Rows 1 and 3 disagree when Member is Yes and Order is Under 50. Which one is right?',
        ...goToRow(3, 'outcome'),
      },
    ],
    [
      'AC-18: a combination without an outcome',
      ruleOf(BOTH, row('Free', 'Yes'), row('Free', 'No', '50 or more')),
      'Cover every combination',
      {
        message: 'When Member is No and Order is Under 50, what happens?',
        ...addThis('No', 'Under 50'),
      },
    ],
    [
      'AC-23: an outcome for each',
      ruleOf(BOTH, row('Free', 'Yes'), row('5 dollars', 'No')),
      'Ready',
      null,
    ],
  ])('%s', (_, rule, status, next) => {
    expect(sheet.status(rule)).toBe(status);
    expect(nextStep(rule)).toEqual(next);
  });

  test('the first status that fits wins, whatever comes after it', () => {
    const three = { condition3: 'Day', answers3: 'A, B, C' };
    const bad = [
      row('Free', 'Yes'),
      row('Ask', 'Yes'),
      row('', 'No', 'Under 50'),
      row('Free', 'Maybe'),
    ];
    const steps = [
      ruleOf({}, ...bad),
      ruleOf({
        condition1: 'Day',
        answers1: 'Yes, Yes',
        ...three,
        answers3: '',
      }),
      // 10 x 10 x 3 = 300, with a name that is there twice.
      ruleOf({
        condition1: 'Day',
        answers1: TEN,
        condition2: 'Size',
        answers2: TEN,
        ...three,
      }),
      // The same 300, without rows.
      ruleOf({
        condition1: 'Region',
        answers1: TEN,
        condition2: 'Size',
        answers2: TEN,
        ...three,
      }),
      ruleOf(BOTH),
      // Each time the last one is taken out.
      ruleOf(BOTH, ...bad),
      ruleOf(BOTH, ...bad.slice(0, 3)),
      ruleOf(BOTH, ...bad.slice(0, 2)),
      ruleOf(BOTH, ...bad.slice(0, 1)),
    ];
    expect(steps.map(sheet.status)).toEqual([
      'Add a condition',
      'Finish the conditions',
      'Say it once',
      'Split the rule',
      'Add a row',
      'Fix a row',
      'Write every outcome',
      'Rows disagree',
      'Cover every combination',
    ]);
  });

  test('R9: the rows that are named are the first two that differ', () => {
    const rule = ruleOf(
      MEMBER,
      row('Free', 'No'),
      row('Free', 'No'),
      row('Free', 'Yes'),
      row(' FREE ', 'Yes'),
      row('Ask', 'Yes'),
      row('Ask', 'No'),
    );
    expect(nextStep(rule)).toEqual({
      message: 'Rows 3 and 5 disagree when Member is Yes. Which one is right?',
      ...goToRow(5, 'outcome'),
    });
  });

  test('the first row with a problem is named', () => {
    expect(
      nextStep(ruleOf(MEMBER, row('A'), row('B', 'Maybe'), row('C', 'Never')))
        .message,
    ).toBe('Row 2 has "Maybe", which is not an answer of "Member" now.');
    expect(nextStep(ruleOf(MEMBER, row('A'), row(''), row(''))).message).toBe(
      'Row 2 has no outcome. What happens then?',
    );
  });

  test('AC-20: the same outcome twice is ready', () => {
    const rule = ruleOf(MEMBER, row('Free'), row('free ', 'Yes'));
    expect(sheet.status(rule)).toBe('Ready');
    expect(nextStep(rule)).toBeNull();
  });

  test.each([
    ['another letter case', row('Free', 'YES'), row('Ask', ' no ')],
    ['only spaces for "Any"', row('Free', '  ')],
    ['only spaces for a condition not in use', row('Free', '', '', '  ')],
  ])('an answer in %s needs no fixing', (_, ...rows) => {
    expect(sheet.status(ruleOf(MEMBER, ...rows))).toBe('Ready');
  });

  test('AC-15: 200 combinations can be ready', () => {
    // 10 x 10 x 2 = 200
    const rule = ruleOf(
      {
        ...MEMBER,
        condition2: 'Region',
        answers2: TEN,
        condition3: 'Size',
        answers3: TEN,
      },
      row('Free'),
    );
    expect(sheet.status(rule)).toBe('Ready');
  });
});

describe('R4: the counts', () => {
  const words = (rule) =>
    counts(rule).map((one) => `${one.count} ${one.words}`);

  test('AC-23: each has an id, a number and words, also when it is zero', () => {
    expect(counts(ruleOf(BOTH, row('Free')))).toEqual([
      { id: 'conditions', count: 2, words: 'conditions' },
      { id: 'combinations', count: 4, words: 'combinations' },
      { id: 'missing', count: 0, words: 'without an outcome' },
      { id: 'disagree', count: 0, words: 'with two outcomes' },
    ]);
  });

  test('combinations count, not rows', () => {
    const rule = ruleOf(
      BOTH,
      row('Free', 'Yes'),
      row('Ask', 'Yes'),
      row('No', 'Yes'),
      row('Free', 'No', 'Under 50'),
      row('', 'No', '50 or more'),
    );
    expect(words(rule)).toEqual([
      '2 conditions',
      '4 combinations',
      '1 without an outcome',
      '2 with two outcomes',
    ]);
  });

  test('one condition is one', () => {
    expect(words(ruleOf(MEMBER))).toEqual([
      '1 condition',
      '2 combinations',
      '2 without an outcome',
      '0 with two outcomes',
    ]);
  });

  test.each([
    ['Add a condition', {}, '0 conditions'],
    [
      'Finish the conditions',
      { ...MEMBER, condition2: 'Order' },
      '2 conditions',
    ],
    [
      'Say it once',
      { condition1: 'Member', answers1: 'Yes, Yes' },
      '1 condition',
    ],
    [
      'Split the rule',
      // 10 x 10 x 3 = 300
      {
        condition1: 'Region',
        answers1: TEN,
        condition2: 'Size',
        answers2: TEN,
        condition4: 'Day',
        answers4: 'A, B, C',
      },
      '3 conditions',
    ],
  ])('with "%s", only the conditions are counted', (status, fields, count) => {
    const rule = ruleOf(fields, row('Free'));
    expect(sheet.status(rule)).toBe(status);
    expect(words(rule)).toEqual([count]);
  });
});

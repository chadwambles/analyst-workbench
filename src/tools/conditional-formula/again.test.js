// What reading every answer of the finished builder showed.
import { expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { oddRange } from './formula.js';
import { nextStep, sheet } from './logic.js';
import { coveredWords, notesFor, sayGives } from './notes.js';
import { answerFor } from './result.js';

const rule = (parts) => ({
  id: 'r1',
  ...{ op1: 'any', a1: '', b1: '', op2: 'any', a2: '', b2: '' },
  ...{ op3: 'any', a3: '', b3: '', answer: '', answerKind: 'text' },
  ...parts,
});
const column = (name, kind, cell, id = name) => ({ id, name, kind, cell });
const made = (parts) => ({
  ...createItem(sheet, 'x', '2027-01-01T00:00:00.000Z'),
  ...parts,
});
const count = (columns, parts) =>
  made({ kind: 'total', total: 'count', columns, rules: [rule(parts)] });
const about = (set) =>
  notesFor(set)
    .map(({ words }) => words)
    .join(' ');

test('a heading can only count when it fits every condition', () => {
  const columns = [
    column('Total', 'number', 'B:B'),
    column('Region', 'text', 'C:C'),
  ];
  const over = { op1: 'over', a1: '5' };
  expect(about(count(columns, { ...over, op2: 'filled' }))).not.toContain(
    'the heading',
  );
  expect(
    about(count(columns, { ...over, op2: 'not', a2: 'North' })),
  ).not.toMatch(/the heading|under your rows/);
  expect(about(count([columns[1]], { op1: 'filled' }))).toContain(
    'so the heading can count too',
  );
  expect(about(count([columns[1]], { op1: 'not', a1: 'North' }))).toContain(
    'the heading and the empty cells under your rows can count too',
  );
  expect(about(count([columns[1]], { op1: 'blank' }))).toContain(
    'so the empty cells under your rows can count too',
  );
});
test('the button goes to the range that is too wide', () => {
  const set = {
    ...count([column('Total', 'number', 'B2:B9', 'c1')], {
      op1: 'over',
      a1: '5',
    }),
    total: 'sum',
    add: 'D2:E9',
  };
  expect(oddRange(set)).toBe(-1);
  expect(nextStep(set).goTo).toEqual({ part: 'add' });
  expect(oddRange({ ...set, add: 'D2:D8' })).toBe(-1);
  const wide = [column('Total', 'number', 'B2:C9', 'c1')];
  expect(oddRange({ ...set, columns: wide, add: 'D2:D9' })).toBe(0);
  const two = [set.columns[0], column('Region', 'text', 'C2:D9', 'c2')];
  expect(oddRange({ ...set, columns: two, add: 'E2:E9' })).toBe(1);
});
test('a text that fits a rule without an answer is said to do so', () => {
  const set = made({
    kind: 'label',
    columns: [column('Total', 'number', 'B2')],
    rules: [
      rule({ op1: 'under', a1: '100', answer: 'Low' }),
      { ...rule({ op1: 'least', a1: '100' }), id: 'r2' },
    ],
  });
  expect(coveredWords(set)).toContain(
    'A text fits rule 2, which has no answer yet.',
  );
});
test('the name of a sheet stays as it was typed', () => {
  const set = made({
    kind: 'label',
    columns: [column('Total', 'number', 'B2')],
    rules: [
      rule({
        op1: 'filled',
        answer: "'my prices'!b3",
        answerKind: 'cell',
      }),
    ],
  });
  expect(sayGives(answerFor(set, [5]).gives)).toBe("what is in 'my prices'!B3");
  expect(about(set)).toContain("When 'my prices'!B3 is empty");
});
test('every "is not" is named with its empty cell', () => {
  const columns = [
    column('Region', 'text', 'C2:C9'),
    column('Total', 'number', 'B2:B9'),
  ];
  const parts = { op1: 'not', a1: 'North', op2: 'not', a2: '0' };
  expect(about(count(columns, parts))).toContain(
    "An empty region isn't North either, and an empty total isn't 0 either, so those count.",
  );
});

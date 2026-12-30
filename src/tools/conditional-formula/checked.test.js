import { describe, expect, test } from 'vitest';
import { digitsOf } from './conditions.js';
import { emptyGets, uncovered } from './cover.js';
import { answerWords } from './files.js';
import { formulasFor } from './formula.js';
import { nextStep } from './logic.js';
import { sayGives } from './notes.js';
import { answerFor, tryRows } from './result.js';

// What the breaker found in the finished tool.
const FREE = { op2: 'any', a2: '', b2: '', op3: 'any', a3: '', b3: '' };
const under = (limit, answer, answerKind = 'text') => ({
  id: `under ${limit}`,
  answer,
  answerKind,
  op1: 'under',
  a1: limit,
  b1: '',
  ...FREE,
});
const set = (rules, more) => ({
  id: 'mine',
  title: 'Mine',
  program: 'excel',
  kind: 'label',
  total: 'sum',
  add: '',
  otherwise: 'z',
  otherwiseKind: 'text',
  keep: '',
  copies: '',
  sameCell: '',
  semicolon: '',
  columns: [{ id: 'c', name: 'Total', kind: 'number', cell: 'B2' }],
  rules,
  ...more,
});

describe('a rule without a right answer yet', () => {
  test.each([
    ['Small', 'number'],
    ['', 'text'],
    ['Small', 'cell'],
  ])('"%s" as a %s gives nothing yet', (answer, kind) => {
    const own = set([under('10', answer, kind)]);
    expect(sayGives(answerFor(own, [9]).gives)).toBe('nothing yet');
    expect(JSON.stringify(tryRows(own))).not.toContain('NaN');
    expect(emptyGets(own)).toBeNull();
  });
  test('an answer that is right is said', () => {
    const own = set([under('10', '5', 'number')]);
    expect(sayGives(answerFor(own, [9]).gives)).toBe('5');
    expect(emptyGets(own).words).toBe(
      'An empty cell counts as 0, so it gets 5.',
    );
  });
});

test('a very small number is written as people write it', () => {
  expect(digitsOf(0.0000001)).toBe('0.0000001');
  expect(digitsOf(-1234567.25)).toBe('-1234567.25');
  expect(answerWords('0.0000001', 'number')).toBe('0.0000001');
  const own = set([under('0.0000001', 'a')], {
    otherwise: '',
    otherwiseKind: 'empty',
  });
  expect(uncovered(own, 9).map(({ words }) => words)).toEqual(
    expect.arrayContaining([expect.stringContaining('0.0000001')]),
  );
  expect(formulasFor(own)[0].formula).toContain('0.0000001');
});

test('with 20 rules there is no room for one about empty cells', () => {
  const rules = Array.from({ length: 20 }, (_, nr) =>
    under(String((nr + 1) * 10), `a${nr}`),
  );
  expect(nextStep(set(rules))).toMatchObject({
    message: 'An empty cell counts as 0, so it gets "a0". Say why it\'s fine.',
    goTo: { part: 'keep' },
  });
  expect(nextStep(set(rules.slice(0, 19))).goTo).toEqual({ place: 'empty' });
});

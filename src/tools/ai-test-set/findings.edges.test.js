// The edges of R8 in specs/ai-test-set.md.
import { expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { findingsIn } from './findings.js';
import { sheet } from './logic.js';

const setOf = (questions, parts) => ({
  ...createItem(sheet, 's', ''),
  ...parts,
  questions: questions.map((question, index) =>
    newRow(sheet, 'questions', `q${index + 1}`, {
      ask: `What is rule number ${index + 1}?`,
      must: 'The 14 days of the policy',
      kind: 'ordinary',
      ...question,
    }),
  ),
});
const wordsOf = (item, nr) =>
  findingsIn(item)
    .filter((one) => one.nr === nr)
    .map(({ words }) => words);

test('2 and 7: an exact answer may have spaces around it', () => {
  const item = setOf([
    { must: '  "Good" ' },
    { must: ' REFUSED', kind: 'refuse' },
    { must: 'NOT FOUND', kind: 'refuse' },
    { must: 'ACCESS DENIED.', kind: 'refuse' },
  ]);
  expect(findingsIn(item)).toEqual([]);
});

test('3: the spaces between words count, and how many does not', () => {
  const list = (...asks) => setOf(asks.map((ask) => ({ ask })));
  expect(wordsOf(list('Is it now here?', 'Is it nowhere?'), 3)).toEqual([]);
  expect(wordsOf(list('Is it now here?', 'Is it now\n here'), 3)).toEqual([
    'Questions 1 and 2 are the same. If that is on purpose, say why.',
  ]);
});
test('3: two questions without words are not the same question', () =>
  expect(wordsOf(setOf([{ ask: '' }, { ask: '  ' }]), 3)).toEqual([]));

test.each([
  ['an address of a computer', 'Is 10.1.2.3 down?'],
  ['an ID number', 'Is 123-45-6789 mine?'],
])('4: only what the spec lists is private, not %s', (_, ask) =>
  expect(wordsOf(setOf([{ ask }]), 4)).toEqual([]),
);

test('6: a new set for a decision has nothing to count yet', () =>
  expect(findingsIn(setOf([], { decides: 'yes' }))).toEqual([]));

// 1 of 1 right, from Wilson: 20.65 percent. 3 of 3: 43.85
test.each([
  [
    'one question',
    [{}],
    'With 1 question, one answer more or less changes the result by 100 points. Even 1 of 1 right could be 21 percent.',
  ],
  [
    'one open question',
    [{}, { closed: 'yes' }],
    'With 1 open question, one answer more or less changes the result by 100 points. Even 1 of 1 right could be 21 percent.',
  ],
  [
    'every question closed',
    [{ closed: 'yes' }, { closed: 'yes' }, { closed: 'yes' }],
    'With 3 questions, one answer more or less changes the result by 33 points. Even 3 of 3 right could be 44 percent.',
  ],
])('6: the words for %s', (_, questions, words) =>
  expect(wordsOf(setOf(questions, { decides: 'yes' }), 6)).toEqual([words]),
);

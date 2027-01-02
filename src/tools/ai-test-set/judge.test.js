import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { addTries, inOrder, nextToJudge, waiting } from './judge.js';
import { addTry, sheet } from './logic.js';

const setOf = (count, parts = {}) => ({
  ...createItem(sheet, 's', ''),
  questions: Array.from({ length: count }, (_, index) =>
    newRow(sheet, 'questions', `q${index + 1}`, {
      ask: `Question ${index + 1}`,
      ...parts[index + 1],
    }),
  ),
  versions: [newRow(sheet, 'versions', 'v1', { name: 'One' })],
});
let id = 0;
const ids = () => `r${(id += 1)}`;
const tried = (item, question, times = 1) =>
  Array.from({ length: times }).reduce(
    (own) => addTry(own, { question, version: 'v1', judgment: 'right' }, ids()),
    item,
  );
const HIDDEN = { closed: 'yes' };

describe('which question is next', () => {
  test('the one after it, and past the last one the first without a result', () => {
    const item = setOf(3);
    expect(nextToJudge(tried(item, 'q1'), 'v1', 'q1', [])).toBe('q2');
    expect(nextToJudge(tried(item, 'q3'), 'v1', 'q3', [])).toBe('q1');
  });
  test('one with fewer tries comes first', () => {
    const item = tried(tried(setOf(3), 'q1', 2), 'q2');
    expect(nextToJudge(item, 'v1', 'q1', [])).toBe('q3');
  });
  test('none when a round is over', () => {
    const item = ['q1', 'q2'].reduce((own, one) => tried(own, one), setOf(2));
    expect(nextToJudge(item, 'v1', 'q2', [])).toBe(null);
  });
  test('a closed one is passed over', () => {
    const item = tried(setOf(3, { 2: HIDDEN }), 'q1');
    expect(nextToJudge(item, 'v1', 'q1', [])).toBe('q3');
  });
  test('with pasted answers, the next that has one, also of the same question', () => {
    const answer = (question, more) => ({ id: ids(), question, ...more });
    const item = tried(setOf(4), 'q2');
    const answers = [answer('q2', { at: 0 }), answer('q2'), answer('q4')];
    expect(nextToJudge(item, 'v1', 'q2', answers)).toBe('q4');
    expect(nextToJudge(item, 'v1', 'q4', answers.slice(0, 2))).toBe('q2');
    expect(nextToJudge(item, 'v1', 'q2', answers.slice(0, 1))).toBe(null);
  });
});

test('an answer is back when its try is taken back', () => {
  const item = setOf(1);
  const answers = [{ id: 'a', question: 'q1', answer: 'Yes', at: 0 }];
  expect(waiting(tried(item, 'q1'), 'v1', answers)).toEqual([]);
  expect(waiting(item, 'v1', answers)).toEqual(answers);
});
test('an answer of a question that is gone is gone', () => {
  const answers = [{ id: 'a', question: 'other', answer: 'Yes' }];
  expect(waiting(setOf(1), 'v1', answers)).toEqual([]);
});

test('with many questions, those without a result come first', () => {
  const item = tried(setOf(4, { 3: HIDDEN }), 'q1');
  expect(inOrder(item, 'v1', 2)).toEqual(['q2', 'q4', 'q1']);
  expect(inOrder(item, 'v1', 30)).toEqual(['q1', 'q2', 'q4']);
});

describe('AC-12: pasted tries', () => {
  const tries = (question, count = 1) =>
    Array.from({ length: count }, () => ({ question, judgment: 'wrong' }));
  test('they are added, and the work from before stays', () => {
    const item = tried(setOf(2), 'q1');
    const {
      item: after,
      added,
      problems,
    } = addTries(item, 'v1', [...tries('q1'), ...tries('q2', 2)], ids);
    expect(added).toBe(3);
    expect(problems).toEqual([]);
    expect(after.results).toMatchObject([
      { question: 'q1', right: '1', wrong: '1' },
      { question: 'q2', right: '0', wrong: '2' },
    ]);
  });
  test('one that was never opened is named, and not added', () => {
    const { added, problems } = addTries(
      setOf(2, { 2: HIDDEN }),
      'v1',
      [...tries('q1'), ...tries('q2')],
      ids,
    );
    expect(added).toBe(1);
    expect(problems).toEqual([
      "Question 2 is closed, and was never opened. Its results can't go in yet.",
    ]);
  });
  test('the 21st is named once', () => {
    const { added, problems } = addTries(setOf(1), 'v1', tries('q1', 23), ids);
    expect(added).toBe(20);
    expect(problems).toEqual([
      'Question 1 would have more than 20 tries. That is the most.',
    ]);
  });
});

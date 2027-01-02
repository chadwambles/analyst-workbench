// The edges of R8 in specs/ai-requirements.md: what is found in which sentence.
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { canBeKept, findingsOf, sheet } from './logic.js';

const withTopics = (...topics) => ({
  ...createItem(sheet, 'f', ''),
  topics: topics.map((parts, index) =>
    newRow(sheet, 'topics', `t${index + 1}`, {
      needed: 'yes',
      who: 'Support team',
      ...parts,
    }),
  ),
});
const found = (topic, what, parts) =>
  findingsOf(withTopics({ topic, what, ...parts })).map(({ nr }) => nr);

describe('R8: each sentence counts by itself', () => {
  test.each([
    ['wrong', "A colleague isn't asked. The AI must be accurate.", [1]],
    ['wrong', 'The rest goes on. The user will notice.', [2]],
    ['wrong', 'The AI is always right. It saves time.', [3]],
    ['alone', 'It reads the policy. It can send a message.', [5]],
    [
      'good',
      'The worst mistake is a promise of money. 19 of 20 answers are right.',
      [6],
    ],
  ])('at "%s" in "%s"', (topic, what, numbers) => {
    expect(found(topic, what)).toEqual(numbers);
  });
});

describe('R8, 1: a promise behind a part that is only for a case', () => {
  test.each([
    'If a customer writes in Dutch, the answer must be accurate',
    'When it is busy, the AI must be reliable',
  ])('is found in "%s"', (what) => {
    expect(found('wrong', what)).toEqual([1]);
  });
  test('is not found when all of it is for that case', () => {
    expect(found('wrong', 'We look if the answer must be accurate')).toEqual(
      [],
    );
  });
});

describe('R8, 1 and 3: whom a sentence is about', () => {
  test.each([
    ['good', 'Everything is correct', [1]],
    ['wrong', 'The manual is correct', []],
    ['good', 'Everything is always correct', [3]],
    ['wrong', 'The manual is always correct', []],
    ['wrong', 'Always right.', [3]],
    ['wrong', 'It never makes mistakes', [3]],
    ['wrong', 'It should simply never be wrong', [3]],
    // These two are about an audit and a clock.
    ['wrong', 'The audit is always right', []],
    ['wrong', 'It tells the planner that the clock is never wrong', []],
  ])('at "%s" in "%s"', (topic, what, numbers) => {
    expect(found(topic, what)).toEqual(numbers);
  });
});

describe('R8, 5: "only" counts right beside the action', () => {
  test.each([
    'Only send a message to the owner',
    'It can only ever send a message',
    'It can send only to colleagues',
  ])('so nothing is found in "%s"', (what) => {
    expect(found('alone', what)).toEqual([]);
  });
  test.each([
    'Only on Monday it can send a message',
    'It can send a message to customers only on Monday',
  ])('and 5 is found in "%s"', (what) => {
    expect(found('alone', what)).toEqual([5]);
  });
});

test('R8: nothing is found in a topic that is not needed', () => {
  const parts = { needed: 'no', why: 'Nobody waits for it' };
  expect(found('wrong', 'The AI must be accurate', parts)).toEqual([]);
});

describe('R8: what can be kept with a reason', () => {
  const ACCURATE = 'The AI must be accurate';
  test('another finding on "A person takes over" can', () => {
    const item = withTopics({
      topic: 'person',
      what: ACCURATE,
      why: 'We measure it in spring',
    });
    expect(findingsOf(item)).toMatchObject([{ nr: 1, isKept: true }]);
  });
  test('nobody after the launch can', () => {
    const item = withTopics({ topic: 'after', what: 'We look', who: '' });
    expect(canBeKept(item, item.topics[0])).toBe(true);
  });
  test('only the topic that has the finding', () => {
    const item = withTopics(
      { topic: 'wrong', what: ACCURATE },
      { topic: 'down', what: 'The form still works' },
      { topic: 'old', what: ACCURATE },
    );
    expect(item.topics.map((row) => canBeKept(item, row))).toEqual([
      true,
      false,
      true,
    ]);
  });
});

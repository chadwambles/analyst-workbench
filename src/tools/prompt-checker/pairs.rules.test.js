import { describe, expect, test } from 'vitest';
import { brokenBy, clashesIn, limitsIn } from './pairs.js';
import { viewOf } from './view.js';

const limits = (prompt) => limitsIn(viewOf(prompt).sentences);
const limitWords = (prompt) =>
  limits(prompt).map(({ from, to }) => prompt.slice(from, to));
const clashes = (prompt) =>
  clashesIn(viewOf(prompt).sentences).map(({ from, to, other }) => [
    prompt.slice(from, to),
    prompt.slice(other.from, other.to),
  ]);
// Whether an example breaks a rule of these instructions.
const breaks = (instructions, example) => {
  const { sentences, own } = viewOf(instructions);
  return brokenBy(sentences, own).some((rule) => rule(example));
};
const LONG_LINE =
  'The note of last year had only three sentences in all of it, and that was fine';

describe('R10: which limits are about the whole answer', () => {
  test.each([
    ['Answer in one sentence.', 'one sentence'],
    // A piece of it, and the same piece when it is all that is asked for.
    ['Write an article. The title has at most 10 words.'],
    [
      'Make a title. Keep it friendly. The title has at most 10 words.',
      'at most 10 words',
    ],
    // One step of several.
    ['1. Say in one sentence how you read it.\n2. Give the cause.'],
    ['Say it in one sentence.', 'one sentence'],
    ['Say it in one sentence.\n1. Name the cause.', 'one sentence'],
    ['Answer it now.\nSay it in one sentence.', 'one sentence'],
    ['1. The answer is one sentence.', 'one sentence'],
    // A long sentence that asks for nothing.
    [LONG_LINE],
    [`${LONG_LINE}, at most 9 words`, 'at most 9 words'],
    [
      'Write the whole update for the board of the shop in three sentences',
      'three sentences',
    ],
    [
      'The answer for the board of the shop should be in three sentences',
      'three sentences',
    ],
    ['Three sentences.', 'Three sentences'],
    // 50 characters, and one more.
    ['The shops in the north had a note of two sentences'],
    // A part of something else.
    ['Write a summary of one sentence.'],
    ['Write a summary of  one sentence.'],
    ['Give an answer of one sentence.', 'one sentence'],
    ['Give an answer of  one sentence.', 'one sentence'],
    ['Give an answer of two lines and a summary of one sentence.', 'two lines'],
    ['Write about the history of bikes in one sentence.', 'one sentence'],
    ['Use 15 words in a step.'],
    ['Use 15 words  in a step.'],
    ['Use 15 words for an item.'],
    ['Use 15 words about life in a city.', '15 words'],
    // The start of it.
    ['Please start with one sentence that sums it up.'],
    ['Please close with  one sentence that sums it up.'],
    ['Please end with a joke, and write three sentences.', 'three sentences'],
    // Denied.
    ["Don't write one sentence."],
    [
      "Don't write one sentence because our readers want to know why the shop is closed today and how long it takes before it opens again and they like a text with some body to it such as the notes of last week that we sent to them by post",
    ],
  ])('%j', (prompt, ...words) => {
    expect(limitWords(prompt)).toEqual(words);
  });

  test('a sentence of 50 characters can be a limit by itself, and not one of 51', () => {
    const fifty = 'For the shops in the north and the south: 2 bullets';
    const [short, long] = [fifty.replace('For ', 'To '), fifty];
    expect([short.length, long.length]).toEqual([50, 51]);
    expect(limitWords(short)).toEqual(['2 bullets']);
    expect(limitWords(long)).toEqual([]);
  });

  const limit = (count, unit, kinds = []) => ({
    count,
    unit,
    isMost: kinds.includes('most'),
    isLeast: kinds.includes('least'),
    isBelow: kinds.includes('below'),
  });
  test.each([
    ['Use 50 words.', limit(50, 'word')],
    ['Use at most 50 words.', limit(50, 'word', ['most'])],
    ['Use 50 words at most.', limit(50, 'word', ['most'])],
    ['Use 50 words or fewer.', limit(50, 'word', ['most'])],
    ['Use 50 words or less.', limit(50, 'word', ['most'])],
    ['Use 50 words max.', limit(50, 'word', ['most'])],
    ['Use fewer than 50 words.', limit(50, 'word', ['most', 'below'])],
    ['Use under 1,200 words.', limit(1200, 'word', ['most', 'below'])],
    ['Use at least 1,000,000 words.', limit(1000000, 'word', ['least'])],
    ['Use no fewer than 50 words.', limit(50, 'word', ['least'])],
    ['Answer in a single sentence.', limit(1, 'sentence')],
    ['Answer in A SINGLE SENTENCE.', limit(1, 'sentence')],
    ['Answer in Twelve Lines.', limit(12, 'line')],
  ])('what %j says', (prompt, expected) => {
    const { from, to, ...rest } = limits(prompt)[0];
    expect(rest).toEqual(expected);
    expect(to).toBeGreaterThan(from);
  });
});

describe('R10: the pairs that do not go together', () => {
  test.each([
    // A short answer, and a long one.
    [
      'Answer in one sentence. Explain it in detail.',
      ['one sentence', 'in detail'],
    ],
    [
      'Explain it in detail. Answer in one sentence.',
      ['in detail', 'one sentence'],
    ],
    ['Write one paragraph. Explain it in detail.'],
    ['Write two sentences. Explain it in detail.'],
    [
      'Use at most 49 words. Explain it in detail.',
      ['at most 49 words', 'in detail'],
    ],
    ['Use at most 50 words. Explain it in detail.'],
    [
      'Use under 50 words. Explain it in detail.',
      ['under 50 words', 'in detail'],
    ],
    ['Use under 80 words. Explain it in detail.'],
    ['Read the report in full detail. Answer in one sentence.'],
    ['Answer in one sentence. Write 200 words.', ['one sentence', '200 words']],
    ['Use at most 20 words. Write 50 words.', ['at most 20 words', '50 words']],
    ['Answer in one sentence. Use at most 200 words.'],
    ['Answer in one sentence. Use 100 characters.'],
    ['Answer in one sentence. Use 20 words.'],
    // The most, and a larger least.
    [
      'Use at most 100 words. Use at least 200 words.',
      ['at most 100 words', 'at least 200 words'],
    ],
    [
      'Use at least 200 words. Use at most 100 words.',
      ['at least 200 words', 'at most 100 words'],
    ],
    ['Use at most 100 words. Use at least 100 words.'],
    ['Use at most 200 words. Use at least 100 words.'],
    ['Use at least 100 words. Use at least 200 words.'],
    [
      'Use at most 2 bullets. Use at least 3 bullets.',
      ['at most 2 bullets', 'at least 3 bullets'],
    ],
    [
      'Use at most one sentence. Use at least three sentences.',
      ['at most one sentence', 'at least three sentences'],
    ],
    // One pair, and not the same one twice.
    [
      'Use at most 20 words. Use at least 60 words.',
      ['at most 20 words', 'at least 60 words'],
    ],
    // The second limit has the pair.
    [
      'Use at most 9 lines. Use at most 2 bullets. Use at least 3 bullets.',
      ['at most 2 bullets', 'at least 3 bullets'],
    ],
    // Only a form, and more than that.
    [
      'Answer with only JSON. Explain your choice.',
      ['only JSON', 'Explain your choice'],
    ],
    ['Answer with only JSON. Explain your choice in the field "why".'],
    ['Answer with only JSON. Explain your choice in a key.'],
    ['Answer with only a table with a column for the reason. Say why.'],
    // The tone, and not what the text is like now.
    ['Write a formal letter. Use a casual tone.', ['formal', 'casual']],
    ['Write a casual reply. Be formal.', ['casual', 'formal']],
    ['Change it from casual notes into a formal letter. Be formal.'],
    ['The letter is very formal. Write a casual one. Be casual.'],
    ['The letter is casual. Write a formal one.'],
  ])('%j', (prompt, ...pairs) => {
    expect(clashes(prompt)).toEqual(pairs);
  });

  test('the pairs are in the order of the text', () => {
    expect(
      clashes(
        'No lists. Use a bulleted list. Answer in one sentence. Explain it in detail.',
      ),
    ).toEqual([
      ['No lists', 'Use a bulleted list'],
      ['one sentence', 'in detail'],
    ]);
  });
});

describe('R9 (10): an example against a rule that can be counted', () => {
  test.each([
    ['Answer in one sentence.', 'Thanks a lot.', false],
    ['Answer in one sentence.', 'Thanks a lot', false],
    ['Answer in one sentence.', 'Thanks a lot. ', false],
    ['Answer in one sentence.', 'Thanks a lot. Bye.', true],
    ['Answer in one sentence.', 'Thanks a lot. Bye', true],
    ['Answer in one sentence.', 'Really?! Yes!', true],
    ['Answer in one sentence.', 'He said "thanks."', false],
    ['Use at most 3 words.', 'We are open', false],
    ['Use at most 3 words.', 'We are open now', true],
    ['Use under 3 words.', 'Open now', false],
    ['Use under 3 words.', 'We are open', true],
    // No limit that an example can go over.
    ['Use 3 words.', 'We are open now', false],
    ['Use at least 3 words.', 'We are open now', false],
  ])('%j and %j: %s', (rule, example, isBroken) => {
    expect(breaks(rule, example)).toBe(isBroken);
  });
});

describe('R9 (10): an example against a rule that can be seen', () => {
  test.each([
    ['No exclamation marks.', 'Thanks!', true],
    ['If it is a complaint, no exclamation marks.', 'Thanks!', false],
    ['Start with "Dear".', 'Hi Ann', true],
    ['Start with "Dear ".', 'Dear, we got it', false],
    ['Start with "Dear".', 'dear Ann', false],
    // Only in that case, also when other instructions come after it.
    ['If it is late, start with "Sorry". Keep it kind.', 'Hi Ann', false],
  ])('%j and %j: %s', (rule, example, isBroken) => {
    expect(breaks(rule, example)).toBe(isBroken);
  });

  test.each([
    'Answer only JSON.',
    'Answer with only JSON.',
    'Answer with only  JSON.',
    'Answer just with JSON.',
    'Answer just with  JSON.',
    'Answer with only valid JSON.',
    'Answer with only valid  JSON.',
    'Answer with only the JSON.',
    'Answer with only the  JSON.',
    'Answer with nothing but JSON.',
    'JSON only.',
  ])('only JSON, said as %j', (rule) => {
    expect(breaks(rule, '{"a": 1}')).toBe(false);
    expect(breaks(rule, '{\n"a": 1\n}')).toBe(false);
    expect(breaks(rule, '[1, 2]')).toBe(false);
    expect(breaks(rule, 'Late')).toBe(true);
    expect(breaks(rule, 'Here it is: {"a": 1}')).toBe(true);
    expect(breaks(rule, '{"a": 1} I hope it helps')).toBe(true);
  });
});

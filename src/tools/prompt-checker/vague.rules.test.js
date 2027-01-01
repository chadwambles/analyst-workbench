import { describe, expect, test } from 'vitest';
import { vagueIn } from './vague.js';
import { viewOf } from './view.js';

// The words that were found, each checked against its place.
const wordsIn = (prompt) =>
  vagueIn(viewOf(prompt)).map(({ from, to }) => prompt.slice(from, to));
const gives = (cases) =>
  test.each(cases)('%j', (prompt, ...words) => {
    expect(wordsIn(prompt)).toEqual(words);
  });

describe('R9 (3): a question or a case is no order', () => {
  gives([
    ['Can you write a friendly reply?'],
    ['Did they write a friendly reply? Tell me.'],
    ['If it is late, write a friendly reply.'],
    ['Write a friendly reply unless it is late.'],
    ['Write a friendly reply.', 'friendly'],
  ]);
});

describe('R9 (3): a fixed phrase is left alone', () => {
  gives([
    ['Write a good morning message.'],
    ['Write a good message.', 'good'],
    ['Write a quick start guide.'],
    ['Write a quick guide.', 'quick'],
  ]);
});

describe('R9 (3): what is denied is left alone', () => {
  gives([
    ["Don't make it engaging."],
    ['Don\u2019t make it engaging.'],
    ["Don't  make it engaging."],
    ['Do not ever make it engaging.'],
    ['Do not ever  make it engaging.'],
    ['Never, ever make it dull. Make it engaging.', 'engaging'],
    // Only the next words are denied.
    ['No title, and make it engaging.', 'engaging'],
  ]);
});

describe('R9 (3): an explanation closes a word', () => {
  gives([
    ['Write a friendly reply. Add a date. FRIENDLY means you thank them.'],
    [
      'Write a friendly reply. Add a date. Polite means you thank them.',
      'friendly',
    ],
    ['Write a short reply. Add a date. Short means it fits on a phone.'],
    // After a colon, in the same sentence.
    ['Make it engaging: begin with a question.'],
    ['Make it engaging:  begin with a question.'],
    ['Make it engaging:begin with a question.'],
    ['Make it engaging for the shop: begin with a question.'],
    ['Make it engaging:', 'engaging'],
    // A colon in front of the word explains nothing.
    ['Also: be engaging.', 'engaging'],
    ['Also: be nice, clear and engaging.', 'nice', 'clear', 'engaging'],
    // In the next sentence, and not in the one before it.
    ['Write a friendly reply. Use first names.'],
    ['Make it engaging with some humor.'],
    ['Use first names. Write a friendly reply.', 'friendly'],
    // The style says nothing about a size.
    ['Write a short reply. Use slang.', 'short'],
  ]);
});

test('R9 (3): the words are in the order of the text', () => {
  expect(
    wordsIn('Make the backlog better and write a friendly reply. Be polite.'),
  ).toEqual(['better', 'friendly']);
});

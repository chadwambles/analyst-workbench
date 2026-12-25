// Looking for words in what somebody typed: whole words, in any letter case, with
// the letters of every language. Lists are plain words, with a space in a phrase.

import { cutText } from './cutText.js';

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

// As the lists are written: one space, and a straight apostrophe.
export const tidy = (text) =>
  text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

// source: a pattern in which the words have to be whole. Without a list of words.
export const whole = (source, flags = 'iu') =>
  new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`, flags);

// Of two that start at the same place, the longest is found.
export const oneOf = (list) =>
  [...list]
    .sort((a, b) => b.length - a.length)
    .map(escape)
    .join('|');

// Gives a function that finds the first of these in a text, as it was typed, or ''.
export function wordFinder(list) {
  const pattern = whole(oneOf(list));
  return (text) => tidy(text).match(pattern)?.[0] ?? '';
}

// Gives a function that says whether the whole text is one of these. A "." or "!"
// at the end doesn't count.
export function onlyWords(list) {
  const all = new Set(list.map((words) => words.toLowerCase()));
  return (text) =>
    all.has(
      tidy(text)
        .replace(/[\s.!]+$/, '')
        .toLowerCase(),
    );
}

// A name in a message, cut when it is long.
export function inQuotes(text, limit = 60) {
  const words = text.trim();
  return `"${words.length > limit ? `${cutText(words, limit)}...` : words}"`;
}

// The end that a sentence needs: "?", or "." after anything else.
const ASKS =
  /^(?:how|what|which|who|whose|where|when|why|is|are|was|were|do|does|did|has|have|had|can|could|will|would|should)(?![\p{L}\p{N}])/iu;
export function withEnd(text, end = ASKS.test(tidy(text)) ? '?' : '.') {
  const words = text.trim();
  return words === '' ||
    /[.?!\u2026\u3002\uff1f\uff01\u061f]["'\u201d\u2019)]*$/.test(words)
    ? words
    : `${words}${end}`;
}

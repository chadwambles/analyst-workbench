import { expect, test } from 'vitest';
import { inQuotes, onlyWords, tidy, wordFinder, withEnd } from './words.js';

const find = wordFinder([
  'all',
  'all the data',
  "don't know",
  '100%',
  'a.b',
  'follow-up',
  'n/a',
]);

test.each([
  ['Give me ALL  the\ndata now', 'ALL the data'],
  ['all of it, and all the data', 'all'],
  ['Small, tall and ball', ''],
  ['all\u00e9e', ''],
  ['all2', ''],
  ['I don\u2019t know', "don't know"],
  ['It is 100% sure', '100%'],
  ['a.b', 'a.b'],
  ['axb', ''],
  ['A Follow-up call', 'Follow-up'],
  ['N/A', 'N/A'],
  ['', ''],
])('in %j the first is %j', (text, words) => {
  expect(find(text)).toBe(words);
});

test.each([
  ['ASAP', true],
  ['  as  soon as possible! ', true],
  ['asap.', true],
  ['asap please', false],
  ['', false],
])('the whole of %j is one of them: %s', (text, answer) => {
  expect(onlyWords(['asap', 'As soon as possible'])(text)).toBe(answer);
});

test('spaces and apostrophes are made the same', () => {
  expect(tidy(' it\u2018s \n mine ')).toBe("it's mine");
});

test.each([
  ['How many were late', 'How many were late?'],
  ['Willow trees', 'Willow trees.'],
  ['howls at night', 'howls at night.'],
  [' Sales went up ', 'Sales went up.'],
  ['Did it?', 'Did it?'],
  ['Stop!', 'Stop!'],
  ['It says "no."', 'It says "no."'],
  ['Which one (or two?)', 'Which one (or two?)'],
  ['  ', ''],
])('%j gets its end: %j', (text, whole) => {
  expect(withEnd(text)).toBe(whole);
});

test('an end can be given', () => {
  expect(withEnd('How it went', '.')).toBe('How it went.');
});

test('a name in a message is cut when it is long', () => {
  expect(inQuotes(' Front desk ')).toBe('"Front desk"');
  expect(inQuotes('a'.repeat(60))).toBe(`"${'a'.repeat(60)}"`);
  expect(inQuotes('a'.repeat(61))).toBe(`"${'a'.repeat(60)}..."`);
});

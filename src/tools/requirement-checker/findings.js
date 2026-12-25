// What makes a requirement hard to test. Rules R7 to R11 and R13 in
// specs/requirement-checker.md. It compares words, and understands nothing.
import { VAGUE } from '../../lib/vagueWords.js';
import {
  DONE,
  DUTY,
  ENDS,
  FILLERS,
  LIMITS,
  NOT_DONE,
  NUMBERS,
  PRONOUNS,
  VERBS,
} from './words.js';

// In the order they are shown. ask: what follows the words that were found.
export const KINDS = {
  noActor: { name: 'No actor', ask: 'Who does it, or which system?' },
  twoNeeds: {
    name: 'Two needs',
    ask: 'Give each one its own requirement.',
  },
  noNumber: { name: 'No number', ask: 'How much, or how long?' },
  vague: { name: 'Vague', ask: 'How would you measure it?' },
};

// One of the words, as a whole word, with any space between its parts. The
// longest comes first, so "as soon as possible" is not also "soon".
const oneOf = (words) =>
  `(?<![\\p{L}\\p{N}_])(?:${[...words]
    .sort((a, b) => b.length - a.length)
    .map((word) => word.replaceAll(' ', '\\s+'))
    .join('|')})(?![\\p{L}\\p{N}_])`;
const pattern = (source, flags = '') => new RegExp(source, `iu${flags}`);

const duty = oneOf(DUTY);
const DUTIES = pattern(duty, 'g');
const LAST_WORD = pattern(
  `([\\p{L}\\p{N}_'’-]+)(?:\\s+${oneOf(FILLERS)})*[\\s,)"”]*$`,
);
// A mark in front of a line, such as "1." or "-", names nobody.
const ONLY_FILLERS = pattern(
  `^\\s*(?:(?:\\d{1,3}[.)]|[-*\u2022\u2013])\\s+)?["“(]*\\s*(?:${oneOf(FILLERS)}[\\s,]*)*$`,
);
const PRONOUN = pattern(`^${oneOf(PRONOUNS)}$`);
const PASSIVE = pattern(
  `^${duty}(?:\\s+(?:not|${FILLERS.join('|')}))*\\s+be\\s+(\\p{L}+)`,
);
const DONE_WORD = pattern(`^(?:\\p{L}+ed|${DONE.join('|')})$`);
const NOT_DONE_WORD = pattern(`^${oneOf(NOT_DONE)}$`);
const BY = pattern(oneOf(['by']));
const AND_OR = pattern('(?<![\\p{L}\\p{N}_])and/or(?![\\p{L}\\p{N}_])', 'g');
const AND_VERB = pattern(
  `(?<![\\p{L}\\p{N}_/])(?:and|or)(?:\\s+(?:then|also))?\\s+${oneOf(VERBS)}`,
  'g',
);
const LIMIT = pattern(oneOf([...LIMITS, ...ENDS, 'up to date']), 'g');
const NUMBER = pattern(`\\d|${oneOf(NUMBERS)}`);
const VAGUE_WORD = pattern(oneOf(VAGUE), 'g');

const matches = (text, wanted) =>
  [...text.matchAll(wanted)].map((match) => [
    match.index,
    match.index + match[0].length,
  ]);
const wordsAt = (text, [start, end]) =>
  text.slice(start, end).replace(/\s+/g, ' ');

// Where nobody is named, or null. Without words to mark, places is empty.
function noActorAt(text, duties) {
  if (duties.length === 0) return [];
  const [[start]] = duties;
  const before = text.slice(0, start);
  if (ONLY_FILLERS.test(before)) return [];
  const last = before.match(LAST_WORD);
  if (last && PRONOUN.test(last[1])) {
    return [[last.index, last.index + last[1].length]];
  }
  const passive = text.slice(start).match(PASSIVE);
  if (
    !passive ||
    !DONE_WORD.test(passive[1]) ||
    NOT_DONE_WORD.test(passive[1])
  ) {
    return null;
  }
  const end = start + passive[0].length;
  return BY.test(text.slice(end)) ? null : [[start, end]];
}

// A period after one of these ends no sentence. "No." only does with a number.
const SHORT = /(?:^|[\s(])(?:approx|ca|e\.g|i\.e|max|min)$/i;

const endsShort = (text, stop) =>
  text[stop] === '.' &&
  (SHORT.test(text.slice(0, stop)) ||
    (/\bno$/i.test(text.slice(0, stop)) && /^\.\s*\d/.test(text.slice(stop))));

// The sentence around a place, as [start, end]. A period in 2.5 ends nothing.
function sentenceAt(text, [start, end]) {
  const stops = [...text.matchAll(/[.!?](?=\s|$)|\n/g)]
    .map(({ index }) => index)
    .filter((stop) => !endsShort(text, stop));
  return [
    (stops.findLast((stop) => stop < start) ?? -1) + 1,
    stops.find((stop) => stop >= end) ?? text.length,
  ];
}

function isWithoutNumber(text, place) {
  const words = wordsAt(text, place).toLowerCase();
  if (words === 'up to date') return false;
  const [start, end] = sentenceAt(text, place);
  const from = ENDS.includes(words) ? start : place[1];
  return !NUMBER.test(text.slice(from, end));
}

// The same words twice are one finding, with both places.
function grouped(kind, text, places) {
  const found = new Map();
  for (const place of places) {
    const words = wordsAt(text, place);
    const same = words.toLowerCase();
    if (!found.has(same)) found.set(same, { kind, words, places: [] });
    found.get(same).places.push(place);
  }
  return [...found.values()];
}

// [{ kind, words, places }]: what is marked, and where, as [start, end].
export function findingsOf(text) {
  if (text.trim() === '') return [];
  const duties = matches(text, DUTIES);
  const nobody = noActorAt(text, duties);
  const needs = [
    ...duties.slice(1),
    ...matches(text, AND_OR),
    ...(duties.length > 0
      ? matches(text, AND_VERB).filter(([start]) => start >= duties[0][1])
      : []),
  ].sort(([a], [b]) => a - b);
  return [
    ...(nobody
      ? [
          {
            kind: 'noActor',
            words: nobody.length > 0 ? wordsAt(text, nobody[0]) : '',
            places: nobody,
          },
        ]
      : []),
    ...needs.map((place) => ({
      kind: 'twoNeeds',
      words: wordsAt(text, place),
      places: [place],
    })),
    ...grouped(
      'noNumber',
      text,
      matches(text, LIMIT).filter((place) => isWithoutNumber(text, place)),
    ),
    ...grouped('vague', text, matches(text, VAGUE_WORD)),
  ];
}

// "No actor" shows no words, because there are none to show.
const named = ({ kind, words }) =>
  kind === 'noActor' ? KINDS[kind].name : `${KINDS[kind].name}: "${words}"`;

export const lineOf = (finding) =>
  `${named(finding)}. ${KINDS[finding.kind].ask}`;

// All of them in one cell.
export const foundWords = (text) => findingsOf(text).map(named).join('; ');

// The text in pieces, to show the words that were found: [{ text, isFound }].
export function markedPieces(text) {
  const places = findingsOf(text)
    .flatMap((finding) => finding.places)
    .sort(([a], [b]) => a - b);
  const pieces = [];
  let at = 0;
  for (const [start, end] of places) {
    // One that lies over the last starts where that ends.
    const from = Math.max(start, at);
    if (from >= end) continue;
    if (from > at) pieces.push({ text: text.slice(at, from), isFound: false });
    pieces.push({ text: text.slice(from, end), isFound: true });
    at = end;
  }
  if (at < text.length) pieces.push({ text: text.slice(at), isFound: false });
  return pieces;
}

// R9 to R12 and R14 in specs/backlog-health.md: what is found about an item. It
// compares words, dates and numbers, and understands nothing.
import { isFilled } from '../../lib/sheet/work.js';
import { typedNumber } from '../../lib/typedNumber.js';
import { VAGUE } from '../../lib/vagueWords.js';
import { inQuotes, oneOf, tidy, whole, wordFinder } from '../../lib/words.js';
import { ageOf } from './dates.js';

export const daysLimit = (text) => typedNumber(text, { min: 1, max: 3650 });
export const sizeLimit = (text) =>
  typedNumber(text, { min: 0.5, max: 1000, decimals: 2 });

const SMALL = new Set(
  'a an the of to for in on at with and or as i we want can be is so that my our'.split(
    ' ',
  ),
);
const MANY = 4;
const ALIKE = 0.75;

// The words that tell a title apart, or the whole title when there are none.
function keyOf(title) {
  const plain = tidy(title)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
  const words = (plain.replaceAll("'", '').match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((word) => !SMALL.has(word))
    .map((word) => (word.length > 2 ? word.replace(/s$/, '') : word));
  return new Set(words.length > 0 ? words : [plain.replaceAll(' ', '')]);
}

function looksSame(a, b) {
  const shared = [...a].filter((word) => b.has(word)).length;
  if (shared === a.size && shared === b.size) return true;
  // "Import" and "export" make two things, so no word may be exchanged.
  const [few, all] = [a.size, b.size].sort((one, two) => one - two);
  return few >= MANY && shared === few && few >= all * ALIKE;
}

// The place of the first item before each one that it looks like, or -1.
function twinsOf(items) {
  const keys = items.map(({ title }) =>
    isFilled(title) ? keyOf(title) : null,
  );
  return keys.map((key, index) =>
    key
      ? keys
          .slice(0, index)
          .findIndex((other) => other && looksSame(key, other))
      : -1,
  );
}

const BIG_WORDS = /^x{1,3}l$/i;
function isBig(size, most) {
  if (most === null) return false;
  if (BIG_WORDS.test(size.trim())) return true;
  const number = typedNumber(size.replace(/^(\s*\d+),(\d{1,2}\s*)$/, '$1.$2'), {
    min: 0,
    max: Infinity,
    decimals: 20,
  });
  return number !== null && number > most;
}

const vagueWord = wordFinder([
  ...VAGUE,
  ...'improve|improvement|improvements|enhance|enhancement|enhancements|look into|investigate|misc|miscellaneous|stuff|things|tweak|tweaks|tbd'.split(
    '|',
  ),
]);
// "Clear the cart" says what to do.
const FIRST = new RegExp(
  `^[^\\p{L}\\p{N}]*${whole(oneOf(['clear', 'secure', 'slow', 'fast'])).source}`,
  'iu',
);
const FEWEST = 3;
// Chinese, Japanese and Thai, among others, have no spaces between words.
const NO_SPACES =
  /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Thai}\p{scx=Lao}\p{scx=Khmer}\p{scx=Myanmar}]/u;

// { words } of what is vague, with '' for a very short title. Or null.
function vagueIn(title) {
  if (!/\d/.test(title)) {
    const words = vagueWord(tidy(title).replace(FIRST, ''));
    if (words) return { words };
  }
  const count = tidy(title)
    .split(/[\s/]+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  return count < FEWEST && !NO_SPACES.test(title) ? { words: '' } : null;
}

const saysWhy = wordFinder(['so that', 'because', 'in order to']);

function findingsAbout(item, twin, { items, on, old, long, big }) {
  if (!isFilled(item.title)) return [];
  const isStarted = isFilled(item.started);
  const [waiting, working] = [ageOf(item.created, on), ageOf(item.started, on)];
  const [oldAfter, longAfter] = [daysLimit(old), daysLimit(long)];
  const vague = vagueIn(item.title);
  return [
    twin !== -1 && {
      kind: 'double',
      number: twin + 1,
      title: items[twin].title,
      own: items[twin].number.trim(),
    },
    isStarted &&
      longAfter !== null &&
      working > longAfter && { kind: 'stuck', days: working },
    isBig(item.size, sizeLimit(big)) && { kind: 'big', size: item.size.trim() },
    !isStarted &&
      oldAfter !== null &&
      waiting > oldAfter && { kind: 'old', days: waiting },
    vague && { kind: 'vague', words: vague.words },
    !isFilled(item.why) && !saysWhy(item.title) && { kind: 'noWhy' },
  ].filter(Boolean);
}

// A Map from the id of an item to what was found. A backlog is asked many times
// for the same, and never changes in place, so it is kept.
const known = new WeakMap();
export function findingsOf(backlog) {
  if (!known.has(backlog)) {
    const twins = twinsOf(backlog.items);
    known.set(
      backlog,
      new Map(
        backlog.items
          .map((item, index) => [
            item.id,
            findingsAbout(item, twins[index], backlog),
          ])
          .filter(([, found]) => found.length > 0),
      ),
    );
  }
  return known.get(backlog);
}

export const inDays = (days) => `${days} ${days === 1 ? 'day' : 'days'}`;

const LINES = {
  double: ({ number, title }) =>
    `It looks the same as item ${number}, ${inQuotes(title)}. Merge them, or close one.`,
  stuck: ({ days }) =>
    `It has been in progress for ${inDays(days)}. What is in the way?`,
  big: ({ size }) =>
    `Its size is ${size}. What is the smallest part that is worth having?`,
  old: ({ days }) =>
    `It has been waiting for ${inDays(days)}. Would anyone miss it if you closed it?`,
  vague: ({ words }) =>
    `${words ? `"${words}" can mean anything.` : 'The title is very short.'} What has to change, and for whom?`,
  noWhy: () =>
    "It doesn't say why it matters. Who needs it, and what for? If nobody knows, close it.",
};
export const linesOf = (backlog, id) =>
  (findingsOf(backlog).get(id) ?? []).map((found) => LINES[found.kind](found));

const SHORT = {
  double: ({ number }) => `Duplicate of item ${number}`,
  stuck: ({ days }) => `In progress for ${inDays(days)}`,
  big: ({ size }) => `Size ${size}`,
  old: ({ days }) => `Waiting for ${inDays(days)}`,
  vague: ({ words }) => (words ? `Vague: "${words}"` : 'Very short title'),
  noWhy: () => 'No reason',
};
// For the exports.
export const foundWords = (backlog, { id }) =>
  (findingsOf(backlog).get(id) ?? [])
    .map((found) => SHORT[found.kind](found))
    .join('; ');

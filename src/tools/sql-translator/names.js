// Names, numbers of things and lists in words, for the explanation. Rule R9 in
// specs/sql-translator.md.
import { formatDay } from './day.js';

// ordered_on is "ordered on".
export const plain = (name) => name.replaceAll('_', ' ').trim();

export const inTicks = (text) => `\`${text}\``;

// "a, b and c".
export const listOf = (words, last = 'and') =>
  words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} ${last} ${words.at(-1)}`;

const ODD = { people: 'person', children: 'child', men: 'man', women: 'woman' };
const NO_PLURAL = /(?:ss|us|is|news|series|data)$/i;

// One of what a table holds, or null when its name is no plural.
export function oneOf(table) {
  const words = plain(table);
  const at = words.lastIndexOf(' ') + 1;
  const [front, last] = [words.slice(0, at), words.slice(at)];
  if (ODD[last.toLowerCase()]) return front + ODD[last.toLowerCase()];
  if (NO_PLURAL.test(last) || !/s$/i.test(last) || last.length < 3) return null;
  const one = last
    .replace(/ies$/i, 'y')
    .replace(/(ss|x|zz|ch|sh|us)es$/i, '$1')
    .replace(/s$/i, (end) => (/(?:ss|us)es$/i.test(last) ? end : ''));
  return front + one;
}

const VOWEL = /^(?:[aeio]|u(?!ni|se|sa|ti|ro))/i;
export const withA = (words) => `${VOWEL.test(words) ? 'an' : 'a'} ${words}`;

// "an order", or "a row of order fact".
export const oneRowOf = (table) => {
  const one = oneOf(table);
  return one ? withA(one) : `a row of ${plain(table)}`;
};

const DAY =
  /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/;

// "January 31, 2027 at 13:30", or null when a text is no date. isExact: also with 00:00.
export function dateWords(text, isExact = false) {
  const [, year, month, day, hour, minute, second] =
    DAY.exec(text.trim()) ?? [];
  const words = year && formatDay(Number(year), Number(month), Number(day));
  if (!words) return null;
  const clock = [hour, minute, second].filter(Boolean);
  if (clock.every((part) => part === '00')) {
    return isExact && clock.length > 0 ? `${words} at 00:00` : words;
  }
  if (second === '00') clock.pop();
  return `${words} at ${clock.join(':')}`;
}

// Words that say something else in these sentences.
const LIKE_OURS = /^(?:empty|null|true|false|today|now|yes|no|or|and)$/i;

// A text in the query, as it reads in a sentence.
export function textWords(text) {
  if (text === '') return 'an empty text';
  return (
    dateWords(text) ??
    (!LIKE_OURS.test(text) && /^[\p{L}\p{N}-]+$/u.test(text)
      ? text
      : `"${text}"`)
  );
}

// Whether a name is that of a date. One with "time" or "day" at the end can be an
// amount, such as response_time.
export const isDateName = (name) =>
  /(?:^|_)(?:date|at|on|timestamp|datetime)$|(?:Date|At|On)$/.test(
    name.toLowerCase() === name || name.toUpperCase() === name
      ? name.toLowerCase()
      : name,
  );

// And whether it is that of a number.
export const isNumberName = (name) =>
  /(?:^|_)(?:total|sum|amount|price|cost|fee|count|quantity|qty|number|score|rate|rating|hours|minutes|days|age|salary|revenue|sales|size|stock|balance|budget)$/i.test(
    name,
  );

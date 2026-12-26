// R8 in specs/backlog-health.md: dates, and how many days are between two.
import { readValue } from '../../lib/readValue.js';

const pad = (number, length = 2) => String(number).padStart(length, '0');
export const wordsOf = ({ year, month, day }) =>
  `${pad(year, 4)}-${pad(month)}-${pad(day)}`;

const TIME =
  /,?[T ]\s*\d{1,2}:\d{2}(:\d{2}([.,]\d+)?)?\s*([AP]M)?\s*(Z|UTC|(GMT)?[+-]\d{2}:?\d{2})?(\s*\([^()]*\))?$/i;
// "Sat Mar 14 2026"
const WEEKDAY = /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*,? /i;
// "14/Mar/27", as Jira writes it.
const SLASHES = /^(\d{1,2})\/(\p{L}+\.?)\/(\d{2}|\d{4})$/u;

// Read as { year, month, day, order }, or null when it isn't a date. The time behind
// a date doesn't count.
export function readDay(text) {
  const value = readValue(
    text
      .trim()
      .replace(TIME, '')
      .replace(WEEKDAY, '')
      .replace(SLASHES, '$1-$2-$3'),
  );
  return value.kind === 'date' ? value : null;
}

// "2027-03-14" for a date in any form, or null. When it can be read two ways, the
// month comes first.
export function dayOf(text) {
  const day = readDay(text);
  return day && wordsOf(day);
}

const DAY = 24 * 60 * 60 * 1000;

// Whole days from one date to the other, or null when there are none.
export function ageOf(text, on) {
  const [from, to] = [dayOf(text), dayOf(on)];
  if (!from || !to) return null;
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY);
  return days >= 0 ? days : null;
}

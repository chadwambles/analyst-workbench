// R8 in specs/backlog-health.md: dates, and how many days are between two.
import { readValue } from '../../lib/readValue.js';

const pad = (number, length = 2) => String(number).padStart(length, '0');
export const wordsOf = ({ year, month, day }) =>
  `${pad(year, 4)}-${pad(month)}-${pad(day)}`;

// Read as { year, month, day, order }, or null when it isn't a date.
export function readDay(text) {
  const value = readValue(text);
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

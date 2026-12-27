// R8 in specs/test-data-maker.md: the ordinary values of each kind of column. A pool
// is { size, at(index) }: how many there are, and one of them.
import { cutText } from '../../lib/cutText.js';
import { DAY, longestOf, rangeOf, WITH_TEXT } from './limits.js';
import {
  CITIES,
  COMPANIES,
  COUNTRIES,
  FIRST,
  LAST,
  SENTENCES,
  STREETS,
} from './words.js';

const two = (number) => String(number).padStart(2, '0');
export const dateText = (day) => new Date(day * DAY).toISOString().slice(0, 10);
export const timeText = (second) =>
  new Date(second * 1000).toISOString().slice(0, 19).replace('T', ' ');
export function amountText(cents) {
  const all = Math.abs(cents);
  return `${cents < 0 ? '-' : ''}${Math.floor(all / 100)}.${two(all % 100)}`;
}
export const zipText = (number) => String(number).padStart(5, '0');
export const ZIP = { low: 501, high: 99_950 };
export const DAY_SECONDS = 86_400;

const fromList = (list) => ({ size: list.length, at: (index) => list[index] });
const between = (low, high, write) => ({
  size: high - low + 1,
  at: (index) => write(low + index),
});

const MAKE = {
  first: () => FIRST,
  last: () => LAST,
  full: () => FIRST.flatMap((first) => LAST.map((last) => `${first} ${last}`)),
  company: () => COMPANIES,
  street: () =>
    Array.from({ length: 200 }, (_, index) => index + 1).flatMap((number) =>
      STREETS.map((street) => `${number} ${street}`),
    ),
  city: () => CITIES,
  text: () => SENTENCES,
};
const made = new Map();
// The ones that fit. When none does, they are all cut.
function textsOf(kind, most) {
  const key = `${kind} ${most}`;
  if (!made.has(key)) {
    // One data set has few of these. Typing in "Longest" makes more.
    if (made.size > 40) made.clear();
    const all = MAKE[kind]();
    const fits = all.filter((text) => text.length <= most);
    const cut = () => {
      const seen = new Map();
      for (const text of all) {
        const short = cutText(text, most).trim();
        if (!seen.has(short.toLowerCase()))
          seen.set(short.toLowerCase(), short);
      }
      return [...seen.values()];
    };
    made.set(key, fits.length > 0 ? fits : cut());
  }
  return made.get(key);
}

export const choicesIn = ({ list }) => [
  ...new Set(
    list
      .split(',')
      .map((choice) => choice.trim())
      .filter(Boolean),
  ),
];

// Area codes don't start with 0 or 1, and 211 to 911 are for services. In the ones for
// free or paid calls, such as 800 and 900, 555-0100 to 555-0199 aren't kept for examples.
const NOT_A_PLACE =
  /^(?:.11|[5-9]00|5(?:2\d|33|44|66|77|88)|8(?:22|33|44|55|66|77|8\d))$/;
const AREAS = Array.from({ length: 800 }, (_, index) => index + 200).filter(
  (area) => !NOT_A_PLACE.test(area),
);
const phones = {
  size: AREAS.length * 100,
  at: (index) =>
    `(${AREAS[Math.floor(index / 100)]}) 555-01${two(index % 100)}`,
};

// Short ones, that always fit: ab10@example.com. Those with a name in them are in
// rows.js.
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
export const DOMAINS = ['example.com', 'example.org'];
const emails = {
  size: 26 * 26 * 90 * 2,
  at: (index) => {
    const pair = Math.floor(index / 180);
    const number = 10 + (Math.floor(index / 2) % 90);
    return `${LETTERS[Math.floor(pair / 26)]}${LETTERS[pair % 26]}${number}@${DOMAINS[index % 2]}`;
  },
};

export function poolOf(column) {
  const { kind } = column;
  if (kind === 'email') return emails;
  if (WITH_TEXT.includes(kind))
    return fromList(textsOf(kind, longestOf(column)));
  if (kind === 'phone') return phones;
  if (kind === 'zip') return between(ZIP.low, ZIP.high, zipText);
  if (kind === 'country') return fromList(COUNTRIES);
  if (kind === 'yesno') return fromList(['true', 'false']);
  if (kind === 'list') return fromList(choicesIn(column));
  const { low, high } = rangeOf(column);
  if (kind === 'count')
    return { size: Infinity, at: (index) => String(low + index) };
  if (kind === 'whole') return between(low, high, String);
  if (kind === 'amount') return between(low, high, amountText);
  if (kind === 'date') return between(low, high, dateText);
  return between(low * DAY_SECONDS, (high + 1) * DAY_SECONDS - 1, timeText);
}

// Choices that only differ in letter case are the same for a database.
export const valuesIn = (column) =>
  column.kind === 'list'
    ? new Set(choicesIn(column).map((choice) => choice.toLowerCase())).size
    : poolOf(column).size;

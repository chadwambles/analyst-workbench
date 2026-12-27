// R7 in specs/timeline-builder.md: reading a date as people type it. A date is
// { year, month, day }, with 0 for what wasn't given, so nothing gets more exact than
// it was. Days have numbers, and January 1 of the year 1 is 1.

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const isLeap = (year) =>
  year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
const daysIn = (year, month) =>
  month === 2
    ? 28 + Number(isLeap(year))
    : 30 + Number([1, 3, 5, 7, 8, 10, 12].includes(month));

// The days of all years before this one.
const before = (year) => {
  const last = year - 1;
  return (
    last * 365 +
    Math.floor(last / 4) -
    Math.floor(last / 100) +
    Math.floor(last / 400)
  );
};

export function dayOf(year, month, day) {
  let number = before(year) + day;
  for (let one = 1; one < month; one += 1) number += daysIn(year, one);
  return number;
}

export function dateOfDay(number) {
  // A year is a little longer than 365 days, so this is never too early.
  let year = Math.ceil(number / 365.2425) + 1;
  while (before(year) >= number) year -= 1;
  let day = number - before(year);
  let month = 1;
  while (day > daysIn(year, month)) {
    day -= daysIn(year, month);
    month += 1;
  }
  return { status: 'ok', year, month, day };
}

export const firstDay = ({ year, month, day }) =>
  dayOf(year, month || 1, day || 1);
export const lastDay = ({ year, month, day }) =>
  dayOf(year, month || 12, day || daysIn(year, month || 12));

export const isDay = ({ day }) => day > 0;

export function dateWords({ year, month, day }) {
  if (!month) return String(year);
  // "March 27" could be a day, so the year 27 is written in full there.
  const full = year < 100 ? String(year).padStart(4, '0') : year;
  return `${MONTHS[month - 1]} ${day ? `${day}, ` : ''}${full}`;
}
// "on March 14, 2027" or "in March 2027".
export const whenWords = (date) =>
  `${isDay(date) ? 'on' : 'in'} ${dateWords(date)}`;

// Whether there is a year in a text that isn't a date, also a short one: "March 14, 45".
export const hasYear = (text) =>
  /\d{4}|^\s*(?:[a-z]+ \d{1,2}|\d{1,2} [a-z]+),? \d{1,2}\s*$/i.test(text);

const IMPOSSIBLE = { status: 'impossible' };
const EARLY = { status: 'early' };
const UNKNOWN = { status: 'unknown' };

// One reading of the numbers. day is undefined when none was typed.
function reading(year, month, day) {
  if (year === 0) return EARLY;
  if (month < 1 || month > 12) return IMPOSSIBLE;
  if (day === undefined) return { status: 'ok', year, month, day: 0 };
  if (day < 1 || day > daysIn(year, month)) return IMPOSSIBLE;
  return { status: 'ok', year, month, day };
}

const monthOf = (word) =>
  MONTHS.findIndex((name) => {
    const full = name.toLowerCase();
    return word === full || word === full.slice(0, 3);
  }) + 1;

// Two numbers and a year don't say which one is the month.
function fromNumbers(a, b, year) {
  const both = [reading(year, a, b), reading(year, b, a)];
  const options = both.filter(({ status }) => status === 'ok');
  if (options.length === 0) return both[0];
  return options.length === 1 || a === b
    ? options[0]
    : { status: 'either', options };
}

// A year of one or two digits next to a month could be a day, or stand for another
// year, so it isn't read.
const DAY = '(\\d{1,2})(?:st|nd|rd|th)?';
const WORD = '([a-z]+)';
const YEAR = '(\\d{3,4})';

const FORMS = [
  [/^\d{1,4}$/, ([year]) => (Number(year) ? yearOf(year) : EARLY)],
  [
    new RegExp(`^${WORD},? ${YEAR}$`),
    ([, word, year]) => named(year, word, undefined),
  ],
  [
    new RegExp(`^${WORD} ${DAY},? ${YEAR}$`),
    ([, word, day, year]) => named(year, word, Number(day)),
  ],
  [
    new RegExp(`^${DAY} ${WORD},? ${YEAR}$`),
    ([, day, word, year]) => named(year, word, Number(day)),
  ],
  [
    /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/,
    ([, year, month, day]) =>
      reading(Number(year), Number(month), day && Number(day)),
  ],
  [
    /^(\d{1,2})\/(\d{4})$/,
    ([, month, year]) => reading(Number(year), Number(month)),
  ],
  [
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
    ([, a, b, year]) => fromNumbers(Number(a), Number(b), Number(year)),
  ],
];
const yearOf = (year) => ({
  status: 'ok',
  year: Number(year),
  month: 0,
  day: 0,
});
const named = (year, word, day) => {
  const month = monthOf(word);
  return month ? reading(Number(year), month, day) : UNKNOWN;
};

// { status: 'ok', year, month, day }, or another status: empty, either with two
// options, impossible, early for before the year 1, or unknown.
export function readDate(text) {
  const typed = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (typed === '') return { status: 'empty' };
  if (
    /^-\d{1,6}(-\d{1,2}){0,2}$/.test(typed) ||
    /^([a-z]+ ){0,4}[\d ,]*\d ?b\.? ?c\.?( ?e\.?)?$/.test(typed)
  ) {
    return EARLY;
  }
  for (const [form, read] of FORMS) {
    const match = typed.match(form);
    if (match) return read(match);
  }
  return UNKNOWN;
}

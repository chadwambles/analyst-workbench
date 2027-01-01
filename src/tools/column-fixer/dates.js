// Reading one date. R8 in specs/column-fixer.md. Nothing here chooses between day and
// month: that takes the whole column, in clean.js.

export const MONTHS = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(
  ' ',
);
export const MONTH_NAMES = [
  ...'JANUARY FEBRUARY MARCH APRIL MAY JUNE JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER'.split(
    ' ',
  ),
  ...MONTHS.filter((name) => name !== 'MAY'),
  'SEPT',
];
export const WEEKDAYS = 'SUN MON TUE WED THU FRI SAT'.split(' ');
export const WEEKDAY_NAMES = [
  ...'SUNDAY MONDAY TUESDAY WEDNESDAY THURSDAY FRIDAY SATURDAY'.split(' '),
  ...WEEKDAYS,
  ...'TUES THUR THURS'.split(' '),
];

const two = (number) => String(number).padStart(2, '0');
const isLeap = (year) =>
  year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
const LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const exists = (year, month, day) =>
  month >= 1 &&
  month <= 12 &&
  day >= 1 &&
  day <= LENGTHS[month - 1] + (month === 2 && isLeap(year) ? 1 : 0);
export const written = (year, month, day) =>
  `${year}-${two(month)}-${two(day)}`;

// 45000 is 15 March 2023. Day 25569 is 1 January 1970.
export const fromDays = (days) =>
  new Date((days - 25569) * 86_400_000).toISOString().slice(0, 10);

// The time at the end: { rest, time, clock }, where clock is the way it is written.
const TIME =
  /^(.*?\d)(T|,? )(\d{1,2}):(\d{2})(?::(\d{2}))?(?:( ?)([ap])(\.?)m\.?)?$/i;
function readTime(text) {
  const found = TIME.exec(text);
  if (!found) return { rest: text, time: '', clock: '' };
  const [, rest, join, hours, minutes, seconds, space, half, point] = found;
  const isT = join.toUpperCase() === 'T';
  const hour = Number(hours);
  const isTime =
    Number(minutes) < 60 &&
    Number(seconds ?? 0) < 60 &&
    (half ? hour >= 1 && hour <= 12 : hour < 24);
  const inDay = half
    ? (hour % 12) + (half.toLowerCase() === 'p' ? 12 : 0)
    : hour;
  const clock = [
    half ? 'h12' : 'h24',
    seconds && 's',
    isT && 'T',
    join.startsWith(',') && 'c',
    // The formula doesn't read 2:30PM, 2:30 p.m. and a small t.
    ((half && (space === '' || point)) || join === 't') && 'x',
  ];
  return {
    rest,
    isT,
    isTime,
    clock: clock.filter(Boolean).join(''),
    time: ` ${two(inDay)}:${minutes}${seconds ? `:${seconds}` : ''}`,
  };
}

const SIGN = '[/\\-. ]';
const YEAR_FIRST = new RegExp(`^(\\d{4})${SIGN}(\\d{1,2})${SIGN}(\\d{1,2})$`);
const YEAR_LAST = new RegExp(
  `^(\\d{1,2})${SIGN}(\\d{1,2})${SIGN}(\\d{4}|\\d{2})$`,
);
const DAY_NAME = new RegExp(
  `^(\\d{1,2})${SIGN}([a-z]+)${SIGN}(\\d{4}|\\d{2})$`,
  'i',
);
const NAME_DAY = new RegExp(
  `^([a-z]+)${SIGN}(\\d{1,2})${SIGN}(\\d{4}|\\d{2})$`,
  'i',
);
const monthOf = (name) =>
  MONTH_NAMES.includes(name.toUpperCase())
    ? MONTHS.indexOf(name.slice(0, 3).toUpperCase()) + 1
    : 0;

// Without the time: { way, year, month, day }, or { way, year, a, b } when the day and the
// month are both numbers and the year is last. way is what the formula has a part for.
function readDay(text) {
  if (/^\d{8}$/.test(text))
    return {
      way: 'dig',
      year: text.slice(0, 4),
      month: Number(text.slice(4, 6)),
      day: Number(text.slice(6)),
    };
  const first = YEAR_FIRST.exec(text);
  if (first)
    return {
      way: 'iso',
      year: first[1],
      month: Number(first[2]),
      day: Number(first[3]),
    };
  const last = YEAR_LAST.exec(text);
  if (last)
    return { way: 'dm', a: Number(last[1]), b: Number(last[2]), year: last[3] };
  const [, weekday, named] = /^(?:([a-z]+),? )?(.*)$/is.exec(
    text.replaceAll(', ', ' '),
  );
  const isDay = weekday && WEEKDAY_NAMES.includes(weekday.toUpperCase());
  const rest = isDay ? named : text.replaceAll(', ', ' ');
  const one = DAY_NAME.exec(rest);
  const other = one ? null : NAME_DAY.exec(rest);
  const found = one ?? other;
  if (!found) return null;
  const month = monthOf(found[one ? 2 : 1]);
  if (month === 0) return null;
  return {
    way: `${isDay ? 'w' : ''}${one ? 'dn' : 'nd'}`,
    year: found[3],
    month,
    day: Number(found[one ? 1 : 2]),
    weekday: isDay ? WEEKDAYS.indexOf(weekday.slice(0, 3).toUpperCase()) : null,
  };
}

// The three dates that 27-03-14 can be, by what comes first: { ymd, dmy, mdy }, each with
// year, month and day, or null when that isn't a date. Only one written as 00-00-00 can have
// its year in front.
export function readingsOf(text, { a, b, year }) {
  const front = /^(\d{2})-(\d{2})-(\d{2})(?!\d)/.exec(text);
  const real = (own, month, day) =>
    [1900, 2000].some((century) => exists(century + Number(own), month, day))
      ? { year: own, month, day }
      : null;
  return {
    ymd: front && real(front[1], Number(front[2]), Number(front[3])),
    dmy: real(year, b, a),
    mdy: real(year, a, b),
  };
}
// 27-02-29 with its year in front would be a February 29 that isn't there. That is an easy
// mistake to make, so it never proves that the year is last, or that the day comes first.
export const isLeapSlip = (text, date) =>
  /^\d{2}-02-29(?!\d)/.test(text) && !readingsOf(text, date).ymd;
export const isSameDay = (one, other) =>
  ['year', 'month', 'day'].every((part) => one[part] === other[part]);

// A date as it is written, or null. text has no hidden spaces.
export function readDate(text) {
  const { rest, clock, isT, isTime, time } = readTime(text);
  const found = readDay(rest);
  if (!found || (clock && found.way === 'dig')) return null;
  if (isT && found.way !== 'iso') return null;
  return { ...found, clock, time, isWrongTime: clock !== '' && !isTime };
}

// 45000 can be a number of days: from 1927 to 2173, so that a year isn't one.
export const isDays = (text) => /^[1-9]\d{4}$/.test(text);

export function looksLikeDate(text) {
  if (isDays(text)) return true;
  const found = readDate(text);
  if (found?.way !== 'dig') return found !== null;
  return (
    Number(found.year) >= 1900 &&
    Number(found.year) < 2200 &&
    exists(Number(found.year), found.month, found.day)
  );
}

// The time in a question: "last month", "since March", "in the last 30 days". Rule R17
// in specs/sql-translator.md.
//
// A time is { from, to }, each a moment or null. to isn't in it any more. A moment is
// { unit, back } for the start of this day, week, month, quarter or year and so many
// before it, or { day: 'YYYY-MM-DD' }.
import { formatDay } from '../day.js';

const MONTHS =
  'january february march april may june july august september october november december'.split(
    ' ',
  );
export const UNITS = ['day', 'week', 'month', 'quarter', 'year'];

const iso = (year, month, day) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toISOString().slice(0, 10);
};
const partsOf = (day) => day.split('-').map(Number);

// The day that a moment is today. today: 'YYYY-MM-DD'.
export function dayOf(moment, today) {
  if (moment.day) return moment.day;
  const [year, month, day] = partsOf(today);
  const { unit, back } = moment;
  if (unit === 'day') return iso(year, month, day - back);
  if (unit === 'week') {
    const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
    return iso(year, month, day - weekday - 7 * back);
  }
  if (unit === 'month') return iso(year, month - back, 1);
  if (unit === 'quarter') {
    return iso(year, Math.floor((month - 1) / 3) * 3 + 1 - 3 * back, 1);
  }
  return iso(year - back, 1, 1);
}
export const dayWords = (day) => formatDay(...partsOf(day));

// "from November 1 up to and with November 30, 2027"
export function timeWords({ from, to }, today) {
  const start = from && dayWords(dayOf(from, today));
  if (!to) return `from ${start}`;
  const [year, month, day] = partsOf(dayOf(to, today));
  if (!from) return `before ${dayWords(dayOf(to, today))}`;
  const last = dayWords(iso(year, month, day - 1));
  return start === last ? `on ${start}` : `from ${start} to ${last}`;
}

// A point in time that starts at a token: { from, to, length }, or null. from and to are
// the edges of the day, the month or the year.
function pointAt(tokens, at, today) {
  const [thisYear, thisMonth] = partsOf(today);
  const one = tokens[at];
  if (!one) return null;
  const day = (year, month, number) =>
    formatDay(year, month, number) && {
      from: { day: iso(year, month, number) },
      to: { day: iso(year, month, number + 1) },
    };
  if (one.isDate) {
    if (one.word.includes('/')) {
      const [a, b, year] = one.word.split('/').map(Number);
      // 3/4/2027 has two readings.
      if (a <= 12 && b <= 12 && a !== b) return { isTwoWays: true, length: 1 };
      const found = a > 12 ? day(year, b, a) : day(year, a, b);
      return found && { ...found, length: 1 };
    }
    const found = day(...partsOf(one.word));
    return found && { ...found, length: 1 };
  }
  if (['today', 'yesterday', 'tomorrow'].includes(one.word)) {
    const back = { today: 0, yesterday: 1, tomorrow: -1 }[one.word];
    return {
      from: { unit: 'day', back },
      to: { unit: 'day', back: back - 1 },
      length: 1,
    };
  }
  const isYear = (token) =>
    token?.number >= 1900 && token.number < 2200 && /^\d{4}$/.test(token.word);
  if (isYear(one)) {
    return {
      from: { day: iso(one.number, 1, 1) },
      to: { day: iso(one.number + 1, 1, 1) },
      length: 1,
    };
  }
  const isDay = (token) =>
    token?.number >= 1 && token.number <= 31 && /^\d/.test(token.word);
  // The last one that has begun.
  const yearOf = (month, number = 1) =>
    iso(thisYear, month, number) > today ? thisYear - 1 : thisYear;
  const quarter = /^q([1-4])$/.exec(one.word);
  if (quarter) {
    const month = Number(quarter[1]) * 3 - 2;
    const hasYear = isYear(tokens[at + 1]);
    const year = hasYear ? tokens[at + 1].number : yearOf(month);
    return {
      from: { day: iso(year, month, 1) },
      to: { day: iso(year, month + 3, 1) },
      isGuessed: !hasYear,
      length: hasYear ? 2 : 1,
    };
  }
  let month = MONTHS.indexOf(one.word) + 1;
  let next = at + 1;
  let number = 0;
  if (month === 0 && isDay(one)) {
    // "5 October", "the 5th of October"
    if (tokens[next]?.word === 'of') next += 1;
    month = MONTHS.indexOf(tokens[next]?.word) + 1;
    if (month === 0) return null;
    number = one.number;
    next += 1;
  } else if (month > 0 && isDay(tokens[next]) && !isYear(tokens[next])) {
    number = tokens[next].number;
    next += 1;
  }
  if (month === 0) return null;
  let own = next;
  if (number && tokens[own]?.word === ',') own += 1;
  const hasYear = isYear(tokens[own]);
  const year = hasYear ? tokens[own].number : yearOf(month, number || 1);
  const edges = number
    ? day(year, month, number)
    : {
        from: { day: iso(year, month, 1) },
        to: { day: iso(year, month + 1, 1) },
      };
  return (
    edges && {
      ...edges,
      isGuessed: !hasYear && (year !== thisYear || month !== thisMonth || true),
      length: (hasYear ? own + 1 : next) - at,
    }
  );
}

const BACK = ['last', 'previous', 'past', 'prior'];

// The time that starts at a token: { from, to, length, isGuessed }, or { problem,
// length } for one that can be read in two ways, or null.
export function timeAt(tokens, at, today) {
  const word = (more) => tokens[at + more]?.word;
  const numberAt = (more) => tokens[at + more]?.number;
  let start = 0;
  let relation = '';
  const LEADS = {
    in: 'in',
    on: 'in',
    during: 'in',
    from: 'from',
    since: 'since',
    after: 'after',
    before: 'before',
    until: 'until',
    till: 'until',
    through: 'through',
    between: 'between',
    for: 'in',
    of: 'in',
    starting: 'since',
  };
  const isUpTo = ['up', 'to', 'and', 'including'].every(
    (one, index) => word(index) === one,
  );
  if (isUpTo) {
    relation = 'through';
    start = 4;
  } else if (Object.hasOwn(LEADS, word(0) ?? '')) {
    relation = LEADS[word(0)];
    start = 1;
    if (relation === 'since' && ['from', 'in', 'on'].includes(word(1))) {
      start = 2;
    }
  }
  while (['the', 'month', 'year'].includes(word(start))) {
    // "the month of October"
    if (word(start) !== 'the' && word(start + 1) !== 'of') return null;
    start += word(start) === 'the' ? 1 : 2;
  }
  const done = (time, length, more) => ({ ...time, length, ...more });

  // "this month", "last week", "the last 30 days"
  const which = word(start);
  const isThis = which === 'this' || which === 'current';
  if (isThis || BACK.includes(which)) {
    const many = numberAt(start + 1);
    const unit = tokens[at + start + 1 + (many === undefined ? 0 : 1)]?.stem;
    if (!UNITS.includes(unit)) return null;
    const length = start + 2 + (many === undefined ? 0 : 1);
    if (many !== undefined) {
      if (isThis || !['', 'in'].includes(relation)) {
        return { problem: 'twoways', length };
      }
      const days = { day: 1, week: 7 }[unit];
      if (!days) return { problem: 'days', length };
      return done(
        {
          from: { unit: 'day', back: many * days - 1 },
          to: { unit: 'day', back: -1 },
        },
        length,
        { isDays: true },
      );
    }
    const back = isThis ? 0 : 1;
    // "the past month" can be the last 30 days.
    if (which === 'past' && unit !== 'day') {
      return { problem: 'twoways', length };
    }
    const from = { unit, back };
    const to = { unit, back: back - 1 };
    return related(relation, { from, to }, length);
  }

  const point = pointAt(tokens, at + start, today);
  if (!point) return null;
  if (point.isTwoWays) return { problem: 'date', length: start + 1 };
  const length = start + point.length;
  const isPlain = ['today', 'yesterday', 'tomorrow'].includes(word(0));
  if (relation === '' && !isPlain) {
    // A bare "october" is a time, but a bare number or "may" can be anything.
    const isSure =
      tokens[at].isDate ||
      (MONTHS.includes(word(0)) && word(0) !== 'may' && word(0) !== 'march') ||
      (MONTHS.includes(word(0)) && point.length > 1);
    if (!isSure) return null;
  }
  // "from October 3 to October 5", "between ... and ..."
  const link = tokens[at + length]?.word;
  const isRange =
    (relation === 'between' && link === 'and') ||
    (['from', '', 'in'].includes(relation) &&
      ['to', 'through', 'till', 'until'].includes(link));
  if (isRange) {
    const last = pointAt(tokens, at + length + 1, today);
    if (!last) return null;
    if (last.isTwoWays) return { problem: 'date', length: length + 2 };
    let { from } = point;
    // "Between March 3, 2026 and March 9" is about one year too.
    if (!point.isGuessed && last.isGuessed && from.day && last.to.day) {
      const [year] = partsOf(from.day);
      const [then] = partsOf(last.from.day);
      const moved = ({ day }, by) => {
        const [own, month, date] = partsOf(day);
        return { day: iso(own + by, month, date) };
      };
      const isLater = moved(last.from, year - then).day >= from.day;
      const by = year - then + (isLater ? 0 : 1);
      return done({ from, to: moved(last.to, by) }, length + 1 + last.length, {
        isGuessed: false,
      });
    }
    // "from October to November 2025" is about one year.
    if (point.isGuessed && last.to.day && from.day) {
      const [year] = partsOf(last.from.day ?? today);
      const [, month, day] = partsOf(from.day);
      from = { day: iso(year, month, day) };
      if (from.day > last.from.day) from = { day: iso(year - 1, month, day) };
    }
    return done({ from, to: last.to }, length + 1 + last.length, {
      isGuessed: point.isGuessed || last.isGuessed,
    });
  }
  if (relation === 'between') return null;
  // "In 2025 or 2026", one right after the other
  const other =
    ['', 'in'].includes(relation) && link === 'or'
      ? pointAt(tokens, at + length + 1, today)
      : null;
  if (other && point.to.day && other.from?.day === point.to.day) {
    return done({ from: point.from, to: other.to }, length + 1 + other.length, {
      isGuessed: point.isGuessed || other.isGuessed,
    });
  }
  // "In 2023 or later"
  const side = ['or', 'and'].includes(link) && tokens[at + length + 1]?.word;
  if (relation === 'in' && ['later', 'after', 'newer'].includes(side)) {
    return done({ from: point.from, to: null }, length + 2, {
      isGuessed: point.isGuessed,
    });
  }
  if (relation === 'in' && ['earlier', 'before', 'older'].includes(side)) {
    return done({ from: null, to: point.to }, length + 2, {
      isGuessed: point.isGuessed,
    });
  }
  return related(relation, point, length, { isGuessed: point.isGuessed });
}

function related(relation, { from, to }, length, more = {}) {
  switch (relation) {
    case 'since':
      return { from, to: null, length, ...more };
    case 'after':
      return { from: to, to: null, length, ...more };
    case 'before':
      return { from: null, to: from, length, ...more };
    case 'through':
      return { from: null, to, length, ...more };
    case 'until':
      // Whether March itself is in it, nobody can tell.
      return { problem: 'until', length };
    default:
      return { from, to, length, ...more };
  }
}

// What one cell of a file is: a number, a date, yes or no, or text. Rule R8 in
// specs/csv-inspector.md. The other tools that read a file use it too.

const WORDS_FOR_EMPTY = new Set([
  'n/a',
  'na',
  'null',
  'none',
  'nan',
  'unknown',
  '-',
  '?',
  '#n/a',
]);
const YES_NO = new Set(['yes', 'no', 'y', 'n', 'true', 'false']);

const THOUSANDS = /^-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/;
// As in 1.234,56 and 1.234.567.
const OTHER_THOUSANDS =
  /^-?[1-9]\d{0,2}(\.\d{3}(?:,\d+)|(\.\d{3}){2,}(,\d+)?)$/;
// 12.000 is twelve, or twelve thousand. The other numbers of the column tell.
const EITHER = /^-?[1-9]\d{0,2}\.\d{3}$/;
const PLAIN = /^-?\d+([.,]\d+)?$/;
// Around a number: a sign for money or percent, or brackets for less than zero.
const MONEY = '[$€£¥]';
const BEFORE = new RegExp(`^(-?)\\s*${MONEY}\\s*(?=[\\d.-])`);
const AFTER = new RegExp(`(?<=\\d)\\s*(?:${MONEY}|%)$`);

const withoutSigns = (text) => {
  const inside = /^\((.*\d.*)\)$/.exec(text)?.[1];
  const number = (inside ?? text).replace(BEFORE, '$1').replace(AFTER, '');
  return inside && !number.startsWith('-') ? `-${number}` : number;
};

const withPeriods = (text) =>
  Number(text.replaceAll('.', '').replace(',', '.'));

// { number, other, comma, period }, or null. other: what it is when a period stands
// between thousands. comma and period: whether it shows that one of them starts the
// decimals.
function readNumber(text) {
  if (THOUSANDS.test(text)) {
    return {
      number: Number(text.replaceAll(',', '')),
      period: text.includes('.'),
    };
  }
  if (OTHER_THOUSANDS.test(text)) {
    return { number: withPeriods(text), comma: true };
  }
  if (!PLAIN.test(text)) return null;
  const number = Number(text.replace(',', '.'));
  if (EITHER.test(text)) return { number, other: withPeriods(text) };
  return { number, comma: text.includes(','), period: text.includes('.') };
}

const TIME = String.raw`(?:[T ]\d{1,2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?(?: ?[AP]M| ?Z|[+-]\d{2}:?\d{2})?)?`;
const YEAR_FIRST = new RegExp(
  String.raw`^(\d{4})([-/])(\d{1,2})\2(\d{1,2})${TIME}$`,
  'i',
);
const YEAR_LAST = new RegExp(
  String.raw`^(\d{1,2})([-/.])(\d{1,2})\2(\d{4})${TIME}$`,
  'i',
);
const SHORT_YEAR = /^(\d{1,2})([-/])(\d{1,2})\2(\d{2})$/;
const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(?:[a-z]*)\\.?';
const DAY_AND_NAME = new RegExp(
  `^(\\d{1,2})[ -]${MONTH}[ -](\\d{4}|\\d{2})$`,
  'i',
);
const NAME_AND_DAY = new RegExp(`^${MONTH} (\\d{1,2}),? (\\d{4})$`, 'i');
const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');

// 27 is 2027, and 99 is 1999.
const yearOf = (text) =>
  text.length === 2
    ? Number(text) + (Number(text) < 70 ? 2000 : 1900)
    : Number(text);

function exists(year, month, day) {
  if (month < 1 || month > 12 || day < 1) return false;
  const last = new Date(Date.UTC(2000, month, 0)).getUTCDate();
  const isLeap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day <= (month === 2 && !isLeap ? 28 : last);
}

const dateOf = (order, year, month, day) =>
  exists(year, month, day) ? { kind: 'date', order, year, month, day } : null;

// order: what comes first in it, 'named' when the month is a word, 'same' when the day and the month are the same
// number, or 'unclear'. Then the month and the day are as if the month is first.
function readDate(text) {
  const first = YEAR_FIRST.exec(text);
  if (first) {
    return dateOf('year', Number(first[1]), Number(first[3]), Number(first[4]));
  }
  const named = DAY_AND_NAME.exec(text) ?? NAME_AND_DAY.exec(text);
  if (named) {
    const [one, two] = named.slice(1).map((part) => part.toLowerCase());
    const isDayFirst = /\d/.test(one);
    const [day, month] = isDayFirst ? [one, two] : [two, one];
    const number = MONTHS.indexOf(month) + 1;
    return dateOf('named', yearOf(named[3]), number, Number(day));
  }
  const last = YEAR_LAST.exec(text) ?? SHORT_YEAR.exec(text);
  if (!last) return null;
  const [a, b, year] = [Number(last[1]), Number(last[3]), yearOf(last[4])];
  if (a === b) return dateOf('same', year, a, b);
  const monthFirst = dateOf('month', year, a, b);
  const dayFirst = dateOf('day', year, b, a);
  if (monthFirst && dayFirst) return { ...monthFirst, order: 'unclear' };
  return monthFirst ?? dayFirst;
}

export function readValue(cell) {
  const text = cell.trim();
  if (text === '') return { kind: 'empty' };
  const small = text.toLowerCase();
  if (WORDS_FOR_EMPTY.has(small)) return { kind: 'none' };
  const number = readNumber(withoutSigns(text));
  if (number) {
    return {
      kind: 'number',
      ...number,
      isDigits: /^\d+$/.test(text),
      hasZero: /^0\d+$/.test(text),
    };
  }
  if (YES_NO.has(small)) {
    return { kind: 'yesno', isLetter: small.length === 1 };
  }
  return readDate(text) ?? { kind: 'text' };
}

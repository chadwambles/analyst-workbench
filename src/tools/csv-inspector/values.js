// What one cell of a file is: rule R8 in specs/csv-inspector.md.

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
// As in 1.234,56.
const OTHER_THOUSANDS = /^-?[1-9]\d{0,2}(\.\d{3})+,\d+$/;
const PLAIN = /^-?\d+([.,]\d+)?$/;

// As a number, or null.
function readNumber(text) {
  if (THOUSANDS.test(text)) return Number(text.replaceAll(',', ''));
  if (OTHER_THOUSANDS.test(text)) {
    return Number(text.replaceAll('.', '').replace(',', '.'));
  }
  return PLAIN.test(text) ? Number(text.replace(',', '.')) : null;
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

function exists(year, month, day) {
  if (month < 1 || month > 12 || day < 1) return false;
  const last = new Date(Date.UTC(2000, month, 0)).getUTCDate();
  const isLeap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day <= (month === 2 && !isLeap ? 28 : last);
}

const dateOf = (order, year, month, day) =>
  exists(year, month, day) ? { kind: 'date', order, year, month, day } : null;

// order: what comes first in it, 'same' when the day and the month are the same
// number, or 'unclear'. Then the month and the day are as if the month is first.
function readDate(text) {
  const first = YEAR_FIRST.exec(text);
  if (first) {
    return dateOf('year', Number(first[1]), Number(first[3]), Number(first[4]));
  }
  const last = YEAR_LAST.exec(text);
  if (!last) return null;
  const [a, b, year] = [Number(last[1]), Number(last[3]), Number(last[4])];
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
  const number = readNumber(text);
  if (number !== null) {
    return {
      kind: 'number',
      number,
      isDigits: /^\d+$/.test(text),
      hasZero: /^0\d+$/.test(text),
    };
  }
  if (YES_NO.has(small)) return { kind: 'yesno' };
  return readDate(text) ?? { kind: 'text' };
}

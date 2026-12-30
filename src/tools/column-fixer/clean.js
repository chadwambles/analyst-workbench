// What a column becomes. R8, R9 and R10 in specs/column-fixer.md. Nothing is guessed: a
// value in the column proves it, or the visitor says so, or it is left.
import {
  couldStartWithYear,
  exists,
  fromDays,
  isDays,
  readDate,
  written,
} from './dates.js';
import { asDecimal, CURRENCIES, readNumber } from './numbers.js';
import { isEmpty, isHeading, tidy } from './read.js';

export const REASONS = {
  unclear: 'Unclear',
  'not-real': "Doesn't exist",
  old: 'Before 1900',
  id: 'Looks like an ID',
  letters: 'Has letters in it',
  long: 'Too long',
};

const left = (reason) => ({ becomes: '', reason });
const clean = (becomes) => ({ becomes, reason: '' });
const unread = (text) =>
  left(/\p{L}/u.test(text) || /^[=#@]/.test(text) ? 'letters' : 'unclear');

const firstWith = (all, key, value) => {
  const found = all.find((one) => one.proves === value);
  return found ? { line: found.line, value: found.value } : null;
};
// What the column says, or the answer, or nothing: { used, proof, isMixed }.
function decided(all, [one, two], answer) {
  const proofs = [one, two].map((value) => firstWith(all, 'proves', value));
  if (proofs[0] && proofs[1]) return { used: '', proof: null, isMixed: true };
  if (proofs[0]) return { used: one, proof: proofs[0], isMixed: false };
  if (proofs[1]) return { used: two, proof: proofs[1], isMixed: false };
  return { used: answer, proof: null, isMixed: false };
}

// ---- Dates ----

const isShort = ({ year }) => year.length === 2;
function yearOf({ year }, years) {
  if (year.length === 4) return Number(year);
  return Number(year) + (years === '1900' && Number(year) >= 30 ? 1900 : 2000);
}
// Which order a date with two numbers proves. One that doesn't exist proves nothing.
function orderIn(date) {
  if (date?.way !== 'dm' || date.isWrongTime) return '';
  const { a, b } = date;
  // 1896 has a February 29, for a year of which the century isn't known.
  const year = isShort(date) ? 1896 : Number(date.year);
  if (a > 12 && exists(year, b, a)) return 'dmy';
  return b > 12 && exists(year, a, b) ? 'mdy' : '';
}
const isEither = ({ way, a, b }) =>
  way === 'dm' && a !== b && a <= 12 && b <= 12 && a > 0 && b > 0;

function cleanDate(date, order, years) {
  if (date.isWrongTime) return left('not-real');
  if (isEither(date) && !isShort(date) && Number(date.year) < 1900)
    return left('old');
  const { a, b } = date;
  const isDayFirst = a > 12 || (b <= 12 && order === 'dmy');
  const [day, month] =
    date.way === 'dm' ? (isDayFirst ? [a, b] : [b, a]) : [date.day, date.month];
  if (isShort(date) && years === '') {
    const isDate = [1900, 2000].some((century) =>
      exists(century + Number(date.year), month, day),
    );
    return left(isDate || isEither(date) ? 'unclear' : 'not-real');
  }
  if (isEither(date) && order === '') return left('unclear');
  const year = yearOf(date, years);
  if (!exists(year, month, day)) return left('not-real');
  if (year < 1900) return left('old');
  const text = written(year, month, day);
  // Thursday, March 5, 2027 was a Friday: one of the two is wrong.
  if (
    typeof date.weekday === 'number' &&
    new Date(`${text}T00:00:00Z`).getUTCDay() !== date.weekday
  )
    return left('unclear');
  return clean(text + date.time);
}

function cleanDates(counted, { order, years, serial }) {
  const all = counted.map((one) => {
    const date = readDate(one.text);
    return { ...one, date, proves: orderIn(date) };
  });
  const { used, proof, isMixed } = decided(all, ['dmy', 'mdy'], order);
  const dates = all.flatMap(({ date }) =>
    date && !date.isWrongTime ? [date] : [],
  );
  const either = dates.filter(
    (date) => isEither(date) && (isShort(date) || Number(date.year) >= 1900),
  );
  const days = all.filter(({ text }) => isDays(text));
  const short = all.filter(({ date }) => date?.way === 'dm' && isShort(date));
  const isOpen = (date) => !(isMixed && isEither(date));
  const isOtherWay = dates.some(({ way }) => way !== 'dm') || days.length > 0;
  return {
    found: all.map(({ date, text }) => {
      if (isDays(text))
        return serial === 'yes'
          ? clean(fromDays(Number(text)))
          : left('unclear');
      return date ? cleanDate(date, used, years) : unread(text);
    }),
    order: used,
    orderProof: proof,
    isMixed,
    asks: [
      days.length > 0 && serial === '' && 'serial',
      either.length > 0 && used === '' && !isMixed && 'order',
      years === '' &&
        dates.some((date) => isShort(date) && isOpen(date)) &&
        'years',
    ],
    finds: [
      short.length > 0 &&
        short.every(({ text }) => couldStartWithYear(text)) &&
        'year-first',
      either.length > 0 && isOtherWay && 'changed',
      days.length > 0 && serial === 'yes' && 'serial-1904',
    ],
  };
}

// ---- Numbers ----

const MAX_DIGITS = 15;
const isId = (whole) => /^0\d/.test(whole) || whole.length > MAX_DIGITS;
// The digits in front and behind, for one sign for decimals.
function digitsFor({ digits }, mark) {
  if (!digits.either) return digits;
  if (mark === '') return null;
  return digits.either === mark
    ? { whole: digits.front, part: digits.behind }
    : { whole: digits.front + digits.behind, part: '' };
}
function cleanNumber(number, mark) {
  if (number.science) {
    const { minus, digits, at } = number.science;
    // As with a long number, the digits after the 15th are gone.
    return at > MAX_DIGITS
      ? left('id')
      : clean(asDecimal(digits, at, minus === '-'));
  }
  const { digits } = number;
  if (isId(digits.either ? digits.front : digits.whole)) return left('id');
  const own = digitsFor(number, mark);
  if (!own) return left('unclear');
  return clean(
    asDecimal(
      own.whole + own.part,
      own.whole.length - (number.isPercent ? 2 : 0),
      number.isMinus,
    ),
  );
}

// With decimals, and more digits than a sheet keeps.
const isTooExact = (text) =>
  !/e/i.test(text) &&
  text.replace(/\D/g, '').replace(/^0+/, '').length > MAX_DIGITS;

function cleanNumbers(counted, { mark }) {
  const all = counted.map((one) => {
    const number = readNumber(one.text);
    const digits = number?.digits;
    const isProof = digits && !digits.either && !isId(digits.whole);
    return { ...one, number, proves: isProof ? digits.mark : '' };
  });
  const { used, proof, isMixed } = decided(all, ['period', 'comma'], mark);
  const found = all.map(({ number, text }) =>
    number ? cleanNumber(number, used) : unread(text),
  );
  const read = all.filter(({ number }, nr) => number && !found[nr].reason);
  const numbers = all.flatMap(({ number }) => (number ? [number] : []));
  const money = new Set(
    numbers.flatMap((one) => (one.money ? [CURRENCIES[one.money]] : [])),
  );
  const isPercent = ({ number }) => Boolean(number.isPercent);
  return {
    found,
    mark: used,
    markProof: proof,
    isMixedMark: isMixed,
    asks: [
      numbers.some(({ digits }) => digits?.either && !isId(digits.front)) &&
        used === '' &&
        !isMixed &&
        'mark',
    ],
    finds: [
      money.size > 1 && 'currencies',
      read.some(isPercent) && !read.every((one) => isPercent(one)) && 'percent',
      numbers.some(({ science }) => science) && 'science',
      read.some(({ text }) => isTooExact(text)) && 'exact',
    ],
  };
}

export function cleanColumn(values, choices) {
  const lines = values.map((value, index) => ({
    line: index + 1,
    value,
    text: tidy(value),
    skip: isEmpty(value) ? 'empty' : isHeading(value, index) ? 'heading' : '',
  }));
  const counted = lines.filter(({ skip }) => !skip);
  const { found, asks, finds, ...rest } = (
    choices.kind === 'date' ? cleanDates : cleanNumbers
  )(counted, choices);
  let at = 0;
  const rows = lines.map(({ line, value, skip }) => ({
    line,
    value,
    ...(skip ? left(skip) : found[at++]),
  }));
  const isClean = found.filter(({ reason }) => reason === '').length;
  return {
    rows,
    order: '',
    orderProof: null,
    isMixed: false,
    mark: '',
    markProof: null,
    isMixedMark: false,
    ...rest,
    asks: asks.filter(Boolean),
    finds: finds.filter(Boolean),
    counts: {
      values: found.length,
      clean: isClean,
      left: found.length - isClean,
    },
  };
}

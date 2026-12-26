// R9 in specs/test-data-maker.md: the lowest, the highest and the longest.
import { isFilled } from '../../lib/sheet/work.js';
import { typedNumber } from '../../lib/typedNumber.js';

export const WITH_TEXT = [
  'first',
  'last',
  'full',
  'email',
  'company',
  'street',
  'city',
  'text',
];
export const WITH_RANGE = ['whole', 'amount', 'date', 'time'];

const MOST_WHOLE = 999_999_999_999;
export const DAY = 86_400_000;

function numberOf(text, decimals) {
  const isMinus = text.trim().startsWith('-');
  const digits = isMinus ? text.trim().slice(1) : text;
  const number = typedNumber(digits, { min: 0, max: MOST_WHOLE + 1, decimals });
  if (number === null || Math.floor(number) > MOST_WHOLE) return null;
  // In cents, so that nothing gets lost. Plus zero, or -0 would stay one.
  const whole = Math.round(number * 10 ** decimals);
  return (isMinus ? -whole : whole) + 0;
}

function dayOf(text) {
  const [, year, month, day] =
    /^([1-9]\d{3})-(\d\d)-(\d\d)$/.exec(text.trim()) ?? [];
  if (!year) return null;
  const time = Date.UTC(year, month - 1, day);
  // 2027-02-30 would become March 2.
  return new Date(time).toISOString().startsWith(text.trim())
    ? time / DAY
    : null;
}

const readAs = {
  count: (text) => numberOf(text, 0),
  whole: (text) => numberOf(text, 0),
  amount: (text) => numberOf(text, 2),
  date: dayOf,
  time: dayOf,
};

// { low, high }: whole numbers, cents or days since 1970. Null for what can't be read.
export function rangeOf({ kind, low, high }) {
  const read = readAs[kind];
  if (kind === 'count') return { low: isFilled(low) ? read(low) : 1 };
  return { low: read(low), high: read(high) };
}

export const shortest = (kind) => (kind === 'email' ? 16 : 1);
export const defaultLongest = (kind) => (kind === 'email' ? 254 : 255);
export const mostAllowed = (kind) => (kind === 'email' ? 254 : 1000);
// How many characters fit, or null for one that can't be used.
export const longestOf = ({ kind, most }) =>
  isFilled(most)
    ? typedNumber(most, { min: shortest(kind), max: mostAllowed(kind) })
    : defaultLongest(kind);

// '', or what is wrong: missing, unreadable, order or longest.
export function limitProblem(column) {
  const { kind, low, high } = column;
  if (kind === 'count') return rangeOf(column).low === null ? 'unreadable' : '';
  if (WITH_TEXT.includes(kind)) {
    return longestOf(column) === null ? 'longest' : '';
  }
  if (!WITH_RANGE.includes(kind)) return '';
  if (!isFilled(low) || !isFilled(high)) return 'missing';
  const range = rangeOf(column);
  if (range.low === null || range.high === null) return 'unreadable';
  return range.low > range.high ? 'order' : '';
}

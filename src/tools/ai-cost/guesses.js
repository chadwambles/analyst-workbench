// The 11 guesses of an estimate: which of them count, and what is in them. R7.
import { typedNumber } from '../../lib/typedNumber.js';
import { isFilled } from '../../lib/sheet/work.js';

const PERCENT = { max: 100 };
// starts: what a new estimate has. R7.
export const GUESSES = {
  people: { name: 'People' },
  uses: { name: 'Uses' },
  in: { name: 'Goes in' },
  out: { name: 'Comes out' },
  instructions: { name: 'Instructions' },
  per100: {
    name: 'Tokens for 100 words',
    starts: { low: '130', likely: '150', high: '200' },
  },
  cached: { name: 'From the cache', ...PERCENT },
  again: { name: 'Tried again', ...PERCENT },
  steps: { name: 'Steps', min: 1, isWhole: true },
  added: { name: 'Added with each step' },
  minutes: { name: 'Minutes to check one answer' },
};
export const WHATS = Object.keys(GUESSES);
export const COLUMNS = ['low', 'likely', 'high'];

// "0,150" is 0.15 with a comma, and never 150.
const FROM_ZERO = /^0+\d*,/;
const read = (text, min, max) =>
  FROM_ZERO.test(text.trim())
    ? null
    : typedNumber(text, { min, max, decimals: Infinity });
export const readNumber = (text) => read(text, 0, Infinity);
export const readPercent = (text) => read(text, 0, 100);
const readAs = (what, text) => {
  const { min = 0, max = Infinity, isWhole } = GUESSES[what];
  const number = read(text, min, max);
  return isWhole && !Number.isInteger(number) ? null : number;
};

const NOTHING = { low: '', likely: '', high: '', from: '' };
export const rowOf = ({ amounts }, what) =>
  amounts.find((row) => row.what === what) ?? NOTHING;
// { low, likely, high } as numbers. An empty low or high is the likely one. null: it isn't
// a number that fits there.
export function numbersOf(item, what) {
  const row = rowOf(item, what);
  return Object.fromEntries(
    COLUMNS.map((column) => [
      column,
      readAs(what, isFilled(row[column]) ? row[column] : row.likely),
    ]),
  );
}
export const isOverZero = (item, what) =>
  Object.values(numbersOf(item, what)).some((number) => number > 0);

export function isCounted(item, what) {
  if (what === 'people' || what === 'minutes') return true;
  const isForTokens = item.pay === 'tokens';
  if (what === 'uses')
    return (
      isForTokens || (item.pay === 'person' && isOverZero(item, 'minutes'))
    );
  if (what === 'per100') return isForTokens && item.unit === 'words';
  if (what === 'steps' || what === 'added')
    return isForTokens && item.several === 'yes';
  return isForTokens;
}

// The first column that isn't right, or null.
export function wrongIn(item, what) {
  const numbers = numbersOf(item, what);
  return ['likely', 'low', 'high'].find((column) => numbers[column] === null);
}
// Which of two is higher than the next one: 'low', 'likely' or null.
export function highIn(item, what) {
  const { low, likely, high } = numbersOf(item, what);
  // Without a likely number, nothing is higher yet.
  if (likely === null) return null;
  if (low > likely) return 'low';
  return likely > high ? 'likely' : null;
}
// The row of a guess as a new estimate has it.
export const isAsNew = (item, what) => {
  const row = rowOf(item, what);
  const starts = GUESSES[what].starts ?? {};
  return [...COLUMNS, 'from'].every(
    (part) => row[part].trim() === (starts[part] ?? ''),
  );
};

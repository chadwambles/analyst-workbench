// Reading and writing the numbers of a tree. Rules R8 and R10 in
// specs/metric-tree.md.

const NUMBER =
  /^(-?)([$\u20ac\u00a3]?)((?:\d{1,3}(?:,\d{3})+|\d+)?(?:\.\d+)?)(%?)$/;
const MOST_DIGITS = 15; // More than this can't be kept exactly.

const bare = (text) => text.replace(/\s/g, '');

// The number in a text, or null when it isn't one. 2.5% is 0.025.
export function readValue(text) {
  const [, minus, currency, amount, percent] = bare(text).match(NUMBER) ?? [];
  if (!amount || (currency && percent)) return null;
  if (amount.replace(/\D/g, '').length > MOST_DIGITS) return null;
  const number = Number(amount.replaceAll(',', '')) / (percent ? 100 : 1);
  return minus && number !== 0 ? -number : number;
}

export const isPercent = (text) => bare(text).endsWith('%');

// Takes away what a computer adds to a number such as 0.1 + 0.2.
const clean = (number, digits = 12) => Number(number.toPrecision(digits));

const MOST_DECIMALS = 12;
const decimalsOf = (number) =>
  clean(number).toFixed(MOST_DECIMALS).replace(/0+$/, '').split('.')[1].length;

// With commas, and at most this many decimals. A number that would become 0 keeps
// its first two digits.
function write(number, decimals = MOST_DECIMALS) {
  const exact = clean(number, MOST_DIGITS);
  const isTiny = exact !== 0 && Math.abs(exact) < 0.5 / 10 ** decimals;
  return exact.toLocaleString(
    'en-US',
    isTiny
      ? { maximumSignificantDigits: 2 }
      : { maximumFractionDigits: decimals },
  );
}

// A number that somebody typed, never rounded.
export const typedWords = (text) =>
  isPercent(text) ? `${write(readValue(text) * 100)}%` : write(readValue(text));

// The same number, written as a percentage or not.
export const exactWords = (number, asPercent) =>
  asPercent ? `${write(number * 100)}%` : write(number);

// What the parts make, when that isn't exactly the whole: with 2 decimals, or as
// many as the typed numbers it stands beside, and at least 4 digits. It gets more
// when it would look the same as the whole.
export function madeWords(made, whole, { asPercent, typed }) {
  const times = asPercent ? 100 : 1;
  const [shown, other] = [clean(made * times), write(whole * times)];
  const forDigits =
    shown === 0 ? 0 : 3 - Math.floor(Math.log10(Math.abs(shown)));
  let decimals = Math.max(
    2,
    forDigits,
    ...[...typed, whole].map((number) => decimalsOf(number * times)),
  );
  while (write(shown, decimals) === other && decimals < MOST_DECIMALS)
    decimals += 1;
  return `${write(shown, decimals)}${asPercent ? '%' : ''}`;
}

// How far the parts are off, in percent of the whole, with 1 decimal.
// { percent, words }, where percent is 0 only when they fit exactly.
export function howFarOff(whole, made) {
  const difference = clean(Math.abs(clean(whole) - clean(made)));
  if (difference <= 1e-11 * Math.abs(whole)) return { percent: 0, words: '' };
  const exact = whole === 0 ? 100 : (difference / Math.abs(whole)) * 100;
  if (exact < 0.1) return { percent: exact, words: 'less than 0.1%' };
  const percent = Math.round(clean(exact) * 10) / 10;
  return { percent, words: `${write(percent, 1)}%` };
}

// Adding and taking away can leave something very small where there should be 0.
export function addUp(numbers) {
  const total = numbers.reduce((a, b) => a + b);
  const largest = Math.max(...numbers.map(Math.abs));
  return Math.abs(total) <= 1e-13 * largest ? 0 : total;
}

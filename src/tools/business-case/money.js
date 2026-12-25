// What a plan costs and brings, month by month: R7 to R11 in
// specs/business-case.md.
import { toMarkdownTable } from '../../lib/sheet/out.js';

export const GUESSES = ['low', 'likely', 'high'];
const MOST_SHOWN = 5;

// Whole cents, so that adding up a hundred of them stays exact.
const toCents = (number) => Math.round(number * 100);

// Commas may only stand before each group of three: 18,000 and not 18,00.
export const withoutCommas = (text) =>
  /^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(text)
    ? text.replaceAll(',', '')
    : text;

export function readAmount(text) {
  const digits = withoutCommas(text.trim());
  return /^\d{1,9}(\.\d{1,2})?$/.test(digits) ? Number(digits) : null;
}

export const monthsAhead = ({ years }) => Number(years) * 12;

export function readMonths(plan) {
  const digits = plan.months.trim();
  return /^\d{1,3}$/.test(digits) && Number(digits) < monthsAhead(plan)
    ? Number(digits)
    : null;
}

const isInOrder = ({ low, likely, high }) => low <= likely && likely <= high;

// The amounts as numbers, or null when one is missing, not right or not in order.
function readAmounts(amounts) {
  const read = amounts.map((amount) => ({
    ...amount,
    ...Object.fromEntries(
      GUESSES.map((guess) => [guess, readAmount(amount[guess])]),
    ),
  }));
  const isRight = (amount) =>
    GUESSES.every((guess) => amount[guess] !== null) && isInOrder(amount);
  return read.length > 0 && read.every(isRight) ? read : null;
}

// What an amount is each month, times 12, so that a twelfth of a year is exact.
const eachMonth = (cents, when) => (when === 'month' ? cents * 12 : cents);

// One case. valueOf(amount): which of its numbers counts. All in cents times 12.
function workOut(amounts, months, last, valueOf) {
  let start = 0; // Before month 1.
  let first = 0; // In the first month in which it works.
  let monthly = 0; // From then on.
  let nothing = 0; // What doing nothing costs, all the way.
  for (const amount of amounts) {
    const { kind, when } = amount;
    const cents = toCents(valueOf(amount));
    const isOnce = when === 'once';
    const value = isOnce ? cents * 12 : eachMonth(cents, when);
    if (kind === 'cost' && isOnce) start -= value;
    else if (isOnce) first += value;
    else monthly += kind === 'cost' ? -value : value;
    if (kind === 'nothing') nothing -= isOnce ? value : value * last;
  }
  const difference = start + first + monthly * (last - months);
  return {
    doing: nothing + difference,
    nothing,
    difference,
    paysAfter: paysAfter({ start, first, monthly }, months, last),
  };
}

// After how many months the difference is zero or more, and stays so. 0 is at
// once, and null is never.
function paysAfter({ start, first, monthly }, months, last) {
  const soFar = (month) =>
    month <= months ? start : start + first + monthly * (month - months);
  if (soFar(last) < 0) return null;
  let month = last;
  while (month > 0 && soFar(month - 1) >= 0) month -= 1;
  return month;
}

const toMoney = (value) => {
  // Halves go away from zero, so a cost of 10.50 shows as much as a benefit.
  const whole = Math.round(Math.abs(value) / 1200);
  return whole === 0 ? 0 : Math.sign(value) * whole;
};

// Which number counts in the worst, the likely and the best case.
const CASES = [
  ['Worst', ({ kind, low, high }) => (kind === 'cost' ? high : low)],
  ['Likely', ({ likely }) => likely],
  ['Best', ({ kind, low, high }) => (kind === 'cost' ? low : high)],
];

// R10. Null when a number is missing or not right.
export function resultOf(plan) {
  const months = readMonths(plan);
  const amounts = readAmounts(plan.amounts);
  if (months === null || !amounts) return null;
  const last = monthsAhead(plan);
  return CASES.map(([name, valueOf]) => {
    const worked = workOut(amounts, months, last, valueOf);
    return {
      name,
      doing: toMoney(worked.doing),
      nothing: toMoney(worked.nothing),
      difference: toMoney(worked.difference),
      paysAfter: worked.paysAfter,
    };
  });
}

// What the likely difference becomes when one amount is low or high.
function allGuesses(plan) {
  const months = readMonths(plan);
  const amounts = readAmounts(plan.amounts);
  if (months === null || !amounts) return [];
  const last = monthsAhead(plan);
  const withOne = (id, guess) =>
    workOut(amounts, months, last, (amount) =>
      amount.id === id ? amount[guess] : amount.likely,
    ).difference;
  return amounts
    .filter(({ low, high }) => low !== high)
    .map(({ id, name }) => {
      const [low, high] = [withOne(id, 'low'), withOne(id, 'high')];
      return {
        id,
        name: name.trim() || 'No name yet',
        low: toMoney(low),
        high: toMoney(high),
        between: toMoney(Math.abs(high - low)),
        exact: Math.abs(high - low),
        decides: low < 0 !== high < 0,
      };
    })
    .sort((a, b) => b.exact - a.exact)
    .map(({ id, name, low, high, between, decides }) => ({
      id,
      name,
      low,
      high,
      between,
      decides,
    }));
}

// R11. The ones that change it most.
export const guessesOf = (plan) => allGuesses(plan).slice(0, MOST_SHOWN);

// Which one to look into. A guess that decides comes before one that only
// changes more.
export function whereToLook(plan) {
  const guesses = allGuesses(plan);
  if (guesses.length === 0) return '';
  const deciding = guesses
    .filter(({ decides }) => decides)
    .map(({ name }) => `"${name}"`);
  if (deciding.length === 0) {
    return `Look into "${guesses[0].name}" first. It changes the answer most.`;
  }
  if (deciding.length === 1) {
    return `${deciding[0]} alone decides if this pays back. Look into that one first.`;
  }
  return `Each of these can decide if this pays back: ${deciding.join(', ')}. Look into those first.`;
}

const count = (number) => number.toLocaleString('en-US');

export const yearsWords = (years) =>
  `${years} ${Number(years) === 1 ? 'year' : 'years'}`;

export function paysWords(paysAfter, years) {
  if (paysAfter === null) return `Not in ${yearsWords(years)}`;
  if (paysAfter === 0) return 'Right away';
  return `${paysAfter} ${paysAfter === 1 ? 'month' : 'months'}`;
}

export const COLUMNS = [
  'Case',
  'If you do it',
  'If you do nothing',
  'Difference',
  'Pays back after',
];

// The table in words.
export const resultInWords = (result, { years }) =>
  result.map(({ name, doing, nothing, difference, paysAfter }) => [
    name,
    count(doing),
    count(nothing),
    count(difference),
    paysWords(paysAfter, years),
  ]);

// What "Copy table" copies.
export const toTable = (plan) =>
  // Only numbers and words of our own, so a minus starts no list.
  toMarkdownTable(COLUMNS, resultInWords(resultOf(plan), plan)).replaceAll(
    '\\-',
    '-',
  );

export const GUESS_COLUMNS = [
  'Amount',
  'If it is low',
  'If it is high',
  'Difference',
];

export const guessesInWords = (guesses) =>
  guesses.map(({ name, low, high, between }) => [
    name,
    count(low),
    count(high),
    count(between),
  ]);

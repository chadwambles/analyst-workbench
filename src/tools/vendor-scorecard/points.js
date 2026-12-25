// R8, R9 and R11 in specs/vendor-scorecard.md: products, points and places.
import { isFilled } from '../../lib/sheet/work.js';

export const NUMBERS = [1, 2, 3, 4];
const CLOSE = 5;
const BEST = 3;
const COUNTS = { must: 3, high: 3, medium: 2, low: 1 };

// Those with a name: [{ number, name }].
export const productsOf = (card) =>
  NUMBERS.filter((number) => isFilled(card[`product${number}`])).map(
    (number) => ({ number, name: card[`product${number}`].trim() }),
  );

// Those with a column in the table: with a name, or with something filled in.
export const shownProducts = (card) =>
  NUMBERS.filter(
    (number) =>
      isFilled(card[`product${number}`]) ||
      card.needs.some(
        (need) =>
          need[`score${number}`] !== '' || isFilled(need[`proof${number}`]),
      ),
  ).map((number) => ({
    number,
    name: card[`product${number}`].trim() || `Product ${number}`,
  }));

const fails = (need, { number }) =>
  need.weight === 'must' && Number(need[`score${number}`]) < 2;

// Compares without rounding: two totals are points out of the same most.
export function resultOf(card) {
  const products = productsOf(card);
  const counting = card.needs.filter(
    (need) =>
      need.weight !== '' &&
      products.every(({ number }) => need[`score${number}`] !== ''),
  );
  if (products.length < 2 || counting.length === 0) return null;
  const most = counting.reduce(
    (sum, { weight }) => sum + COUNTS[weight] * BEST,
    0,
  );
  const all = products.map((product) => {
    const points = counting.reduce(
      (sum, need) =>
        sum + COUNTS[need.weight] * Number(need[`score${product.number}`]),
      0,
    );
    return {
      ...product,
      points,
      total: Math.round((points * 100) / most),
      failed: counting
        .filter((need) => fails(need, product))
        .map(({ need }) => need.trim() || 'a need without text'),
    };
  });
  const ranked = all
    .filter(({ failed }) => failed.length === 0)
    .sort((a, b) => b.points - a.points)
    .map((one, _, list) => ({
      ...one,
      place: list.filter(({ points }) => points > one.points).length + 1,
    }));
  const [first, second] = ranked;
  return {
    rows: [...ranked, ...all.filter(({ failed }) => failed.length > 0)],
    ranked,
    isClose:
      second !== undefined &&
      (first.points - second.points) * 100 <= CLOSE * most,
    hasMusts: counting.some(({ weight }) => weight === 'must'),
    leftOut: card.needs.length - counting.length,
  };
}

// The line that says who comes first.
export function verdictOf({ ranked, isClose }) {
  const [first, second] = ranked;
  if (!first)
    return 'No product has every must-have. Look at more products, or ask if each must-have really is one.';
  if (!second) return `Only ${first.name} has every must-have.`;
  const apart = first.total - second.total;
  if (!isClose)
    return `${first.name} comes first, ${apart} ahead of ${second.name}.`;
  return `${first.name} and ${second.name} ${apart === 0 ? 'have the same total' : `are ${apart} apart`}. That is too close to call on points.`;
}

export function leftOutLine({ leftOut }) {
  if (leftOut === 0) return '';
  return leftOut === 1
    ? "1 need doesn't count yet, because something is missing."
    : `${leftOut} needs don't count yet, because something is missing.`;
}

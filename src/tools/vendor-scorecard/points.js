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

const mustHaves = ({ needs }) =>
  needs.filter(({ weight }) => weight === 'must');

// { rows, ranked, isClose, hasMusts, leftOut }, or null while there is nothing to
// compare. Each row: { number, name, total, failed, isOpen, place }.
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
  const musts = mustHaves(card);
  const all = products.map((product) => {
    const scoreOf = (need) => need[`score${product.number}`];
    const points = counting.reduce(
      (sum, need) => sum + COUNTS[need.weight] * Number(scoreOf(need)),
      0,
    );
    return {
      ...product,
      points,
      total: Math.round((points * 100) / most),
      // Also when another product has no score there yet.
      failed: musts
        .filter((need) => ['0', '1'].includes(scoreOf(need)))
        .map(({ need }) => need.trim() || 'a need without text'),
      isOpen: musts.some((need) => scoreOf(need) === ''),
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
    // By the totals as they show, so that the page never disagrees with itself.
    isClose: second !== undefined && first.total - second.total <= CLOSE,
    hasMusts: musts.length > 0,
    leftOut: card.needs.length - counting.length,
  };
}

export const tieLine = (first, second) =>
  first.total === second.total
    ? `${first.name} and ${second.name} both have ${first.total}. Points can't settle it.`
    : `${first.name} has ${first.total} and ${second.name} has ${second.total}. That is too close to call on points.`;

// The line that says who comes first.
export function verdictOf({ ranked, isClose }) {
  const [first, second] = ranked;
  if (!first)
    return 'No product has every must-have. Look at more products, or ask whether every must-have really is one.';
  if (!second)
    return first.isOpen
      ? `Only ${first.name} hasn't missed a must-have so far.`
      : `Only ${first.name} has every must-have.`;
  return isClose
    ? tieLine(first, second)
    : `${first.name} comes first, ${first.total - second.total} ahead of ${second.name}.`;
}

export function leftOutLine({ leftOut }) {
  if (leftOut === 0) return '';
  return leftOut === 1
    ? "1 need doesn't count yet. Say how much it matters, and score every product on it."
    : `${leftOut} needs don't count yet. Say how much each one matters, and score every product on it.`;
}

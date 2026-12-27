// What a test result says so far, read once for the callout, the result and the
// table. R8 to R12 in specs/test-result-reader.md.
import { isFilled } from '../../lib/sheet/work.js';
import { typedNumber } from '../../lib/typedNumber.js';
import { differenceOf, expectedSizes, isRightSize, rounded } from './stats.js';

const MOST = 1e9;
export const peopleOf = (text) => typedNumber(text, { min: 1, max: MOST });
export const plannedOf = (text) => typedNumber(text, { min: 0, max: MOST });
export const splitOf = (text) =>
  typedNumber(text, { min: 1, max: 99, decimals: 2 });
export const pointsOf = (text) =>
  typedNumber(text, { min: 0.01, max: 100, decimals: 2 });
// How many did it, or null. people: how many there were.
export const countIn = (text, people) =>
  people === null ? null : typedNumber(text, { min: 0, max: people });

export const mainOnes = ({ numbers }) =>
  numbers.length === 1 ? numbers : numbers.filter(({ main }) => main === 'yes');
export const mainOf = (result) => {
  const all = mainOnes(result);
  return all.length === 1 ? all[0] : undefined;
};

const FEWEST = 10;
// { shares, rounded, verdict, isFew } of a number, or null while it can't be worked out.
// verdict: 'better', 'worse' or 'close'.
export function readNumber(result, { what, oldCount, newCount, good }) {
  const [old, fresh] = [peopleOf(result.old), peopleOf(result.new)];
  const [a, b] = [countIn(oldCount, old), countIn(newCount, fresh)];
  if (!isFilled(what) || a === null || b === null) return null;
  const shares = differenceOf(a, old, b, fresh);
  const isUp = shares.from > 0;
  const isClose = !isUp && shares.to >= 0;
  return {
    counts: { old: a, new: b },
    shares,
    rounded: rounded(shares, pointsOf(result.matters)),
    verdict: isClose
      ? 'close'
      : isUp === (good !== 'fewer')
        ? 'better'
        : 'worse',
    isFew: [a, old - a, b, fresh - b].some((count) => count < FEWEST),
  };
}

// The sizes that the groups should have, when they don't. Otherwise null.
export function wrongSizes({ old, new: fresh, split }) {
  const [a, b, part] = [peopleOf(old), peopleOf(fresh), splitOf(split)];
  if (a === null || b === null || part === null) return null;
  return isRightSize(a, b, part) ? null : expectedSizes(a, b, part);
}

export function peopleIn(result) {
  const [old, fresh] = [peopleOf(result.old), peopleOf(result.new)];
  return old === null || fresh === null ? null : old + fresh;
}

const ENOUGH = 0.95;
// 'stopped', 'noPlan' or 'short', or null when the end is fine or not known yet.
export function earlyEnd(result) {
  if (result.looked === 'stopped') return 'stopped';
  const planned = plannedOf(result.planned);
  if (planned === 0) return 'noPlan';
  const people = peopleIn(result);
  if (planned === null || people === null) return null;
  return people < planned * ENOUGH ? 'short' : null;
}

const hasFewPeople = (result) => {
  const main = mainOf(result);
  return Boolean(main && readNumber(result, main)?.isFew);
};

// What can be flagged about the test: whether it is, and the field for a reason.
export const FLAGS = {
  size: { why: 'whySize', isFlagged: (result) => wrongSizes(result) !== null },
  few: { why: 'whyFew', isFlagged: hasFewPeople },
  end: { why: 'whyEnd', isFlagged: (result) => earlyEnd(result) !== null },
  picked: {
    why: 'whyPicked',
    isFlagged: ({ numbers, picked }) =>
      numbers.length > 1 && picked === 'after',
  },
};
export const isOpen = (result, flag) =>
  FLAGS[flag].isFlagged(result) && !isFilled(result[FLAGS[flag].why]);
export const openFlags = (result) =>
  Object.keys(FLAGS).filter((flag) => isOpen(result, flag));

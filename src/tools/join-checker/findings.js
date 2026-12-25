// What can go wrong with a join. Rules R9 to R12 and R14 in specs/join-checker.md.
import { isFilled } from '../../lib/sheet/work.js';
import { isAboutBoth, otherSide, readSum, undoesJoin } from './read.js';

const WORDS = { left: 'the first table', right: 'the second table' };
const LETTERS = { left: 'a', right: 'b' };
// A table that is joined to itself has its letter behind the name.
export function nameOf(join, side) {
  const name = join[side].trim();
  if (!name) return WORDS[side];
  const other = join[otherSide(side)].trim();
  const isSame = name.toLowerCase() === other.toLowerCase();
  return isSame ? `${name} (${LETTERS[side]})` : name;
}

const PARTS = { left: 'aEmpty', right: 'bEmpty' };
// The tables that lose rows with an empty link: 'left', 'right'.
export function sidesWithEmpty({ kind, links }) {
  const sides = kind === 'inner' ? ['left', 'right'] : ['left'];
  return sides.filter((side) =>
    links.some((link) => link[PARTS[side]] === 'yes'),
  );
}
// Where that is said first: { row, part }.
export function placeOfEmpty(join) {
  const part = PARTS[sidesWithEmpty(join)[0]];
  return { row: join.links.find((link) => link[part] === 'yes').id, part };
}

const TWICE = { left: 'leftTwice', right: 'rightTwice' };
// Whether the rows of a table can appear more than once after the join.
export const canRepeat = (join, side) => join[TWICE[otherSide(side)]] === 'yes';

function sumLine(join) {
  const sum = readSum(join);
  if (!sum || !canRepeat(join, sum.side)) return null;
  return `${join.sum.trim()} is added up once for each match, so the total is too high. Add up ${nameOf(join, otherSide(sum.side))} first, so there is one row for each link, and then join.`;
}
function filterLine(join) {
  if (!undoesJoin(join)) return null;
  // The part about the first table would do something else in ON.
  const what = isAboutBoth(join) ? 'only the part with b.' : 'it';
  return `The filter is in WHERE, so rows of ${nameOf(join, 'left')} without a match disappear. Put ${what} in ON to keep them.`;
}
const bothLine = (join) =>
  canRepeat(join, 'left') &&
  canRepeat(join, 'right') &&
  'The same link can appear more than once in both tables. Two rows that match three rows become six.';
function emptyLine(join) {
  const names = sidesWithEmpty(join).map((side) => nameOf(join, side));
  return (
    names.length > 0 &&
    `Rows of ${names.join(' and ')} with an empty link never match.`
  );
}

// [{ kind, line }], in the order of the statuses.
export const findingsOf = (join) =>
  [
    { kind: 'sum', line: sumLine(join) },
    { kind: 'filter', line: filterLine(join) },
    { kind: 'both', line: bothLine(join) },
    { kind: 'empty', line: emptyLine(join) },
  ].filter(({ line }) => line);

export const isKept = ({ keep }) => isFilled(keep);

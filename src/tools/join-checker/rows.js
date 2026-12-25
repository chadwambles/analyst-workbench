// R13 in specs/join-checker.md: what happens to the rows of both tables.
import { isFilled } from '../../lib/sheet/work.js';
import { canRepeat, nameOf } from './findings.js';
import { dropsRows, filterProblem, undoesJoin } from './read.js';

const FILTERED = 'Disappear, because of the filter';
const REPEAT = 'Repeat, once for each match';
const GONE = 'Disappear';

const canTell = ({ left, right, leftTwice, rightTwice }) =>
  isFilled(left) && isFilled(right) && leftTwice !== '' && rightTwice !== '';

// What happens to a row of the first table without a match.
function alone(join) {
  if (join.kind === 'inner') return GONE;
  if (undoesJoin(join)) return FILTERED;
  return `Stay, with nothing from ${nameOf(join, 'right')}`;
}

// What the filter does, or nothing. In ON, a left join keeps the rows anyway.
function filterRow(join) {
  if (!isFilled(join.filter) || filterProblem(join)) return null;
  return dropsRows(join)
    ? ["Rows that don't fit the filter", FILTERED]
    : ["Matches that don't fit the filter", "Don't count as a match"];
}

// [[which rows, what happens to them]].
export function rowsOf(join) {
  if (!canTell(join)) return [];
  const first = `Rows of ${nameOf(join, 'left')}`;
  const second = `Rows of ${nameOf(join, 'right')}`;
  return [
    [`${first} with one match`, 'Stay the same'],
    canRepeat(join, 'left') && [`${first} with more than one match`, REPEAT],
    [`${first} without a match`, alone(join)],
    join.links.some(({ aEmpty }) => aEmpty === 'yes') && [
      `${first} with an empty link`,
      alone(join),
    ],
    [`${second} without a match`, GONE],
    canRepeat(join, 'right') && [`${second} with more than one match`, REPEAT],
    filterRow(join),
  ].filter(Boolean);
}

// The same in one line, or ''.
export function summaryOf(join) {
  if (!canTell(join)) return '';
  const what = [
    canRepeat(join, 'left') && 'can repeat',
    (alone(join).startsWith(GONE) || dropsRows(join)) && 'can disappear',
  ].filter(Boolean);
  return `Rows of ${nameOf(join, 'left')} ${what.join(' and ') || 'stay the same: each one appears once'}.`;
}

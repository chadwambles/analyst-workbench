// R9 and R13 in specs/assumption-tester.md: which assumption to test first.
import { isFilled } from '../../lib/sheet/work.js';

const HARM = { stop: 3, change: 2, small: 1 };
const DOUBT = { guess: 3, told: 2, seen: 1, wrong: 1 };

function noNeed({ basis, harm }) {
  if (['seen', 'wrong'].includes(basis)) return basis;
  return harm === 'small' ? 'small' : null;
}

// Those that take part: [{ row, need }], with need as first, later, seen,
// wrong or small.
export function orderOf({ assumptions }) {
  const sorted = assumptions
    .filter(
      ({ assumption, basis, harm }) =>
        isFilled(assumption) && basis !== '' && harm !== '',
    )
    .map((row) => ({ row, points: HARM[row.harm] * DOUBT[row.basis] }))
    .sort((a, b) => b.points - a.points || HARM[b.row.harm] - HARM[a.row.harm]);
  const first = sorted.find(({ row }) => !noNeed(row));
  return sorted.map((one) => ({
    row: one.row,
    need: noNeed(one.row) ?? (one === first ? 'first' : 'later'),
  }));
}

export const firstOf = (idea) =>
  orderOf(idea).find(({ need }) => need === 'first')?.row;

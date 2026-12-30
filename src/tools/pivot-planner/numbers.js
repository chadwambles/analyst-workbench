// How the numbers of a result look. R10 in specs/pivot-planner.md.
import { roundedShare } from './pivot.js';

// A number as the page shows it.
export const showNumber = (number) =>
  number.toLocaleString(
    'en-US',
    Math.abs(number) < 1
      ? { maximumSignificantDigits: 3 }
      : { maximumFractionDigits: 2 },
  );
export const showShare = (share) => `${roundedShare(share).toFixed(1)}%`;

// How many decimals the numbers of a result have, up to 2. All of them get as many, so 3,387.00
// stands level with 3,954.75.
export function decimalsIn({ rows, totals, total }) {
  const decimals = (number) =>
    number === null ? 0 : (showNumber(number).split('.')[1]?.length ?? 0);
  const most = [
    total,
    ...totals,
    ...rows.flatMap((row) => [row.total, ...row.values]),
  ].reduce((all, number) => Math.max(all, decimals(number)), 0);
  // Those of rates, such as 0.117, as showNumber has them.
  const isSmall = Math.abs(total ?? 1) < 1;
  return Math.min(most, isSmall ? 3 : 2);
}
export const showCell = (number, item, decimals) => {
  if (number === null) return '';
  if (item.kind === 'share') return showShare(number);
  // One that would become 0.00 keeps its own digits.
  if (number !== 0 && Math.abs(number) < 0.1) return showNumber(number);
  return number.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

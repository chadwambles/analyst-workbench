// How much of a large result is on the page. 50 rows and 12 columns at first. A page with all
// of 100,000 rows would freeze, so more of it comes in portions.
import { MOST_COLUMNS, MOST_ROWS } from './found.js';

const CELLS = 10000;
const WIDEST = 100;

// times: how many times more was asked for.
export function shownOf({ rows, across }, times) {
  if (times === 0)
    return {
      rows: Math.min(rows.length, MOST_ROWS),
      columns: Math.min(across.length, MOST_COLUMNS),
    };
  const columns = Math.min(across.length, WIDEST * times);
  const fit = Math.floor((CELLS * times) / (columns + 2));
  return { rows: Math.min(rows.length, Math.max(fit, MOST_ROWS)), columns };
}
const count = (number) => number.toLocaleString('en-US');
const sizeOf = (rows, columns) =>
  `${count(rows)} ${columns > 0 ? `by ${count(columns)}` : 'rows'}`;
// What the button for more says, or null when all of it is there.
export function moreWords(result, times) {
  const isAll = ({ rows, columns }) =>
    rows === result.rows.length && columns === result.across.length;
  if (isAll(shownOf(result, times))) return null;
  const next = shownOf(result, times + 1);
  const all = sizeOf(result.rows.length, result.across.length);
  if (isAll(next)) return `Show everything, ${all}`;
  return `Show ${sizeOf(next.rows, next.columns)} of the ${all}`;
}

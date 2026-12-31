// Which fields each kind of question has, and which one is still missing. R8 in
// specs/pivot-planner.md.
import { isFilled } from '../../lib/sheet/work.js';

export const KINDS = {
  each: 'How much for each',
  time: 'How it changes over time',
  share: 'Which share',
  different: 'How many different ones',
};
export const MEASURES = {
  sum: 'Total',
  count: 'Count',
  average: 'Average',
  lowest: 'Lowest',
  highest: 'Highest',
};
export const STEPS = {
  day: 'Day',
  month: 'Month',
  quarter: 'Quarter',
  year: 'Year',
};

// What is counted: a measure, or 'different'. A share is one of a total or a count.
export function measureOf({ kind, measure }) {
  if (kind === 'different') return 'different';
  return kind === 'share' && measure !== 'count' ? 'sum' : measure;
}
export const isCount = (item) => measureOf(item) === 'count';
export const usesAmounts = (item) =>
  !['count', 'different'].includes(measureOf(item));
export const addsUp = (item) => ['sum', 'average'].includes(measureOf(item));
export const isOverTime = ({ kind }) => kind === 'time';
// The column in Rows, and the one in Columns or ''.
export const rowsBy = (item) => (isOverTime(item) ? item.date : item.by);
export const sideBySide = ({ kind, across }) =>
  ['each', 'time'].includes(kind) ? across : '';
export const hasFilter = ({ filter }) => isFilled(filter);

// A pivot table has a column in one place: rows, columns or filters. The part that was just
// chosen keeps it, and the other one is empty then.
export function apart(item, parts) {
  const next = { ...item, ...parts };
  const places = [isOverTime(next) ? 'date' : 'by', 'across', 'filter'];
  if (!next.kind) return next;
  for (const place of places)
    for (const other of places) {
      const isSame = isFilled(next[place]) && next[place] === next[other];
      if (place !== other && isSame) next[place in parts ? other : place] = '';
    }
  if (!isFilled(next.filter)) next.keepOnly = '';
  return next;
}

// The first field that the question needs and that is empty, or null.
export function missingIn(item) {
  if (!item.kind) return 'kind';
  if (!isCount(item) && !isFilled(item.value)) return 'value';
  if (isOverTime(item) && !isFilled(item.date)) return 'date';
  if (!isOverTime(item) && !isFilled(item.by)) return 'by';
  return hasFilter(item) && !isFilled(item.keepOnly) ? 'keepOnly' : null;
}

// Whether somebody has to say what the period in 1.234 is for.
export const isPeriodOpen = (item) =>
  missingIn(item) === null &&
  usesAmounts(item) &&
  item.columns.find(({ name }) => name === item.value)?.decimals === 'open';

// Whether somebody has to say what comes first. By year it makes no difference.
export const isOrderOpen = (item) =>
  isOverTime(item) &&
  isFilled(item.date) &&
  item.step !== 'year' &&
  item.columns.find(({ name }) => name === item.date)?.order === 'open' &&
  item.order === '';

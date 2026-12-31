// "Copy what was found", as text. R11 in specs/pivot-planner.md.
import {
  HAS_VALUES,
  LAST,
  manyValues,
  NO_VALUES,
  NOTHING,
  ROWS_GONE,
  textOf,
} from '../../lib/foundText.js';
import { isFilled } from '../../lib/sheet/work.js';
import {
  findingsFor,
  NOTHING_FOUND,
  valuesOf,
  wordsWithoutRows,
} from './found.js';
import { asSaid, foundIn, isOrderOpen, isPeriodOpen } from './logic.js';
import { hasFilter, missingIn, usesAmounts } from './question.js';
import { inWords } from './steps.js';

const ONLY_FILTER =
  'Your rows are gone. The copy has only the value in your question.';
const LAST_FILTER =
  "The rows weren't open any more, so this has only the value in the question.";
const NOT_SEEN =
  'Most of what this tool looks for can only be seen with the rows.';
const ARE = {
  numbers: 'These are',
  dates: 'These are',
  twice: 'More than once',
  code: 'The codes are',
};
// Their words have one in them.
const NAMES_ONE = ['numbers', 'dates', 'twice', 'code', 'space'];

// { text, line }. line says if the copy has values. table: what prepare gives, or null
// without the rows. findings: what findingsFor gives, when that is there already.
export function foundCopy(item, table, findings) {
  if (item.columns.length === 0 || missingIn(item)) return NOTHING;
  if (isOrderOpen(item) || isPeriodOpen(item)) return NOTHING;
  const all = foundIn(item);
  const isInQuestion = hasFilter(item) && isFilled(item.keepOnly);
  const hasValues =
    isInQuestion ||
    all.some(
      ({ finding, column }) =>
        NAMES_ONE.includes(finding) &&
        // Dates before 1900 are only counted.
        !findings?.some(
          (one) =>
            one.finding === finding &&
            one.column === column &&
            / before 1900\. /.test(one.words),
        ),
    );
  return {
    get text() {
      return textFor(item, table, { findings, all, isInQuestion });
    },
    line: table
      ? hasValues
        ? HAS_VALUES
        : NO_VALUES
      : isInQuestion
        ? ONLY_FILTER
        : ROWS_GONE,
  };
}
function textFor(item, table, { findings, all, isInQuestion }) {
  const own = table && asSaid(table, item);
  const now = own && (findings ?? findingsFor(own, item));
  const lines = all.map((keep) => {
    const words =
      now?.find(
        ({ finding, column }) =>
          finding === keep.finding && column === keep.column,
      )?.words ?? wordsWithoutRows(keep, item);
    const values = own ? valuesOf(own, item, keep) : [];
    // With only one, its sentence names it already.
    const isNamed =
      ['numbers', 'code'].includes(keep.finding) &&
      values.length === 1 &&
      words.includes(values[0]);
    const list =
      values.length > 0 && !isNamed
        ? ` ${ARE[keep.finding]}: ${manyValues(values)}`
        : '';
    return isFilled(keep.why)
      ? [`${words}${list}`, `That's fine because: ${keep.why}`]
      : `${words}${list}`;
  });
  // What somebody answered is a thing to look out for too.
  const said =
    usesAmounts(item) &&
    item.columns.find(({ name }) => name === item.value)?.decimals;
  const read = {
    comma: `The period in ${item.value} is read as the sign for thousands, so 1.234 is more than 1 thousand. Nothing in the column proves it.`,
    period: `The period in ${item.value} is read as the sign for decimals, so 1.234 is a little more than 1. Nothing in the column proves it.`,
  }[said];
  const none = table ? (all.length === 0 ? [NOTHING_FOUND] : []) : [NOT_SEEN];
  return textOf({
    title: item.title,
    findings: [inWords(item), ...(read ? [read] : []), ...lines, ...none],
    last: table ? '' : isInQuestion ? LAST_FILTER : LAST,
  });
}
export const foundText = (item, table) => foundCopy(item, table).text;

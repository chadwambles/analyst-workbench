// "Copy what was found", as text. R10 in specs/column-fixer.md.
import {
  manyValues,
  NOTHING,
  shortValue,
  textOf,
} from '../../lib/foundText.js';
import { REASONS } from './clean.js';
import { readDate } from './dates.js';
import { needsValues, openQuestion, yearAsked } from './logic.js';
import { tidy } from './read.js';
import {
  bothMarks,
  bothOrders,
  count,
  findsFor,
  howRead,
  PASTE_AGAIN,
} from './words.js';

const HAS_VALUES = 'The copy has values from your column.';
const NO_VALUES = 'The copy has no values from your column.';
const GONE = 'Your values are gone, so the copy has none of them.';
const LAST = "The values weren't there any more, so this has none of them.";

// "You said so" means nothing to who gets the email. What it was read as does.
const SAID = 'You said so.';
function saidOf(item) {
  if (item.kind !== 'date')
    return item.mark === 'comma'
      ? 'So 1.234 is more than 1 thousand.'
      : 'So 1.234 is a little more than 1.';
  if (yearAsked(item) > 0)
    return item.order === 'mdy'
      ? 'So a date such as 05-03-04 is May 3, 2004.'
      : `So a date such as 27-03-14 is ${item.order === 'ymd' ? 'March 14, 2027' : 'March 27, 2014'}.`;
  return `So a date such as 3/4/2027 is ${item.order === 'mdy' ? 'March 4' : 'April 3'}.`;
}
const CENTURY = {
  1900: 'Years of two digits: up to 29 is in the 2000s, and the rest in the 1900s.',
  2000: 'Years of two digits: all are in the 2000s.',
};
const hasShortYears = ({ kind, forms }, found) =>
  kind === 'date' &&
  (found
    ? found.rows.some(
        ({ value, becomes }) =>
          becomes && readDate(tidy(value))?.year?.length === 2,
      )
    : /\.2\./.test(forms));
// What is left, by reason, the most first.
function leftIn(rows) {
  const groups = Map.groupBy(
    rows.filter(({ reason }) => REASONS[reason]),
    ({ reason }) => REASONS[reason],
  );
  return [...groups]
    .toSorted(([, one], [, two]) => two.length - one.length)
    .map(
      ([name, own]) =>
        `${name}, ${count(own.length)}: ${manyValues(own, ({ line, value }) => `line ${count(line)}, ${shortValue(value)}`)}`,
    );
}

// { text, line }. line says if the copy has values. found: what cleaned gives, or null
// without the values. The text is a lot of work, so it is only made when it is asked for.
export function foundCopy(item, found) {
  if (item.kind === '' || Number(item.total) === 0) return NOTHING;
  if (openQuestion(item) || needsValues(item)) return NOTHING;
  const hasValues =
    found &&
    (found.orderProof ||
      found.markProof ||
      found.isMixed ||
      found.isMixedMark ||
      found.finds.includes('year-front') ||
      found.counts.left > 0);
  return {
    get text() {
      return textFor(item, found);
    },
    line: !found ? GONE : hasValues ? HAS_VALUES : NO_VALUES,
  };
}
function textFor(item, found) {
  const { value, line, words } = howRead(item, found, 0, false);
  // Without the values, the page asks for them in this place.
  const read = value
    ? [`The value ${shortValue(value)} on line ${count(line)} ${words}`]
    : words === PASTE_AGAIN
      ? []
      : [
          words.replace(
            SAID,
            () => `${saidOf(item)} Nothing in the column proves it.`,
          ),
        ];
  const both = found?.isMixed
    ? bothOrders(found.rows)
    : found?.isMixedMark
      ? bothMarks(found.rows)
      : '';
  const [total, clean, left] = [item.total, item.clean, item.left].map(Number);
  const findings = [
    ...read,
    ...(hasShortYears(item, found) && CENTURY[item.years]
      ? [CENTURY[item.years]]
      : []),
    `${count(total)} ${total === 1 ? 'value' : 'values'}, ${count(clean)} clean, ${count(left)} left.`,
    ...(both ? [both] : []),
    ...(found ? findsFor(found).map((one) => one.words) : []),
    ...(found
      ? leftIn(found.rows)
      : item.reasons.map(
          ({ reason, count: many }) => `${reason}, ${count(Number(many))}`,
        )),
  ];
  return textOf({
    title: item.title,
    findings,
    reason: ['Leave them because', item.keep],
    last: found ? '' : LAST,
  });
}
export const foundText = (item, found) => foundCopy(item, found).text;

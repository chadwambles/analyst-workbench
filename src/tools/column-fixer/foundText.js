// "Copy what was found", as text. R10 in specs/column-fixer.md.
import {
  manyValues,
  NOTHING,
  shortValue,
  textOf,
} from '../../lib/foundText.js';
import { REASONS } from './clean.js';
import { needsValues, openQuestion } from './logic.js';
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
      : [words];
  const both = found?.isMixed
    ? bothOrders(found.rows)
    : found?.isMixedMark
      ? bothMarks(found.rows)
      : '';
  const [total, clean, left] = [item.total, item.clean, item.left].map(Number);
  const findings = [
    ...read,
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

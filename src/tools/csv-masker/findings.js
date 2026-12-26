// R12 in specs/csv-masker.md: the check in words. None of them has a value in it.
import { isOutOfDate, numberOf } from './mask.js';
import { isLessExact } from './sheet.js';

const inWords = (count) => count.toLocaleString('en-US');
const rows = (count) => `${inWords(count)} ${count === 1 ? 'row' : 'rows'}`;
const MOST_NAMED = 20;
const list = (names) =>
  names.length > MOST_NAMED
    ? `${names.slice(0, MOST_NAMED).join(', ')} and ${names.length - MOST_NAMED} more`
    : names.join(', ');

function aboutUnique({ unique, file, columns }) {
  const shown = columns.filter(({ alone }) => numberOf(alone) !== null);
  if (shown.length === 0) {
    return 'Every column is masked or removed, so no row stands out by its values.';
  }
  const count = numberOf(unique);
  if (count === 0) {
    return 'No row stands out. Every mix of kept values appears at least twice.';
  }
  const [all] = file.match(/^[\d,]+ rows?/) ?? [];
  const of = all ? ` of ${all}` : count === 1 ? ' row' : ' rows';
  const names = list(shown.map(({ name }) => name.trim()));
  return `${inWords(count)}${of} ${count === 1 ? 'has' : 'have'} a mix of values that no other row has: ${names}.`;
}

// names: the headings of the file that is open, or []. Null without a check that
// still fits the choices.
export function linesOf(plan, names) {
  if (isOutOfDate(plan)) return null;
  const { columns } = plan;
  const notInFile = columns
    .map(({ name }) => name.trim())
    .filter((name) => !names.includes(name));
  return [
    aboutUnique(plan),
    ...columns
      .filter(
        ({ use, hidden }) =>
          use !== 'mask' && use !== 'remove' && numberOf(hidden) > 0,
      )
      .map(
        ({ name, hidden }) =>
          `${name.trim()}: ${rows(numberOf(hidden))} still ${numberOf(hidden) === 1 ? 'shows' : 'show'} a value that you hide in another column.`,
      ),
    ...columns
      .filter(({ alone }) => numberOf(alone) > 0)
      .map(
        ({ name, alone }) =>
          `${name.trim()}: ${rows(numberOf(alone))} ${numberOf(alone) === 1 ? 'has' : 'have'} a value that no other row has.`,
      ),
    ...columns
      .filter(({ use, unread }) => isLessExact(use) && numberOf(unread) > 0)
      .map(
        ({ name, unread }) =>
          `In ${name.trim()}, ${inWords(numberOf(unread))} ${numberOf(unread) === 1 ? 'value' : 'values'} couldn't be read, so the copy says "(hidden)" instead.`,
      ),
    ...(names.length > 0 && notInFile.length > 0
      ? [`Not in this file: ${list(notInFile)}.`]
      : []),
  ];
}

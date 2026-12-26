// R8 in specs/category-cleaner.md: the different values of a column, and what the
// page says about them.
import { cutText } from '../../lib/cutText.js';
import { isFilled, newRow } from '../../lib/sheet/work.js';
import { isPlainName } from '../../lib/sqlNames.js';
import { typedNumber } from '../../lib/typedNumber.js';
import { shape as sheet } from './sheet.js';

const { limit: MOST, parts } = sheet.tables.spellings;
const LONGEST = parts.spelling.limit;
const LONGEST_NAME = 190;
const LONGEST_IN_LINE = 60;

// The values of a pasted column, or null when it is more than one. A spreadsheet
// puts quotes around a cell with a line break in it.
export function valuesOf(text) {
  const rows = text
    .trimEnd()
    .replace(/\r\n?/g, '\n')
    .replace(
      /(?<=^|\n)"((?:[^"\n]|"")*\n(?:[^"]|"")*)"(?=\n|$)/g,
      (all, cell) => cell.replaceAll('""', '"').replaceAll('\n', ' '),
    )
    .split('\n')
    .map((line) => line.split('\t'));
  if (rows.some((cells) => cells.slice(1).some(isFilled))) return null;
  return rows.map(([cell]) => cell);
}

// { spellings: [{ spelling, count }], rows, different, empty, long }
export function countValues(values) {
  const counts = new Map();
  let [empty, long] = [0, 0];
  for (const value of values) {
    const text = value.replace(/\r\n?|\n/g, ' ').trim();
    if (text === '') empty += 1;
    else if (text.length > LONGEST) long += 1;
    else counts.set(text, (counts.get(text) ?? 0) + 1);
  }
  return {
    spellings: [...counts]
      .map(([spelling, count]) => ({ spelling, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, MOST),
    rows: values.length,
    different: counts.size,
    empty,
    long,
  };
}

const many = (count, one, more) =>
  `${count.toLocaleString('en-US')} ${count === 1 ? one : more}`;

const short = (name) =>
  name.length > LONGEST_IN_LINE ? `${cutText(name, LONGEST_IN_LINE)}...` : name;

function readWords(source, { spellings, rows, different, empty, long }) {
  const from = source
    ? `Read from ${short(source.file)}, column ${short(source.heading)}`
    : 'Pasted';
  return [
    `${from}: ${many(rows, 'row', 'rows')}, ${many(spellings.length, 'spelling', 'spellings')}.`,
    empty > 0 &&
      `${many(empty, 'empty cell was', 'empty cells were')} left out.`,
    long > 0 &&
      `${many(long, 'value', 'values')} over ${LONGEST} characters ${long === 1 ? 'was' : 'were'} left out.`,
    different > spellings.length &&
      `Only the ${MOST} most common of ${many(different, 'spelling', 'spellings')} are here. If this column isn't a list of categories, choose another one in a new cleanup.`,
  ]
    .filter(Boolean)
    .join(' ');
}

const asName = (heading) =>
  isPlainName(heading) ? heading : `"${heading.replaceAll('"', '""')}"`;

// source: { file, heading, hasHeading }, or null for pasted values. hasHeading:
// false when the page made up the heading.
export function withColumn(cleanup, source, values, makeId) {
  const counted = countValues(values);
  const { heading: words = '', hasHeading = true } = source ?? {};
  const heading = hasHeading ? words.trim() : '';
  const isNew = cleanup.title === sheet.untitled && heading !== '';
  const hasName = heading !== '' && heading.length <= LONGEST_NAME;
  return {
    ...cleanup,
    title: isNew ? cutText(heading, 80).trim() : cleanup.title,
    column: hasName ? asName(heading) : cleanup.column,
    file: readWords(source, counted),
    spellings: [
      ...cleanup.spellings,
      ...counted.spellings.map(({ spelling, count }) =>
        newRow(sheet, 'spellings', makeId(), { spelling, count: `${count}` }),
      ),
    ],
  };
}

// How often a spelling is there, or null without a good number.
export const countOf = ({ count }) =>
  typedNumber(count, { min: 0, max: 999_999_999 });
export const nameOf = ({ group }) => group.trim();
export const hasGroup = (row) => isFilled(row.group);
// The most common ones first.
export const byCount = (rows) =>
  rows.toSorted((a, b) => (countOf(b) ?? 0) - (countOf(a) ?? 0));
export const withCount = (row) => {
  const count = countOf(row);
  const words = row.spelling.trim();
  return count === null ? words : `${words} (${count.toLocaleString('en-US')})`;
};

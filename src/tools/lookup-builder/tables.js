// Reading the two tables that a visitor pastes. R7 in specs/lookup-builder.md. Their rows
// stay in the page, and are never saved.
import { cutText } from '../../lib/cutText.js';
import { looksLikeData } from '../../lib/columnNames.js';
import { readCells } from '../../lib/import.js';
import { rowsOf } from '../../lib/readCsv.js';
import { readValue } from '../../lib/readValue.js';
import { isFilled } from '../../lib/sheet/work.js';
import { letterOf } from './columns.js';

export const MOST_ROWS = { first: 1000, second: 5000 };
export const MOST_COLUMNS = 20;
export const NAME = 80;
const MOST_CHARACTERS = 1024 * 1024;
const WHOLE = {
  first: 'The table that gets the formula',
  second: 'The table to look in',
};

const number = (count) => count.toLocaleString('en-US');

// The names of the columns, each on one line, of at most 80 characters and different.
export function namesFor(headings) {
  const names = [];
  for (const [index, heading] of headings.entries()) {
    const words = heading.trim().replace(/\s*[\r\n]+\s*/g, ' ');
    // Cut right behind a word, a space would be left.
    const first = cutText(words || `Column ${letterOf(index)}`, NAME).trimEnd();
    let name = first;
    for (let times = 2; names.includes(name); times += 1) {
      const behind = ` (${times})`;
      name = cutText(first, NAME - behind.length) + behind;
    }
    names.push(name);
  }
  return names;
}

// The rows of a text, each a list of cells, or null when a quote has no end. Rows copied
// from a sheet have tabs. In anything else, the sign that is in the headings most counts.
function cellsOf(text) {
  if (text.includes('\t')) return readCells(text).map(({ cells }) => cells);
  const [headings] = text.trimStart().split('\n');
  const times = (sign) => headings.split(sign).length;
  const [separator] = [',', ';', '|'].toSorted(
    (one, other) => times(other) - times(one),
  );
  // One column copied from a sheet can have commas in its values.
  const rows = [...rowsOf(text, times(separator) > 1 ? separator : '\t')];
  return rows.some(({ isUnclosed }) => isUnclosed)
    ? null
    : rows.map(({ cells }) => cells);
}

const sizeOf = (table) =>
  table === null
    ? 0
    : [table.columns, ...table.rows].reduce(
        (sum, cells) => sum + cells.join(' ').length + 1,
        0,
      );

// which: 'first' or 'second'. other: the other table, for the limit of both together.
// Gives { problem }, or { columns, rows }. An empty row in between stays, because the
// formula counts it too.
export function readTable(pasted, which, other = null) {
  const text = pasted.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!isFilled(text)) return { problem: 'There is nothing to read here.' };
  if (text.length + sizeOf(other) > MOST_CHARACTERS)
    return { problem: 'Both tables together can be 1 MB. Nothing was read.' };
  const all = cellsOf(text);
  if (all === null)
    return {
      problem:
        "A quote in it has no end, so the rest can't be read. Copy the rows from the sheet itself. Nothing was read.",
    };
  const start = all.findIndex((cells) => cells.some(isFilled));
  const end = all.findLastIndex((cells) => cells.some(isFilled));
  const [headings, ...rows] = all.slice(start, end + 1);
  if (rows.length === 0)
    return {
      problem:
        'That is only one row. Copy the headings and the rows under them.',
    };
  const most = MOST_ROWS[which];
  if (rows.length > most)
    return {
      problem: `That is ${number(rows.length)} rows. ${WHOLE[which]} can have ${number(most)}. Nothing was read.`,
    };
  const width = [headings, ...rows].reduce(
    (widest, cells) => Math.max(widest, cells.findLastIndex(isFilled) + 1),
    0,
  );
  if (width > MOST_COLUMNS)
    return {
      problem: `That is ${width} columns. A table can have ${MOST_COLUMNS}. Nothing was read.`,
    };
  const wide = (cells) =>
    Array.from({ length: width }, (_, index) => cells[index] ?? '');
  return { columns: namesFor(wide(headings)), rows: rows.map(wide) };
}

// Whether the first row of a table is probably no row with headings. They are saved. A year
// or a week can be a heading, next to one in words.
const isNumber = (text) => readValue(text).kind === 'number';
const isYearOrWeek = (text) =>
  /^(?:19|20)\d\d$/.test(text) || /^[1-9]$|^[1-4]\d$|^5[0-3]$/.test(text);
// P-01 above P-02, or an account number above another: letters and digits in the same places
// as in the row under it.
const shapeOf = (text) =>
  /\d/.test(text) && /\p{L}/u.test(text)
    ? text.trim().replace(/\p{L}/gu, 'a').replace(/\d/g, '9')
    : null;
const isLikeNext = (name, index, rows) => {
  const next = rows.find((cells) => isFilled(cells[index] ?? ''));
  const shape = shapeOf(name);
  return shape !== null && next !== undefined && shape === shapeOf(next[index]);
};
export const hasNoHeadings = ({ columns, rows = [] }) =>
  columns.some((name, index) => isLikeNext(name, index, rows)) ||
  looksLikeData({ headings: columns }) ||
  columns.every(isNumber) ||
  columns.some((name) => isNumber(name) && !isYearOrWeek(name));

// Reads a CSV file of any kind: which separator it has, which rows are above its
// headings, and what is in its cells. In steps, so that the page stays usable.
// The tools that read a visitor's file share it. Import has a reader of its own.
import { isFilled } from './sheet/work.js';

export const MOST_BYTES = 10 * 1024 * 1024;
export const MOST_ROWS = 100000;
export const MOST_COLUMNS = 100;
// The page gets a turn after about this many cells.
export const STEP = 5000;
// When two give as many, the comma is the one that is in a text as well.
const SEPARATORS = ['\t', ';', '|', ','];
// This many rows tell how the file is made.
const FIRST = 10;

// The start of a PDF, a web page or JSON.
const OTHER_FILE =
  /^\uFEFF?\s*(?:%PDF|<!doctype|<html|<\?xml|\{\s*"|\[\s*[[{])/i;

export const PROBLEMS = {
  large: 'This file is over 10 MB. Nothing was read.',
  notText:
    'This is not a CSV file. In a spreadsheet, choose Save as, and then CSV.',
  noRows: 'This file has no rows under its headings.',
  rows: 'This file has more than 100,000 rows. Nothing was kept.',
  columns: 'This file has more than 100 columns. Nothing was kept.',
  failed: 'This file could not be read.',
};

const unclosedIn = (number) =>
  `A quote in row ${number} has no end, so the rest of the file can't be read. Fix that row, and open the file again. Nothing was read.`;

// The rows of the file, one by one: { cells, isUnclosed }. isUnclosed: a quote
// that starts in this row has no end.
export function* rowsOf(text, separator) {
  let at = 0;
  while (at < text.length) {
    const cells = [];
    let isUnclosed = false;
    let isOpen = true;
    while (isOpen) {
      let cell = '';
      // Some programs write a space between the comma and the quote.
      let quote = at;
      while (text[quote] === ' ') quote += 1;
      if (text[quote] === '"') {
        at = quote + 1;
        for (;;) {
          const end = text.indexOf('"', at);
          if (end === -1) {
            cell += text.slice(at);
            at = text.length;
            isUnclosed = true;
            break;
          }
          cell += text.slice(at, end);
          at = end + 1;
          if (text[at] !== '"') break;
          cell += '"';
          at += 1;
        }
      }
      let end = at;
      while (
        end < text.length &&
        text[end] !== separator &&
        text[end] !== '\n'
      ) {
        end += 1;
      }
      cells.push(cell + text.slice(at, end));
      isOpen = text[end] === separator;
      at = end + 1;
      // A separator at the very end of the file has an empty cell after it.
      if (isOpen && at >= text.length) {
        cells.push('');
        isOpen = false;
      }
    }
    yield { cells, isUnclosed };
  }
}

// How many cells the first rows have with a separator: the one in the middle, and
// the most. A title, or a comma in a text, would count too much with the most alone.
function cellsWith(text, separator) {
  const counts = [];
  for (const { cells } of rowsOf(text, separator)) {
    if (cells.some(isFilled)) counts.push(cells.length);
    if (counts.length === FIRST) break;
  }
  counts.sort((a, b) => a - b);
  return {
    separator,
    middle: counts[Math.floor(counts.length / 2)],
    most: counts.at(-1),
    least: counts[0],
  };
}

function separatorOf(text) {
  const all = SEPARATORS.map((one) => cellsWith(text, one));
  // Cells copied from a sheet have a tab in every row, and as many. The commas are those of
  // amounts then, such as 1,234,567.
  const [tab] = all;
  if (tab.least > 1 && tab.least === tab.most) return tab.separator;
  return all.reduce((best, one) =>
    one.middle > best.middle ||
    (one.middle === best.middle && one.most > best.most)
      ? one
      : best,
  ).separator;
}

// How many rows are above the headings, such as a title: those with one filled
// cell, when most of the first rows have more.
function rowsAbove(text, separator) {
  const filled = [];
  let above = 0;
  for (const { cells } of rowsOf(text, separator)) {
    const times = cells.filter(isFilled).length;
    if (times > 0) filled.push(times);
    if (filled.length === FIRST) break;
  }
  const middle = filled.toSorted((a, b) => a - b)[
    Math.floor(filled.length / 2)
  ];
  while (middle > 1 && filled[above] === 1) above += 1;
  return above;
}

// What to know before the first row: { problem }, or { text, separator, title,
// first }. title: how many rows are above the headings. first: the number of the
// last line before the text.
export function openCsv(file) {
  if (file.includes('\0') || OTHER_FILE.test(file.slice(0, 500))) {
    return { problem: PROBLEMS.notText };
  }
  const whole = file.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  // Excel writes and reads this line, to say what stands between the cells.
  const [said = '', named] = /^sep=(.)\n/i.exec(whole) ?? [];
  const text = whole.slice(said.length);
  const separator = named ?? separatorOf(text);
  return {
    text,
    separator,
    title: rowsAbove(text, separator),
    first: said ? 1 : 0,
  };
}

// The table in a file, for a tool that needs its rows: { problem }, or { headings,
// rows: [{ number, cells }], headingsNumber }. The numbers are those that a
// spreadsheet shows. Every row has a cell for each heading. Rows without
// anything in them are left out. Yields how many rows were read, now and then.
//
// keepsTitle: the first row with something in it is the first one, also when only one
// cell is filled. For a tool that asks the visitor about that row.
export function* tableInSteps(file, { keepsTitle = false } = {}) {
  const opened = openCsv(file);
  if (opened.problem) return opened;
  const { text, separator, first } = opened;
  const title = keepsTitle ? 0 : opened.title;
  let number = first;
  let above = 0;
  let work = 0;
  let headings = null;
  let headingsNumber = 0;
  let filled = [];
  const rows = [];
  for (const { cells, isUnclosed } of rowsOf(text, separator)) {
    number += 1;
    // The rest of the file would be in one cell.
    if (isUnclosed) return { problem: unclosedIn(number) };
    work += cells.length;
    if (work >= STEP) {
      work = 0;
      yield rows.length;
    }
    if (!cells.some(isFilled)) continue;
    if (!headings) {
      if (above < title) {
        above += 1;
        continue;
      }
      headings = cells;
      headingsNumber = number;
      filled = headings.map(isFilled);
      continue;
    }
    if (rows.length === MOST_ROWS) return { problem: PROBLEMS.rows };
    for (const [index, cell] of cells.entries()) {
      if (isFilled(cell)) filled[index] = true;
    }
    rows.push({ number, cells });
  }
  if (rows.length === 0) return { problem: PROBLEMS.noRows };
  const width = filled.lastIndexOf(true) + 1;
  if (width > MOST_COLUMNS) return { problem: PROBLEMS.columns };
  const wide = (cells) =>
    Array.from({ length: width }, (_, index) => cells[index] ?? '');
  return {
    headings: wide(headings).map((text) => text.trim()),
    rows: rows.map((row) => ({ ...row, cells: wide(row.cells) })),
    headingsNumber,
  };
}

// All steps at once, for the tests.
export function finish(steps) {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

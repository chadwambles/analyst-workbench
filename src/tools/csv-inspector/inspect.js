// Reads a CSV file and says what is odd in it: rules R7 to R9 in
// specs/csv-inspector.md. In steps, so that the page stays usable.
import {
  addCell,
  closeColumn,
  count,
  example,
  headingOf,
  newColumn,
} from './columns.js';
import { readValue } from './values.js';

export const MOST_BYTES = 10 * 1024 * 1024;
export const MOST_ROWS = 100000;
export const MOST_COLUMNS = 100;
// The page gets a turn after about this many cells.
const STEP = 5000;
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

// The rows of the file, one by one: { cells, isUnclosed }. isUnclosed: a quote
// that starts in this row has no end.
function* rowsOf(text, separator) {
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

const isFilled = (cell) => cell.trim() !== '';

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
  };
}

const separatorOf = (text) =>
  SEPARATORS.map((one) => cellsWith(text, one)).reduce((best, one) =>
    one.middle > best.middle ||
    (one.middle === best.middle && one.most > best.most)
      ? one
      : best,
  ).separator;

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

const plain = (text) => text.trim().toLowerCase();
const rowsWord = (number) =>
  `${count(number)} ${number === 1 ? 'row' : 'rows'}`;

function headingFindings(headings) {
  const kinds = headings.map((text) => readValue(text).kind);
  const numbers = kinds.filter((kind) => kind === 'number').length;
  if (!kinds.includes('date') && numbers * 2 < headings.length) return [];
  const first = headings.find((_, index) =>
    ['date', 'number'].includes(kinds[index]),
  );
  return [
    [
      `The first row looks like data, such as "${example(first)}".`,
      'What are the columns called?',
    ],
  ];
}

// What is odd about the headings, for the column at that place.
function nameFindings(headings, index) {
  if (!isFilled(headings[index])) {
    return [['It has no heading.', 'What is in it?']];
  }
  const same = headings.flatMap((text, place) =>
    plain(text) === plain(headings[index]) ? [place + 1] : [],
  );
  if (same.length < 2 || same[0] !== index + 1) return [];
  const last = same.length > 5 ? `${same.length - 4} more` : same.at(-1);
  const others = same.slice(0, same.length > 5 ? 4 : -1).join(', ');
  return [
    [
      `Columns ${others} and ${last} have the same heading.`,
      'What is the difference?',
    ],
  ];
}

function fileFindings(headings, above, unclosed, long, twice) {
  const found = [];
  if (above.times > 0) {
    found.push([
      `${rowsWord(above.times)} above the headings ${above.times === 1 ? 'was' : 'were'} left out, such as "${example(above.text)}".`,
      'Does it say something about the data?',
    ]);
  }
  found.push(...headingFindings(headings));
  if (unclosed) {
    found.push([
      `A double quote in row ${count(unclosed)} is never closed, so all that comes after it is in one cell.`,
      'Where should it end?',
    ]);
  }
  if (long.times > 0) {
    found.push([
      `${rowsWord(long.times)} ${long.times === 1 ? 'has' : 'have'} more cells than there are headings, such as row ${count(long.row)}.`,
      'Does a text with a comma miss its quotes?',
    ]);
  }
  if (twice.times > 0) {
    found.push([
      `${rowsWord(twice.times)} ${are(twice.times)} the same as an earlier one, such as rows ${count(twice.earlier)} and ${count(twice.row)}.`,
      'Are they real, or were they added twice?',
    ]);
  }
  return found;
}

const are = (number) => (number === 1 ? 'is' : 'are');

// Returns { problem } or { rows, columns, questions }. Yields how many rows were
// read, every now and then.
export function* inspectInSteps(file) {
  if (file.includes('\0') || OTHER_FILE.test(file.slice(0, 500))) {
    return { problem: PROBLEMS.notText };
  }
  const whole = file.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  // Excel writes and reads this line, to say what stands between the cells.
  const [said = '', named] = /^sep=(.)\n/i.exec(whole) ?? [];
  const text = whole.slice(said.length);
  const separator = named ?? separatorOf(text);
  const above = { times: 0 };
  const title = rowsAbove(text, separator);
  const lines = rowsOf(text, separator);
  let number = said ? 1 : 0;
  let rows = 0;
  let unclosed = 0;
  let work = 0;
  let headings = [];
  let columns = [];
  const known = new Map();
  const long = { times: 0 };
  const twice = { times: 0 };
  for (const { cells, isUnclosed } of lines) {
    number += 1;
    work += Math.max(cells.length, columns.length);
    if (work >= STEP) {
      work = 0;
      yield rows;
    }
    if (isUnclosed) unclosed = number;
    if (!cells.some(isFilled)) continue;
    if (columns.length === 0) {
      if (above.times < title) {
        above.times += 1;
        above.text ??= cells.find(isFilled);
        continue;
      }
      headings = cells;
      if (headings.filter(isFilled).length > MOST_COLUMNS) {
        return { problem: PROBLEMS.columns };
      }
      columns = headings.map(newColumn);
      continue;
    }
    rows += 1;
    if (rows > MOST_ROWS) return { problem: PROBLEMS.rows };
    if (cells.slice(headings.length).some(isFilled)) {
      long.times += 1;
      long.row ??= number;
    }
    for (const [index, column] of columns.entries()) {
      addCell(column, cells[index] ?? '', number);
    }
    // An empty cell at the end is the same as none.
    const row = JSON.stringify(
      cells
        .slice(0, cells.findLastIndex(isFilled) + 1)
        .map((cell) => cell.trim()),
    );
    if (known.has(row)) {
      twice.times += 1;
      twice.earlier ??= known.get(row);
      twice.row ??= number;
    } else known.set(row, number);
  }
  // Empty cells at the end of the headings, with nothing under them.
  let width = headings.length;
  while (
    width > 0 &&
    !isFilled(headings[width - 1]) &&
    columns[width - 1].values.size === 0
  ) {
    width -= 1;
  }
  if (width > MOST_COLUMNS) return { problem: PROBLEMS.columns };
  if (rows === 0) return { problem: PROBLEMS.noRows };

  const used = headings.slice(0, width);
  const questions = fileFindings(used, above, unclosed, long, twice).map(
    ([found, ask]) => ({
      about: 'The whole file',
      found,
      ask,
    }),
  );
  const closed = [];
  for (let index = 0; index < width; index += 1) {
    const name = headingOf(used[index], index);
    const { about, found } = closeColumn(columns[index], rows);
    closed.push({ name, ...about });
    for (const [words, ask] of [...nameFindings(used, index), ...found]) {
      questions.push({ about: name, found: words, ask });
    }
    yield rows;
  }
  return { rows, columns: closed, questions };
}

export function inspect(text) {
  const steps = inspectInSteps(text);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

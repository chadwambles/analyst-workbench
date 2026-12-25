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
import {
  finish,
  MOST_COLUMNS,
  MOST_ROWS,
  openCsv,
  PROBLEMS,
  rowsOf,
  STEP,
} from '../../lib/readCsv.js';
import { isFilled } from '../../lib/sheet/work.js';
import { readValue } from '../../lib/readValue.js';

export { MOST_BYTES, MOST_COLUMNS, MOST_ROWS } from '../../lib/readCsv.js';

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
      `A double quote in row ${count(unclosed)} is never closed, so everything after it is in one cell.`,
      'Where should it end?',
    ]);
  }
  if (long.times > 0) {
    found.push([
      `${rowsWord(long.times)} ${long.times === 1 ? 'has' : 'have'} more cells than there are headings, such as row ${count(long.row)}.`,
      'Is a value with a comma missing its quotes?',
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
  const opened = openCsv(file);
  if (opened.problem) return opened;
  const { text, separator, title, first } = opened;
  const above = { times: 0 };
  const lines = rowsOf(text, separator);
  let number = first;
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

export const inspect = (text) => finish(inspectInSteps(text));

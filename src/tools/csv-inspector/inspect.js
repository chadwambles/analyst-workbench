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
const STEP = 1000;

export const PROBLEMS = {
  large: 'This file is over 10 MB. Nothing was read.',
  notText:
    'This is not a CSV file. In a spreadsheet, choose Save as, and then CSV.',
  noRows: 'This file has no rows under its headings.',
  rows: 'This file has more than 100,000 rows. Nothing was kept.',
  columns: 'This file has more than 100 columns. Nothing was kept.',
  failed: 'This file could not be read.',
};

// The separator that comes most in the first row, outside quotes.
function separatorOf(text) {
  const times = { ',': 0, ';': 0, '\t': 0, '|': 0 };
  let isQuoted = false;
  for (const char of text) {
    if (char === '"') isQuoted = !isQuoted;
    else if (!isQuoted && char === '\n') break;
    else if (!isQuoted && char in times) times[char] += 1;
  }
  return Object.entries(times).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

// The rows of the file, one by one, as lists of cells.
function* rowsOf(text) {
  const separator = separatorOf(text);
  let at = 0;
  while (at < text.length) {
    const cells = [];
    let isOpen = true;
    while (isOpen) {
      let cell = '';
      if (text[at] === '"') {
        at += 1;
        for (;;) {
          const end = text.indexOf('"', at);
          if (end === -1) {
            cell += text.slice(at);
            at = text.length;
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
    yield cells;
  }
}

const isFilled = (cell) => cell.trim() !== '';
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
  return [
    [
      `Columns ${same.slice(0, -1).join(', ')} and ${same.at(-1)} have the same heading.`,
      'What is the difference?',
    ],
  ];
}

function fileFindings(headings, long, twice) {
  const found = headingFindings(headings);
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
  if (file.includes('\0')) return { problem: PROBLEMS.notText };
  const text = file.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = rowsOf(text);
  const { value: headings = [] } = lines.next();
  if (headings.filter(isFilled).length > MOST_COLUMNS) {
    return { problem: PROBLEMS.columns };
  }
  const columns = headings.map(newColumn);
  const known = new Map();
  const long = { times: 0 };
  const twice = { times: 0 };
  let number = 1;
  let rows = 0;
  for (const cells of lines) {
    number += 1;
    if (!cells.some(isFilled)) continue;
    rows += 1;
    if (rows > MOST_ROWS) return { problem: PROBLEMS.rows };
    if (cells.slice(headings.length).some(isFilled)) {
      long.times += 1;
      long.row ??= number;
    }
    for (const [index, column] of columns.entries()) {
      addCell(column, cells[index] ?? '', number);
    }
    const whole = JSON.stringify(cells.map((cell) => cell.trim()));
    if (known.has(whole)) {
      twice.times += 1;
      twice.earlier ??= known.get(whole);
      twice.row ??= number;
    } else known.set(whole, number);
    if (rows % STEP === 0) yield rows;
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
  const questions = fileFindings(used, long, twice).map(([found, ask]) => ({
    about: 'The whole file',
    found,
    ask,
  }));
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

// The cells of a sheet, and where they are. Rule R8 in specs/workbook-checker.md.
import { keyOf, moved } from './formulas.js';

const COLUMNS = 16384;
const A = 64;

// 1 is A.
export function lettersOf(column) {
  let letters = '';
  for (let rest = column; rest > 0; rest = Math.floor((rest - 1) / 26))
    letters = String.fromCharCode(A + 1 + ((rest - 1) % 26)) + letters;
  return letters;
}
export function columnOf(letters) {
  let column = 0;
  for (let at = 0; at < letters.length; at += 1)
    column = column * 26 + letters.charCodeAt(at) - A;
  return column;
}
export const placeOf = (row, column) => `${lettersOf(column)}${row}`;

// "$B$4" as { row, column }, or null.
export function readPlace(place) {
  const [, letters, row] = /^\$?([A-Z]{1,3})\$?(\d{1,7})$/.exec(place) ?? [];
  return letters ? { row: Number(row), column: columnOf(letters) } : null;
}
// "A1:D20" or "A1" as { top, left, bottom, right }, or null.
export function readRange(range) {
  const [first, last = first] = range.split(':').map(readPlace);
  if (!first || !last) return null;
  return {
    top: Math.min(first.row, last.row),
    left: Math.min(first.column, last.column),
    bottom: Math.max(first.row, last.row),
    right: Math.max(first.column, last.column),
  };
}
export const isWithin = ({ row, column }, { top, left, bottom, right }) =>
  row >= top && row <= bottom && column >= left && column <= right;

// A cell. value: the number, text, or true or false that was saved. error: such as
// "#N/A". isDate: a number that is shown as a date or a time. A formula that other cells share is worked out when it is asked for.
class Cell {
  #formula;
  #key;
  #shared;
  constructor(parts) {
    const { row, column, formula = '', shared, value, error = '' } = parts;
    this.isDate = Boolean(parts.isDate);
    this.row = row;
    this.column = column;
    this.value = value;
    this.error = error;
    this.#formula = formula;
    this.#shared = shared;
  }
  get hasFormula() {
    return Boolean(this.#formula || this.#shared);
  }
  get formula() {
    if (this.#formula) return this.#formula;
    if (!this.#shared) return undefined;
    const { row, column, formula } = this.#shared;
    this.#formula = moved(formula, this.row - row, this.column - column);
    return this.#formula;
  }
  // The same for two formulas that are the same as seen from their own cell.
  get key() {
    this.#key ??= this.#shared
      ? this.#shared.key
      : keyOf(this.formula, this.place);
    return this.#key;
  }
  get place() {
    return placeOf(this.row, this.column);
  }
  get isNumber() {
    return typeof this.value === 'number' && !this.error;
  }
  get text() {
    return typeof this.value === 'string' ? this.value : '';
  }
}
export const makeCell = (parts) => new Cell(parts);

// arrays: the ranges that an array formula, a spill or a what-if table fills. filters:
// the ranges of the filters that are on.
// Signs that turn the direction of a text around, so that "gpj.exe" reads as "exe.jpg".
export const showSigns = (text) =>
  text.replace(/[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '\uFFFD');

export class Sheet {
  #cells = new Map();
  constructor(name, more = {}) {
    this.name = name;
    this.state = 'visible';
    this.isMacro = false;
    this.hiddenRows = [];
    this.hiddenColumns = [];
    this.filters = [];
    this.arrays = [];
    // The headings and the rows with totals of tables, by their place.
    this.headings = new Set();
    this.totals = new Set();
    Object.assign(this, more);
  }
  add(cell) {
    this.#cells.set(cell.row * COLUMNS + cell.column, cell);
  }
  at(row, column) {
    return this.#cells.get(row * COLUMNS + column);
  }
  get size() {
    return this.#cells.size;
  }
  all() {
    return this.#cells.values();
  }
}

export function cellAt(sheet, place) {
  const at = readPlace(place);
  return at ? sheet.at(at.row, at.column) : undefined;
}

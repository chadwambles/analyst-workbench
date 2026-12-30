// Formulas that move along with their cell. R8 and R10 in specs/workbook-checker.md.
import { columnOf, lettersOf, readPlace } from './cells.js';

const LAST = { row: 1048576, column: 16384 };

// A text, the name of a sheet with its sign, and then a reference: A1, $A$1, A:C or 2:4.
// What is right before or behind it says that it is part of a name or of a function.
const PIECES =
  /"(?:[^"]|"")*"|'(?:[^']|'')*'!?|\[[^\]]*\]|(?<![\w.\\?])(?:(\$?)([A-Za-z]{1,3})(\$?)(\d{1,7})(?![\w.\\?(!])|(\$?)([A-Za-z]{1,3}):(\$?)([A-Za-z]{1,3})(?![\w.\\?(!])|(\$?)(\d{1,7}):(\$?)(\d{1,7})(?![\w.\\?(!]))/g;

// change({ dollar, at, isRow }) gives the new words of one row or column.
const change = (formula, one) =>
  formula.replace(
    PIECES,
    (all, c$, column, r$, row, a$, from, b$, to, t$, top, e$, end) => {
      if (column !== undefined) {
        const number = columnOf(column.toUpperCase());
        if (number > LAST.column || row < 1 || row > LAST.row) return all;
        return one([
          { dollar: c$, at: number },
          { dollar: r$, at: Number(row), isRow: true },
        ]).join('');
      }
      if (from !== undefined)
        return one([
          { dollar: a$, at: columnOf(from.toUpperCase()) },
          { dollar: b$, at: columnOf(to.toUpperCase()) },
        ]).join(':');
      if (top !== undefined)
        return one([
          { dollar: t$, at: Number(top), isRow: true },
          { dollar: e$, at: Number(end), isRow: true },
        ]).join(':');
      return all;
    },
  );

const GONE = '#REF!';
export function moved(formula, rows, columns) {
  if (rows === 0 && columns === 0) return formula;
  return change(formula, (parts) => {
    const next = parts.map(({ dollar, at, isRow }) => {
      const now = dollar ? at : at + (isRow ? rows : columns);
      if (now < 1 || now > (isRow ? LAST.row : LAST.column)) return null;
      return `${dollar}${isRow ? now : lettersOf(now)}`;
    });
    return next.includes(null) ? [GONE] : next;
  });
}

// Where each reference is, as seen from the cell of the formula. Letter case doesn't
// count, apart from a text between quotes.
export function keyOf(formula, place) {
  const own = readPlace(place);
  return change(formula, (parts) =>
    parts.map(({ dollar, at, isRow }) => {
      const kind = isRow ? 'R' : 'C';
      return dollar
        ? `{${kind}${at}}`
        : `{${kind}+${at - (isRow ? own.row : own.column)}}`;
    }),
  )
    .split(/("(?:[^"]|"")*")/)
    .map((part, index) => (index % 2 ? part : part.toUpperCase()))
    .join('');
}

// The three formulas for each column to bring back. R12 in specs/lookup-builder.md.
import { isFilled } from '../../lib/sheet/work.js';
import { cellOf, isCell, letterOf } from './columns.js';

export { isCell };
export const LEFT = "VLOOKUP can't look to the left, so it isn't offered.";
export const KINDS = {
  xlookup: 'XLOOKUP',
  index: 'INDEX with MATCH',
  vlookup: 'VLOOKUP',
};
const START = { column: 0, row: 2 };

// Without quotes only when it has letters alone, and no word that means something else.
export function quotedSheet(name) {
  const isPlain =
    /^[a-z]+$/i.test(name) && !/^(?:rc?|c|true|false)$/i.test(name);
  return isPlain ? name : `'${name.replaceAll("'", "''")}'`;
}

export const columnsOf = ({ columns }, which) =>
  columns.filter(({ table }) => table === which);
const placeOf = (columns, name) =>
  columns.findIndex((column) => column.name === name);
export const isBrought = ({ bring }) => bring === 'yes';

// The first cell of a table, also while its address isn't one yet.
export const startOf = (text) => cellOf(text) ?? START;
// The last row as it was pasted, with empty rows in between.
export const pastedEnd = ({ secondCell, secondRows }) =>
  startOf(secondCell).row + Math.max(1, Number(secondRows) || 1) - 1;
// The last row of the range: the visitor's own, when it can be one.
export function endOf(item) {
  const own = /^\d{1,7}$/.test(item.lastRow.trim()) ? Number(item.lastRow) : 0;
  const { row } = startOf(item.secondCell);
  return own >= row && own <= 1048576 ? own : pastedEnd(item);
}
// The cell with the first value to find, such as "C2".
// at: a row further down.
export function findCell(item, at = 0) {
  const { column, row } = startOf(item.firstCell);
  const place = Math.max(0, placeOf(columnsOf(item, 'first'), item.find));
  return `${letterOf(column + place)}${row + at}`;
}
// The first cell of the column to match, in the second table.
export function matchCell(item, at = 0) {
  const { column, row } = startOf(item.secondCell);
  const place = Math.max(0, placeOf(columnsOf(item, 'second'), item.match));
  return `${letterOf(column + place)}${row + at}`;
}

// Whether both tables would be on the same cells of one sheet, which can't be.
export function areOnTop(item) {
  const size = (which) => columnsOf(item, which).length;
  if (isFilled(item.sheet) || !size('first') || !size('second')) return false;
  if (!isCell(item.firstCell) || !isCell(item.secondCell)) return false;
  const [one, two] = [startOf(item.firstCell), startOf(item.secondCell)];
  const firstEnd = one.row + Math.max(1, Number(item.rows) || 1) - 1;
  return (
    one.column < two.column + size('second') &&
    two.column < one.column + size('first') &&
    one.row <= pastedEnd(item) &&
    two.row <= firstEnd
  );
}

export function formulasFor(item) {
  const all = columnsOf(item, 'second');
  const from = placeOf(all, item.match);
  if (from === -1 || placeOf(columnsOf(item, 'first'), item.find) === -1)
    return [];
  const start = startOf(item.secondCell);
  const end = endOf(item);
  const sheet = isFilled(item.sheet)
    ? `${quotedSheet(item.sheet.trim())}!`
    : '';
  const range = (one, other = one) =>
    `${sheet}$${letterOf(start.column + one)}$${start.row}:$${letterOf(start.column + other)}$${end}`;
  const isSteps = item.mode === 'steps';
  const none = isFilled(item.none)
    ? `"${item.none.replaceAll('"', '""')}"`
    : null;
  const separator = item.semicolon === 'yes' ? ';' : ',';
  const call = (name, ...parts) => `${name}(${parts.join(separator)})`;
  const orNone = (formula) =>
    `=${none === null ? formula : call('IFNA', formula, none)}`;
  const value = findCell(item);
  const every = `Every version${none === null ? '' : '. IFNA needs Excel 2013'}`;

  return all.flatMap((column, place) => {
    if (!isBrought(column)) return [];
    const isLeft = place < from;
    const end = none === null && !isSteps ? [] : [none ?? ''];
    const formulas = [
      {
        id: 'xlookup',
        formula: `=${call('XLOOKUP', value, range(from), range(place), ...end, ...(isSteps ? [-1] : []))}`,
        worksIn: 'Excel 2021 or newer, Microsoft 365, Google Sheets',
      },
      {
        id: 'index',
        formula: orNone(
          call(
            'INDEX',
            range(place),
            call('MATCH', value, range(from), isSteps ? 1 : 0),
          ),
        ),
        worksIn: every,
      },
      !isLeft && {
        id: 'vlookup',
        formula: orNone(
          call(
            'VLOOKUP',
            value,
            range(from, place),
            place - from + 1,
            isSteps ? 'TRUE' : 'FALSE',
          ),
        ),
        worksIn: every,
      },
    ].filter(Boolean);
    return [{ name: column.name, formulas, left: isLeft ? LEFT : null }];
  });
}

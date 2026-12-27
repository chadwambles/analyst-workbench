// R8 in specs/file-comparer.md: what an opened file adds to a comparison. opened:
// { old, new }, each a table from lib/readCsv.js, or undefined.
import { namesOf } from '../../lib/columnNames.js';
import { cutText } from '../../lib/cutText.js';
import { isFilled, newRow } from '../../lib/sheet/work.js';
import { plainWith } from './same.js';
import { shape } from './sheet.js';

export const SIDES = ['old', 'new'];
export const fieldOf = { old: 'oldFile', new: 'newFile' };
const MOST_NAMED = 5;

const many = (count, one) =>
  `${count.toLocaleString('en-US')} ${one}${count === 1 ? '' : 's'}`;

function lineOf(name, { headings, rows }) {
  const file = name.length > 100 ? `${cutText(name, 100)}...` : name;
  return `${file}: ${many(rows.length, 'row')}, ${many(headings.length, 'column')}.`;
}

// Says for each column which files have it. With one file nobody knows.
export function withWhere(comparison, opened) {
  const [inOld, inNew] = SIDES.map(
    (side) => opened[side] && new Set(namesOf(opened[side])),
  );
  const whereOf = (name) => {
    if (!inOld || !inNew) return '';
    if (inOld.has(name)) return inNew.has(name) ? 'both' : 'old';
    return inNew.has(name) ? 'new' : 'none';
  };
  return {
    ...comparison,
    columns: comparison.columns.map((column) => ({
      ...column,
      where: whereOf(column.name.trim()),
    })),
  };
}

// A column that was deleted from the list isn't compared. This puts it back as one
// that is left out, so that nobody thinks it was.
export function withSkipped(comparison, opened, makeId) {
  const known = new Set(comparison.columns.map((own) => own.name.trim()));
  const names = new Set(SIDES.flatMap((side) => namesOf(opened[side])));
  const columns = [
    ...comparison.columns,
    ...[...names]
      .filter((name) => !known.has(name))
      .map((name) => newRow(shape, 'columns', makeId(), { name, use: 'skip' })),
  ];
  return withWhere(
    {
      ...comparison,
      columns: columns.slice(0, shape.tables.columns.limit),
    },
    opened,
  );
}

// The comparison with the file on one side that was just opened, or { problem }.
// The counts were of the files before, so they go.
export function withFile(comparison, side, name, opened, makeId) {
  const known = new Set(comparison.columns.map((own) => own.name.trim()));
  const columns = [
    ...comparison.columns.map((column) => ({ ...column, changes: '' })),
    ...namesOf(opened[side])
      .filter((heading) => !known.has(heading))
      .map((heading) => newRow(shape, 'columns', makeId(), { name: heading })),
  ];
  if (columns.length > shape.tables.columns.limit) {
    return {
      problem:
        "Together, these files have more than 200 columns. Delete the ones you don't need from the list, and open the file again.",
    };
  }
  return {
    comparison: withWhere(
      {
        ...comparison,
        [fieldOf[side]]: lineOf(name, opened[side]),
        both: '',
        changed: '',
        added: '',
        removed: '',
        notCompared: '',
        settings: '',
        columns,
      },
      opened,
    ),
  };
}

// The names of the columns in both files that are different in every row, at most
// five.
export function uniqueColumns(comparison, opened) {
  const plain = plainWith(comparison);
  const isUnique = (rows, index) => {
    const seen = new Set();
    return rows.every(({ cells }) => {
      const value = plain(cells[index]);
      if (!isFilled(value) || seen.has(value)) return false;
      seen.add(value);
      return true;
    });
  };
  const inNew = namesOf(opened.new);
  const found = [];
  for (const [index, name] of namesOf(opened.old).entries()) {
    const other = inNew.indexOf(name);
    if (
      other !== -1 &&
      isUnique(opened.old.rows, index) &&
      isUnique(opened.new.rows, other)
    ) {
      found.push(name);
      if (found.length === MOST_NAMED) break;
    }
  }
  return found;
}

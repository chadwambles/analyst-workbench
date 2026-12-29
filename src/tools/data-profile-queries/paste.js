// "Add several at once". Rule R9 in specs/data-profile-queries.md.

import { readCells, withoutMark } from '../../lib/import.js';
import { isStatement, readStatement } from '../../lib/sql/createTable.js';
import {
  changeName,
  COLUMN_LIMIT,
  deleteColumns,
  LIMITS,
  NAME_LIMIT,
  newColumn,
} from './logic.js';
import { readNeeded, readType } from './types.js';
import { isFilled, readName } from './values.js';

const CELLS = [
  { part: 'name', words: 'The name' },
  { part: 'allowed', words: 'The list of allowed values' },
  { part: 'foundIn', words: 'The "Found in"' },
  { part: 'notChecked', words: 'The reason' },
];

const oneLine = (text) => text.trim().replace(/\s*\n\s*/g, ' ');
// One value on each line is a list too.
const oneList = (text) => text.trim().replace(/\s*,?\s*\n\s*/g, ', ');

// The rows of a list or a copied table, as { columns }, or { problem }.
function readRows(text, database) {
  const columns = [];
  for (const { line, cells: typed } of readCells(text)) {
    const cells = withoutMark(typed);
    if (!cells.some(isFilled)) continue;
    const sayNo = (problem) => ({ problem: `Line ${line}: ${problem}` });
    if (cells.slice(6).some(isFilled)) {
      return sayNo('There are more than six cells.');
    }
    const [name, type, needed, allowed, foundIn, notChecked] = Array.from(
      { length: 6 },
      (_, index) => (index === 3 ? oneList : oneLine)(cells[index] ?? ''),
    );
    const read = {
      type: type ? readType(type, database) : 'text',
      needed: readNeeded(needed),
    };
    if (!read.type) return sayNo(`"${type}" is not a type.`);
    if (!read.needed) {
      return sayNo(`"${needed}" is not Key, Required or Optional.`);
    }
    columns.push({ line, name, ...read, allowed, foundIn, notChecked });
  }
  return { columns };
}

const nameKey = (name) =>
  (readName(name, 1).parts?.[0].name ?? name.trim()).toLowerCase();

const list = (words) =>
  words.length === 1
    ? words[0]
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

// Adds the pasted columns, all of them or none. Returns { table, ids, message,
// before }, or { problem } in words. before is { name, title } if the paste gave
// the table its name, and null if not. makeId gives a new id each time.
export function addSeveral(table, text, makeId) {
  const sayNo = (reason) => ({ problem: `${reason} Nothing was added.` });
  const fromStatement = isStatement(text);
  const read = fromStatement
    ? readStatement(text, table.database)
    : readRows(text, table.database);
  if (read.problem) return sayNo(read.problem);
  if (read.columns.length === 0) {
    return { problem: 'There is nothing to add yet.' };
  }
  if (fromStatement && read.name.length > NAME_LIMIT) {
    return sayNo(
      `The name of the table is ${read.name.length} characters. The limit is ${NAME_LIMIT}.`,
    );
  }

  const used = new Set(
    table.columns.map(({ name }) => nameKey(name)).filter(Boolean),
  );
  const added = [];
  for (const { line, ...parts } of read.columns) {
    const column = newColumn(
      makeId(),
      Object.fromEntries(
        ['name', 'type', 'needed', 'allowed', 'foundIn', 'notChecked']
          .filter((part) => part in parts)
          .map((part) => [part, parts[part]]),
      ),
    );
    for (const { part, words } of CELLS) {
      if (column[part].length > LIMITS[part]) {
        return sayNo(
          `Line ${line}: ${words} is ${column[part].length} characters. The limit is ${LIMITS[part]}.`,
        );
      }
    }
    const key = nameKey(column.name);
    if (key && used.has(key)) {
      return sayNo(`Line ${line}: ${column.name} is already in the list.`);
    }
    used.add(key);
    added.push(column);
  }
  const total = table.columns.length + added.length;
  if (total > COLUMN_LIMIT) {
    return sayNo(
      `That would make ${total} columns. The limit is ${COLUMN_LIMIT}.`,
    );
  }

  const others = fromStatement
    ? read.columns.filter(({ type }) => type === 'other')
    : [];
  const message = [
    `Added ${added.length} ${added.length === 1 ? 'column' : 'columns'}.`,
    others.length > 0 &&
      `${list(others.map(({ name, typeName }) => `${name} (${typeName || 'no type'})`))} became Other.`,
    read.skipped && 'Other parts, such as defaults and indexes, were skipped.',
  ]
    .filter(Boolean)
    .join(' ');
  const givesName = fromStatement && !isFilled(table.name);
  const named = givesName ? changeName(table, read.name) : table;
  return {
    table: { ...named, columns: [...table.columns, ...added] },
    ids: added.map(({ id }) => id),
    message,
    before: givesName ? { name: table.name, title: table.title } : null,
  };
}

// Takes a paste back, also the name of the table if the paste gave it one.
// before and ids are from addSeveral.
export const undoSeveral = (table, before, ids) =>
  deleteColumns({ ...table, ...before }, ids);

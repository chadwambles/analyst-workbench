// "Your tables": what can be pasted there, and what is wrong with a table or a column.
// Rule R12 in specs/sql-translator.md.
import { readCells, withoutMark } from '../../lib/import.js';
import { addSeveral } from '../../lib/sheet/in.js';
import { addRows, isFilled, newRow } from '../../lib/sheet/work.js';
import { isStatement, readTables } from '../../lib/sql/createTable.js';
import { readType } from '../../lib/sql/types.js';
import { readName } from '../../lib/sqlNames.js';
import { linkOf, schemaOf } from './ask/links.js';
import { TYPES } from './shape.previews.js';
import { shape } from './sheet.js';

const TABLE_PARTS = 3;
const nameKey = (text, most) =>
  (readName(text, most).parts ?? [{ name: text.trim() }])
    .map(({ name }) => name)
    .join('.')
    .toLowerCase();
const isSameName = (a, b, most) =>
  isFilled(a) && nameKey(a, most) === nameKey(b, most);

// Every order on the screen.
export const COLUMN_PARTS = [
  'table',
  'name',
  'type',
  'key',
  'to',
  'also',
  'values',
];

const countWords = (table, count) =>
  `${count} ${count === 1 ? shape.tables[table].item : shape.tables[table].items}`;
export const listWords = (words) =>
  words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
const no = (problem) => ({ problem: `${problem} Nothing was added.` });

// A type of this tool, from its own words or those of a database.
function typeOf(text, database) {
  const type = readType(text, database);
  return type === 'datetime' ? 'time' : type;
}

// Adds tables with their columns: [{ name, columns: [parts] }].
function addTables(item, read, leftOut, makeId) {
  const { tables: tableShape, columns: columnShape } = shape.tables;
  const count = read.reduce((sum, { columns }) => sum + columns.length, 0);
  const twin = read.find(
    ({ name }, index) =>
      read.slice(0, index).some((one) => isSameName(name, one.name, 3)) ||
      item.tables.some((one) => isSameName(name, one.name, 3)),
  );
  if (twin) return no(`"${twin.name}" is in the list already.`);
  for (const [table, added] of [
    ['tables', read.length],
    ['columns', count],
  ]) {
    const total = item[table].length + added;
    const { limit, items } = shape.tables[table];
    if (total > limit) {
      return no(`That would make ${total} ${items}. The limit is ${limit}.`);
    }
  }
  const long = [
    ...read.map(({ name }) => [name, tableShape.parts.name.limit]),
    ...read.flatMap(({ columns }) =>
      columns.flatMap(({ name, to = '' }) => [
        [name, columnShape.parts.name.limit],
        [to, columnShape.parts.to.limit],
      ]),
    ),
  ].find(([name, limit]) => name.length > limit);
  if (long) {
    return no(
      `A name is ${long[0].length} characters. The limit is ${long[1]}.`,
    );
  }
  const tables = read.map(({ name }) =>
    newRow(shape, 'tables', makeId(), { name }),
  );
  const columns = read.flatMap(({ columns: own }, index) =>
    own.map((parts) =>
      newRow(shape, 'columns', makeId(), {
        ...parts,
        table: tables[index].id,
      }),
    ),
  );
  const notes = leftOut.length > 0 ? ` Left out: ${listWords(leftOut)}.` : '';
  return {
    item: addRows(addRows(item, 'tables', tables), 'columns', columns),
    message: `Added ${countWords('tables', tables.length)} with ${countWords('columns', columns.length)}.${notes}`,
  };
}

function fromStatements(item, text, makeId) {
  const read = readTables(text, item.database);
  if (read.problem) return no(read.problem);
  // A link says its column only when that isn't the one key of the table.
  const all = read.tables.map((table) => ({
    ...table,
    keys: table.columns.filter(({ needed }) => needed === 'key'),
  }));
  const linkWords = ({ table, column }) => {
    const target = all.find((one) => isSameName(one.name, table, 3));
    const isKey =
      !column ||
      (target?.keys.length === 1 && isSameName(target.keys[0].name, column, 1));
    return isKey ? table : `${table}.${column}`;
  };
  return addTables(
    item,
    read.tables.map(({ name, columns }) => ({
      name,
      columns: columns.map((column) => ({
        name: column.name,
        type: column.type === 'datetime' ? 'time' : column.type,
        key: column.needed === 'key' ? 'key' : 'no',
        ...(column.to && { to: linkWords(column.to) }),
      })),
    })),
    read.leftOut,
    makeId,
  );
}

const quoted = (cell) =>
  /[\t\n"]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
const toLines = (rows) =>
  rows.map((cells) => cells.map(quoted).join('\t')).join('\n');

// "orders (order_id, total)" and "orders: order_id, total".
const WITH_COLUMNS = /^\s*([^(:,]+?)\s*(?:\((.*)\)|:(.*))\s*;?\s*$/;

// "Add several at once" for "Tables" and "Columns". Returns what addSeveral of
// src/lib/sheet/in.js does, without ids when both tables changed.
export function addPasted(item, table, text, makeId) {
  if (isStatement(text)) return fromStatements(item, text, makeId);
  const rows = readCells(text).map(({ cells }) => withoutMark(cells));
  const filled = rows.filter((cells) => cells.some(isFilled));
  const isList = filled.every((cells) => cells.length === 1);
  if (isList && filled.length > 0) {
    const named = filled.map(([cell]) => WITH_COLUMNS.exec(cell));
    if (named.every(Boolean)) {
      return addTables(
        item,
        named.map(([, name, inside, after]) => ({
          name,
          columns: (inside ?? after)
            .split(',')
            .map((one) => one.trim())
            .filter(Boolean)
            .map((one) => ({ name: one })),
        })),
        [],
        makeId,
      );
    }
  }
  // A list of names can be on one line. In quotes a comma is part of the name.
  const listed = isList
    ? rows.flatMap(([cell]) =>
        /["`[]/.test(cell) || !cell.includes(',')
          ? [[cell]]
          : cell
              .split(',')
              .filter(isFilled)
              .map((one) => [one.trim()]),
      )
    : rows;
  if (table === 'tables') {
    return addSeveral(shape, item, table, toLines(listed), makeId);
  }
  return addColumns(item, listed, makeId);
}

function addColumns(item, rows, makeId) {
  const isType = (cell = '') =>
    isFilled(cell) && typeOf(cell, item.database) !== null;
  // The table can be left out in front.
  const isWithout = rows.every(
    ({ length, 1: second, 2: third }) =>
      length === 1 || (isType(second) && !isType(third)),
  );
  const lines = rows.map((cells) => {
    const all = isWithout && cells.some(isFilled) ? ['', ...cells] : cells;
    const type = typeOf(all[2] ?? '', item.database);
    return type ? all.with(2, TYPES[type]) : all;
  });
  const result = addSeveral(
    {
      ...shape,
      partsToPaste: () => COLUMN_PARTS,
    },
    item,
    'columns',
    toLines(lines),
    makeId,
  );
  if (result.problem) return result;
  const last = item.tables.at(-1)?.id ?? '';
  return {
    ...result,
    item: {
      ...result.item,
      columns: result.item.columns.map((row) =>
        result.ids.includes(row.id) && row.table === ''
          ? { ...row, table: last }
          : row,
      ),
    },
  };
}

// What is wrong with a table or a column, in a sentence, or null.
export function tableProblem({ name }, index, rows) {
  const number = index + 1;
  if (!isFilled(name)) return `Table ${number} has no name.`;
  const { problem } = readName(name, TABLE_PARTS);
  if (problem) return `Table ${number} can't be used: ${problem}`;
  if (rows.slice(0, index).some((one) => isSameName(name, one.name, 3))) {
    return `"${name.trim()}" is in "Tables" twice.`;
  }
  // In a query they would have the same name.
  const last = (text) => nameKey(text, 3).split('.').at(-1);
  if (rows.slice(0, index).some((one) => last(one.name) === last(name))) {
    return `Two tables are called "${last(name)}". Keep the one that you need.`;
  }
  return null;
}

export function columnProblem({ name, table, to }, index, rows, item) {
  const number = index + 1;
  const own = item.tables.find(({ id }) => id === table);
  if (!isFilled(name)) return `Column ${number} has no name.`;
  if (!own) return `"${name.trim()}" has no table.`;
  const { problem } = readName(name, 1);
  if (problem) return `Column ${number} can't be used: ${problem}`;
  const words = `${own.name.trim()}.${name.trim()}`;
  const isTwin = rows
    .slice(0, index)
    .some((one) => one.table === table && isSameName(name, one.name, 1));
  if (isTwin) return `${words} is in "Columns" twice.`;
  if (!isFilled(to)) return null;
  const { tables } = schemaOf(item);
  const link = linkOf(to.trim(), tables);
  if (!link.table) {
    return `${words} links to "${to.trim()}", and that table isn't in the list.`;
  }
  const isThere =
    !link.column ||
    link.table.columns.some((one) => isSameName(one.name, link.column, 1));
  return isThere
    ? null
    : `${words} links to "${to.trim()}", and that column isn't in the list.`;
}

// "order_lines has a key of two columns, ...", for each such table.
export function keyNotes(item) {
  return item.tables.flatMap(({ id, name }) => {
    const keys = item.columns.filter(
      (one) => one.table === id && one.key === 'key' && isFilled(one.name),
    );
    if (keys.length < 2) return [];
    const names = listWords(keys.map((one) => one.name.trim()));
    return `${name.trim()} has a key of ${NUMBERS[keys.length] ?? keys.length} columns, ${names}. They are unique only together. One of them alone can repeat.`;
  });
}
const NUMBERS = { 2: 'two', 3: 'three', 4: 'four', 5: 'five' };

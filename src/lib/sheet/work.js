// What a tool holds, for tools whose items have fields and tables. A tool
// describes its own in one object, and gets everything that is the same for all
// of them: this file, out.js for exports and in.js for import.
//
// sheet: {
//   key, item, items: such as 'lists', 'list', 'lists'
//   untitled: the title of a new one
//   column: the name of the title in the CSV
//   number: the name of the column that keeps two items apart there, when it isn't the item with
//     "number" behind it
//   fields: { [part]: shape }, the parts there is one of
//   tables: { [name]: { item, items, limit, parts: { [part]: shape } } }. Without any, each
//     row of a CSV is an item, and it needs hasNoRow, nothing and about
//   main: the table that an empty item says it has nothing in. Or the first
//   usual: the table that a row of a CSV is for, when it doesn't say and could be more
//   status(item): in words. ready: the words for nothing missing
//   alsoReady: [words], more of those
//   partsToPaste(item, table, width): the parts for "Add several at once", in
//     order, when that is not simply all of them. width: how many columns were pasted
//   nothing: { words, when(item) }, the line in Markdown for an item with nothing in it,
//     when that is not "No rows yet."
//   refuse(item): why an import can't take this one, in words, or null. For what the
//     tool itself never makes
//   settle(item): the item that was read from a file, put right, or { problem }
//   forFiles(item): the item as files have it, when that isn't as it is saved
//   csv, text: { fields, tables, settle, forFiles, ... } for a tool whose items look
//     different in a CSV, or in Markdown. Each takes the place of the same ones here.
//     In text, header(cells, rows) finds the parts of a table by its headings: { table,
//     places }, { problem }, or nothing when it is one to find by the names
//   leftOut(item): what the Markdown says in place of rows that stay on the page, or ''.
//     nothing.also: the same words, so that an import knows them
//   savedOf(item): the item as it may be saved and exported, when a part of it stays in
//     the memory of the page. withUnsaved(item, was): a saved one with that part as it was
//   about(item): what the preview of an import says about it, or nothing
//   saysRow: the CSV says "line 1", also when there is one table
//   hasNoRow: the CSV has no column for the number of a row
//   required: the column that a CSV has to have, when that is not the title
//   closed: items of a kind that isn't open here, which files from elsewhere can have:
//     isIn(item), why in words, inBackup(number) in words, field: the shape that says it
//     in a file, says: [words] there, headings and columns: what else such a file has,
//     drop: { [part]: as text }, what another item has there, which goes
// }
// A table can have code: { language, toText(rows), toRows(text) }. In Markdown it is a
// code block then. A field can have isCode: its text keeps its line breaks, and is a
// code block without a language. One of them in a sheet. marks: how many marks the block has
// at least, when that is more than three.
// shape: one of
//   { name, limit }           text on one line. isWhole: import takes only a whole number.
//                             isNumber: Excel may see a number
//                             start: what a new one has. An import reads empty as that
//                             canStartWithNumber: "29. March" is no numbered list
//   { name, choices, start }  one of { [value]: words }. start: the first value,
//                             or nothing chosen yet. also: { [words]: value }
//   { name, rowOf }           a row of another table of the item, by its id. byNumber: files have only
//                             its number
//                             empty: the words for none, when an import can have them
//                             clears: [part], what was said about the old one, so
//                             they start again when another is chosen
//                             isName: files have only its name, when that is enough
//                             adds: a name that isn't there yet adds a row
//                             goesToo: the row goes when that other row is deleted
// heading(item): the column on top in Markdown, when that isn't name. isIn(item): whether
// Markdown has this column.
// isOnlySaved: files don't have it. After an import it is as in a new one.
// isLater: another table has a column with this name too, and its place in the CSV is
// there.
// isLast: a field whose place in the CSV is behind the tables.
// isNeeded: a row can't be imported without it.
// isNew: a part that came later. Work saved before it opens with it empty. A field or a
// table can be new too.
// name: the column in the CSV, and the label in Markdown. column: the one in the CSV,
// when tables share a column that has another label in Markdown. label: what the column is
// called on the screen, when a pasted heading can be that too.
//
// Nothing here changes the work it is given. Functions that edit return a copy.

import { cutText } from '../cutText.js';

export const TITLE_LIMIT = 80;

export const isFilled = (text) => text.trim() !== '';
export const isSameText = (a, b) => plain(a) === plain(b);
// As people compare names: an "é" can be one character or two, and an apostrophe
// can be curly.
export const plain = (text) =>
  text
    .trim()
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ');

// Whether a status says that nothing is missing.
export const isReady = ({ ready, alsoReady = [] }, status) =>
  status === ready || alsoReady.includes(status);

// A sheet as it is in a file. format: 'csv' or 'text'.
export const inFormat = (sheet, format) => ({
  ...sheet,
  ...sheet[format],
  [format]: undefined,
});

// What may be saved and exported of everything, and back to how it was on the page. Only
// for a sheet with savedOf and withUnsaved.
export const savedData = (sheet, data) =>
  sheet.savedOf
    ? { ...data, [sheet.key]: data[sheet.key].map(sheet.savedOf) }
    : data;
export const withUnsaved = ({ key, withUnsaved: fill }, data, was) => ({
  ...data,
  [key]: data[key].map((item) =>
    fill(
      item,
      was[key].find(({ id }) => id === item.id),
    ),
  ),
});

export const emptyOf = (sheet) => ({ [sheet.key]: [], selectedId: null });

const entries = (object = {}) => Object.entries(object);
const startOf = ({ start = '' }) => start;
const cutTitle = (text) => cutText(text.trim(), TITLE_LIMIT).trim();
// A part with choices or a row is never cut.
const fit = ({ limit }, value) =>
  limit === undefined ? value : value.slice(0, limit);

const startParts = (shapes) =>
  Object.fromEntries(
    entries(shapes).map(([part, shape]) => [part, startOf(shape)]),
  );

export const createItem = (sheet, id, now) => ({
  id,
  title: sheet.untitled,
  ...startParts(sheet.fields),
  ...Object.fromEntries(Object.keys(sheet.tables).map((name) => [name, []])),
  updatedAt: now,
});

export const newRow = (sheet, table, id, parts = {}) => ({
  id,
  ...startParts(sheet.tables[table].parts),
  ...parts,
});

// The title.
export const renameItem = (sheet, item, text) => ({
  ...item,
  title: cutTitle(text) || sheet.untitled,
});

export const changeField = (sheet, item, part, value) => ({
  ...item,
  [part]: fit(sheet.fields[part], value),
});

export const isFull = (sheet, item, table) =>
  item[table].length >= sheet.tables[table].limit;

// Rows go to the end.
export const addRows = (item, table, rows) => ({
  ...item,
  [table]: [...item[table], ...rows],
});

// The parts that were about the row that this one pointed to, as they start.
const clearedParts = (sheet, table, part) => {
  const { parts } = sheet.tables[table];
  return startParts(
    Object.fromEntries(
      (parts[part].clears ?? []).map((one) => [one, parts[one]]),
    ),
  );
};

export const changeRow = (sheet, item, table, id, part, value) => ({
  ...item,
  [table]: item[table].map((row) => {
    if (row.id !== id) return row;
    const next = fit(sheet.tables[table].parts[part], value);
    return {
      ...row,
      ...(next === row[part] ? {} : clearedParts(sheet, table, part)),
      [part]: next,
    };
  }),
});

// place: the number the row gets, counted from 1.
export function moveRow(item, table, id, place) {
  const row = item[table].find((one) => one.id === id);
  if (!row) return item;
  const others = item[table].filter((one) => one !== row);
  return {
    ...item,
    [table]: [...others.slice(0, place - 1), row, ...others.slice(place - 1)],
  };
}

// Every part that holds a row of the given table: [{ name, part }].
const partsWithRowOf = (sheet, table) =>
  entries(sheet.tables).flatMap(([name, { parts }]) =>
    entries(parts)
      .filter(([, { rowOf }]) => rowOf === table)
      .map(([part]) => ({ name, part })),
  );

// Rows that pointed to a deleted one point to nothing.
export function deleteRows(sheet, item, table, ids) {
  const next = {
    ...item,
    [table]: item[table].filter(({ id }) => !ids.includes(id)),
  };
  for (const { name, part } of partsWithRowOf(sheet, table)) {
    if (sheet.tables[name].parts[part].goesToo) {
      next[name] = next[name].filter((row) => !ids.includes(row[part]));
      continue;
    }
    next[name] = next[name].map((row) =>
      ids.includes(row[part])
        ? { ...row, ...clearedParts(sheet, name, part), [part]: '' }
        : row,
    );
  }
  return next;
}

const keptWith = (sheet, table, part, row) => {
  const { clears } = sheet.tables[table].parts[part];
  return (
    clears && {
      kept: Object.fromEntries(clears.map((one) => [one, row[one]])),
    }
  );
};

// The rows of any table that point to one of these: [{ name, part, id, to }], with
// what goes when they no longer do as kept, if there is any.
export const pointersTo = (sheet, item, table, ids) =>
  partsWithRowOf(sheet, table).flatMap(({ name, part }) =>
    item[name]
      .filter((row) => ids.includes(row[part]))
      .map((row) => ({
        name,
        part,
        id: row.id,
        to: row[part],
        ...keptWith(sheet, name, part, row),
      })),
  );

// What restoreRow needs to put a row back: the row, its place, and the rows that
// point to it.
export const holdRow = (sheet, item, table, id) => {
  const index = item[table].findIndex((row) => row.id === id);
  return {
    table,
    index,
    row: item[table][index],
    pointers: pointersTo(sheet, item, table, [id]),
    gone: partsWithRowOf(sheet, table)
      .filter(({ name, part }) => sheet.tables[name].parts[part].goesToo)
      .flatMap(({ name, part }) =>
        item[name].flatMap((row, place) =>
          row[part] === id ? [{ name, row, index: place }] : [],
        ),
      ),
  };
};

// Without the pointer that the visitor chose again since, so that it stays.
export const withoutPointer = (held, table, id, part) => ({
  ...held,
  pointers: held.pointers.filter(
    (one) => one.name !== table || one.id !== id || one.part !== part,
  ),
});

export const canRestoreRow = (sheet, item, { table, row, gone = [] }) =>
  !isFull(sheet, item, table) &&
  !item[table].some(({ id }) => id === row.id) &&
  gone.every(
    ({ name }) =>
      item[name].length + gone.filter((one) => one.name === name).length <=
      sheet.tables[name].limit,
  );

export function restoreRow(sheet, item, held) {
  if (!canRestoreRow(sheet, item, held)) return item;
  const { table, index, row, pointers, gone = [] } = held;
  const next = {
    ...item,
    [table]: [...item[table].slice(0, index), row, ...item[table].slice(index)],
  };
  for (const { name, row: one, index: place } of gone) {
    next[name] = [
      ...next[name].slice(0, place),
      one,
      ...next[name].slice(place),
    ];
  }
  // One that has been changed since stays as it is.
  for (const { name, part, id, kept } of pointers) {
    next[name] = next[name].map((one) =>
      one.id === id && one[part] === ''
        ? { ...one, ...kept, [part]: row.id }
        : one,
    );
  }
  return next;
}

// New items go on top and are selected.
export const addItem = (sheet, data, item) => ({
  [sheet.key]: [item, ...data[sheet.key]],
  selectedId: item.id,
});

export const selectItem = (sheet, data, id) =>
  data[sheet.key].some((item) => item.id === id)
    ? { ...data, selectedId: id }
    : data;

// change takes the item and returns the new one. sheet.follow(after, before) can change what
// goes with it, such as a reason for a text that is gone.
export function updateItem(sheet, data, id, change, now) {
  const item = data[sheet.key].find((one) => one.id === id);
  const changed = item && change(item);
  if (changed === item) return data;
  const next = sheet.follow?.(changed, item) ?? changed;
  return {
    ...data,
    [sheet.key]: data[sheet.key].map((one) =>
      one === item ? { ...next, updatedAt: now } : one,
    ),
  };
}

// makeId gives a new id each time. Rows that point to another keep doing so.
function withNewIds(sheet, item, makeId, now) {
  const ids = new Map(
    Object.keys(sheet.tables).flatMap((name) =>
      item[name].map(({ id }) => [id, makeId()]),
    ),
  );
  const renew = ({ parts }, row) => ({
    ...row,
    id: ids.get(row.id),
    ...Object.fromEntries(
      entries(parts)
        .filter(([, { rowOf }]) => rowOf)
        .map(([part]) => [part, ids.get(row[part]) ?? '']),
    ),
  });
  return {
    ...item,
    id: makeId(),
    ...Object.fromEntries(
      entries(sheet.tables).map(([name, table]) => [
        name,
        item[name].map((row) => renew(table, row)),
      ]),
    ),
    updatedAt: now,
  };
}

export const copyItem = (sheet, item, makeId, now) => ({
  ...withNewIds(sheet, item, makeId, now),
  title: cutTitle(`Copy of ${item.title}`),
});

// The next one down is selected, or the one above if it was the last.
export function deleteItem(sheet, data, id) {
  const all = data[sheet.key];
  const index = all.findIndex((item) => item.id === id);
  if (index === -1) return data;
  const left = all.filter((item) => item.id !== id);
  const neighbor = left[Math.min(index, left.length - 1)];
  return { [sheet.key]: left, selectedId: neighbor?.id ?? null };
}

// before is the work just before it was deleted. New ones go on top, so the
// place is counted from the end.
export function restoreItem(sheet, data, before, id) {
  const all = data[sheet.key];
  if (all.some((item) => item.id === id)) return data;
  const old = before[sheet.key];
  const index = old.findIndex((item) => item.id === id);
  const below = old.length - 1 - index;
  const place = Math.max(0, all.length - below);
  return {
    [sheet.key]: [...all.slice(0, place), old[index], ...all.slice(place)],
    selectedId: id,
  };
}

// At the end, in the order of the file. The first one opens.
export function addImported(sheet, data, imported, makeId, now) {
  const added = imported.map((item) => withNewIds(sheet, item, makeId, now));
  return {
    [sheet.key]: [...data[sheet.key], ...added],
    selectedId: added[0].id,
  };
}

// Takes an import back out. before is the work from before it, and ids are the
// items it added.
export function undoImport(sheet, data, before, ids) {
  const left = data[sheet.key].filter(({ id }) => !ids.includes(id));
  if (!ids.includes(data.selectedId)) return { ...data, [sheet.key]: left };
  const last = left.find(({ id }) => id === before.selectedId);
  return { [sheet.key]: left, selectedId: (last ?? left[0])?.id ?? null };
}

const isText = (value) => typeof value === 'string';
const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const areDifferent = (ids) => new Set(ids).size === ids.length;

// Whether every part has a value it can have. rowsOf: { [table]: [id] }.
const hasParts = (shapes, holder, rowsOf) =>
  entries(shapes).every(([part, { choices, start = '', rowOf }]) => {
    const value = holder[part];
    if (!isText(value)) return false;
    if (choices) return value === start || Object.hasOwn(choices, value);
    return !rowOf || value === '' || rowsOf[rowOf].includes(value);
  });

function isSavedItem(sheet, item) {
  if (!isObject(item) || sheet.closed?.isIn(item)) return false;
  const { id, title, updatedAt } = item;
  if (![id, title, updatedAt].every(isText) || !isFilled(title)) return false;
  const names = Object.keys(sheet.tables);
  const hasRows = names.every(
    (name) =>
      Array.isArray(item[name]) &&
      item[name].every((row) => isObject(row) && isText(row.id)),
  );
  if (!hasRows) return false;
  const rowsOf = Object.fromEntries(
    names.map((name) => [name, item[name].map((row) => row.id)]),
  );
  return (
    areDifferent(names.flatMap((name) => rowsOf[name])) &&
    hasParts(sheet.fields, item, rowsOf) &&
    names.every((name) =>
      item[name].every((row) =>
        hasParts(sheet.tables[name].parts, row, rowsOf),
      ),
    )
  );
}

// An item without what only a kind that isn't open has, when nothing is in it.
function withoutClosed({ closed }, item) {
  if (!closed || !isObject(item) || closed.isIn(item)) return item;
  const isOwn = ([part]) => part in closed.drop;
  const isEmpty = ([part, value]) => String(value) === closed.drop[part];
  // With something in one of them, the others say what it is.
  return entries(item).filter(isOwn).every(isEmpty)
    ? Object.fromEntries(entries(item).filter((part) => !isOwn(part)))
    : item;
}

// The fields and tables that came later.
function withNewLists({ fields, tables }, item) {
  if (!isObject(item)) return item;
  const isMissing = ([part, { isNew }]) => isNew && item[part] === undefined;
  return {
    ...item,
    ...startParts(Object.fromEntries(entries(fields).filter(isMissing))),
    ...Object.fromEntries(
      entries(tables)
        .filter(isMissing)
        .map(([name]) => [name, []]),
    ),
  };
}

// Saved work, with the parts that came after it was saved.
export function withNewParts(sheet, saved) {
  if (!Array.isArray(saved?.[sheet.key])) return saved;
  const isSame =
    !sheet.closed &&
    ![...entries(sheet.fields), ...entries(sheet.tables)].some(
      ([, { isNew }]) => isNew,
    );
  const data = isSame
    ? saved
    : {
        ...saved,
        [sheet.key]: saved[sheet.key].map((item) =>
          withNewLists(sheet, withoutClosed(sheet, item)),
        ),
      };
  const names = Object.keys(sheet.tables).filter((name) =>
    entries(sheet.tables[name].parts).some(([, { isNew }]) => isNew),
  );
  if (names.length === 0) return data;
  const complete = (name) => (row) => {
    const added = entries(sheet.tables[name].parts).filter(
      ([part, { isNew }]) => isNew && isObject(row) && row[part] === undefined,
    );
    return added.length === 0
      ? row
      : { ...row, ...startParts(Object.fromEntries(added)) };
  };
  return {
    ...data,
    [sheet.key]: data[sheet.key].map((item) => {
      const filled = names.filter((name) => Array.isArray(item?.[name]));
      return filled.length === 0
        ? item
        : {
            ...item,
            ...Object.fromEntries(
              filled.map((name) => [name, item[name].map(complete(name))]),
            ),
          };
    }),
  };
}

// Whether data has the shape that the tool saves.
export const isSavedWork = (sheet, data) =>
  isObject(data) &&
  Array.isArray(data[sheet.key]) &&
  data[sheet.key].every((item) => isSavedItem(sheet, item)) &&
  areDifferent(data[sheet.key].map(({ id }) => id)) &&
  (data.selectedId === null || isText(data.selectedId));

// Which one is open makes no difference.
export const isSameWork = (sheet, a, b) =>
  JSON.stringify(a[sheet.key]) === JSON.stringify(b[sheet.key]);

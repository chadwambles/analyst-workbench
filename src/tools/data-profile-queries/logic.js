// The rules from specs/data-profile-queries.md. Nothing here changes the work
// it is given. Functions that edit return a new copy. values.js reads what is
// typed in a field, paste.js reads pasted columns, and sql.js writes the SQL.

import { cutText } from '../../lib/cutText.js';
import {
  DATABASES,
  isFilled,
  NEEDED,
  readAllowed,
  readFoundIn,
  readName,
  TYPES,
} from './values.js';

export { DATABASES, NEEDED, TYPES } from './values.js';

export const TITLE_LIMIT = 80;
export const NAME_LIMIT = 200;
export const COLUMN_LIMIT = 200;
export const UNTITLED = 'Untitled table';

// The most characters each field of a column takes.
export const LIMITS = {
  name: 128,
  allowed: 500,
  foundIn: 330,
  notChecked: 240,
};

// R1. In order. The first one that fits wins.
export const STATUS = {
  noTableName: 'Name the table',
  noColumns: 'No columns yet',
  noName: 'Finish the columns',
  broken: 'Fix a column',
  noKey: 'Nothing makes a row unique',
  noLimit: 'No limit on a number or date',
  noRule: 'Column with no rule',
  ready: 'Ready',
};

// The whole tool's data: { tables, selectedId }.
export const EMPTY = { tables: [], selectedId: null };

// The columns that Excel would change a value in, such as mar2 or 2026-01-31.
const AT_RISK = [
  'table',
  'name in the database',
  'column',
  'allowed values',
  'found in',
  'not checked because',
];
export const CSV_COLUMNS = [
  'table',
  'name in the database',
  'database',
  'column',
  'type',
  'needed',
  'allowed values',
  'found in',
  'not checked because',
  'missing',
  'table number',
].map((key) => ({ key, label: key, isReference: AT_RISK.includes(key) }));

// R3. A new table is for the same database as the one that is open.
export const createTable = (id, now, database = 'postgresql') => ({
  id,
  title: UNTITLED,
  name: '',
  database,
  columns: [],
  updatedAt: now,
});

const cutTitle = (text) => cutText(text.trim(), TITLE_LIMIT).trim();
const titleFrom = (name) => cutTitle(name) || UNTITLED;

// R2. Clearing the title brings the name back.
export const renameTable = (table, text) => ({
  ...table,
  title: cutTitle(text) || titleFrom(table.name),
});

// R2. The title follows the name until the visitor types another one.
export const titleFollows = (table) =>
  [UNTITLED, titleFrom(table.name)].includes(table.title);

// follows is from before the visitor started typing. Halfway, a longer name can
// look like the title for a moment.
export function changeName(table, text, follows = titleFollows(table)) {
  const name = text.slice(0, NAME_LIMIT);
  return { ...table, name, title: follows ? titleFrom(name) : table.title };
}

export const changeDatabase = (table, database) => ({ ...table, database });

// R2. New tables go on top and are selected.
export function addTable(data, table) {
  return { tables: [table, ...data.tables], selectedId: table.id };
}

export function selectTable(data, id) {
  return data.tables.some((table) => table.id === id)
    ? { ...data, selectedId: id }
    : data;
}

// change takes the table and returns the new one.
export function updateTable(data, id, change, now) {
  return {
    ...data,
    tables: data.tables.map((table) =>
      table.id === id ? { ...change(table), updatedAt: now } : table,
    ),
  };
}

// R4. A column with anything not given left empty.
export const newColumn = (id, parts = {}) => ({
  id,
  name: '',
  type: 'text',
  needed: 'optional',
  allowed: '',
  foundIn: '',
  notChecked: '',
  ...parts,
});

export const isFull = (table) => table.columns.length >= COLUMN_LIMIT;

// R9. An empty column at the end of the list.
export const addColumn = (table, id) =>
  isFull(table)
    ? table
    : { ...table, columns: [...table.columns, newColumn(id)] };

export const updateColumn = (table, id, part, value) => ({
  ...table,
  columns: table.columns.map((column) =>
    column.id === id
      ? { ...column, [part]: value.slice(0, LIMITS[part]) }
      : column,
  ),
});

// The columns with these ids, to see if they have changed.
export const pickColumns = (table, ids) =>
  table.columns.filter(({ id }) => ids.includes(id));

export const deleteColumns = (table, ids) => ({
  ...table,
  columns: table.columns.filter(({ id }) => !ids.includes(id)),
});

// R12. New columns go at the end, so the place is counted from the start.
export function restoreColumn(table, { column, index }) {
  if (table.columns.some(({ id }) => id === column.id)) return table;
  return {
    ...table,
    columns: [
      ...table.columns.slice(0, index),
      column,
      ...table.columns.slice(index),
    ],
  };
}

const plain = (name) => name.toLowerCase();

// Everything the other rules need to know about a table. Returns { name,
// nameProblem, columns }. name is its parts, or null. columns: [{ column,
// label, name, allowed, foundIn, gaps }]. name is null for a column that can't
// be used. allowed and foundIn are null when empty or not readable. gaps:
// [{ problem, message, part }], where part is the field to change.
export function trace(table) {
  const { parts = null, problem: nameProblem = null } = isFilled(table.name)
    ? readName(table.name, DATABASES[table.database].parts)
    : {};
  const used = new Set();
  const columns = table.columns.map((column, index) => {
    const gaps = [];
    const add = (problem, part, message) =>
      gaps.push({ problem, part, message });
    const typed = column.name.trim();
    if (!typed) {
      add('noName', 'name', `Column ${index + 1} has no name`);
    }
    const read = typed ? readName(typed, 1) : {};
    const label = read.parts?.[0].name ?? (typed || `Column ${index + 1}`);
    const broken = (part, message) =>
      add('broken', part, `${label}: ${message}`);
    if (read.problem) broken('name', read.problem);
    const isRepeat = read.parts && used.has(plain(label));
    if (isRepeat) broken('name', 'another column has this name.');
    if (read.parts) used.add(plain(label));

    const { type, needed } = column;
    if (type === 'other' && needed === 'key') {
      broken('needed', "a column of the type Other can't be a Key.");
    }
    const allowed = readAllowed(column);
    if (allowed?.isWrongType) {
      add('broken', 'type', `Is ${label} a number or a date? Change its type.`);
    } else if (allowed?.problem) broken('allowed', allowed.problem);
    const foundIn = readFoundIn(column, table.database);
    if (foundIn?.problem) broken('foundIn', foundIn.problem);

    const hasRule = allowed || foundIn || isFilled(column.notChecked);
    if (!hasRule && needed !== 'key') {
      if (['number', 'date', 'datetime'].includes(type)) {
        add('noLimit', 'allowed', `${label} has no limit`);
      } else if (needed === 'optional') {
        const canHaveValues = type === 'text';
        const field = canHaveValues ? 'allowed' : 'needed';
        add('noRule', field, `${label} has no rule`);
      }
    }
    const usable = (rule) => (rule && !rule.problem ? rule : null);
    return {
      column,
      label,
      name: read.parts && !isRepeat ? read.parts[0] : null,
      allowed: usable(allowed),
      foundIn: usable(foundIn),
      gaps,
    };
  });
  return { name: parts, nameProblem, columns };
}

const hasKey = (table) => table.columns.some(({ needed }) => needed === 'key');

// R1 and R10. The first thing missing, as { problem, item, gap }, or null.
export function firstProblem(table) {
  const { name, columns } = trace(table);
  if (!name) return { problem: 'noTableName' };
  if (columns.length === 0) return { problem: 'noColumns' };
  for (const problem of ['noName', 'broken', 'noKey', 'noLimit', 'noRule']) {
    if (problem === 'noKey') {
      if (!hasKey(table)) return { problem };
      continue;
    }
    for (const item of columns) {
      const gap = item.gaps.find((one) => one.problem === problem);
      if (gap) return { problem, item, gap };
    }
  }
  return null;
}

// R1.
export const tableStatus = (table) =>
  STATUS[firstProblem(table)?.problem ?? 'ready'];

const upperFirst = (text) => text[0].toUpperCase() + text.slice(1);

const shorten = (name) => (name.length > 40 ? `${cutText(name, 40)}...` : name);

// R10. What the callout says, or null when the table is ready. fieldId is where
// to go. Without one, the button adds a column.
export function nextStep(table) {
  const first = firstProblem(table);
  if (!first) return null;
  const { problem, item, gap } = first;
  if (problem === 'noTableName') {
    const { nameProblem } = trace(table);
    return {
      message: nameProblem
        ? upperFirst(nameProblem)
        : 'What is the table called in the database?',
      action: 'Go to the name',
      fieldId: `${table.id}-name`,
    };
  }
  if (problem === 'noColumns') {
    return {
      message: 'Start with the columns you rely on.',
      action: 'Add a column',
    };
  }
  if (problem === 'noKey') {
    return {
      message:
        'Which column, or columns together, is never the same in two rows?',
      action: 'Go to the columns',
      fieldId: `${table.columns[0].id}-needed`,
    };
  }
  const { label, column } = item;
  const number = label.startsWith('Column ') && !column.name.trim();
  return {
    message: {
      noName: `${gap.message} yet.`,
      broken: gap.message,
      noLimit: `What value of ${label} would be wrong?`,
      noRule: `Nothing checks ${label} yet. Add a rule, or say why not.`,
    }[problem],
    action: `Go to ${number ? label.toLowerCase() : shorten(label)}`,
    fieldId: `${column.id}-${gap.part}`,
  };
}

const list = (words) =>
  words.length === 1
    ? words[0]
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

function allowedWords({ values, low, high }) {
  if (values) {
    return values.length === 1 ? values[0] : `one of ${values.length} values`;
  }
  if (low === undefined) return `up to ${high}`;
  return high === undefined ? `from ${low}` : `${low} to ${high}`;
}

const partName = (parts) => parts.map(({ name }) => name).join('.');

// R7. [{ id, kind, items, words }], in order. items are the columns from trace
// that the check is about.
export function listChecks(table) {
  const { columns } = trace(table);
  const checks = [
    { id: 'rows', kind: 'rows', items: [], words: 'The table has rows' },
  ];
  const keys = columns.filter(({ column }) => column.needed === 'key');
  // Without one of its columns, a Key would find duplicates that are not there.
  const canCompare = keys.every(
    ({ name, column }) => name && column.type !== 'other',
  );
  if (keys.length > 0 && canCompare) {
    const names = list(keys.map(({ label }) => label));
    checks.push({
      id: 'unique',
      kind: 'unique',
      items: keys,
      words:
        keys.length === 1
          ? `${names} is unique`
          : `${names} are unique together`,
    });
  }
  for (const item of columns) {
    const { column, name, label, allowed, foundIn } = item;
    if (!name) continue;
    const add = (kind, words) =>
      checks.push({
        id: `${column.id}-${kind}`,
        kind,
        items: [item],
        words: `${label} is ${words}`,
      });
    if (column.needed !== 'optional') add('filled', 'filled');
    if (allowed) add('allowed', allowedWords(allowed));
    if (foundIn) {
      add('found', `in ${partName([...foundIn.table, foundIn.column])}`);
    }
  }
  return checks;
}

// R8. Whether there is enough to write SQL.
export function canWriteSql(table) {
  const { name, columns } = trace(table);
  return Boolean(name) && columns.some((item) => item.name);
}

// R11. A column with two problems is one gap.
export function countLabels(table) {
  const { columns } = trace(table);
  const notChecked = table.columns.filter((column) =>
    isFilled(column.notChecked),
  ).length;
  const gaps =
    columns.filter((item) => item.gaps.length > 0).length +
    (hasKey(table) ? 0 : 1);
  const count = (id, number, one, many) => ({
    id,
    count: number,
    words: number === 1 ? one : many,
  });
  const checks = canWriteSql(table) ? listChecks(table).length : 0;
  return [
    count('columns', columns.length, 'column', 'columns'),
    count('checks', checks, 'check', 'checks'),
    count('notChecked', notChecked, 'not checked', 'not checked'),
    count('gaps', gaps, 'gap', 'gaps'),
  ];
}

// makeId gives a new id each time it is called.
const withNewIds = (table, makeId, now) => ({
  ...table,
  id: makeId(),
  columns: table.columns.map((column) => ({ ...column, id: makeId() })),
  updatedAt: now,
});

// R2.
export const copyTable = (table, makeId, now) => ({
  ...withNewIds(table, makeId, now),
  title: cutTitle(`Copy of ${table.title}`),
});

// R15. At the end, in the order of the file. The first one opens.
export function addImported(data, imported, makeId, now) {
  const tables = imported.map((table) => withNewIds(table, makeId, now));
  return { tables: [...data.tables, ...tables], selectedId: tables[0].id };
}

// Takes an import back out. before is the work from before it, and ids are the
// tables it added.
export function undoImport(data, before, ids) {
  const tables = data.tables.filter(({ id }) => !ids.includes(id));
  if (!ids.includes(data.selectedId)) return { ...data, tables };
  const last = tables.find(({ id }) => id === before.selectedId);
  return { tables, selectedId: (last ?? tables[0])?.id ?? null };
}

// The next table down is selected, or the one above if it was the last.
export function deleteTable(data, id) {
  const index = data.tables.findIndex((table) => table.id === id);
  if (index === -1) return data;
  const tables = data.tables.filter((table) => table.id !== id);
  const neighbor = tables[Math.min(index, tables.length - 1)];
  return { tables, selectedId: neighbor?.id ?? null };
}

// R12. before is the work just before the table was deleted. New tables go on
// top, so the place is counted from the end.
export function restoreTable(data, before, id) {
  if (data.tables.some((table) => table.id === id)) return data;
  const index = before.tables.findIndex((table) => table.id === id);
  const below = before.tables.length - 1 - index;
  const place = Math.max(0, data.tables.length - below);
  return {
    tables: [
      ...data.tables.slice(0, place),
      before.tables[index],
      ...data.tables.slice(place),
    ],
    selectedId: id,
  };
}

const allText = (item, keys) =>
  keys.every((key) => typeof item?.[key] === 'string');
const isUnique = (values) => new Set(values).size === values.length;

const isColumn = (column) =>
  allText(column, ['id', ...Object.keys(LIMITS)]) &&
  Object.hasOwn(TYPES, column.type) &&
  Object.hasOwn(NEEDED, column.needed);

const isTable = (table) =>
  allText(table, ['id', 'title', 'name', 'updatedAt']) &&
  Object.hasOwn(DATABASES, table.database) &&
  Array.isArray(table.columns) &&
  table.columns.every(isColumn) &&
  isUnique(table.columns.map(({ id }) => id));

// R13. Whether saved data has the shape in the spec.
export const isSavedWork = (data) =>
  Array.isArray(data?.tables) &&
  data.tables.every(isTable) &&
  isUnique(data.tables.map(({ id }) => id)) &&
  (data.selectedId === null || typeof data.selectedId === 'string');

// R13. Opening another table is not a change to the work.
export const isSameWork = (a, b) =>
  JSON.stringify(a.tables) === JSON.stringify(b.tables);

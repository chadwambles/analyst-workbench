// The files and text that leave the tool. See Exports in
// specs/data-profile-queries.md.

import { toMarkdownText } from '../../lib/export.js';
import {
  LIMITS,
  NAME_LIMIT,
  canWriteSql,
  isSavedWork,
  listChecks,
  STATUS,
  trace,
} from './logic.js';
import { checksQuery, profileQuery } from './sql.js';
import { DATABASES, isFilled, NEEDED, TYPES } from './values.js';

// So that accents survive in the programs on Windows. Without accents it is left
// out, because some programs trip over it.
const BOM = '\uFEFF';
const withMark = (text) => (/[^\n -~]/.test(text) ? BOM + text : text);

// Both queries in one file. null until there is SQL to write.
export const toSqlFile = (table) =>
  canWriteSql(table)
    ? withMark(`${profileQuery(table)}\n${checksQuery(table)}`)
    : null;

export function sqlFileName(title) {
  const name = title
    .replace(/[^\p{L}\p{M}\p{N}._-]+/gu, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  return `${name || 'queries'}.sql`;
}

// What Markdown says for a name that is empty. Import reads it as empty.
export const NO_NAME = '(no name yet)';

// What the parts of a column are called in Markdown.
export const LABELS = {
  allowed: 'Allowed',
  foundIn: 'Found in',
  notChecked: 'Not checked because',
};
const TYPED_LABEL = new RegExp(
  `(${[...Object.values(LABELS), 'Table', 'Database'].join('|')}):`,
  'gi',
);

// Two spaces are part of a name or a value, so they stay two.
const keepSpaces = (text) =>
  text
    .split(/([ \t]{2,})/)
    .map((words, index) => (index % 2 ? words : toMarkdownText(words)))
    .join('');

// A line break goes between values, as a comma does. Without the space after it
// when that would make the text too long to import.
const joinLines = (text, between) =>
  text.replace(/"[^"]*"|\s*,?\s*\n\s*/g, (found) =>
    found.startsWith('"') ? found.replace(/\s*\n\s*/g, ' ') : between,
  );
const oneLine = (text, limit) => {
  const joined = joinLines(text, ', ');
  return keepSpaces(joined.length > limit ? joinLines(text, ',') : joined);
};

// Text for one line of Markdown. A label, a period at the end or the words for
// no name get a mark if a visitor typed them. Markdown does not show the mark,
// and import can tell them from the real ones.
const markTyped = (text, limit) => {
  const words = oneLine(text.trim(), limit)
    // After a rule, import takes these for the wrong place to say it.
    .replace(/(?<!\\)((?:\\\\)*)\.(?=\s+(key|required|optional)$)/i, '$1\\.')
    .replace(TYPED_LABEL, '$1\\:')
    .replace(/(?<!\\)((?:\\\\)*)\.$/, '$1\\.');
  return words.toLowerCase() === NO_NAME ? `\\${words}` : words;
};
const nameOf = (text, limit) =>
  isFilled(text) ? markTyped(text, limit) : NO_NAME;

function columnLine(column) {
  const parts = [`${TYPES[column.type]}.`, `${NEEDED[column.needed]}.`];
  for (const [part, label] of Object.entries(LABELS)) {
    if (!isFilled(column[part])) continue;
    const words = markTyped(column[part], LIMITS[part]);
    parts.push(`${label}: ${/[.!?]$/.test(words) ? words : `${words}.`}`);
  }
  return `- **${nameOf(column.name, LIMITS.name)}.** ${parts.join(' ')}`;
}

// One table, for the clipboard, also when it is not ready.
export function toMarkdown(table) {
  const blocks = [
    `## ${keepSpaces(table.title.trim())}`,
    `Table: ${nameOf(table.name, NAME_LIMIT)}. Database: ${DATABASES[table.database].words}.`,
  ];
  if (table.columns.length > 0) {
    blocks.push(table.columns.map(columnLine).join('\n'));
  }
  if (canWriteSql(table)) {
    const rows = listChecks(table).map(
      ({ words }, index) =>
        `| ${index + 1} | ${toMarkdownText(words).replaceAll('|', '\\|')} |`,
    );
    blocks.push(['| Number | Check |', '|---|---|', ...rows].join('\n'));
  }
  return `${blocks.join('\n\n')}\n`;
}

// What is missing from the whole table is on each of its rows.
const missingWords = (messages) =>
  messages.length > 0
    ? messages.map((text) => text.replace(/[^.?]$/, '$&.')).join(' ')
    : 'None';

// One row for each column. A table without any gets a row of its own. The
// number keeps two with the same title apart when they come back.
export const csvRows = ({ tables }) =>
  tables.flatMap((table, index) => {
    const shared = {
      table: table.title,
      'name in the database': table.name,
      database: DATABASES[table.database].words,
      'table number': index + 1,
    };
    const { name, columns } = trace(table);
    const hasKey = columns.some(({ column }) => column.needed === 'key');
    const whole = [
      !name && STATUS.noTableName,
      columns.length === 0 && STATUS.noColumns,
      columns.length > 0 && !hasKey && STATUS.noKey,
    ].filter(Boolean);
    if (columns.length === 0) {
      return [{ ...shared, missing: missingWords(whole) }];
    }
    return columns.map(({ column, gaps }) => ({
      ...shared,
      column: column.name,
      type: TYPES[column.type],
      needed: NEEDED[column.needed],
      'allowed values': column.allowed,
      'found in': column.foundIn,
      'not checked because': column.notChecked,
      missing: missingWords([...whole, ...gaps.map(({ message }) => message)]),
    }));
  });

export function backupName(date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
  return `tables-backup-${day}.json`;
}

export const toBackup = (data) => JSON.stringify(data, null, 2);

// The work in a backup file, or null if it is not one.
export function readBackup(text) {
  try {
    const data = JSON.parse(text);
    return isSavedWork(data) ? data : null;
  } catch {
    return null;
  }
}

export function restoreQuestion(here, inBackup) {
  const mine = here === 1 ? 'your table' : `your ${here} tables`;
  const theirs = inBackup === 1 ? 'the one' : `the ${inBackup}`;
  return `Replace ${mine} with ${theirs} in this backup?`;
}

import { cutText } from '../../lib/cutText.js';
import {
  groupRows,
  lengthProblem,
  readMarkdown,
  readTable,
  rowProblem,
  toPlainText,
} from '../../lib/import.js';
import { LABELS, NO_NAME } from './exports.js';
import {
  COLUMN_LIMIT,
  createTable,
  CSV_COLUMNS,
  LIMITS,
  NAME_LIMIT,
  newColumn,
  STATUS,
  tableStatus,
  TITLE_LIMIT,
  UNTITLED,
} from './logic.js';
import { readDatabase, readNeeded, readType } from './types.js';
import { DATABASES, isFilled, NEEDED, TYPES } from './values.js';

// R15. Reads tables from a CSV file or pasted text, for ImportPanel. Nothing is
// added here. One with any problem is left out as a whole.

export const REQUIRED = ['table', 'column', 'type'];

const quote = (text) =>
  `"${text.length > 60 ? `${cutText(text, 60)}...` : text}"`;
const oneLine = (text) => text.trim().replace(/\s*[\r\n]\s*/g, ' ');

const choices = (words) => {
  const all = Object.values(words);
  return `It can be ${all.slice(0, -1).join(', ')} or ${all.at(-1)}.`;
};
const databaseWords = Object.fromEntries(
  Object.entries(DATABASES).map(([id, { words }]) => [id, words]),
);

const PART_WORDS = {
  name: 'The name',
  allowed: 'The list of allowed values',
  foundIn: 'The "found in"',
  notChecked: 'The reason',
};

const findTooLong = (title, name, columns) =>
  lengthProblem([
    { name: 'The title', text: title, limit: TITLE_LIMIT },
    { name: 'The name in the database', text: name, limit: NAME_LIMIT },
    ...columns.flatMap((column) =>
      Object.keys(LIMITS).map((part) => ({
        name: `${PART_WORDS[part]} of ${column.name ? quote(column.name) : column.place}`,
        text: column[part],
        limit: LIMITS[part],
      })),
    ),
  ]);

// What ImportPanel shows for one table. columns: the parts of each, and place,
// which says where one without a name is.
function toFound({ heading, name, database, columns, problem }) {
  const title = oneLine(heading) || UNTITLED;
  const tooMany =
    columns.length > COLUMN_LIMIT
      ? `It has ${columns.length} columns. The most is ${COLUMN_LIMIT}.`
      : null;
  const firstProblem = problem ?? tooMany ?? findTooLong(title, name, columns);
  if (firstProblem) return { title, problem: firstProblem };
  const table = {
    ...createTable('', '', database),
    title,
    name,
    // addImported gives everything its real id.
    columns: columns.map(
      ({ name, type, needed, allowed, foundIn, notChecked }, index) =>
        newColumn(`column-${index}`, {
          name,
          type,
          needed,
          allowed,
          foundIn,
          notChecked,
        }),
    ),
  };
  const status = tableStatus(table);
  return {
    title,
    detail: `${columns.length} ${columns.length === 1 ? 'column' : 'columns'}.`,
    status,
    ready: status === STATUS.ready,
    value: table,
  };
}

// The type and "needed" of a column from their words, as { type, needed }, or
// { problem }. where: such as "Row 3".
function readChoices(typeText, neededText, database, where) {
  const [, inside] = typeText.match(/\(([^]*)\)/) ?? [];
  // A size, such as varchar(20) or decimal(10, 2). Other words there would be
  // lost.
  if (inside && !/^\s*(\d+(\s*,\s*-?\d+)?|max)\s*$/i.test(inside)) {
    return {
      problem: `${where} has more than a type: ${quote(typeText.trim())}. Put what is allowed, and "Key" or "Required", in a place of its own.`,
    };
  }
  const type = isFilled(typeText) ? readType(typeText, database) : 'text';
  if (!type) {
    return {
      problem: `${where} has the type ${quote(typeText.trim())}. ${choices(TYPES)}`,
    };
  }
  const needed = readNeeded(neededText);
  if (!needed) {
    return {
      problem: `${where} has ${quote(neededText.trim())} for "needed". ${choices(NEEDED)}`,
    };
  }
  return { type, needed };
}

const badDatabase = (where, text) =>
  `${where} has the database ${quote(text.trim())}. ${choices(databaseWords)}`;

// The rows of a CSV file as { rows, unused, unnamed }, or { problem } in words.
export function readRows(text) {
  const table = readTable(text, {
    columns: CSV_COLUMNS.map(({ label }) => label),
    required: REQUIRED,
    references: CSV_COLUMNS.filter((column) => column.isReference).map(
      ({ label }) => label,
    ),
  });
  if (table.status === 'missing') {
    const names = table.missing.map((name) => `"${name}"`).join(' or ');
    return { problem: `The file has no ${names} column. Nothing was added.` };
  }
  if (table.rows.length === 0) {
    return { problem: 'There are no tables in the file. Nothing was added.' };
  }
  return table;
}

const NUMBER = 'table number';
const SHARED = ['table', 'name in the database', 'database'];

function tableFromRows(group) {
  const get = (row, column) => row.values[column] ?? '';
  let problem = null;
  // An empty cell means the same as the rows of the table that have it.
  const shared = Object.fromEntries(
    SHARED.map((column) => {
      const filled = group.filter((row) => isFilled(get(row, column)));
      const [first] = filled;
      const same = (row) =>
        column === 'database'
          ? readDatabase(get(row, column))
          : get(row, column).trim();
      const other = filled.find((row) => same(row) !== same(first));
      if (other) {
        const link = isFilled(get(other, NUMBER)) ? 'table number' : 'title';
        problem ??= `Rows ${first.number} and ${other.number} have the same ${link}, but "${column}" is different.`;
      }
      return [column, first ? get(first, column) : ''];
    }),
  );
  const database = readDatabase(shared.database);
  if (!database) {
    const row = group.find((one) => isFilled(get(one, 'database')));
    problem ??= badDatabase(`Row ${row.number}`, shared.database);
  }
  const columns = [];
  for (const row of group) {
    problem ??= rowProblem(row);
    const [name, type, needed, allowed, foundIn, notChecked] = [
      'column',
      'type',
      'needed',
      'allowed values',
      'found in',
      'not checked because',
    ].map((column) => get(row, column));
    const all = [name, type, needed, allowed, foundIn, notChecked];
    if (!all.some(isFilled)) continue; // How a table without columns is saved.
    const { problem: badChoice, ...read } = readChoices(
      type,
      needed,
      database,
      `Row ${row.number}`,
    );
    problem ??= badChoice;
    columns.push({
      name,
      ...read,
      allowed,
      foundIn,
      notChecked,
      place: `row ${row.number}`,
    });
  }
  return toFound({
    heading: shared.table,
    name: shared['name in the database'],
    database,
    columns,
    problem,
  });
}

export function tablesFromCsv(text) {
  const { rows, unused, unnamed, problem } = readRows(text);
  if (problem) return { problem };
  const groups = groupRows(rows, {
    numberColumn: NUMBER,
    sharedColumns: ['table'],
  });
  return { found: groups.map(tableFromRows), unused, unnamed };
}

// Agents write names and values as code. "Copy as Markdown" marks a backtick that
// was typed, so one without a mark is not part of the text.
const withoutCode = (text) => text.replace(/(?<!\\)`([^`]*)(?<!\\)`/g, '$1');

// "Table: sales.orders. Database: MySQL.", and the ways an agent may write it.
const TABLE_FORM =
  /^\**Table\**:\**\s*(.*?)(?:\s+\**Database\**:\**\s*(.*?))?$/i;

// "**status.** Text. Required.", also with a colon or without a period.
const COLUMN_FORM = /^\*\*(.+?)(?:[.:]\*\*|\*\*[.:]?)(?:\s+(.*))?$/;

// A label that was typed has a mark before its colon, so it does not match.
const LABEL_FORM = new RegExp(
  `(?:^|\\s)\\**(${Object.values(LABELS).join('|')})\\**:\\**`,
  'gi',
);
const partOf = (label) =>
  Object.keys(LABELS).find(
    (part) => LABELS[part].toLowerCase() === label.toLowerCase(),
  );

// "Copy as Markdown" ends a text with a period of its own. A period that was
// typed has a mark, and "..." is never one of ours.
const withoutPeriod = (text) =>
  text.trim().replace(/(?<!\\)((?:\\\\)*\\[\\.])\.$|(?<![\\.])\.$/, '$1');
// "Allowed: a, b. Required." says it in the wrong place. A typed one has a mark.
const NEEDED_LATE = /(?<!\\)\.\s+\**(key|required|optional)\**\.?\s*$/i;

const plainPart = (text) => toPlainText(withoutPeriod(text));
const plainName = (text) =>
  text.replace(/\.$/, '').trim().toLowerCase() === NO_NAME
    ? ''
    : oneLine(plainPart(text));

// One line as { column }, or { problem } in words.
function columnFromPoint(typed, database) {
  const point = withoutCode(typed);
  const match = point.match(COLUMN_FORM);
  if (!match) {
    return {
      problem: `This is not a column in the right form: ${quote(point)}`,
    };
  }
  const [, nameText, rest = ''] = match;
  const labels = [...rest.matchAll(LABEL_FORM)].filter(
    ({ index, 1: label }) =>
      // In other letters it only counts at the start of a sentence, because
      // it is more likely to be text.
      Object.values(LABELS).includes(label) ||
      /(^|[.!?])$/.test(rest.slice(0, index).trim()),
  );
  const parts = {};
  for (const [index, label] of labels.entries()) {
    const part = partOf(label[1]);
    if (part in parts) {
      return {
        problem: `"${LABELS[part]}:" is there more than once. Put a backslash before the colon of one that is part of the text: ${quote(point)}`,
      };
    }
    const text = rest.slice(
      label.index + label[0].length,
      labels[index + 1]?.index,
    );
    const late = text.match(NEEDED_LATE)?.[1];
    if (late) {
      return {
        problem: `Put "${late}" right after the type, not after "${LABELS[part]}:": ${quote(point)}`,
      };
    }
    parts[part] = plainPart(text);
  }
  const head = toPlainText(rest.slice(0, labels[0]?.index))
    .replace(/,\s*(key|required|optional)\.?$/i, '. $1')
    .split(/\.(?:\s+|$)/)
    .map((words) => words.trim())
    .filter(Boolean);
  const name = plainName(nameText);
  const where = name ? `The column ${quote(name)}` : 'A column without a name';
  if (head.length > 2) {
    return {
      problem: `${where} has more than a type and "needed": ${quote(point)}`,
    };
  }
  const { problem, ...read } = readChoices(
    head[0] ?? '',
    head[1] ?? '',
    database,
    where,
  );
  if (problem) return { problem };
  return { column: { name, ...read, ...parts } };
}

function tableFromSection({ heading, paragraphs, points }) {
  const [first = '', ...others] = paragraphs;
  const match = withoutCode(first)
    // A comma between the two is not part of the name.
    .replace(/,(?=\s+\**Database\**:)/i, '')
    .match(TABLE_FORM);
  const stray = match ? others[0] : (others[0] ?? first);
  const databaseText = plainPart(match?.[2] ?? '');
  const database = readDatabase(databaseText);
  const found = points.map((point) => columnFromPoint(point, database));
  return toFound({
    heading: toPlainText(heading),
    name: plainName(match?.[1] ?? ''),
    database,
    columns: found
      .filter(({ column }) => column)
      .map(({ column }) => ({
        ...newColumn(''),
        ...column,
        place: 'a column without a name',
      })),
    problem:
      (stray ? `This is not part of a table: ${quote(stray)}` : undefined) ??
      (database ? undefined : badDatabase('It', databaseText)) ??
      found.find((one) => one.problem)?.problem,
  });
}

// An agent may add SQL in a code block of its own, after the one with tables. SQL
// can have a "#" at the start of a line too, so what the block is called counts.
function withoutSql(text) {
  const isNamedSql = (block) => /^\s*```.*sql/i.test(block);
  const isSql = (block) =>
    isNamedSql(block) || !/^\s*#+\s/m.test(block.replace(/^.*\n/, ''));
  const blocks = text.match(CODE_BLOCK) ?? [];
  // With the tables outside a block, one without a name can still be part of them.
  const isLeftOut = blocks.every(isSql) ? isNamedSql : isSql;
  return text.replace(CODE_BLOCK, (block) => (isLeftOut(block) ? '' : block));
}
const CODE_BLOCK = /^[ \t]*```[^\n]*\n[^]*?^[ \t]*```[ \t]*$/gm;

// The table of checks is worked out from the columns, so it is not read. Any
// other table stands apart, so that it is named and not taken for a column.
function withoutChecks(text) {
  let isChecks = false;
  let wasTable = false;
  const lines = [];
  for (const line of text.split(/\r\n?|\n/)) {
    const isTable = /^\s*\|/.test(line);
    if (isTable && !wasTable) {
      isChecks = /^\s*\|[^|]*\|\s*\**checks?\**\s*\|?\s*$/i.test(line);
      lines.push('');
    }
    if (!isTable || !isChecks) lines.push(line);
    wasTable = isTable;
  }
  return lines.join('\n');
}

export function tablesFromText(text) {
  const { sections, leftOut } = readMarkdown(withoutChecks(withoutSql(text)));
  if (sections.length === 0) {
    return {
      problem:
        'No tables were found. Each one starts with a heading, such as "## Orders". Nothing was added.',
    };
  }
  return { found: sections.map(tableFromSection), leftOut };
}

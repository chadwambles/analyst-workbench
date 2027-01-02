// Reads work back into a tool with fields and tables: a CSV, copied Markdown, a
// backup, and rows to add to a table. See work.js for what a sheet is, and out.js
// for the formats. Nothing is added here. An item with any problem is left out
// as a whole.
import { cutText } from '../cutText.js';
import {
  groupRows,
  insideCodeBlocks,
  isFence,
  isHeading,
  lengthProblem,
  readCells,
  readTable,
  rowProblem,
  toPlainText,
  withoutMark,
} from '../import.js';
import {
  columnOf,
  csvColumns,
  inFiles,
  noRows,
  numberName,
  ROW,
  toLabel,
  workedFields,
  workedRows,
} from './out.js';
import {
  addRows,
  createItem,
  inFormat,
  isFilled,
  isReady,
  isSameText,
  isSavedWork,
  newRow,
  TITLE_LIMIT,
  withNewParts,
} from './work.js';

const quote = (text) =>
  `"${text.length > 60 ? `${cutText(text, 60)}...` : text}"`;
export const oneLine = (text) => text.trim().replace(/\s*[\r\n]+\s*/g, ' ');
// Word processors and AI agents write a curly apostrophe.
const lower = (text) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'");
const listWords = (words) => {
  const quoted = words.map((one) => `"${one}"`);
  return quoted.length > 1
    ? `${quoted.slice(0, -1).join(', ')} or ${quoted.at(-1)}`
    : quoted[0];
};
const tablesOf = (sheet) => Object.entries(sheet.tables);
const count = ({ item, items }, number) =>
  `${number} ${number === 1 ? item : items}`;

// The value of a typed choice, as { value } or { problem }.
function readChoice({ name, choices, start = '', also = {} }, text) {
  if (!isFilled(text)) return { value: start };
  const [value] =
    Object.entries(choices).find(
      ([key, words]) => isSameText(words, text) || lower(text) === lower(key),
    ) ?? [];
  const other = Object.keys(also).find((words) => isSameText(words, text));
  if (value ?? other) return { value: value ?? also[other] };
  // "Partly.", as an agent can write it.
  if (/[^.]\.\s*$/.test(text))
    return readChoice(
      { name, choices, start, also },
      text.trimEnd().slice(0, -1),
    );
  return {
    problem: `${quote(text.trim())} is not known for "${toLabel(name)}". It can be ${listWords(Object.values(choices))}.`,
  };
}

// The row that "2. Approved", "2" or "Approved" means. Rows may have been
// sorted since, so a name that fits only one row counts for more than a number.
function readRow({ tables }, { rowOf, empty, byNumber: isNumber }, text, rows) {
  if (!isFilled(text)) return { value: '' };
  const { item, items, parts } = tables[rowOf];
  const [part] = Object.keys(parts);
  const isNamed = (name) => rows.filter((row) => isSameText(row[part], name));
  const [, number, dot, name = ''] =
    text
      .trim()
      .replace(new RegExp(`^${item} (?=\\d+$)`, 'i'), '')
      .match(/^(\d+)(?:(\.)(?:\s+(.*))?)?$/) ?? [];
  const byNumber = rows[Number(number) - 1];
  // Files have only the number, and a row can be named "1" too.
  if (isNumber && byNumber && !name) return { value: byNumber.id };
  // Exactly as the tool writes it, so that comes before a row with this name.
  if (byNumber && dot && isSameText(byNumber[part], name)) {
    return { value: byNumber.id };
  }
  const whole = isNamed(text);
  if (whole.length === 1) return { value: whole[0].id };
  if (byNumber && !name) return { value: byNumber.id };
  const byName = name ? isNamed(name) : [];
  if (byName.length === 1) return { value: byName[0].id };
  if (whole.length === 0 && empty && isSameText(text, empty)) {
    return { value: '' };
  }
  return {
    problem:
      whole.length > 1
        ? `${quote(text.trim())} is the name of more than one ${item}. Use its number.`
        : `${quote(text.trim())} is not one of the ${items}.`,
  };
}

// texts: { [part]: text }. Returns { parts } with choices as values, or { problem }.
// Parts that hold a row are read later, when all rows are there.
function readParts(shapes, texts) {
  const parts = {};
  for (const [part, shape] of Object.entries(shapes)) {
    if (shape.isOnlySaved) {
      parts[part] = shape.start ?? '';
      continue;
    }
    // Code keeps its lines.
    const text = shape.isCode
      ? (texts[part] ?? '').replace(/\r\n?/g, '\n')
      : oneLine(texts[part] ?? '');
    const problem = lengthProblem([
      {
        name: `"${toLabel(shape.name)}"`,
        text,
        limit: shape.limit ?? Infinity,
      },
    ]);
    if (problem) return { problem };
    if (shape.isNeeded && !isFilled(text)) {
      return { problem: `"${toLabel(shape.name)}" is empty.` };
    }
    if (shape.isWhole && isFilled(text) && !/^\d+$/.test(text.trim())) {
      return {
        problem: `${quote(text.trim())} is not a whole number, and "${toLabel(shape.name)}" needs one.`,
      };
    }
    // Empty in a file: what a new one starts with.
    if (!shape.choices)
      parts[part] = isFilled(text) ? text : (shape.start ?? '');
    else {
      const read = readChoice(shape, text);
      if (read.problem) return read;
      parts[part] = read.value;
    }
  }
  return { parts };
}

// Adds a row to another table for each name that a part with adds has and that isn't
// there yet. In the order they come. A number means a row that was there before: with
// none, "Lane 1" and "2027" are names. Returns the item, or { problem }.
function withNewRows(sheet, item, table, rows, makeId) {
  let next = item;
  for (const [part, { rowOf, adds }] of Object.entries(
    sheet.tables[table].parts,
  )) {
    if (!adds) continue;
    const own = sheet.tables[rowOf];
    const [name] = Object.keys(own.parts);
    const before = item[rowOf];
    for (const [index, { [part]: text }] of rows.entries()) {
      const read = readRow(sheet, { rowOf }, text, before);
      if (!read.problem) continue;
      if (next[rowOf].some((row) => isSameText(row[name], text))) continue;
      // One that is written as a number and isn't there is a mistake.
      if (before.length > 0 && /^\d+(\.|$)/.test(text.trim())) {
        return { problem: read.problem, index };
      }
      const long = lengthProblem([
        {
          name: `"${toLabel(own.parts[name].name)}"`,
          text,
          limit: own.parts[name].limit,
        },
      ]);
      if (long) return { problem: long };
      next = addRows(next, rowOf, [
        newRow(sheet, rowOf, makeId(), { [name]: text }),
      ]);
    }
    const many = tooMany(sheet, rowOf, next[rowOf].length);
    if (many) return { problem: many };
  }
  return { item: next };
}

// Puts the ids of rows where their names were typed. Returns { rows } or { problem }.
function linkRows(sheet, table, rows, rowsOf, where) {
  const links = Object.entries(sheet.tables[table].parts).filter(
    ([, { rowOf }]) => rowOf,
  );
  const linked = [];
  for (const [index, row] of rows.entries()) {
    const next = { ...row };
    for (const [part, shape] of links) {
      const read = readRow(sheet, shape, row[part], rowsOf[shape.rowOf]);
      if (read.problem) return { problem: `${where(index)}${read.problem}` };
      next[part] = read.value;
    }
    linked.push(next);
  }
  return { rows: linked };
}

const tooMany = (sheet, table, number) => {
  const { limit, items } = sheet.tables[table];
  return number > limit
    ? `There are ${number} ${items}. The limit is ${limit}.`
    : null;
};

// A tool can put right what was read, such as a word that means "nothing here".
// It can also say what is wrong with it.
const settled = ({ settle }, item) => (settle ? settle(item) : item);

// What a file calls the parts of a kind that isn't open here.
const closedNames = ({ closed }) =>
  closed ? [closed.field.name, ...closed.columns] : [];

// Why an item is of a kind that isn't open here, or null. found: [{ [name]: text }], what
// the file has under those names. hasMoved: cells can be under the wrong heading.
function closedProblem({ closed }, found, hasMoved) {
  if (!closed) return null;
  const { field, columns, says, why } = closed;
  const said =
    found.map((texts) => texts[field.name] ?? '').find(isFilled) ?? '';
  const hasMore = found.some((texts) =>
    columns.some((name) => isFilled(texts[name] ?? '')),
  );
  if ((hasMore && !hasMoved) || says.some((words) => isSameText(words, said))) {
    return why;
  }
  return readChoice(field, said).problem ?? null;
}

// title and texts of the fields, and rows: { [table]: [{ texts, where }] }, where
// where is where it was in the file, in words. Returns what ImportPanel shows.
export function itemFrom(
  sheet,
  { title: typed, fields, rows, listed = [], problem },
) {
  const title = oneLine(typed) || sheet.untitled;
  const sayNo = (reason) => ({ title, problem: reason });
  if (problem) return sayNo(problem);
  const long = lengthProblem([
    { name: 'The title', text: title, limit: TITLE_LIMIT },
  ]);
  if (long) return sayNo(long);
  const own = readParts(sheet.fields, fields);
  if (own.problem) return sayNo(own.problem);

  // addImported gives it its real ids.
  let item = { ...createItem(sheet, '', ''), title, ...own.parts };
  for (const [table] of tablesOf(sheet)) {
    const given = rows[table] ?? [];
    const many = tooMany(sheet, table, given.length);
    if (many) return sayNo(many);
    const read = given.map(({ texts, where }) => {
      const { parts, problem: wrong } = readParts(
        sheet.tables[table].parts,
        texts,
      );
      return { parts, problem: wrong && `${where}${wrong}` };
    });
    const bad = read.find((one) => one.problem);
    if (bad) return sayNo(bad.problem);
    item = addRows(
      item,
      table,
      read.map(({ parts }, index) =>
        newRow(sheet, table, `${table}-${index + 1}`, parts),
      ),
    );
  }
  let added = 0;
  for (const [table] of tablesOf(sheet)) {
    const more = withNewRows(sheet, item, table, item[table], () => {
      added += 1;
      return `added-${added}`;
    });
    if (more.problem) {
      const where = rows[table]?.[more.index]?.where ?? '';
      return sayNo(`${where}${more.problem}`);
    }
    item = more.item;
  }
  for (const [table] of tablesOf(sheet)) {
    const linked = linkRows(
      sheet,
      table,
      item[table],
      item,
      (index) => rows[table][index].where,
    );
    if (linked.problem) return sayNo(linked.problem);
    item = { ...item, [table]: linked.rows };
  }
  item = settled(sheet, item);
  // From settle(item), or from refuse(item): a reason of the tool's own, or null.
  const refused = item.problem ?? sheet.refuse?.(item);
  if (refused) return sayNo(refused);
  const status = sheet.status(item);
  const words = tablesOf(sheet).map(([table, names]) =>
    count(names, item[table].filter(names.isCounted ?? Boolean).length),
  );
  return {
    title,
    detail: [
      words.length > 0 && `${words.join(', ')}.`,
      sheet.about?.(item),
      aboutListed(sheet, item, listed),
    ]
      .filter(Boolean)
      .join(' '),
    status,
    ready: isReady(sheet, status),
    value: item,
  };
}

// What stood in a list that the tool works out and isn't from the tool, in words.
function aboutListed({ worked }, item, listed) {
  const own = Object.values(worked?.lists ?? {}).flatMap((get) => get(item));
  const others = listed.filter((text) =>
    own.every((words) => !isSameText(words, text)),
  );
  if (others.length === 0) return '';
  const more = others.length - 2;
  return `Left out, because the lists are worked out here: ${others
    .slice(0, 2)
    .map((text) => quote(text))
    .join(' ')}${more > 0 ? ` and ${more} more` : ''}.`;
}

// Which table a row of the CSV belongs to: { table }, { problem }, or {} for an
// item without rows.
function tableOfRow(sheet, values) {
  const all = tablesOf(sheet);
  // Without a word in the column for the kind, "row" can still say it: "step 1".
  const isInKind = isFilled(values[sheet.rowKind] ?? '');
  const column = isInKind ? sheet.rowKind : ROW;
  const said = lower(values[column] ?? '').replace(/\s*\d*$/, '');
  const byName = all.find(([, { item }]) => item === said);
  if (byName) return { table: byName[0] };
  const filled = all.flatMap(([, { parts }]) =>
    Object.values(parts)
      .map(columnOf)
      .filter((name) => isFilled(values[name] ?? '')),
  );
  if (said) {
    return {
      problem: `${quote(values[column])} is not known for "${toLabel(column)}". It can be ${listWords(all.map(([, { item }]) => (isInKind ? item : `${item} 1`)))}.`,
    };
  }
  if (all.length === 1) {
    return isFilled(values[ROW] ?? '') || filled.length > 0
      ? { table: all[0][0] }
      : {};
  }
  if (filled.length === 0) return {};
  const fits = all.filter(([, { parts }]) =>
    filled.every((name) =>
      Object.values(parts).some((shape) => columnOf(shape) === name),
    ),
  );
  const [fit] =
    fits.length === 1 ? fits : fits.filter(([name]) => name === sheet.usual);
  return fit
    ? { table: fit[0] }
    : {
        problem: sheet.rowKind
          ? `Say in "${toLabel(sheet.rowKind)}" what it is, such as "${all[0][1].item}".`
          : `Say in "${toLabel(ROW)}" what it is, such as "${all[0][1].item} 1".`,
      };
}

// "Use case" sounds as if it starts with a y.
const withArticle = (words) =>
  `${/^(?!use\b)[aeiou]/i.test(words) ? 'an' : 'a'} ${words}`;

// Text in a column that only another table has: a problem in words, or null.
function strayCell(sheet, table, values) {
  const namesOf = ({ parts }) => Object.values(parts).map(columnOf);
  const own = namesOf(sheet.tables[table]);
  const stray = Object.values(sheet.tables)
    .flatMap(namesOf)
    .find((name) => !own.includes(name) && isFilled(values[name] ?? ''));
  return stray
    ? `${quote(values[stray])} is under "${toLabel(stray)}", which is not for ${withArticle(sheet.tables[table].item)}.`
    : null;
}

// Other rows can point to these by number, so they go in the order of their own
// numbers when a spreadsheet has sorted them. Rows without a number, or with one
// that is there twice, stay as they are.
function inOwnOrder(sheet, table, rows) {
  const isLinked = tablesOf(sheet).some(([, { parts }]) =>
    Object.values(parts).some(({ rowOf }) => rowOf === table),
  );
  const numbers = rows.map(({ said }) => Number(said.match(/\d+$/)?.[0]));
  return isLinked &&
    !numbers.some(Number.isNaN) &&
    new Set(numbers).size === rows.length
    ? rows.toSorted(
        (a, b) => numbers[rows.indexOf(a)] - numbers[rows.indexOf(b)],
      )
    : rows;
}

function itemFromRows(sheet, group) {
  const partsOf = (shapes, get) =>
    Object.fromEntries(
      Object.entries(shapes).map(([part, shape]) => [
        part,
        get(columnOf(shape)),
      ]),
    );
  const rows = {};
  // A comma without quotes moves the cells after it, so this comes first.
  let problem = group.map(rowProblem).find(Boolean) ?? null;
  const closed = closedProblem(
    sheet,
    group.map(({ values }) => values),
    problem !== null,
  );
  if (closed) {
    return itemFrom(sheet, {
      title: group[0].values[sheet.column] ?? '',
      problem: closed,
    });
  }
  // An empty cell means the same as the rows of the item that have it.
  const readShared = (name) => {
    const get = ({ values }) => oneLine(values[name] ?? '');
    const filled = group.filter((row) => isFilled(get(row)));
    const [first] = filled;
    // A choice can be typed in any letter case.
    const isChoice = Object.values(sheet.fields).some(
      (part) => columnOf(part) === name && part.choices,
    );
    const same = (row) => (isChoice ? get(row).toLowerCase() : get(row));
    const other = filled.find((row) => same(row) !== same(first));
    if (other) {
      const link = isFilled(other.values[numberName(sheet)] ?? '')
        ? numberName(sheet)
        : 'title';
      problem ??= `Rows ${first.number} and ${other.number} have the same ${link}, but "${name}" is different.`;
    }
    return first?.values[name] ?? '';
  };
  const title = readShared(sheet.column);
  const fields = partsOf(sheet.fields, readShared);
  for (const row of group) {
    const where = `Row ${row.number}: `;
    const own = tableOfRow(sheet, row.values);
    const wrong =
      own.problem ?? (own.table && strayCell(sheet, own.table, row.values));
    if (wrong) problem ??= `${where}${wrong}`;
    if (!own.table) continue;
    rows[own.table] ??= [];
    rows[own.table].push({
      where,
      said: (row.values[ROW] ?? '').trim(),
      texts: partsOf(
        sheet.tables[own.table].parts,
        (name) => row.values[name] ?? '',
      ),
    });
  }
  for (const table of Object.keys(rows)) {
    rows[table] = inOwnOrder(sheet, table, rows[table]);
  }
  return itemFrom(sheet, { title, fields, rows, problem });
}

// Whether every row of an item has the same text in the needed column. It hasn't when that
// is a column of a table.
const isNeededShared = ({ required, fields }) =>
  Object.values(fields).some((part) => columnOf(part) === required);

// An empty cell in the needed column means the same as the row above it, when that has
// the same title and number.
function withNeeded(sheet, rows) {
  const { required, column } = sheet;
  if (!isNeededShared(sheet)) return rows;
  const cell = (row, name) => row?.values[name]?.trim() ?? '';
  let above;
  return rows.map((row) => {
    const isSame = [column, numberName(sheet)].every(
      (name) => cell(row, name) === cell(above, name),
    );
    if (cell(row, required) === '' && above && isSame)
      row = {
        ...row,
        values: { ...row.values, [required]: above.values[required] },
      };
    above = row;
    return row;
  });
}

export function fromCsv(given, text) {
  const sheet = inFormat(given, 'csv');
  const columns = [
    ...csvColumns(sheet),
    ...closedNames(sheet).map((label) => ({ label })),
  ];
  const required = [sheet.required ?? sheet.column];
  const table = readTable(text, {
    columns: columns.map(({ label }) => label),
    required,
    references: columns
      .filter(({ isReference }) => isReference)
      .map(({ label }) => label),
  });
  if (table.status === 'missing') {
    return {
      problem: `The file has no "${table.missing[0]}" column. Nothing was added.`,
    };
  }
  if (table.rows.length === 0) {
    return {
      problem: `There are no ${sheet.items} in the file. Nothing was added.`,
    };
  }
  const groups =
    tablesOf(sheet).length === 0
      ? table.rows.map((row) => [row])
      : groupRows(withNeeded(sheet, table.rows), {
          numberColumn: numberName(sheet),
          // Another text in the needed column is another item, also with the same title.
          sharedColumns: [
            sheet.column,
            ...(isNeededShared(sheet) ? [sheet.required] : []),
          ],
        });
  return {
    found: groups.map((group) => itemFromRows(sheet, group)),
    unused: table.unused,
    unnamed: table.unnamed,
  };
}

// The cells of a line of a Markdown table. "\|" is text.
function cellsOf(line) {
  const cells = [''];
  const inside = line
    .trim()
    .replace(/^\|/, '')
    .replace(/((?:^|[^\\])(?:\\\\)*)\|$/, '$1');
  for (const [part] of inside.matchAll(/\\.|\||[^\\|]+|\\$/g)) {
    if (part === '|') cells.push('');
    else cells[cells.length - 1] += part;
  }
  return cells.map((cell) => toPlainText(cell));
}

const isTableLine = (line) => /^\s*\|/.test(line);
const isRule = (line) => /^\s*\|?(\s*:?-+:?\s*\|)+\s*(:?-+:?)?\s*$/.test(line);
const escapeForRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The headings of a table: { table, places: [part or null] } or { problem }.
function readHeader(sheet, cells, underHeading) {
  const fits = tablesOf(sheet)
    .filter(([table]) => !underHeading || table === underHeading)
    .map(([table, { parts }]) => {
      const worked = workedRows(sheet, table).map(([name]) => name);
      const places = cells.map((cell) => {
        const part = Object.keys(inFiles(parts)).find((one) =>
          isSameText(parts[one].name, cell),
        );
        if (part) return part;
        return worked.some((name) => isSameText(name, cell)) ? null : undefined;
      });
      return { table, places };
    });
  const known = ({ places }) => places.filter((part) => part !== undefined);
  const best = fits.reduce((a, b) =>
    known(b).length > known(a).length ? b : a,
  );
  const strange = best.places.indexOf(undefined);
  if (strange !== -1) {
    return {
      problem: `${quote(cells[strange])} is not a column of the ${sheet.tables[best.table].items}.`,
    };
  }
  const parts = best.places.filter(Boolean);
  return new Set(parts).size < parts.length
    ? { problem: 'A column appears more than once.' }
    : best;
}

// A line of the numbered list that the tool worked out.
const isStep = ({ worked }, line) => {
  const [, step] = /^\s*\d+[.)]\s(.*)$/s.exec(line) ?? [];
  if (step === undefined) return false;
  return worked.isStep?.(step) ?? /:\s/.test(step);
};

// A line with what the tool worked out, such as "Together: USD 412.00". With other words
// behind the name it is a note of somebody.
const AMOUNT = '.{0,3}\\s*\\d[\\d.,]*';
const IS_AMOUNT = new RegExp(
  `^${AMOUNT}(?: to ${AMOUNT})?(?: an? (?:month|year))?\\.?$`,
  'u',
);
const isResult = ({ worked }, line) => {
  const [name, ...after] = line.replaceAll('*', '').split(':');
  return (
    Object.keys(worked?.results ?? {}).some((own) => isSameText(name, own)) &&
    IS_AMOUNT.test(after.join(':').trim())
  );
};

// "Speaks for AI:", above a list that the tool worked out.
const isListName = ({ worked }, line) =>
  line.code === undefined &&
  Object.keys(worked?.lists ?? {}).some((name) =>
    isSameText(line.replace(/[*:]+/g, ''), name),
  );

// lines: what is under one heading of an item.
function itemFromLines(sheet, heading, lines) {
  const names = [
    ...Object.entries(inFiles(sheet.fields)).map(([part, { name }]) => [
      name,
      part,
    ]),
    ...workedFields(sheet).map(([name]) => [name, null]),
    ...closedNames(sheet).map((name) => [name, null]),
  ];
  const said = {}; // By the name of the field.
  const partOf = new Map(names.map(([name, part]) => [lower(name), part]));
  // "- **Owner:** Shop", also with the colon outside, or without the marks.
  const field =
    names.length > 0 &&
    new RegExp(
      `^\\s*(?:(?:[-*+]${sheet.worked?.lists ? '|\\d+[.)]' : ''})\\s+)?\\*{0,2}(${names.map(([name]) => escapeForRegex(name).replaceAll("'", "['\u2018\u2019]")).join('|')})(?:\\*{0,2}:\\*{0,2}|(?<=\\?)\\*{0,2})(?:\\s+(.*))?$`,
      'i',
    );
  const fields = {};
  const rows = {};
  let problem = null;
  let header = null; // Of the table that the last line was in.
  let underHeading = null;
  let isPart = false;
  let isInList = false; // One that the tool worked out.
  const listed = [];
  const isNamed =
    names.length > 0 &&
    new RegExp(
      `^\\s*[-*+]\\s+(?:${names.map(([name]) => escapeForRegex(name)).join('|')}):\\s`,
      'i',
    );
  for (const line of lines) {
    const isText = line.code === undefined;
    if (isInList && isText && !isFilled(line)) continue;
    if (
      isInList &&
      isText &&
      /^\s*[-*+]\s+(?!\*\*)/.test(line) &&
      !(isNamed && isNamed.test(line))
    ) {
      listed.push(toPlainText(line.replace(/^\s*[-*+]\s+/, '')));
      continue;
    }
    isInList = isListName(sheet, line);
    if (isInList) continue;
    // Such as from an AI that writes everything in a table.
    if (isText && isTableLine(line) && tablesOf(sheet).length === 0) {
      isPart = true;
      problem ??= `This is not part of ${withArticle(sheet.item)}: ${quote(line.trim())}`;
      continue;
    }
    if (line.code !== undefined) {
      isPart = true;
      header = null;
      const [table, { code, item, isCode }] = codeOf(sheet);
      if (isCode && table in fields) {
        problem ??= `There is more than one code block.`;
      } else if (isCode) fields[table] = line.code;
      else if (rows[table]) problem ??= `There is more than one code block.`;
      else {
        // One empty line isn't the same as none.
        const typed = line.isBlank ? [{}] : code.toRows(line.code);
        rows[table] = typed.map((texts, index) => ({
          where: `${toLabel(item)} ${index + 1}: `,
          texts,
        }));
      }
    } else if (isHeading(line)) {
      underHeading = tableNamed(sheet, line);
      header = null;
      isPart = true;
    } else if (isTableLine(line)) {
      isPart = true;
      const cells = cellsOf(line);
      if (!header) {
        header =
          sheet.header?.(cells, rows) ?? readHeader(sheet, cells, underHeading);
        problem ??= header.problem ?? null;
        header.isNew = true;
      } else if (header.isNew && isRule(line)) header.isNew = false;
      else if (!header.problem) {
        header.isNew = false;
        const { table, places } = header;
        rows[table] ??= [];
        const where = `${toLabel(sheet.tables[table].item)} ${rows[table].length + 1}: `;
        if (cells.slice(places.length).some(isFilled)) {
          problem ??= `${where}It has more cells than the table has columns.`;
        }
        rows[table].push({
          where,
          texts: Object.fromEntries(
            places
              .map((part, index) => [part, cells[index] ?? ''])
              .filter(([part]) => part),
          ),
        });
      }
    } else if (isFilled(line)) {
      header = null;
      const match = field && line.match(field);
      if (match) {
        isPart = true;
        const part = partOf.get(lower(match[1]));
        said[lower(match[1])] = toPlainText(match[2] ?? '');
        if (part && part in fields) {
          problem ??= `"${toLabel(sheet.fields[part].name)}" appears more than once.`;
        }
        if (part) fields[part] = toPlainText(match[2] ?? '');
      } else if (
        [noRows(sheet), ...(sheet.nothing?.also ?? [])].some((words) =>
          isSameText(line, words),
        )
      )
        isPart = true;
      // The steps that the tool worked out, which come before the tables or under them.
      else if (
        sheet.worked?.steps &&
        (sheet.worked.isUnder || Object.keys(rows).length === 0) &&
        isStep(sheet, line)
      )
        continue;
      else if (isResult(sheet, line)) continue;
      else
        problem ??= `This is not part of ${withArticle(sheet.item)}: ${quote(line.trim())}`;
    } else header = null;
  }
  // Any other heading, with text under it or not.
  if (!isPart)
    return { title: toPlainText(heading), problem: '', isOther: true };
  return itemFrom(sheet, {
    title: toPlainText(heading),
    fields,
    rows,
    listed,
    problem: closedProblem(sheet, [said], false) ?? problem,
  });
}

// A heading of the third level or lower can name a table.
function tableNamed(sheet, line) {
  if (!/^\s*#{3,}\s/.test(line)) return null;
  const words = toPlainText(line.replace(/^\s*#+\s+/, ''));
  return (
    tablesOf(sheet).find(([, { items }]) => isSameText(items, words))?.[0] ??
    null
  );
}

const isClosedHeading = ({ closed }, line) =>
  /^\s*###/.test(line) &&
  closed?.headings.includes(lower(toPlainText(line.replace(/^[\s#]+/, ''))));

// The table or the field that is a code block in Markdown, if there is one:
// [name, table or shape].
const codeOf = (sheet) =>
  tablesOf(sheet).find(([, { code }]) => code) ??
  Object.entries(sheet.fields).find(([, { isCode }]) => isCode);

const markOf = (line) => /^\s*(`{3,}|~{3,})\s*(.*?)\s*$/.exec(line);
// Where the block that starts at a line ends, or -1.
function endOf(lines, at) {
  const [, fence] = markOf(lines[at]);
  const length = lines.slice(at + 1).findIndex((one) => {
    const [, end, more] = markOf(one) ?? [];
    return end?.[0] === fence[0] && end.length >= fence.length && !more;
  });
  return length === -1 ? -1 : at + 1 + length;
}

// AI agents put whole items in a longer block, with other text around it. Then only
// what is in such a block counts.
function insideLongBlocks(lines) {
  const inside = [];
  let leftOut = false;
  for (let at = 0; at < lines.length; at += 1) {
    const line = lines[at];
    const [, fence, words] = markOf(line) ?? [];
    const end = fence?.length > 3 ? endOf(lines, at) : -1;
    const own = end === -1 ? [] : lines.slice(at + 1, end);
    if (!words && own.some((one) => /^\s{0,3}#{1,2}\s/.test(one))) {
      inside.push(...own);
      at = end;
    } else {
      leftOut ||= isFilled(line);
      // The end of another block isn't the start of one.
      if (end !== -1) at = end;
    }
  }
  return inside.length > 0
    ? { lines: inside, leftOut }
    : { lines, leftOut: false };
}

// The lines, where each code block is one { code: text }. A block around everything, as
// AI agents write, only loses its fences.
// item: what out.js calls a block of a field, when its text has a line like a heading.
function withCode(lines, { language } = {}, item) {
  const all = [];
  // Whether the item that is being read has no code yet.
  let needsCode = false;
  for (let at = 0; at < lines.length; at += 1) {
    const line = lines[at];
    if (!isFence(line)) {
      if (/^\s{0,3}#{1,2}\s/.test(line)) needsCode = true;
      all.push(line);
      continue;
    }
    const [, , words] = markOf(line);
    const isMine = lower(words) === (language ?? item);
    const end = endOf(lines, at);
    const inside = end === -1 ? null : lines.slice(at + 1, end);
    // Without a language it is the code too, unless it holds a whole item.
    if (
      inside &&
      (isMine ||
        ((!words || !language) &&
          needsCode &&
          !inside.some((one) => /^\s*##\s/.test(one))))
    ) {
      all.push({
        code: inside.join('\n'),
        isBlank: inside.length === 1 && inside[0] === '',
      });
      needsCode = false;
      at = end;
    }
  }
  return all;
}

function hasOpenBlock(lines) {
  for (let at = 0; at < lines.length; at += 1) {
    if (!isFence(lines[at])) continue;
    at = endOf(lines, at);
    if (at === -1) return true;
  }
  return false;
}

export function fromText(given, text) {
  const sheet = inFormat(given, 'text');
  const typed = text.replace(/\r\n?/g, '\n').split('\n');
  const own = codeOf(sheet);
  const read = own ? insideLongBlocks(typed) : insideCodeBlocks(typed);
  if (own) read.lines = withCode(read.lines, own[1].code, sheet.item);
  const sections = [];
  let { leftOut } = read;
  for (const line of read.lines) {
    const isText = line.code === undefined;
    if (
      isText &&
      isHeading(line) &&
      !(
        sections.length > 0 &&
        (tableNamed(sheet, line) || isClosedHeading(sheet, line))
      )
    ) {
      sections.push({ heading: line.replace(/^\s*#+\s+/, ''), lines: [] });
    } else if (sections.length > 0) sections.at(-1).lines.push(line);
    else if (!isText || isFilled(line)) leftOut = true;
  }
  const found = sections.map(({ heading, lines }) =>
    itemFromLines(sheet, heading, lines),
  );
  if (found.every(({ isOther }) => isOther)) {
    if (own && sections.length > 0 && hasOpenBlock(typed)) {
      return {
        problem:
          "A code block isn't closed. Put ``` on a line of its own under the code. Nothing was added.",
      };
    }
    return {
      problem: `No ${sheet.items} were found. Each one starts with a heading, such as "## ${sheet.example}". Nothing was added.`,
    };
  }
  return {
    found: found.map(({ isOther, ...one }) =>
      isOther
        ? {
            title: one.title || sheet.untitled,
            problem: `There is no ${sheet.item} under this heading, only the heading or other text.`,
          }
        : one,
    ),
    leftOut,
  };
}

// Whether the numbers in front only number the lines. With more cells on a line,
// as from a spreadsheet, "29. March" is a date and "12. Sprint" a name, so there
// the numbers have to be 1, 2, 3.
function isNumberedList(lines) {
  if (lines.every(({ cells }) => cells.length === 1)) return true;
  const numbers = lines.map(({ cells }) =>
    Number(/^\s*(\d{1,3})[.)](\s|$)/.exec(cells[0])?.[1]),
  );
  // Word puts the number in a cell of its own.
  if (lines.every(({ cells }) => /^\s*\d{1,3}[.)]\s*$/.test(cells[0]))) {
    return true;
  }
  return (
    lines.length > 1 && numbers.every((number, index) => number === index + 1)
  );
}

// The cells of a line in a numbered list, without the number. Word puts a tab
// after it.
function withoutNumber(cells) {
  if (cells.length > 1 && /^\s*\d{1,3}[.)]\s*$/.test(cells[0])) {
    return cells.slice(1);
  }
  const [first, ...others] = cells;
  return [first.replace(/^\s*\d{1,3}[.)]\s+/, ''), ...others];
}

// Whether a pasted line holds the headings of the table. One word can be anything.
const isHeadings = (names, parts, cells) =>
  cells.filter(isFilled).length > 1 &&
  cells.every((cell, index) => {
    if (!isFilled(cell)) return true;
    const { name, label = name } = names.parts[parts[index]] ?? {};
    return name && (isSameText(cell, name) || isSameText(cell, label));
  });

// "Add several at once". Adds the pasted rows, all of them or none. Returns
// { item, ids, message }, or { problem } in words. makeId gives a new id each time.
export function addSeveral(sheet, item, table, text, makeId) {
  const names = sheet.tables[table];
  const marked = readCells(text).map(({ line, cells }) => ({
    line,
    cells: withoutMark(cells),
  }));
  const { rowOf, canStartWithNumber } = Object.values(names.parts)[0];
  // In front of a row of another table a number is the number of that row.
  const keepsNumbers = rowOf || (canStartWithNumber && !isNumberedList(marked));
  const typedLines = keepsNumbers
    ? marked
    : marked.map(({ line, cells }) => ({ line, cells: withoutNumber(cells) }));
  // An empty column in a spreadsheet is a column too.
  const width = Math.max(...typedLines.map(({ cells }) => cells.length));
  // Only those with a column on the screen.
  const parts =
    sheet.partsToPaste?.(item, table, width) ?? Object.keys(names.parts);
  const added = [];
  const lines = [];
  let note = '';
  const no = (line, problem) => ({
    problem: `Line ${line}: ${problem} Nothing was added.`,
  });
  for (const { line, cells } of typedLines) {
    if (!cells.some(isFilled)) continue;
    if (added.length === 0 && isHeadings(names, parts, cells)) {
      note = ' The line with the headings was left out.';
      continue;
    }
    if (cells.slice(parts.length).some(isFilled)) {
      return no(
        line,
        parts.length === 1
          ? 'There is more than one cell.'
          : `There are more than ${parts.length} cells.`,
      );
    }
    const read = readParts(
      names.parts,
      Object.fromEntries(parts.map((part, index) => [part, cells[index]])),
    );
    if (read.problem) return no(line, read.problem);
    added.push(newRow(sheet, table, makeId(), read.parts));
    lines.push(line);
  }
  if (added.length === 0) return { problem: 'There is nothing to add yet.' };
  const total = item[table].length + added.length;
  if (total > names.limit) {
    return {
      problem: `That would make ${total} ${names.items}. The limit is ${names.limit}. Nothing was added.`,
    };
  }
  const more = withNewRows(sheet, item, table, added, makeId);
  if (more.problem) {
    const where = more.index === undefined ? '' : `Line ${lines[more.index]}: `;
    return { problem: `${where}${more.problem} Nothing was added.` };
  }
  const linked = linkRows(
    sheet,
    table,
    added,
    addRows(more.item, table, added),
    (index) => `Line ${lines[index]}: `,
  );
  if (linked.problem)
    return { problem: `${linked.problem} Nothing was added.` };
  // Only what is new. The rows that were there stay as they are.
  const { [table]: rows } = settled(sheet, {
    ...more.item,
    [table]: linked.rows,
  });
  return {
    item: addRows(more.item, table, rows),
    ids: added.map(({ id }) => id),
    message: `Added ${count(names, added.length)}.${note}`,
  };
}

// Why a backup can't replace what is here, when it has items of a kind that isn't open.
// Or null.
export function closedInBackup({ key, closed }, text) {
  if (!closed) return null;
  try {
    const number = JSON.parse(text)[key].filter(
      (item) => item && closed.isIn(item),
    ).length;
    return number > 0 ? closed.inBackup(number) : null;
  } catch {
    return null;
  }
}

// The work in a backup file, or null if it is not one.
export function readBackup(sheet, text) {
  try {
    const data = withNewParts(sheet, JSON.parse(text));
    return isSavedWork(sheet, data) ? data : null;
  } catch {
    return null;
  }
}

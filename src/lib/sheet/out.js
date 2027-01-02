// The files and text that leave a tool with fields and tables. See work.js for
// what a sheet is. A sheet can add to it, for what the tool works out itself:
//
// worked: {
//   fields: { [name]: (item) => text }           in the CSV and in Markdown
//   rows: { [table]: { [name]: (item, row, saved) => text } }  saved: as it is without forFiles
//   isOnlyInCsv: the fields are not in Markdown
//   steps: (item) => [text]                      a numbered list, only in Markdown
//   isUnder: those steps come under the tables, and not above them
//   isStep: (text) => true for one of those, so import leaves it out. Without it, a step
//     has a colon in it
//   results: { [name]: (item) => text }          lines of their own under the tables, only in
//     Markdown, such as "Together: USD 412.00". One without text isn't there
//   lists: { [heading]: (item) => [text] }       lists under all the rest, only in Markdown.
//     One without a line isn't there
// }
// A field whose name is a question has no colon behind it in Markdown.
// Import knows these names and skips them.
// A sheet with rowKind: 'row kind' says in a column of that name which table a row is of,
// and its column "row" has only the number. Without it, "row" says both: "step 1".
import { toMarkdownText } from '../export.js';
import { inFormat, isFilled, isReady, isSameText } from './work.js';

export const ROW = 'row';
export const MISSING = 'missing';
export const numberName = ({ item, number = `${item} number` }) => number;
// The parts that files have.
export const inFiles = (shapes) =>
  Object.fromEntries(
    Object.entries(shapes).filter(([, { isOnlySaved }]) => !isOnlySaved),
  );
const forFiles = (sheet, item) => sheet.forFiles?.(item) ?? item;
// The column of the CSV that a part is in.
export const columnOf = ({ name, column = name }) => column;
export const toLabel = (name) => name[0].toUpperCase() + name.slice(1);
export const noRows = (sheet) =>
  sheet.nothing?.words ??
  `No ${(sheet.tables[sheet.main] ?? Object.values(sheet.tables)[0]).items} yet.`;

const tables = (sheet) => Object.entries(sheet.tables);
export const workedFields = ({ worked }) =>
  Object.entries(worked?.fields ?? {});
export const workedRows = ({ worked }, table) =>
  Object.entries(worked?.rows?.[table] ?? {});

// A row of another table in words, such as "2. Approved". The name is in its first
// part. Import goes by both. isName: only "Approved", when no other row has that name
// and it can't be read as a number.
function rowWords(sheet, item, table, id, isName) {
  const index = item[table].findIndex((row) => row.id === id);
  if (index === -1) return '';
  const [part] = Object.keys(sheet.tables[table].parts);
  const name = item[table][index][part].trim();
  const isAlone =
    isFilled(name) &&
    !/^\d+(\.|$)/.test(name) &&
    item[table].filter((row) => isSameText(row[part], name)).length === 1;
  return isName && isAlone ? name : `${index + 1}. ${name}`.trim();
}

// What a part says to people.
export function wordsOf(
  sheet,
  item,
  { choices, rowOf, isName, byNumber },
  value,
) {
  if (byNumber) {
    const index = item[rowOf].findIndex(({ id }) => id === value);
    return index === -1 ? '' : String(index + 1);
  }
  if (rowOf) return rowWords(sheet, item, rowOf, value, isName);
  return choices ? (choices[value] ?? '') : value;
}

// A number that Excel leaves as it is.
const isPlainNumber = (text) =>
  /^(0|-?[1-9]\d{0,8}|-?0(?=\.))(\.\d?[1-9])?$/.test(text);

// { key, label, isReference } for toCsv. A name that two tables share is one column.
export function csvColumns(given) {
  const sheet = inFormat(given, 'csv');
  const fields = Object.values(inFiles(sheet.fields));
  const shapes = [
    { name: sheet.column },
    ...fields.filter(({ isLast }) => !isLast),
    ...(sheet.rowKind ? [{ name: sheet.rowKind, isOurs: true }] : []),
    ...(sheet.hasNoRow ? [] : [{ name: ROW, isOurs: true }]),
    ...tables(sheet).flatMap(([, { parts }]) => Object.values(inFiles(parts))),
    ...fields.filter(({ isLast }) => isLast),
    // The words of a dropdown are the tool's own.
  ].map((shape) => (shape.choices ? { ...shape, isOurs: true } : shape));
  const worked = [
    ...workedFields(sheet),
    ...tables(sheet).flatMap(([table]) => workedRows(sheet, table)),
  ].map(([name]) => name);
  const columns = new Map();
  for (const shape of shapes) {
    const { isNumber, isOurs, isLater } = shape;
    if (isLater) continue;
    const name = columnOf(shape);
    const old = columns.get(name);
    columns.set(name, {
      key: name,
      label: name,
      isReference:
        !isOurs &&
        (isNumber && old?.isReference !== true
          ? (text) => !isPlainNumber(text)
          : true),
    });
  }
  for (const name of [...worked, MISSING, numberName(sheet)]) {
    columns.set(name, { key: name, label: name });
  }
  return [...columns.values()];
}

// toName: columnOf for the CSV.
const named = (sheet, item, shapes, holder, toName = ({ name }) => name) =>
  Object.entries(inFiles(shapes)).map(([part, shape]) => [
    toName(shape),
    wordsOf(sheet, item, shape, holder[part]),
    shape,
  ]);

// One row for each row of each table. An item without any gets a row of its own.
// The number keeps two with the same title apart when they come back.
export const csvRows = (given, data) => rowsFor(inFormat(given, 'csv'), data);
const rowsFor = (sheet, data) =>
  data[sheet.key].flatMap((saved, index) => {
    const status = sheet.status(saved);
    const item = forFiles(sheet, saved);
    const shared = {
      [sheet.column]: item.title,
      ...Object.fromEntries(named(sheet, item, sheet.fields, item, columnOf)),
      ...Object.fromEntries(
        workedFields(sheet).map(([name, work]) => [name, work(saved)]),
      ),
      [MISSING]: isReady(sheet, status) ? '' : status,
      [numberName(sheet)]: index + 1,
    };
    const rows = tables(sheet).flatMap(([table, { item: one, parts }]) =>
      item[table].map((row, place) => ({
        ...shared,
        ...(sheet.rowKind && { [sheet.rowKind]: one }),
        ...(!sheet.hasNoRow && {
          [ROW]:
            !sheet.rowKind && (tables(sheet).length > 1 || sheet.saysRow)
              ? `${one} ${place + 1}`
              : place + 1,
        }),
        ...Object.fromEntries(named(sheet, item, parts, row, columnOf)),
        ...Object.fromEntries(
          workedRows(sheet, table).map(([name, work]) => [
            name,
            work(item, row, saved),
          ]),
        ),
      })),
    );
    return rows.length > 0 ? rows : [shared];
  });

// Two spaces that were typed stay two, and one that keeps words together stays
// that kind. A "|" would end the cell of a table.
export const keepSpaces = (text) =>
  text
    .trim()
    .replace(/\s*\n\s*/g, ' ')
    .split(/(\s{2,}|[^\S ])/)
    .map((words, index) => (index % 2 ? words : toMarkdownText(words)))
    .join('')
    .replaceAll('|', '\\|');

const tableLine = (cells) => `| ${cells.join(' | ')} |`;

// In a cell "1." starts no list.
const inCell = (text) => keepSpaces(text).replace(/^(\d+)\\(?=[.)])/, '$1');

// What the tool worked out. -400 is a number there, and never starts a list.
const ownWords = (words) => keepSpaces(words).replace(/^\\(?=-\d)/, '');

// A table of the tool's own, such as one it worked out. From the place in own on,
// the cells are worked out too.
export const toMarkdownTable = (names, rows, own = names.length) =>
  [
    names.map(inCell),
    names.map(() => '---'),
    ...rows.map((row) =>
      row.map((text, index) => (index < own ? inCell : ownWords)(text)),
    ),
  ]
    .map(tableLine)
    .join('\n');

// Longer than any fence inside it.
function codeText({ language, toText, marks = 3 }, rows) {
  const text = toText(rows);
  const longest = Math.max(
    marks - 1,
    ...(text.match(/`{3,}/g) ?? []).map((one) => one.length),
  );
  const fence = '`'.repeat(longest + 1);
  return `${fence}${language}\n${text}\n${fence}`;
}

function tableText(sheet, item, table) {
  const { items, parts: all, code } = sheet.tables[table];
  const parts = Object.fromEntries(
    Object.entries(all).filter(([, { isIn }]) => isIn?.(item) ?? true),
  );
  if (code) return codeText(code, item[table]);
  const worked = workedRows(sheet, table);
  const names = [
    ...Object.values(inFiles(parts)).map(
      ({ name, heading }) => heading?.(item) ?? name,
    ),
    ...worked.map(([name]) => name),
  ];
  const lines = toMarkdownTable(
    names.map(toLabel),
    item[table].map((row) => [
      ...named(sheet, item, parts, row).map(([, words]) => words),
      ...worked.map(([, work]) => work(item, row)),
    ]),
    Object.keys(inFiles(parts)).length,
  );
  return tables(sheet).length > 1 && !sheet.header
    ? `### ${toLabel(items)}\n\n${lines}`
    : lines;
}

// Whether every field is as a new item has it.
const isUntouched = ({ fields }, item) =>
  Object.entries(fields).every(
    ([part, { start = '' }]) => item[part].trim() === start,
  );

// A formula is code, so what somebody copies from the text has no "\" in it.
function stepText(step) {
  if (typeof step === 'string') return keepSpaces(step);
  const { words } = step;
  // An empty line would end the code, and what is behind it could be a picture or HTML.
  const code = step.code.replace(/\s*[\r\n]\s*/g, ' ');
  const most = Math.max(
    0,
    ...[...code.matchAll(/`+/g)].map(([own]) => own.length),
  );
  const fence = '`'.repeat(most + 1);
  const space = /^`|`$/.test(code) ? ' ' : '';
  return `${keepSpaces(words)}: ${fence}${space}${code}${space}${fence}`;
}

// One item, for the clipboard, also when it is not ready.
// leftOut: what to say in place of the rows, when they stay on the page.
export function toMarkdown(given, saved, leftOut = '') {
  const sheet = inFormat(given, 'text');
  const item = forFiles(sheet, saved);
  const all = Object.entries(sheet.fields);
  const [code] = all.find(([, { isCode }]) => isCode) ?? [];
  const lines = Object.fromEntries(
    all.filter(([, { isCode, isIn }]) => !isCode && (isIn?.(item) ?? true)),
  );
  const steps = sheet.worked?.steps?.(saved) ?? [];
  const fields = [
    // A "#" behind the name of a line starts no heading, as in the error #N/A.
    ...named(sheet, item, lines, item).map(([name, words, { choices }]) => [
      name,
      choices ? keepSpaces(words).replace(/^\\#/, '#') : keepSpaces(words),
    ]),
    ...(sheet.worked?.isOnlyInCsv
      ? []
      : workedFields(sheet).map(([name, work]) => [
          name,
          ownWords(work(saved)),
        ])),
  ]
    .filter(([, words]) => isFilled(words))
    .map(
      ([name, words]) =>
        `- **${toLabel(name)}${name.endsWith('?') ? '' : ':'}** ${words}`,
    );
  const filled = Object.keys(sheet.tables).filter(
    (table) => item[table].length > 0,
  );
  const list = steps
    .map((step, index) => `${index + 1}. ${stepText(step)}`)
    .join('\n');
  const isUnder = sheet.worked?.isUnder;
  const codeBlock =
    code &&
    isFilled(item[code]) &&
    codeText(
      {
        // A line that looks like a heading could make import see another item.
        language: /^\s*#{1,2}\s/m.test(item[code]) ? sheet.item : '',
        toText: (text) => text,
        marks: sheet.fields[code].marks,
      },
      item[code],
    );
  const isCodeUnder = code && sheet.fields[code].isUnder;
  const blocks = [
    `## ${keepSpaces(item.title)}`,
    fields.join('\n'),
    !isCodeUnder && codeBlock,
    !isUnder && list,
    ...filled.map((table) => tableText(sheet, item, table)),
    isUnder && list,
    Object.entries(sheet.worked?.results ?? {})
      .map(([name, work]) => [name, work(saved)])
      .filter(([, words]) => isFilled(words))
      .map(([name, words]) => `${name}: ${keepSpaces(words)}`)
      .join('\n'),
    isCodeUnder && codeBlock,
    ...Object.entries(sheet.worked?.lists ?? {}).map(([name, work]) => {
      const own = work(saved);
      return (
        own.length > 0 &&
        [`${name}:`, ...own.map((text) => `- ${keepSpaces(text)}`)].join('\n')
      );
    }),
    // A title alone could be any heading, so import would leave it out.
    filled.length === 0 &&
      (sheet.nothing?.when(item) ?? isUntouched(sheet, item)) &&
      (leftOut || noRows(sheet)),
  ];
  return `${blocks.filter(Boolean).join('\n\n')}\n`;
}

export function backupName(sheet, date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
  return `${sheet.items.replaceAll(' ', '-')}-backup-${day}.json`;
}

export const toBackup = (data) => JSON.stringify(data, null, 2);

export function restoreQuestion({ item, items }, here, inBackup) {
  const mine = here === 1 ? `your ${item}` : `your ${here} ${items}`;
  const theirs = inBackup === 1 ? 'the one' : `the ${inBackup}`;
  return `Replace ${mine} with ${theirs} in this backup?`;
}

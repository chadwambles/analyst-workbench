// The rules from specs/lookup-builder.md. tables.js reads what is pasted, match.js works
// out the result, and formulas.js makes the formulas. src/lib/sheet/ holds, saves, exports
// and imports the lookups. No value of a row is ever in a lookup.
import { newId } from '../../lib/ids.js';
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, newRow } from '../../lib/sheet/work.js';
import {
  indexOf,
  isCell,
  letterOf,
  MOST_COLUMNS as MOST_COLUMNS_OF_SHEET,
  MOST_ROWS as MOST_ROWS_OF_SHEET,
} from './columns.js';
import {
  areOnTop,
  columnsOf,
  endOf,
  findCell,
  formulasFor,
  isBrought,
  KINDS as FORMULAS,
  matchCell,
  pastedEnd,
  startOf,
} from './formulas.js';
import { questions, workOut } from './match.js';
import { MOST_COLUMNS, NAME, namesFor } from './tables.js';

export const STATUS = {
  first: 'Paste the first table',
  second: 'Paste the second table',
  match: 'Choose what to match',
  bring: 'Choose what to bring back',
  kind: 'Say if it is a number',
  fix: 'Fix the values first',
  look: 'Look at what was found',
  ready: 'Ready',
};
export const MOST_BROUGHT = 5;

const KINDS = { number: 'Number', text: 'Text', date: 'Real date' };
const ORDERS = { day: 'Day', month: 'Month' };
const onlySaved = (limit) => ({ name: '', limit, isOnlySaved: true });
const shape = {
  key: 'lookups',
  item: 'lookup',
  items: 'lookups',
  untitled: 'Untitled lookup',
  column: 'name',
  required: 'bring back',
  hasNoRow: true,
  example: 'Price for each order',
  settle: fromFiles,
  forFiles,
  fields: {
    program: {
      name: 'for',
      choices: { excel: 'Excel', sheets: 'Google Sheets' },
      start: 'excel',
    },
    mode: {
      name: 'how',
      choices: { exact: 'Exact', steps: 'Steps' },
      start: 'exact',
    },
    firstCell: { name: 'first cell', limit: 10, start: 'A2' },
    find: {
      name: 'match in the first table',
      column: 'match in first',
      limit: NAME,
    },
    findAt: {
      name: 'column in the first table',
      column: 'column in first',
      limit: 3,
    },
    findKind: {
      name: 'number or text in the first table',
      column: 'number or text in first',
      choices: KINDS,
    },
    findOrder: {
      name: 'day or month first in the first table',
      column: 'day or month in first',
      choices: ORDERS,
    },
    sheet: { name: 'sheet of the second table', column: 'sheet', limit: 31 },
    secondCell: {
      name: 'first cell of the second table',
      column: 'second cell',
      limit: 10,
      start: 'A2',
    },
    match: {
      name: 'match in the second table',
      column: 'match in second',
      limit: NAME,
    },
    matchAt: {
      name: 'column in the second table',
      column: 'column in second',
      limit: 3,
    },
    matchKind: {
      name: 'number or text in the second table',
      column: 'number or text in second',
      choices: KINDS,
    },
    matchOrder: {
      name: 'day or month first in the second table',
      column: 'day or month in second',
      choices: ORDERS,
    },
    lastRow: {
      name: 'last row of the second table',
      column: 'last row',
      limit: 10,
    },
    none: { name: 'when nothing is found', limit: 80, isLast: true },
    semicolon: { name: 'uses ;', choices: { yes: 'Yes' }, isLast: true },
    keep: { name: 'keep it because', limit: 200, isLast: true },
    rows: onlySaved(10),
    secondRows: onlySaved(10),
    noMatch: onlySaved(10),
    twice: onlySaved(10),
    other: onlySaved(120),
    // Which paste the rows came from. The page keeps those rows by it. See pasted.js.
    firstPaste: onlySaved(60),
    secondPaste: onlySaved(60),
  },
  tables: {
    columns: {
      item: 'column',
      items: 'columns',
      limit: 40,
      isCounted: isBrought,
      parts: {
        name: { name: 'bring back', limit: NAME, isNeeded: true },
        at: { name: 'column', limit: 3 },
        table: {
          name: 'table',
          choices: { first: 'First', second: 'Second' },
          start: 'second',
          isOnlySaved: true,
        },
        bring: {
          name: 'bring',
          choices: { no: 'No', yes: 'Yes' },
          start: 'no',
          isOnlySaved: true,
        },
      },
    },
  },
};

// Files only have the columns that are used, each with its letter in the sheet.
function forFiles(item) {
  const place = (which, cell, name) => {
    const at = columnsOf(item, which).findIndex((one) => one.name === name);
    return at === -1 ? '' : letterOf(startOf(cell).column + at);
  };
  // Without the rows, nobody can tell where the list ends.
  const lastRow = item.secondRows === '' ? item.lastRow : String(endOf(item));
  return {
    ...item,
    lastRow,
    findAt: place('first', item.firstCell, item.find),
    matchAt: place('second', item.secondCell, item.match),
    columns: columnsOf(item, 'second')
      .filter(isBrought)
      .map((column) => ({
        ...column,
        at: place('second', item.secondCell, column.name),
      })),
  };
}
// The columns of a table, from those that a file names: { names }, or { problem }.
// wanted: [{ name, at }], where at is a letter or empty. The others get a name of the
// tool's own, because the formula counts them too.
function columnsFrom(wanted, cell) {
  const { column: start } = startOf(cell);
  const names = [];
  for (const { name, at } of wanted) {
    const old = names.indexOf(name);
    const said = at.trim();
    if (!said && old !== -1) continue;
    const place = said
      ? /^[a-z]{1,3}$/i.test(said)
        ? indexOf(said) - start
        : -1
      : names.length;
    if (place < 0 || place >= MOST_COLUMNS)
      return {
        problem: `"${said || letterOf(start + place)}" can't be the column of "${name}". The table starts in ${letterOf(start)}, and can have ${MOST_COLUMNS} columns.`,
      };
    if (old !== -1 && old !== place)
      return { problem: `"${name}" is there with two columns.` };
    if (names[place] !== undefined && names[place] !== name)
      return {
        problem: `"${names[place]}" and "${name}" can't both be column ${letterOf(start + place)}.`,
      };
    names[place] = name;
  }
  const own = new Set(names.filter((name) => name !== undefined));
  return {
    names: Array.from(names, (name, place) => {
      if (name !== undefined) return name;
      const called = `Column ${letterOf(place)}`;
      return own.has(called) ? `${called} (2)` : called;
    }),
  };
}
function fromFiles(item) {
  const brought = item.columns.map(({ name, at }) => ({ name, at }));
  if (brought.length > MOST_BROUGHT)
    return { problem: `A lookup can bring back ${MOST_BROUGHT} columns.` };
  const only = (name, at) => (isFilled(name) ? [{ name, at }] : []);
  const first = columnsFrom(only(item.find, item.findAt), item.firstCell);
  const second = columnsFrom(
    [...only(item.match, item.matchAt), ...brought],
    item.secondCell,
  );
  const problem = first.problem ?? second.problem;
  if (problem) return { problem };
  const isIn = new Set(brought.map(({ name }) => name));
  const rows = [
    ...first.names.map((name) => ({ name, table: 'first', bring: 'no' })),
    ...second.names.map((name) => ({
      name,
      table: 'second',
      bring: isIn.has(name) ? 'yes' : 'no',
    })),
  ];
  return {
    ...item,
    findAt: '',
    matchAt: '',
    columns: rows.map((row, index) =>
      newRow(shape, 'columns', `columns-${index + 1}`, row),
    ),
  };
}

// What was found, as codes with a count: "first-number space:1 noMatch:3".
const codesOf = ({ other }) =>
  Object.fromEntries(
    other
      .split(' ')
      .filter(Boolean)
      .map((code) => {
        const [id, count = '1'] = code.split(':');
        return [id, Number(count)];
      }),
  );
const NO_FINDINGS = { noMatch: '', twice: '', other: '' };

// The questions about the columns, also without the rows: { table, kind, part, answer }.
const ASKED = { number: 'Kind', date: 'Kind', order: 'Order' };
export function askedOf(item) {
  const codes = codesOf(item);
  return ['first', 'second'].flatMap((table) =>
    ['number', 'date', 'order']
      .filter((kind) => codes[`${table}-${kind}`])
      .map((kind) => {
        const part = `${table === 'first' ? 'find' : 'match'}${ASKED[kind]}`;
        // "number" is no answer to whether it is a date.
        const isAnswer =
          kind === 'order' || ['text', kind].includes(item[part]);
        // The first cell that it is about.
        const at = codes[`${table}-${kind}`];
        const cell =
          table === 'first' ? findCell(item, at - 1) : matchCell(item, at - 1);
        const answer = isAnswer ? item[part] : '';
        return { table, kind, part, answer, at, cell };
      }),
  );
}
const codesAsked = (item) =>
  askedOf(item)
    .map(({ table, kind, at }) => `${table}-${kind}:${at}`)
    .join(' ');
const openQuestion = (item) => askedOf(item).find(({ answer }) => !answer);

// The item with the columns of a table that was pasted. What was chosen stays for a column
// with the same name, and what was found is worked out again in withFound.
export function withTable(item, which, table) {
  const own = columnsOf(item, which);
  const names = namesFor(table.columns);
  const rows = names.map((name) => {
    const old = own.find((column) => column.name === name);
    return (
      old ??
      newRow(shape, 'columns', newId(), { name, table: which, bring: 'no' })
    );
  });
  const other = item.columns.filter((column) => column.table !== which);
  const secondRows =
    which === 'second' ? String(table.rows.length) : item.secondRows;
  // A higher last row that was typed stays. A lower one belongs to the rows of before.
  const isLow = Number(item.lastRow) <= pastedEnd({ ...item, secondRows });
  const part = which === 'first' ? 'find' : 'match';
  const isThere = names.includes(item[part]);
  const brought = own.filter(({ bring }) => bring === 'yes');
  const isSame = isThere && brought.every(({ name }) => names.includes(name));
  return {
    ...item,
    // What was found was about other rows. The questions stay until both tables are there.
    ...NO_FINDINGS,
    other: [
      isSame ? codesAsked(item) : '',
      // The page still needs the rows of the other one.
      which === 'first' ? 'needsSecond' : 'needsFirst',
    ]
      .filter(Boolean)
      .join(' '),
    ...(isThere
      ? {}
      : { [part]: '', [`${part}Kind`]: '', [`${part}Order`]: '' }),
    ...(which === 'first'
      ? { rows: String(table.rows.length) }
      : { secondRows, lastRow: isLow ? '' : item.lastRow }),
    columns: which === 'first' ? [...rows, ...other] : [...other, ...rows],
  };
}

// The item with what was found in the tables. Without one of them, it stays as it was.
export function withFound(item, tables) {
  if (!tables.first || !tables.second) return item;
  const codes = questions(item, tables).map(
    ({ table, kind, at }) => `${table}-${kind}:${at}`,
  );
  const result = workOut(item, tables);
  const found = {};
  for (const { id, values, needsReason } of result?.findings ?? [])
    if (needsReason) found[id] = (found[id] ?? 0) + Math.max(1, values.length);
  if (
    found.kinds &&
    result.findings.some(({ words }) => words.includes('so nothing matches'))
  ) {
    delete found.kinds;
    found.apart = 1;
  }
  const count = (is) => String(result.rows.filter(is).length);
  return {
    ...item,
    rows: String(tables.first.rows.length),
    secondRows: String(tables.second.rows.length),
    noMatch: result ? count(({ state }) => state === 'none') : '',
    twice: result ? count(({ times }) => times > 1) : '',
    other: [
      ...codes,
      ...Object.entries(found).map(([id, times]) => `${id}:${times}`),
    ].join(' '),
  };
}

// The item after a choice about the match. Without the rows, what was found before says
// nothing about it. Only the questions stay.
export function withChoice(item, parts, tables) {
  const next = { ...item, ...parts };
  if (tables.first && tables.second) return withFound(next, tables);
  const isOther = 'find' in parts || 'match' in parts;
  return { ...next, ...NO_FINDINGS, other: isOther ? '' : codesAsked(next) };
}
// Whether the values were looked at since the last choice.
export const isChecked = ({ noMatch }) => noMatch !== '';
// There were rows, and they weren't looked at since. An imported lookup never had any.
const isUnchecked = (item) =>
  (item.rows !== '' || item.secondRows !== '') && !isChecked(item);

const openTable = (item) => (codesOf(item).needsSecond ? 'second' : 'first');
const needsReason = (ids) => (item) => {
  const codes = codesOf(item);
  return !isFilled(item.keep) && ids.some((id) => codes[id]);
};
const many = (count, one, more) =>
  count === 1 ? `1 ${one}` : `${count.toLocaleString('en-US')} ${more}`;

function askKind(item) {
  const { table, kind, cell } = openQuestion(item);
  const name = table === 'first' ? item.find : item.match;
  if (kind === 'number')
    return `Is "${name}" in the ${table} table a number or text? 123 and "123" don't match. Put =ISNUMBER(${cell}) in a cell to see.`;
  return kind === 'date'
    ? `Are the values of "${name}" in the ${table} table real dates? Put =ISNUMBER(${cell}) in a cell to see. TRUE is a real date.`
    : `In "${name}" in the ${table} table, which comes first in a date such as 3/4/2027: the day or the month?`;
}
function askFix(item) {
  const codes = codesOf(item);
  if (codes.apart)
    return [item.findKind, item.matchKind].includes('date')
      ? `"${item.find}" is a real date in one table and not in the other, so nothing matches.`
      : `"${item.find}" is a number in one table and text in the other, so nothing matches.`;
  if (codes.kinds)
    return [item.findKind, item.matchKind].includes('date')
      ? 'A column to match has text between its dates. Those never match each other.'
      : 'A column to match has both numbers and text. Those never match each other.';
  if (codes.order)
    return 'The steps have to be numbers that go up, and they are not in order.';
  return `${many(codes.space, 'value', 'values')} would match without a space. Take it out in your sheet and paste the table again, or say why it can stay.`;
}
const shortenedWords = (count) =>
  `${many(count, 'value is', 'values are')} shortened, such as 1.23457E+11`;
function askLook(item) {
  const { noMatch, twice, below, short, sign, long } = codesOf(item);
  const isFine = 'Is that fine? If so, say why.';
  if (noMatch || twice) {
    const missing =
      noMatch && many(noMatch, 'value has no match', 'values have no match');
    const there =
      twice &&
      `${missing ? twice.toLocaleString('en-US') : many(twice, 'value', 'values')} ${twice === 1 ? 'is' : 'are'} in the second table twice`;
    return `${[missing, there].filter(Boolean).join(', and ')}. ${isFine}`;
  }
  if (below)
    return `${many(below, 'value is', 'values are')} below the first step. ${isFine}`;
  if (short)
    return `${shortenedWords(short)}, so ${short === 1 ? 'it' : 'they'} can match here and not in your sheet. ${isFine}`;
  return `A value ${sign ? 'has a sign with a meaning in' : 'is too long for'} VLOOKUP and MATCH. Do you use XLOOKUP? If so, say why it is fine.${sign && long ? ' One is too long for them, too.' : ''}`;
}

// Why there is no formula, or one that looks in the wrong place: { part, words }, or null.
function placeProblem(item) {
  const [part, words] =
    [
      ['sheet', isNoSheet(item) && NOT_A_SHEET],
      ['firstCell', !isCell(item.firstCell) && WHERE.first],
      ['secondCell', !isCell(item.secondCell) && WHERE.second],
      ['secondCell', outside(item)],
      ['firstCell', outside(item, 'first')],
      ['lastRow', lastRowWrong(item)],
      ['lastRow', !hasPlaces(item) && WHERE.last],
    ].find(([, problem]) => problem) ?? [];
  return part ? { part, words } : null;
}

const toFound = { action: 'Go to "What was found"', goTo: { place: 'found' } };
// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.first,
      when: (item) => columnsOf(item, 'first').length === 0,
      ask: 'Copy the rows from your sheet, with the headings, and paste them here. This is the table that gets the formula.',
      action: 'Go to the first table',
      goTo: { part: 'first' },
    },
    {
      status: STATUS.second,
      when: (item) => columnsOf(item, 'second').length === 0,
      ask: 'Paste the table to look in, with its headings.',
      action: 'Go to the second table',
      goTo: { part: 'second' },
    },
    {
      status: STATUS.match,
      when: ({ find, match }) => !isFilled(find) || !isFilled(match),
      ask: 'Which column is in both tables, such as an ID?',
      action: 'Go to "Match"',
      goTo: ({ find }) => ({ part: isFilled(find) ? 'match' : 'find' }),
    },
    {
      status: STATUS.bring,
      when: (item) => !columnsOf(item, 'second').some(isBrought),
      ask: 'What do you want from the second table?',
      action: 'Go to "Bring back"',
      goTo: { part: 'bring' },
    },
    {
      status: STATUS.kind,
      when: (item) => Boolean(openQuestion(item)),
      ask: askKind,
      action: 'Go to that question',
      goTo: (item) => ({ part: openQuestion(item).part }),
    },
    {
      status: STATUS.fix,
      when: (item) => Boolean(placeProblem(item)),
      ask: (item) => placeProblem(item).words,
      action: 'Go to that field',
      goTo: (item) => ({ part: placeProblem(item).part }),
    },
    {
      status: STATUS.fix,
      when: needsReason(['apart', 'kinds', 'order', 'space']),
      ask: askFix,
      ...toFound,
    },
    {
      status: STATUS.look,
      when: isUnchecked,
      ask: (item) => {
        const { needsFirst, needsSecond } = codesOf(item);
        const which = needsFirst ? 'first' : 'second';
        return `The rows weren't checked since the last change. Paste ${needsFirst || needsSecond ? `the ${which} table too` : 'both tables again'}, and see what has no match.`;
      },
      action: (item) => `Go to the ${openTable(item)} table`,
      goTo: (item) => ({ part: `${openTable(item)}-again` }),
    },
    {
      status: STATUS.look,
      when: needsReason(['noMatch', 'twice', 'below', 'short', 'sign', 'long']),
      ask: askLook,
      ...toFound,
    },
  ],
  { rowNames: {}, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4. Before the match is worked out, there is nothing to say about it.
export function counts(item) {
  const rows = countOf('rows', Number(item.rows), 'row');
  const isWaiting = item.columns.length > 0 && !isChecked(item);
  if (isWaiting) return [rows];
  return [
    rows,
    countOf(
      'noMatch',
      Number(item.noMatch),
      'without a match',
      'without a match',
    ),
    countOf('twice', Number(item.twice), 'there twice', 'there twice'),
  ];
}

// The formula is only right when both cells are, and when the list has a last row.
const isRow = (text) => /^[1-9]\d{0,6}$/.test(text.trim());
export const hasPlaces = (item) =>
  isCell(item.firstCell) &&
  isCell(item.secondCell) &&
  (item.secondRows !== '' || isFilled(item.lastRow)) &&
  lastRowWrong(item) === null &&
  outside(item) === null &&
  outside(item, 'first') === null;
const WHERE = {
  first:
    'In which cell is the first row of the first table, under the headings? Write one cell, such as A2.',
  second:
    'In which cell is the first row of the second table, under the headings? Write one cell, such as A2.',
  last: 'In which row does the list in the second table end? The formula needs it.',
};
// A list that doesn't fit on a sheet from its first cell on.
function outside(item, which = 'second') {
  const cell = item[`${which}Cell`];
  const rows = which === 'second' ? item.secondRows : item.rows;
  const { row, column } = startOf(cell);
  return column + columnsOf(item, which).length > MOST_COLUMNS_OF_SHEET ||
    row + Math.max(1, Number(rows)) - 1 > MOST_ROWS_OF_SHEET
    ? `From ${cell.trim().toUpperCase()} on, the ${which} table doesn't fit on a sheet.`
    : null;
}
export const tooFar = (item) => outside(item) ?? outside(item, 'first');
// What is wrong with a cell or a row that was typed, or null.
export const cellProblem = (text) =>
  isCell(text) ? null : 'Write one cell, such as A2.';
// Excel has no such names. With them, a formula can look in a file on another computer.
const NO_NAME = /[\\/?*[\]:]/;
export const isNoSheet = ({ sheet: name, program }) =>
  program === 'excel' && NO_NAME.test(name);
const ON_TOP =
  'Both tables would be on the same cells. Is the second one on another sheet? Type its name.';
const NOT_A_SHEET =
  "The name of a sheet in Excel can't have \\ / ? * [ ] or : in it.";
export const sheetProblem = (item) =>
  isNoSheet(item) ? NOT_A_SHEET : areOnTop(item) ? ON_TOP : null;
export const secondCellProblem = (item) =>
  cellProblem(item.secondCell) ?? outside(item);
export const firstCellProblem = (item) =>
  cellProblem(item.firstCell) ?? outside(item, 'first');
// A last row that can't be one, or null.
function lastRowWrong({ lastRow, secondCell }) {
  if (!isFilled(lastRow)) return null;
  if (!isRow(lastRow)) return 'Write the number of a row, such as 91.';
  if (Number(lastRow) > MOST_ROWS_OF_SHEET)
    return 'A sheet has 1,048,576 rows.';
  const { row } = startOf(secondCell);
  return Number(lastRow) < row
    ? `The list starts at row ${row}, so this has to be ${row} or more.`
    : null;
}
export function rowProblem(item) {
  const { lastRow, secondRows } = item;
  if (!isFilled(lastRow)) return null;
  const wrong = lastRowWrong(item);
  if (wrong) return wrong;
  const end = pastedEnd(item);
  return secondRows !== '' && Number(lastRow) < end
    ? `The rows you pasted go down to ${end}. Those under row ${Number(lastRow)} don't count now.`
    : null;
}

// What was found, once the rows are gone: as numbers, because no value is saved.
export function foundWords(item) {
  const codes = { twice: Number(item.twice), ...codesOf(item) };
  const isAsked = codesOf(item);
  const words = {
    apart: () =>
      `${item.find} is of another kind in the two tables, so nothing matches.`,
    kinds: () =>
      [item.findKind, item.matchKind].includes('date')
        ? 'A column to match has text between its dates.'
        : 'A column to match has both numbers and text.',
    order: () => "The steps don't go up.",
    space: (count) =>
      `${many(count, 'value has', 'values have')} a space too many.`,
    noMatch: (count) => `${many(count, 'value has', 'values have')} no match.`,
    twice: (count) =>
      `${many(count, 'value is', 'values are')} in the second table more than once.`,
    below: (count) =>
      `${many(count, 'value is', 'values are')} below the first step.`,
    short: (count) => `${shortenedWords(count)}.`,
    sign: () => 'A value has a sign with a meaning in VLOOKUP and MATCH.',
    long: () => 'A value is too long for VLOOKUP and MATCH.',
  };
  return Object.entries(words)
    .filter(([id]) => codes[id])
    .map(([id, say]) => ({
      id,
      words: say(codes[id]),
      needsReason: id in isAsked,
    }));
}

export const sheet = {
  ...shape,
  ready: STATUS.ready,
  status: rules.status,
  worked: {
    isOnlyInCsv: true,
    fields: {
      rows: ({ rows }) => rows,
      'no match': ({ noMatch }) => noMatch,
      'there twice': ({ twice }) => twice,
    },
    steps: (item) =>
      (hasPlaces(item) && !isNoSheet(item) ? formulasFor(item) : []).flatMap(
        ({ name, formulas }) =>
          formulas.map(({ id, formula }) => ({
            words: `${name}, with ${FORMULAS[id]}`,
            code: formula,
          })),
      ),
  },
};

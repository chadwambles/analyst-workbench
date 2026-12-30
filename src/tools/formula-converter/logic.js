// The rules from specs/formula-converter.md. cells.js finds what has to be asked,
// convert.js makes the result, and src/lib/sheet/ holds, saves, exports and imports the
// conversions.
import { cutText } from '../../lib/cutText.js';
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import {
  cellsIn,
  complete,
  isSheetProgram,
  plainRef,
  tablesIn,
  withCells,
} from './cells.js';
import { convert } from './convert.js';
import { DIFFERENCES } from './differences.js';
import { WHY } from './refuse.js';

export const STATUS = {
  formula: 'Paste a formula',
  to: 'Choose where it goes',
  read: "Find what isn't closed",
  no: "Can't be converted",
  cells: 'Say what each cell is',
  differs: 'Look at what differs',
  tried: 'Try it',
  ready: 'Converted',
};

export const PROGRAMS = { excel: 'Excel', sheets: 'Google Sheets' };
export const TARGETS = {
  ...PROGRAMS,
  postgresql: 'PostgreSQL',
  sqlserver: 'SQL Server',
  mysql: 'MySQL',
  dax: 'DAX',
};
export const KINDS = {
  whole: 'Whole number',
  number: 'Number',
  text: 'Text',
  date: 'Date',
  datetime: 'Date with a time',
  yesno: 'Yes or no',
  value: 'One value',
};
const YES_OR_NO = { no: 'No', yes: 'Yes' };
export const NOT_RUN =
  "This was made by written rules, not AI, and it wasn't run on your data.";

const rowOf = (item, ref) => complete(item).refs.find((row) => row.ref === ref);
const missingRow = (item) => rowOf(item, convert(item).missing);

// "The third column of A2:D500" in the middle of a sentence.
const inLine = (ref) => ref.replace(/^The /, 'the ');
const goToCell = (ref) => (/^The /.test(ref) ? 'Go to it' : `Go to ${ref}`);
// What the first cell without an answer still needs: { part, ask }.
export function askedOf(item, row) {
  const cell = cellsIn(item).find(({ ref }) => ref === row.ref);
  if (cell?.needs === 'value' || row.kind === 'value')
    return row.ref.includes('$') && row.kind !== 'value'
      ? {
          part: 'kind',
          ask: `${row.ref} stays the same for every row. Which value is it?`,
        }
      : { part: 'value', ask: `Which value is ${row.ref}?` };
  if (!isFilled(row.column))
    return { part: 'column', ask: `Which column is ${inLine(row.ref)}?` };
  return { part: 'kind', ask: `What kind of column is ${inLine(row.ref)}?` };
}

// The first table that has no name yet, unless a cell before it still needs something.
function openTable(saved) {
  const item = complete(saved);
  const { main, others } = tablesIn(item);
  const isOpen = (row) => row.kind !== 'value' && !isFilled(row.table);
  if (!isFilled(item.table) && main.some(isOpen))
    return {
      ask: 'Which table are the cells in?',
      action: 'Go to "Table"',
      goTo: { part: 'table' },
    };
  const missing = convert(item).missing;
  const other = others.find(({ rows }) =>
    rows.some((row) => row.ref === missing),
  );
  const row = other?.rows.find(isOpen);
  if (!row) return null;
  return {
    ask: `Which table is ${inLine(row.ref)} in?`,
    action: goToCell(row.ref),
    goTo: { row: other.rows[0].id, part: 'table' },
  };
}

function askRefused(item) {
  const { part, why } = convert(item).refused;
  const short = cutText(part, 60);
  if (why === WHY.place)
    return `${short} is about the place of a cell. A table in a database has no places, so there is no equal.`;
  return why.includes(short) || /^(This|One of these) /.test(why)
    ? why
    : `${short}: ${why}`;
}

// The first line that is different where it goes.
function sayFirst(item) {
  const { differs } = convert(item);
  const first = differs.find(({ sameIn }) => sameIn !== item.to);
  return first ? `${first.says} ` : '';
}

// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.formula,
      when: ({ formula }) => !isFilled(formula) || formula.trim() === '=',
      ask: 'Paste the formula you want to take somewhere else.',
      action: 'Go to "Formula"',
      goTo: { part: 'formula' },
    },
    {
      status: STATUS.to,
      when: ({ from, to }) => to === '' || to === from,
      ask: ({ to }) =>
        to === ''
          ? 'Where do you want to use it?'
          : 'It is from there already. Where do you want to use it?',
      action: 'Go to "To"',
      goTo: { part: 'to' },
    },
    {
      status: STATUS.read,
      when: (item) => Boolean(convert(item).problem),
      ask: (item) => convert(item).problem.message,
      action: 'Show it',
      goTo: (item) => ({ part: 'formula', at: convert(item).problem.at }),
    },
    {
      status: STATUS.no,
      when: (item) => Boolean(convert(item).refused),
      ask: askRefused,
      action: 'Show it',
      goTo: (item) => {
        const { from, to } = convert(item).refused;
        return { part: 'formula', marks: [{ from, to }] };
      },
    },
    {
      status: STATUS.cells,
      when: (item) => convert(item).missing !== '' && openTable(item) !== null,
      ask: (item) => openTable(item).ask,
      action: (item) => openTable(item).action,
      goTo: (item) => openTable(item).goTo,
    },
    {
      status: STATUS.cells,
      when: (item) => convert(item).missing !== '',
      ask: (item) => {
        const row = missingRow(item);
        return row
          ? askedOf(item, row).ask
          : `Which column is ${inLine(convert(item).missing)}?`;
      },
      action: (item) => goToCell(convert(item).missing),
      goTo: (item) => {
        const row = missingRow(item);
        return row
          ? { row: row.id, part: askedOf(item, row).part }
          : { part: 'formula' };
      },
    },
    {
      status: STATUS.differs,
      when: (item) => convert(item).differs.length > 0 && !isFilled(item.keep),
      ask: (item) => `${sayFirst(item)}Read what differs before you use it.`,
      action: 'Go to "What differs"',
      goTo: { place: 'differs' },
    },
    {
      status: STATUS.tried,
      when: ({ tested }) => tested !== 'yes',
      ask: 'Run it on a few rows where you know the answer, and check "I tried it".',
      action: 'Go to "I tried it"',
      goTo: { part: 'tested' },
    },
  ],
  { rowNames: {}, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4. A column that is named, or one value that is filled in.
export function counts(item) {
  const differs = countOf(
    'differs',
    convert(item).differs.length,
    'difference',
  );
  if (item.to === '' || isSheetProgram(item.to)) return [differs];
  const named = item.refs.filter(({ kind, value, column }) =>
    isFilled(kind === 'value' ? value : column),
  ).length;
  const all = item.refs.length;
  return [
    countOf(
      'named',
      named,
      `of ${all} ${all === 1 ? 'column' : 'columns'} named`,
      `of ${all} ${all === 1 ? 'column' : 'columns'} named`,
    ),
    differs,
  ];
}

// Whether somebody said anything about the cells.
export const isStarted = ({ refs }) =>
  refs.some(({ column, kind, value }) =>
    kind === 'value' ? isFilled(value) : isFilled(column) || kind !== '',
  );
// How many cells still need a column, a kind or a value.
export const openCells = ({ refs }) =>
  refs.filter(({ kind, value, column }) =>
    kind === 'value' ? !isFilled(value) : kind === '' || !isFilled(column),
  ).length;

// Whether something differs in the other program that nobody has looked at yet.
function hasMore(item, next) {
  const known = new Set(convert(item).differs.map(({ id }) => id));
  return convert(next).differs.some(({ id }) => !known.has(id));
}

// The item after a change of the visitor. Whoever tried the old one didn't try this one.
// lost: see withCells.
export function changed(item, parts, lost) {
  const next = withCells({ ...item, ...parts }, lost);
  const isOther =
    next.formula !== item.formula ||
    next.from !== item.from ||
    next.to !== item.to ||
    next.table !== item.table ||
    JSON.stringify(next.refs) !== JSON.stringify(item.refs);
  if (!isOther) return next;
  // While a cell has no column yet, nobody knows what will differ.
  const isNew =
    next.to !== item.to &&
    (convert(next).missing !== '' || hasMore(item, next));
  const keep = isNew ? '' : next.keep;
  return { ...next, keep, tested: 'no', testedNote: '' };
}

// From one sheet program to itself is no conversion, so the other end moves along.
export const withFrom = (item, from) =>
  changed(item, { from, to: item.to === from ? item.from : item.to });

// The name of a table goes to every cell that is in it. rows: those of another table than
// the main one.
export function withTable(saved, table, rows) {
  const item = complete(saved);
  // A cell without a table keeps none until the formula can be read again.
  const own = tablesIn(item).main;
  const all = convert(item).problem
    ? own.filter((row) => row.table !== '')
    : own;
  const ids = new Set((rows ?? all).map(({ id }) => id));
  return changed(item, {
    ...(!rows && { table }),
    refs: item.refs.map((row) =>
      ids.has(row.id) && row.kind !== 'value' ? { ...row, table } : row,
    ),
  });
}

export const withRow = (item, id, part, value) =>
  changed(item, {
    refs: complete(item).refs.map((row) =>
      row.id === id ? { ...row, [part]: value } : row,
    ),
  });

const FIELDS = {
  from: { name: 'from', choices: PROGRAMS, start: 'excel' },
  to: { name: 'to', choices: TARGETS },
  formula: { name: 'formula', limit: 8192, isCode: true },
  table: { name: 'table', column: 'main table', limit: 80 },
  keep: { name: 'looked at', limit: 300, isLast: true },
  tested: { name: 'tried', choices: YES_OR_NO, start: 'no', isLast: true },
  testedNote: { name: 'how', limit: 200, isLast: true },
};

// What the page doesn't show now isn't in a file either: the cells between two sheet
// programs, the value of a cell that is a column now, or what was said about differences
// that are gone. It is still saved, so it comes back with the choice before.
function asShown(item) {
  // A formula that can't be read for a moment may still get the same differences.
  const { differs, problem } = convert(item);
  const isLookedAt = differs.length > 0 || Boolean(problem);
  const isAsked = item.to === '' || !isSheetProgram(item.to);
  return {
    ...item,
    keep: isLookedAt ? item.keep : '',
    table: isAsked ? item.table : '',
    refs: isAsked
      ? item.refs.map((row) =>
          row.kind === 'value' ? { ...row, column: '' } : { ...row, value: '' },
        )
      : [],
  };
}

// In Markdown one line says whether somebody tried it, and how: "Yes, on the rows of
// March".
const IN_TEXT = {
  ...FIELDS,
  tested: { name: 'tried', limit: 210 },
  testedNote: { ...FIELDS.testedNote, isOnlySaved: true },
};
function withTried(saved) {
  const item = asShown(saved);
  const how = item.testedNote.trim();
  const isTried = item.tested === 'yes';
  if (!isTried && !how) return { ...item, tested: '' };
  return {
    ...item,
    tested: [YES_OR_NO[isTried ? 'yes' : 'no'], how].filter(Boolean).join(', '),
  };
}
function settleText(item) {
  const [, said, how] = item.tested.match(/^(yes|no)\b[,.:]?\s*([^]*)$/i) ?? [];
  if (isFilled(item.tested) && !said)
    return { problem: '"Tried" starts with "Yes" or "No".' };
  if (how?.length > FIELDS.testedNote.limit)
    return { problem: 'What is behind "Tried" is too long. The limit is 200.' };
  return settle({
    ...item,
    tested: /^yes$/i.test(said) ? 'yes' : 'no',
    testedNote: how ?? '',
  });
}

// A file can have a cell that isn't in the formula, and miss one that is.
function settle(item) {
  const isAsked = item.to !== '' && !isSheetProgram(item.to);
  if (!isAsked || convert(item).problem) return item;
  const known = new Set(cellsIn(item).map(({ ref }) => plainRef(ref)));
  const seen = new Set();
  for (const { ref } of item.refs) {
    if (!known.has(plainRef(ref)))
      return { problem: `${cutText(ref, 60)} isn't in the formula.` };
    if (seen.has(plainRef(ref)))
      return { problem: `${cutText(ref, 60)} is there twice.` };
    seen.add(plainRef(ref));
  }
  return withCells(item);
}

// What the tool worked out, in Markdown under the cells.
const RESULT = 'Result for';
function stepsOf(item) {
  const { result, differs } = convert(item);
  if (result === '') return [];
  return [
    {
      words: `${RESULT} ${TARGETS[item.to]}`,
      code: result.replace(/\s*\n\s*/g, ' '),
    },
    // In a file the signs around code would show.
    ...differs.map(
      ({ name, words }) => `${name}: ${words.replaceAll('`', '')}.`,
    ),
  ];
}
const STEP = new RegExp(
  `^(?:${[RESULT, ...DIFFERENCES.map((name) => `${name}:`)].join('|')})`,
);

export const sheet = {
  key: 'conversions',
  item: 'conversion',
  items: 'conversions',
  untitled: 'Untitled conversion',
  column: 'name',
  required: 'formula',
  hasNoRow: true,
  ready: STATUS.ready,
  status: rules.status,
  nothing: {
    words: 'No formula yet.',
    when: ({ formula }) => !isFilled(formula),
  },
  settle,
  forFiles: asShown,
  text: { fields: IN_TEXT, forFiles: withTried, settle: settleText },
  worked: {
    isOnlyInCsv: true,
    isUnder: true,
    fields: {
      result: (item) => convert(item).result,
      differences: (item) =>
        convert(item)
          .differs.map(({ name }) => name)
          .join('; '),
    },
    steps: stepsOf,
    isStep: (text) => STEP.test(text),
  },
  fields: FIELDS,
  tables: {
    refs: {
      item: 'cell',
      items: 'cells',
      limit: 40,
      parts: {
        ref: { name: 'cell', limit: 120, isNeeded: true },
        table: { name: 'table', limit: 80 },
        column: { name: 'column', limit: 80 },
        kind: { name: 'kind', choices: KINDS },
        value: {
          name: 'value',
          limit: 80,
          isIn: ({ refs }) => refs.some(({ value }) => isFilled(value)),
        },
        empties: { name: 'can be empty', choices: YES_OR_NO },
      },
    },
  },
};

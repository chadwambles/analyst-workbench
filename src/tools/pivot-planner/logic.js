// The rules from specs/pivot-planner.md. rows.js reads what was opened, pivot.js works out the
// result, found.js looks for what gives a wrong number, and steps.js says how to make it.
// src/lib/sheet/ holds, saves, exports and imports the pivots. No row and no result is ever
// in a pivot.
import { newId } from '../../lib/ids.js';
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, newRow } from '../../lib/sheet/work.js';
import { FINDINGS, formatsFor } from './files.js';
import { findingsFor, findingsWithoutRows, wordsWithoutRows } from './found.js';
import { keptIn, pivotOf } from './pivot.js';
import {
  isOrderOpen,
  isPeriodOpen,
  KINDS,
  MEASURES,
  missingIn,
  STEPS,
} from './question.js';
import { dateOrder, NAME, openPeriod, placeOf } from './rows.js';
import { inWords, isStep, stepsFor } from './steps.js';

export const STATUS = {
  open: 'Open your rows',
  question: 'Say what you want to know',
  finish: 'Finish the question',
  order: 'Say which comes first',
  period: 'Say what the period means',
  found: 'Look at what was found',
  ready: 'Ready',
};
export const USES = {
  amount: 'An amount',
  id: 'An ID',
  category: 'A year',
  rate: 'An average or a percentage',
};
const COLUMN_KINDS = {
  number: 'Number',
  date: 'Date',
  text: 'Text',
  code: 'Code',
  empty: 'Empty',
};
const onlySaved = (limit) => ({ name: '', limit, isOnlySaved: true });

const shape = {
  key: 'pivots',
  item: 'pivot',
  items: 'pivots',
  untitled: 'Untitled pivot',
  ready: STATUS.ready,
  column: 'name',
  required: 'question',
  hasNoRow: true,
  example: 'Sales by region',
  fields: {
    program: {
      name: 'for',
      choices: { excel: 'Excel', sheets: 'Google Sheets' },
      start: 'excel',
    },
    kind: { name: 'question', choices: KINDS },
    measure: { name: 'measure', choices: MEASURES, start: 'sum' },
    value: { name: 'of', limit: NAME },
    by: { name: 'for each', limit: NAME },
    across: { name: 'side by side', limit: NAME },
    date: { name: 'date', limit: NAME },
    step: { name: 'by', choices: STEPS, start: 'month' },
    filter: { name: 'only where', limit: NAME },
    keepOnly: { name: 'is', limit: NAME },
    order: {
      name: 'comes first',
      choices: { mdy: 'Month', dmy: 'Day' },
      isLast: true,
    },
    largest: { name: 'largest first', choices: { yes: 'Yes' }, isLast: true },
    size: onlySaved(10),
    // How large the result was, such as "12 by 4".
    shape: onlySaved(20),
    // Which opening the rows came from. The page keeps them by it. See opened.js.
    opened: onlySaved(60),
  },
  tables: {
    columns: {
      item: 'column',
      items: 'columns',
      limit: 100,
      parts: {
        name: { name: 'column', limit: NAME, isNeeded: true },
        kind: { name: 'kind', choices: COLUMN_KINDS },
        use: { name: 'what it is', column: 'column is', choices: USES },
        // Which sign is for decimals, when only the visitor can say so.
        decimals: {
          name: 'decimals',
          isNew: true,
          choices: { period: 'Period', comma: 'Comma', open: 'Not said yet' },
        },
        // 'full' without an empty cell, 'gaps' with one, or '' when nobody knows.
        cells: onlySaved(4),
        // What the dates prove: 'dmy', 'mdy', 'both', 'open' or ''.
        order: onlySaved(4),
      },
    },
    keeps: {
      item: 'finding',
      items: 'findings',
      limit: 20,
      parts: {
        finding: { name: 'finding', limit: 40, isNeeded: true },
        column: { name: 'column', limit: NAME },
        why: { name: "that's fine because", limit: 200 },
        // 'yes' for one that isn't there with this question. Its reason stays, for when
        // it comes back.
        gone: onlySaved(3),
      },
    },
  },
};

// ---- The rows ----

const PLACES = ['value', 'by', 'across', 'date', 'filter'];
const columnOf = (item, name) =>
  item.columns.find((column) => column.name === name);

// The columns of the item, from the table. What the visitor said about one stays.
function columnsFrom(item, table) {
  return table.columns.map(({ name, kind, use }, index) => {
    const was = columnOf(item, name);
    const { empty } = table.info[index];
    const { order, isOpen, isBoth } = dateOrder(table, name);
    return {
      id: was?.id ?? newId(),
      name,
      kind,
      use: was && was.kind === kind && was.use ? was.use : use,
      cells: empty > 0 ? 'gaps' : 'full',
      order: isBoth ? 'both' : isOpen ? 'open' : order,
      // An answer stays until a value proves it.
      decimals: openPeriod(table, index) ? was?.decimals || 'open' : '',
    };
  });
}
// The table with what the visitor said that each column is.
export const asSaid = (table, item) => ({
  ...table,
  columns: table.columns.map((column) => ({
    ...column,
    use: columnOf(item, column.name)?.use ?? column.use,
    decimals: columnOf(item, column.name)?.decimals ?? '',
  })),
});

// By finding, and then by the place of the column, so a file doesn't change the order.
function inOrder(item, keeps) {
  const ids = Object.keys(FINDINGS);
  const names = item.columns.map(({ name }) => name);
  return keeps.toSorted(
    (one, two) =>
      ids.indexOf(one.finding) - ids.indexOf(two.finding) ||
      names.indexOf(one.column) - names.indexOf(two.column),
  );
}
// The findings of an item, with the reasons that were there. One that is gone stays only
// for its reason.
function keepsFrom(item, findings) {
  const isSame = (one) => (other) =>
    one.finding === other.finding && one.column === other.column;
  const now = findings.map(({ finding, column }) => ({
    ...(item.keeps.find(isSame({ finding, column })) ??
      newRow(shape, 'keeps', newId(), { finding, column })),
    gone: '',
  }));
  const before = inOrder(item, item.keeps)
    .filter((keep) => isFilled(keep.why) && !now.some(isSame(keep)))
    .map((keep) => ({ ...keep, gone: 'yes' }));
  return [...now, ...before].slice(0, shape.tables.keeps.limit);
}

const shapeOf = (result) => {
  if (!result) return '';
  const count = (number) => number.toLocaleString('en-US');
  const { rows, across } = result;
  if (across.length > 0)
    return `${count(rows.length)} by ${count(across.length)}`;
  return `${count(rows.length)} ${rows.length === 1 ? 'group' : 'groups'}`;
};

// The names of the columns that the question has and that aren't in the table.
export const lostIn = (item, table) => [
  ...new Set(
    PLACES.map((place) => item[place]).filter(
      (name) =>
        isFilled(name) && !table.columns.some((column) => column.name === name),
    ),
  ),
];
// Whether the rows have the value that the filter keeps.
export function hasKept(item, table) {
  const at = placeOf(table, item.filter);
  if (at === -1 || !isFilled(item.keepOnly)) return true;
  const isKept = keptIn(table, item);
  return table.rows.some((row) => isKept(row[at] ?? ''));
}
// The item with these rows, after they were opened or something was chosen.
export function withRows(item, table) {
  const lost = lostIn(item, table);
  const next = { ...item };
  for (const place of PLACES) if (lost.includes(item[place])) next[place] = '';
  if (!isFilled(next.filter)) next.keepOnly = '';
  next.columns = columnsFrom(item, table);
  if (columnOf(next, next.date)?.order !== 'open') next.order = '';
  next.size = String(table.rows.length);
  const own = asSaid(table, next);
  const result = pivotOf(own, next);
  next.shape = shapeOf(result);
  next.keeps = keepsFrom(next, findingsFor(own, next, result));
  return next;
}
// The item after a choice, when its rows are gone.
export function withoutRows(item) {
  return {
    ...item,
    shape: '',
    keeps: keepsFrom(
      item,
      findingsWithoutRows(item, inOrder(item, foundIn(item))),
    ),
  };
}

// The item after an answer about the period in its amounts. table: null without the rows.
export function withDecimals(item, decimals, table) {
  const next = {
    ...item,
    columns: item.columns.map((column) =>
      column.name === item.value ? { ...column, decimals } : column,
    ),
  };
  return table ? withRows(next, table) : withoutRows(next);
}

// The findings that are there now.
export const foundIn = ({ keeps }) =>
  keeps.filter(({ gone }) => gone !== 'yes');
const openIn = (item) =>
  missingIn(item) ? [] : foundIn(item).filter(({ why }) => !isFilled(why));
export { isOrderOpen, isPeriodOpen };

// ---- R1 and R3 ----

const ASKS = {
  value: (item) =>
    item.kind === 'different'
      ? 'What do you want to count, such as customers?'
      : 'Which column has the amounts?',
  by: () => 'For each what? Choose a column.',
  date: () => 'Which column has the dates?',
  keepOnly: (item) => `Which value of ${item.filter} do you want to keep?`,
};
const rules = fromGaps(
  [
    {
      status: STATUS.open,
      when: ({ columns }) => columns.length === 0,
      ask: "Open a CSV, or paste the rows with their headings. They're never saved.",
      action: 'Open a CSV file',
      goTo: { press: 'Open a CSV file' },
    },
    {
      status: STATUS.question,
      when: ({ kind }) => kind === '',
      ask: 'What do you want to know from these rows?',
      action: 'Go to "Your question"',
      goTo: { part: 'ask' },
    },
    {
      status: STATUS.finish,
      when: (item) => missingIn(item) !== null,
      ask: (item) => ASKS[missingIn(item)](item),
      action: 'Go to that field',
      goTo: (item) => ({ part: missingIn(item) }),
    },
    {
      status: STATUS.order,
      when: isOrderOpen,
      ask: 'Is 3/4/2027 March 4 or April 3?',
      action: 'Go to the question',
      goTo: { part: 'ask' },
    },
    {
      status: STATUS.period,
      when: isPeriodOpen,
      ask: 'Is 1.234 more than 1 thousand, or a little more than 1?',
      action: 'Go to the question',
      goTo: { part: 'ask' },
    },
    {
      status: STATUS.found,
      when: (item) => openIn(item).length > 0,
      ask: (item) => wordsWithoutRows(openIn(item)[0], item, true),
      action: 'Go to "What was found"',
      goTo: { place: 'found' },
    },
  ],
  { rowNames: {}, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4.
export const counts = (item) => [
  countOf('rows', Number(item.size), 'row'),
  { id: 'result', count: item.shape || 'No result yet', words: '' },
  countOf('open', openIn(item).length, 'to look at', 'to look at'),
];

export const sheet = {
  ...shape,
  ...formatsFor(shape, { again: withoutRows }),
  status: rules.status,
  worked: {
    fields: {
      'in words': (item) => (missingIn(item) ? '' : inWords(item)),
      'rows read': ({ size }) => size,
    },
    isOnlyInCsv: true,
    steps: (item) => stepsFor(item, null),
    isStep,
  },
};

// The rules from specs/test-data-maker.md. kinds.js has the ordinary values, awkward.js
// the rows that people forget, rows.js puts them together and sql.js writes them down.
// src/lib/sheet/ holds, saves, exports and imports the settings. The rows are never
// saved: the same settings always give the same ones.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { awkwardOf } from './awkward.js';
import { choicesIn, valuesIn } from './kinds.js';
import { limitProblem, mostAllowed, shortest } from './limits.js';
import { howMany, versionOf } from './settings.js';
import { shape } from './sheet.js';

export const STATUS = {
  none: 'Add a column',
  noName: 'Name every column',
  double: 'Remove a duplicate column',
  noKind: 'Say what is in each column',
  noChoices: 'Fill in the choices',
  limits: 'Set the limits',
  rows: 'Say how many rows',
  room: 'Make room for every row',
  noAwkward: 'Mix in the awkward rows',
  ready: 'Ready',
};
export const WHY_NONE = "Why you're leaving them out";

const inWords = (number) => number.toLocaleString('en-US');
const plain = ({ name }) => name.trim().toLowerCase();
// PostgreSQL keeps 63 bytes of a name, so two long ones can become the same.
const KEPT = 63;
const kept = (row, { database }) =>
  database === 'postgresql'
    ? new TextEncoder().encode(plain(row)).slice(0, KEPT).join()
    : plain(row);
const firstLike = (rows, row, item) =>
  rows.findIndex((one) => kept(one, item) === kept(row, item));
const MOST_FOR_MYSQL = 64;

// R9.
const EXAMPLES = {
  whole: 'whole numbers for its lowest and highest, such as 18 and 120',
  amount:
    'numbers with up to two decimals for its lowest and highest, such as 0.50 and 999.99',
  date: 'dates such as 2027-05-20 for its lowest and highest',
  time: 'dates such as 2027-05-20 for its lowest and highest',
  count: 'a whole number for its lowest, such as 1000',
};
function askLimit(column) {
  const name = inQuotes(column.name);
  const { kind } = column;
  return {
    missing: `What are the lowest and highest values ${name} can have? Bugs hide at the edges, so each gets its own row.`,
    unreadable: `${name} needs ${EXAMPLES[kind]}.`,
    order: `The lowest value for ${name} is higher than the highest. Change one of them.`,
    longest: `"Longest" for ${name} needs to be a whole number from ${shortest(kind)} to ${inWords(mostAllowed(kind))}.`,
  }[limitProblem(column)];
}

const awkwardIn = ({ awkward, columns }) =>
  awkward === 'yes' ? awkwardOf(columns).length : 0;
const isTooFew = (row, item) =>
  row.rule === 'unique' && valuesIn(row) < howMany(item);

// R1 and R3. Everything up to "Make room for every row" has to be right before there
// can be rows.
const NEEDED = [
  {
    status: STATUS.none,
    when: ({ columns }) => columns.length === 0,
    ask: 'Which columns does the table have? Add the first one.',
    action: 'Add a column',
    goTo: 'columns',
  },
  {
    status: STATUS.noName,
    table: 'columns',
    when: ({ name }) => !isFilled(name),
    ask: (row, number) =>
      `Column ${number} has no name. What is it called in the table?`,
    part: 'name',
  },
  {
    status: STATUS.noName,
    table: 'columns',
    when: ({ name }, index, rows, { database }) =>
      database === 'mysql' && name.trim().length > MOST_FOR_MYSQL,
    ask: ({ name }, number) =>
      `The name of column ${number} has ${name.trim().length} characters. MySQL takes ${MOST_FOR_MYSQL} at most.`,
    part: 'name',
  },
  {
    status: STATUS.double,
    table: 'columns',
    when: (row, index, rows, item) => firstLike(rows, row, item) < index,
    ask: (row, number, item) => {
      const first = firstLike(item.columns, row, item);
      return plain(item.columns[first]) === plain(row)
        ? `Column ${number}, ${inQuotes(row.name)}, is the same as column ${first + 1}. Delete one of them.`
        : `PostgreSQL only keeps the first ${KEPT} characters of a name, and columns ${first + 1} and ${number} are the same up to there. Make one of them shorter.`;
    },
    part: 'name',
  },
  {
    status: STATUS.noKind,
    table: 'columns',
    when: ({ kind }) => kind === '',
    ask: ({ name }) => `What is in ${inQuotes(name)}? Choose what fits best.`,
    part: 'kind',
  },
  {
    status: STATUS.noChoices,
    table: 'columns',
    when: (row) => row.kind === 'list' && choicesIn(row).length === 0,
    ask: ({ name }) =>
      `What can ${inQuotes(name)} be? Write the choices with commas between them, such as: open, paid, canceled.`,
    part: 'list',
  },
  {
    status: STATUS.limits,
    table: 'columns',
    when: (row) => limitProblem(row) !== '',
    ask: askLimit,
    part: (row) => (limitProblem(row) === 'longest' ? 'most' : 'low'),
  },
  {
    status: STATUS.rows,
    when: (item) => howMany(item) === null,
    ask: 'How many rows do you need? It can be any number from 1 to 10,000.',
    action: 'Go to "Rows"',
    goTo: { part: 'rows' },
  },
  {
    status: STATUS.rows,
    when: (item) => versionOf(item) === null,
    ask: 'The version needs to be a whole number from 1 to 999,999. Each number gives different rows.',
    action: 'Go to "Version"',
    goTo: { part: 'variant' },
  },
  {
    status: STATUS.room,
    when: (item) => awkwardIn(item) > howMany(item),
    ask: (item) => {
      const [needed, rows] = [awkwardIn(item), howMany(item)];
      return `There are ${needed} awkward rows, but you asked for only ${rows}. Ask for at least ${needed}.`;
    },
    action: 'Go to "Rows"',
    goTo: { part: 'rows' },
  },
  {
    status: STATUS.room,
    table: 'columns',
    when: (row, index, rows, item) => isTooFew(row, item),
    ask: (row, number, item) => {
      const values = valuesIn(row);
      return `${inQuotes(row.name)} is never the same twice, but it has only ${inWords(values)} ${values === 1 ? 'value' : 'values'}, and you asked for ${inWords(howMany(item))} rows. Allow more values, or ask for fewer rows.`;
    },
    part: 'rule',
  },
];

const found = (gaps) =>
  fromGaps(gaps, { rowNames: { columns: 'column' }, ready: STATUS.ready });
const needed = found(NEEDED);
// Whether there can be rows.
export const canMake = (item) => needed.nextStep(item) === null;

const rules = found([
  ...NEEDED,
  {
    status: STATUS.noAwkward,
    when: ({ awkward, whyNone }) => awkward === 'no' && !isFilled(whyNone),
    ask: "Neat rows hide bugs. Mix in the awkward ones, or say why this test doesn't need them.",
    action: `Go to "${WHY_NONE}"`,
    goTo: { part: 'whyNone' },
  },
]);
export const { nextStep } = rules;

// R4.
export const counts = (item) => [
  countOf('columns', item.columns.length, 'column'),
  countOf('rows', howMany(item) ?? 0, 'row'),
  countOf('awkward', canMake(item) ? awkwardIn(item) : 0, 'awkward', 'awkward'),
];

export const sheet = {
  ...shape,
  ready: STATUS.ready,
  status: rules.status,
};

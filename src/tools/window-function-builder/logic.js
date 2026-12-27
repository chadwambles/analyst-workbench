// The rules from specs/window-function-builder.md. plan.js reads the names and the
// numbers, sql.js writes the query, words.js says it in words and example.js works it
// out for a few rows. src/lib/sheet/ holds, saves, exports and imports the queries.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { findingsOf, FOUND, inBoth } from './found.js';
import {
  canShare,
  columnIn,
  groupsIn,
  hasOrder,
  isSameName,
  LIMITS,
  MOST_GROUPS,
  numberOf,
  tableIn,
} from './plan.js';
import { shape } from './sheet.js';

export const STATUS = {
  noWant: 'Say what you want',
  noTable: 'Name the table',
  noValue: 'Say which number',
  noOrder: 'Add a column',
  noName: 'Name every column',
  noGroups: 'Say when it starts again',
  noTies: 'Say what to do with ties',
  noNumber: 'Say how many rows',
  chance: "Don't leave it to chance",
  both: 'Order by something else',
  ready: 'Ready',
};

// The labels that a callout goes to.
export const LABELS = {
  want: 'What you want',
  table: 'Table',
  value: 'Column with the number',
  back: 'How many rows back',
  size: 'Rows in the average',
  top: 'Keep only the first',
  again: 'Does it start again?',
  restart: 'Start again for each',
  ties: 'Can two rows be alike?',
  why: "Why that's fine",
};
const goTo = (part) => ({ action: `Go to "${LABELS[part]}"`, goTo: { part } });

const TO_DO = {
  total: 'to add up',
  before: 'to compare',
  average: 'to average',
  share: 'to take the share of',
};
const AIM = {
  total: 'a running total means',
  rank: 'a rank means',
  before: 'the row before means',
  average: 'a moving average means',
};
const NUMBERS = {
  size: 'A moving average needs a whole number of rows from 2 to 1,000.',
  back: '"How many rows back" needs a whole number from 1 to 1,000.',
  top: '"Keep only the first" needs a whole number from 1 to 100,000. Or leave it empty.',
};

const isMissing = ({ problem }) => problem === 'missing';
const earlier = (rows, row) =>
  rows.findIndex(({ name }) => {
    const [a, b] = [columnIn(name), columnIn(row.name)];
    return !a.problem && !b.problem && isSameName(a, b);
  });
const orderProblem = (row, index, rows) => {
  const { problem } = columnIn(row.name);
  if (problem) return problem;
  return earlier(rows, row) < index ? 'twice' : '';
};
const isOpen = (query, id) =>
  !isFilled(query.why) && findingsOf(query).some((one) => one.id === id);

// R1 and R3. Everything up to "Say how many rows" has to be right before there is SQL.
const NEEDED = [
  {
    status: STATUS.noWant,
    when: ({ want }) => want === '',
    ask: 'What do you want to know about each row?',
    ...goTo('want'),
  },
  {
    status: STATUS.noTable,
    when: (query) => Boolean(tableIn(query).problem),
    ask: (query) => {
      const found = tableIn(query);
      return isMissing(found)
        ? 'Which table are the rows in?'
        : `The name of the table can't be used: ${found.problem}`;
    },
    ...goTo('table'),
  },
  {
    status: STATUS.noValue,
    when: ({ want, value }) =>
      want !== 'rank' && Boolean(columnIn(value).problem),
    ask: ({ want, value }) => {
      const found = columnIn(value);
      return isMissing(found)
        ? `Which column has the number ${TO_DO[want]}?`
        : `The name of the column with the number can't be used: ${found.problem}`;
    },
    ...goTo('value'),
  },
  {
    status: STATUS.noOrder,
    when: (query) => hasOrder(query) && query.order.length === 0,
    ask: ({ want }) =>
      `In what order do the rows go? Without an order, ${AIM[want]} nothing.`,
    action: 'Add a column',
    goTo: 'order',
  },
  {
    status: STATUS.noName,
    table: 'order',
    when: (row, index, rows, query) =>
      hasOrder(query) && orderProblem(row, index, rows) !== '',
    ask: (row, number, { order }) => {
      const problem = orderProblem(row, number - 1, order);
      if (problem === 'missing') {
        return `Column ${number} has no name. What decides the order?`;
      }
      return problem === 'twice'
        ? `Column ${number}, ${inQuotes(row.name)}, is the same as column ${earlier(order, row) + 1}. Delete one of them.`
        : `The name of column ${number} can't be used: ${problem}`;
    },
    part: 'name',
  },
  {
    status: STATUS.noGroups,
    when: ({ again }) => again === '',
    ask: 'Does it cover all rows, or start again for each customer, region or month?',
    ...goTo('again'),
  },
  {
    status: STATUS.noGroups,
    when: (query) => Boolean(groupsIn(query).problem),
    ask: (query) => {
      const found = groupsIn(query);
      if (found.problem === 'too many') {
        return `Under "${LABELS.restart}" there are ${found.count} columns. The limit is ${MOST_GROUPS}.`;
      }
      return isMissing(found)
        ? 'What does it start again for? Write the column, such as region.'
        : `Under "${LABELS.restart}", a name can't be used: ${found.problem}`;
    },
    ...goTo('restart'),
  },
  {
    status: STATUS.noTies,
    when: (query) =>
      hasOrder(query) &&
      (query.ties === '' || (query.ties === 'same' && !canShare(query))),
    ask: ({ ties, order }) => {
      if (ties === 'same') {
        return 'Two rows that are alike can\'t both be the row before. Add a column that decides, such as an ID, and then choose "No".';
      }
      const what =
        order.length === 1
          ? `the same ${inQuotes(order[0].name)}`
          : `the same values in all ${order.length} columns`;
      return `Can two rows have ${what}? If so, the order doesn't say which comes first.`;
    },
    ...goTo('ties'),
  },
  ...Object.keys(LIMITS).map((part) => ({
    status: STATUS.noNumber,
    when: (query) => {
      const found = numberOf(query);
      return Boolean(found.isWrong) && found.part === part;
    },
    ask: NUMBERS[part],
    ...goTo(part),
  })),
];

const found = (gaps) =>
  fromGaps(gaps, { rowNames: { order: 'column' }, ready: STATUS.ready });
const needed = found(NEEDED);
// Whether there can be SQL.
export const canWrite = (query) => needed.nextStep(query) === null;

const rules = found([
  ...NEEDED,
  {
    status: STATUS.chance,
    when: (query) => isOpen(query, 'chance'),
    ask: "When two rows are alike, the database chooses which comes first, and it can choose differently next time. Add a column that decides, such as an ID, or say why it's fine.",
    action: 'Add a column',
    goTo: 'order',
  },
  {
    status: STATUS.both,
    table: 'order',
    when: (row, index, rows, query) =>
      isOpen(query, 'both') && inBoth(query) === row,
    ask: ({ name }) =>
      `${inQuotes(name)} is the same for every row in its group, so it can't decide the order. Take it out, or say why it's fine.`,
    part: 'name',
  },
]);
export const { nextStep } = rules;

// R4.
export const counts = (query) => {
  const all = findingsOf(query).length;
  const isKept = isFilled(query.why);
  return [
    countOf('order', hasOrder(query) ? query.order.length : 0, 'column'),
    countOf('open', isKept ? 0 : all, 'to look at', 'to look at'),
    countOf('kept', isKept ? all : 0, 'kept', 'kept'),
  ];
};

export const sheet = {
  ...shape,
  ready: STATUS.ready,
  status: rules.status,
  worked: {
    fields: {
      found: (query) =>
        findingsOf(query)
          .map(({ id }) => FOUND[id])
          .join('; '),
    },
  },
};

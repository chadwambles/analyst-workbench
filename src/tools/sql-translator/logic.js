// The rules from specs/sql-translator.md. explain.js says what a query does, with
// say.js for its values, easy.js for what is easy to miss and names.js for names.
// src/lib/sheet/ holds, saves, exports and imports the translations.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { toText } from '../../lib/sql/lines.js';
import { hasTables, readingOf, todayIs } from './asking.js';
import { explain } from './explain.js';
import { shape } from './sheet.js';
import { columnProblem, tableProblem } from './tables.js';

export const STATUS = {
  empty: 'Paste a query',
  open: "Find what isn't closed",
  notSql: 'Check that it is SQL',
  stop: 'Stop before you run it',
  unread: 'Read one part yourself',
  explained: 'Explained',
  noQuestion: 'Write your question',
  noTables: 'List your tables',
  wrongTables: 'Fix your tables',
  tooMuch: 'Too much for this tool',
  again: 'Say it another way',
  ask: 'Answer a question',
  ready: 'SQL is ready',
};

export const isWords = ({ direction }) => direction === 'words';

// The explanation of the last few queries that were asked about, so that the status,
// the counts and the screen work it out once.
// The list asks about each of them, so there has to be room for all.
const MOST_KEPT = 1000;
const kept = new Map();
export function explanationOf({ lines, database }) {
  const text = toText(lines);
  const key = `${database} ${text}`;
  const found = kept.get(key) ?? explain(text, database);
  kept.delete(key);
  kept.set(key, found);
  if (kept.size > MOST_KEPT) kept.delete(kept.keys().next().value);
  return found;
}

// The reading of the last questions, kept in the same way. It changes with the day.
const read = new Map();
export function askedOf(item) {
  const { question, database, tables, columns, answers } = item;
  const today = todayIs();
  const key = JSON.stringify([
    today,
    database,
    question,
    tables,
    columns,
    answers,
  ]);
  const found = read.get(key) ?? readingOf(item, today);
  read.delete(key);
  read.set(key, found);
  if (read.size > MOST_KEPT) read.delete(read.keys().next().value);
  return found;
}

const hasNoWords = ({ lines }) => !lines.some(({ text }) => isFilled(text));

const askOpen = ({ what, line }) =>
  what === 'parenthesis'
    ? `The parenthesis on line ${line} is never closed, so nothing can be explained yet.`
    : `The ${what} on line ${line} is never closed, so nothing after it can be explained.${
        what === 'quote' && line > 1 ? ' It may start on an earlier line.' : ''
      }`;

const unreadIn = (item) =>
  explanationOf(item).statements.flatMap(({ unread }) => unread);
const dangersIn = (item) =>
  explanationOf(item).statements.flatMap(({ danger }) => danger ?? []);

const askClosed = (line) =>
  `Line ${line} closes a parenthesis that was never opened, so nothing can be explained yet. Is a part of the query missing?`;

// A gap about a line of the query. find(item): what it is about, or undefined.
const gap = (status, find, lineOf, ask) => ({
  status,
  when: (item) => !isWords(item) && find(item) !== undefined,
  ask: (item) => ask(find(item), item),
  action: (item) => `Go to line ${lineOf(find(item))}`,
  goTo: (item) => ({ line: lineOf(find(item)), part: 'query' }),
});

// A gap in what the reading found: which of its lists, and whether it is there.
const asked = (status, list, action, place) => ({
  status,
  when: (item) => isWords(item) && askedOf(item)[list].length > 0,
  ask: (item) =>
    `${askedOf(item)[list][0].text}${
      list === 'cant'
        ? " The tool can't do that yet. You can copy a prompt for your own AI."
        : ''
    }`,
  action,
  goTo: { place },
});

// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.empty,
      when: (item) => !isWords(item) && hasNoWords(item),
      ask: "Paste the query you want in plain words. It's never run.",
      action: 'Go to "Query"',
      goTo: { part: 'query' },
    },
    gap(
      STATUS.open,
      (item) => explanationOf(item).open[0],
      ({ line }) => line,
      askOpen,
    ),
    gap(
      STATUS.open,
      (item) => explanationOf(item).closed[0],
      (line) => line,
      askClosed,
    ),
    gap(
      STATUS.notSql,
      (item) => (explanationOf(item).isSql ? undefined : 1),
      () => 1,
      (_, item) =>
        /\b(?:select|insert|update|delete)\b/i.test(toText(item.lines))
          ? "This doesn't start like SQL. Take out what is in front of the query."
          : "This doesn't look like SQL. There is no SELECT, INSERT, UPDATE or DELETE in it.",
    ),
    gap(
      STATUS.stop,
      (item) => dangersIn(item)[0],
      ({ from }) => from,
      ({ text }) => text.replace(/\.$/, ', because there is no WHERE.'),
    ),
    gap(
      STATUS.unread,
      (item) => unreadIn(item)[0],
      ({ from }) => from,
      ({ quote, from }) =>
        `I can't explain "${quote}" on line ${from}. Read that part yourself.`,
    ),
    {
      status: STATUS.noQuestion,
      when: (item) => isWords(item) && !isFilled(item.question),
      ask: 'What do you want to know?',
      action: 'Go to "Question"',
      goTo: { part: 'question' },
    },
    {
      status: STATUS.noTables,
      when: (item) => isWords(item) && !hasTables(item),
      ask: 'Which tables is the answer in? List their columns, or paste CREATE TABLE.',
      action: 'Go to "Your tables"',
      goTo: { place: 'tables' },
    },
    {
      status: STATUS.wrongTables,
      table: 'tables',
      when: (row, index, rows, item) =>
        isWords(item) && tableProblem(row, index, rows) !== null,
      ask: (row, number, item) => tableProblem(row, number - 1, item.tables),
      part: 'name',
    },
    {
      status: STATUS.wrongTables,
      table: 'columns',
      when: (row, index, rows, item) =>
        isWords(item) && columnProblem(row, index, rows, item) !== null,
      ask: (row, number, item) =>
        columnProblem(row, number - 1, item.columns, item),
      part: (row, number, item) => columnPart(row, number - 1, item),
    },
    asked(STATUS.tooMuch, 'cant', 'Go to the prompt', 'prompt'),
    asked(STATUS.again, 'again', 'Go to "How I read it"', 'reading'),
    asked(STATUS.ask, 'asks', 'Go to "How I read it"', 'reading'),
  ],
  { rowNames: { tables: 'table', columns: 'column' }, ready: STATUS.explained },
);
export const { nextStep } = rules;
// Both say that nothing is missing.
const statusOf = (item) => {
  const status = rules.status(item);
  return status === STATUS.explained && isWords(item) ? STATUS.ready : status;
};

// R4.
export const counts = (item) =>
  isWords(item) ? countsOfWords(item) : countsOfSql(item);
function countsOfWords(item) {
  const { asks, again } = askedOf(item);
  return [
    countOf('tables', item.tables.length, 'table'),
    countOf('asks', asks.length, 'to answer', 'to answer'),
    countOf('again', again.length, 'not understood', 'not understood'),
  ];
}
const countsOfSql = (item) => [
  countOf('lines', item.lines.length, 'line'),
  countOf('unread', unreadIn(item).length, 'not explained', 'not explained'),
];

// The part of a column that is wrong.
function columnPart({ name, table }, index, item) {
  if (!isFilled(name)) return 'name';
  if (!item.tables.some(({ id }) => id === table)) return 'table';
  const alone = { name, table, to: '' };
  return columnProblem(alone, index, item.columns, item) === null
    ? 'to'
    : 'name';
}

// R9, as text for a message.
export function explanationText(item) {
  const { statements } = explanationOf(item);
  const steps = (list, depth) =>
    list.flatMap(({ text, inside }, index) => [
      `${'   '.repeat(depth)}${index + 1}. ${text}`,
      ...steps(inside, depth + 1),
    ]);
  const parts = statements.map((one, index) =>
    [
      statements.length > 1 && `Statement ${index + 1}`,
      one.danger?.text,
      one.sentence?.text ?? one.sentenceWhy,
      one.row?.text ?? (one.rowWhy !== one.sentenceWhy && one.rowWhy),
      `Step by step:\n${steps(one.steps, 0).join('\n')}`,
      one.easy.length > 0 &&
        `Easy to miss:\n${one.easy.map(({ text }) => `- ${text}`).join('\n')}`,
    ]
      .filter(Boolean)
      .join('\n\n'),
  );
  return parts.join('\n\n');
}

export const sheet = {
  ...shape,
  ready: STATUS.explained,
  alsoReady: [STATUS.ready],
  status: statusOf,
  nothing: {
    words: 'Nothing to translate yet.',
    when: (item) =>
      Object.keys(shape.tables).every((table) => item[table].length === 0) &&
      !isFilled(item.question),
  },
  worked: {
    isOnlyInCsv: true,
    fields: {
      explained: (item) =>
        explanationOf(item)
          .statements.flatMap(({ sentence }) => sentence?.text ?? [])
          .join(' '),
    },
  },
};

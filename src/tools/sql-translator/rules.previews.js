// The rules for a translation from a question, R1, R3 and R4 in specs/sql-translator.md.
// rules.live.js is its twin for the live site, where there are none.
import { countOf } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { hasTables, readingOf, todayIs } from './asking.js';
import { keeper } from './kept.js';
import { columnProblem, tableProblem } from './tables.js';

export const MORE_STATUS = {
  noQuestion: 'Write your question',
  noTables: 'List your tables',
  wrongTables: 'Fix your tables',
  tooMuch: 'Too much for this tool',
  again: 'Say it another way',
  ask: 'Answer a question',
  ready: 'SQL is ready',
};
export const ALSO_READY = [MORE_STATUS.ready];

export const isWords = ({ direction }) => direction === 'words';
// status: "Explained", which for a question is "SQL is ready".
export const statusOfWords = () => MORE_STATUS.ready;

// The reading of the last questions. It changes with the day.
const keep = keeper();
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
  return keep(key, () => readingOf(item, today));
}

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

// The part of a column that is wrong.
function columnPart({ name, table }, index, item) {
  if (!isFilled(name)) return 'name';
  if (!item.tables.some(({ id }) => id === table)) return 'table';
  const alone = { name, table, to: '' };
  return columnProblem(alone, index, item.columns, item) === null
    ? 'to'
    : 'name';
}

export const moreGaps = [
  {
    status: MORE_STATUS.noQuestion,
    when: (item) => isWords(item) && !isFilled(item.question),
    ask: 'What do you want to know?',
    action: 'Go to "Question"',
    goTo: { part: 'question' },
  },
  {
    status: MORE_STATUS.noTables,
    when: (item) => isWords(item) && !hasTables(item),
    ask: 'Which tables is the answer in? List their columns, or paste CREATE TABLE.',
    action: 'Go to "Your tables"',
    goTo: { place: 'tables' },
  },
  {
    status: MORE_STATUS.wrongTables,
    table: 'tables',
    when: (row, index, rows, item) =>
      isWords(item) && tableProblem(row, index, rows) !== null,
    ask: (row, number, item) => tableProblem(row, number - 1, item.tables),
    part: 'name',
  },
  {
    status: MORE_STATUS.wrongTables,
    table: 'columns',
    when: (row, index, rows, item) =>
      isWords(item) && columnProblem(row, index, rows, item) !== null,
    ask: (row, number, item) =>
      columnProblem(row, number - 1, item.columns, item),
    part: (row, number, item) => columnPart(row, number - 1, item),
  },
  asked(MORE_STATUS.tooMuch, 'cant', 'Go to the prompt', 'prompt'),
  asked(MORE_STATUS.again, 'again', 'Go to "How I read it"', 'reading'),
  asked(MORE_STATUS.ask, 'asks', 'Go to "How I read it"', 'reading'),
];

export function countsOfWords(item) {
  const { asks, again } = askedOf(item);
  return [
    countOf('tables', item.tables.length, 'table'),
    countOf('asks', asks.length, 'to answer', 'to answer'),
    countOf('again', again.length, 'not understood', 'not understood'),
  ];
}

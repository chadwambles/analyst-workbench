// A question, its reading and its SQL, for the screen. Rules R13 to R17 in
// specs/sql-translator.md. The folder ask/ does the reading.
import { isFilled } from '../../lib/sheet/work.js';
import { phraseOf, schemaOf } from './ask/links.js';
import { readQuestion } from './ask/read.js';
import { toSql } from './ask/sql.js';
import {
  nameOf,
  quote,
  againWords,
  askWords,
  cantWords,
  decisionsOf,
  timesOf,
} from './ask/words.js';
import { columnProblem, tableProblem } from './tables.js';

// The day on this device, as 2027-03-04.
export function todayIs(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
}

export const hasTables = ({ tables, columns }) =>
  columns.some(({ table }) => tables.some(({ id }) => id === table));
export const isWrong = (item) =>
  item.tables.some((row, index, rows) => tableProblem(row, index, rows)) ||
  item.columns.some((row, index, rows) =>
    columnProblem(row, index, rows, item),
  );

const NOTHING = {
  state: 'nothing',
  lines: [],
  notNeeded: [],
  asks: [],
  again: [],
  cant: [],
  decided: [],
  sql: null,
};
// Words that need a column with numbers.
const IS_SUM = /^(?:average|avg|mean|median|total|sum)$/i;
const quiet = ({ kind }) => ['noise', 'glue'].includes(kind);

// Whether the words are what the visitor listed under "Also called".
function calledSo({ tables }, words, reads) {
  const phrase = phraseOf(words);
  return tables
    .flatMap((table) => [
      { name: table.name, also: table.also },
      ...table.columns.map((column) => ({
        name: nameOf(column),
        also: column.also,
      })),
    ])
    .some(
      ({ name, also }) =>
        reads.split(' ').includes(name) &&
        also.some((one) => phraseOf(one) === phrase),
    );
}

// Returns
//   state: 'nothing', 'cant', 'again', 'ask' or 'ready'
//   lines: [{ words, reads, choices, means, state }], the parts of the question in
//     their order. choices: [{ means, words }], when there is another way to read it.
//     state: 'ask', 'again' or 'cant' when it isn't clear
//   notNeeded: the words that don't change the answer
//   asks: [{ words, text, choices }], again: [{ words, text }], cant: [{ words, text }]
//   decided: in sentences. sql: the SQL, or null
export function readingOf(item, today = todayIs()) {
  const { question, answers, database } = item;
  if (!isFilled(question) || !hasTables(item) || isWrong(item)) return NOTHING;
  const schema = schemaOf(item);
  const read = readQuestion(question, schema, { answers, today });
  const { problems, plan, parts, options } = read;
  const sql = plan ? toSql(plan, database) : null;
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();

  const asks = [];
  const again = [];
  const cant = [];
  for (const one of problems) {
    const { kind, words } = one;
    const isIn = (all) => all.some((other) => same(other.words, words));
    if (kind === 'cant') {
      if (!isIn(cant)) cant.push({ words, text: cantWords(one) });
    } else if (kind === 'unknown') {
      if (!isIn(again)) {
        again.push({
          words,
          text: IS_SUM.test(words)
            ? `I don't know what to take ${quote(words)} of. Name one column with numbers. This tool can't work out the time between two dates.`
            : `I don't know ${quote(words)}. Say it another way, or add it under "Also called".`,
        });
      }
    } else if (one.choices.length === 0) {
      if (!isIn(again)) {
        again.push({ words, text: againWords(one), isAsk: true });
      }
    } else if (!isIn(asks)) {
      asks.push({
        words,
        text: askWords(one),
        choices: one.choices.map((own) => ({
          means: own.means,
          words: own.words,
        })),
      });
    }
  }

  const times = plan ? timesOf(plan, today) : new Map();
  const stateOf = (words) =>
    [
      ['cant', cant],
      ['again', again],
      ['ask', asks],
    ].find(([, all]) => all.some((one) => same(one.words, words)))?.[0];
  // A word that was read as another one, such as "custmers".
  const fixedIn = (words) => {
    const own = read.fixed.find(
      ({ text, wrote }) =>
        words.split(/\s+/).includes(text) && !same(text, wrote),
    );
    return own ? `Read as ${quote(own.wrote)}` : '';
  };
  const lineOf = (words, reads, when) => {
    const own = options.find((one) => same(one.words, words));
    return {
      ...{ words, reads: when ?? reads, state: stateOf(words) },
      isWhole: Boolean(when),
      choices: own?.choices ?? [],
      means: own?.means ?? '',
      isChosen: answers.some((one) => same(one.words, words)),
      isAsk: again.some((one) => one.isAsk && same(one.words, words)),
      reason: calledSo(schema, words, reads)
        ? 'You call it that'
        : fixedIn(words),
    };
  };
  const lines = parts
    .filter((one) => !quiet(one))
    .map(({ words, reads, at }) =>
      lineOf(words, reads === 'time' ? '' : reads, times.get(at)),
    );
  // What is about more than one part, such as "over 100 in total".
  for (const { words } of [...options, ...cant, ...again]) {
    const isSaid = question.toLowerCase().includes(words.toLowerCase());
    if (isSaid && !lines.some((one) => same(one.words, words))) {
      const own = options.find((one) => same(one.words, words));
      const chosen = own?.choices.find(({ means }) => means === own.means);
      lines.push(lineOf(words, chosen?.words ?? ''));
    }
  }
  return {
    state:
      cant.length > 0
        ? 'cant'
        : again.length > 0
          ? 'again'
          : asks.length > 0
            ? 'ask'
            : 'ready',
    lines,
    notNeeded: [
      ...new Set(parts.filter(quiet).map(({ words }) => words.toLowerCase())),
    ],
    fixed: read.fixed,
    ...{ asks, again, cant },
    decided: plan ? decisionsOf(plan, { database, today }) : [],
    sql,
    plan,
  };
}

// The answers with this one, or without any for the words when means is ''.
export function withAnswer(answers, words, means, makeId) {
  const rest = answers.filter(
    (one) => one.words.toLowerCase() !== words.toLowerCase(),
  );
  return means ? [...rest, { id: makeId(), words, means }] : rest;
}

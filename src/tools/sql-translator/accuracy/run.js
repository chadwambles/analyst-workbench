// Runs the questions of the accuracy test. Rule R19 in specs/sql-translator.md.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { splitLines } from '../../../lib/sql/lines.js';
import { pathTo, stepsTo } from '../ask/links.js';
import { readingOf } from '../asking.js';
import { explanationOf } from '../logic.js';

// RegExp.escape is too new for the Node that GitHub runs.
const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The day that the questions were written for.
export const TODAY = '2026-11-18';

export const readJson = (name) =>
  JSON.parse(readFileSync(new URL(name, import.meta.url)));

// A made-up database as "Your tables".
export function listed({ tables, columns }) {
  const own = tables.map(({ name, row = '', also = '' }, index) => ({
    id: `t${index}`,
    ...{ name, row, also },
  }));
  return {
    tables: own,
    columns: columns.map((column, index) => ({
      id: `c${index}`,
      table: own.find(({ name }) => name === column.table).id,
      ...{ name: column.name, type: column.type },
      key: column.key ? 'key' : 'no',
      to: column.to ?? '',
      also: column.also ?? '',
      values: column.values ?? '',
    })),
  };
}

// Reads it, and presses the answers that came with the question.
export function asked({ question, answers = [] }, tables, database) {
  const given = [];
  const item = { question, database, answers: given, ...tables };
  const isAbout = (a, b) =>
    a.toLowerCase().includes(b.toLowerCase()) ||
    b.toLowerCase().includes(a.toLowerCase());
  for (;;) {
    const reading = readingOf(item, TODAY);
    const found = reading.asks
      .flatMap(({ words, choices }) =>
        answers.map(({ words: about, means }) =>
          isAbout(words, about) && choices.some((one) => one.means === means)
            ? { id: words, words, means }
            : null,
        ),
      )
      .find(Boolean);
    if (!found) return reading;
    given.push(found);
  }
}

// Text as it comes out of the database, so a number or a day isn't changed on the way.
const TYPES = [16, 20, 21, 23, 25, 700, 701, 1082, 1114, 1184, 1700, 3802];
const parsers = Object.fromEntries(TYPES.map((type) => [type, (text) => text]));
const cell = (value) => {
  if (value === null) return '-';
  if (!/^-?\d+(\.\d+)?$/.test(value))
    return value.replace(/ 00:00:00(?:\+00)?$/, '');
  return String(Math.round(Number(value) * 1e4) / 1e4);
};
export async function databasesOf(all) {
  const found = {};
  for (const one of all) {
    const db = new PGlite();
    await db.exec(one.seed);
    found[one.id] = {
      tables: listed(one),
      close: () => db.close(),
      // The rows, each as a text. In their order only when that was asked for.
      async rows(sql, isOrdered) {
        const text = sql
          .replace(/;$/, '')
          .replaceAll('CURRENT_DATE', `DATE '${TODAY}'`);
        const { rows } = await db.query(text, [], {
          rowMode: 'array',
          parsers,
        });
        const all = rows.map((row) => row.map(cell).sort().join(' | '));
        return isOrdered ? all : all.sort();
      },
    };
  }
  return found;
}

// How each question went: 'right', 'asked', 'turned down', 'wrong', or 'fine' when it
// shouldn't be answered and wasn't.
export async function resultsOf(questions, databases) {
  const results = [];
  for (const question of questions) {
    const { db, sql, ordered, expect } = question;
    const { tables, rows } = databases[db];
    const reading = asked(question, tables, 'postgresql');
    const isToDo = expect === 'sql';
    let result = reading.state === 'ask' ? 'asked' : 'turned down';
    if (reading.sql) {
      result = 'wrong';
      if (isToDo) {
        const [ours, theirs] = [
          await rows(reading.sql, ordered),
          await rows(sql, ordered),
        ];
        if (ours.join('\n') === theirs.join('\n')) result = 'right';
      }
    } else if (!isToDo) result = 'fine';
    results.push({ question, reading, result });
  }
  return results;
}

// ---- The SQL, back to words.

const plain = (name) => name.replaceAll('_', ' ').toLowerCase();
const sorted = (words) => [...new Set(words)].sort();
const all = (steps) => steps.flatMap((step) => [step, ...all(step.inside)]);

// What "How I read it" stands for, as lists of plain names.
export function listsOfReading({ plan }) {
  // "How many different products" counts their number in the table it starts from.
  const measured = ({ column, isDistinct, table }) =>
    column ??
    (isDistinct ? pathTo(plan.base, table).path.at(-1) : null) ??
    // With the ones without any, it counts the rows that belong to one.
    (plan.isZero ? pathTo(plan.base, plan.groups[0].table).path[0] : null);
  const inner = [...plan.exists, ...plan.counts];
  const filters = [...plan.where, ...inner.flatMap(({ where }) => where)];
  const names = (columns) =>
    sorted(columns.filter(Boolean).map(({ name }) => plain(name)));
  const isTotal = plan.measures.length > 0 || plan.groups.length > 0;
  const groups = plan.groups.flatMap(({ table, show, column }) =>
    table ? [...show, ...table.keys] : [column],
  );
  // The tables on the way are used too.
  const way = (from, all) => [
    from,
    ...all
      .filter(Boolean)
      .flatMap((to) =>
        to === from
          ? []
          : stepsTo(from, to).flatMap((step) => [step.from, step.to]),
      ),
  ];
  const used = [
    ...way(plan.base, [
      ...plan.where.flatMap(({ column, other }) => [
        column.table,
        other?.table,
      ]),
      ...plan.measures.map((one) => measured(one)?.table),
      ...plan.groups.map(({ table, column }) => table ?? column.table),
      ...(isTotal ? [] : plan.show.map(({ table }) => table)),
    ]),
    ...inner.flatMap(({ table, where, column }) =>
      way(table, [
        plan.base,
        column?.table,
        ...where.map((one) => one.column.table),
      ]),
    ),
  ];
  return {
    tables: sorted(used.map(({ name }) => plain(name))),
    conditions: names(filters.flatMap(({ column, other }) => [column, other])),
    values: sorted(
      filters.flatMap(({ test, values, op, a, b, value }) =>
        test === 'value'
          ? values.map((one) => one.toLowerCase())
          : test === 'number'
            ? [a, ...(op === 'between' ? [b] : [])].map(String)
            : test === 'like'
              ? [value.toLowerCase()]
              : [],
      ),
    ),
    groups: names(groups),
    measures: names([
      ...plan.measures.map(measured),
      ...plan.counts.map(({ column }) => column),
    ]),
    shown: isTotal
      ? []
      : names(plan.show.length > 0 ? plan.show : plan.base.columns),
    order: (plan.order ?? []).length > 0,
    cut: plan.top?.n ?? null,
  };
}

// The names in a text. The longest first, so "order date" isn't "order".
function namesIn(text, names) {
  let rest = text;
  const seen = [];
  for (const name of [...names].sort((a, b) => b.length - a.length)) {
    const at = new RegExp(
      `(?<![\\p{L}\\p{N}])${escaped(name)}(?![\\p{L}\\p{N}])`,
      'gu',
    );
    if (rest.search(at) >= 0) seen.push(name);
    rest = rest.replace(at, '\u0000');
  }
  return sorted(seen);
}

// The same lists, found in the words that explain the SQL. values: the ones to look
// for, because a value can be any text.
export function listsOfWords(sql, database, tables, { values }) {
  const { statements } = explanationOf({ lines: splitLines(sql), database });
  const texts = all(statements[0].steps).map(({ text }) => text.toLowerCase());
  const of = (start) => texts.filter((text) => start.test(text));
  const inside = all(statements[0].steps.flatMap((step) => step.inside)).filter(
    ({ text }) => /^(?:Make one group|Take all these)/.test(text),
  ).length;
  const columns = sorted(tables.columns.map(({ name }) => plain(name)));
  const known = sorted(tables.tables.map(({ name }) => plain(name)));
  // How two tables belong together is a join, and not a condition.
  const some = (words) => words.map(escaped).join('|');
  const key = `(?:${some(columns)})(?: of (?:${some(known)}))?`;
  const isJoin = new RegExp(`\\b${key} is ${key}(?![\\p{L}\\p{N}])`, 'gu');
  const conditions = of(/^keep only the rows/)
    .join('\n')
    .replace(isJoin, '')
    // A time, and not a column called "days".
    .replace(/\b\d+ days? (?=before|after)/g, '');
  // Without the values, or one that is called as a column counts as that column.
  let bare = conditions;
  for (const value of [...values].sort((a, b) => b.length - a.length)) {
    if (!columns.includes(value))
      bare = bare.replace(
        new RegExp(
          `(?<![\\p{L}\\p{N}])${escaped(value)}(?![\\p{L}\\p{N}])`,
          'gu',
        ),
        '\u0000',
      );
  }
  // Apart from what a query inside it shows, which is only an amount.
  const outer = statements[0].steps
    .map(({ text }) => text.toLowerCase())
    .filter((text) => /^show /.test(text));
  const isMeasure =
    /^the (?:total|average|lowest|highest|earliest|latest|number)(?: value)? (?:of )?/;
  const partsOf = (text) =>
    text.replace(/^show /, '').split(/, (?=the )| and (?=the )/);
  const measures = of(/^show /)
    .flatMap(partsOf)
    .filter((part) => isMeasure.test(part))
    .map((part) =>
      part
        .replace(isMeasure, '')
        .replace(/,? ?called ".*/s, '')
        .replace(/^different /, ''),
    );
  const cut = of(/^keep the first/)[0];
  return {
    tables: sorted(
      of(/^(?:start with|add) /).flatMap((text) =>
        namesIn(text.split(/[,.]/)[0], known).slice(0, 1),
      ),
    ),
    conditions: namesIn(bare, columns),
    values: sorted(values.filter((value) => conditions.includes(value))),
    groups: namesIn(
      of(/^make one group/)
        .join('\n')
        .replaceAll('make one group for each', ''),
      columns,
    ),
    measures: namesIn(measures.join('\n'), columns),
    shown:
      of(/^(?:make one group|take all these)/).length > inside
        ? []
        : namesIn(outer.join('\n').replace(/^show /gm, ''), columns),
    order: of(/^sort by /).length > 0,
    cut: cut ? Number(/\d+/.exec(cut)?.[0] ?? 1) : null,
  };
}

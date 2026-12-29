// What the listed tables are, and how they are linked. Rules R12 and R16 in
// specs/sql-translator.md.
import { isFilled } from '../../../lib/sheet/work.js';
import { readName } from '../../../lib/sqlNames.js';
import { stem } from './tokens.js';

const splitWords = (text) =>
  text
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
    .toLowerCase()
    .split(/[^\p{L}\p{N}']+/u)
    .filter(Boolean);
export const phraseOf = (text) =>
  splitWords(text)
    .map((word) => stem(word.replace(/'s?$/, '')))
    .join(' ');
const listed = (text) =>
  text
    .split(/[,;]/)
    .map((one) => one.trim())
    .filter(Boolean);

// A name as it is shown, without quotes, and its parts for sql.js.
function named(text, most) {
  const { parts = [{ name: text.trim(), quoted: false }] } = readName(
    text,
    most,
  );
  return { name: parts.map(({ name }) => name).join('.'), parts };
}
const isSame = (a, b) => a.toLowerCase() === b.toLowerCase();
const lastOf = ({ parts }) => parts.at(-1).name;

// The table that a link goes to, and its column when that is said, such as "customers"
// or "customers.customer_id". { table: null } when there is no such table.
export function linkOf(to, tables) {
  const [, before, inside] = /^([^(]*)\(([^)]*)\)\s*$/.exec(to) ?? [];
  const { parts = [] } = readName(before ?? to, 4);
  const find = (own) =>
    tables.find(({ name }) =>
      isSame(name, own.map((part) => part.name).join('.')),
    ) ??
    // "public.orders" is "orders" too, when there is only one.
    [tables.filter((table) => isSame(lastOf(table), own.at(-1)?.name ?? ''))]
      .filter((all) => all.length === 1)
      .flat()[0];
  const whole = parts.length > 0 ? find(parts) : undefined;
  if (whole) {
    return {
      table: whole,
      column: inside && (readName(inside, 1).parts?.[0].name ?? inside),
    };
  }
  const table = parts.length > 1 ? find(parts.slice(0, -1)) : undefined;
  return { table: table ?? null, column: table && parts.at(-1).name };
}

// { tables: [{ id, name, columns, keys }], find: { [phrase]: [meaning] } }. A meaning is
// { kind: 'table', table }, { kind: 'column', column } or { kind: 'value', column, value }.
export function schemaOf({ tables, columns }) {
  const all = tables
    .filter(({ name }) => isFilled(name))
    .map(({ id, name, row, also }) => ({
      id,
      ...named(name, 3),
      row: row.trim(),
      also: listed(also),
      columns: [],
    }));
  for (const one of columns) {
    const table = all.find(({ id }) => id === one.table);
    if (!table || !isFilled(one.name)) continue;
    table.columns.push({
      id: one.id,
      ...named(one.name, 1),
      type: one.type,
      isKey: one.key === 'key',
      to: one.to.trim(),
      also: listed(one.also),
      values: listed(one.values),
      table,
    });
  }
  for (const table of all) {
    table.keys = table.columns.filter(({ isKey }) => isKey);
  }
  for (const column of all.flatMap(({ columns: own }) => own)) {
    const { table, column: name } = column.to
      ? linkOf(column.to, all)
      : { table: null };
    // Only a link to the key finds one row.
    const isToKey =
      !name || (table.keys.length === 1 && isSame(table.keys[0].name, name));
    column.target = isToKey ? table : null;
  }
  return { tables: all, find: wordsOf(all) };
}

// "dt_sent" and "weight_kg" say "sent" and "weight".
const BEFORE = /^(?:dt|date|ts|dat|num|nr|is|has) (?=\S)/;
export const MEASURED =
  /^(?:kg|kgs|g|lb|lbs|km|mile|m|cm|mm|min|minute|hr|hour|sec|day|usd|eur|gbp|pct)$/;
// "Movies made after 2024", "customers subscribed".
const HAPPENED =
  /^(?:\S+ed|made|sold|sent|paid|born|built|held|given|taken|won|lost|bought|got|spent)$/;
const DATED = ['date', 'time'];
export const isDated = ({ type }) => DATED.includes(type);

// What people say about a day that is called "start" or "birth_date".
const SAID = [
  ['birth', ['born']],
  ['start', ['started', 'begin', 'began']],
  ['end', ['ended']],
];

function wordsOf(tables) {
  const find = new Map();
  const add = (phrase, meaning) => {
    if (!phrase) return;
    const own = find.get(phrase) ?? [];
    const isThere = own.some(
      (one) =>
        one.kind === meaning.kind &&
        one.table === meaning.table &&
        one.column === meaning.column &&
        one.value === meaning.value,
    );
    if (!isThere) find.set(phrase, [...own, meaning]);
  };
  for (const table of tables) {
    const meaning = { kind: 'table', table };
    const names = new Set([
      phraseOf(lastOf(table)),
      ...table.also.map(phraseOf),
    ]);
    const [, row] =
      /^(?:one|an?|each)\s+(\S+(?:\s\S+)?)$/i.exec(table.row) ?? [];
    if (row) names.add(phraseOf(row));
    for (const name of names) add(name, meaning);
    const label = labelOf(table);
    for (const column of table.columns) {
      const own = { kind: 'column', column };
      const made = new Set();
      const phrases = new Set([
        phraseOf(column.name),
        ...column.also.map(phraseOf),
        // "The name of all members", whose column is "full_name".
        ...(column === label
          ? ['name', ...[...names].map((one) => `${one} name`)]
          : []),
      ]);
      if (isDated(column)) {
        for (const one of [...phrases]) {
          const bare = one.replace(/ (?:on|at|date|time|day)$/, '');
          if (bare !== one) made.add(bare);
          // "opened date"
          phrases.add(`${bare} date`);
          for (const [word, forms] of SAID) {
            if (bare.split(' ').includes(word)) {
              for (const form of forms) made.add(form);
            }
          }
          // "sign up", "placed" and "place"
          const [verb, ...others] = bare.split(' ');
          if (/ed$/.test(verb)) {
            for (const form of [
              verb.slice(0, -1),
              verb.slice(0, -2),
              verb.replace(/(.)\1ed$/, '$1'),
            ]) {
              made.add([form, ...others].join(' '));
            }
          }
        }
      }
      for (const one of phrases) {
        const bare = one.replace(BEFORE, '');
        if (bare !== one) made.add(bare);
        const all = one.split(' ');
        if (all.length > 1 && MEASURED.test(all.at(-1))) {
          made.add(all.slice(0, -1).join(' '));
        }
      }
      for (const phrase of made) {
        if (!phrases.has(phrase)) add(phrase, { ...own, isMade: true });
      }
      for (const phrase of phrases) {
        if (phrase.length < 2) continue;
        add(phrase, own);
        // "Orders shipped" is a table and what happened to it.
        if (isDated(column) && !/ (?:date|time|day|on|at)$/.test(phrase))
          continue;
        if (column.type === 'yesno' || HAPPENED.test(phrase)) continue;
        // "customer name", "class levels"
        for (const name of names) {
          if (!phrase.startsWith(`${name} `)) {
            add(`${name} ${phrase}`, { ...own, isWhole: true });
          }
        }
      }
      for (const value of column.values) {
        add(phraseOf(value), { kind: 'value', column, value });
      }
    }
  }
  return find;
}

// The links from a table to others, each row to at most one row there.
const outOf = (table) =>
  table.columns.filter(({ target }) => target && target !== table);

// How each row of a table finds one row of another: { path: [column] }, null when it
// can't, or { isTwice } when there are two ways that are as short.
export function pathTo(from, to) {
  if (from === to) return { path: [] };
  let edge = [{ table: from, path: [] }];
  const seen = new Set([from]);
  while (edge.length > 0) {
    const next = edge.flatMap(({ table, path, isTwice }) =>
      outOf(table)
        // One key column points to one row. Several together don't yet.
        .filter(({ target }) => target.keys.length === 1 && !seen.has(target))
        .map((column) => ({
          table: column.target,
          path: [...path, column],
          isTwice,
        })),
    );
    const found = next.filter(({ table }) => table === to);
    // A flight has two airports, so it has two cities as well.
    if (found.length > 1 || found[0]?.isTwice) return { isTwice: true };
    if (found.length === 1) return found[0];
    for (const { table } of next) seen.add(table);
    edge = next
      .filter(
        ({ table }, index) =>
          next.findIndex((one) => one.table === table) === index,
      )
      .map((one) => ({
        ...one,
        isTwice:
          one.isTwice ||
          next.filter(({ table }) => table === one.table).length > 1,
      }));
  }
  return null;
}
// The links on the way: [{ column, from, to }].
export const stepsTo = (from, to) =>
  (pathTo(from, to)?.path ?? []).map((column) => ({
    column,
    from: column.table,
    to: column.target,
  }));
export const reaches = (from, to) => Boolean(pathTo(from, to)?.path);

// The tables whose rows each find one row in all of these, the nearest first.
export function between(schema, targets) {
  return schema.tables
    .map((table) => ({
      table,
      ways: targets.map((target) => pathTo(table, target)),
    }))
    .filter(({ ways }) => ways.every((way) => way?.path))
    .map(({ table, ways }) => ({
      table,
      far: ways.reduce((sum, { path }) => sum + path.length, 0),
    }))
    .sort((a, b) => a.far - b.far);
}

// A table of its own that links two others, such as visits between patients and doctors.
// Then "the doctors of a patient" can mean those too.
export const linking = (schema, from, to) =>
  schema.tables.filter(
    (table) =>
      table !== from &&
      table !== to &&
      [from, to].every((end) =>
        outOf(table).some(({ target }) => target === end),
      ),
  );

// The column that names a row: "name", "title" or "agent_name".
export function labelOf(table) {
  const texts = table.columns.filter(({ type }) => type === 'text');
  const has = (form, isAlso) => (column) =>
    (isAlso ? column.also : [column.name]).some((one) =>
      form.test(phraseOf(one)),
    );
  const whole = /^(?:full |display )?(?:name|nm)$|^title$/;
  const part = / (?:name|nm|title)$/;
  return (
    texts.find(has(whole)) ??
    texts.find(has(part)) ??
    texts.find(has(whole, true)) ??
    texts.find(has(part, true)) ??
    null
  );
}

// Numbers that can be added up. "Hours by agent" is a total, "price by product" isn't.
const ADDS =
  /\b(?:sales?|revenue|income|quantity|qty|units?|hours?|minutes?|amount|total|spent|spend|earnings?|cost|costs|paid|payments?|profit|turnover|effort|points?|duration)\b/;
// Numbers of which nobody wants the total, so their average can only be of the rows.
const ONLY_AVERAGE =
  /\b(?:ratings?|scores?|stars?|grades?|marks?|severity|prices?|rates?|rent|fares?|salary|salaries|wages?|pay|age|years?|percent|percentage|pct|share|ratio|margin|temperature|humidity|moisture|speed|height|size|area|level|delay|balance)\b/;
export const isRate = (column) =>
  [column.name, ...column.also].some((name) =>
    ONLY_AVERAGE.test(phraseOf(name)),
  );
export const adds = (column) =>
  [column.name, ...column.also].some((name) => ADDS.test(phraseOf(name)));

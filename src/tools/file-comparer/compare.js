// R9 and R11 in specs/file-comparer.md: comparing two files, and what is kept of it.
import { namesOf } from '../../lib/columnNames.js';
import { STEP } from '../../lib/readCsv.js';
import { isFilled } from '../../lib/sheet/work.js';
import { shortCode } from '../../lib/shortCode.js';
import { typedNumber } from '../../lib/typedNumber.js';
import { inQuotes } from '../../lib/words.js';
import { plainWith } from './same.js';

// Text of a visitor, so an imported one can be anything. null: no number.
export const numberOf = (text) =>
  typedNumber(text, { min: 0, max: 999_999_999 });

export const keysOf = ({ columns }) =>
  columns.filter(({ name, use }) => use === 'key' && isFilled(name));
const namesWith = ({ columns }, use) =>
  columns.filter((own) => own.use === use).map(({ name }) => name.trim());

const choicesIn = (comparison, compared) => [
  namesWith(comparison, 'key'),
  compared.sort(),
  comparison.letters,
  comparison.numbers,
];
// What is compared, and how.
export const choicesOf = (comparison) =>
  shortCode(choicesIn(comparison, namesWith(comparison, 'compare')));
// The same with the count of each column, so that a count can't move to another one.
const codeOf = (comparison) =>
  shortCode(
    choicesIn(
      comparison,
      comparison.columns
        .filter(({ use }) => use === 'compare')
        .map(({ name, changes }) => JSON.stringify([name.trim(), changes])),
    ),
  );

// Counts that came in without a code, such as from an agent, are taken as they are.
export const withCode = (comparison) =>
  comparison.settings === '' && numberOf(comparison.both) !== null
    ? { ...comparison, settings: codeOf(comparison) }
    : comparison;

// An agent can give a word instead of a number, or more changes than rows.
const COUNTS = ['both', 'changed', 'added', 'removed', 'notCompared'];
export const isOutOfDate = (comparison) =>
  COUNTS.some((part) => numberOf(comparison[part]) === null) ||
  numberOf(comparison.changed) > numberOf(comparison.both) ||
  (comparison.settings !== '' && comparison.settings !== codeOf(comparison));

const hasNoKey = (values) => !values.some(isFilled);

// The rows of one file by their key: { rows: Map of key to row, shared: Set }.
// Yields now and then.
function* byKey({ rows }, places, plain) {
  const found = { rows: new Map(), shared: new Set() };
  let work = 0;
  for (const { cells } of rows) {
    work += places.length;
    if (work >= STEP) {
      work = 0;
      yield;
    }
    const key = keyIn(cells, places, plain);
    if (key === null) continue;
    if (found.rows.has(key)) found.shared.add(key);
    else found.rows.set(key, cells);
  }
  return found;
}
function keyIn(cells, places, plain) {
  const values = places.map((place) => plain(cells[place]));
  return hasNoKey(values) ? null : JSON.stringify(values);
}

// Compares the files a bit at a time. Yields now and then, and returns { problem }
// or { counts, changes: { [name]: number }, lines: [{ what, key, column, old, new }] }.
export function* compareInSteps(comparison, opened) {
  const names = { old: namesOf(opened.old), new: namesOf(opened.new) };
  const keys = keysOf(comparison).map(({ name }) => name.trim());
  if (keys.length === 0) {
    return {
      problem:
        'Choose "Makes a row unique" for at least one column first, such as an order number.',
    };
  }
  const missing = keys.find(
    (name) => !names.old.includes(name) || !names.new.includes(name),
  );
  if (missing !== undefined) {
    return {
      problem: `${inQuotes(missing)} isn't in both files, so it can't make a row unique. Choose another column.`,
    };
  }
  const plain = plainWith(comparison);
  const places = {
    old: keys.map((name) => names.old.indexOf(name)),
    new: keys.map((name) => names.new.indexOf(name)),
  };
  const compared = [...new Set(namesWith(comparison, 'compare'))]
    .map((name) => ({
      name,
      old: names.old.indexOf(name),
      new: names.new.indexOf(name),
    }))
    .filter((own) => own.old !== -1 && own.new !== -1);
  const inOld = yield* byKey(opened.old, places.old, plain);
  const inNew = yield* byKey(opened.new, places.new, plain);

  const lines = { changed: [], added: [], removed: [], not: [] };
  const changes = new Map(compared.map(({ name }) => [name, 0]));
  const counts = { both: 0, changed: 0 };
  let work = 0;
  for (const side of ['old', 'new']) {
    const others = side === 'old' ? inNew : inOld;
    for (const { cells } of opened[side].rows) {
      work += places.old.length + compared.length;
      if (work >= STEP) {
        work = 0;
        yield;
      }
      const row = (what) => ({
        what,
        key: places[side].map((place) => cells[place].trim()),
        column: '',
        old: '',
        new: '',
      });
      const key = keyIn(cells, places[side], plain);
      if (key === null || inOld.shared.has(key) || inNew.shared.has(key)) {
        lines.not.push(row('Not compared'));
        continue;
      }
      const other = others.rows.get(key);
      if (!other) {
        if (side === 'old') lines.removed.push(row('Removed'));
        else lines.added.push(row('Added'));
        continue;
      }
      if (side === 'new') continue;
      counts.both += 1;
      const different = compared.filter(
        (own) => plain(cells[own.old]) !== plain(other[own.new]),
      );
      if (different.length > 0) counts.changed += 1;
      for (const { name, old, new: place } of different) {
        changes.set(name, changes.get(name) + 1);
        lines.changed.push({
          ...row('Changed'),
          column: name,
          old: cells[old].trim(),
          new: other[place].trim(),
        });
      }
    }
  }
  return {
    counts: {
      ...counts,
      added: lines.added.length,
      removed: lines.removed.length,
      notCompared: lines.not.length,
    },
    changes: Object.fromEntries(changes),
    lines: [lines.changed, lines.added, lines.removed, lines.not].flat(),
  };
}

// The comparison with what came out of comparing it.
export function withCounts(comparison, { counts, changes }) {
  const texts = Object.entries(counts).map(([part, count]) => [
    part,
    String(count),
  ]);
  return withCode({
    ...comparison,
    ...Object.fromEntries(texts),
    settings: '',
    columns: comparison.columns.map((column) => {
      const name = column.name.trim();
      const isCounted =
        column.use === 'compare' && Object.hasOwn(changes, name);
      return { ...column, changes: isCounted ? String(changes[name]) : '' };
    }),
  });
}

// R10 to R12 in specs/test-data-maker.md: the rows, the same ones each time.
import { toCsv } from '../../lib/export.js';
import { awkwardOf } from './awkward.js';
import { chanceOf, mixedUp } from './chance.js';
import { DOMAINS, poolOf } from './kinds.js';
import { longestOf } from './limits.js';
import { canMake } from './logic.js';
import { howMany, versionOf } from './settings.js';

const SPREAD = 100;
const EMPTY_EACH = 10;
const TRIES = 40;

const plain = (text) =>
  text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z]/g, '');

// The places of the columns whose words go into the email address: a full name, or a
// first and a last one. Only when nobody has to choose which.
function nameFor(columns) {
  const placesOf = (kind) =>
    columns.flatMap((column, place) => (column.kind === kind ? [place] : []));
  const [full, first, last] = ['full', 'first', 'last'].map(placesOf);
  if (placesOf('email').length !== 1) return [];
  if (full.length === 1 && first.length + last.length === 0) return full;
  if (full.length > 0 || first.length > 1 || last.length > 1) return [];
  return [...first, ...last];
}

// One value after another for a column. seen: what is there, when it can't be there
// twice.
function valuesFor(column, version) {
  const chance = chanceOf(`${version} ${column.name.trim()}`);
  const { size, at } = poolOf(column);
  const seen = column.rule === 'unique' ? new Set() : null;
  const isNew = (text) => !seen?.has(text.toLowerCase());
  const keep = (text) => {
    seen?.add(text.toLowerCase());
    return text;
  };
  const orders = new Map();
  // Every choice of a list is used before one comes back.
  function choice(row, turn) {
    const round = Math.floor((row + turn) / size);
    if (!orders.has(round)) orders.set(round, mixedUp(size, chance, round));
    return at(orders.get(round)[(row + turn) % size]);
  }
  function ordinary(row) {
    if (column.kind === 'count') return at(row);
    const isList = column.kind === 'list';
    for (let turn = 0; turn < TRIES; turn += 1) {
      const text = isList ? choice(row, turn) : at(chance(size, row, turn));
      if (isNew(text)) return keep(text);
    }
    // Nearly all are used, so it takes the next one that isn't.
    let index = chance(size, row, TRIES);
    while (!isNew(at(index))) index = (index + 1) % size;
    return keep(at(index));
  }
  return {
    isNew,
    keep,
    ordinary,
    isEmpty: (row) =>
      column.rule === 'empty' &&
      column.kind !== 'count' &&
      chance(EMPTY_EACH, row, -1) === 0,
    // maria.thistlewick17@example.com, when it fits.
    email(row, words) {
      const name = words
        .flatMap((word) => word.split(' '))
        .map(plain)
        .filter(Boolean)
        .join('.');
      if (name === '') return ordinary(row);
      for (let turn = 0; turn < TRIES; turn += 1) {
        const number = 1 + chance(turn < 10 ? 99 : 9999, row, turn);
        const text = `${name}${number}@${DOMAINS[chance(2, row, -2)]}`;
        if (text.length > longestOf(column)) break;
        if (isNew(text)) return keep(text);
      }
      return ordinary(row);
    },
  };
}

// { rows: [[text]], awkward: [{ row, id, words, columns, watch }] }, or null when they
// can't be made. most: only so many rows, for the page. They are the same as the
// first ones of all.
export function rowsOf(item, most = Infinity) {
  if (!canMake(item)) return null;
  const { columns } = item;
  const all = howMany(item);
  const version = versionOf(item);
  const makers = columns.map((column) => valuesFor(column, version));

  const awkward = item.awkward === 'yes' ? awkwardOf(columns) : [];
  const places = mixedUp(Math.min(all, SPREAD), chanceOf(`${version} rows`), 0)
    .slice(0, awkward.length)
    .sort((a, b) => a - b);
  // These come first, so that no ordinary value is the same as one of them.
  const at = new Map(
    awkward.map((row, index) => {
      const values = new Map(
        [...row.values].filter(([place, text]) => {
          if (columns[place].kind === 'count' || !makers[place].isNew(text)) {
            return false;
          }
          makers[place].keep(text);
          return true;
        }),
      );
      return [places[index], { ...row, values }];
    }),
  );

  const named = nameFor(columns);
  const rows = Array.from({ length: Math.min(all, most) }, (_, row) => {
    const own = at.get(row)?.values ?? new Map();
    const made = makers.map((maker, place) => {
      if (own.has(place)) return own.get(place);
      if (maker.isEmpty(row)) return '';
      return columns[place].kind === 'email' ? null : maker.ordinary(row);
    });
    return made.map((text, place) =>
      text === null
        ? makers[place].email(
            row,
            named.map((from) => made[from]),
          )
        : text,
    );
  });
  return {
    rows,
    awkward: [...at]
      .filter(([, { values }]) => values.size > 0)
      .map(([row, { id, words, watch, values }]) => ({
        row: row + 1,
        id,
        words,
        watch,
        columns: [...values.keys()].map((place) => columns[place].name.trim()),
      })),
  };
}

export function rowsCsv(item) {
  const made = rowsOf(item);
  if (!made) return '';
  return toCsv(
    item.columns.map(({ name }, key) => ({ key, label: name.trim() })),
    made.rows,
  );
}

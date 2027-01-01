// What was found in a file, put in a workbook. R12 and R13 in specs/workbook-checker.md.
import { newId } from '../../lib/ids.js';
import { cutText } from '../../lib/cutText.js';
import { newRow } from '../../lib/sheet/work.js';
import { LIMITS } from './book.js';
import { columnOf, readPlace, showSigns } from './cells.js';
import { onlyName } from './folders.js';
import { formulaIn } from './detail.js';
import { keyOf } from './formulas.js';
import { keepValues, sheet as shape } from './logic.js';

const thousands = (count) => count.toLocaleString('en-US');
const sizeOf = (bytes) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function sayUnread({ partly, sheets, left }) {
  if (!partly) return '';
  const { cells, sheet, isCut } = partly;
  const read =
    isCut || cells >= LIMITS.cells
      ? `The first ${thousands(cells)} cells were read.`
      : `The first ${thousands(sheets.length)} sheets were read.`;
  if (!isCut) return `${read} The sheets after ${sheet} weren't.`;
  return left === 0
    ? `${read} The rest of ${sheet} wasn't.`
    : `${read} The rest of ${sheet} and the sheets after it weren't.`;
}

// The day where the visitor is.
function dayOf(now) {
  const date = new Date(now);
  const two = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
// "20 3": the last row and column with something in it.
function endOf(sheet) {
  let row = 0;
  let column = 0;
  for (const cell of sheet.all()) {
    row = Math.max(row, cell.row);
    column = Math.max(column, cell.column);
  }
  return `${row} ${column}`;
}
// Everything about the file, and nothing about the findings.
const aboutFile = ({ book, found, file, size, now }) => ({
  file: cutText(onlyName(showSigns(file)), shape.fields.file.limit),
  size: sizeOf(size),
  checked: dayOf(now),
  sheetCount: String(book.sheets.length),
  formulaCount: String(book.formulas),
  macros:
    book.hasMacros || book.sheets.some(({ isMacro }) => isMacro) ? 'yes' : 'no',
  partly: book.partly ? 'yes' : '',
  sheets: book.sheets.map(({ name }) => showSigns(name)).join('\n'),
  ends: book.sheets.map(endOf).join('\n'),
  more: Object.entries(found.more)
    .map(([kind, count]) => `${kind} ${count}`)
    .join(', '),
  unread: cutText(sayUnread(book), shape.fields.unread.limit),
  unsaved: book.unsaved > 0 ? String(book.unsaved) : '',
});
const rowOf = (one, parts) => {
  const { limit } = shape.tables.findings.parts.sheet;
  return newRow(shape, 'findings', newId(), {
    ...one,
    sheet: cutText(one.sheet, limit),
    value: '',
    ...parts,
  });
};
const withValues = (item, found) =>
  item.values === 'yes' ? keepValues(item, true, found) : item;

export const withFile = (item, what) =>
  withValues(
    {
      ...item,
      ...aboutFile(what),
      findings: what.found.findings.map((one) => rowOf(one)),
    },
    what.found,
  );

// ---- A newer version ----

const firstCell = ({ place }) => readPlace(place.split(' ')[0]);
// What a finding is about, wherever its cell is now.
function aboutOf(one) {
  const { kind, place, count, detail, print } = one;
  if (print) return print;
  const cell = firstCell(one);
  const formula = formulaIn(one);
  if (cell && formula) {
    const own = keyOf(formula, place.split(' ')[0]);
    // Another error in the same formula is another finding.
    return kind === 'error' ? `${detail.split(' ')[0]} ${own}` : own;
  }
  if (cell) return `${cell.column} ${detail}`;
  // Where they are is for isMoved.
  if (kind === 'rows') return `${place.charAt(0)} ${count} ${detail}`;
  return detail;
}
// The same kind of thing, near it. Then it isn't sure that the old one was fixed.
const nearTo = (one) =>
  firstCell(one)?.column ?? (one.kind === 'rows' ? one.place.charAt(0) : '');

// How far the end of each sheet moved: { rows, columns }, or nothing when it isn't known.
function movesOf(item, book) {
  const ends = item.ends.split('\n');
  const old = new Map(
    item.sheets.split('\n').map((name, index) => [name, ends[index]]),
  );
  return new Map(
    book.sheets.map((sheet) => {
      const name = showSigns(sheet.name);
      const before = old.get(name)?.split(' ').map(Number);
      const [row, column] = endOf(sheet).split(' ').map(Number);
      return [
        name,
        before?.length === 2
          ? {
              rows: row - before[0],
              columns: column - before[1],
              lastRow: before[0],
              lastColumn: before[1],
            }
          : undefined,
      ];
    }),
  );
}
// { row, column } of the first cell, or of a hidden row or column.
function startOf(one) {
  const [, word, name] = /^(Row|Column)s? (\w+)/.exec(one.place) ?? [];
  if (word === 'Row') return { row: Number(name), column: 0 };
  if (word === 'Column') return { row: 0, column: columnOf(name) };
  return firstCell(one);
}
// Where many cells can have the same formula as seen from their own place, or none, only a
// move of the whole end says that it is the same finding.
const isAlike = (one) =>
  ['typed', 'differs'].includes(one.kind) || formulaIn(one) === '';
function isMoved(old, now, moves) {
  const [from, to] = [startOf(old), startOf(now)];
  if (!from || !to || old.place === now.place) return true;
  const move = moves.get(old.sheet);
  const isStrict = isAlike(old);
  if (!move) return !isStrict;
  return [
    [to.row - from.row, move.rows, to.row > move.lastRow],
    [to.column - from.column, move.columns, to.column > move.lastColumn],
  ].every(([own, all, isAdded]) => {
    if (own === 0) return true;
    // What is below the old end can also have been typed there.
    if (isStrict) return own === all && !isAdded;
    return own / all > 0 && Math.abs(own) <= Math.abs(all);
  });
}
// More cells that were typed over is something to look at again.
const isGrown = (old, now) =>
  ['typed', 'differs'].includes(old.kind) &&
  Number(now.count) > Number(old.count);

// Pairs of [old, new] in a group with the same kind, sheet and formula.
function pairsIn(olds, news, moves) {
  const samePlace = olds.flatMap((old) => {
    const own = news.find(({ place }) => place === old.place);
    return own ? [[old, own]] : [];
  });
  if (olds.length === news.length) {
    // The cell of one that is now the cell of another: it isn't clear which is which.
    const isMixed = samePlace.some(
      ([old, own]) => olds.indexOf(old) !== news.indexOf(own),
    );
    if (isMixed) return [];
    const pairs = olds.map((old, index) => [old, news[index]]);
    return pairs.every(([old, own]) => isMoved(old, own, moves))
      ? pairs
      : samePlace;
  }
  return samePlace;
}

const inGroups = (all, groupOf) => {
  const groups = new Map();
  for (const one of all) {
    const group = groupOf(one);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(one);
  }
  return groups;
};
// A file with more can't be imported again. The first to go are those that are gone, and
// then those that can't be found again and have no answer.
function withinLimit(added, kept) {
  let room = shape.tables.findings.limit;
  const isOpen = ({ gone, answer }) => gone === 'lost' && !answer;
  const isGone = ({ gone }) => gone === 'gone';
  const take = (all) => {
    const own = all.slice(0, room);
    room -= own.length;
    return own;
  };
  const isIn = new Set(
    take(kept.filter((one) => !isGone(one) && !isOpen(one))),
  );
  const shown = take(added);
  for (const which of [isOpen, isGone])
    for (const one of take(kept.filter(which))) isIn.add(one);
  return {
    findings: [...shown, ...kept.filter((one) => isIn.has(one))],
    left: added.slice(shown.length),
  };
}
export function withNewer(item, what) {
  const { found, book } = what;
  const groupOf = (one) => JSON.stringify([one.kind, one.sheet, aboutOf(one)]);
  const inPlace = (all) =>
    all.toSorted((one, two) => {
      const [a, b] = [firstCell(one), firstCell(two)];
      return a && b ? a.row - b.row || a.column - b.column : 0;
    });
  const news = inGroups(inPlace(found.findings), groupOf);
  const isGone = ({ gone }) => gone === 'gone';
  const olds = inGroups(
    inPlace(item.findings.filter((one) => !isGone(one))),
    groupOf,
  );
  const moves = movesOf(item, book);
  const matches = new Map();
  const taken = new Set();
  for (const [group, own] of olds)
    for (const [old, now] of pairsIn(own, news.get(group) ?? [], moves)) {
      if (isGrown(old, now)) continue;
      matches.set(old, now);
      taken.add(now);
    }
  // One that was gone, and is back in its place.
  for (const old of item.findings.filter(isGone)) {
    const now = news
      .get(groupOf(old))
      ?.find((one) => one.place === old.place && !taken.has(one));
    if (!now || isGrown(old, now)) continue;
    matches.set(old, now);
    taken.add(now);
  }

  const added = found.findings.filter((one) => !taken.has(one));
  const sheets = new Set(book.sheets.map(({ name }) => showSigns(name)));
  const isSure = (old) =>
    (!old.sheet || sheets.has(old.sheet)) &&
    !book.partly &&
    !found.more[old.kind] &&
    !added.some(
      (one) =>
        one.kind === old.kind &&
        one.sheet === old.sheet &&
        nearTo(one) === nearTo(old),
    );
  const kept = item.findings.map((old) => {
    const now = matches.get(old);
    if (now) {
      const { place, count, detail, print = '' } = now;
      return { ...old, place, count, detail, print, gone: '' };
    }
    const gone = old.gone === 'gone' || isSure(old) ? 'gone' : 'lost';
    // Its value was that of the version before.
    return { ...old, gone, value: '' };
  });
  const { findings, left } = withinLimit(
    added.map((one) => rowOf(one, { gone: 'new' })),
    kept,
  );
  const more = { ...found.more };
  for (const { kind } of left) more[kind] = (more[kind] ?? 0) + 1;
  return withValues(
    { ...item, ...aboutFile({ ...what, found: { ...found, more } }), findings },
    found,
  );
}

export function looksLikeAnother(item, book) {
  const names = [
    ...item.sheets.split('\n'),
    ...item.findings.map(({ sheet }) => sheet),
  ].filter(Boolean);
  const now = new Set(book.sheets.map(({ name }) => showSigns(name)));
  return names.length > 0 && !names.some((name) => now.has(name));
}

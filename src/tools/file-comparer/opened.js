// The rows of the files, and the changes in them. Only while the page is open, for
// the comparison they were opened in. They are never saved.
import { useSyncExternalStore } from 'react';
import { isOutOfDate } from './compare.js';
import { fieldOf, SIDES } from './files.js';

// By the id of the comparison: { old: { line, table }, new, lines, code }.
const all = new Map();
const NONE = {};
const listeners = new Set();
const listen = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const openedIn = (id) => all.get(id) ?? NONE;
export const useOpened = (id) =>
  useSyncExternalStore(listen, () => openedIn(id));

function keep(id, next) {
  all.set(id, next);
  listeners.forEach((listener) => listener());
}
// The changes were of the files before.
export const keepFile = (id, side, line, table) =>
  keep(id, { ...openedIn(id), [side]: { line, table }, lines: null });
export const keepLines = (id, lines, code) =>
  keep(id, { ...openedIn(id), lines, code });

// { old, new }, each a table or undefined. After Undo or a restored backup, the
// file that is here can be another one than the comparison says.
export const tablesOf = (comparison, opened) =>
  Object.fromEntries(
    SIDES.map((side) => [
      side,
      opened[side]?.line === comparison[fieldOf[side]]
        ? opened[side]?.table
        : undefined,
    ]),
  );

// The changes that go with the counts, or null.
export function linesOf(comparison, opened) {
  const tables = tablesOf(comparison, opened);
  const isShown =
    opened.lines &&
    tables.old &&
    tables.new &&
    !isOutOfDate(comparison) &&
    opened.code === comparison.settings;
  return isShown ? opened.lines : null;
}

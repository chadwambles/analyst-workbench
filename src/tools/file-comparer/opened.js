// The rows of the files, and the changes in them. Only while the page is open, for
// the comparison they were opened in. They are never saved.
import { createMemory } from '../../lib/pageMemory.js';
import { isOutOfDate } from './compare.js';
import { fieldOf, SIDES } from './files.js';

// { old: { line, table }, new, lines, code }
export const memory = createMemory();

// { old, new }, each a table or undefined. After Undo or a restored backup, the
// file that is here can be another one than the comparison says.
export const tablesOf = (comparison, opened) =>
  Object.fromEntries(
    SIDES.map((side) => {
      const { line, table } = opened[side] ?? {};
      return [side, line === comparison[fieldOf[side]] ? table : undefined];
    }),
  );

// The changes that go with the counts, or null.
export function linesOf(comparison, opened) {
  const { lines, code } = opened;
  const tables = tablesOf(comparison, opened);
  const isShown =
    lines &&
    tables.old &&
    tables.new &&
    !isOutOfDate(comparison) &&
    code === comparison.settings;
  return isShown ? lines : null;
}

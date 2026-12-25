// Who may do what with each thing: rules R8, R10 and R11 in
// specs/access-matrix.md. Names are compared apart from letter case and spaces.
import { toMarkdownTable } from '../../lib/sheet/out.js';
import { isFilled, isSameText, plain } from '../../lib/sheet/work.js';

export const ACTIONS = ['see', 'create', 'change', 'approve', 'delete'];
export const ROW_LIMIT = 200;

// Rows that say who and what.
export const fullRows = ({ rows }) =>
  rows.filter(({ role, thing }) => isFilled(role) && isFilled(thing));

// In the order they first come up, and as they were first written.
const namesIn = (rows, part) => {
  const names = new Map();
  for (const row of rows) {
    const key = plain(row[part]);
    if (!names.has(key)) names.set(key, row[part].trim());
  }
  return [...names.values()];
};

export const rolesOf = (matrix) => namesIn(fullRows(matrix), 'role');
export const thingsOf = (matrix) => namesIn(fullRows(matrix), 'thing');

const keyOf = ({ role, thing }) => JSON.stringify([plain(role), plain(thing)]);

export const isAbout = (role, thing) => (row) =>
  isSameText(row.role, role) && isSameText(row.thing, thing);

// R8. Every role and thing without a row together: [{ role, thing }].
export function openPairs(matrix) {
  const things = thingsOf(matrix);
  const known = new Set(fullRows(matrix).map(keyOf));
  return rolesOf(matrix)
    .flatMap((role) => things.map((thing) => ({ role, thing })))
    .filter((pair) => !known.has(keyOf(pair)));
}

// What "Add the missing rows" adds, as many as there is room for.
export const missingRows = (matrix) =>
  openPairs(matrix).slice(0, Math.max(0, ROW_LIMIT - matrix.rows.length));

export const OPEN = 'Not decided';

const sentence = (words) => words[0].toUpperCase() + words.slice(1);

function cellWords(row) {
  if (!row || ACTIONS.some((action) => row[action] === '')) {
    return OPEN;
  }
  const allowed = ACTIONS.filter((action) => row[action] === 'yes');
  return allowed.length > 0 ? sentence(allowed.join(', ')) : 'Nothing';
}

// Beyond this the page would be slow, and nobody reads it.
export const MOST_CELLS = 1000;

export const cellCount = (matrix) =>
  rolesOf(matrix).length * thingsOf(matrix).length;

// R11. { columns, rows }, all in words. Of two rows about the same, the first counts.
export function wholeMatrix(matrix) {
  const rows = new Map(
    fullRows(matrix)
      .map((row) => [keyOf(row), row])
      .reverse(),
  );
  const roles = rolesOf(matrix);
  return {
    columns: ['Thing', ...roles],
    rows: thingsOf(matrix).map((thing) => [
      thing,
      ...roles.map((role) => cellWords(rows.get(keyOf({ role, thing })))),
    ]),
  };
}

export function toTable(matrix) {
  const { columns, rows } = wholeMatrix(matrix);
  return toMarkdownTable(columns, rows);
}

// Reads what a visitor types about a join: names, the column to add up and the
// filter. Rules R8, R10 and R11 in specs/join-checker.md.
import { isFilled } from '../../lib/sheet/work.js';
import { DATABASES, isReserved, readName } from '../../lib/sqlNames.js';

// { parts } of a table's name, { part } of a column's, or { problem }.
export const readTable = ({ database }, name) =>
  readName(name, DATABASES[database].parts);
export function readColumn(name) {
  const { parts, problem } = readName(name, 1);
  return problem ? { problem } : { part: parts[0] };
}

// 'left' and 'right' have the letters a and b in the SQL.
const SIDES = { a: 'left', b: 'right' };
export const otherSide = (side) => (side === 'left' ? 'right' : 'left');

// { side, letter, part } of the column to add up, or null when it can't be read.
// A sum such as a.total * 2 isn't a column.
export function readSum({ sum }) {
  const [, letter, name] = /^\s*([ab])\s*\.(.*)$/is.exec(sum) ?? [];
  if (!letter) return null;
  const { part } = readColumn(name);
  if (!part || (!part.quoted && /[*+/()]|\s-\s/.test(part.name))) return null;
  const small = letter.toLowerCase();
  return { side: SIDES[small], letter: small, part };
}

// A text, or a name with quotes around it, in each database.
const QUOTED = {
  postgresql: /'(?:[^']|'')*'|"(?:[^"]|"")*"/g,
  sqlserver: /'(?:[^']|'')*'|"(?:[^"]|"")*"|\[(?:[^\]]|\]\])*\]/g,
  mysql: /'(?:[^']|'')*'|"(?:[^"]|"")*"|`(?:[^`]|``)*`/g,
};
// The filter without what is inside quotes: '' for a text, and quoted for a name.
const bare = ({ database, filter }) =>
  filter.replace(QUOTED[database], (one) =>
    one.startsWith("'") ? "''" : 'quoted',
  );

const names = (letter, words) =>
  new RegExp(`(?<![\\p{L}\\p{N}_.])${letter}\\s*\\.`, 'iu').test(words);

// Whether each ( has a ).
function isClosed(words) {
  let open = 0;
  for (const letter of words) {
    if (letter === '(') open += 1;
    if (letter === ')') open -= 1;
    if (open < 0) return false;
  }
  return open === 0;
}

// Whether a column is compared without saying which table it is from. A query
// inside the filter has names of its own.
const COMPARED =
  /([\p{L}_][\p{L}\p{N}_$]*)\s*(?:[=<>]|!=|(?:like|ilike|in|is|between|not)\b)/giu;
function hasLooseColumn(words) {
  if (/\bselect\b/i.test(words)) return false;
  return [...words.matchAll(COMPARED)].some(({ 1: name, index }) => {
    const before = words.slice(0, index).trimEnd();
    return !/[.:]$/.test(before) && !isReserved(name);
  });
}

// What is wrong with the filter, in a sentence, or ''.
export function filterProblem(join) {
  if (!isFilled(join.filter)) return '';
  const words = bare(join);
  if (words.replaceAll("''", '').includes("'"))
    return "The filter has an open quote. Put a ' at the end of the text.";
  if (/["`]/.test(words))
    return 'The filter has an open quote. Close it at the end of the name.';
  const isComment = join.database === 'mysql' ? /;|--|\/\*|#/ : /;|--|\/\*/;
  if (isComment.test(words))
    return 'Take any ; and comments out of the filter.';
  if (!isClosed(words)) return 'Check the filter. Each ( needs a ).';
  if ((!names('a', words) && !names('b', words)) || hasLooseColumn(words))
    return 'Put a. or b. in front of each column in the filter, so it is clear which table it comes from.';
  return '';
}

// The parts of a filter that all have to be true. "x between 1 and 2" stays
// together, and so does a filter with "or".
function partsOf(words) {
  const all = words.trim();
  const parts = [];
  let [depth, from, isRange] = [0, 0, false];
  for (const found of all.matchAll(/[()]|\b(?:and|or|between)\b/gi)) {
    const word = found[0].toLowerCase();
    if (word === '(') depth += 1;
    else if (word === ')') depth -= 1;
    else if (depth > 0) continue;
    else if (word === 'or') return [all];
    else if (word === 'between') isRange = true;
    else if (isRange) isRange = false;
    else {
      parts.push(all.slice(from, found.index));
      from = found.index + 3;
    }
  }
  if (parts.length > 0) return [...parts, all.slice(from)].flatMap(partsOf);
  const inside = all.slice(1, -1);
  const isAround = /^\(.*\)$/s.test(all) && isClosed(inside);
  return isAround ? partsOf(inside) : [all];
}

// Whether a part of the filter can be true for a row without a match, where every
// column of b is empty.
const allowsEmpty = (part) =>
  !names('b', part) ||
  /\b(?:coalesce|ifnull|isnull|nvl)\s*\(|\bis\s+distinct\s+from\b/i.test(
    part,
  ) ||
  (/\bb\s*\.\s*[\p{L}\p{N}_$]+\s+is\s+null\b/iu.test(part) &&
    !/^\s*not\b/i.test(part));

const canRead = (join) => isFilled(join.filter) && !filterProblem(join);

// Whether the filter can drop rows from the result.
export const dropsRows = (join) =>
  canRead(join) && (join.place === 'where' || join.kind === 'inner');

// Whether the filter only looks at the first table.
export const isAboutFirst = (join) => canRead(join) && !names('b', bare(join));
export const isAboutBoth = (join) =>
  canRead(join) && names('a', bare(join)) && names('b', bare(join));

// Whether the filter drops the rows that a left join keeps.
export const undoesJoin = (join) =>
  join.kind === 'left' &&
  join.place === 'where' &&
  canRead(join) &&
  !partsOf(bare(join)).every(allowsEmpty);

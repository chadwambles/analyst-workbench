// What a formula has that a cause can be about: its functions, ranges, names and signs.
// The rules are R8 and R9 in specs/formula-error.md. Nothing is calculated.
import { cut } from '../../lib/formula/tokens.js';
import { inside, readFormula } from '../../lib/formula/read.js';
import { bare, remember } from '../../lib/formula/tree.js';

const MOST_REPAIRS = 20;

// A formula with an error in it often can't be read. The causes still need to see the
// lookup in =VLOOKUP(A2,F2:H9,3, so what is open is closed, and what is one too many
// goes. Every character stays in its place.
function repaired(text, program) {
  let tried = text.replace(/[\u201c\u201d\u201e]/g, '"');
  for (let count = 0; count < MOST_REPAIRS; count += 1) {
    const read = readFormula(tried, { program });
    if (read.tree) return { text: tried, tree: read.tree };
    const { kind, at, sign } = read.problem;
    const closes = { '(': ')', '{': '}', '"': '"' }[sign];
    const isOpen = kind === 'open' && closes;
    if (!isOpen && kind !== 'close') return null;
    tried = isOpen
      ? tried + closes
      : `${tried.slice(0, at)} ${tried.slice(at + 1)}`;
  }
  return null;
}

// What can be seen without knowing which part is in which.
function loose(text, program) {
  const pieces = [];
  let from = 0;
  for (let count = 0; count < MOST_REPAIRS && from < text.length; count += 1) {
    const { pieces: rest, problem } = cut(text, from, text.length, program);
    pieces.push(...(rest ?? cut(text, from, problem.at, program).pieces ?? []));
    if (!problem) break;
    from = problem.at + 1;
  }
  return pieces.flatMap((piece, index) => {
    if (piece.type !== 'name')
      return piece.type === 'ref' || piece.type === 'error' ? [piece] : [];
    const isCall = pieces[index + 1]?.sign === '(';
    return isCall
      ? [
          {
            type: 'call',
            from: piece.from,
            to: piece.to,
            name: piece.name.toUpperCase(),
            parts: [],
            isLoose: true,
          },
        ]
      : [piece];
  });
}

// The text with spaces in place of what is between straight quotes.
export const withoutTexts = (text) =>
  text.replace(/"(?:[^"]|"")*(?:"|$)/g, (found) => ' '.repeat(found.length));

// Every node, the outer one first, each with what it is in.
function withParents(tree, end) {
  const found = [];
  const left = [[tree, null]];
  while (left.length > 0) {
    const [node, parent] = left.pop();
    // What was added to close something isn't in the formula.
    found.push({ ...node, node, parent, to: Math.min(node.to, end) });
    left.push(
      ...inside(node)
        .map((one) => [one, node])
        .toReversed(),
    );
  }
  return found;
}

const ARITHMETIC = ['+', '-', '*', '/', '^'];

function look(formula, { program }) {
  const { problem = null, decimalComma = false } = readFormula(formula, {
    program,
  });
  const read = repaired(formula, program);
  const nodes = read
    ? withParents(read.tree, formula.length)
    : loose(formula, program);
  const parentOf = new Map(nodes.map(({ node, parent }) => [node, parent]));
  const wrote = ({ from, to }) =>
    formula.slice(from, Math.min(to, formula.length));
  const calls = (...names) =>
    nodes.filter(
      ({ type, name, isOwn }) =>
        type === 'call' && !isOwn && names.includes(name),
    );
  return {
    problem,
    nodes,
    calls,
    wrote,
    between: decimalComma ? ';' : ',',
    isRead: !problem,
    allCalls: nodes.filter(({ type, isOwn }) => type === 'call' && !isOwn),
    names: nodes.filter(({ type, isOwn }) => type === 'name' && !isOwn),
    refs: nodes.filter(({ type }) => type === 'ref'),
    signs: (...wanted) =>
      nodes.filter(
        ({ type, sign }) => type === 'sign' && wanted.includes(sign),
      ),
    calculations: nodes.filter(
      ({ type, sign }) => type === 'sign' && ARITHMETIC.includes(sign),
    ),
    // What a node is in, the nearest first.
    around(node) {
      const found = [];
      let one = parentOf.get(node.node ?? node);
      while (one) {
        found.push(one);
        one = parentOf.get(one);
      }
      return found;
    },
    // Whether something is in one of these functions, however deep.
    isIn(node, names) {
      let one = parentOf.get(node.node ?? node);
      while (one) {
        if (one.type === 'call' && (!names || names.includes(one.name)))
          return true;
        one = parentOf.get(one);
      }
      return false;
    },
  };
}
export const factsOf = remember(look, 100);

const SHEET = { rows: 1048576, columns: 16384 };

// { rows, columns } of a range that is written out, and null for any other part.
export function sizeOf(node) {
  const one = node && bare(node);
  if (one?.type !== 'ref' || one.kind === 'spill') return null;
  const { kind, start, end } = one;
  // A2:A has no last row, so it goes on to the end of the sheet.
  const from = (side, most) => Math.abs((end[side] ?? most) - start[side]) + 1;
  return {
    rows: kind === 'columns' ? SHEET.rows : from('row', SHEET.rows),
    columns: kind === 'rows' ? SHEET.columns : from('column', SHEET.columns),
  };
}
// Which side of A2:A, A:A or B2:2 goes on to the end of the sheet, or null.
export const openSide = (node) => {
  const { kind, end } = bare(node);
  if (kind === 'columns') return 'rows';
  if (kind === 'rows') return 'columns';
  return kind !== 'open' ? null : end.row === null ? 'rows' : 'columns';
};
export const isWhole = (node) => ['columns', 'rows'].includes(bare(node).kind);

// Whether a cell, { column, row }, is in a range.
export function holds({ kind, start, end }, { column, row }) {
  const isWithin = (one, two, value) =>
    Math.min(one, two ?? Infinity) <= value &&
    value <= Math.max(one, two ?? Infinity);
  return (
    (kind === 'rows' || isWithin(start.column, end.column, column)) &&
    (kind === 'columns' || isWithin(start.row, end.row, row))
  );
}

// "D10" as { column: 4, row: 10 }, and null for anything else.
export function cellOf(text) {
  const [, letters, digits] =
    /^\s*\$?([a-z]{1,3})\$?([1-9]\d{0,6})\s*$/i.exec(text) ?? [];
  if (!letters) return null;
  const column = [...letters.toUpperCase()].reduce(
    (total, letter) => total * 26 + letter.charCodeAt(0) - 64,
    0,
  );
  const row = Number(digits);
  return column <= SHEET.columns && row <= SHEET.rows ? { column, row } : null;
}

// Which cells and ranges of a formula have to be explained before it can go to a database
// or to Power BI. R8 in specs/formula-converter.md.
import { newId } from '../../lib/ids.js';
import { allNodes, inside, readFormula } from '../../lib/formula/read.js';
import { bare, typedValue } from '../../lib/formula/tree.js';

export const isSheetProgram = (to) => ['excel', 'sheets'].includes(to);

const NTH = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
  'ninth',
  'tenth',
];
const lettersOf = (column) => {
  let letters = '';
  for (let rest = column; rest > 0; rest = Math.floor((rest - 1) / 26))
    letters = String.fromCharCode(65 + ((rest - 1) % 26)) + letters;
  return letters;
};

export const isTableRef = ({ type }) => type === 'table';
export const isRef = ({ type }) => type === 'ref' || type === 'table';
// One cell of the row, or one that stays the same for all rows.
export const isCell = (node) =>
  node.type === 'ref' ? node.kind === 'cell' : node.thisRow === true;
export const isFixed = (node) =>
  node.type === 'ref' && node.kind === 'cell' && node.start.rowFixed;
export const isRange = (node) => isRef(node) && !isCell(node);
export const widthOf = (node) =>
  isTableRef(node)
    ? node.columns.length
    : node.start.column && node.end.column
      ? Math.abs(node.end.column - node.start.column) + 1
      : Infinity;

// The same for B2, $B2 and B$2. nth: a column of a range of several.
export function keyOf(node, nth = 0) {
  if (isTableRef(node))
    return `${node.table}[${node.thisRow ? '@' : ''}${node.columns.join('|')}]`.toLowerCase();
  const { sheet, file, kind, start, end } = node;
  const place = (one) => `${one.column ?? ''}.${one.row ?? ''}`;
  return `${file ?? ''}!${sheet ?? ''}!${kind}!${place(start)}:${place(end)}#${nth}`.toLowerCase();
}

// The words for a column of a range of several, such as "The third column of A2:D500".
const nthOf = (written, nth) =>
  nth <= NTH.length
    ? `The ${NTH[nth - 1]} column of ${written}`
    : `Column ${nth} of ${written}`;

// Where the condition is in each function that has them.
const FIRST_CONDITION = {
  SUMIF: 1,
  COUNTIF: 1,
  AVERAGEIF: 1,
  COUNTIFS: 1,
  SUMIFS: 2,
  AVERAGEIFS: 2,
  MINIFS: 2,
  MAXIFS: 2,
};
export const isCondition = (name, index) => {
  const first = FIRST_CONDITION[name];
  if (first === undefined) return false;
  return name.endsWith('IFS')
    ? index >= first && (index - first) % 2 === 0
    : index === first;
};

// The columns of a table that a lookup uses, or null.
export function columnsUsed(node) {
  const [, table, number] = node.parts;
  if (node.name !== 'VLOOKUP' || !table || !number) return null;
  const range = bare(table);
  const nth = typedValue(number);
  if (!isRange(range) || !Number.isInteger(nth) || nth < 1) return null;
  if (widthOf(range) < nth) return null;
  return { range, nths: [...new Set([1, nth])] };
}

const own = (node, text, more = {}) => ({
  ref: text.slice(node.from, node.to).trim(),
  key: keyOf(node),
  needs: 'column',
  table: isTableRef(node) ? node.table : (node.sheet ?? ''),
  column: isTableRef(node) ? (node.columns[0] ?? '') : '',
  ...more,
});

// Every cell and range that is asked for, in the order of the formula, once each.
export function cellsOf(tree, text) {
  const found = new Map();
  const add = (one) => {
    if (!found.has(one.key)) found.set(one.key, one);
  };
  const walk = [{ node: tree, isJoined: false }];
  while (walk.length > 0) {
    const { node, isJoined, nths } = walk.pop();
    if (nths) {
      for (const nth of nths)
        add(
          own(node, text, {
            ref: nthOf(text.slice(node.from, node.to).trim(), nth),
            key: keyOf(node, nth),
            column: isTableRef(node) ? node.columns[nth - 1] : '',
          }),
        );
      continue;
    }
    if (isRef(node)) {
      const isValue = isFixed(node) || (isJoined && isCell(node));
      add(own(node, text, isValue ? { needs: 'value', table: '' } : {}));
      continue;
    }
    const used = node.type === 'call' ? columnsUsed(node) : null;
    const next = inside(node).map((part, index) => {
      if (used && index === 1) return { node: used.range, nths: used.nths };
      const isOne =
        node.type === 'call' &&
        isCondition(node.name, index) &&
        !isRef(bare(part));
      return { node: part, isJoined: isJoined || isOne };
    });
    walk.push(...next.toReversed());
  }
  return [...found.values()];
}

export function cellsIn({ formula, from, to }) {
  if (to === '' || isSheetProgram(to)) return [];
  const { tree, problem } = readFormula(formula, { program: from });
  if (problem) return [];
  return cellsOf(tree, formula).map(({ ref, needs, table, column }) => ({
    ref,
    needs,
    table,
    column,
    says:
      needs === 'value' ? `Which value is ${ref}?` : `Which column is ${ref}?`,
  }));
}

// The nodes of the second table of a lookup, or none.
function lookedIn({ type, name, parts }) {
  if (type !== 'call') return [];
  if (name === 'VLOOKUP') return parts.slice(1, 2);
  if (name === 'XLOOKUP') return parts.slice(1, 3);
  const inner = name === 'INDEX' && parts[1] ? bare(parts[1]) : null;
  return inner?.type === 'call' && inner.name === 'MATCH'
    ? [parts[0], ...inner.parts.slice(1, 2)]
    : [];
}

// The key of each cell that is in the second table of a lookup, with the number of that
// lookup.
export function lookupsIn(tree) {
  const found = new Map();
  let count = 0;
  for (const node of allNodes(tree)) {
    const ranges = lookedIn(node).filter(Boolean).map(bare).filter(isRange);
    if (ranges.length === 0) continue;
    count += 1;
    const nths = columnsUsed(node)?.nths ?? [0];
    for (const range of ranges)
      for (const nth of nths) {
        const key = keyOf(range, nth);
        if (!found.has(key)) found.set(key, count);
      }
  }
  return found;
}

// While the formula can't be read, only the names say which cells are together.
function tablesByName({ refs, table }) {
  const isMain = (row) =>
    row.kind === 'value' || row.table === '' || row.table === table;
  const names = new Set(
    refs.filter((row) => !isMain(row)).map((row) => row.table),
  );
  return {
    main: refs.filter(isMain),
    others: [...names].map((name, index) => ({
      id: String(index + 1),
      isLookup: true,
      rows: refs.filter((row) => !isMain(row) && row.table === name),
    })),
  };
}

// The rows as the screen shows them: those of the main table, and those of every other
// one. A cell belongs to another table when a lookup looks in it, or when it is on another
// sheet than the first ones. It never depends on what is typed.
export function tablesIn(item) {
  const { tree, problem } = readFormula(item.formula, { program: item.from });
  if (problem) return tablesByName(item);
  const lookups = lookupsIn(tree);
  const groups = new Map();
  for (const { key, ref, needs, table } of cellsOf(tree, item.formula)) {
    const row = item.refs.find((one) => one.ref === ref);
    if (!row) continue;
    const lookup = lookups.get(key);
    // One value is in no table, so it goes with the main one.
    const place =
      needs === 'value' ? null : (lookup ?? `=${table.toLowerCase()}`);
    if (!groups.has(place)) groups.set(place, []);
    groups.get(place).push(row);
  }
  const values = groups.get(null) ?? [];
  groups.delete(null);
  const names = [...groups.keys()].filter((name) => typeof name === 'string');
  const first = names.includes('=') ? '=' : names[0];
  const isMain = new Set([...(groups.get(first) ?? []), ...values]);
  groups.delete(first);
  return {
    main: item.refs.filter((row) => isMain.has(row)),
    others: [...groups].map(([place, rows]) => ({
      id: String(place),
      isLookup: typeof place === 'number',
      rows,
    })),
  };
}

// Where each cell is in the formula: { [ref]: [{ from, to }] }.
export function placesIn({ formula, from }) {
  const { tree, problem } = readFormula(formula, { program: from });
  if (problem) return {};
  const places = new Map();
  for (const node of allNodes(tree)) {
    if (!isRef(node)) continue;
    const piece = formula.slice(node.from, node.to);
    const start = node.from + piece.length - piece.trimStart().length;
    const key = keyOf(node);
    places.set(key, [
      ...(places.get(key) ?? []),
      { from: start, to: start + piece.trim().length },
    ]);
  }
  return Object.fromEntries(
    cellsOf(tree, formula).map(({ ref, key }) => [
      ref,
      places.get(key.replace(/#\d+$/, '#0')) ?? places.get(key) ?? [],
    ]),
  );
}

// The words of a cell without its $, for finding it again after a change. A $ or a space in
// the name of a sheet or a column belongs to the name.
export const plainRef = (ref) => {
  const typed = ref.trim().toLowerCase();
  if (typed.includes('[')) return typed;
  const at = typed.lastIndexOf('!') + 1;
  return typed.slice(0, at) + typed.slice(at).replace(/[$\s]/g, '');
};

// lost: rows of a moment ago, while somebody is still typing in the formula.
// idFor: the id for a row that isn't there yet.
export function withCells(item, lost = [], idFor = newId) {
  const cells = cellsIn(item);
  // Between two sheets nothing is asked, and what was said stays for another choice.
  if (cells.length === 0) {
    const isAsked = item.to !== '' && !isSheetProgram(item.to);
    // While somebody types, a formula can't be read for a moment. Nothing is lost then.
    const { problem } = readFormula(item.formula, { program: item.from });
    if (!isAsked || problem) return item;
  }
  const known = new Map(
    [...lost, ...item.refs].map((row) => [plainRef(row.ref), row]),
  );
  const { tree, problem } = readFormula(item.formula, { program: item.from });
  const lookups = problem ? new Map() : lookupsIn(tree);
  const keys = problem ? [] : cellsOf(tree, item.formula);
  const refs = cells.slice(0, 40).map((cell, index) => {
    const { ref, needs, table, column } = cell;
    const was = known.get(plainRef(ref));
    if (was) return was.ref === ref ? was : { ...was, ref };
    return {
      id: idFor(ref),
      ref,
      table:
        table ||
        (needs === 'column' && !lookups.has(keys[index]?.key)
          ? item.table
          : ''),
      column,
      kind: needs === 'value' ? 'value' : '',
      value: '',
      empties: '',
    };
  });
  return { ...item, refs };
}
// The item with a row for every cell, also when it was saved without them. The same item
// gives the same rows each time.
export const complete = (item) =>
  withCells(item, [], (ref) => `cell-${plainRef(ref)}`);

export { lettersOf };

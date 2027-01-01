// Reads a formula of Excel or Google Sheets: what each part is, and which part is in
// which. Nothing is calculated. The rules are R8 in specs/formula-explainer.md. The
// formula error helper, the workbook checker and the formula converter use it too.
import { fits, known } from './functions.js';
import { cut } from './tokens.js';

export const LIMITS = { characters: 8192, levels: 64, inside: 255 };

const COMPARES = ['=', '<>', '<', '>', '<=', '>='];
const PAIRS = { ')': '(', ']': '[', '}': '{' };
// Functions whose answer can be a range, so a space or ":" can come after them.
const GIVES_RANGE = [
  'INDEX',
  'OFFSET',
  'INDIRECT',
  'CHOOSE',
  'IF',
  'IFS',
  'SWITCH',
  'XLOOKUP',
];

class Stop extends Error {
  constructor(problem) {
    super(problem.kind);
    this.problem = problem;
  }
}
const stop = (kind, at, more) => {
  throw new Stop({ kind, at, ...more });
};

// Something that is never closed, or a closing sign too many.
function checkPairs(pieces) {
  const open = [];
  for (const { type, sign, from } of pieces) {
    if (type !== 'sign') continue;
    if (sign === '(' || sign === '{') open.push({ sign, from });
    else if (sign in PAIRS) {
      if (open.at(-1)?.sign !== PAIRS[sign]) stop('close', from, { sign });
      open.pop();
    }
  }
  if (open.length > 0) {
    stop('open', open.at(-1).from, { sign: open.at(-1).sign });
  }
}

// Three formulas under each other. A line in a formula can start with "=" too, but
// then it is inside a function, or the first line has no "=".
function checkOne(text, pieces, start) {
  if (!text.slice(0, start).includes('=')) return;
  let depth = 0;
  const others = pieces.filter(({ sign, from }, index) => {
    if (sign === '(' || sign === '{') depth += 1;
    if (sign === ')' || sign === '}') depth -= 1;
    return (
      sign === '=' &&
      depth === 0 &&
      index > 0 &&
      text.slice(pieces[index - 1].to, from).includes('\n')
    );
  });
  if (others.length > 0)
    stop('several', others[0].from, { count: others.length + 1 });
}

// Whether ";" is between the parts, and a comma is in a number.
function usesDecimalComma(pieces) {
  let inBraces = 0;
  for (const { type, sign } of pieces) {
    if (type !== 'sign') continue;
    if (sign === '{') inBraces += 1;
    if (sign === '}') inBraces -= 1;
    if (sign === '\\') return true;
    if (sign === ';' && inBraces === 0) return true;
  }
  return false;
}

// The commas between two digits, as places in the list of pieces.
const isDigits = (text, piece) =>
  piece?.type === 'number' && /^\d+$/.test(text.slice(piece.from, piece.to));
const between = (text, pieces, index) =>
  pieces[index].type === 'sign' &&
  pieces[index].sign === ',' &&
  isDigits(text, pieces[index - 1]) &&
  /^\d+(?:[eE][-+]?\d+)?$/.test(
    pieces[index + 1]?.type === 'number'
      ? text.slice(pieces[index + 1].from, pieces[index + 1].to)
      : '',
  ) &&
  pieces[index - 1].to === pieces[index].from &&
  pieces[index].to === pieces[index + 1].from;

// Puts 1 , 5 together as one number. everywhere: also in functions and braces.
function joinNumbers(text, pieces, everywhere) {
  const joined = [];
  // For each pair that is open: whether it is a pair of parentheses and no more.
  const open = [];
  for (let index = 0; index < pieces.length; index += 1) {
    const piece = pieces[index];
    const { sign } = piece;
    if (sign === '(') {
      const before = pieces[index - 1];
      open.push(before?.type !== 'name' && before?.sign !== ')');
    }
    if (sign === '{') open.push(false);
    if (sign === ')' || sign === '}') open.pop();
    const before = joined.at(-1);
    if (
      between(text, pieces, index) &&
      !before.isJoined &&
      (everywhere || open.every(Boolean))
    ) {
      const { from, to } = pieces[index + 1];
      const written = `${text.slice(before.from, before.to)}.${text.slice(from, to)}`;
      joined[joined.length - 1] = {
        ...before,
        to,
        value: Number(written),
        isJoined: true,
      };
      index += 1;
    } else joined.push(piece);
  }
  return joined;
}

// How tightly each sign holds its parts together. In a spreadsheet a minus in front goes
// before "^", so -2^2 is 4. Two "^" in a row go from the left in Excel, and from the right
// in Google Sheets: 2^3^2 is 64 in one and 512 in the other. Tried in both.
const TIGHT = { ':': 8, ' ': 7, before: 6, '%': 5, '^': 4, '*': 3, '/': 3 };
const tightness = (sign) =>
  TIGHT[sign] ?? { '+': 2, '-': 2, '&': 1 }[sign] ?? 0;
const BETWEEN = [...COMPARES, '&', '+', '-', '*', '/', '^', ':'];

// What a file writes for @A1:A9 and A1#.
function fromFile(name, parts, from, to) {
  if (parts.length !== 1) return null;
  const [of] = parts;
  if (name === 'SINGLE') return { type: 'before', from, to, sign: '@', of };
  if (name === 'ANCHORARRAY' && of.type === 'ref' && of.kind === 'cell')
    return { ...of, from, to, kind: 'spill' };
  return null;
}

// What ":" and the comma that joins two ranges can be between. The answer of a
// function can be one, and a deleted range is an error.
const canBeRange = (node) =>
  ['ref', 'table', 'name', 'call', 'apply', 'error'].includes(node.type) ||
  (node.type === 'group' && canBeRange(node.of)) ||
  (node.type === 'sign' && [':', ' ', ','].includes(node.sign));

const isRange = ({ type, name, sign }) =>
  ['ref', 'table', 'name', 'group'].includes(type) ||
  (type === 'call' && GIVES_RANGE.includes(name)) ||
  (type === 'sign' && [':', ' '].includes(sign));

// Reads from left to right with a list of what is open. Not with functions that call
// themselves, because 4,000 parentheses inside each other are 4,000 deep.
function parse(text, pieces, { decimalComma, end, program }) {
  const next = decimalComma ? ';' : ',';
  const column = decimalComma ? '\\' : ',';
  const node = (type, from, to, more) => ({ type, from, to, ...more });
  // values: the parts of the calculation that is being read. signs: those that wait for
  // the part behind them. parts: what is done.
  const frame = (kind, from, more) => ({
    kind,
    from,
    values: [],
    signs: [],
    parts: [],
    ...more,
  });
  const frames = [frame('top', 0)];
  let calls = 0;
  let isValueNext = true;

  function join(here, least) {
    while (here.signs.length > 0 && here.signs.at(-1).tight >= least) {
      const { sign, from, isBefore } = here.signs.pop();
      const right = here.values.pop();
      if (isBefore) {
        here.values.push(node('before', from, right.to, { sign, of: right }));
      } else {
        const left = here.values.pop();
        if (sign === ':' && !(canBeRange(left) && canBeRange(right)))
          stop('odd', from, { sign });
        here.values.push(
          node('sign', left.from, right.to, { sign, left, right }),
        );
      }
    }
  }
  function finish(here) {
    join(here, 0);
    here.parts.push(here.values.pop());
  }

  function nothingHere(index) {
    const before = pieces[index - 1];
    const here = pieces[index];
    if (
      before?.type === 'sign' &&
      !['(', ')', '{', '}', '%'].includes(before.sign)
    )
      stop('missing', before.from, { sign: before.sign });
    stop('odd', here ? here.from : end, { sign: here?.sign ?? '' });
  }
  function cantBeHere(piece) {
    if (piece.sign === ',' && usesDecimalComma(pieces))
      stop('mixed', piece.from, { sign: ',' });
    stop('odd', piece.from, { sign: piece.sign ?? '' });
  }

  function open(kind, from, more) {
    if (kind === 'call') {
      calls += 1;
      if (calls > LIMITS.levels) stop('levels', from);
    }
    frames.push(frame(kind, from, more));
    isValueNext = true;
  }

  // Between two parts of a function, of a list, or of two ranges in parentheses.
  function separate(here, piece, isEmpty) {
    if (here.kind === 'call' || here.kind === 'apply') {
      if (piece.sign !== next) cantBeHere(piece);
      if (isEmpty) here.parts.push(node('empty', here.start, here.start));
      else finish(here);
      if (here.parts.length === LIMITS.inside) stop('inside', piece.from);
      here.start = piece.to;
    } else if (here.kind === 'group' && piece.sign === next) {
      finish(here);
    } else if (
      here.kind === 'list' &&
      (piece.sign === ';' || piece.sign === column)
    ) {
      finish(here);
      here.rows.at(-1).push(here.parts.pop());
      if (piece.sign === ';') here.rows.push([]);
    } else cantBeHere(piece);
    isValueNext = true;
  }

  function close(piece, isEmpty) {
    const here = frames.pop();
    const { kind, from, parts } = here;
    if (!isEmpty) finish(here);
    let made;
    if (kind === 'group') {
      const other = parts.length > 1 && parts.find((one) => !canBeRange(one));
      if (other) stop('odd', other.from, { sign: '' });
      const of = parts.reduce((left, right) =>
        node('sign', left.from, right.to, { sign: ',', left, right }),
      );
      made = node('group', from, piece.to, { of });
    } else if (kind === 'list') {
      here.rows.at(-1).push(parts.pop());
      made = node('list', from, piece.to, { rows: here.rows });
    } else {
      if (isEmpty && parts.length > 0)
        parts.push(node('empty', here.start, here.start));
      if (kind === 'apply') {
        made = node('apply', from, piece.to, { what: here.what, parts });
      } else {
        calls -= 1;
        const name = here.written.toUpperCase();
        made =
          fromFile(name, parts, from, piece.to) ??
          (/^(?:TRUE|FALSE)$/.test(name) && parts.length === 0
            ? node('yesno', from, piece.to, { value: name === 'TRUE' })
            : node('call', from, piece.to, {
                name,
                written: here.written,
                parts,
              }));
      }
    }
    frames.at(-1).values.push(made);
    isValueNext = false;
  }

  // Gives how many pieces were used.
  function readValue(here, piece, index) {
    const { type, from, to } = piece;
    if (type === 'sign') {
      if (['-', '+', '@'].includes(piece.sign)) {
        here.signs.push({
          sign: piece.sign,
          from,
          tight: TIGHT.before,
          isBefore: true,
        });
      } else if (piece.sign === '(') open('group', from);
      else if (piece.sign === '{') open('list', from, { rows: [[]] });
      else {
        // Nothing between two commas, or before the end of a function.
        const isEmpty =
          ['call', 'apply'].includes(here.kind) &&
          here.values.length === 0 &&
          here.signs.length === 0;
        if (isEmpty && piece.sign === ')') close(piece, true);
        else if (isEmpty && piece.sign === next) separate(here, piece, true);
        else nothingHere(index);
      }
      return 1;
    }
    const behind = pieces[index + 1];
    if (type === 'name' && behind?.sign === '(') {
      // Book2.xlsm!MYTAX(A1) is a function of another file.
      const written = piece.sheet ? text.slice(from, to) : piece.name;
      open('call', from, { written, start: behind.to });
      return 2;
    }
    isValueNext = false;
    const add = (made) => here.values.push(made);
    if (type === 'name' && /^(?:true|false)$/i.test(piece.name)) {
      add(node('yesno', from, to, { value: /^true$/i.test(piece.name) }));
    } else if (type === 'name') {
      const { name, sheet, file } = piece;
      add(node('name', from, to, { name, ...(sheet && { sheet, file }) }));
    } else if (type === 'ref') {
      const { kind, sheet, file, start, end: last, isTrimmed } = piece;
      const more = isTrimmed && { isTrimmed };
      add(
        node('ref', from, to, { kind, sheet, file, start, end: last, ...more }),
      );
    } else if (type === 'table') {
      const { table, columns, items, thisRow } = piece;
      add(node('table', from, to, { table, columns, items, thisRow }));
    } else add(node(type, from, to, { value: piece.value }));
    return 1;
  }

  const addSign = (here, sign, from) => {
    const tight = tightness(sign);
    const waits = sign === '^' && program === 'sheets';
    join(here, waits ? tight + 1 : tight);
    here.signs.push({ sign, from, tight });
    isValueNext = true;
  };

  function readSign(here, piece) {
    const { type, sign } = piece;
    const left = here.values.at(-1);
    if (
      sign === '(' &&
      (left.type === 'apply' ||
        (left.type === 'call' && (left.name === 'LAMBDA' || !known(left.name))))
    ) {
      // A LAMBDA that is used at once, or one that a name of LET gives.
      open('apply', left.from, { what: here.values.pop(), start: piece.to });
      return 1;
    }
    // A space between two ranges is where they cross.
    if (
      piece.gap &&
      isRange(left) &&
      (['ref', 'table'].includes(type) ||
        (type === 'name' && !/^(?:true|false)$/i.test(piece.name)) ||
        (sign === '(' && left.type !== 'name'))
    ) {
      addSign(here, ' ', piece.from);
      return 0;
    }
    if (type !== 'sign') cantBeHere(piece);
    if (sign === '%') {
      join(here, TIGHT['%']);
      const of = here.values.pop();
      here.values.push(node('percent', of.from, piece.to, { of }));
    } else if (BETWEEN.includes(sign)) addSign(here, sign, piece.from);
    else if (sign === ')' || sign === '}') close(piece, false);
    else separate(here, piece, false);
    return 1;
  }

  let index = 0;
  while (index < pieces.length) {
    const here = frames.at(-1);
    const piece = pieces[index];
    index += isValueNext
      ? readValue(here, piece, index)
      : readSign(here, piece);
  }
  if (isValueNext) nothingHere(index);
  finish(frames[0]);
  return frames[0].parts[0];
}

// The nodes in a node, from left to right.
export function inside(node) {
  switch (node.type) {
    case 'call':
      return node.parts;
    case 'apply':
      return [node.what, ...node.parts];
    case 'sign':
      return [node.left, node.right];
    case 'before':
    case 'percent':
    case 'group':
    case 'array':
      return [node.of];
    case 'list':
      return node.rows.flat();
    default:
      return [];
  }
}

// Every node, the outer one first. Not a function that calls itself, because a sum of
// thousands of parts is thousands deep.
export function allNodes(tree) {
  const found = [];
  const left = [tree];
  while (left.length > 0) {
    const node = left.pop();
    found.push(node);
    left.push(...inside(node).toReversed());
  }
  return found;
}

// LET(x, 1, x+1) and LAMBDA(x, x+1): x is a name of the formula itself.
const nameOf = (node) => {
  if (node.type === 'name' && !node.sheet) return node.name;
  // An optional part of a LAMBDA is written as [x].
  if (node.type === 'table' && !node.table && node.columns.length === 1)
    return node.columns[0];
  return null;
};
function markNames(tree) {
  const left = [[tree, new Set()]];
  const isOwn = (names, name) => names.has(name.toLowerCase());
  while (left.length > 0) {
    const [node, names] = left.pop();
    if (node.type === 'name' && !node.sheet && isOwn(names, node.name)) {
      node.isOwn = true;
    }
    if (node.type !== 'call' || !['LET', 'LAMBDA'].includes(node.name)) {
      // LET(sum,LAMBDA(x,x*100),SUM(A1)) adds up: a function of the program always
      // wins from a name. Tried in Excel.
      if (node.type === 'call' && isOwn(names, node.name) && !known(node.name))
        node.isOwn = true;
      for (const one of inside(node)) left.push([one, names]);
      continue;
    }
    const isLet = node.name === 'LET';
    let own = new Set(names);
    node.parts.forEach((part, index) => {
      const isLast = index === node.parts.length - 1;
      const isName = !isLast && (!isLet || index % 2 === 0);
      if (!isName) {
        left.push([part, own]);
        return;
      }
      const name = nameOf(part);
      if (name === null) stop('odd', part.from, { sign: '', name: node.name });
      own = new Set(own).add(name.toLowerCase());
      if (part.type === 'table') {
        for (const key of ['table', 'columns', 'items', 'thisRow']) {
          delete part[key];
        }
        Object.assign(part, { type: 'name', name, isOptional: true });
      }
      part.isOwn = true;
    });
  }
}

// Too few or too many parts, in this program and in the other one.
function checkParts(tree, program) {
  const other = program === 'excel' ? 'sheets' : 'excel';
  for (const node of allNodes(tree)) {
    if (node.type !== 'call' || node.isOwn || !known(node.name)) continue;
    const count = node.parts.length;
    if (!fits(node.name, count, program) && !fits(node.name, count, other)) {
      stop('parts', node.from, { name: node.name });
    }
  }
}

function readPieces(text, pieces, options) {
  const tree = parse(text, pieces, options);
  markNames(tree);
  checkParts(tree, options.program);
  return tree;
}

// Where the formula itself starts and ends, without an apostrophe, spaces, "=" or
// braces around it.
function bounds(text) {
  // An apostrophe in front, but not the one of 'My sheet'!A1.
  const [front] = text.match(
    /^[\s\u00a0]*(?:'(?!(?:[^']|'')+'!)[\s\u00a0]*)?(?:=[\s\u00a0]*)?/,
  );
  let from = front.length;
  let to = text.trimEnd().length;
  const braces = /^\{[\s\u00a0]*=/.exec(text.slice(from, to));
  const isArray = Boolean(braces) && text[to - 1] === '}';
  if (isArray) {
    const outer = from;
    from += braces[0].length;
    to -= 1;
    return { from, to, isArray, outer: [outer, to + 1] };
  }
  return { from, to: Math.max(from, to), isArray };
}

function read(text, { program }) {
  const { from, to, isArray, outer } = bounds(text);
  if (from >= to) stop('empty', 0);
  if (to > LIMITS.characters) stop('characters', LIMITS.characters);
  const { pieces, problem } = cut(text, from, to, program);
  if (problem) throw new Stop(problem);
  checkPairs(pieces);
  checkOne(text, pieces, from);

  const options = { decimalComma: usesDecimalComma(pieces), end: to, program };
  // A comma outside every function can't be between two parts, so all of them are in
  // a number.
  if (joinNumbers(text, pieces, false).length < pieces.length)
    options.decimalComma = true;
  const readAs = (decimalComma) =>
    readPieces(text, decimalComma ? joinNumbers(text, pieces, true) : pieces, {
      ...options,
      decimalComma,
    });
  let tree;
  let note = null;
  try {
    tree = readAs(options.decimalComma);
    if (!options.decimalComma) note = noteFor(text, pieces, options);
  } catch (error) {
    // ABS takes one number, so in =ABS(1,5) it is one and a half.
    const comma = pieces.findIndex((_, index) => between(text, pieces, index));
    if (options.decimalComma || comma < 0 || error.problem?.kind !== 'parts')
      throw error;
    try {
      tree = readAs(true);
    } catch {
      throw error;
    }
    options.decimalComma = true;
    note = `Read as one number: ${text.slice(pieces[comma - 1].from, pieces[comma + 1].to)}.`;
  }
  if (isArray) {
    tree = { type: 'array', from: outer[0], to: outer[1], of: tree };
  }
  return {
    tree,
    note,
    decimalComma: options.decimalComma,
  };
}

// "=SUM(1,5)" is a sum of two numbers, or of one and a half. Only when every comma can
// be read both ways, and the formula is fine in both.
function noteFor(text, pieces, options) {
  let inBraces = 0;
  let depth = 0;
  let first = null;
  for (let index = 0; index < pieces.length; index += 1) {
    const { sign, type, from, to } = pieces[index];
    if (sign === '{') inBraces += 1;
    if (sign === '}') inBraces -= 1;
    if (sign === '(') depth += 1;
    if (sign === ')') depth -= 1;
    if (type === 'number' && text.slice(from, to).includes('.')) return null;
    if (sign !== ',' || inBraces > 0 || depth === 0) continue;
    if (!between(text, pieces, index)) return null;
    first ??= [pieces[index - 1], pieces[index + 1]];
  }
  if (!first) return null;
  try {
    const joined = joinNumbers(text, pieces, true);
    const other = readPieces(text, joined, { ...options, decimalComma: true });
    const isFine = ({ type, name, parts, isOwn }) =>
      type !== 'call' ||
      isOwn ||
      !known(name) ||
      fits(name, parts.length, options.program);
    if (!allNodes(other).every(isFine)) return null;
  } catch (error) {
    if (error instanceof Stop) return null;
    throw error;
  }
  const [one, two] = first.map(({ from, to }) => text.slice(from, to));
  return `Read as two numbers, ${one} and ${two}.`;
}

export function readFormula(text, { program = 'excel' } = {}) {
  try {
    return read(text, { program });
  } catch (error) {
    if (error instanceof Stop) return { problem: error.problem };
    throw error;
  }
}

const SIGN_NAMES = {
  '(': 'parenthesis',
  ')': 'parenthesis',
  '"': 'quote',
  "'": 'quote',
  '[': 'bracket',
  ']': 'bracket',
  '{': 'brace',
  '}': 'brace',
  ',': 'comma',
  ';': 'semicolon',
};
const LATE = 'so nothing is explained yet.';

// The sentence about what can't be read. Characters are counted from 1.
export function sayProblem({ kind, at, sign, name, count }) {
  const place = `character ${(at + 1).toLocaleString('en-US')}`;
  const called = SIGN_NAMES[sign] ?? sign;
  switch (kind) {
    case 'empty':
      return "Paste the formula you want to understand. It's never calculated.";
    case 'several':
      return `These are ${count} formulas. Paste one at a time, or import them as a list.`;
    case 'open':
      return `The ${called} at ${place} is never closed, ${LATE}`;
    case 'close':
      return `The closing ${called} at ${place} is one too many, ${LATE}`;
    case 'missing':
      return `Something is missing after the ${called} at ${place}.`;
    case 'mixed':
      return `This formula has ";" between its parts, so the comma at ${place} can't be read. Use one of the two.`;
    case 'parts':
      return `${name} at ${place} has too few or too many parts, ${LATE}`;
    case 'characters':
      return `This formula is too long. The tool reads up to 8,192 characters, as Excel does.`;
    case 'levels':
      return `At ${place} there are more than 64 functions inside each other. That is Excel's limit.`;
    case 'inside':
      return `At ${place} a function gets more than 255 parts. That is Excel's limit.`;
    default:
      if (/[\u201c\u201d\u201e\u2018\u2019]/.test(sign ?? ''))
        return `The ${sign} at ${place} is a curly quote. A formula only takes straight ones: "`;
      return `The part at ${place} can't be there. Is a sign missing, or is there one too many?`;
  }
}

// The words of a piece of a formula, apart from spaces and letter case. A space in the
// name of a column or a sheet counts.
export const plain = (text) =>
  text
    .split(/("(?:[^"]|"")*"|'(?:[^']|'')*'|\[(?:'.|[^[\]'])*\])/)
    .map((part, index) =>
      index % 2 && part.startsWith('"')
        ? part
        : (index % 2 ? part : part.replace(/[\s\u00a0]+/g, '')).toUpperCase(),
    )
    .join('');
export const sameWords = (one, two) => plain(one) === plain(two);

// The 11 traps of R12 in specs/formula-explainer.md, and a function that nobody knows.
// Each is a written rule about how the formula is built. Nothing is calculated.
import { cutText } from '../../lib/cutText.js';
import { fits, isIn, known, likelyMeant } from '../../lib/formula/functions.js';
import { inside, readFormula } from '../../lib/formula/read.js';
import {
  bare,
  insideOut,
  numberSame,
  remember,
  typedValue,
} from '../../lib/formula/tree.js';

export const TRAPS = [
  {
    id: 'near',
    name: 'It can return a near match',
    why: "When there is no exact match, it gives the value of another row, without an error: the nearest smaller value, or with MATCH and -1 the nearest larger one. It only gives #N/A when there is none. When the list isn't in order, it can also miss a value that is there. XLOOKUP needs that order only for search mode 2 and -2.",
    check:
      'Put FALSE at the end of VLOOKUP, or 0 at the end of MATCH, unless you look up a step, such as a tax band. Then the list has to go up, or down for MATCH with -1.',
    ask: (what) => `${what} can return a near match.`,
  },
  {
    id: 'column',
    name: 'The column number is typed in',
    why: 'When someone adds a column in between, the number stays, and another column comes back.',
    check:
      'Use INDEX with MATCH, or XLOOKUP when your readers have Excel 2021 or newer. Or check it each time a column is added.',
    ask: (what) =>
      `The ${what === 'HLOOKUP' ? 'row' : 'column'} number in ${what} is typed in.`,
  },
  {
    id: 'hides',
    name: 'It hides every error',
    why: 'It also hides a misspelled name, a deleted column and a number that is text.',
    check:
      'Take it off and look at what is behind it. For a lookup without a match, IFNA hides only #N/A.',
    ask: (what) => `${what} hides every error.`,
  },
  {
    id: 'moves',
    name: 'The range moves when you copy it',
    why: 'One row down, the list starts one row lower too, so its first row is missing. One column to the right, it looks in the next column.',
    check:
      'Write $A$2:$B$50. When you only copy down, whole columns or a table work too.',
    ask: (what) => `${what} moves when you copy the formula.`,
  },
  {
    id: 'never',
    name: 'This part is never reached',
    why: 'An earlier condition already takes every value that fits here, and the first one that fits wins. So this answer never shows.',
    check: 'Put the strictest condition first.',
    ask: (what) => `The answer for ${what} is never reached.`,
  },
  {
    id: 'quotes',
    name: 'A number is written as text',
    why: 'SUM skips a text in a cell, "5" isn\'t equal to 5, and a text counts as larger than every number.',
    check:
      'Take the quotes away, unless it is a code. "007" with a zero in front, or with more than 15 digits, isn\'t flagged.',
    ask: (what) => `${what} is a number written as text.`,
  },
  {
    id: 'always',
    name: 'It recalculates all the time',
    why: 'The answer can change without anyone changing the sheet. Many of them make a file slow.',
    check:
      'Is the answer meant to change? If not, type the date, or keep the value.',
    ask: (what) => `${what} recalculates all the time.`,
  },
  {
    id: 'missing',
    name: "It isn't in your program",
    why: 'It gives #NAME? there. A file that was made in a newer version shows its last answer until it is calculated again.',
    check: 'Choose another function, or say which version your readers have.',
    ask: (what) => `${what}, as it is written here, isn't in your program.`,
  },
  {
    id: 'zero',
    name: 'It can divide by zero',
    why: 'An empty cell counts as 0, so this gives #DIV/0!.',
    check: 'Say what should show: =IF(B2=0,"",A2/B2).',
    ask: (what) => `It divides by ${what}, and that can be zero.`,
  },
  {
    id: 'empty',
    name: 'An empty cell counts as zero',
    why: 'A row that nobody filled in gives the same answer as a real 0.',
    check: 'Add a check: IF(A2="","",...).',
    ask: (what) => `In ${what}, an empty cell counts as zero.`,
  },
  {
    id: 'signs',
    name: 'The text has signs with a meaning',
    why: '* stands for any text and ? for any one sign, so more can match than you see.',
    check: 'Put ~ in front of it to look for the sign itself.',
    ask: (what) => `${what} has signs with a meaning.`,
  },
  {
    id: 'unknown',
    name: "The tool doesn't know it",
    why: "So the tool can't say what this part does.",
    check:
      'Look it up in the help of your program. It can also be a function that someone made for this file.',
    ask: (what) =>
      `The tool doesn't know ${what}, so it can't say what that part does.`,
  },
];
const ORDER = Object.fromEntries(TRAPS.map(({ id }, index) => [id, index]));
export const ROW_NUMBER = 'The row number is typed in';
const ROW_WORDS = {
  name: ROW_NUMBER,
  why: 'When someone adds a row in between, the number stays, and another row comes back.',
  check:
    'Use INDEX with MATCH, or XLOOKUP when your readers have Excel 2021 or newer. Or check it each time a row is added.',
};

const ONE_ROW =
  'One row down, it looks in the next row. One column to the right, its first column is missing.';

const ONLY_DOWN =
  'One row down, the list starts one row lower too, so its first row is missing.';
const ONLY_RIGHT = 'One column to the right, it looks in the next column.';

const COMPARES = ['=', '<>', '<', '>', '<=', '>='];
const TURNED = { '<': '>', '>': '<', '<=': '>=', '>=': '<=' };
const isCompare = (node) =>
  node.type === 'sign' && COMPARES.includes(node.sign);
const isCall = (node, ...names) =>
  node.type === 'call' && !node.isOwn && names.includes(node.name);

// Trap 1. The part with the kind of match, and the one with the way of searching.
const MODES = {
  VLOOKUP: { match: 3, isNearWithout: true },
  HLOOKUP: { match: 3, isNearWithout: true },
  MATCH: { match: 2, isNearWithout: true },
  XLOOKUP: { match: 4, search: 5 },
  XMATCH: { match: 2, search: 3 },
};
function isNearMatch({ name, parts }) {
  if (name === 'LOOKUP') return true;
  const modes = MODES[name];
  if (!modes) return false;
  const match = parts[modes.match];
  if (!match) return Boolean(modes.isNearWithout);
  const mode = typedValue(match);
  if (modes.isNearWithout) return mode === true || (mode && mode !== '');
  return mode === 1 || mode === -1;
}
// A search in halves needs a list that is in order.
function isNear(node) {
  if (isNearMatch(node)) return true;
  const search = node.parts[MODES[node.name]?.search];
  return Boolean(search) && Math.abs(typedValue(search)) === 2;
}

// Trap 3. One division is what IFERROR is for.
function hidesMuch(part) {
  let signs = 0;
  for (const node of insideOut(part)) {
    if (node.type === 'call' || node.type === 'apply') return true;
    if (
      (node.type === 'sign' && ![':', ' ', ','].includes(node.sign)) ||
      node.type === 'percent' ||
      (node.type === 'before' &&
        node.sign === '-' &&
        typedValue(node) === undefined)
    )
      signs += 1;
  }
  return signs > 1;
}

// Trap 4. The functions that need the whole list.
const NEED_LIST =
  /^(?:[VHX]?LOOKUP|X?MATCH|INDEX|FILTER|SORT|SORTBY|UNIQUE|(?:COUNT|SUM|AVERAGE)IFS?|(?:MIN|MAX)IFS|RANK|RANK\.EQ|LARGE|SMALL|PERCENTILE\.INC)$/;
function movesDown({ type, kind, start }) {
  if (type !== 'ref') return false;
  if (kind === 'open') return start.row !== null && !start.rowFixed;
  // $A$2:A2 is made to grow. A2:$A$50 loses a row each time.
  return ['range', 'rows'].includes(kind) && !start.rowFixed;
}
function movesRight({ type, kind, start, end, columns, thisRow }, program) {
  // The columns of a table in Excel move when a cell is dragged to the right.
  if (type === 'table')
    return program === 'excel' && columns.length === 1 && !thisRow;
  if (type !== 'ref' || kind === 'cell' || kind === 'spill') return false;
  if (kind === 'rows') return false;
  if (kind === 'open' && end.column === null) return !start.columnFixed;
  return !start.columnFixed;
}
const isOneCell = ({ kind, start, end }) =>
  kind === 'range' && start.row === end.row && start.column === end.column;
function moves(node, copied, program) {
  if (!['ref', 'table'].includes(node.type) || isOneCell(node)) return false;
  return (
    (['down', 'both'].includes(copied) && movesDown(node)) ||
    (['right', 'both'].includes(copied) && movesRight(node, program))
  );
}

// Trap 5. A condition about one cell and a number: { cell, takes }, with takes as the
// values between two ends, or all but one.
const isCell = (node) =>
  (node.type === 'ref' && node.kind === 'cell') ||
  (node.type === 'table' && node.thisRow) ||
  (node.type === 'name' && !node.isOwn);
// isAny: also about a calculation, such as SUM(B2:B9)=0.
function valuesOf(node, same, isAny = false) {
  const one = bare(node);
  if (!isCompare(one)) return null;
  const [left, right] = [bare(one.left), bare(one.right)];
  const isTurned = isAny ? typeof typedValue(left) === 'number' : isCell(right);
  const [cell, other] = isTurned ? [right, left] : [left, right];
  const value = typedValue(other);
  if (!isAny && !isCell(cell)) return null;
  if (other.type === 'empty' || typeof value !== 'number') return null;
  const sign = (isTurned && TURNED[one.sign]) || one.sign;
  const all = { low: -Infinity, high: Infinity };
  const takes = {
    '=': { low: value, high: value, hasLow: true, hasHigh: true },
    '<>': { but: value },
    '<': { ...all, high: value },
    '<=': { ...all, high: value, hasHigh: true },
    '>': { ...all, low: value },
    '>=': { ...all, low: value, hasLow: true },
  }[sign];
  return { cell: same.get(cell), takes };
}
const has = (takes, value) =>
  'but' in takes
    ? value !== takes.but
    : (value > takes.low || (takes.hasLow && value === takes.low)) &&
      (value < takes.high || (takes.hasHigh && value === takes.high));
// Whether every value of one is in the other.
function isWithin(one, other) {
  if ('but' in one) return 'but' in other && one.but === other.but;
  if ('but' in other) return !has(one, other.but);
  const isLow =
    one.low > other.low ||
    (one.low === other.low &&
      (!one.hasLow || other.hasLow || one.low === -Infinity));
  const isHigh =
    one.high < other.high ||
    (one.high === other.high &&
      (!one.hasHigh || other.hasHigh || one.high === Infinity));
  return isLow && isHigh;
}
function areApart(one, other) {
  if ('but' in one || 'but' in other) {
    const [but, single] = 'but' in one ? [one, other] : [other, one];
    return single.low === single.high && single.low === but.but;
  }
  const [low, high] = one.low < other.low ? [one, other] : [other, one];
  if (one.low === other.low) {
    const value = one.low;
    return (
      (one.high === value && !has(other, value)) ||
      (other.high === value && !has(one, value))
    );
  }
  return (
    low.high < high.low ||
    (low.high === high.low && !(low.hasHigh && high.hasLow))
  );
}
const ALWAYS = { always: true };
// What is known when a condition is true, or when it isn't. AND and OR say more than
// one thing.
function factsOf(condition, isTrue, same) {
  const facts = [];
  // isIn: whether it is a part of AND or OR, which skip an empty cell.
  const left = [[bare(condition), isTrue, false]];
  while (left.length > 0) {
    const [one, isSo, isIn] = left.pop();
    if (isCall(one, isSo ? 'AND' : 'OR'))
      left.push(...one.parts.map((part) => [bare(part), isSo, true]));
    else if (isCall(one, 'NOT') && one.parts.length === 1)
      left.push([bare(one.parts[0]), !isSo, false]);
    // IF(B2,...) asks whether B2 isn't 0. FALSE counts as 0 there, and not in B2=0.
    else if (isCell(one) && !isIn)
      facts.push({
        cell: same.get(one),
        takes: { but: 0 },
        isTrue: isSo,
        isBare: true,
      });
    else if (one.type === 'yesno' && one.value && !isSo) facts.push(ALWAYS);
    else {
      const values = valuesOf(one, same, true);
      if (values) facts.push({ ...values, isTrue: isSo });
    }
  }
  return facts;
}
// null, 'taken' when an earlier condition has all of its values, or 'apart' when it can't
// be true together with one around it.
function whyNeverTrue(condition, facts, same) {
  if (facts.includes(ALWAYS)) return 'taken';
  const own = valuesOf(condition, same);
  if (!own) return null;
  const known = facts.filter(
    ({ cell, isBare }) => cell === own.cell && !isBare,
  );
  if (known.some((one) => !one.isTrue && isWithin(own.takes, one.takes)))
    return 'taken';
  return known.some((one) => one.isTrue && areApart(own.takes, one.takes))
    ? 'apart'
    : null;
}
const ZERO = { low: 0, high: 0, hasLow: true, hasHigh: true };
// Whether a condition around it says that a cell isn't 0.
const isNeverZero = (cell, facts) =>
  facts.some(
    (one) =>
      one.cell === cell &&
      (one.isTrue ? areApart(ZERO, one.takes) : isWithin(ZERO, one.takes)),
  );

// The words that a condition keeps from being 0, or tests in a way that leaves that open.
// =IF(B2>0,"",A2/B2) tests B2, and divides by it just when it can be 0.
function testedIn(condition, isTrue, same) {
  const facts = factsOf(condition, isTrue, same);
  const words = insideOut(condition).map((one) => same.get(one));
  const open = new Set();
  // The parts of AND and OR.
  const asked = new Set();
  const left = [bare(condition)];
  while (left.length > 0) {
    const one = left.pop();
    if (isCall(one, 'AND', 'OR')) {
      // OR(B2>0,B2<0) is only true when B2 isn't 0: every part of it says so.
      const cells = one.parts.map((part) => {
        const own = valuesOf(bare(part), same, true)?.cell;
        return own !== undefined &&
          isNeverZero(own, factsOf(part, isTrue, same))
          ? own
          : null;
      });
      if (cells[0] != null && cells.every((cell) => cell === cells[0]))
        continue;
      left.push(...one.parts.map(bare));
      for (const part of one.parts) asked.add(bare(part));
    }
    if (isCall(one, 'NOT')) left.push(...one.parts.map(bare));
    const cell =
      isCell(one) && !asked.has(one)
        ? same.get(one)
        : valuesOf(one, same, true)?.cell;
    if (cell !== undefined && !isNeverZero(cell, facts)) open.add(cell);
  }
  return words.filter((word) => !open.has(word));
}

// LOOKUP(2,1/(A2:A9<>""),...) and AGGREGATE(14,6,...) skip the errors of a division.
const skipsErrors = ({ name, parts }, index) =>
  (name === 'LOOKUP' && index === 1) ||
  (name === 'AGGREGATE' &&
    index === 2 &&
    typedValue(parts[0]) >= 14 &&
    [2, 3, 6, 7].includes(typedValue(parts[1])));

// The functions that give a list back for a list, so what is in them is still a part of
// the list that a lookup needs.
const PASS_ON =
  /^(?:IF|IFS|IFERROR|IFNA|SWITCH|CHOOSE|EXACT|TRIM|CLEAN|UPPER|LOWER|PROPER|LEFT|RIGHT|MID|LEN|SUBSTITUTE|VALUE|TEXT|SEARCH|FIND|TRANSPOSE|IS(?:NUMBER|TEXT|BLANK|ERROR|NA)|NOT|ABS|ROUND|ROUNDUP|ROUNDDOWN|INT|YEAR|MONTH|DAY)$/;

// Trap 6. A number in quotes, but not a code such as "007".
const isTypedNumber = (node, decimalComma) => {
  const one = bare(node);
  if (one.type !== 'text') return false;
  const value = decimalComma ? one.value.replace(',', '.') : one.value;
  return (
    /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value) &&
    value.replace(/\D/g, '').length <= 15
  );
};
const GIVES_TEXT =
  /^(?:LEFT|RIGHT|MID|TRIM|CLEAN|UPPER|LOWER|PROPER|SUBSTITUTE|REPLACE|CONCAT|CONCATENATE|TEXTJOIN|TEXT|REPT|CHAR|TEXTBEFORE|TEXTAFTER|TEXTSPLIT|REGEXEXTRACT|REGEXREPLACE)$/;
// meant: what the names of LET stand for, by name.
function isText(node, meant) {
  const left = [node];
  const seen = new Set();
  while (left.length > 0) {
    const one = bare(left.pop());
    if (seen.has(one)) continue;
    seen.add(one);
    if (one.type === 'text' || (one.type === 'sign' && one.sign === '&'))
      return true;
    if (one.type === 'name' && one.isOwn)
      left.push(...(meant.get(one.name.toUpperCase()) ?? []));
    if (one.type !== 'call' || one.isOwn) continue;
    if (GIVES_TEXT.test(one.name)) return true;
    if (['IFERROR', 'IFNA'].includes(one.name)) left.push(one.parts[0]);
    if (one.name === 'IF') left.push(...one.parts.slice(1, 3));
    if (one.name === 'LET') left.push(one.parts.at(-1));
  }
  return false;
}
function namesOf(tree) {
  const meant = new Map();
  for (const node of insideOut(tree)) {
    if (!isCall(node, 'LET')) continue;
    for (let index = 0; index + 1 < node.parts.length; index += 2) {
      const name = bare(node.parts[index]).name?.toUpperCase();
      if (name)
        meant.set(name, [...(meant.get(name) ?? []), node.parts[index + 1]]);
    }
  }
  return meant;
}
function answersOf({ name, parts }, meant) {
  const from = (first, step) =>
    parts.filter((_, index) => index >= first && (index - first) % step === 0);
  switch (name) {
    case 'IF':
      return parts.slice(1);
    case 'IFS':
      return from(1, 2);
    case 'SWITCH':
      // The values are compared with the first part, so they are here too.
      return parts.filter(
        (_, index) =>
          index > 0 &&
          (index % 2 === 0 ||
            index === parts.length - 1 ||
            !isText(parts[0], meant)),
      );
    case 'IFERROR':
    case 'IFNA':
      return parts.slice(1);
    case 'XLOOKUP':
      return parts.slice(3, 4);
    default:
      return [];
  }
}

// Trap 10. The cells that are checked for being empty in a condition. TRIM(A2)="" checks
// A2 too, and ISNUMBER of an empty cell is FALSE.
function withInner(node, same) {
  const one = bare(node);
  return isCall(one, 'TRIM', 'CLEAN')
    ? [same.get(one), ...one.parts.map((part) => same.get(part))]
    : [same.get(one)];
}
function emptyChecks(condition, same) {
  const cells = [];
  const left = [bare(condition)];
  while (left.length > 0) {
    const one = left.pop();
    if (isCall(one, 'AND', 'OR', 'NOT')) left.push(...one.parts.map(bare));
    else if (isCall(one, 'ISBLANK', 'LEN', 'ISNUMBER'))
      cells.push(...one.parts.flatMap((part) => withInner(part, same)));
    else if (isCompare(one)) {
      const sides = [bare(one.left), bare(one.right)];
      if (sides.some((side) => typedValue(side) === ''))
        cells.push(...sides.flatMap((side) => withInner(side, same)));
      // LEN(A2)=0 is a check too.
      left.push(...sides.filter((side) => isCall(side, 'LEN')));
    }
  }
  return cells;
}
function zeroCell(node) {
  if (!isCompare(node)) return null;
  const sides = [bare(node.left), bare(node.right)];
  const isTurned = isCell(sides[1]);
  const [cell, other] = isTurned ? sides.toReversed() : sides;
  const sign = (isTurned && TURNED[node.sign]) || node.sign;
  const isOne =
    cell.type !== 'name' &&
    isCell(cell) &&
    other.type === 'number' &&
    other.value === 0 &&
    ['=', '<', '<=', '>='].includes(sign);
  return isOne ? cell : null;
}
// Whether a part can be 0: a typed 0, or anything that isn't only typed.
const canBeZero = (node) => {
  const value = typedValue(node);
  if (value !== undefined) return value === 0;
  return insideOut(node).some(({ type }) =>
    ['ref', 'table', 'name', 'call', 'apply'].includes(type),
  );
};
// isKept: whether something keeps a part from being 0. B2*C2 isn't 0 when both aren't.
function isKeptFromZero(divisor, isKept) {
  const left = [divisor];
  while (left.length > 0) {
    const one = bare(left.pop());
    if (isKept(one) || !canBeZero(one)) continue;
    if (one.type !== 'sign' || one.sign !== '*') return false;
    left.push(one.left, one.right);
  }
  return true;
}
const divisorOf = (node) => {
  if (node.type === 'sign' && node.sign === '/') return bare(node.right);
  return isCall(node, 'MOD') && node.parts[1] ? bare(node.parts[1]) : null;
};

// Trap 11. The parts that a function looks for with * and ?.
function lookedFor({ name, parts }, program) {
  const isExact = (index) => parts[index] && !typedValue(parts[index]);
  const typed = (index) =>
    parts[index] && typedValue(parts[index]) !== undefined;
  switch (name) {
    case 'VLOOKUP':
    case 'HLOOKUP':
      return typed(3) && isExact(3) ? [parts[0]] : [];
    case 'MATCH':
      return typed(2) && isExact(2) ? [parts[0]] : [];
    case 'XLOOKUP':
      return parts[4] && typedValue(parts[4]) === 2 ? [parts[0]] : [];
    case 'XMATCH':
      return parts[2] && typedValue(parts[2]) === 2 ? [parts[0]] : [];
    case 'COUNTIF':
    case 'SUMIF':
    case 'AVERAGEIF':
      return parts.slice(1, 2);
    case 'COUNTIFS':
      return parts.filter((_, index) => index % 2 === 1);
    case 'SUMIFS':
    case 'AVERAGEIFS':
    case 'MINIFS':
    case 'MAXIFS':
      return parts.filter((_, index) => index > 0 && index % 2 === 0);
    case 'SEARCH':
      return program === 'excel' ? parts.slice(0, 1) : [];
    default:
      return [];
  }
}
function textsWithSigns(part) {
  const found = [];
  const left = [bare(part)];
  while (left.length > 0) {
    const one = left.pop();
    if (one.type === 'sign' && one.sign === '&')
      left.push(bare(one.right), bare(one.left));
    // "~*" has lost its meaning, and "~"&A1 takes it away from what is in the cell.
    else if (
      one.type === 'text' &&
      /[*?~]/.test(one.value.replace(/~[*?~]/g, '').replace(/~$/, ''))
    )
      found.push(one);
  }
  return found;
}

const isMissing = (node, { program, version }) => {
  if (node.type === 'call') {
    if (node.isOwn || !known(node.name)) return false;
    return (
      !isIn(node.name, program, version) ||
      !fits(node.name, node.parts.length, program)
    );
  }
  if (node.type === 'table') return node.thisRow && program === 'sheets';
  if (node.type !== 'ref') return false;
  // Cells from several sheets at once, as in North:West!D8.
  if (/:/.test(node.sheet ?? '') && !node.file) return program === 'sheets';
  if (node.isTrimmed) return program === 'sheets' || version !== '365';
  if (node.kind === 'open') return program === 'excel';
  return (
    node.kind === 'spill' &&
    (program === 'sheets' || ['2016', '2019'].includes(version))
  );
};

// Goes through the formula from the outside in, and gives each find(id, node, reason).
// 'safe' is no trap: a part that is divided by, and can't be 0 there. same: see
// numberSame, by cell.
function walk(tree, same, options, find) {
  const { program, copied, decimalComma } = options;
  const meant = namesOf(tree);
  // isGuarded: an error in it doesn't show. tested: the words in the conditions around
  // it. checked: cells that are checked for being empty. facts: what is known there.
  // needsList: it is in a function that needs the whole list.
  const start = {
    isGuarded: false,
    tested: [],
    checked: [],
    facts: [],
    needsList: false,
  };
  const left = [[tree, start]];
  while (left.length > 0) {
    const [node, about] = left.pop();
    const go = (part, more) => left.push([part, { ...about, ...more }]);

    if (isMissing(node, options)) find('missing', node);
    if (about.needsList && moves(node, copied, program)) find('moves', node);
    const divisor = divisorOf(node);
    const isNever = (one) => isNeverZero(same.get(one), about.facts);
    const isTested = (one) => about.tested.includes(same.get(one));
    if (divisor && canBeZero(divisor) && isKeptFromZero(divisor, isNever))
      find('safe', divisor);
    if (divisor && !about.isGuarded && !isKeptFromZero(divisor, isTested))
      find('zero', divisor);
    if (isCompare(node)) {
      const sides = [node.left, node.right];
      sides.forEach((side, index) => {
        if (
          isTypedNumber(side, decimalComma) &&
          !isText(sides[1 - index], meant)
        )
          find('quotes', bare(side));
      });
      const cell = zeroCell(node);
      if (cell && !about.checked.includes(same.get(cell))) find('empty', node);
    }

    if (node.type !== 'call' || node.isOwn) {
      const more = node.type === 'apply' ? { needsList: false } : {};
      for (const part of inside(node)) go(part, more);
      continue;
    }
    const { name, parts } = node;
    if (!known(name)) find('unknown', node);
    if (isNear(node)) find('near', node);
    if (
      ['VLOOKUP', 'HLOOKUP'].includes(name) &&
      parts[2] &&
      bare(parts[2]).type !== 'empty' &&
      typeof typedValue(parts[2]) === 'number'
    )
      find('column', node);
    if (name === 'IFERROR' && hidesMuch(parts[0])) find('hides', node);
    if (
      ['TODAY', 'NOW', 'RAND', 'RANDBETWEEN'].includes(name) ||
      (program === 'excel' && ['OFFSET', 'INDIRECT'].includes(name))
    )
      find('always', node);
    for (const part of answersOf(node, meant)) {
      if (isTypedNumber(part, decimalComma)) find('quotes', bare(part));
    }
    for (const part of lookedFor(node, program)) {
      for (const text of textsWithSigns(part)) find('signs', text);
    }

    const needsList =
      NEED_LIST.test(name) || (about.needsList && PASS_ON.test(name));
    if (name === 'IF' && parts.length > 1) {
      const [condition, ...answers] = parts;
      const never = whyNeverTrue(condition, about.facts, same);
      if (never) find('never', bare(condition), never);
      // =IF(B2=0,"",A2/B2) keeps the 0 out of a division.
      const divisors = answers
        .flatMap(insideOut)
        .map(divisorOf)
        .filter(Boolean)
        .map((one) => same.get(one));
      go(condition, { needsList, checked: [...about.checked, ...divisors] });
      const more = {
        needsList,
        checked: [...about.checked, ...emptyChecks(condition, same)],
      };
      answers.forEach((answer, index) =>
        go(answer, {
          ...more,
          tested: [...about.tested, ...testedIn(condition, index === 0, same)],
          facts: [...about.facts, ...factsOf(condition, index === 0, same)],
        }),
      );
      continue;
    }
    if (name === 'IFS') {
      let { tested, checked, facts } = about;
      for (let index = 0; index < parts.length; index += 2) {
        const [condition, answer] = [parts[index], parts[index + 1]];
        const never = whyNeverTrue(condition, facts, same);
        if (never) find('never', bare(condition), never);
        const divisors = parts
          .slice(index + 1)
          .flatMap(insideOut)
          .map(divisorOf)
          .filter(Boolean)
          .map((one) => same.get(one));
        go(condition, {
          needsList,
          tested,
          facts,
          checked: [...checked, ...divisors],
        });
        checked = [...checked, ...emptyChecks(condition, same)];
        if (answer)
          go(answer, {
            needsList,
            tested: [...tested, ...testedIn(condition, true, same)],
            checked,
            facts: [...facts, ...factsOf(condition, true, same)],
          });
        tested = [...tested, ...testedIn(condition, false, same)];
        facts = [...facts, ...factsOf(condition, false, same)];
      }
      continue;
    }
    const more = { needsList };
    if (['AND', 'OR'].includes(name))
      more.checked = [...about.checked, ...emptyChecks(node, same)];
    parts.forEach((part, index) =>
      go(part, {
        ...more,
        isGuarded:
          about.isGuarded ||
          skipsErrors(node, index) ||
          (index === 0 && ['IFERROR', 'ISERROR'].includes(name)),
      }),
    );
  }
}

// What a finding is called in a sentence and on a button: the function, or its words.
const MOST_CALLED = 28;
function calledOf(node, part) {
  const words = node.type === 'call' ? node.name : part;
  return words.length > MOST_CALLED
    ? `${cutText(words, MOST_CALLED - 3)}...`
    : words;
}

const OTHER_PARTS = {
  why: 'It has too many or too few parts for this program, so it gives an error there.',
  check: 'Look up which parts it takes there.',
};
const TURNED_AWAY = {
  why: "It can't be true together with the condition around it, so this answer never shows.",
  check: 'Is one of the two numbers wrong, or is a sign the wrong way around?',
};
const IN_HALVES = {
  name: 'The list has to be in order',
  why: "It searches in halves. When the list isn't in order, it can miss a value that is there.",
  check:
    'Is the list in that order, and will it stay so? If not, leave out the last part.',
};
const ALWAYS_THERE = {
  OFFSET: {
    why: 'Excel works it out again at every change in the file, also when nothing that it uses has changed. Many of them make a file slow.',
    check: "Can INDEX give the same range? That one doesn't do this.",
  },
  INDIRECT: {
    why: "Excel works it out again at every change in the file. Many of them make a file slow. It also doesn't follow when a cell or a sheet gets another place or name.",
    check: 'Can the formula name the cell or the sheet itself?',
  },
};
const OTHER_ZERO =
  'When it comes to 0, this gives #DIV/0!. An empty cell counts as 0.';
const OWN_ROW = {
  why: 'Only Excel can take the own row of a table, with @. Google Sheets gives an error.',
  check: 'Write the cell itself, such as B2.',
};
// Why a function isn't there.
function notThere(name, program, version) {
  const { excel } = known(name);
  if (program === 'sheets' || excel === null) {
    const [here, there] = ['Google Sheets', 'Excel'];
    const isSheets = program === 'sheets';
    return {
      why: `Only ${isSheets ? there : here} has it, so ${isSheets ? here : there} gives #NAME?.`,
      check: `Is this formula from ${isSheets ? there : here}? Then choose that under "For". Otherwise, choose another function.`,
    };
  }
  return {
    why: `It ${excel === '365' ? 'is only in Microsoft 365' : `came with Excel ${excel}`}, so Excel ${version} gives #NAME?. A file that was made in a newer version shows its last answer until it is calculated again.`,
  };
}
const OTHER_FORM = {
  why: "Your program can't read this way of writing cells, so it gives an error there.",
  check: 'Write the cells in the way of your program.',
};
// XLOOKUP and XMATCH with match mode 1 or -1. They don't need a list that is in order,
// unless they search in halves.
function nearInX({ name, parts }) {
  const { match, search } = MODES[name];
  const way = typedValue(parts[match]) === 1 ? 'larger' : 'smaller';
  const isInHalves = Math.abs(typedValue(parts[search] ?? parts[0])) === 2;
  return {
    why: `When there is no exact match, it takes the next ${way} value, without an error.${isInHalves && parts[search] ? ' It also searches in halves, so the list has to be in order.' : ''}`,
    check:
      'Is that what you want? If not, put 0 there, for only an exact match.',
  };
}

const WITHOUT_XLOOKUP =
  'Use INDEX with MATCH. Or check it each time a column is added.';
const IN_SHEETS =
  'Use INDEX with MATCH, or XLOOKUP. Or check it each time a column is added.';
// What to do about a typed column number, when that of the table doesn't fit.
function inPlaceOfNumber(program, version) {
  if (program === 'sheets') return IN_SHEETS;
  return ['2016', '2019'].includes(version) ? WITHOUT_XLOOKUP : null;
}
// The others: only what is about this function.
function nearIn({ name, parts }) {
  if (
    name === 'LOOKUP' &&
    parts[1] &&
    bare(parts[1]).sign === '/' &&
    typeof typedValue(bare(parts[1]).left) === 'number' &&
    typeof typedValue(parts[0]) === 'number'
  )
    return {
      why: 'This is a known way to get the last one that fits: LOOKUP skips the errors of the division. It only works when the first part is larger than every answer of the second one.',
      check: 'Is it, as 2 is larger than 1/TRUE? Then say why it is fine.',
    };
  const isDown =
    name === 'MATCH' &&
    typedValue(parts[2] ?? parts[0]) === -1 &&
    Boolean(parts[2]);
  const [near, way] = isDown ? ['larger', 'down'] : ['smaller', 'up'];
  const what =
    { VLOOKUP: 'the row with ', HLOOKUP: 'the column with ' }[name] ?? '';
  const list = `the list has to go ${way}`;
  return {
    why: `When there is no exact match, it takes ${what}the nearest ${near} value, without an error. It only gives #N/A when there is none. When the list doesn't go ${way}, it can also miss a value that is there.`,
    check:
      name === 'LOOKUP'
        ? `LOOKUP always does this. For an exact match, use INDEX with MATCH and 0. For a step, such as a tax band, ${list}.`
        : `Put ${name === 'MATCH' ? '0' : 'FALSE'} at the end, unless you look up a step, such as a tax band. Then ${list}.`,
  };
}

// The words of a finding, for the cases where those of the table don't fit.
function wordsOf(trap, node, { program, version }, reason) {
  const other = trap.id === 'column' && inPlaceOfNumber(program, version);
  if (trap.id === 'column' && node.name === 'HLOOKUP')
    return {
      ...trap,
      ...ROW_WORDS,
      ...(other && { check: other.replace('column', 'row') }),
    };
  if (
    trap.id === 'moves' &&
    node.kind === 'range' &&
    node.start.row === node.end.row &&
    movesRight(node, program)
  )
    return { ...trap, why: ONE_ROW };
  if (trap.id === 'moves' && !movesRight(node, program))
    return { ...trap, why: ONLY_DOWN };
  if (trap.id === 'moves' && !movesDown(node))
    return { ...trap, why: ONLY_RIGHT };
  if (trap.id === 'near' && isNearMatch(node))
    return {
      ...trap,
      ...(/^X/.test(node.name) ? nearInX(node) : nearIn(node)),
    };
  if (other) return { ...trap, check: other };
  if (trap.id === 'never' && reason === 'apart')
    return { ...trap, ...TURNED_AWAY };
  if (trap.id === 'near' && !isNearMatch(node))
    return {
      ...trap,
      ...IN_HALVES,
      ask: (what) => `${what} only works on a list that is in order.`,
    };
  if (trap.id === 'always') return { ...trap, ...ALWAYS_THERE[node.name] };
  if (trap.id === 'zero' && !['ref', 'table', 'name'].includes(node.type))
    return { ...trap, why: OTHER_ZERO };
  if (trap.id !== 'missing') return trap;
  if (node.type === 'table') return { ...trap, ...OWN_ROW };
  if (node.type !== 'call') return { ...trap, ...OTHER_FORM };
  return {
    ...trap,
    ...(isIn(node.name, program, version)
      ? OTHER_PARTS
      : notThere(node.name, program, version)),
  };
}

// The range with every $ it needs.
function fixed(part) {
  const at = part.lastIndexOf('!') + 1;
  const cells = part
    .slice(at)
    .split(':')
    .map((side) =>
      side
        .replaceAll('$', '')
        .replace(/[a-z]+/i, '$$$&')
        .replace(/\d+/, '$$$&'),
    )
    .join(':');
  return part.slice(0, at) + cells;
}

// The example of a check, for a formula with ";" between its parts.
const withSemicolons = (words) =>
  words.replace(/IF\([^)]*\)/g, (example) => example.replaceAll(',', ';'));

// What the explanation needs of this: the places of the conditions that are never true,
// and of what is divided by and can't be 0 there.
export const knownPlaces = remember((text, options) => {
  const { program = 'excel', version = '365' } = options;
  const { problem, tree, decimalComma } = readFormula(text, { program });
  const places = { never: new Set(), safe: new Set() };
  if (problem) return places;
  const about = { program, version, copied: '', decimalComma };
  walk(tree, numberSame(tree, text, { byCell: true }), about, (id, node) => {
    places[id]?.add(node.from);
  });
  return places;
});

function find(text, options) {
  const { program = 'excel', version = '365', copied = '' } = options;
  const { problem, tree, decimalComma } = readFormula(text, { program });
  if (problem) return [];
  const same = numberSame(tree, text);
  const found = new Map();
  const byCell = numberSame(tree, text, { byCell: true });
  const about = { program, version, copied, decimalComma };
  walk(tree, byCell, about, (id, node, reason) => {
    if (id === 'safe') return;
    const { from, to } = node;
    const key = `${id} ${same.get(node)}`;
    // The same words count once, with the first place.
    if (found.has(key) && found.get(key).from <= from) return;
    const trap = TRAPS[ORDER[id]];
    const part = text.slice(from, to);
    const words = wordsOf(trap, node, about, reason);
    const called = calledOf(node, part);
    const like = id === 'unknown' ? likelyMeant(node.name) : [];
    found.set(key, {
      id,
      name: id === 'unknown' ? `The tool doesn't know ${called}` : words.name,
      from,
      to,
      part,
      called,
      why: words.why,
      check:
        like.length > 0
          ? `${words.check} Did you mean ${like.join(' or ')}?`
          : id === 'moves' && node.type === 'ref'
            ? words.check.replace('$A$2:$B$50', () => fixed(part))
            : decimalComma
              ? withSemicolons(words.check)
              : words.check,
      ask: words.ask(called),
    });
  });
  return [...found.values()].toSorted(
    (one, two) => one.from - two.from || ORDER[one.id] - ORDER[two.id],
  );
}
export const findTraps = remember(find);

// The first range that would move if the formula was copied, for the question whether
// it will be. null when nothing would.
export function movesIfCopied(text, options) {
  const first = findTraps(text, { ...options, copied: 'both' }).find(
    ({ id }) => id === 'moves',
  );
  return first ? { from: first.from, to: first.to, part: first.part } : null;
}

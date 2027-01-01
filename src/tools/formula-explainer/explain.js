// Says what a formula does, from the inside out. Rules R10 and R11 in
// specs/formula-explainer.md. The words of each function are in
// src/lib/formula/words.js. Nothing is calculated.
import { fits, known, likelyMeant } from '../../lib/formula/functions.js';
import { inside, readFormula } from '../../lib/formula/read.js';
import { WORDS } from '../../lib/formula/words.js';
import { cutText } from '../../lib/cutText.js';
import {
  bare,
  insideOut,
  numberSame,
  remember,
  typedValue,
} from '../../lib/formula/tree.js';
import { knownPlaces } from './traps.js';

const LONGEST = 60;
const DOESNT_KNOW =
  "the tool doesn't know this function, so it can't say what this part does.";

const and = (all) =>
  all.length < 2
    ? all.join('')
    : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`;

// A text or a range in a step, on one line and at most 60 characters.
function short(words) {
  const line = words.replace(/[\s\u00a0]+/g, ' ').trim();
  if (line.length <= LONGEST) return line;
  return line.startsWith('"')
    ? `${cutText(line, LONGEST - 3)}..."`
    : `${cutText(line, LONGEST)}...`;
}

// Words of the formula itself can have a point in them, as in 'No. Items'!B2. It is
// another sign until the sentences are done, so that it doesn't end one.
const POINTS = '.!?';
const HIDDEN = '\ue000\ue001\ue002';
const hide = (words) =>
  words.replace(/[.!?]/g, (sign) => HIDDEN[POINTS.indexOf(sign)]);
const unhide = (words) =>
  words.replace(/[\ue000-\ue002]/g, (sign) => POINTS[HIDDEN.indexOf(sign)]);
const quoted = (words) => hide(short(`"${words.replaceAll('"', '""')}"`));

const COMPARES = {
  '=': 'is',
  '<>': "isn't",
  '<': 'is less than',
  '>': 'is more than',
  '<=': 'is at most',
  '>=': 'is at least',
};
// Signs that make a range of ranges. They are no step.
const RANGES = [':', ' ', ','];
const GIVES_YES = /^(?:AND|OR|NOT|XOR|EXACT|IS[A-Z]+|REGEXMATCH)$/;

// Whether it gives TRUE or FALSE, and no number.
const isYesNo = (node) => {
  const one = bare(node);
  return (
    one.type === 'yesno' ||
    (one.type === 'sign' && one.sign in COMPARES) ||
    (one.type === 'call' && !one.isOwn && GIVES_YES.test(one.name))
  );
};
// Cells from several sheets at once, as in North:West!D8.
const isSheets = (node) => {
  const one = bare(node);
  return one.type === 'ref' && /:/.test(one.sheet ?? '') && !one.file;
};

const isRange = (node) =>
  ['range', 'rows', 'columns', 'open'].includes(bare(node).kind);
// The cells that + - * / ^ and % take as they are, and not only compare. A calculation
// with a name can have them too, but nobody can see that.
function ownCells(node) {
  const one = bare(node);
  if (isRange(one) || one.type === 'table' || one.kind === 'spill')
    return [one];
  if (one.type === 'sign' && /^[-+*/^]$/.test(one.sign))
    return [...ownCells(one.left), ...ownCells(one.right)];
  return ['before', 'percent'].includes(one.type) ? ownCells(one.of) : [];
}

// AND, SUM and the like make one value out of whole ranges.
const MAKES_ONE =
  /^(?:AND|OR|XOR|SUM|SUMPRODUCT|COUNT|COUNTA|AVERAGE|MEDIAN|MIN|MAX|PRODUCT)$/;
// The name of what makes one value of the ranges in a part, null when it is one value
// without that, and undefined when it can be more than one.
// The parts of these that ask something. With one value there, they give one answer.
const ASKS = {
  MATCH: [0],
  XMATCH: [0],
  VLOOKUP: [0, 2],
  HLOOKUP: [0, 2],
  COUNTIF: [1],
  SUMIF: [1],
  AVERAGEIF: [1],
  LARGE: [1],
  SMALL: [1],
};
// Whether it gives an answer for each row: it is calculated for each, or it looks up each.
function isForEach(node, info) {
  const one = bare(node);
  if (info(one).isEach || isRange(one)) return true;
  if (['before', 'percent'].includes(one.type)) return isForEach(one.of, info);
  if (one.type === 'sign')
    return [one.left, one.right].some((side) => isForEach(side, info));
  if (one.type !== 'call' || one.isOwn) return false;
  const asks = { ...ASKS, LOOKUP: [0], XLOOKUP: [0] }[one.name];
  if (asks)
    return asks.some(
      (at) =>
        one.parts[at] && oneValueOf(one.parts[at], info, true) === undefined,
    );
  return isEachCall(one) && one.parts.some((part) => isForEach(part, info));
}
// isAlways: also SUM(FILTER(...)), where the range isn't right in it.
const MAKES_TEXT = /^(?:TEXTJOIN|JOIN|COUNTUNIQUE|COUNTBLANK|ROWS|COLUMNS)$/;
function oneValueOf(node, info, isAlways = false) {
  const one = bare(node);
  if (typedValue(one) !== undefined || one.kind === 'cell') return null;
  if (info(one).isEach) return undefined;
  if (one.type === 'sign' && !RANGES.includes(one.sign)) {
    const sides = [one.left, one.right].map((side) =>
      oneValueOf(side, info, isAlways),
    );
    return sides.includes(undefined) ? undefined : (sides[0] ?? sides[1]);
  }
  if (isAlways && ['before', 'percent'].includes(one.type))
    return oneValueOf(one.of, info, isAlways);
  if (one.type !== 'call' || one.isOwn) return undefined;
  if (isAlways && one.name in ASKS)
    return ASKS[one.name].every(
      (at) =>
        !one.parts[at] ||
        oneValueOf(one.parts[at], info, isAlways) !== undefined,
    )
      ? one.name
      : undefined;
  const hasMany = (part) => info(part).isEach || isRange(part);
  if (isAlways && (MAKES_ONE.test(one.name) || MAKES_TEXT.test(one.name)))
    return one.name;
  if (MAKES_ONE.test(one.name) && one.parts.some(hasMany)) return one.name;
  if (one.name === 'LOOKUP')
    return oneValueOf(one.parts[0], info, isAlways) === undefined
      ? undefined
      : one.name;
  if (!isEachCall(one)) return undefined;
  const parts = one.parts.map((part) => oneValueOf(part, info, isAlways));
  return parts.includes(undefined) ? undefined : (parts.find(Boolean) ?? null);
}

// These work on one value, so with a range they give an answer for each cell.
const EACH =
  /^(?:IF|IFERROR|IFNA|LEN|UPPER|LOWER|PROPER|TRIM|CLEAN|LEFT|RIGHT|MID|VALUE|TEXT|FIND|SEARCH|SUBSTITUTE|EXACT|YEAR|MONTH|DAY|HOUR|MINUTE|WEEKDAY|DATEVALUE|ABS|ROUND|ROUNDUP|ROUNDDOWN|INT|MOD|SQRT|NOT|IS(?:NUMBER|TEXT|BLANK|ERROR|NA))$/;
const isEachCall = (node) =>
  node.type === 'call' && !node.isOwn && EACH.test(node.name);
// In these, a calculation with whole ranges works by itself, also in an older Excel. In
// IF it doesn't, whatever IF is in.
const ARRAYS = {
  excel: /^(?:SUMPRODUCT|LOOKUP|AGGREGATE|INDEX|MMULT|FREQUENCY)$/,
  sheets:
    /^(?:ARRAYFORMULA|SUMPRODUCT|LOOKUP|FILTER|SORT|SORTN|INDEX|MMULT|FREQUENCY|MAP|REDUCE|SCAN|BYROW|BYCOL|MAKEARRAY)$/,
};
const NEEDS_ARRAY = {
  excel:
    ' The calculation with whole ranges in it needs Ctrl+Shift+Enter in Excel 2019 and 2016. With only Enter it takes one cell of each range, or gives #VALUE!.',
  sheets:
    ' The calculation with whole ranges in it needs ARRAYFORMULA around it in Google Sheets. Without that it can take one cell of each range, or give an error.',
};

// Google Sheets works with one answer of these, where Excel takes all of them.
const FILLS = /^(?:FILTER|SORT|UNIQUE|SEQUENCE|TRANSPOSE)$/;
const ONE_ANSWER = (name) =>
  ` The calculation with the answers of ${name} in it needs ARRAYFORMULA around it in Google Sheets. Without that, only the first answer counts.`;

const isMinus = (node) => node.type === 'before' && node.sign === '-';

// Steps with a number of their own. parent: what it is in.
function isStep(node, parent) {
  if (node.type === 'call' || node.type === 'apply') return true;
  if (node.type === 'percent') return true;
  if (node.type === 'sign') return !RANGES.includes(node.sign);
  if (!isMinus(node)) return false;
  // Two in a row are one step.
  if (parent && isMinus(parent)) return false;
  // "-1" is a number. Only before "^" it matters that the minus goes first.
  return typedValue(node) === undefined || parent?.sign === '^';
}

// The cells where two ranges cross.
function sizeOfShared(one, other) {
  if (one.kind !== 'range' || other.kind !== 'range') return 'many';
  const across = (way) => {
    const [a, b, c, d] = [one.start, one.end, other.start, other.end].map(
      (cell) => cell[way],
    );
    return (
      Math.min(Math.max(a, b), Math.max(c, d)) -
      Math.max(Math.min(a, b), Math.min(c, d)) +
      1
    );
  };
  const size = { rows: across('row'), columns: across('column') };
  return size.rows === 1 && size.columns === 1
    ? null
    : size.rows < 1 || size.columns < 1
      ? null
      : size;
}

// How many cells an answer fills: { rows, columns }, "many", or null for one.
function sizeOf(node, sizes) {
  if (node.type === 'ref') {
    const { kind, start, end } = node;
    if (kind === 'cell') return null;
    if (kind !== 'range') return 'many';
    return {
      rows: Math.abs(end.row - start.row) + 1,
      columns: Math.abs(end.column - start.column) + 1,
    };
  }
  if (node.type === 'table') {
    // The total of one column is one cell, and so is its heading.
    const isOne =
      node.columns.length === 1 &&
      node.items.length === 1 &&
      /^#(?:totals|headers)$/i.test(node.items[0]);
    return node.thisRow || isOne ? null : 'many';
  }
  if (node.type === 'before' && node.sign === '@') return null;
  if (
    !['sign', 'before', 'percent', 'group', 'array'].includes(node.type) &&
    !isEachCall(node)
  )
    return null;
  const inner = inside(node)
    .map((one) => sizes.get(one))
    .filter(Boolean);
  if (inner.length === 0) return null;
  if (node.sign === ' ') return sizeOfShared(bare(node.left), bare(node.right));
  if (inner.includes('many') || RANGES.includes(node.sign)) return 'many';
  return {
    rows: Math.max(...inner.map(({ rows }) => rows)),
    columns: Math.max(...inner.map(({ columns }) => columns)),
  };
}

function sayFills(size, inSheets) {
  const count = size === 'many' ? null : size.rows * size.columns;
  if (count === 1) return '';
  if (inSheets)
    return ` In Google Sheets it needs ARRAYFORMULA to give ${count ? `all ${count} answers` : 'every answer'}.`;
  return ` In Excel 2021 or newer it fills ${count ? `${count} cells` : 'a cell for each answer'}. In Excel 2019 and 2016 it gives one, unless it is entered with Ctrl+Shift+Enter. In Google Sheets it needs ARRAYFORMULA.`;
}

// "more than 5" in a condition of SUMIF and the like.
function sayFits(node, info) {
  const one = bare(node);
  const words = info(node).words;
  if (one.type === 'empty') return 'is 0';
  if (one.type === 'number' || one.type === 'yesno') return `is ${words}`;
  if (one.type === 'sign' && one.sign === '&') {
    const sign = COMPARES[typedValue(one.left)];
    return sign
      ? `${sign} ${info(one.right).words}${info(node).nr ? ` (step ${info(node).nr})` : ''}`
      : `fits ${words}`;
  }
  if (one.type !== 'text') return `fits ${words}`;
  const [, sign = '', rest] = one.value.match(/^(<>|<=|>=|=|<|>)?(.*)$/s);
  if (rest === '') {
    return (
      { '': 'shows nothing', '=': 'is empty', '<>': "isn't empty" }[sign] ??
      `fits ${words}`
    );
  }
  const isNumber = /^[-+]?[\d.,]+%?$/.test(rest);
  // "~*" is the sign "*" itself.
  const bareSigns = rest.replace(/~[*?~]/g, '');
  const signs = [
    bareSigns.includes('*') && '* stands for any text',
    bareSigns.includes('?') && '? stands for any one sign',
    /[*?]/.test(bareSigns) &&
      bareSigns !== rest &&
      'a sign after ~ is that sign itself',
  ].filter(Boolean);
  const shown = signs.length > 0 ? rest : rest.replace(/~([*?~])/g, '$1');
  const value = isNumber ? rest : quoted(shown);
  if (!['', '=', '<>'].includes(sign)) return `${COMPARES[sign]} ${value}`;
  const isOther = sign === '<>';
  if (signs.length === 0) return `${isOther ? "isn't" : 'is'} ${value}`;
  return `${isOther ? "doesn't fit" : 'fits'} ${value} (${and(signs)})`;
}

// "A1 is more than 50".
function sayCompare({ sign, left, right }, info) {
  const isNothing = (node) => typedValue(node) === '';
  const [one, other] = isNothing(left) ? [right, left] : [left, right];
  if (isNothing(other) && sign === '=')
    return `${info(one).words} is empty or shows nothing`;
  if (isNothing(other) && sign === '<>')
    return `${info(one).words} shows something`;
  return `${info(left).words} ${COMPARES[sign]} ${info(right).words}`;
}

// A cell with the number 12 isn't the same as the text "12".
// isSame: it is compared with = or <>, and not with < or >.
function sayNumberText(one, other, words, isSame) {
  const value = typedValue(one);
  if (typeof value !== 'string' || !/^-?\d+([.,]\d+)?$/.test(value)) return '';
  const about = bare(other);
  if (!['ref', 'table', 'name'].includes(about.type)) return '';
  return isSame
    ? ` ${words(one)} is a text, so it is never the same as the number ${Number(value.replace(',', '.'))} in ${words(other)}.`
    : ` ${words(one)} is a text, and a text counts as larger than every number, so every number in ${words(other)} is less than it.`;
}

// Not when a condition around it already says that it isn't 0.
function sayZero(node, words, { isSafe }) {
  if (typedValue(node)) return '';
  if (typedValue(node) === 0) return ' Dividing by 0 gives #DIV/0!.';
  return isSafe(node)
    ? ` ${capital(words)} isn't 0 or empty here, because of the condition around it.`
    : ` It gives #DIV/0! when ${words} is 0 or empty.`;
}

// Ranges such as $B$2:B2, right in this step.
function sayGrows(node, text, info) {
  const grow = inside(node)
    .filter((one) => !info(one).isStep)
    .flatMap(insideOut)
    .filter(
      ({ type, kind, start, end }) =>
        type === 'ref' &&
        kind === 'range' &&
        start.rowFixed &&
        !end.rowFixed &&
        start.row <= end.row,
    );
  if (grow.length === 0) return '';
  const names = [
    ...new Set(grow.map(({ from, to }) => hide(text.slice(from, to)))),
  ];
  const [is, ends, it] =
    names.length > 1
      ? ['start', 'end', 'they take']
      : ['starts', 'ends', 'it takes'];
  const { row } = grow[0].start;
  return ` Copied down, ${and(names)} still ${is} at row ${row} and ${ends} one row lower each time, so ${it} everything from row ${row} up to there.`;
}

// What a sign does, for its step.
function saySign(node, info) {
  const words = (one) => info(one).words;
  if (node.type === 'percent')
    return `divides ${words(node.of)} by 100, because of the %.`;
  if (node.type === 'before') {
    if (isMinus(node.of) && isMinus(bare(node.of.of)))
      return `turns the sign of ${words(node.of.of)} around twice, so it stays the same.`;
    if (isMinus(node.of))
      return `makes a number of ${words(node.of.of)}: TRUE becomes 1, FALSE becomes 0, and a text that looks like a number becomes that number.`;
    return info(node).isBeforePower
      ? `puts the minus in front of ${words(node.of)} first. In a spreadsheet that goes before ^.`
      : `turns the sign of ${words(node.of)} around, so 5 becomes -5.`;
  }
  const { sign, left, right } = node;
  const [one, other] = [words(left), words(right)];
  const each = info(node).isEach ? ', cell by cell' : '';
  if (sign in COMPARES) {
    const isText = [left, right].some((part) =>
      /\p{L}/u.test(String(bare(part).type === 'text' ? typedValue(part) : '')),
    );
    const isSame = ['=', '<>'].includes(sign);
    return `gives TRUE when ${sayCompare(node, info)}, and otherwise FALSE.${isText && isSame ? ' Capital letters make no difference.' : ''}${sayNumberText(left, right, words, isSame) || sayNumberText(right, left, words, isSame)}`;
  }
  switch (sign) {
    case '+':
      return `adds ${one} and ${other}${each}.${isYesNo(left) && isYesNo(right) ? ' TRUE counts as 1, so the answer is more than 0 when at least one of the two is true, and 2 when both are.' : ''}`;
    case '-':
      return `takes ${other} away from ${one}${each}.`;
    case '*':
      return `multiplies ${one} by ${other}${each}.${isYesNo(left) && isYesNo(right) ? ' TRUE counts as 1, so the answer is only 1 when both are true.' : ''}`;
    case '/':
      return `divides ${one} by ${other}${each}.${sayZero(right, other, info(node))}`;
    case '^':
      return `raises ${one} to the power ${other}.`;
    default:
      return `joins ${one} and ${other} into one text${each}.`;
  }
}

// The words of something that is no step.
function sayPlain(node, text, info) {
  const own = hide(short(text.slice(node.from, node.to)));
  const words = (one) => info(one).words;
  switch (node.type) {
    case 'empty':
      return 'nothing';
    case 'table':
      return node.thisRow && node.columns.length === 1
        ? `${own} (the ${node.columns[0]} of its own row${node.table ? ` in ${node.table}` : ''})`
        : own;
    case 'ref':
      if (/:/.test(node.sheet ?? '') && !node.file) {
        const [first, last] = node.sheet.split(':');
        const cells = text.slice(node.from, node.to).split('!').at(-1);
        return `${cells} of every sheet from ${hide(first)} up to and including ${hide(last)}`;
      }
      return node.kind === 'spill'
        ? `${own} (everything that ${own.slice(0, -1)} fills)`
        : own;
    case 'name':
      return node.name;
    case 'before':
      if (node.sign !== '@') return own;
      return `the one cell of ${words(node.of)} in the same row or column`;
    case 'sign':
      if (node.sign === ':')
        return `the range from ${words(node.left)} to ${words(node.right)}`;
      if (node.sign === ' ')
        return `the cells that ${words(node.left)} and ${words(node.right)} share`;
      return `${words(node.left)} and ${words(node.right)}`;
    default:
      return own;
  }
}

// A step as it is written, with earlier steps by their number.
function write(node, text, info, next) {
  const written = (one) => info(one).written;
  const inner = inside(node);
  const name = node.written?.replace(/^(?:_xl\w+\.)+/i, '').toUpperCase();
  const typed = text.slice(node.from, node.to);
  const own =
    node.type === 'call' ? typed.replace(/^[^(\s]+/, () => name) : typed;
  if (!inner.some((one) => info(one).hasSteps)) {
    const isLong = inner.some(({ from, to }) => to - from > LONGEST);
    if (!isLong || inner.length === 0) {
      return info(node).isStep
        ? own.replace(/\s*\n\s*/g, ' ').trim()
        : short(own);
    }
  }
  switch (node.type) {
    case 'call':
      return `${name}(${inner.map(written).join(`${next} `)})`;
    case 'apply':
      return `${written(node.what)}(${node.parts.map(written).join(`${next} `)})`;
    case 'sign':
      return RANGES.includes(node.sign)
        ? `${written(node.left)}${node.sign}${written(node.right)}`
        : `${written(node.left)} ${node.sign} ${written(node.right)}`;
    case 'before':
      return `${node.sign}${written(node.of)}`;
    case 'percent':
      return `${written(node.of)}%`;
    case 'list':
      return short(own);
    default:
      return written(node.of);
  }
}

// One row with more than one column, such as B1:H1.
const isRow = ({ type, kind, start, end }) =>
  type === 'ref' &&
  (kind === 'rows' || (kind === 'range' && start.column !== end.column)) &&
  start.row === end.row;

const isBlock = ({ type, kind, start, end }) =>
  type === 'ref' &&
  ['range', 'columns', 'rows'].includes(kind) &&
  (kind === 'columns' || start.row !== end.row) &&
  (kind === 'rows' || start.column !== end.column);

// What the words of a function can ask about one use of it. See words.js.
function factsOf(node, info, program) {
  const { parts } = node;
  const { length } = parts;
  const other = program === 'excel' ? 'sheets' : 'excel';
  // A formula of the other program is explained as it works there.
  const isOther = !fits(node.name, length, program);
  const x = {
    count: length,
    inSheets: (isOther ? other : program) === 'sheets',
    has: (index) => index < length,
    isEmpty: (index) => parts[index]?.type === 'empty',
    p: (index) => (index < length ? info(parts[index]).words : ''),
    is: (index) => (parts[index] ? typedValue(parts[index]) : undefined),
    fits: (index) => sayFits(parts[index], info),
    when: (index) => {
      const { when } = info(parts[index]);
      return info(parts[index]).isNever(parts[index])
        ? `${when.replace(/\)$/, '')}${when.endsWith(')') ? ', ' : ' ('}which never happens here)`
        : when;
    },
    pairs: (from, to = length, open = false) => {
      const pairs = [];
      for (let index = from; index < to; index += 2) {
        if (open || index + 1 < to) pairs.push([index, index + 1]);
      }
      return pairs;
    },
    // A text that is typed in is no condition.
    listed: (from = 0) =>
      and(
        parts
          .slice(from)
          .filter((one) => typeof typedValue(one) !== 'string')
          .map((one) => info(one).when),
      ),
    texts: (from = 0) =>
      parts
        .slice(from)
        .filter((one) => typeof typedValue(one) === 'string')
        .map((one) => info(one).words),
    isYesNo: (index) => isYesNo(parts[index]),
    // A calculation with a whole range in it, and not the range itself: 'sign', 'IF' or
    // 'IFERROR', or 'call' for another function. null for anything else. IF with one
    // condition gives the range itself, and so do + in front of it and a space.
    each: (index) => {
      const one = bare(parts[index]);
      if (one.type === 'sign' && RANGES.includes(one.sign)) return null;
      if (one.type === 'before' && one.sign !== '-') return null;
      if (!info(one).isEach)
        return one.type === 'sign' &&
          insideOut(one).some(({ type }) => type === 'name')
          ? 'call'
          : null;
      if (['sign', 'before', 'percent'].includes(one.type))
        return ownCells(one).length > 0 ? 'sign' : 'call';
      if (one.type !== 'call') return null;
      if (one.name === 'IF') return info(one.parts[0]).isEach ? 'IF' : null;
      return one.name === 'IFERROR' || one.name === 'IFNA' ? one.name : 'call';
    },
    // The cells in it that are calculated with as they are.
    cellsOf: (index) => [
      ...new Set(ownCells(parts[index]).map((one) => info(one).words)),
    ],
    // { rows, columns } of a range, or nothing for a whole column or a table.
    size: (index) => {
      const one = bare(parts[index]);
      return one.type === 'ref' && one.kind === 'range' ? sizeOf(one) : null;
    },
    isMany: (index) => info(parts[index]).isEach || isRange(parts[index]),
    // What makes one value of the whole ranges in it, such as "AND".
    isOne: (index) => oneValueOf(parts[index], info) || undefined,
    isUnsure: (index) => !isForEach(parts[index], info),
    isSingle: (index) => oneValueOf(parts[index], info, true) || undefined,
    // Whether the values between braces are in one row, in one column, or in both.
    wayOf: (index) => {
      const { rows } = bare(parts[index]);
      if (rows.length === 1) return 'row';
      return rows.every((row) => row.length === 1) ? 'column' : 'both';
    },
    // The texts in it that are typed in, also when they are joined to a cell.
    typed: (index) =>
      insideOut(parts[index])
        .filter(({ type }) => type === 'text')
        .map(({ value }) => value)
        .join(''),
    // How many values are in a list between braces, or 0.
    inList: (index) => {
      const one = bare(parts[index]);
      return one.type === 'list' ? one.rows.flat().length : 0;
    },
    divides: (index) =>
      insideOut(parts[index]).some(({ sign }) => sign === '/'),
    isRow: (index) => isRow(bare(parts[index])),
    hasRow: (index) => insideOut(parts[index]).some(isRow),
    isBlock: (index) => isBlock(bare(parts[index])),
  };
  return x;
}

const NOT_OVER_SHEETS =
  /^(?:SUBTOTAL|AGGREGATE|(?:COUNT|SUM|AVERAGE)IFS?|SUMPRODUCT|VLOOKUP|MATCH|ROUND)$/;
function sayStep(node, info, program) {
  if (node.type === 'apply')
    return `uses ${info(node.what).words} with ${and(node.parts.map((one) => info(one).words))}.`;
  if (node.type !== 'call') return saySign(node, info);
  if (node.isOwn)
    return `gives the answer of ${node.written}, the LAMBDA of this formula, for ${and(node.parts.map((one) => info(one).words)) || 'nothing'}.`;
  if (!known(node.name)) {
    const like = likelyMeant(node.name);
    return `${DOESNT_KNOW}${like.length > 0 ? ` Did you mean ${like.join(' or ')}?` : ''}`;
  }
  if (program === 'sheets' && node.parts.some(isSheets))
    return "gives an error, because Google Sheets can't take cells from several sheets at once.";
  if (NOT_OVER_SHEETS.test(node.name) && node.parts.some(isSheets))
    return `gives an error, because ${node.name} can't take cells from several sheets at once.`;
  const each = info(node)?.isEach
    ? ' It does that for each cell by itself.'
    : '';
  return `${WORDS[node.name](factsOf(node, info, program))}${each}`;
}

// The first sentence. The points in the formula's own words are hidden, see hide.
const firstOf = (says) => says.match(/^.*?[.!?](?=\s+[A-Z]|$)/s)?.[0] ?? says;
const capital = (words) =>
  words.replace(/^\p{Ll}/u, (letter) => letter.toUpperCase());
const sentenceOf = (words) =>
  capital(/[.!?]$/.test(words) ? words : `${words}.`);

// One sentence for the whole formula, about its outermost part.
function sayAll(tree, info, program) {
  const ends = [];
  let node = bare(tree);
  // What IFERROR is around says more than IFERROR does.
  while (node.type === 'call' && /^IF(?:ERROR|NA)$/.test(node.name)) {
    const x = factsOf(node, info, program);
    const none =
      x.has(1) && !x.isEmpty(1) ? x.p(1) : x.inSheets ? 'nothing' : 0;
    ends.unshift(
      `gives ${none} when ${node.name === 'IFNA' ? 'nothing is found (#N/A)' : 'there is an error'}`,
    );
    node = bare(node.parts[0]);
  }
  const start = sayOutermost(node, info, program).replace(/\.$/, '');
  return sentenceOf([start, ...ends].join(', and '));
}

function sayOutermost(node, info, program) {
  const { words, isStep: isOne, says } = info(node);
  if (!isOne) {
    if (['number', 'text', 'yesno', 'error', 'list'].includes(node.type))
      return `gives ${words}`;
    if (node.type === 'name') return `gives what the name ${words} stands for`;
    return `gives what is in ${words}`;
  }
  if (node.type !== 'call') return firstOf(says);
  if (node.isOwn) return firstOf(says);
  if (!known(node.name))
    return `gives the answer of ${node.name}, a function that the tool doesn't know`;
  const x = factsOf(node, info, program);
  // IF with only a text as its condition.
  if (/^gives (?:#|an error, because)/.test(says)) return firstOf(says);
  const empty = x.inSheets ? 'nothing' : '0';
  const answer = (index) => (x.isEmpty(index) ? empty : x.p(index));
  const some = (pairs, say, end) =>
    `gives ${pairs.slice(0, 3).map(say).join(', ')}${pairs.length > 3 ? ', and so on' : `, and ${end}`}`;
  switch (node.name) {
    case 'IF':
      return `gives ${answer(1)} when ${x.when(0)}, and otherwise ${x.has(2) ? answer(2) : 'FALSE'}`;
    case 'IFS': {
      const pairs = x.pairs(0);
      const isLast = x.is(pairs.at(-1)[0]) === true;
      return some(
        isLast && pairs.length > 1 ? pairs.slice(0, -1) : pairs,
        ([when, then]) => `${answer(then)} when ${x.when(when)}`,
        isLast ? `otherwise ${answer(pairs.at(-1)[1])}` : 'otherwise #N/A',
      );
    }
    case 'SWITCH':
      return some(
        x.pairs(1),
        ([value, then]) => `${answer(then)} when ${x.p(0)} is ${x.p(value)}`,
        `otherwise ${x.count % 2 === 0 ? answer(x.count - 1) : '#N/A'}`,
      );
    case 'LET':
      return `gives ${x.p(x.count - 1)}, with names for parts of the formula: ${and(x.pairs(0, x.count - 1).map(([name]) => x.p(name)))}`;
    default:
      return firstOf(says);
  }
}

// Whether it calculates with whole ranges in a place where that doesn't go by itself.
function needsArray(node, sizes, parents, program) {
  const isEach =
    isEachCall(node) ||
    ['percent', 'before'].includes(node.type) ||
    (node.type === 'sign' && !RANGES.includes(node.sign));
  if (!isEach || !sizes.get(node)) return false;
  let isInIf = false;
  let last = node;
  for (let one = node; one; last = one, one = parents.get(one)) {
    if (one.type === 'array') return false;
    if (one.type !== 'call' || one.isOwn) continue;
    // SUMPRODUCT(IF(...)) needs it too, in Excel.
    if (one.name === 'IF') isInIf = program === 'excel';
    // INDEX does it for its list only, and not for the MATCH behind that.
    if (one.name === 'INDEX' && program === 'excel' && one.parts[0] !== last)
      continue;
    if (one !== node && ARRAYS[program].test(one.name)) return isInIf;
  }
  return true;
}

// The function that gives many answers here, or undefined. IFERROR(FILTER(...),"") gives
// all of them, and IF gives all of its two answers.
function giverIn(part) {
  const node = bare(part);
  if (node.type !== 'call' || node.isOwn) return undefined;
  if (FILLS.test(node.name)) return node.name;
  if (!/^IF(?:ERROR|NA)?$/.test(node.name)) return undefined;
  const answers = node.name === 'IF' ? node.parts.slice(1) : node.parts;
  return answers.map(giverIn).find(Boolean);
}

// The function that gives many answers to a calculation which takes one of them, or
// undefined. For Google Sheets.
function takesOneOf(node, parents) {
  const isTaking =
    (isEachCall(node) && !/^IF(?:ERROR|NA)$/.test(node.name)) ||
    isMinus(node) ||
    node.type === 'percent' ||
    (node.type === 'sign' && !RANGES.includes(node.sign));
  if (!isTaking) return undefined;
  // Of IF, only the condition takes one.
  const taken = node.name === 'IF' ? node.parts.slice(0, 1) : inside(node);
  const giver = taken.map(giverIn).find(Boolean);
  if (!giver) return undefined;
  for (let one = parents.get(node); one; one = parents.get(one)) {
    if (one.type === 'array') return undefined;
    if (one.type === 'call' && !one.isOwn && ARRAYS.sheets.test(one.name))
      return undefined;
  }
  return giver;
}

function explainOnce(text, { program = 'excel', version = '365' } = {}) {
  const { problem, tree, note, decimalComma } = readFormula(text, { program });
  if (problem)
    return { problem, note: null, sentence: '', steps: [], unknown: [] };

  const same = numberSame(tree, text);
  const parents = new Map();
  const nodes = insideOut(tree);
  for (const node of nodes) {
    for (const one of inside(node)) parents.set(one, node);
  }
  // Of what it is in, apart from parentheses around it.
  const parentOf = (node) => {
    let one = parents.get(node);
    while (one && bare(one) !== one) one = parents.get(one);
    return one;
  };

  const all = new Map();
  const { never, safe } = knownPlaces(text, { program });
  const isNever = (node) => never.has(bare(node).from);
  // The same division can be there twice, and be safe in one place only.
  const unsafe = new Set(
    nodes
      .filter(({ sign }) => sign === '/')
      .map(({ right }) => bare(right))
      .filter(({ from }) => !safe.has(from))
      .map((node) => same.get(node)),
  );
  const isSafe = (node) =>
    safe.has(bare(node).from) && !unsafe.has(same.get(bare(node)));
  const info = (node) => all.get(node);
  const sizes = new Map();
  const steps = [];
  const unknown = [];
  // The step of each words, so that the same words are one step.
  const stepsByWords = new Map();
  for (const node of nodes) {
    sizes.set(node, sizeOf(node, sizes));
    const one = bare(node);
    if (one !== node) {
      all.set(node, all.get(one));
      continue;
    }
    const own = isStep(node, parentOf(node));
    const about = {
      isStep: own,
      isNever,
      isSafe,
      isEach: Boolean(sizes.get(node)),
      hasSteps: own || inside(node).some((part) => info(part).hasSteps),
      isBeforePower: isMinus(node) && typedValue(node) !== undefined,
    };
    all.set(node, about);
    about.written = write(node, text, info, decimalComma ? ';' : ',');
    if (!own) {
      about.words = sayPlain(node, text, info);
      about.when =
        node.type === 'yesno'
          ? `${about.words} is TRUE`
          : `${about.words} is TRUE or a number other than 0`;
      continue;
    }
    const place = { from: node.from, to: node.to };
    const twin = stepsByWords.get(same.get(node));
    if (twin) {
      twin.step.places.push(place);
      all.set(node, twin.about);
      continue;
    }
    const isUnknown = node.type === 'call' && !node.isOwn && !known(node.name);
    const step = {
      nr: steps.length + 1,
      name:
        node.type === 'call'
          ? node.isOwn
            ? node.written
            : node.name
          : node.type === 'apply'
            ? 'use'
            : node.type === 'percent'
              ? '%'
              : isMinus(node) && isMinus(node.of)
                ? '--'
                : node.sign,
      ...place,
      places: [place],
      written: about.written,
      says: `${sayStep(node, info, program)}${sayGrows(node, text, info)}`,
    };
    steps.push(step);
    stepsByWords.set(same.get(node), { step, about });
    if (isUnknown)
      unknown.push({ name: node.name, ...place, like: likelyMeant(node.name) });

    about.nr = step.nr;
    about.says = step.says;
    about.words = isUnknown
      ? `the answer of ${node.name}`
      : node.name === 'LAMBDA'
        ? `the function of step ${step.nr}`
        : `the answer of step ${step.nr}`;
    if (node.type === 'sign' && node.sign in COMPARES)
      about.when = `${sayCompare(node, info)} (step ${step.nr})`;
    else if (node.type === 'call' && GIVES_YES.test(node.name))
      about.when = `${about.words} is TRUE`;
    else about.when = `${about.words} is TRUE or a number other than 0`;
    about.written = `step ${step.nr}`;
  }

  const sentence = unhide(sayAll(tree, info, program));
  const outer = bare(tree);
  if (info(outer).isStep) {
    const last = steps.at(-1);
    if (tree.type === 'array')
      last.says +=
        ' It is entered with Ctrl+Shift+Enter, so it works out each cell of a range by itself.';
    else if (sizes.get(outer))
      last.says += sayFills(sizes.get(outer), program === 'sheets');
    else if (
      (program === 'sheets' || ['2016', '2019'].includes(version)) &&
      nodes.some((node) => needsArray(node, sizes, parents, program))
    )
      last.says += NEEDS_ARRAY[program];
    else if (program === 'sheets') {
      const name = nodes.map((node) => takesOneOf(node, parents)).find(Boolean);
      if (name) last.says += ONE_ANSWER(name);
    }
  }
  for (const step of steps) step.says = unhide(step.says);
  return { problem: null, note, sentence, steps, unknown };
}

export const explain = remember(explainOnce);

// From Excel to Google Sheets, and the other way. R10 in specs/formula-converter.md.
// Only what changes is changed: the rest of the formula stays as it was typed.
import { fits, known } from '../../lib/formula/functions.js';
import { allNodes, inside } from '../../lib/formula/read.js';
import { isCondition, lettersOf } from './cells.js';
import { bare, insideOut, typedValue } from '../../lib/formula/tree.js';
import { refuse } from './refuse.js';

const NAMES = { excel: 'Excel', sheets: 'Google Sheets' };
const LAST_ROW = 1048576;
const LAST_COLUMN = 'XFD';

const numberOf = (letters) =>
  [...letters].reduce((sum, one) => sum * 26 + one.charCodeAt(0) - 64, 0);

const isManyCells = (node) => {
  const one = bare(node);
  return (
    (one.type === 'ref' && one.kind !== 'cell') ||
    (one.type === 'table' && !one.thisRow) ||
    // A1:INDEX(A:A,9)
    (one.type === 'sign' && one.sign === ':') ||
    one.type === 'list'
  );
};
// These calculate with whole ranges by themselves.
const TAKES_RANGES = ['SUMPRODUCT', 'FILTER', 'ARRAYFORMULA'];
// Functions that take one value, so a range in them gives a list.
const TAKES_ONE =
  `ROUND ROUNDUP ROUNDDOWN MROUND INT TRUNC MOD ABS CEILING FLOOR SQRT POWER IF
  IFS SWITCH NOT IFERROR IFNA LEFT RIGHT MID LEN TRIM CLEAN UPPER LOWER PROPER FIND
  SEARCH SUBSTITUTE REPLACE TEXT VALUE REPT EXACT CHAR DATE DATEVALUE TIME YEAR MONTH
  DAY HOUR MINUTE WEEKDAY WEEKNUM ISOWEEKNUM EDATE EOMONTH DATEDIF DAYS ISBLANK
  ISNUMBER ISTEXT ISERROR ISNA TEXTBEFORE TEXTAFTER REGEXMATCH REGEXEXTRACT
  REGEXREPLACE CHOOSE RANDBETWEEN`.split(/\s+/);
// The part with one value to find, or with one condition.
const ONE_PART = {
  VLOOKUP: [0, 2],
  HLOOKUP: [0, 2],
  XLOOKUP: [0],
  MATCH: [0],
  XMATCH: [0],
  LARGE: [1],
  SMALL: [1],
  RANK: [0],
  'RANK.EQ': [0],
  'PERCENTILE.INC': [1],
  LOOKUP: [0],
  SUBTOTAL: [0],
  COUNTIF: [1],
  SUMIF: [1],
  AVERAGEIF: [1],
};
// Functions that give a list. INDEX and OFFSET can.
const GIVES_LIST =
  `FILTER UNIQUE SORT SORTBY SEQUENCE TRANSPOSE TOCOL TOROW HSTACK VSTACK
  CHOOSECOLS CHOOSEROWS WRAPCOLS WRAPROWS TAKE DROP TEXTSPLIT SPLIT ARRAYFORMULA`.split(
    /\s+/,
  );
// ROW(A2:A9) gives eight numbers, and ROW(A2) and COLUMN(B:B) one.
const ONE_LINE = { ROW: 'row', COLUMN: 'column' };
function countsPlaces({ type, name, parts }) {
  if (type !== 'call' || !ONE_LINE[name] || parts.length === 0) return false;
  const one = bare(parts[0]);
  const line = ONE_LINE[name];
  // COLUMN(Sales[Price]) is one column.
  if (one.type === 'table')
    return !one.thisRow && (line === 'row' || one.columns.length !== 1);
  if (one.type === 'call' && one.name === 'INDIRECT')
    return namesRange(one.parts[0]);
  if (one.type !== 'ref') return true;
  return (
    one.kind !== 'cell' &&
    (!one.end || one.start[line] === null || one.start[line] !== one.end[line])
  );
}
// INDIRECT("1:"&LEN(A1)). INDIRECT("A"&ROW()) is one cell.
const namesRange = (node) =>
  allNodes(node).some(({ type, value }) => type === 'text' && /:/.test(value));
const givesList = (node) =>
  node.type === 'call' && (countsPlaces(node) || givesMany(node));
const givesMany = ({ name, parts }) =>
  GIVES_LIST.includes(name) ||
  (name === 'INDIRECT' && parts.length > 0 && namesRange(parts[0])) ||
  (name === 'OFFSET' && parts.length > 3) ||
  (name === 'INDEX' &&
    parts
      .slice(1, 3)
      .some((one) => bare(one).type === 'empty' || typedValue(one) === 0));
const CALCULATES = [
  ...['+', '-', '*', '/', '^', '&'],
  ...['=', '<>', '<', '>', '<=', '>='],
];

// The parts that take one value, so that a list in them gives a list.
function onesOf(node) {
  const { type, name, sign } = node;
  const parts = inside(node);
  if (type === 'percent' || type === 'before') return parts;
  if (type === 'sign') return CALCULATES.includes(sign) ? parts : [];
  if (type !== 'call') return [];
  if (TAKES_ONE.includes(name)) return parts;
  if (/IFS$/.test(name))
    return parts.filter((_, index) => isCondition(name, index));
  return (ONE_PART[name] ?? []).map((index) => parts[index]).filter(Boolean);
}
// Says of a part of the formula whether it is more than one value. It doesn't call
// itself: a sum of thousands of parts is thousands deep.
function listFinder(tree) {
  const ranges = new Set();
  // What was looked at before and is one value, so a long sum isn't read again for
  // each of its parts.
  const single = new Set();
  const isMany = (node) => {
    const seen = [];
    const left = [node];
    while (left.length > 0) {
      const one = bare(left.pop());
      if (single.has(one)) continue;
      if (
        isManyCells(one) ||
        givesList(one) ||
        (one.type === 'name' && ranges.has(one.name.toLowerCase()))
      )
        return true;
      seen.push(one);
      if (one.type === 'call' && one.name === 'LET')
        left.push(one.parts.at(-1));
      left.push(...onesOf(one));
    }
    seen.forEach((one) => single.add(one));
    return false;
  };
  // LET(a,A2:A4,SUM(a*2)): the name is a range too.
  for (const { type, name, parts } of allNodes(tree))
    if (type === 'call' && name === 'LET')
      for (let at = 0; at + 1 < parts.length; at += 2)
        if (isMany(parts[at + 1])) {
          ranges.add(bare(parts[at]).name?.toLowerCase());
          // What has this name in it can be more than one value now.
          single.clear();
        }
  return isMany;
}

// Whether something is calculated with a range, outside a function that does that anyway.
function hasListCalculation(tree, isMany) {
  const left = [tree];
  while (left.length > 0) {
    const node = left.pop();
    if (node.type === 'call' && TAKES_RANGES.includes(node.name)) continue;
    if (countsPlaces(node) || onesOf(node).some(isMany)) return true;
    left.push(...inside(node));
  }
  return false;
}

// How many groups a pattern has, such as 1 in "no ([0-9]+)".
function groupsIn(pattern) {
  let groups = 0;
  let isInSet = false;
  for (let at = 0; at < pattern.length; at += 1) {
    const sign = pattern[at];
    if (sign === '\\') at += 1;
    else if (isInSet) isInSet = sign !== ']';
    else if (sign === '[') isInSet = true;
    else if (sign === '(' && !/^\?(?!P?<[^=!])/.test(pattern.slice(at + 1)))
      groups += 1;
  }
  return groups;
}

// The first Excel that has a function.
const NEW = { REGEXTEST: '365' };
const AGES = ['2019', '2021', '2024', '365'];

const rangeOf = (node) => {
  const one = bare(node);
  return one.type === 'ref' || one.type === 'table' ? one : null;
};
const isColumn = (node) => {
  const one = rangeOf(node);
  if (!one || !isManyCells(one)) return false;
  return one.type === 'table'
    ? one.columns.length === 1
    : Boolean(one.start.column) && one.start.column === one.end.column;
};
// The third column of A2:C5 is C2:C5. Nothing when the range isn't written like that.
const BLOCK = /^((?:.*!)?)(\$?)([a-z]+)(\$?\d+):\$?([a-z]+)(\$?\d+)$/i;
function columnIn(range, number) {
  const [, sheet, fixed, first, top, last, bottom] = BLOCK.exec(range) ?? [];
  if (!first || !Number.isInteger(number) || number < 1) return undefined;
  const column = numberOf(first.toUpperCase()) + number - 1;
  if (column > numberOf(last.toUpperCase())) return undefined;
  const own = fixed + lettersOf(column);
  return `${sheet}${own}${top}:${own}${bottom}`;
}

// Without the ARRAYFORMULA around it, which goes.
const inner = (node) => {
  let one = bare(node);
  while (one.type === 'call' && one.name === 'ARRAYFORMULA' && one.parts[0])
    one = bare(one.parts[0]);
  return one;
};
// COLUMN(Price): nobody knows whether that name is more than one column.
function isUnsure(node) {
  const one = bare(node);
  return (
    one.type === 'call' &&
    Boolean(ONE_LINE[one.name]) &&
    bare(one.parts[0]).type === 'name'
  );
}
// The parts of a function that can be its answer.
function answersOf({ type, name, parts }) {
  if (type !== 'call') return [];
  const last = parts.length - 1;
  switch (name) {
    case 'IF':
      return parts.slice(1);
    case 'IFERROR':
    case 'IFNA':
      return parts;
    case 'CHOOSE':
      return parts.slice(1);
    case 'IFS':
      return parts.filter((_, at) => at % 2 === 1);
    case 'SWITCH':
      return parts.filter(
        (_, at) => at > 0 && (at % 2 === 0 || (at === last && last % 2 === 1)),
      );
    case 'LET':
      return parts.slice(-1);
    case 'ARRAYFORMULA':
      return parts;
    default:
      return [];
  }
}
// Functions that give cells as they are.
const GIVES_CELLS =
  `VLOOKUP HLOOKUP XLOOKUP LOOKUP INDEX OFFSET INDIRECT FILTER SORT SORTBY UNIQUE
  TRANSPOSE`.split(/\s+/);
// Whether an empty cell can be the answer.
function canShowCell(tree) {
  const left = [tree];
  // The names of LET. Each is looked at once.
  const names = new Map();
  while (left.length > 0) {
    const one = bare(left.pop());
    if (one.type === 'call' && one.name === 'LET')
      for (let at = 0; at + 1 < one.parts.length; at += 2)
        names.set(bare(one.parts[at]).name?.toLowerCase(), one.parts[at + 1]);
    const own = one.type === 'name' && names.get(one.name.toLowerCase());
    if (own) {
      names.delete(one.name.toLowerCase());
      left.push(own);
    }
    if (one.type === 'ref' || one.type === 'table') return true;
    if (one.type === 'call' && GIVES_CELLS.includes(one.name)) return true;
    left.push(...answersOf(one));
  }
  return false;
}
const DATE_PARTS = ['YEAR', 'MONTH', 'DAY', 'EOMONTH', 'WEEKNUM', 'ISOWEEKNUM'];
// MONTH(A1), and not MONTH(TODAY()).
function takesDate({ name, parts }) {
  const isText =
    name === 'TEXT' &&
    // The m of minutes is no month.
    /[dmy]/i.test(
      String(typedValue(parts[1]) ?? 'd').replace(
        /am\/pm|h+\]?\W?m+|m+\W?s+/gi,
        '',
      ),
    );
  return (
    (isText || DATE_PARTS.includes(name)) &&
    allNodes(parts[0]).some(({ type }) =>
      ['ref', 'table', 'name'].includes(type),
    )
  );
}
const TRUE_OR_FALSE = `NOT AND OR XOR ISNUMBER ISBLANK ISTEXT ISERROR ISNA EXACT
  REGEXMATCH REGEXTEST`.split(/\s+/);
const isTrueOrFalse = (node) => {
  const one = bare(node);
  return one.type === 'sign'
    ? ['=', '<>', '<', '>', '<=', '>='].includes(one.sign)
    : one.type === 'call' && TRUE_OR_FALSE.includes(one.name);
};
// What Windows has at 128 to 159. 0 is a place without a sign.
const WINDOWS = [
  ...[8364, 0, 8218, 402, 8222, 8230, 8224, 8225, 710, 8240, 352, 8249, 338],
  ...[0, 381, 0, 0, 8216, 8217, 8220, 8221, 8226, 8211, 8212, 732, 8482, 353],
  ...[8250, 339, 0, 382, 376],
];
// Whether all cells of a range are next to each other, such as A2:E2.
const isOneRow = ({ type, kind, start, end }) =>
  type === 'ref' &&
  kind !== 'cell' &&
  Boolean(end) &&
  start.row !== null &&
  start.row === end.row &&
  (start.column === null || start.column !== end.column);

// Whether what it sorts by is next to each other. MATCH(B2:B9,F1:H1,0) is not.
function isSideways(by) {
  const ranges = allNodes(by).filter(
    (one) =>
      one.type === 'table' || (one.type === 'ref' && one.kind !== 'cell'),
  );
  return ranges.length > 0 && ranges.every(isOneRow);
}

const has = (node, name) =>
  allNodes(node).some((one) => one.type === 'call' && one.name === name);

export function toSheet({ tree, text, to, decimalComma }) {
  const found = new Set();
  const between = decimalComma ? ';' : ',';
  const nextColumn = decimalComma ? '\\' : ',';
  const made = new Map();
  const isMany = listFinder(tree);
  const get = (node) => made.get(node);
  const join = (...parts) => parts.join(between);
  // The words of a node, with those of its parts put in their places.
  function asTyped(node) {
    let words = '';
    let at = node.from;
    for (const part of inside(node)) {
      words += text.slice(at, part.from) + get(part);
      at = part.to;
    }
    return words + text.slice(at, node.to);
  }
  // Another name in front of the same parts.
  const renamed = (node, name) =>
    name + asTyped(node).slice(node.written.length);
  const otherParts = (node) =>
    refuse(node, `${node.name} takes other parts in ${NAMES[to]}.`);

  function orderOf(part) {
    const typed = part && bare(part).type !== 'empty' ? typedValue(part) : true;
    // Google Sheets takes every number but 0 as TRUE, also -1. Tried there.
    const isNumber = to === 'excel' && typeof typed === 'number';
    const isUp =
      typed === undefined
        ? null
        : typed === true || (isNumber ? typed !== 0 : typed > 0);
    if (to === 'excel') {
      if (isUp === null) return `IF(${join(get(part), 1, -1)})`;
      return isUp ? '1' : '-1';
    }
    if (isUp === null) return `${get(part)}=1`;
    return isUp ? 'TRUE' : 'FALSE';
  }

  function sort(node) {
    const [range, ...by] = node.parts;
    if (by.length === 0) return asTyped(node);
    if (to === 'sheets') {
      // FALSE is what it does without that part.
      if (by.length > 2 && ![false, 0].includes(typedValue(by[2])))
        refuse(node, 'Google Sheets only sorts the rows, and not the columns.');
      if (isManyCells(by[0])) otherParts(node);
      const column = bare(by[0]).type === 'empty' ? '1' : get(by[0]);
      return `SORT(${join(get(range), column, orderOf(by[1]))})`;
    }
    const pairs = [];
    for (let at = 0; at < by.length; at += 2)
      pairs.push([by[at], orderOf(by[at + 1])]);
    if (pairs.length === 1 && !isManyCells(by[0]))
      return `SORT(${join(get(range), get(by[0]), pairs[0][1])})`;
    const words = pairs.flatMap(([one, order]) => [
      isManyCells(one)
        ? get(one)
        : (columnIn(get(range), typedValue(one)) ??
          `INDEX(${join(get(range), '', get(one))})`),
      order,
    ]);
    return `SORTBY(${join(get(range), ...words)})`;
  }

  // What both programs do in another way, whichever it goes to.
  function inBoth(node) {
    const { name, parts } = node;
    if (
      ['INDEX', 'OFFSET'].includes(name) &&
      parts.slice(1).some((one) => isMany(one) && !isUnsure(one))
    )
      refuse(
        node,
        `With a list of places, Excel gives a value for each, and Google Sheets only the first. Write one ${name} for each place, or look each one up with XLOOKUP.`,
      );
    if (name === 'SEARCH') {
      const typed = typedValue(parts[0]);
      if (/[*?~]/.test(String(typed ?? '')))
        refuse(
          node,
          'Excel takes * and ? in SEARCH for any letters, and Google Sheets may look for the sign itself. Use FIND to look for the sign.',
        );
      if (typed === undefined) found.add('searchsigns');
    }
    if (takesDate(node)) found.add('emptydate');
    if (name === 'SUMPRODUCT' && parts.some(isTrueOrFalse)) found.add('trues');
    // IF(A1>1,"a",) is 0 in Excel and an empty cell in Google Sheets.
    for (const part of answersOf(node))
      if (part.type === 'empty')
        made.set(
          part,
          to === 'sheets'
            ? '0'
            : emptyFor(
                node,
                'An answer that is left out is an empty cell in Google Sheets, and Excel has none. Write what it should be, such as IF(A1>1,B1,0).',
                ['SUM'],
              ),
        );
  }

  function toSheets(node) {
    const { name, parts } = node;
    const all = parts.map(get);
    switch (name) {
      case 'AGGREGATE':
        return refuse(
          node,
          'Google Sheets has no AGGREGATE. Which part of it do you need: skipping errors, or hidden rows?',
          { name: true },
        );
      case 'NUMBERVALUE':
        return refuse(
          node,
          'What VALUE gives depends on the country of the sheet. The date and number fixer makes a formula for this.',
          { name: true },
        );
      case 'SUMIFS':
      case 'AVERAGEIFS':
      case 'MINIFS':
      case 'MAXIFS':
        if (onesOf(node).some(isMany))
          refuse(
            node,
            `Google Sheets only uses the first value of a list here. Write one ${name} for each value.`,
          );
        break;
      case 'CONCATENATE':
        if (parts.some(isMany))
          refuse(
            node,
            'In Excel this gives a text for each cell, and in Google Sheets one text with all of them. Use & for each cell, or TEXTJOIN for one text.',
          );
        break;
      case 'CONCAT':
        if (parts.some(isManyCells))
          return `TEXTJOIN(${join('""', 'FALSE', ...all)})`;
        return parts.length === 2
          ? asTyped(node)
          : renamed(node, 'CONCATENATE');
      case 'FILTER': {
        if (parts.length < 3) return asTyped(node);
        found.add('likehidden');
        return `IFNA(${join(`FILTER(${join(all[0], all[1])})`, all[2])})`;
      }
      case 'SORT':
        return sort(node);
      case 'CHAR': {
        const code = typedValue(parts[0]);
        if (code === undefined) found.add('signcodes');
        if (code >= 256)
          refuse(node, 'CHAR goes up to 255 in Excel, so this is an error.');
        const sign = WINDOWS[Math.trunc(code) - 128];
        return sign ? `UNICHAR(${sign})` : asTyped(node);
      }
      case 'SORTBY': {
        if (parts.filter((_, at) => at % 2 === 1).some(isSideways))
          refuse(
            node,
            'Google Sheets only sorts the rows, and not the columns.',
          );
        const words = [];
        for (let at = 1; at < parts.length; at += 2)
          words.push(all[at], orderOf(parts[at + 1]));
        return `SORT(${join(all[0], ...words)})`;
      }
      case 'TEXTBEFORE':
      case 'TEXTAFTER': {
        if (parts.length > 2 || bare(parts[1]).type === 'list')
          otherParts(node);
        const [words, sign] = all;
        const found = `FIND(${join(sign, words)})`;
        if (name === 'TEXTBEFORE') return `LEFT(${join(words, `${found}-1`)})`;
        const typed = typedValue(parts[1]);
        const length =
          typeof typed === 'string' ? typed.length : `LEN(${sign})`;
        return `MID(${join(words, `${found}+${length}`, `LEN(${words})`)})`;
      }
      case 'TEXTSPLIT':
        if (parts.length > 2 || bare(parts[1]).type === 'list')
          otherParts(node);
        found.add('texts');
        return `SPLIT(${join(...all, 'FALSE', 'FALSE')})`;
      case 'IFNA':
        return has(parts[0], 'TEXTBEFORE') || has(parts[0], 'TEXTAFTER')
          ? renamed(node, 'IFERROR')
          : asTyped(node);
      case 'REGEXEXTRACT':
        found.add('patterns');
        return pattern(node, 0);
      case 'REGEXREPLACE':
        found.add('patterns');
        break;
      case 'UNIQUE':
        found.add('case');
        break;
      default:
    }
    return fits(name, parts.length, to) ? asTyped(node) : otherParts(node);
  }

  // most: how many groups there can be.
  function pattern(node, most) {
    const typed = typedValue(node.parts[1]);
    if (node.parts.length > 2) otherParts(node);
    if (typeof typed !== 'string')
      refuse(
        node,
        "The tool can't see the pattern. Type it in the formula, because a group in it gives something else in the other program.",
      );
    const groups = groupsIn(typed);
    if (groups > most)
      refuse(
        node,
        'A part of the pattern in parentheses gives something else in the other program.',
      );
    return groups === 0
      ? asTyped(node)
      : `REGEXEXTRACT(${join(...node.parts.map(get), 2)})`;
  }

  function toExcel(node) {
    const { name, parts } = node;
    const all = parts.map(get);
    switch (name) {
      case 'QUERY':
        return refuse(
          node,
          'Excel has no QUERY. FILTER, SORTBY and a pivot table do most of what it does.',
          { name: true },
        );
      case 'IMPORTRANGE':
        return refuse(
          node,
          "Excel can't read a Google Sheets file. Copy the rows into a sheet of the workbook.",
          { name: true },
        );
      case 'IFNA': {
        const first = inner(parts[0]);
        if (first.type === 'call' && first.name === 'FILTER')
          return `${get(first).slice(0, -1)}${between}${all[1]})`;
        // One with an IFNA of its own is safe.
        if (hasOpenFilter(parts[0]))
          refuse(
            node,
            "Excel gives #CALC! when nothing is found, and IFNA doesn't catch that.",
          );
        return asTyped(node);
      }
      case 'FILTER':
        return parts.length < 3
          ? asTyped(node)
          : `FILTER(${join(
              all[0],
              all
                .slice(1)
                .map((one) => `(${one})`)
                .join('*'),
            )})`;
      case 'SORT':
        return sort(node);
      case 'COUNTUNIQUE': {
        const range = rangeOf(parts[0]);
        if (parts.length === 1 && (!range || !isManyCells(range)))
          return refuse(
            node,
            'This only has a rule for a column, such as A2:A9.',
          );
        if (parts.length > 1 || !isColumn(parts[0]))
          return refuse(
            node,
            'This counts in more than one column. Count one column at a time.',
          );
        found.add('case');
        const one = all[0];
        if (range.type === 'table' || range.kind === 'range') {
          found.add('slow');
          return `SUMPRODUCT((${one}<>"")/COUNTIF(${join(one, `${one}&""`)}))`;
        }
        return `ROWS(UNIQUE(FILTER(${join(one, `${one}<>""`)})))`;
      }
      case 'UNIQUE':
        found.add('case');
        break;
      case 'SPLIT': {
        const signs = typedValue(parts[1]);
        if (parts.length > 2) otherParts(node);
        if (signs === '')
          refuse(
            node,
            'There is no sign to split at. Type one in the formula.',
          );
        if (typeof signs !== 'string')
          refuse(
            node,
            "SPLIT splits at each letter of its second part, and the tool can't see that cell. Type the sign in the formula.",
          );
        found.add('texts');
        const each = [...new Set(signs)].map(
          (sign) => `"${sign === '"' ? '""' : sign}"`,
        );
        const list = each.length > 1 ? `{${each.join(nextColumn)}}` : each[0];
        return `TEXTSPLIT(${join(all[0], list, '', 'TRUE')})`;
      }
      case 'REGEXMATCH':
        found.add('patterns');
        return renamed(node, 'REGEXTEST');
      case 'REGEXEXTRACT':
        found.add('patterns');
        return pattern(node, 1);
      case 'REGEXREPLACE':
        found.add('patterns');
        break;
      case 'CHAR':
        return typedValue(parts[0]) <= 127
          ? asTyped(node)
          : renamed(node, 'UNICHAR');
      case 'ARRAYFORMULA':
        return all[0];
      case 'CONCATENATE':
        // One text of them all, and not one for each.
        if (parts.some(isMany)) return renamed(node, 'CONCAT');
        break;
      case 'INDEX': {
        // Google Sheets gives the whole row, and Excel needs a 0 for that.
        const range = rangeOf(parts[0]);
        const isBlock =
          range?.type === 'ref' &&
          range.start.column !== range.end.column &&
          (range.start.row === null || range.start.row !== range.end.row);
        if (parts.length !== 2 || !isBlock) break;
        return `${asTyped(node).slice(0, -1)}${between}0)`;
      }
      case 'ROUND':
      case 'ROUNDUP':
      case 'ROUNDDOWN':
      case 'CEILING':
      case 'FLOOR':
      case 'IFERROR': {
        if (parts.length > 1) break;
        const empty = name === 'IFERROR' ? emptyFor(node) : '';
        const second =
          { CEILING: '1', FLOOR: '1', IFERROR: empty }[name] ?? '0';
        return `${asTyped(node).slice(0, -1)}${between}${second})`;
      }
      default:
    }
    return fits(name, parts.length, to) ? asTyped(node) : otherParts(node);
  }

  // A FILTER whose "nothing found" no IFNA of its own catches.
  function hasOpenFilter(node) {
    const left = [node];
    while (left.length > 0) {
      const one = left.pop();
      if (one.type === 'call' && one.name === 'FILTER') return true;
      const isCaught =
        one.type === 'call' &&
        one.name === 'IFNA' &&
        inner(one.parts[0]).name === 'FILTER';
      if (!isCaught) left.push(...inside(one));
    }
    return false;
  }

  function reference(node) {
    if (node.file)
      refuse(
        node,
        "The tool can't see another file. Put its rows in this one.",
      );
    if (node.type === 'table') {
      if (to === 'sheets' && !node.table && !node.thisRow)
        refuse(
          node,
          'Google Sheets needs the name of the table too, such as Sales[Amount].',
        );
      if (to === 'sheets' && node.thisRow)
        refuse(
          node,
          'Google Sheets has no sign for "this row" of a table. Type the cell, such as B2.',
        );
      return asTyped(node);
    }
    if (node.kind === 'spill')
      refuse(
        node,
        'Google Sheets has no sign for all cells of a list. Type the range.',
      );
    if (node.isTrimmed)
      refuse(
        node,
        'Google Sheets has no range that leaves out its empty rows by itself. Type the range.',
      );
    if (to === 'excel' && node.kind === 'open')
      return node.end.row === null
        ? `${asTyped(node)}${LAST_ROW}`
        : asTyped(node).replace(/:/, `:${LAST_COLUMN}`);
    return asTyped(node);
  }

  function one(node) {
    if (node.type === 'ref' || node.type === 'table') return reference(node);
    if (
      node.type === 'list' &&
      to === 'excel' &&
      inside(node).some((part) => ['ref', 'table', 'call'].includes(part.type))
    )
      refuse(
        node,
        "Excel can't put ranges together in { }. Use HSTACK or VSTACK, in Excel 2024 or newer.",
      );
    if (node.type === 'before' && node.sign === '@')
      refuse(
        node,
        'Google Sheets has no @. It takes one value of a range, so type that cell.',
      );
    if (
      node.type === 'name' &&
      (node.file || /\.xl\w{1,2}$/i.test(node.sheet ?? ''))
    )
      refuse(
        node,
        "The tool can't see another file. Put its rows in this one.",
      );
    if (node.type === 'call' && !node.isOwn) {
      if (!known(node.name))
        refuse(node, `There is no rule for ${node.name} yet.`, { name: true });
      inBoth(node);
      return to === 'sheets' ? toSheets(node) : toExcel(node);
    }
    if (to === 'sheets' && node.type === 'sign' && node.sign === ' ')
      refuse(
        node,
        'Google Sheets has no sign for the cells where two ranges cross. Type those cells.',
      );
    if (to === 'sheets' && node.type === 'sign' && node.sign === ',')
      refuse(
        node,
        'Google Sheets has no sign that joins two ranges into one. Take them one at a time.',
      );
    if (['sign', 'before', 'percent'].includes(node.type)) {
      // 2*ARRAYFORMULA(A1:A3+1): what was inside it belongs together.
      for (const part of inside(node)) {
        const inIt = part.type === 'call' && part.name === 'ARRAYFORMULA';
        if (inIt && ['sign', 'before', 'percent'].includes(inner(part).type))
          made.set(part, `(${get(part)})`);
      }
      // 2^3^2 goes from the left in Excel, and from the right in Google Sheets.
      const next = to === 'sheets' ? node.left : node.right;
      if (node.sign === '^' && next?.type === 'sign' && next.sign === '^')
        made.set(next, `(${get(next)})`);
    }
    return asTyped(node);
  }

  const isBraces = tree.type === 'array';
  const start = isBraces ? tree.of : tree;
  const nodes = insideOut(start);
  const SUMS = ['+', '-', '*', '/', '^'];
  const around = new Map(
    nodes.flatMap((node) => inside(node).map((part) => [part, node])),
  );
  // The empty answer of IFERROR without a second part: 0 in a calculation, "" as the whole
  // answer or in a text. Anywhere else Excel sees a text where Google Sheets sees nothing.
  function emptyFor(
    node,
    why = 'With an error this is an empty cell in Google Sheets, and Excel has none. Write what it should be, such as IFERROR(A1/B1,0).',
    skipping = [],
  ) {
    let part = node;
    for (;;) {
      const outer = around.get(part);
      if (!outer) return '""';
      const { type, sign, name, parts } = outer;
      const isAnswer =
        type === 'group' ||
        name === 'ARRAYFORMULA' ||
        (name === 'IF' && parts[0] !== part) ||
        (name === 'LET' && parts.at(-1) === part);
      if (isAnswer) {
        part = outer;
        continue;
      }
      if (type === 'percent' || SUMS.includes(sign) || skipping.includes(name))
        return '0';
      if (sign === '&' || ['CONCATENATE', 'TEXTJOIN'].includes(name))
        return '""';
      return refuse(node, why);
    }
  }
  // What is refused is named from left to right.
  let first = null;
  for (const node of nodes) {
    try {
      made.set(node, one(node));
    } catch (error) {
      if (!error.place) throw error;
      made.set(node, '');
      if (!first || error.place.from < first.place.from) first = error;
    }
  }
  if (first) throw first;

  let words = get(start);
  const isList = hasListCalculation(start, isMany);
  if (to === 'sheets' && (isBraces || isList)) words = `ARRAYFORMULA(${words})`;

  for (const { type, name, parts, isOwn } of nodes) {
    if (type !== 'call' || isOwn || name !== 'DATE') continue;
    const [year, month] = parts.map(typedValue);
    if (year === 1900 && month <= 2) found.add('olddates');
  }
  if (canShowCell(start)) found.add('blankanswer');
  if (decimalComma) found.add('signsbetween');

  let version = null;
  let isByColumn = false;
  if (to === 'excel') {
    const needed = [isList || has(start, 'ARRAYFORMULA') ? '2021' : ''];
    for (const [, name] of words
      .replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'/g, '')
      .matchAll(/([A-Z][A-Z0-9.]*)\(/gi)) {
      const upper = name.toUpperCase();
      needed.push(NEW[upper] ?? known(upper)?.excel ?? '');
    }
    // A pattern with a group needs a part that only Microsoft 365 has.
    version = AGES.findLast((age) => needed.includes(age)) ?? null;
    if (version) found.add('version');
    isByColumn =
      needed[0] !== '' && !needed.slice(1).some((age) => AGES.includes(age));
  }
  return { text: `=${words}`, found, version, isByColumn };
}

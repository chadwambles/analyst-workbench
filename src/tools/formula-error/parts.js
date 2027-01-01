// What the causes ask of a formula, and how they write its parts.
import { isIn, known } from '../../lib/formula/functions.js';
import { inside } from '../../lib/formula/read.js';
import { bare, typedValue } from '../../lib/formula/tree.js';
import { cutText } from '../../lib/cutText.js';
import { oneLine } from '../../lib/sheet/in.js';
import {
  cellOf,
  factsOf,
  isWhole,
  openSide,
  sizeOf,
  withoutTexts,
} from './facts.js';

export const MOST = 3;
export const LONG = 60;
export const and = (list) =>
  list.length < 2
    ? list.join('')
    : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
export const short = (text) => {
  const line = oneLine(text);
  return line.length > LONG ? `${cutText(line, LONG - 3)}...` : line;
};

export const LOOKUPS = [
  'VLOOKUP',
  'HLOOKUP',
  'XLOOKUP',
  'LOOKUP',
  'MATCH',
  'XMATCH',
];
export const DATES = [
  ...['YEAR', 'MONTH', 'DAY', 'HOUR', 'MINUTE', 'WEEKDAY', 'WEEKNUM'],
  ...['ISOWEEKNUM', 'EDATE', 'EOMONTH', 'DATEDIF', 'DAYS', 'NETWORKDAYS'],
  ...['WORKDAY', 'DATEVALUE'],
];
export const LISTS = [
  ...['FILTER', 'SORT', 'SORTBY', 'UNIQUE', 'SEQUENCE', 'TRANSPOSE'],
  ...['TEXTSPLIT', 'RANDARRAY'],
];
// They ask one value for each row or cell.
export const FOR_EACH = ['BYROW', 'BYCOL', 'MAP', 'MAKEARRAY'];
export const TAKES_LAMBDA = [...FOR_EACH, 'REDUCE', 'SCAN', 'LET'];
// Functions of R9 that the explainer doesn't know.
export const ALSO_KNOWN = [
  ...['LN', 'LOG', 'LOG10', 'PERCENTILE', 'PERCENTILE.EXC', 'IRR', 'XIRR'],
  ...['MODE.SNGL', 'RATE', 'QUOTIENT', 'RANDARRAY', 'MODE', ...TAKES_LAMBDA],
];

// What gives #VALUE! for a range in its first two parts.
export const ONE_CELL = [
  'EDATE',
  'EOMONTH',
  'WEEKNUM',
  'NETWORKDAYS',
  'WORKDAY',
];

const COUNTS = ['COUNT', 'COUNTA', 'COUNTBLANK', 'COUNTIF', 'COUNTIFS'];
const PLACES = ['ROW', 'ROWS', 'COLUMN', 'COLUMNS'];
const CHECKS = ['ISERROR', 'ISNA', 'ISERR', 'ISNUMBER', 'ISTEXT', 'ISBLANK'];
// Whether an error in a cell reaches the answer. One that is counted doesn't, or one in
// a list with conditions. Tried in Excel on 30 December 2026.
function passesOn({ node, parent }) {
  if (parent?.type !== 'call') return true;
  const { name, parts } = parent;
  if ([...COUNTS, ...PLACES, ...CHECKS].includes(name)) return false;
  const place = parts.indexOf(node);
  if (['SUMIF', 'AVERAGEIF'].includes(name))
    return parts.length > 2 ? place === 2 : place === 0;
  if (['SUMIFS', 'AVERAGEIFS'].includes(name)) return place === 0;
  return true;
}
const ONE_ANSWER = [
  ...COUNTS,
  ...['SUM', 'AVERAGE', 'MIN', 'MAX', 'MEDIAN', 'SUMPRODUCT', 'AND', 'OR'],
  ...['ROWS', 'COLUMNS', 'SUBTOTAL', 'TEXTJOIN', 'CONCAT', 'COUNTUNIQUE'],
].filter((name) => !['COUNTIF', 'COUNTIFS'].includes(name));

export const isCells = ({ type, isOwn }) =>
  ['ref', 'table', 'name'].includes(type) && !isOwn;
export const isRange = (node) => {
  const size = sizeOf(node);
  return size ? size.rows * size.columns > 1 : bare(node).type === 'table';
};

// The operands of + - * / and ^ that are a cell, a range or a name.
export function cellsInCalculations({ calculations }) {
  return calculations.flatMap(({ left, right }) =>
    [left, right].map(inner).filter(isCells),
  );
}
export function inner(node) {
  let one = bare(node);
  while (one.type === 'percent' || one.type === 'before') one = bare(one.of);
  return one;
}

// A typed share, also when it is 90%.
export function typedShare(node) {
  const one = bare(node);
  const value = typedValue(one.type === 'percent' ? one.of : one);
  return one.type === 'percent' && typeof value === 'number'
    ? value / 100
    : value;
}

export const cut3 = (nodes) => nodes.slice(0, MOST);

// The parts of a function that are ranges next to each other, as numbers of parts.
export const SAME_SIZE = {
  SUMIFS: (count) => [0, ...oddUpTo(count)],
  AVERAGEIFS: (count) => [0, ...oddUpTo(count)],
  COUNTIFS: (count) => oddUpTo(count + 1).map((place) => place - 1),
  SUMPRODUCT: (count) => Array.from({ length: count }, (_, place) => place),
  FILTER: (count) => [0, 1].slice(0, count),
  XLOOKUP: () => [1, 2],
};
export const oddUpTo = (count) =>
  Array.from({ length: Math.floor(count / 2) }, (_, place) => place * 2 + 1);

// Whether ranges that belong together differ. XLOOKUP and FILTER may have an answer of
// more columns, so there only one side has to fit.
export function differ(name, nodes) {
  const sizes = nodes.map(sizeOf);
  if (nodes.length < 2) return false;
  if (sizes.some((size) => !size)) return true;
  // XLOOKUP looks in one column or row, and FILTER has its conditions in one. Only the
  // length of that one has to fit.
  const list = { XLOOKUP: 0, FILTER: 1 }[name];
  if (list !== undefined) {
    const side = sizes[list].columns === 1 ? 'rows' : 'columns';
    return sizes[0][side] !== sizes[1][side];
  }
  const [first, ...others] = sizes;
  return others.some(
    ({ rows, columns }) => rows !== first.rows || columns !== first.columns,
  );
}
const isApart = (side, one, two) =>
  one[side] !== two[side] && one[side] > 1 && two[side] > 1;
// Whether a calculation with both gives #N/A: one row or column is repeated, others aren't.
export function dontFit(pair) {
  const [one, two] = pair.map(sizeOf);
  if (!one || !two) return true;
  return ['rows', 'columns'].some((side) => isApart(side, one, two));
}
// What differs: 'rows', 'columns', or both. name: the function, or '' in a calculation.
const sidesOf = (name, nodes) => {
  const sizes = nodes.map(sizeOf);
  if (sizes.some((size) => !size)) return ['rows'];
  const list = { XLOOKUP: 0, FILTER: 1 }[name];
  if (list !== undefined)
    return [sizes[list].columns === 1 ? 'rows' : 'columns'];
  return ['rows', 'columns'].filter((side) =>
    name === ''
      ? isApart(side, ...sizes)
      : sizes.some((size) => size[side] !== sizes[0][side]),
  );
};
export function sizeWords(name, nodes) {
  const sides = sidesOf(name, nodes);
  return {
    same: `the same number of ${sides.join(' and ')}`,
    count: `Count the ${sides.join(' and ')} of each range.`,
    isColumns: sides.includes('columns'),
    fix: `Give them the same first and last ${sides.map((side) => side.slice(0, -1)).join(' and ')}.`,
  };
}
// withColumns: 1 column is worth saying too.
export const sizesOf = (nodes, say, withColumns) => {
  const known3 = cut3(nodes).filter(sizeOf);
  if (known3.length < 2) return '';
  const told = known3.map((node) => {
    const { rows, columns } = sizeOf(node);
    const open = openSide(node);
    if (open)
      return `${say(node)} goes on to the last ${open.slice(0, -1)} of the sheet`;
    return `${say(node)} has ${count(rows, 'row')}${columns > 1 || withColumns ? ` and ${count(columns, 'column')}` : ''}`;
  });
  return ` ${told[0][0].toUpperCase()}${and(told).slice(1)}.`;
};
export const count = (number, one) =>
  `${number.toLocaleString('en-US')} ${one}${number === 1 ? '' : 's'}`;

// The numbers of columns and rows that are typed in, with what they count in.
export function typedPlaces({ calls }) {
  const found = [];
  const add = (call, part, range, side) => {
    const asked = part && typedValue(part);
    if (typeof asked !== 'number') return;
    const size = sizeOf(range)?.[side];
    if (size !== undefined && Math.abs(asked) <= size) return;
    found.push({ node: bare(range), asked, size, side });
  };
  for (const call of calls('VLOOKUP', 'HLOOKUP', 'INDEX')) {
    const [first, second, third] = call.parts;
    if (call.isLoose || !second) continue;
    if (call.name === 'VLOOKUP') add(call, third, second, 'columns');
    else if (call.name === 'HLOOKUP') add(call, third, second, 'rows');
    else {
      const isOneRow = sizeOf(first)?.rows === 1 && !third;
      add(call, second, first, isOneRow ? 'columns' : 'rows');
      add(call, third, first, 'columns');
    }
  }
  return found;
}

// VLOOKUP and MATCH look for a near match when their last part is left out.
export const LAST_PART = { VLOOKUP: 3, HLOOKUP: 3, MATCH: 2 };
export function nearIn({ calls }) {
  const all = calls('VLOOKUP', 'HLOOKUP', 'MATCH', 'LOOKUP').filter(
    ({ isLoose }) => !isLoose,
  );
  const isLeftOut = ({ name, parts }) =>
    name in LAST_PART && parts.length <= LAST_PART[name];
  const isAsked = ({ name, parts }) => {
    if (name === 'LOOKUP') return true;
    const mode = parts[LAST_PART[name]];
    return Boolean(mode) && Boolean(typedValue(mode));
  };
  return {
    leftOut: all.filter(isLeftOut),
    asked: all.filter((call) => !isLeftOut(call) && isAsked(call)),
  };
}

export const withFixed = (text) => {
  const at = text.lastIndexOf('!') + 1;
  return (
    text.slice(0, at) +
    text.slice(at).replace(/\$?([a-z]{1,3})\$?(\d+)/gi, '$$$1$$$2')
  );
};
export const MISSED_COLON = /^(\$?[a-z]{1,3}\$?\d+)(\$?[a-z]{1,3}\$?\d+)$/i;

// The name of a sheet with a space or a number in front, without quotes around it:
// { from, to } of the name with what is behind it.
export function sheetsWithoutQuotes(formula) {
  const text = withoutTexts(formula);
  const found = [];
  for (let at = text.indexOf('!'); at >= 0; at = text.indexOf('!', at + 1)) {
    const [name] =
      /[\p{L}\p{N}_.]+(?: +[\p{L}\p{N}_.]+)*$/u.exec(
        text.slice(Math.max(0, at - LONG), at),
      ) ?? [];
    if (!name || !(name.includes(' ') || /^\d/.test(name))) continue;
    // A1 Sheet2!B1 is where two ranges cross.
    if (cellOf(name.split(' ')[0])) continue;
    const [behind] = /^[$\p{L}\p{N}_:.]*/u.exec(
      text.slice(at + 1, at + 1 + LONG),
    );
    found.push({
      name,
      behind,
      from: at - name.length,
      to: at + 1 + behind.length,
    });
  }
  return found;
}

export const placesIn = (formula, pattern) =>
  [...withoutTexts(formula).matchAll(pattern)].map(({ index, 0: found }) => ({
    from: index,
    to: index + found.length,
  }));

export const VERSIONS = {
  2019: 'came with Excel 2019',
  2021: 'came with Excel 2021',
  2024: 'came with Excel 2024',
  365: 'is only in Microsoft 365',
};
// Why a function isn't there for everybody, or null.
export function whyNotThere(name, program) {
  const own = known(name);
  if (!own) {
    if (name === 'RANDARRAY' && program === 'excel') return VERSIONS[2021];
    return null;
  }
  if (program === 'sheets')
    return own.sheets ? null : "is in Excel, and isn't in Google Sheets";
  if (own.excel === null) return "is in Google Sheets, and isn't in Excel";
  return isIn(name, 'excel', '2016') ? null : VERSIONS[own.excel];
}

const COMPARES = ['=', '<>', '<', '>', '<=', '>='];
// Whether a list is what conditions give, row by row: (A2=B2:B9)*(D2=E2:E9), also in
// INDEX(...,0). There is nothing to search for in the sheet then.
function isTest(part) {
  const node = bare(part);
  if (node.type === 'call')
    return node.name === 'INDEX'
      ? Boolean(node.parts[0]) && isTest(node.parts[0])
      : /^IS[A-Z]+$/.test(node.name);
  if (COMPARES.includes(node.sign)) return true;
  return node.type !== 'table' && inside(node).some(isTest);
}
const hasTest = ({ parts: [value, list] }) =>
  Boolean(value && list) &&
  [1, true].includes(typedValue(value)) &&
  isTest(list);

const DAYS_THEMSELVES = ['TODAY', 'NOW', 'DATE'];
// Everything the rows ask about a formula.
export function lookAt(formula, program) {
  const facts = factsOf(formula, { program });
  const { wrote, nodes, calls, names, allCalls } = facts;
  const say = (node) => short(wrote(node));
  // Short enough to put in a formula of its own, without a name that only this one has.
  const asCell = (node) => {
    if (!node) return null;
    const words = wrote(node).trim();
    const hasOwn = nodes.some(
      ({ isOwn, from, to }) => isOwn && node.from <= from && to <= node.to,
    );
    return words.length > 40 || /\n/.test(words) || hasOwn ? null : words;
  };
  // One cell of a range: the first.
  const firstOf = (node) => {
    const own = bare(node);
    const words = asCell(node);
    if (!words || own.type !== 'ref' || !isRange(own)) return words;
    return isWhole(own) ? null : words.split(':')[0];
  };
  const oneCell = (node, name) => {
    const words = node && firstOf(node);
    return words ? `\`=${name}(${words})\`` : `${name} of the cell`;
  };
  const lookups = calls(...LOOKUPS);
  // One with a list to search in goes first.
  const first = lookups.find((call) => !hasTest(call)) ?? lookups[0];
  const [value, list] = first?.parts ?? [];
  const side = { VLOOKUP: 'column', HLOOKUP: 'row' }[first?.name];
  const noQuotes = sheetsWithoutQuotes(formula);
  const isOfSheet = (node) =>
    noQuotes.some(({ from, to }) => from <= node.from && node.to <= to);
  const [outer] = nodes;
  return {
    ...facts,
    formula,
    passesOn,
    givesOne:
      outer?.type === 'call' &&
      !outer.isLoose &&
      ONE_ANSWER.includes(outer.name),
    say,
    oneCell,
    // A sum to type next to a cell, such as =A2+0.
    plusZero: (node) => {
      const words = firstOf(node);
      return words ? `\`=${words}+0\`` : 'the cell + 0';
    },
    called: ({ written, name }) => short(written ?? name),
    lookups,
    value: {
      node: value,
      isDate: DAYS_THEMSELVES.includes(value && bare(value).name),
      words: value ? `the value of ${say(value)}` : 'the value',
      formula: (name) => oneCell(value, name),
    },
    list: {
      node: list,
      place: `${side ? `the first ${side} of ` : ''}${list ? say(list) : 'the range'}`,
    },
    hasConditions: lookups.length > 0 && lookups.every(hasTest),
    inCalculations: cellsInCalculations(facts),
    names: names.filter((node) => !isOfSheet(node)),
    looseNames: names.filter((node) => !node.sheet && !isOfSheet(node)),
    unknown: allCalls.filter(
      ({ name }) => !known(name) && !ALSO_KNOWN.includes(name),
    ),
    tables: nodes.filter(({ type }) => type === 'table'),
    isUsed: ({ node, parent }) =>
      (parent?.type === 'apply' && parent.what === node) ||
      (parent?.type === 'call' && TAKES_LAMBDA.includes(parent.name)),
  };
}

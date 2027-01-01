// The rows as they were opened: what each column has in it, and what it is. R7 and R9 in
// specs/pivot-planner.md. None of it is saved but the names and kinds of the columns.
import { cutText } from '../../lib/cutText.js';
import { finish } from '../../lib/readCsv.js';
import { readValue } from '../../lib/readValue.js';

export const NAME = 80;
// The page gets a turn after about this many cells.
const STEP = 5000;
// Excel keeps 15 digits of a number.
const MOST_DIGITS = 15;
const MANY = 20;

// 0 is A, and 26 is AA.
export function letterOf(index) {
  const before = Math.floor(index / 26) - 1;
  const last = String.fromCharCode(65 + (index % 26));
  return before < 0 ? last : letterOf(before) + last;
}
// Whether the tool made this name, because the column has no heading.
export const isUnnamed = (name, index) => {
  const own = `Column ${letterOf(index)}`;
  return name === own || new RegExp(`^${own} \\(\\d+\\)$`).test(name);
};

// Whether the tool made this name, because another column has the same heading.
export const isRepeated = (name, names) =>
  names.includes(/^(.+) \(\d+\)$/s.exec(name)?.[1]);

function namesOf(headings) {
  const names = [];
  // Excel sees Amount and amount as one name too.
  const used = new Set();
  for (const [index, heading] of headings.entries()) {
    const words = heading.trim().replace(/\s*[\r\n]+\s*/g, ' ');
    const first = cutText(words || `Column ${letterOf(index)}`, NAME);
    let name = first;
    for (let number = 2; used.has(name.toLowerCase()); number += 1) {
      const behind = ` (${number})`;
      name = cutText(first, NAME - behind.length) + behind;
    }
    used.add(name.toLowerCase());
    names.push(name);
  }
  return names;
}

// ---- One cell ----

// 10% is 0.1 in a sheet, and not 0.1000001.
const share = (number) => Number((number / 100).toPrecision(MOST_DIGITS));
const isCode = (text) =>
  /^\d+$/.test(text) && (/^0\d/.test(text) || text.length > MOST_DIGITS);

// { kind }: 'empty', 'number' with number and other, 'code' with number, 'date' with
// order, year, month and day, or 'text'. other: what it is in a file with a comma for
// decimals, where 12.000 is twelve thousand.
// What a sheet reads as a number too, and that people don't write: 1E+05, .5, +5 and 12.
const POWER = /^[-+]?(\d+\.?\d*|\.\d+)e[-+]?\d+$/i;
const inFull = (text) =>
  text
    .replace(/^\+\s*(?=[\d.])/, '')
    .replace(/^-\s+(?=[\d.])/, '-')
    .replace(/^(-?)\.(?=\d)/, '$10.')
    .replace(/^(-?\d+)\.$/, '$1');
// 1,250, which is 1.25 in a column with a comma for decimals.
const ONE_COMMA = /^\D*[1-9]\d{0,2},\d{3}\D*$/;
// 1,234,567 shows that the comma isn't for decimals.
const COMMAS = /,\d{3},\d{3}/;

function readCell(cell) {
  const typed = cell.trim();
  if (typed === '') return { kind: 'empty' };
  if (POWER.test(typed) && Number.isFinite(Number(typed)))
    return { kind: 'number', number: Number(typed), isShare: false };
  const text = inFull(typed);
  const read = readValue(text);
  if (read.kind === 'date') return read;
  if (read.kind !== 'number') return { kind: 'text' };
  if (isCode(text)) return { kind: 'code', number: Number(text) };
  const isShare = text.endsWith('%');
  const other = ONE_COMMA.test(text) ? read.number / 1000 : read.other;
  const own = (number) =>
    number === undefined ? undefined : isShare ? share(number) : number;
  return {
    kind: 'number',
    number: own(read.number),
    other: own(other),
    hasComma: Boolean(read.comma),
    hasPeriod: Boolean(read.period) || COMMAS.test(text),
    isShare,
  };
}

// ---- What a column is ----

export const wordsOf = (name) =>
  name
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .toLowerCase()
    .split(/[^\p{L}\p{N}%]+/u)
    .filter(Boolean);
const IDS = new Set(
  'id no number code key zip postcode phone telephone mobile sku'.split(' '),
);
const RATES = new Set(
  'average avg rate pct % percent percentage share ratio per'.split(' '),
);
const AMOUNTS = new Set(
  'amount amounts total sum sales revenue cost costs price value quantity qty paid fee budget balance hours weight units count orders'.split(
    ' ',
  ),
);
const saysRate = (words) =>
  words.some((word) => RATES.has(word) || word.endsWith('%')) ||
  /\b(price each|unit price)\b/.test(words.join(' '));

function usedAs(name, kind, { filled, all, isWhole, isYear, hasShare }) {
  const words = wordsOf(name);
  // "Total number" is an amount, and "Order #" has a number for each.
  // The "no" of "Paid (yes/no)" is no number.
  const isAnswer = words.at(-1) === 'no' && words.at(-2) === 'yes';
  const isId =
    (IDS.has(words.at(-1)) && words[0] !== 'total' && !isAnswer) ||
    /#\s*$/.test(name);
  if (isId) return kind === 'date' ? '' : 'id';
  if (kind === 'code') return 'id';
  if (kind !== 'number') return '';
  if (isYear && words.includes('year')) return 'category';
  if (saysRate(words) || hasShare) return 'rate';
  // An empty cell is no value.
  const values = [...all.values()].filter((cell) => cell.kind === 'number');
  const areDifferent = filled >= MANY && isWhole && values.length === filled;
  return areDifferent && !words.some((word) => AMOUNTS.has(word))
    ? 'id'
    : 'amount';
}

// What proves the order of the dates in a column: 'dmy', 'mdy', 'both', 'open' when nothing
// does, or '' when there is nothing to know.
const orderIn = ({ day, month, unclear }) => {
  if (day && month) return 'both';
  if (day) return 'dmy';
  if (month) return 'mdy';
  return unclear ? 'open' : '';
};

// 27-03-14 can be March 14, 2027 too, and 3/4/50 is 1950 in one sheet and 2050 in another.
const SHORT = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2})$/;
// 14-Mar-65 has its year at the end.
const NAMED = /^(?=.*[a-z]{3}).*\D(\d{2})$/i;
const isOld = (year) => Number(year) >= 30 && Number(year) < 80;
const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function yearSays(text) {
  const [all, first, second, last] = SHORT.exec(text) ?? [];
  const named = NAMED.exec(text);
  if (named) return isOld(named[1]) ? 'century' : 'end';
  if (!all) return '';
  const canLead =
    /^\d\d-\d\d-\d\d$/.test(all) &&
    Number(last) >= 1 &&
    Number(last) <= DAYS[Number(second) - 1];
  // 12-12-12 is one date in every order.
  if (canLead && !(first === second && second === last))
    return isOld(last) ? 'either' : 'front';
  return isOld(last) ? 'century' : 'end';
}

// ---- The table ----

const count = (many, kind) => {
  many[kind] = (many[kind] ?? 0) + 1;
};
// A column of the file, cell by cell: { info, add(text), close() }.
function createColumn(name) {
  const cells = new Map();
  const kinds = {};
  const orders = {};
  const seen = { filled: 0, isWhole: true, isYear: true, hasShare: false };
  let hasComma = false;
  let hasPeriod = false;
  let example = '';
  // either: its year is in front, or at the end and then in an unknown century.
  const years = { front: '', either: '', century: '', hasEnd: false };
  return {
    add(text) {
      let cell = cells.get(text);
      if (!cell) {
        cell = readCell(text);
        cells.set(text, cell);
      }
      count(kinds, cell.kind);
      if (cell.kind === 'date') {
        count(orders, cell.order);
        if (cell.order === 'unclear' && !example) example = text.trim();
        const says = yearSays(text.trim());
        if (says === 'end') years.hasEnd = true;
        else if (says) years[says] ||= text.trim();
      }
      if (cell.kind !== 'number') return;
      seen.filled += 1;
      const { number } = cell;
      if (!Number.isInteger(number)) seen.isWhole = false;
      if (!Number.isInteger(number) || number < 1900 || number > 2100)
        seen.isYear = false;
      if (cell.isShare) seen.hasShare = true;
      if (cell.hasComma) hasComma = true;
      if (cell.hasPeriod) hasPeriod = true;
    },
    close(rows) {
      const { number = 0, code = 0, date = 0, empty = 0 } = kinds;
      const filled = rows - empty;
      const isMost = (many) => many * 2 > filled;
      let kind = 'text';
      if (filled === 0) kind = 'empty';
      else if (isMost(date)) kind = 'date';
      else if (isMost(number + code)) kind = code > 0 ? 'code' : 'number';
      return {
        column: {
          name,
          kind,
          use: usedAs(name, kind, { ...seen, all: cells }),
        },
        info: {
          cells,
          hasComma,
          hasPeriod,
          empty,
          codes: code,
          order: orderIn(orders),
          example,
          // One with its year at the end shows where it is in the others.
          openYear:
            years.century || years.either || (years.hasEnd ? '' : years.front),
        },
      };
    },
  };
}

// table: { headings: [text], rows: [[text]] }. Gives { columns: [{ name, kind, use }], rows,
// unnamed, info }. unnamed: the letters of the columns without a heading. info: for each
// column what is in its cells. Yields now and then, so the page stays usable.
export function* prepareInSteps({ headings, rows }) {
  const names = namesOf(headings);
  const columns = names.map(createColumn);
  let work = 0;
  for (const [index, row] of rows.entries()) {
    columns.forEach((column, at) => column.add(row[at] ?? ''));
    work += columns.length;
    if (work < STEP) continue;
    work = 0;
    yield index;
  }
  const closed = columns.map((column) => column.close(rows.length));
  return {
    columns: closed.map(({ column }) => column),
    rows,
    unnamed: names.flatMap((name, index) =>
      headings[index].trim() === '' ? [letterOf(index)] : [],
    ),
    info: closed.map(({ info }) => info),
  };
}
export const prepare = (table) => finish(prepareInSteps(table));

// The place of a column by its name, or -1.
export const placeOf = (table, name) =>
  table.columns.findIndex((column) => column.name === name);

// What a cell is as a number, or null.
export function numberIn(table, at, text) {
  const { cells, hasComma } = table.info[at];
  const { number, other } = cells.get(text) ?? {};
  const isComma = hasComma || table.columns[at].decimals === 'comma';
  return (isComma ? (other ?? number) : number) ?? null;
}

// A number that can be read in two ways, in a column that doesn't show which one is right:
// { text, isBoth }, or null. isBoth: the column has a comma for decimals and a period too.
export function twoWays(table, at) {
  const { cells, hasComma, hasPeriod } = table.info[at];
  if (hasComma !== hasPeriod) return null;
  for (const [text, { other }] of cells) {
    if (other === undefined) continue;
    // 1,250 alone is one thousand, as in every English file.
    if (hasComma || !text.includes(',')) return { text, isBoth: hasComma };
  }
  return null;
}

// An amount such as 1.234 to ask with, when nothing in the column shows what its period is
// for, or ''. One below 0, or 12.000, only when there is no other.
export function openPeriod(table, at) {
  const twice = twoWays(table, at);
  if (!twice || twice.isBoth) return '';
  const digits = (text) => /\d[\d.]*/.exec(text)[0];
  const isGood = ([text, { number, other }]) =>
    other !== undefined &&
    number > 0 &&
    !text.includes(',') &&
    !digits(text).endsWith('.000');
  const good = [...table.info[at].cells].find(isGood);
  return digits(good?.[0] ?? twice.text);
}

// { order, isOpen, example }. order: what the values prove. isOpen: nothing does. example:
// the first value that can be two dates. isBoth: some have the day first and others the
// month.
// openYear: a date whose year nobody can be sure of, so there is nothing to ask either.
export function dateOrder(table, name) {
  const at = placeOf(table, name);
  const { order = '', example = '', openYear = '' } = table.info[at] ?? {};
  if (openYear) return { order: '', isOpen: false, openYear };
  if (order === 'both') return { order: '', isOpen: false, isBoth: true };
  if (order === 'open') return { order: '', isOpen: true, example };
  return { order, isOpen: false };
}

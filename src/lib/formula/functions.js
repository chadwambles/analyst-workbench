// The functions that the Spreadsheets tools know: from which version of Excel, whether
// Google Sheets has it, which parts it takes there, and what it does in plain words.
// Rule R9 in specs/formula-explainer.md. The words are in words.js.
import { WORDS } from './words.js';

// "[x]" can be left out, and "x..." can come again. Two or more with "..." come again
// together, such as a range with its condition.
const partsOf = (text) =>
  text
    .split(', ')
    .filter(Boolean)
    .map((part) => ({
      name: part.replace(/[[\].]/g, ''),
      optional: part.startsWith('['),
      repeats: part.includes('...'),
    }));

// Name: [parts in Excel, parts in Google Sheets when they differ], and in "since" the
// first version when it isn't in every one. null is a program without it.
const GROUPS = {
  'Adding and rounding': {
    SUM: ['value...'],
    SUMIF: ['range, condition, [range to add up]'],
    SUMIFS: ['range to add up, range..., condition...'],
    SUMPRODUCT: ['range...'],
    SUBTOTAL: ['number of the function, range...'],
    AGGREGATE: ['number of the function, what to skip, range...', null],
    PRODUCT: ['value...'],
    ROUND: ['number, decimals', 'number, [decimals]'],
    ROUNDUP: ['number, decimals', 'number, [decimals]'],
    ROUNDDOWN: ['number, decimals', 'number, [decimals]'],
    MROUND: ['number, multiple'],
    INT: ['number'],
    TRUNC: ['number, [decimals]'],
    MOD: ['number, divided by'],
    ABS: ['number'],
    CEILING: ['number, multiple', 'number, [multiple]'],
    FLOOR: ['number, multiple', 'number, [multiple]'],
    SQRT: ['number'],
    POWER: ['number, power'],
    RAND: [''],
    RANDBETWEEN: ['lowest, highest'],
  },
  'Counting and averages': {
    COUNT: ['value...'],
    COUNTA: ['value...'],
    COUNTBLANK: ['range', 'range...'],
    COUNTIF: ['range, condition'],
    COUNTIFS: ['range..., condition...'],
    AVERAGE: ['value...'],
    AVERAGEIF: ['range, condition, [range to average]'],
    AVERAGEIFS: ['range to average, range..., condition...'],
    MIN: ['value...'],
    MAX: ['value...'],
    MINIFS: ['range with the numbers, range..., condition...'],
    MAXIFS: ['range with the numbers, range..., condition...'],
    MEDIAN: ['value...'],
    LARGE: ['range, place'],
    SMALL: ['range, place'],
    RANK: ['number, range, [order]'],
    'RANK.EQ': ['number, range, [order]'],
    'STDEV.S': ['value...'],
    'PERCENTILE.INC': ['range, share'],
    COUNTUNIQUE: [null, 'value...'],
  },
  Choosing: {
    IF: ['condition, then, [otherwise]'],
    IFS: ['condition..., answer...'],
    SWITCH: ['value, case, answer, [case or otherwise]...'],
    AND: ['condition...'],
    OR: ['condition...'],
    NOT: ['condition'],
    XOR: ['condition...'],
    IFERROR: [
      'value, when there is an error',
      'value, [when there is an error]',
    ],
    IFNA: ['value, when nothing is found'],
    LET: ['name..., value..., answer'],
    LAMBDA: ['[name]..., answer'],
    CHOOSE: ['number, value...'],
  },
  'Looking up': {
    VLOOKUP: ['value to find, table, column number, [near match]'],
    HLOOKUP: ['value to find, table, row number, [near match]'],
    XLOOKUP: [
      'value to find, range to look in, range with the answers, [when nothing is found], [match mode], [search mode]',
    ],
    LOOKUP: ['value to find, range to look in, [range with the answers]'],
    INDEX: ['range, row, [column], [area]', 'range, [row], [column]'],
    MATCH: ['value to find, range to look in, [match type]'],
    XMATCH: ['value to find, range to look in, [match mode], [search mode]'],
    OFFSET: ['start, rows, columns, [height], [width]'],
    INDIRECT: ['address as text, [way of writing]'],
    ROW: ['[cell]'],
    ROWS: ['range'],
    COLUMN: ['[cell]'],
    COLUMNS: ['range'],
    FILTER: [
      'range, condition, [when nothing is found]',
      'range, condition, [condition]...',
    ],
    SORT: [
      'range, [column to sort by], [order], [by column]',
      'range, [column to sort by]..., [going up]...',
    ],
    SORTBY: [
      'range, range to sort by, [order], [range to sort by]..., [order]...',
      null,
    ],
    UNIQUE: ['range, [by column], [only once]'],
    SEQUENCE: ['rows, [columns], [start], [step]'],
    TRANSPOSE: ['range'],
  },
  Text: {
    LEFT: ['text, [how many]'],
    RIGHT: ['text, [how many]'],
    MID: ['text, start, how many'],
    LEN: ['text'],
    TRIM: ['text'],
    CLEAN: ['text'],
    UPPER: ['text'],
    LOWER: ['text'],
    PROPER: ['text'],
    FIND: ['text to find, text to look in, [start]'],
    SEARCH: ['text to find, text to look in, [start]'],
    SUBSTITUTE: ['text, old, new, [which one]'],
    REPLACE: ['text, start, how many, new'],
    CONCATENATE: ['text...'],
    CONCAT: ['text...', 'first text, second text'],
    TEXTJOIN: ['text between, leave out empty, text...'],
    TEXT: ['value, layout'],
    VALUE: ['text'],
    NUMBERVALUE: ['text, [decimal sign], [sign between thousands]', null],
    REPT: ['text, how many times'],
    EXACT: ['first text, second text'],
    CHAR: ['number'],
    TEXTBEFORE: [
      'text, sign, [which one], [letter case], [end counts], [when nothing is found]',
      null,
    ],
    TEXTAFTER: [
      'text, sign, [which one], [letter case], [end counts], [when nothing is found]',
      null,
    ],
    TEXTSPLIT: [
      'text, sign between columns, [sign between rows], [leave out empty], [letter case], [what fills gaps]',
      null,
    ],
    SPLIT: [null, 'text, signs, [split at each sign], [leave out empty]'],
    REGEXMATCH: [null, 'text, pattern'],
    REGEXEXTRACT: [
      'text, pattern, [what to give], [letter case]',
      'text, pattern',
    ],
    REGEXREPLACE: [
      'text, pattern, new, [which one], [letter case]',
      'text, pattern, new',
    ],
  },
  Dates: {
    TODAY: [''],
    NOW: [''],
    DATE: ['year, month, day'],
    DATEVALUE: ['text'],
    TIME: ['hour, minute, second'],
    YEAR: ['date'],
    MONTH: ['date'],
    DAY: ['date'],
    HOUR: ['time'],
    MINUTE: ['time'],
    WEEKDAY: ['date, [first day]'],
    WEEKNUM: ['date, [first day]'],
    ISOWEEKNUM: ['date'],
    EDATE: ['date, months'],
    EOMONTH: ['date, months'],
    DATEDIF: ['start, end, unit'],
    DAYS: ['end, start'],
    NETWORKDAYS: ['start, end, [holidays]'],
    WORKDAY: ['start, days, [holidays]'],
  },
  'Checking a cell': {
    ISBLANK: ['value'],
    ISNUMBER: ['value'],
    ISTEXT: ['value'],
    ISERROR: ['value'],
    ISNA: ['value'],
    N: ['value'],
    NA: [''],
  },
  'Google Sheets only': {
    ARRAYFORMULA: [null, 'formula'],
    QUERY: [null, 'range, query, [rows with headings]'],
    IMPORTRANGE: [null, 'address of the file, range'],
  },
};

const SINCE = {
  2010: ['AGGREGATE', 'RANK.EQ', 'STDEV.S', 'PERCENTILE.INC'],
  2013: ['XOR', 'IFNA', 'ISOWEEKNUM', 'DAYS', 'NUMBERVALUE'],
  2019: ['IFS', 'SWITCH', 'MINIFS', 'MAXIFS', 'TEXTJOIN', 'CONCAT'],
  2021: 'XLOOKUP XMATCH FILTER SORT SORTBY UNIQUE SEQUENCE LET'.split(' '),
  2024: ['LAMBDA', 'TEXTBEFORE', 'TEXTAFTER', 'TEXTSPLIT'],
  365: ['REGEXEXTRACT', 'REGEXREPLACE'],
};
const sinceOf = (name) =>
  Object.keys(SINCE).find((version) => SINCE[version].includes(name)) ?? 'all';

export const FUNCTIONS = Object.fromEntries(
  Object.entries(GROUPS).flatMap(([group, all]) =>
    Object.entries(all).map(([name, [excel, sheets = excel]]) => [
      name,
      {
        group,
        excel: excel === null ? null : sinceOf(name),
        sheets: sheets !== null,
        parts: {
          excel: excel === null ? null : partsOf(excel),
          sheets: sheets === null ? null : partsOf(sheets),
        },
        says: WORDS[name],
      },
    ]),
  ),
);

export const known = (name) =>
  Object.hasOwn(FUNCTIONS, name.toUpperCase())
    ? FUNCTIONS[name.toUpperCase()]
    : undefined;

// 365 is newer than every version with a year.
const AGE = {
  all: 0,
  2010: 1,
  2013: 2,
  2016: 3,
  2019: 4,
  2021: 5,
  2024: 6,
  365: 7,
};
export function isIn(name, program, version = '365') {
  const own = known(name);
  if (!own) return false;
  if (program === 'sheets') return own.sheets;
  return own.excel !== null && AGE[own.excel] <= AGE[version];
}

// Whether a function takes so many parts in that program. False when it isn't there.
export function fits(name, count, program) {
  const parts = known(name)?.parts[program];
  if (!parts) return false;
  const again = parts.filter(({ repeats }) => repeats);
  const least = parts.filter(({ optional }) => !optional).length;
  if (count < least) return false;
  if (again.length === 0) return count <= parts.length;
  // A range and its condition belong together.
  return again.length === 1 || again.some(({ optional }) => optional)
    ? true
    : (count - least) % again.length === 0;
}

// How many letters are wrong, missing or too many. Two that changed places are one.
function apart(one, two) {
  const rows = [Array.from({ length: two.length + 1 }, (_, index) => index)];
  for (let i = 1; i <= one.length; i += 1) {
    rows.push([i]);
    for (let j = 1; j <= two.length; j += 1) {
      const swapped =
        i > 1 &&
        j > 1 &&
        one[i - 1] === two[j - 2] &&
        one[i - 2] === two[j - 1];
      rows[i].push(
        Math.min(
          rows[i - 1][j] + 1,
          rows[i][j - 1] + 1,
          rows[i - 1][j - 1] + Number(one[i - 1] !== two[j - 1]),
          swapped ? rows[i - 2][j - 2] + 1 : Infinity,
        ),
      );
    }
  }
  return rows.at(-1).at(-1);
}

// "Did you mean VLOOKUP?" A short name is too close to too many others.
export function likelyMeant(name) {
  const typed = name.toUpperCase();
  if (typed.length < 4 || known(typed)) return [];
  return Object.keys(FUNCTIONS)
    .filter(
      (one) =>
        one.length >= 4 &&
        Math.abs(one.length - typed.length) <= 1 &&
        apart(typed, one) === 1,
    )
    .slice(0, 2);
}

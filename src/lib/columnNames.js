// The names of the columns of a file that a visitor opened, for the tools that keep
// what was chosen for each.
import { cutText } from './cutText.js';
import { readValue } from './readValue.js';
import { isFilled } from './sheet/work.js';

export const NAME_LIMIT = 200;

// table: from readCsv.js. No two names are the same.
export function namesOf({ headings }) {
  const names = new Set();
  for (const [index, heading] of headings.entries()) {
    const words = heading.trim().replace(/\s*[\r\n]+\s*/g, ' ');
    const first = cutText(words || `Column ${index + 1}`, NAME_LIMIT);
    let name = first;
    for (let number = 2; names.has(name); number += 1) {
      const behind = ` (${number})`;
      name = cutText(first, NAME_LIMIT - behind.length) + behind;
    }
    names.add(name);
  }
  return [...names];
}

// A file without headings has the first of its rows there instead.
const CONTACT = /[^\s@]@[^\s@]+\.[^\s@]|^[+(]?\d[\d\s().-]{6,}$/;
// table: { headings }
export const looksLikeData = ({ headings }) =>
  headings.some(
    (heading) => CONTACT.test(heading) || readValue(heading).kind === 'date',
  );

// Whether the first row of a table is probably no row with headings. columns: the names, which
// are saved. A year
// or a week can be a heading, next to one in words.
const isNumber = (text) => readValue(text).kind === 'number';
const isYearOrWeek = (text) =>
  /^(?:19|20)\d\d$/.test(text) || /^[1-9]$|^[1-4]\d$|^5[0-3]$/.test(text);
// P-01 above P-02, or USD 1377.09 above USD 48: letters and numbers in the same places as in
// the row under it.
const shapeOf = (text) =>
  /\d/.test(text) && /\p{L}/u.test(text)
    ? text
        .trim()
        .replace(/\p{L}/gu, 'a')
        .replace(/\d[\d.,]*/g, '9')
    : null;
const isLikeNext = (name, index, rows) => {
  const next = rows.find((cells) => isFilled(cells[index] ?? ''));
  const shape = shapeOf(name);
  return shape !== null && next !== undefined && shape === shapeOf(next[index]);
};
// North above North: the name of a column isn't one of its values.
const isOneOf = (name, index, rows) => {
  const plain = (text) => text.trim().toLowerCase();
  return (
    /\p{L}/u.test(name) &&
    rows.some((cells) => plain(cells[index] ?? '') === plain(name))
  );
};
// An account, an order, an amount or a phone number with words around it: four digits or
// more in a row, or six in all, that aren't a year or 31-60 days. Or a whole date in words, or an address.
const WORD_MONTH =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAY = '\\d{1,2}(?:st|nd|rd|th)?';
const WORD_DATE = new RegExp(
  `\\b(?:${WORD_MONTH}\\.?\\s+${DAY}|${DAY}\\s+(?:of\\s+)?${WORD_MONTH})\\b.*\\d{2}`,
  'i',
);
const STREET =
  /^\d+\w?\s.*\s(?:street|st|road|rd|lane|ln|avenue|ave|drive|dr|court|way|boulevard|blvd|place|square)\b/i;
// 04/03/1981 or 1981-03-04, also behind a name.
const DATE_IN = /(?<!\d)\d{1,4}([-/.])\d{1,2}\1\d{1,4}(?!\d)/;
function hasLongNumber(text) {
  const left = text
    .replace(/(?<!\d)(?:19|20)\d\d(?!\d)/g, '')
    // 121-180 days
    .replace(/(?<![\d-])\d{1,3} ?- ?\d{1,3}(?![\d-])/g, '');
  const digits = (one) => one.replace(/\D/g, '').length;
  return (
    digits(left) >= 6 ||
    (left.match(/\d[\d.,]*/g) ?? []).some((one) => digits(one) >= 4)
  );
}
const isOfSomebody = (text) =>
  hasLongNumber(text) ||
  DATE_IN.test(text) ||
  WORD_DATE.test(text) ||
  STREET.test(text);
// A title above the headings: the only thing in its row, and there is more under it. In a
// table of two columns, one heading can be empty, so there it has to be a phrase.
const isTitle = (columns, rows) =>
  (columns.length > 2 || /\S\s+\S+\s+\S/.test(columns[0])) &&
  columns.length > 1 &&
  columns.slice(1).every((name) => /^Column (?:[A-Z]{1,3}|\d+)$/.test(name)) &&
  rows.some((cells) => cells.slice(1).some((cell) => isFilled(cell ?? '')));
export const hasNoHeadings = ({ columns, rows = [] }) =>
  columns.some(isOfSomebody) ||
  isTitle(columns, rows) ||
  columns.some((name, index) => isOneOf(name, index, rows)) ||
  columns.some((name, index) => isLikeNext(name, index, rows)) ||
  looksLikeData({ headings: columns }) ||
  columns.every(isNumber) ||
  columns.some((name) => isNumber(name) && !isYearOrWeek(name));

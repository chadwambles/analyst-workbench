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
export const hasNoHeadings = ({ columns, rows = [] }) =>
  columns.some((name, index) => isOneOf(name, index, rows)) ||
  columns.some((name, index) => isLikeNext(name, index, rows)) ||
  looksLikeData({ headings: columns }) ||
  columns.every(isNumber) ||
  columns.some((name) => isNumber(name) && !isYearOrWeek(name));

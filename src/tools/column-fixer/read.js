// Reading a pasted column, one value on each line. R7 in specs/column-fixer.md.
import { looksLikeDate } from './dates.js';
import { looksLikeNumber } from './numbers.js';

export const MAX_LINES = 10_000;
export const MAX_LINE = 100;

// Spaces that don't show, which copies from websites and accounting systems have.
const HIDDEN = /[\u00a0\u202f\u2009]/g;
export const tidy = (value) =>
  value.replace(HIDDEN, ' ').replace(/ {2,}/g, ' ').trim();

export const isEmpty = (value) => tidy(value) === '';
// A text without a digit on the first line.
export const isHeading = (value, index) =>
  index === 0 && !isEmpty(value) && /\p{L}/u.test(value) && !/\d/.test(value);

export function readValues(text) {
  if (text.trim() === '' && !text.includes('\n')) return { values: [] };
  if (text.includes('\t'))
    return { problem: "That's more than one column. Paste one at a time." };
  const values = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
  if (values.length > MAX_LINES)
    return {
      problem: `That's ${values.length.toLocaleString('en-US')} lines, and 10,000 fit. Nothing was read. Paste a part of it.`,
    };
  const long = values.findIndex((value) => value.length > MAX_LINE);
  if (long !== -1)
    return {
      problem: `Line ${(long + 1).toLocaleString('en-US')} is longer than 100 characters. Nothing was read. Is it one column of dates or numbers?`,
    };
  return { values };
}

// At least 9 of 10 can only be one of the two.
export function suggestKind(values) {
  const counted = values
    .filter((value, index) => !isEmpty(value) && !isHeading(value, index))
    .map(tidy);
  if (counted.length === 0) return '';
  const only = (is, isnt) =>
    counted.filter((value) => is(value) && !isnt(value)).length * 10 >=
    counted.length * 9;
  if (only(looksLikeDate, looksLikeNumber)) return 'date';
  return only(looksLikeNumber, looksLikeDate) ? 'number' : '';
}

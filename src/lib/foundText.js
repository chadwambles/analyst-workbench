// "Copy what was found": the findings of a tool as plain text, for an email or a note.
// Every line starts with a word of the site or with "•", so nothing in it is a formula when
// it is pasted in a sheet.
import { cutText } from './cutText.js';

const MOST = 50;
const LONG = 40;

// On one line, and without the signs that turn the direction of what comes after them.
export const onOneLine = (text) =>
  text
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .trim();
export function shortValue(value) {
  const text = onOneLine(value);
  return text.length > LONG ? `${cutText(text, LONG)}...` : text;
}
// The first 50, "and 12 more".
export function manyValues(values, say = shortValue) {
  const more = values.length - MOST;
  const words = values.slice(0, MOST).map(say).join('; ');
  return more > 0 ? `${words} and ${more.toLocaleString('en-US')} more` : words;
}

// findings: the lines, each a text or [text, a line under it]. reason: [label, words].
// last: a line at the end, or nothing.
export function textOf({ title, findings, reason, last }) {
  const lines = findings.flatMap((one) => {
    const [words, under] = Array.isArray(one) ? one : [one];
    return [`• ${onOneLine(words)}`, ...(under ? [onOneLine(under)] : [])];
  });
  const why = reason?.[1].trim() && onOneLine(`${reason[0]}: ${reason[1]}`);
  return [
    `What was found in "${onOneLine(title)}"`,
    lines.join('\n'),
    why,
    last,
  ]
    .filter(Boolean)
    .join('\n\n')
    .concat('\n');
}

export const HAS_VALUES = 'The copy has values from your sheet.';
export const NO_VALUES = 'The copy has no values from your sheet.';
export const ROWS_GONE = 'Your rows are gone, so the copy has no values.';
export const LAST = "The rows weren't open any more, so this has no values.";
// There is nothing to say yet.
export const NOTHING = { text: '', line: '' };

// The names of the columns of a file that a visitor opened, for the tools that keep
// what was chosen for each.
import { cutText } from './cutText.js';
import { readValue } from './readValue.js';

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
export const looksLikeData = ({ headings }) =>
  headings.some(
    (heading) => CONTACT.test(heading) || readValue(heading).kind === 'date',
  );

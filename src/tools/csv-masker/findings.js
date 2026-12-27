// R12 and R12a in specs/csv-masker.md: the check in words. The lines
// about the matches are only for the page. The others have no value of the file in them.
import { saysText } from './look.js';
import { inQuotes } from '../../lib/words.js';
import { isOutOfDate, numberOf } from './mask.js';
import { isLessExact } from './sheet.js';

const inWords = (count) => count.toLocaleString('en-US');
const rows = (count) => `${inWords(count)} ${count === 1 ? 'row' : 'rows'}`;
const MOST_NAMED = 20;
const list = (names) =>
  names.length > MOST_NAMED
    ? `${names.slice(0, MOST_NAMED).join(', ')} and ${names.length - MOST_NAMED} more`
    : names.join(', ');

function aboutUnique({ unique, file, columns }) {
  const shown = columns.filter(({ alone }) => numberOf(alone) !== null);
  if (shown.length === 0) {
    return 'Every column is masked or removed, so no row stands out by its values.';
  }
  const count = numberOf(unique);
  if (count === 0) {
    return 'No row stands out. Every mix of kept values appears at least twice.';
  }
  const [all] = file.match(/^[\d,]+ rows?/) ?? [];
  const of = all ? ` of ${all}` : count === 1 ? ' row' : ' rows';
  const names = list(shown.map(({ name }) => name.trim()));
  return `${inWords(count)}${of} ${count === 1 ? 'has' : 'have'} a mix of values that no other row has: ${names}.`;
}

// What the check can miss. The page says it before any download.
export const CAN_MISS = [
  'Nicknames, initials, and names that are cut off or spelled in another way',
  'Some usernames, such as "rgarcial" for Raj Garcialopez, or one of 3 letters in a sentence',
  'Names inside longer words, such as "Priyas-iPhone" for Priya, and names written without spaces',
  'Numbers of fewer than 5 digits, such as an extension, and numbers inside longer numbers',
  'Part of a number that you hide, such as its first digits or its last 6',
  'The last digits of a number in a sentence, unless a word such as "ending" comes before them',
  "A name next to a number or other text, in a column that doesn't look like names",
  'Parts of an address, such as a street or a name, and an address with other abbreviations',
  'Part of a birth date, and birth dates saved as a plain number or with the month in another language',
  "Dates, unless the heading says that they're birth dates",
  'Part of a hidden email address, such as the website after the "@"',
  'Garbled text, and text that is coded or scrambled',
  'Last names that are also a word for who someone is, such as "Parent" or "Driver"',
  'People who are named only in notes and other typed text',
  'The exact values of a column that you only make less exact',
  "Anyone who isn't in a column you hide",
];

const VALUES = {
  email: 'email address',
  phone: 'phone number',
  card: 'card number',
  id: 'ID',
  name: 'name',
  address: 'address',
};
const WHAT = {
  birth: "It's a birth date that you hide.",
  common: "It could be a name that you hide. It's also a short or common word.",
  part: "It's part of a name that you hide.",
  username:
    'It looks like a username from a name or an email address that you hide.',
  last4: "It's the last 4 digits of a number that you hide.",
  end: "It's the end of a number that you hide.",
  tail: "It's a phone number that you hide, without its area code.",
  number: "It's a number that you hide, with something around it.",
};
export const whatItIs = ({ kind, value }) =>
  WHAT[kind] ??
  `It's a whole ${VALUES[value] ?? 'value'} that you hide${value === 'phone' ? ', or a number written like one' : ''}.`;

const numberList = (numbers) => {
  const all = numbers.map(inWords);
  return all.length < 2
    ? all.join('')
    : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`;
};
// most: how many rows to name.
export function rowsOf({ rows: all, inHeading }, most = Infinity) {
  if (all.length === 0) return 'The heading';
  const more = all.length - most;
  const some = more > 0 ? all.slice(0, most) : all;
  const words =
    more > 0
      ? `Rows ${some.map(inWords).join(', ')} and ${inWords(more)} more`
      : `${all.length === 1 ? 'Row' : 'Rows'} ${numberList(some)}`;
  return inHeading ? `The heading, and ${words.toLowerCase()}` : words;
}
export const sameRowLine = ({ sameRows }, most = Infinity) => {
  if (sameRows.length === 0) return '';
  const more = sameRows.length - most;
  const which =
    more > 0
      ? `rows ${sameRows.slice(0, most).map(inWords).join(', ')} and ${inWords(more)} more`
      : `${sameRows.length === 1 ? 'row' : 'rows'} ${numberList(sameRows)}`;
  return `In ${which}, the value you hide is in the same row. So it's probably no coincidence.`;
};

const quoted = (columns) => {
  const all = columns.slice(0, MOST_NAMED).map(({ name }) => inQuotes(name));
  const more = columns.length - all.length;
  if (more > 0) return `${all.join(', ')} and ${more} more`;
  return all.length < 2
    ? all.join('')
    : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`;
};
const typed = (columns) =>
  columns.length === 0
    ? []
    : [
        `People typed the text in ${quoted(columns)}. Names in it weren't looked for in the other columns.`,
      ];
function notLookedFor(columns) {
  if (columns.length === 0) return [];
  const [verb, has] =
    columns.length === 1
      ? ["is removed and wasn't", 'it has']
      : ["are removed and weren't", 'one has'];
  return [
    `${quoted(columns)} ${verb} looked for in the other columns. If ${has} names or numbers in it, choose "Mask" and check the copy. Then you can remove it.`,
  ];
}

// answered: how many matches were called a coincidence on this page.
// names: the headings of the file that is open, or []. Null without a check that
// still fits the choices.
export function linesOf(plan, names, answered = 0) {
  if (isOutOfDate(plan)) return null;
  const { columns } = plan;
  const notInFile = columns
    .map(({ name }) => name.trim())
    .filter((name) => names.length > 0 && !names.includes(name));
  const isInFile = (name) => !notInFile.includes(name.trim());
  return [
    aboutUnique(plan),
    ...columns
      .filter(({ use, hidden }) => use !== 'remove' && numberOf(hidden) > 0)
      .map(({ name, use, hidden }) =>
        use === 'mask'
          ? `The heading ${inQuotes(name)} may show something that you hide.`
          : `${name.trim()}: ${rows(numberOf(hidden))} may still show something that you hide.`,
      ),
    ...(answered > 0
      ? [
          `You called ${answered === 1 ? '1 match' : `${inWords(answered)} matches`} a coincidence.`,
        ]
      : []),
    ...columns
      .filter(({ alone }) => numberOf(alone) > 0)
      .map(
        ({ name, alone }) =>
          `${name.trim()}: ${rows(numberOf(alone))} ${numberOf(alone) === 1 ? 'has' : 'have'} a value that no other row has.`,
      ),
    ...columns
      .filter(({ use, unread }) => isLessExact(use) && numberOf(unread) > 0)
      .map(
        ({ name, unread }) =>
          `In ${name.trim()}, ${inWords(numberOf(unread))} ${numberOf(unread) === 1 ? 'value' : 'values'} couldn't be read, so the copy says "(hidden)" instead.`,
      ),
    ...typed(
      columns.filter(
        ({ name, use, found }) =>
          (use === 'mask' || use === 'remove') &&
          (found === 'text' ||
            (!['', 'name'].includes(found) && saysText(name))) &&
          isInFile(name),
      ),
    ),
    ...notLookedFor(
      columns.filter(
        ({ name, use, found }) =>
          use === 'remove' && found === '' && isInFile(name),
      ),
    ),
    ...(notInFile.length > 0 ? [`Not in this file: ${list(notInFile)}.`] : []),
  ];
}

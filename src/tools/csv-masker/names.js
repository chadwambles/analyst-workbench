// R12a in specs/csv-masker.md: what the parts of a hidden name are, and which usernames
// can be made from them.
import { SHARED } from './everyday.js';
import { isJoined, plain, spaced, wordsIn } from './plain.js';

export const TITLES = new Set(
  'dr mr mrs ms miss mx prof sir rev hon'.split(' '),
);
export const ENDS = new Set(
  'jr sr ii iii iv md phd esq rn dds cpa mba dvm'.split(' '),
);
// "Maria de la Cruz" and "Anna van der Berg".
const LINKS = new Set(
  'de del della der den di da das dos du la las les los von vom zu zur ter ten bin bint ibn abu el y e santa st'.split(
    ' ',
  ),
);
// These are names too, so they only link words in the middle: "Van Nguyen".
const LINKS_BETWEEN = new Set('al ben do le lo san van'.split(' '));
export const EMAIL = /[^\s<>()[\]:;,"']+@[^\s<>()[\]:;,"']+/g;
const MOST_UNITS = 6;

// "O'Brien" is one word, and "Garcia-Lopez" is one word and two.
const isWord = (text) => /^\p{L}+$/u.test(text);
const unitsIn = (text) =>
  text
    .replace(/(\p{L})['\u2019\u02BC`\u00B4](?=\p{L})/gu, '$1')
    .split(/[\s.\u00A0]+/)
    .map(wordsIn)
    .filter((words) => words.length > 0)
    .filter(
      (words) =>
        words.every(isWord) &&
        !(words.length === 1 && (TITLES.has(words[0]) || ENDS.has(words[0]))),
    )
    .slice(0, MOST_UNITS);
const isLong = (words) => words.join('').length > 1;
const longOnes = (units) => units.filter(isLong).length;

// The names in a cell of a column with names, each as units: a unit is a list of words
// that belong together.
export function namesIn(text) {
  const inBrackets = [...text.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)].map(
    ([, round, square]) => unitsIn((round ?? square).replace(EMAIL, ' ')),
  );
  const outside = text
    .replace(/<[^>]*>|\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(EMAIL, ' ');
  const names = inBrackets.filter((units) => longOnes(units) > 1);
  for (const one of outside.split(/[;|\n/&]|\band\b/i)) {
    const pieces = one.split(/:|\s[-\u2013\u2014]\s|\s{3,}/);
    for (const piece of pieces) {
      const parts = piece
        .split(',')
        .map(unitsIn)
        .filter((units) => units.length > 0);
      const [first, second, ...rest] = parts;
      if (!first) continue;
      if (second && longOnes(first) === 1 && first.length === 1) {
        // "Okonkwo, Mary".
        names.push([...second, ...first]);
        rest.forEach((units) => names.push(units));
      } else if (parts.length === 1 && pieces.length === 1) {
        names.push(first);
      } else {
        names.push(...parts.filter((units) => longOnes(units) > 1));
        // "Garcia Lopez, Maria". In "Ann Lee, Manager" the last word is no name, but
        // nobody can tell, so the visitor is asked about it.
        if (parts.length === 2 && pieces.length === 1) {
          names.push([...second, ...first]);
        }
      }
    }
  }
  return names;
}

// Two to four words with only letters, in a column that may have names.
export const looksLikeNames = (units) =>
  longOnes(units) > 1 && units.length <= 4;

// What to look for: { words, usernames, joined }. joined: names in a script without
// spaces, which are looked for letter by letter.
export function addNames(units, { words, usernames, joined }) {
  // One unit is also each of its words, and "van der Berg" is also "vanderberg".
  const all = [];
  let links = '';
  for (const [at, unit] of units.entries()) {
    const whole = unit.join('');
    const isLink =
      (LINKS.has(whole) && at < units.length - 1) ||
      (LINKS_BETWEEN.has(whole) && at > 0 && at < units.length - 1);
    if (unit.length === 1 && isLink) {
      links += whole;
      continue;
    }
    if (isJoined(whole)) {
      if (whole.length >= 3) joined.add(whole);
      continue;
    }
    const forms = new Set([whole, ...unit.filter((word) => word.length > 1)]);
    for (const form of forms) if (form.length > 1) words.add(form);
    if (links) forms.add(links + whole);
    all.push([...forms]);
    links = '';
  }
  for (const [at, some] of all.entries()) {
    for (let next = at + 1; next < all.length; next += 1) {
      const middle =
        next - at === 2 && all[at + 1][0] ? ['', all[at + 1][0][0]] : [''];
      for (const a of some) {
        for (const b of all[next]) {
          for (const m of middle) {
            for (const name of [
              a[0] + m + b,
              b + a[0] + m,
              b[0] + m + a,
              a + m + b[0],
              m && a + m + b,
            ]) {
              if (name && name.length >= 4) usernames.add(name);
            }
          }
        }
      }
    }
  }
}

// The part of an email address before the "@".
export function addAddress(email, found) {
  const local = plain(email.split('@')[0]).replace(/\+.*$/, '');
  const parts = wordsIn(local);
  const whole = parts.join('').replace(/\d+$/, '');
  if (SHARED.has(whole) || parts.some((part) => SHARED.has(part))) return;
  if (whole.length >= 5 && /\p{L}/u.test(whole)) found.usernames.add(whole);
  const letters = parts
    .map((part) => part.replace(/\d+$/, ''))
    .filter((part) => part.length > 0);
  if (!letters.every(isWord)) return;
  if (letters.length > 1) {
    if (letters.every((part) => part.length > 1)) {
      addNames(
        letters.map((part) => [part]),
        found,
      );
    } else {
      letters
        .filter((part) => part.length >= 4)
        .forEach((part) => found.words.add(part));
    }
  }
}

// The headings of a name that is in more columns: { first: 'first', rest: 'patient' }.
const PARTS = [
  ['first', /\b(?:first|given|fore|christian|f)(?: ?names?)?\b/],
  ['middle', /\b(?:middle|m)(?: ?(?:names?|initials?))?\b/],
  ['last', /\b(?:last|family|sur|l|second)(?: ?names?)?\b/],
];
const asWords = (heading) =>
  spaced(heading)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(f|m|l)(name)$/, '$1 $2');
export function partOfName(heading) {
  const words = asWords(heading);
  for (const [part, pattern] of PARTS) {
    if (!pattern.test(words)) continue;
    const rest = words
      .replace(pattern, ' ')
      .replace(/\bnames?\b/, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return { part, rest };
  }
  return null;
}
// Lists of columns that make one name together, in the order first, middle, last.
export function nameGroups(columns) {
  const groups = new Map();
  for (const column of columns) {
    const own = partOfName(column.name);
    if (!own) continue;
    if (!groups.has(own.rest)) groups.set(own.rest, {});
    groups.get(own.rest)[own.part] ??= column;
  }
  return [...groups.values()]
    .map(({ first, middle, last }) => [first, middle, last].filter(Boolean))
    .filter(
      (group) =>
        group.length > 1 && group.some((column) => column.isHidden === true),
    );
}

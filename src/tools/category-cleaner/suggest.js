// R9 and R10 in specs/category-cleaner.md: spellings that look alike. It compares
// letters, and doesn't know what a word means.
import { cutText } from '../../lib/cutText.js';
import { isFilled } from '../../lib/sheet/work.js';
import { byCount, countOf, hasGroup, nameOf } from './spellings.js';

const FEWEST = 5;
const FEWEST_IN_WORD = 4;

// What is compared of a text.
// Letters, digits and the marks that make something else of it: C and C++, <50 and
// >50, 5% and 5. What stands between two digits counts too, as in 1.5 and 15, and
// so does a minus sign at the end or before a number, as in A- and -5. The rest is left out.
const WORDS =
  /[\p{L}\p{M}\p{N}+#<>=≤≥~%$€£¥]+|(?<=\p{N})[^\p{L}\p{N}]+(?=\p{N})|(?<=[\p{L}\p{N}])-$|(?<![\p{L}\p{N}])-(?=\p{N})/gu;
const known = new Map();
function traitsOf(text) {
  if (!known.has(text)) {
    // A page that stays open doesn't have to keep every text.
    if (known.size > 5000) known.clear();
    const plain = text
      .normalize('NFKD')
      // Accents. In other alphabets, such marks are letters.
      .replace(/(?<=[\p{Script=Latin}\p{Script=Greek}])[\u0300-\u036f]+/gu, '')
      .toLowerCase()
      .replaceAll('&', ' and ')
      .trim();
    const words = (plain.match(WORDS) ?? []).map((word) => word.trim() || ' ');
    known.set(text, {
      key: words.join('') || plain,
      hasLetters: words.length > 0,
      words,
      digits: words.join('').replace(/[\p{L}\p{M}]/gu, ''),
    });
  }
  return known.get(text);
}
export const lettersOf = (text) => traitsOf(text).key;

// One letter added, missing or different, or two next to each other swapped.
function isOneApart(a, b) {
  const [long, short] = [a, b]
    .map((text) => [...text])
    .sort((one, two) => two.length - one.length);
  if (long.length - short.length > 1) return false;
  let at = 0;
  while (at < short.length && long[at] === short[at]) at += 1;
  const rest = (letters, from) => letters.slice(from).join('');
  if (long.length > short.length) return rest(long, at + 1) === rest(short, at);
  return (
    rest(long, at + 1) === rest(short, at + 1) ||
    (long[at] === short[at + 1] &&
      long[at + 1] === short[at] &&
      rest(long, at + 2) === rest(short, at + 2))
  );
}

function isTyping(a, b) {
  const [one, two] = [traitsOf(a), traitsOf(b)];
  if (
    !one.hasLetters ||
    !two.hasLetters ||
    Math.min(one.key.length, two.key.length) < FEWEST ||
    Math.abs(one.key.length - two.key.length) > 2 ||
    one.digits !== two.digits
  ) {
    return false;
  }
  if (one.words.length === two.words.length) {
    const isShort = one.words.some(
      (word, index) =>
        word !== two.words[index] &&
        Math.min([...word].length, [...two.words[index]].length) <
          FEWEST_IN_WORD,
    );
    if (isShort) return false;
  }
  return isOneApart(one.key, two.key);
}

// 'letters', 'typing' or null.
export function looksLike(a, b) {
  if (lettersOf(a) === lettersOf(b)) return 'letters';
  return isTyping(a, b) ? 'typing' : null;
}

// The first of these that has a text like this one: { place, why }. places: [{ texts }]
function placeFor(text, places) {
  for (const why of ['letters', 'typing']) {
    const place = places.find(({ texts }) =>
      texts.some((one) => looksLike(one, text) === why),
    );
    if (place) return { place, why };
  }
  return null;
}

function findSuggestions({ spellings }) {
  const groups = new Map();
  for (const row of spellings.filter(hasGroup)) {
    const name = nameOf(row);
    if (!groups.has(name)) {
      groups.set(name, { group: name, isNew: false, texts: [name], rows: [] });
    }
    groups.get(name).texts.push(row.spelling);
  }
  const old = [...groups.values()].map((one) => ({
    ...one,
    texts: [...new Set(one.texts.filter(isFilled))],
  }));
  const fresh = [];
  for (const row of byCount(
    spellings.filter((one) => !hasGroup(one) && isFilled(one.spelling)),
  )) {
    const text = row.spelling.trim();
    const found = placeFor(text, old) ?? placeFor(text, fresh);
    if (found) {
      found.place.rows.push(row);
      if (found.why === 'typing') found.place.why = 'typing';
    } else {
      fresh.push({
        group: cutText(text, 200).trim(),
        isNew: true,
        texts: [text],
        rows: [row],
      });
    }
  }
  const sizeOf = ({ rows }) =>
    rows.reduce((all, row) => all + (countOf(row) ?? 0), 0);
  return [...old, ...fresh]
    .filter(({ isNew, rows }) => rows.length > (isNew ? 1 : 0))
    .sort((a, b) => sizeOf(b) - sizeOf(a))
    .map(({ group, isNew, why = 'letters', rows }) => ({
      group,
      isNew,
      why,
      ids: rows.map(({ id }) => id),
    }));
}

// A cleanup is asked many times for the same, and never changes in place.
const kept = new WeakMap();
export function suggestionsOf(cleanup) {
  const { spellings } = cleanup;
  if (!kept.has(spellings)) kept.set(spellings, findSuggestions(cleanup));
  return kept.get(spellings);
}

// groupFor(row): the new name of its group.
export const withGroups = (cleanup, ids, groupFor) => {
  const chosen = new Set(ids);
  return {
    ...cleanup,
    spellings: cleanup.spellings.map((row) =>
      chosen.has(row.id) ? { ...row, group: groupFor(row) } : row,
    ),
  };
};
export const ownName = ({ spelling }) => cutText(spelling.trim(), 200).trim();

export const accept = (cleanup, { ids, group }) =>
  withGroups(cleanup, ids, () => group);
// A spelling can be the name of the very group that it is kept apart from.
export const keepApart = (cleanup, { ids, group, isNew }) =>
  withGroups(cleanup, ids, (row) => {
    const name = ownName(row);
    return !isNew && name === group ? `${cutText(name, 196)} (2)` : name;
  });
export const acceptLetters = (cleanup) =>
  suggestionsOf(cleanup)
    .filter(({ why }) => why === 'letters')
    .reduce(accept, cleanup);

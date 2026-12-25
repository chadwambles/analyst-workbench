// The rules about words from specs/data-dictionary.md, R7 to R11 and R13. They
// compare words, and never suggest a meaning.
import { isFilled, plain } from '../../lib/sheet/work.js';

// R9. They say nothing about a term.
const SMALL = new Set(
  (
    'a an and any are as at be by each every for from has have how in is it its of on or our ' +
    'that the their this to was we what when where which who with your ' +
    'called column field term value word'
  ).split(' '),
);
const ARTICLES = new Set(['a', 'an', 'the']);

const straight = (text) => text.normalize('NFC').replaceAll('\u2019', "'");
const wordsIn = (text) => text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
// "orders" and "order's" are "order".
const withoutS = (word) =>
  word.replace(/^'+|'+$/g, '').replace(/(?<=.)'?s$/, '');
// "customerId" is two words, and so is "customer_id".
const stems = (text) =>
  wordsIn(straight(text).replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2'));

function repeats(term, meaning) {
  const known = new Set(stems(term).map(withoutS));
  const left = stems(meaning)
    .filter((word) => !SMALL.has(word) && !SMALL.has(withoutS(word)))
    .map(withoutS)
    .filter(Boolean);
  return left.length > 0 && left.every((word) => known.has(word));
}

// R10. Two meanings with the same one are the same. "< 5" and "> 5" are not, and
// neither are "1.5" and "15", ".5" and "5", or "5" and "5%".
const EDGES =
  /^(?:[,;:!?"'()\u2018\u201c\u201d\u2026]|\.(?!\p{N}))+|[.,;:!?"'()\u2018\u201c\u201d\u2026]+$/gu;
// "Group A" keeps its A.
const isArticle = (word, index) =>
  ARTICLES.has(word.toLowerCase()) && !(word === 'A' && index > 0);
const meaningKey = (meaning) =>
  straight(meaning)
    .split(/\s+/)
    .map((word) => word.replace(EDGES, ''))
    .filter(Boolean)
    .filter((word, index) => !isArticle(word, index))
    .join(' ')
    .toLowerCase() || plain(meaning);

// R11. The codes that nobody explained.
export function codesWithoutMeaning(codes) {
  const parts = codes.split(codes.includes(';') ? ';' : ',').filter(isFilled);
  return parts.flatMap((part) => {
    const at = part.indexOf('=');
    const code = (at === -1 ? part : part.slice(0, at)).trim();
    const meaning = at === -1 ? '' : part.slice(at + 1);
    if (code === '') return [part.trim()];
    return isFilled(meaning) && plain(meaning) !== plain(code) ? [] : [code];
  });
}

function work(terms) {
  // The first term with each name, with each name and meaning, and each meaning.
  const names = new Map();
  const both = new Map();
  const meanings = new Map();
  return terms.map(({ term, meaning, codes }, index) => {
    const found = [];
    let twin; // The same term with the same meaning, higher in the list.
    if (isFilled(term) && isFilled(meaning)) {
      const name = plain(term);
      const says = meaningKey(meaning);
      const same = `${name}\n${says}`;
      const isNew = !names.has(name);
      twin = both.get(same);
      if (twin === undefined) both.set(same, index);
      if (!isNew && twin === undefined)
        found.push({ kind: 'twoMeanings', other: names.get(name) });
      if (repeats(term, meaning)) found.push({ kind: 'repeats' });
      if (isNew) {
        if (meanings.has(says))
          found.push({ kind: 'sameMeaning', other: meanings.get(says) });
        else meanings.set(says, index);
        names.set(name, index);
      }
    }
    const missing = codesWithoutMeaning(codes);
    if (missing.length > 0) found.push({ kind: 'noCode', codes: missing });
    if (twin !== undefined) found.push({ kind: 'duplicate', other: twin });
    return found;
  });
}

const known = new WeakMap();

// For each term what was found, as [{ kind, other, codes }], in the order of R7.
// other: the place of the term it clashes with. The same list is worked out
// once, because the screen asks for it in several places at each letter typed.
export function findingsOf(terms) {
  if (!known.has(terms)) known.set(terms, work(terms));
  return known.get(terms);
}

const quoted = (codes) => codes.map((code) => `"${code}"`).join(', ');

const LINES = {
  twoMeanings: ({ other }) =>
    `Two meanings: term ${other + 1} says something else. Which one is right?`,
  repeats: () => 'Repeats the term. What would someone new get wrong?',
  sameMeaning: ({ other }, terms) =>
    `Same meaning as "${terms[other].term.trim()}", term ${other + 1}. Which word will you use?`,
  noCode: ({ codes }) =>
    codes.length === 1
      ? `No meaning for the code ${quoted(codes)}. What does it stand for?`
      : `No meaning for the codes ${quoted(codes)}. What do they stand for?`,
  duplicate: ({ other }) => `The same as term ${other + 1}. Which one stays?`,
};

// R13.
export const lineOf = (finding, terms) => LINES[finding.kind](finding, terms);

const SHORT = {
  twoMeanings: () => 'Two meanings',
  repeats: () => 'Repeats the term',
  sameMeaning: ({ other }, terms) =>
    `Same meaning as "${terms[other].term.trim()}"`,
  noCode: ({ codes }) =>
    `No meaning for the ${codes.length === 1 ? 'code' : 'codes'} ${quoted(codes)}`,
  duplicate: () => 'Duplicate',
};

// For the exports.
export const foundWords = (terms, index) =>
  findingsOf(terms)
    [index].map((finding) => SHORT[finding.kind](finding, terms))
    .join('; ');

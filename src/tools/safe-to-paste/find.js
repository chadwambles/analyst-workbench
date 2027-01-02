// What looks private in a text: the forms of R8, the suggestions of R9 and the visitor's
// own words, in specs/safe-to-paste.md.
import { clean } from '../../lib/private/clean.js';
import { findForms } from '../../lib/private/forms.js';
import { DATE } from '../../lib/private/numbers.js';
import { KEY_STARTS, PUBLIC_STARTS } from '../../lib/private/starts.js';
import { namesIn } from './names.js';

const ENDS =
  '(?:Inc|Incorporated|Ltd|Limited|LLC|LLP|GmbH|AG|KG|B\\.?V|N\\.?V|S\\.?A|S\\.?L|S\\.?r\\.?l|S\\.?p\\.?A|SAS|SARL|Corp|Corporation|PLC|plc|Pty|Oy|AB|A\\/S|ApS)';
const IN_WORD = "[\\p{L}\\p{M}\\p{N}'\\u2019&-]";
// A period only inside a word or after a short one, so that it never goes on in the next
// sentence. "Inc" ends the name.
const WORD = `(?!${ENDS}(?![\\p{L}\\p{N}]))\\p{Lu}(?:${IN_WORD}{0,2}\\.(?= )|${IN_WORD}*(?:\\.${IN_WORD}+)*)`;
const COMPANY = new RegExp(
  `(?<![\\p{L}\\p{N}'\\u2019.&-])(${WORD}(?: (?:${WORD}|(?:&|and|of)(?= ${WORD}))){0,5}),? ${ENDS}(?![\\p{L}\\p{N}])`,
  'gu',
);
const BEFORE_COMPANY =
  /^(?:(?:The|At|From|With|And|For|In|Our|We|By|To|Is|Dear|Hi|Of) )+/;
const STREETS =
  '(?:[Ss]treet|St|[Aa]venue|Ave|[Rr]oad|Rd|[Bb]oulevard|Blvd|[Ll]ane|Ln|[Dd]rive|Dr|[Cc]ourt|Ct|[Pp]lace|Pl|Way|[Ss]quare|Sq|[Hh]ighway|Hwy|[Pp]arkway|Pkwy|[Tt]errace|Ter|[Cc]ircle|Cir|[Cc]rescent|Close)';
const POSTAL =
  '(?:\\d{5}(?:-\\d{4})?|[A-Z]{1,2}\\d[A-Z\\d]? \\d[A-Z]{2}|[A-Z]\\d[A-Z] \\d[A-Z]\\d)';
const STREET = new RegExp(
  `(?<![\\p{L}\\p{N}.,/-])\\d{1,5}[a-zA-Z]?,? (?:(?:${WORD}|\\d{1,3}(?:st|nd|rd|th)) ){1,4}${STREETS}(?![\\p{L}\\p{N}])(?:,? (?:Apt|Apartment|Unit|Suite|Ste|Floor|Flat)\\.? ?#?[\\p{L}\\p{N}-]{1,6})?(?:(?:,? ${WORD}){0,4},? ${POSTAL}(?![\\p{L}\\p{N}]))?`,
  'gu',
);
const MONTH =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const DAY = '\\d{1,2}(?:st|nd|rd|th)?';
const BORN = new RegExp(
  `(?<!\\p{L})(?:born(?: on)?|d\\.?o\\.?b\\.?|(?:date[ _]of[ _]birth|birth[ _]?da(?:te|y))(?: (?:is|was))?)["']?[ \\t]*[:=]?[ \\t]*["']?((?:\\d{4}([-/.])\\d{1,2}\\2\\d{1,2}|\\d{1,2}([-/.])\\d{1,2}\\3(?:\\d{4}|\\d{2})|${DAY}(?: of)? ${MONTH},?(?: \\d{4})?|${MONTH} ${DAY}(?:,? \\d{4})?))(?![\\p{L}\\p{N}])`,
  'giu',
);
// "We have 3 March 1968 as your date of birth."
const BORN_AFTER = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${DAY}(?: of)? ${MONTH},? \\d{4}|${MONTH} ${DAY},? \\d{4}|\\d{1,4}([-/.])\\d{1,2}\\1\\d{1,4})(?= (?:as|is) (?:(?:my|your|his|her|their|the) )?(?:date of birth|birth ?da(?:te|y)))`,
  'giu',
);
const NUMBER = new RegExp(
  '(?<!\\p{L})(?:customer|client|patient|employee|policy|invoice|order|case|ticket|claim)' +
    '(?:[ _-]?(?:number|num|no\\.?|nr\\.?|id|code|ref(?:erence)?))?["\']?[ \\t]*(?:is[ \\t]+|[:#=][ \\t]*){0,2}["\']?' +
    '([\\p{L}\\p{N}]+(?:[-/][\\p{L}\\p{N}]+)*)(?![\\p{L}\\p{N}]|[.,]\\d)',
  'giu',
);

const WHYS = {
  card: 'Looks like a card number, but the check digit is wrong.',
  iban: 'Looks like an IBAN, but its length or check number is wrong.',
  ssn: "Looks like a Social Security number, but this range isn't given out.",
  account: 'These are only the last digits.',
  phone: 'It can be another number.',
  ip: 'It can also be a version or another number.',
  link: 'It can also be an ordinary link.',
  password: 'It can also be an ordinary word.',
};
function whyOf({ kind, isSure, isApart }, words) {
  if (isSure) return '';
  if (isApart) return "It isn't written in the usual way.";
  if (kind !== 'key') return WHYS[kind] ?? '';
  const has = ({ start }) => words.startsWith(start);
  if (PUBLIC_STARTS.some(has)) return 'This kind of key is made to be public.';
  return KEY_STARTS.some(has)
    ? 'Looks like the start of a key.'
    : words.length < 16
      ? 'It is short for a key.'
      : 'It can be a key, or a part of one.';
}

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const LETTER = '[\\p{L}\\p{N}\\p{M}]';
const IS_LETTER = new RegExp(LETTER, 'u');
// As whole words, in any letter case. Spaces in it can be any, and so can the kind of
// apostrophe and dash.
const ANY_DASH = /[-\u05be\u2010-\u2015\u2212\ufe58]/g;
export const wholeWord = (word) => {
  const own = word.trim();
  const signs = own
    .split(/\s+/)
    .map(escaped)
    .join('\\s+')
    .replace(/['`\u2018\u2019\u02bc]/g, "['`\u2018\u2019\u02bc]")
    .replace(ANY_DASH, ANY_DASH.source);
  const start = IS_LETTER.test(own[0] ?? '') ? `(?<!${LETTER})` : '';
  const end = IS_LETTER.test(own.at(-1) ?? '') ? `(?!${LETTER})` : '';
  return new RegExp(`${start}${signs}${end}`, 'giu');
};

function findSuggestions(text) {
  const found = [];
  const add = (kind, from, to) =>
    found.push({ kind, from, to, isSure: false, why: '' });
  for (const { from, to } of namesIn(text)) add('name', from, to);
  const companies = new Set();
  for (const { 1: name, index } of text.matchAll(COMPANY)) {
    const own = name.replace(BEFORE_COMPANY, '');
    const from = index + name.length - own.length;
    add('company', from, from + own.length);
    if (own.length > 3) companies.add(own);
  }
  for (const own of [...companies].slice(0, 50))
    for (const { 0: words, index } of text.matchAll(wholeWord(own)))
      if (/^\p{Lu}/u.test(words)) add('company', index, index + words.length);
  for (const { 0: words, index } of text.matchAll(STREET))
    add('street', index, index + words.length);
  for (const { 0: all, 1: date, index } of text.matchAll(BORN)) {
    const to = index + all.length;
    add('birth', to - date.length, to);
  }
  for (const { 0: date, index } of text.matchAll(BORN_AFTER))
    add('birth', index, index + date.length);
  for (const { 0: all, 1: code, index } of text.matchAll(NUMBER)) {
    const digits = code.replace(/\D/g, '').length;
    const isLong = digits >= 5 || (digits >= 3 && /\p{L}/u.test(code));
    if (!isLong || DATE.test(code)) continue;
    add('number', index + all.length - code.length, index + all.length);
  }
  return found;
}

// Where a word is, in the text as it was given: [{ from, to }].
export function placesOf(text, word) {
  const plain = clean(text);
  const own = clean(word).text;
  if (own.trim() === '') return [];
  return [...plain.text.matchAll(wholeWord(own))].map(({ 0: all, index }) => ({
    from: plain.placeOf(index),
    to: plain.endOf(index + all.length),
  }));
}

function findOwn(text, words) {
  const own = new Map();
  // The text has no signs that nobody sees, so the word has none either.
  for (const { word: typed, kind } of words) {
    const word = clean(typed).text;
    const key = word.trim().replace(/\s+/g, ' ').toLowerCase();
    if (key !== '' && !own.has(key)) own.set(key, { word, kind });
  }
  return [...own.values()].flatMap(({ word, kind }) =>
    [...text.matchAll(wholeWord(word))].map(({ 0: words, index }) => ({
      kind: 'own',
      ownKind: kind,
      from: index,
      to: index + words.length,
      isSure: true,
      why: '',
    })),
  );
}

// What is left of a name when a word of the visitor's own is taken out of it.
function around(text, one, own) {
  if (one.kind !== 'name') return [];
  let { from } = one;
  const pieces = [];
  for (const { from: start, to } of own) {
    if (start > from) pieces.push([from, start]);
    from = Math.max(from, to);
  }
  if (from < one.to) pieces.push([from, one.to]);
  return pieces.flatMap(([start, end]) => {
    const words = text.slice(start, end);
    const trimmed = words.trim();
    if (!/^\p{Lu}[\p{L}\p{M}]/u.test(trimmed)) return [];
    const at = start + words.indexOf(trimmed);
    return [{ ...one, from: at, to: at + trimmed.length }];
  });
}

const ORDER =
  'own key password privatekey link email iban card ssn itin account phone ip birth number street company name'.split(
    ' ',
  );

// Everything that was found, also what overlaps. resolve() chooses from it.
export function candidatesIn(text, words) {
  // All at once, so that one kind can't hide another before the visitor chose.
  const forms = ORDER.slice(1, 13).flatMap((kind) => findForms(text, [kind]));
  // Names and words are looked for without the signs that nobody sees.
  const plain = clean(text);
  const placed = (found) =>
    found.map((one) => ({
      ...one,
      from: plain.placeOf(one.from),
      to: plain.endOf(one.to),
    }));
  const own = placed(findOwn(plain.text, words)).sort(
    (a, b) => a.from - b.from,
  );
  const overlaps = (one, other) => one.from < other.to && other.from < one.to;
  const suggested = placed(findSuggestions(plain.text)).flatMap((one) => {
    const inIt = own.filter((other) => overlaps(other, one));
    return inIt.length > 0 ? around(text, one, inIt) : [one];
  });
  return [
    ...own,
    ...forms.map((one) => ({
      ...one,
      why: whyOf(one, text.slice(one.from, one.to)),
    })),
    ...suggested,
  ];
}

// The parts of an own word that nothing else took.
function leftOf(one, places) {
  const left = [];
  for (let at = one.from; at < one.to; at += 1) {
    if (places.has(at)) continue;
    const last = left.at(-1);
    if (last?.to === at) last.to += 1;
    else left.push({ ...one, from: at, to: at + 1 });
    places.add(at);
  }
  return left;
}

// The longest one wins, and with the same length the first kind. isLeft: what the visitor
// leaves as it is, so what is inside it counts too.
export function resolve(all, isLeft = () => false) {
  const first = all.toSorted(
    (a, b) =>
      b.to - b.from - (a.to - a.from) ||
      b.isSure - a.isSure ||
      ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) ||
      a.from - b.from,
  );
  const taken = [];
  const places = new Set();
  const seen = new Set();
  for (const one of first) {
    let isFree = true;
    for (let at = one.from; at < one.to && isFree; at += 1)
      isFree = !places.has(at);
    // The same place once, also when it is left.
    const place = `${one.from}-${one.to}`;
    if (seen.has(place)) continue;
    if (!isFree) {
      // A word of the visitor's own is never half hidden.
      if (one.kind === 'own') taken.push(...leftOf(one, places));
      continue;
    }
    seen.add(place);
    if (!isLeft(one))
      for (let at = one.from; at < one.to; at += 1) places.add(at);
    taken.push(one);
  }
  return taken.sort((a, b) => a.from - b.from || b.to - a.to);
}

export const findAll = (text, words) => resolve(candidatesIn(text, words));

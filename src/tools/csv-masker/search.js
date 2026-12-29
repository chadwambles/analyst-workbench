// R12 in specs/csv-masker.md: whether a text still shows a value that the copy hides.
// It looks for whole values, in any spelling a computer can tell is the same.
import { STEP } from '../../lib/readCsv.js';
import { readValue } from '../../lib/readValue.js';
import { EVERYDAY, NO_NAMES } from './everyday.js';
import { hasPhone, isCard, saidBy, saysNames, SOCIAL } from './look.js';
import {
  acrossBrackets,
  addAddress,
  addNames,
  EMAIL,
  ENDS,
  looksLikeNames,
  namesIn,
  NOBODY,
  TITLES,
} from './names.js';
import { plain, spaced, withoutPoint, wordsIn } from './plain.js';

// "12 Main Street" is also "12 Main St".
const SHORT = {
  street: 'st',
  avenue: 'ave',
  road: 'rd',
  drive: 'dr',
  lane: 'ln',
  boulevard: 'blvd',
  court: 'ct',
  place: 'pl',
  apartment: 'apt',
};
// word: from plain.js.
export const shortOf = (word) =>
  Object.hasOwn(SHORT, word) ? SHORT[word] : word;
export const partsOf = (text) => wordsIn(text).map(shortOf);

// 0012345 is also 12345, and 0012345A is also 12345A.
export const withoutZeros = (key) => key.replace(/^0+(?=\d[\p{L}\d]{4})/u, '');
// Two of these can be a whole name. In other scripts two are in too many words.
const isShortName = (key) => /^\p{Script=Han}{2}$/u.test(key);
const canTell = (key) =>
  /\p{L}/u.test(key)
    ? [...key].length >= 3 || isShortName(key)
    : key.length >= 5;

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const MONTH = `(${MONTHS.join('|')})[a-z]*`;
const BETWEEN = '[\\s,./_-]*';
const YEAR = "'?(\\d{4}|\\d{2})(?!\\d)";
const THE = '(?:the\\s+)?';
const DAY = '(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)';
const DATES = [
  [/(?<!\d)(\d{2})[-/._](\d{2})[-/._](\d{2})(?!\d)/g, [1, 2, 3]],
  [/(?<!\d)(\d{4})[-/. _,]+(\d{1,2})[-/. _,]+(\d{1,2})(?!\d)/g, [1, 2, 3]],
  [/(?<!\d)(\d{4})(\d{2})(\d{2})(?!\d)/g, [1, 2, 3]],
  [/(?<!\d)(\d{2})(\d{2})(\d{4})(?!\d)/g, [3, 1, 2]],
  [/(?<!\d)(\d{2})(\d{2})(\d{4})(?!\d)/g, [3, 2, 1]],
  [
    new RegExp(`(?<!\\d)(\\d{1,2})[-/. _,]+(\\d{1,2})[-/. _,]+${YEAR}`, 'g'),
    [3, 1, 2],
  ],
  [
    new RegExp(`(?<!\\d)(\\d{1,2})[-/. _,]+(\\d{1,2})[-/. _,]+${YEAR}`, 'g'),
    [3, 2, 1],
  ],
  [
    new RegExp(`${DAY}${BETWEEN}(?:of\\s+)?${MONTH}${BETWEEN}${YEAR}`, 'g'),
    [3, 2, 1],
  ],
  [
    new RegExp(`${MONTH}${BETWEEN}${THE}${DAY}${BETWEEN}${YEAR}`, 'g'),
    [3, 1, 2],
  ],
  [
    new RegExp(`(?<!\\d)(\\d{4})${BETWEEN}${MONTH}${BETWEEN}${DAY}`, 'g'),
    [1, 2, 3],
  ],
  // 840307, 070384 and 030784.
  [/(?<!\d)(\d{2})(\d{2})(\d{2})(?!\d)/g, [1, 2, 3]],
  [/(?<!\d)(\d{2})(\d{2})(\d{2})(?!\d)/g, [3, 2, 1]],
  [/(?<!\d)(\d{2})(\d{2})(\d{2})(?!\d)/g, [3, 1, 2]],
];
// Every way to read the dates in a text. Of "3/4/1984" that is two. The year has two
// digits, because some people write only those.
export function datesIn(text) {
  const small = plain(text).replace(/[\u2010-\u2015]/g, '-');
  const all = [];
  for (const [pattern, [year, month, day]] of DATES) {
    for (const found of small.matchAll(pattern)) {
      const word = MONTHS.indexOf(found[month].slice(0, 3)) + 1;
      const [m, d] = [word || Number(found[month]), Number(found[day])];
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        all.push(`${found[year].slice(-2)}-${m}-${d}`);
      }
    }
  }
  return all;
}

// The last digits of a phone number are the same with and without a country code.
const PHONE_END = 9;
const TAILS = [7, 8];
export const endOf = (key) =>
  /^\d+$/.test(key) && key.length >= PHONE_END ? key.slice(-PHONE_END) : null;

const PERSONAL = ['name', 'email', 'phone', 'address', 'id'];
const PARTED =
  /[;|\n/&,:()[\]<>]|\band\b|\s[-\u2013\u2014]\s|\s{3,}|\bext\b|\bx(?=\s?\d)/i;
// The parts of "4823917 - Ann Lee (Bo Yang)", as far as they say something on their
// own. "Manager" by itself is in too many other columns.
const partedIn = (text, found) =>
  text.split(PARTED).filter((piece) => {
    const parts = partsOf(piece);
    return (
      /^\d{5,}$/.test(parts.join('')) ||
      (PERSONAL.includes(found) && parts.length > 1)
    );
  });
// "Home 555-010-1234" has the number in it, and "Badge 4823917" too.
const PHONES = /\d(?:[\s().\-/\u2010-\u2013]{0,3}\d){6,}/g;
const NUMBERS = {
  phone: PHONES,
  id: /\d{5,}/g,
  name: /\d(?:[\s().\-/\u2010-\u2013]{0,3}\d){6,}|\d{5,}/g,
};
// The numbers in any other text: "call me on 212-555-0142", "my card is 4111 ...". A date
// is in too many other columns.
const DAY_NUMBER = /^(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/;
// "212-555-0142 24/7" and "4111 1111 1111 1111 12/27" are two numbers, and nobody can
// tell where the first one ends. So these are all runs of its groups.
function runsOf(number) {
  const groups = number.split(/\s+/);
  if (groups.length === 1) return groups;
  const runs = [];
  for (let from = 0; from < groups.length; from += 1) {
    let run = '';
    let digits = 0;
    for (let at = from; at < groups.length; at += 1) {
      const group = groups[at];
      run = run ? `${run} ${group}` : group;
      digits += group.replace(/\D/g, '').length;
      // A card number has at most 19.
      if (digits > 19) break;
      if (digits >= PHONE_END) runs.push(run);
    }
  }
  return runs;
}
// 212-555-0142x204 and "212-555-0142 desk" are phone numbers, also among IDs.
const STANDS_ALONE =
  /(?<=^|[\s(+])\d(?:[\s().\-/\u2010-\u2013]{0,3}\d){6,}(?=$|[\s,;)/]|[.!?:](?:\s|$)|x|ext)/gi;
const phonesAmongIds = (text) =>
  hasPhone(text) ? (text.match(STANDS_ALONE) ?? []).flatMap(runsOf) : [];
// "4539 1104 3090 9134 12/27" under "Card number", also without the right check digit.
const CARD_NUMBER =
  /(?<!\d)(?:(?:\d{4}[ -]?){3}\d{4}|\d{4}[ -]?\d{6}[ -]?\d{5})(?!\d)/g;
// "212-555-0143/212-555-0187".
const BETWEEN_PHONES = /(?<=\d{4})\s?\/\s?(?=[(+\d])/;
// Each once, because a long cell can have the same number thousands of times.
const phonesIn = (text) => [
  ...new Set((text.match(PHONES) ?? []).flatMap(runsOf)),
];
const numbersIn = (text, found) => [
  ...phonesIn(text).filter(
    (one) =>
      SOCIAL.test(one) ||
      isCard(one.trim()) ||
      // Part of an ID can look like a phone number.
      (found !== 'id' && hasPhone(one)),
  ),
  ...(found === 'id' ? phonesAmongIds(text).filter(hasPhone) : []),
  ...(found === 'card' ? (text.match(CARD_NUMBER) ?? []) : []),
  ...(NUMBERS[found] ? [] : (text.match(/\d{6,}/g) ?? [])).filter(
    (one) => !DAY_NUMBER.test(one),
  ),
];
// "ann.lee" of ann.lee@example.com is a name too.
const nameIn = (email) => {
  const parts = partsOf(email.split('@')[0]);
  return parts.length > 1 && parts.every((part) => /^\p{L}{2,}$/u.test(part))
    ? [parts.join(' ')]
    : [];
};
const HOST = /https?:\/\/[^\s/?#]+/gi;
const LINK = /https?:\/\/[^\s;|,<>"]+/gi;
const SQUARE = /\[[^\]]*\]/g;
// "Ann Lee <ann@example.com>; Bo Yang (VIP)" has three values in it.
function piecesOf(text, found) {
  const emails = (text.match(EMAIL) ?? []).flatMap((email) =>
    // "ravi+work@example.com" is the same mailbox without "+work".
    /[^+]\+/.test(email) ? [email, email.replace(/\+[^@]*/, '')] : [email],
  );
  const without = text.replace(EMAIL, ' ').replace(/\([^)]*\)|<[^>]*>/g, ' ');
  const isList = found === 'name' || found === 'email' || found === 'phone';
  // The words of a web address aren't values of their own.
  const links = text.match(LINK) ?? [];
  // "Mary [Mimi] Okonkwo" is a name with something in it, and "[Mimi]" is a value.
  const outside = [without.replace(SQUARE, ' '), without].filter(
    (one, at) => at === 0 || one.search(SQUARE) !== -1,
  );
  const pieces = isList
    ? outside.flatMap((one) =>
        one.replace(LINK, ' ').split(/[;|\n/&]|\band\b/i),
      )
    : outside;
  // "Lee, Ann" is one name, and "Ann Lee, Bo Yang" are two.
  const names =
    found === 'name'
      ? pieces.flatMap((piece) => {
          const parts = piece.split(',');
          return parts.every((part) => partsOf(part).length > 1) ? parts : [];
        })
      : [];
  const all = [
    text,
    ...links,
    // "jwhitcombe" of https://example.com/in/jwhitcombe.
    ...links.flatMap(
      (link) => link.match(/(?<=[^/]\/)[^/?#.]+(?=\/?(?:[?#].*)?$)/) ?? [],
    ),
    ...emails,
    ...emails.flatMap(nameIn),
    ...pieces,
    ...names,
    ...partedIn(without, found),
    ...partedIn(text, found),
    ...(text.match(NUMBERS[found] ?? /$^/) ?? []),
    ...text.split(BETWEEN_PHONES).flatMap((one) => numbersIn(one, found)),
    ...numbersIn(text, found),
  ];
  return [...new Set(all)];
}
// "John Q. Smith" is also "John Smith".
const withoutInitials = (parts) => {
  const whole = parts.filter((part) => !/^[a-z]$/.test(part));
  return whole.length > 1 && whole.length < parts.length ? whole : parts;
};
function withoutTitles(parts) {
  const from = TITLES.has(parts[0]) ? 1 : 0;
  const to = ENDS.has(parts.at(-1)) ? -1 : undefined;
  return parts.slice(from, to);
}

// Numbers with their last 4 digits, as in "ending in 6789".
const LAST = 4;
// "Visa 7014".
const CARD_END =
  /^(?:card|visa|mastercard|maestro|discover|amex|debit|credit)[\s\p{L}#:.*-]*(\d{4})$/u;
// "**** 7014", "XXXX-7014", or only "7014" under "Card last 4".
const CUT =
  /(?:(?<![*x\u2022#])[*x\u2022#]{2,}|(?<!\.)\.{3}|\u2026)[\s.-]*(\d{4})$/iu;
// The same with more behind it: "****7014 declined" and "Visa 7014 Mary Okonkwo".
const CUTS =
  /(?<![*x\u2022#\p{L}])[*x\u2022#]{2,}[\s.-]*(\d{4})(?![\p{L}\d])/giu;
const CARD_ENDS =
  /(?<!\p{L})(?:card|visa|mastercard|maestro|discover|amex|debit|credit)[\s#:.*-]{0,9}(\d{4})(?![\s.-]*\d|\p{L})/giu;
const ONLY_LAST = /(?<!\p{L})(?:last|ending|end|cards?|ssn)(?!\p{L})/iu;
const EXPIRY = /[\s,]{1,3}(?:exp\.?\s*)?\d{1,2}\/\d{2,4}$/i;
// "7014" and "8822" of "Visa 7014 exp 12/27; MC ****8822", and the rest of the text.
function cutEnds(text, typed) {
  const cut = [];
  const rest = [];
  for (const one of typed ? [text] : text.split(/[;|,\n&]|\s\/\s/)) {
    const before = cut.length;
    const small = [CUTS, ...(typed ? [] : [CARD_ENDS])].reduce(
      (left, pattern) =>
        left.replace(pattern, (_, end) => {
          cut.push(end);
          return ' ';
        }),
      plain(one).trim().replace(EXPIRY, ''),
    );
    const end = (small.match(CUT) ?? small.match(CARD_END))?.[1];
    if (end) cut.push(end);
    // "4823917: ****7014".
    rest.push(
      end
        ? small.replace(CUT, '').replace(CARD_END, '')
        : before < cut.length
          ? small
          : one,
    );
  }
  return { cut, rest: rest.join(' ; ') };
}
const DAY_IN_TEXT =
  /(?<!\d)(?:19|20)\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?!\d|-\d)/g;
const IN_GROUPS = /(?<!\d)\d+(?:-\d+)*(?![\p{L}\d])/gu;
const lastOf = (number) =>
  plain(number)
    .replace(/[^\p{L}\d]/gu, '')
    .match(/\d{5,}$/)?.[0]
    .slice(-LAST) ?? [];
const CARD_AND_EXPIRY = new RegExp(
  `${CARD_NUMBER.source}(?:[\\s,]{1,3}(?:exp\\.?\\s*)?\\d{1,2}/\\d{2,4}(?!\\d))?`,
  'gi',
);
// 04261967 and 26041967.
const DAY_FIRST = /^(?:0[1-9]|[12]\d|3[01]){2}(?:19|20)\d{2}$/;
const withoutExpiry = (card) => card.replace(EXPIRY, '');
// Of the numbers that stand next to a name, an email address or each other. ids:
// a pattern for those that aren't written like a phone or card number, if any.
function moreEnds(cell, ids) {
  const text = cell.replace(EMAIL, ' ; ').replace(DAY_IN_TEXT, ' ; ');
  const cards = (text.match(CARD_AND_EXPIRY) ?? [])
    .map(withoutExpiry)
    .filter((one) => ids || isCard(one));
  const others = text.replace(CARD_AND_EXPIRY, ' ; ');
  // "212-555-0143/212-555-0187".
  const phones = others
    .split(BETWEEN_PHONES)
    .flatMap(phonesIn)
    .filter((one) => hasPhone(one) || SOCIAL.test(one));
  return [
    ...cards,
    ...phones,
    ...((ids && others.match(ids)) || []).filter(
      (one) => !DAY_NUMBER.test(one) && !DAY_FIRST.test(one),
    ),
  ].flatMap(lastOf);
}
const endsIn = (cell, found, name, typed, isRest) => {
  // "4539 1104 3090 9134 12/27" ends in 9134.
  const text = cell.replace(CARD_AND_EXPIRY, withoutExpiry);
  const small = plain(text).trim();
  const { cut, rest } = isRest ? { cut: [] } : cutEnds(text, typed);
  if (cut.length > 0) {
    return [...cut, ...endsIn(rest, found, name, typed, true)];
  }
  if (/^\d{4}$/.test(small) && ONLY_LAST.test(spaced(name))) {
    return [small];
  }
  // "Visit 2027-05-03" doesn't end in 0503, and "INV-2027-05-03-4471" ends in 4471.
  const withoutDay = text.replace(DAY_IN_TEXT, ' ');
  const cards = text.match(CARD_NUMBER) ?? [];
  const all =
    found === 'phone'
      ? [
          ...(text.match(PHONES) ?? []),
          ...phonesIn(text).filter((one) => hasPhone(one) || SOCIAL.test(one)),
        ]
      : [
          withoutDay.trim().replace(/[\s.\-\u2010-\u2013]+/g, ''),
          ...cards,
          // "796-78-7442 (verified)".
          ...(withoutDay.match(IN_GROUPS) ?? []),
          ...phonesIn(text).filter((one) => isCard(one.trim())),
          // "4111 1111 1111 1111, 212 555 0142".
          ...(found === 'card' || cards.length > 0
            ? phonesIn(text.replace(CARD_NUMBER, ' ; ')).filter(hasPhone)
            : []),
        ];
  return all.flatMap(lastOf);
};

// What a hidden value is. The value decides, not the column it is in.
const isEmail = (text) => /(?<![^\s@])[^\s@]+@[^\s@]*[\p{L}\p{N}]/u.test(text);
export function valueOf(text, found) {
  if (isEmail(text)) return 'email';
  const digits = plain(text).replace(/\D/g, '');
  if (digits.length >= 13 && (found === 'card' || isCard(text.trim()))) {
    return 'card';
  }
  if (digits.length >= 7 && (found === 'phone' || hasPhone(text))) {
    return 'phone';
  }
  // "4823917" in a column with names is no name.
  if (found === 'name' && !/\p{L}/u.test(text)) return '';
  return ['id', 'name', 'address'].includes(found) ? found : '';
}
// The first of these counts when a value is there as two things.
const SURE = ['email', 'card', 'phone'];
export const isSure = (value) => SURE.includes(value);
const rankOf = (value) => (isSure(value) ? 1 : 0);
// One word of a name. names.js says what it is.
const WORD = 'word';

// Longer values are only looked for where a text starts the same way. Otherwise a
// column with long texts takes minutes.
const LONG = 60;
// Every run of words that can be a hidden value: { key, own, from, to }. own: without
// zeros in front. words: from plain.js.
export function* runsIn(words, { longest, starts }) {
  // A country code in front makes it longer than what is hidden.
  const most = longest + 25;
  for (let from = 0; from < words.length; from += 1) {
    let key = '';
    for (let to = from; to < words.length; to += 1) {
      key += shortOf(words[to]);
      const own = withoutZeros(key);
      if (key.length > most) break;
      if (own.length > LONG && !starts.has(own.slice(0, LONG))) break;
      yield { key, own, from, to };
    }
  }
}

export const createHidden = () => ({
  keys: new Map(),
  dates: new Set(),
  ends: new Map(),
  tails: new Set(),
  words: new Set(),
  usernames: new Set(),
  // "adawhitlock" of an email address. It is also "Ada Whitlock".
  oneWord: new Set(),
  // Usernames of 3 letters. Only a whole cell is one.
  shortNames: new Set(),
  joined: new Set(),
  lasts: new Set(),
  // The last digits of long numbers, such as the account number in an IBAN.
  numberEnds: new Set(),
  // IDs of 4 digits. Only the same whole cell is one, in a column with such numbers.
  shorts: new Set(),
  longest: 0,
  starts: new Set(),
});

function addKey(hidden, parts, kind) {
  // Part of a long number is no card number.
  const value = kind === 'card' && parts.join('').length < 13 ? 'id' : kind;
  if (parts.length === 1 && NOBODY.has(parts[0])) return;
  if (parts.length === 1 && value === WORD && NO_NAMES.has(parts[0])) return;
  const key = withoutZeros(parts.join(''));
  if (!canTell(key)) return;
  const known = hidden.keys.get(key);
  if (
    known === undefined ||
    rankOf(value) > rankOf(known) ||
    (value === 'name' && ['', 'id', 'address'].includes(known))
  ) {
    hidden.keys.set(key, value);
  }
  hidden.longest = Math.max(hidden.longest, parts.join('').length);
  if (key.length > LONG) hidden.starts.add(key.slice(0, LONG));
}
// "Dr. Maria Lopez" is also "Lopez, Maria".
// kept: the parts of a name in more columns, which aren't looked for by themselves.
function addName(hidden, parts, kept = []) {
  const name = withoutTitles(parts);
  const hasNoName =
    name.length > 1 ? !/\p{L}/u.test(name.join('')) : /\d/.test(name[0] ?? '');
  const value = hasNoName ? '' : name.length > 1 ? 'name' : WORD;
  const short = withoutInitials(name);
  const isKept = short === name || kept.includes(short.join(''));
  for (const one of isKept ? [name] : [name, short]) {
    addKey(hidden, one, value);
    if (one.length > 1) {
      addKey(hidden, [one.at(-1), ...one.slice(0, -1)], value);
      addKey(hidden, [...one.slice(1), one[0]], value);
    }
  }
}

const isEmpty = (text) => {
  const { kind } = readValue(text);
  // These are in many columns, and say nothing about a person.
  return kind === 'none' || kind === 'yesno';
};

// "Müller" is also "Mueller", and "Søren" is also "Soeren".
const IN_TWO = { ä: 'ae', ö: 'oe', ü: 'ue', ø: 'oe', å: 'aa' };
function spellings(text) {
  const small = text.normalize('NFC').toLowerCase();
  const other = small.replace(/[äöüøå]/g, (letter) => IN_TWO[letter]);
  return other === small ? [text] : [text, other];
}

// "555-0146" of "(503) 555-0146" is no number of its own.
const digitsOf = (text) => plain(text).replace(/\D/g, '');
const isEndOfPhone = (piece, text) => {
  const digits = digitsOf(piece);
  return (
    TAILS.includes(digits.length) &&
    !/\p{L}/u.test(piece) &&
    (text.match(PHONES) ?? []).some((phone) => {
      const all = digitsOf(phone);
      return all.length >= PHONE_END && all.endsWith(digits);
    })
  );
};

// 31926819 of GB29NWBK60161331926819, and 884213009 of XYZ-884213009-01. Fewer digits
// are too often the same as somebody else's.
const LEAST_END = 8;
function addNumberParts(hidden, text, found) {
  const small = plain(text);
  // A policy number can look like a phone number, whose own parts are shorter.
  const groups = found === 'phone' ? /\d{9,}/g : /\d{6,}/g;
  for (const [group] of small.matchAll(groups)) {
    if (!DAY_NUMBER.test(group)) addKey(hidden, [group], found);
  }
  if (found === 'phone') return;
  const all = small.trim().replace(/[\s.\-\u2010-\u2013]+/g, '');
  const digits = all.match(/\d+$/)?.[0] ?? '';
  for (let size = LEAST_END; size <= digits.length; size += 1) {
    const end = digits.slice(-size);
    if (!DAY_NUMBER.test(end)) hidden.numberEnds.add(end);
  }
}

// In these countries, 8 digits are the whole number: "+45 12 34 56 71" is 12345671.
const OF_EIGHT =
  /(?:\+|(?<!\d)00)(?:4[57]|65|216|37[012]|50[2-7]|85[23]|96[58]|97[34])\)?((?:[\s.-]?\d){8})(?!\d)/g;

const LOGIN =
  /^(?=.*[._-])(?=.*\p{L}{4})(?:\d+[._-])?\p{L}+(?:[._-]\p{L}+)*\d*$/u;
// "jane_whitcombe84" under "Owner". "Garcia-Lopez" is a last name there.
const loginsIn = (text) =>
  text
    .split(/[\s;,|/()[\]<>]+/)
    .filter((one) => /[_\d]/.test(one) && LOGIN.test(one));

// "Mary Okonkwo, 12 Elm Street", "28A Mary Okonkwo" and "Mary Okonkwo 4/26/1967".
const NO_PERSON =
  /^(?:st|street|ave|avenue|rd|road|blvd|boulevard|ln|lane|dr|drive|ct|court|pl|place|way|sq|square|hwy|highway|pkwy|parkway|suite|floor|room|building|unit|flat|apt|apartment|box|north|south|east|west|unknown|line)$/i;
// With a period only these, because "Dr." and "St." are in names too.
const ROAD = /^(ave|rd|blvd|ln|ct|pl|sq|hwy|pkwy|apt)\.$/i;
// These stand next to a birth date, and next to a name too.
const BESIDE_DATE =
  /(?<!\p{L})(?:born|dob|d\.o\.b\.?|birth ?(?:date|day)?|date|date of birth|age|aged|years?(?: old)?)(?!\p{L})/giu;
const WHOLE_DATE = /\d{1,4}[-/.]\d{1,2}[-/.]\d{2,4}/;
const BEFORE_STREET =
  /^([^\d,\n]+)[,\n]\s*(?=(?:(?:flat|unit|apt|suite|no)\.?\s)?\d)/i;
// "Mary" isn't March.
const WHOLE_MONTH =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const MONTH_NAME = new RegExp(
  `(?<!\\p{L})${WHOLE_MONTH}\\.?(?=[\\s,./_-]*\\d)|(?<=\\d(?:st|nd|rd|th)?[\\s,./_-]*(?:of )?)${WHOLE_MONTH}(?!\\p{L})`,
  'giu',
);
// "12 Elm St. Springfield" is a street, and "Mary St. Clair" is a name.
const HOUSE =
  /(?<![\d/.-])(?!(?:19|20)\d\d\s)(\d{1,5}\p{L}?\s{1,3}(?:\p{L}{1,20}\s{1,3}){1,3})(?:st|dr)\.(?=\s)/giu;
// "12-May-2027" and "2027-05-12T10" next to a name.
const DATE_ONLY = new RegExp(`^[\\d._-]*(?:${WHOLE_MONTH}|t)[\\d._-]*$`, 'i');
const WITH_TITLE = /^[,\s]*(?:mr|mrs|ms|miss|mx|dr|prof)[.\s]/i;
// Without a birth date, its month and "born".
const withoutBirth = (text) =>
  // "June Okonkwo 4/26/1967" has its month in the date.
  (WHOLE_DATE.test(text) ? text : text.replace(MONTH_NAME, ' ')).replace(
    BESIDE_DATE,
    ' ; ',
  );
function addBeside(cell, found, hidden) {
  const text = cell.replace(HOUSE, '$1street ');
  const some =
    found === 'address'
      ? (text.match(BEFORE_STREET)?.[1] ?? '')
      : withoutBirth(text);
  // Everything with a digit in it stands next to a name, and never in one.
  const pieces = some
    .replace(EMAIL, ' ')
    .split(/[^\s,;:()[\]]*\d[^\s,;:()[\]]*|[;:()[\]\n|]|\s[-\u2013\u2014]\s/);
  const hasNoPerson = (piece) =>
    piece
      .split(/[\s,()]+/)
      .some((word) => NO_PERSON.test(word.replace(ROAD, '$1')));
  // "Elm Street, Mary Okonkwo".
  const people = [...pieces, ...acrossBrackets(some)].flatMap((piece) =>
    hasNoPerson(piece)
      ? piece.split(',').filter((one) => !hasNoPerson(one))
      : [piece],
  );
  for (const piece of people) {
    const words = piece.match(/[\p{L}\p{M}'\u2019.-]+/gu) ?? [];
    // "on the left side" is no name, and "Maria de la Cruz" is one.
    if (!/^\P{Ll}/u.test(words[0] ?? '') || !/^\P{Ll}/u.test(words.at(-1))) {
      continue;
    }
    const names = spellings(piece.replace(/^[,\s]+|[,\s]+$/g, '')).flatMap(
      namesIn,
    );
    // "Mr Thornbury", and "Tove" of "Okonkwo, Mary, Tove" next to a birth date.
    const canBeOne =
      WITH_TITLE.test(piece) ||
      (found === 'birth' && names.some((units) => units.length > 1));
    for (const units of names) {
      const isNobody = units.length === 1 && NOBODY.has(units[0].join(''));
      if (units.length < 2 ? !canBeOne : !looksLikeNames(units, piece))
        continue;
      if (isNobody) continue;
      addNames(units, hidden);
      addName(hidden, units.flat());
    }
  }
}

// How other systems write a login and a name: "CORP\\jwhitcombe", "WHITCOMBE^JANE^M"
// and "Whitcombe; Jane".
const WITH_DOMAIN = /^\s*([^\s\\:]{2,})\\([^\s\\]+)\s*$/;
const IN_PARTS = /^\s*(\p{L}[^\d^]*)\^+([^\d]*\p{L}[^\d]*)$/u;
const LAST_FIRST =
  /^\s*((?!\p{Ll})\p{L}[\p{L}'\u2019-]+)\s*[;|]\s*((?!\p{Ll})\p{L}[\p{L}'\u2019-]+)\s*$/u;
const NO_NAME = /^(?:dr|mr|mrs|ms|prof|md)\.?$/i;
// "212-555-0142\\212-555-0187" and "Okonkwo\\Mary" have no domain in front.
const withoutDomain = (text) => {
  const [, front, login] = text.match(WITH_DOMAIN) ?? [];
  const isOther =
    !login ||
    /@|\d{5}/.test(plain(front).replace(/[\s.()-]/g, '')) ||
    /^\p{Lu}\p{Ll}/u.test(login);
  return isOther ? text : login;
};
const MOST_LETTERS = 200;
const asUsual = (text) =>
  text.length > MOST_LETTERS
    ? text
    : withoutDomain(
        text.replace(IN_PARTS, (_, last, rest) => {
          const others = rest
            .split(/\^+/)
            .filter((one) => !NO_NAME.test(one.trim()));
          return `${last}, ${others.join(' ').trim()}`;
        }),
      );
// "OKONKWO^MARY 4823917", and "4823917^OKONKWO^MARY". What is behind a number in one
// of its parts is no name.
// "4823917^^^HOSP^PI" is an ID with where it is from, and "4823917^^OKONKWO^MARY" has
// a name.
const ID_OF_SYSTEM = /(?<![^~])(\d+)\^{3}[^~]*/g;
const namesOfSystem = (text) =>
  text
    .replace(ID_OF_SYSTEM, '')
    .split('~')
    .flatMap((one) => {
      const [last, ...rest] = one
        .split('^')
        .map((part) => part.replace(/\d.*$/s, '').trim())
        .filter((part) => /\p{L}/u.test(part) && !NO_NAME.test(part));
      return rest.length > 0 ? [`${last}, ${rest.join(' ')}`] : [];
    });
// "jwhitcombe;bpatel" and "jwhitcombe / 4823917" under "Usernames".
const isWord = (one) => NO_NAMES.has(plain(one)) || EVERYDAY.has(plain(one));
function listIn(text) {
  const all = text
    .split(/[;|\n]|\s\/\s/)
    .map((one) => one.trim())
    .filter(Boolean);
  // "jwu" is in too many other words.
  // "zzork & bpatel", and not "Black & Decker".
  const both = all.flatMap((one) => {
    const parts = one.split(/\s(?:[&+]|and)\s/i);
    return parts.length > 1 ? parts.map((part) => part.trim()) : [];
  });
  const logins = both.filter(
    (one) =>
      /^\S{4,}$/.test(one) && !/^\p{Lu}\p{Ll}/u.test(one) && !isWord(one),
  );
  if (all.length < 2) return logins;
  // "Raj Patel; manager" is no list of logins.
  const isList = all.every((one) => /^\S+$/.test(one));
  return [
    ...logins,
    ...all.filter((one) => /^\S{4,}$/.test(one) && (isList || !isWord(one))),
  ];
}

// "Tessa Drummond (tdrum4)" and "Drummond, Tessa (HF4471)".
const NEXT_TO_NAME =
  /(?<![\p{L}\d._@-])(?!(?:x|ext)\d+(?![\p{L}\d]))(?=[\d._-]*\p{L})(?=[\p{L}._-]*\d)[\p{L}\d._-]{4,40}(?![\p{L}\d._@-])/giu;

// Three spaces can stand between two values. More say the same, and take time.
const asSpaces = (spaces) => (spaces.includes('\n') ? '\n' : '   ');

// Adds one value that the copy hides. column: with use and found.
export function addValue(hidden, cell, column) {
  const { name = '', found: seems, typed } = column;
  const looks = typed ? 'text' : seems;
  const text = asUsual(withoutPoint(cell.replace(/\s{4,}/g, asSpaces)));
  const isPeople = looks === 'name' || saysNames(name);
  // The names in it are looked for in any case.
  const found = looks || (isPeople ? 'name' : '');
  if (isEmpty(text)) return;
  // "Whitcombe; Jane" can be one person, and also two.
  if (LAST_FIRST.test(text)) {
    addValue(hidden, text.replace(LAST_FIRST, '$1, $2'), column);
  }
  // "CORP\\Jwhitcombe", where the front can be a value too.
  const login = text.match(WITH_DOMAIN)?.[2];
  if (login) addValue(hidden, login, column);
  if (text.length <= MOST_LETTERS && text.includes('^')) {
    namesOfSystem(text).forEach((one) => addValue(hidden, one, column));
  }
  if (found === 'id') {
    listIn(text).forEach((one) => addValue(hidden, one, column));
  }
  // One odd cell makes the column look like something else, but not the other cells.
  const kinds = new Set([found, valueOf(text, found), ...saidBy(name)]);
  if (kinds.has('birth')) datesIn(text).forEach((one) => hidden.dates.add(one));
  if (readValue(text).kind === 'date') return;
  for (const piece of piecesOf(text, found)) {
    if (isEndOfPhone(piece, text)) continue;
    const parts = partsOf(piece);
    const value = valueOf(piece, found);
    const isOne = found === 'name' && parts.length === 1 && value === 'name';
    const word = /\d/.test(parts[0] ?? '') ? '' : WORD;
    addKey(hidden, parts, isOne ? word : value);
    if (found === 'phone' || value === 'phone') {
      const end = endOf(parts.join(''));
      if (end) {
        hidden.ends.set(end, 'phone');
        // "555-0142" and "7946 0958", without the area code.
        TAILS.forEach((size) => hidden.tails.add(end.slice(-size)));
      }
    }
    if (isPeople) addName(hidden, parts);
  }
  for (const [all, own] of plain(text).matchAll(OF_EIGHT)) {
    const number = own.replace(/\D/g, '');
    // "004500012345" is an order number with zeros in front.
    const isPadded = !/^\+|[\s.)-]/.test(all) && !kinds.has('phone') && !typed;
    if (!isPadded && !number.startsWith('0')) addKey(hidden, [number], 'phone');
  }
  if (isPeople) {
    for (const login of text.match(NEXT_TO_NAME) ?? []) {
      const isDay = /^\d+(?:st|nd|rd|th)$/i.test(login);
      if (!isDay && !(DATE_ONLY.test(login) && datesIn(login).length > 0)) {
        addKey(hidden, partsOf(login), 'id');
        // "AB-778899" is also 778899.
        const digits = digitsOf(login);
        if (digits.length >= 5 && !DAY_NUMBER.test(digits)) {
          addKey(hidden, [digits], 'id');
          addNumberParts(hidden, login, 'id');
        }
      }
    }
  }
  // "AC-774123-7" is also 7741237.
  const digits = plain(text).replace(/\D/g, '');
  if (
    (kinds.has('id') || !found) &&
    digits.length >= 5 &&
    !/\s/.test(text.trim())
  ) {
    addKey(hidden, [digits], found && 'id');
  }
  // "07946 095 812" has no number that ends in 7946.
  const ids =
    found === 'phone' || found === 'card'
      ? /\d{7,}/g
      : (isPeople || found === 'email') && /\d{5,}/g;
  moreEnds(text, ids).forEach((end) => hidden.lasts.add(end));
  const isText = typed || found === 'text';
  const numbers = ['card', 'phone', 'id'].filter((kind) => kinds.has(kind));
  // "**** 7014" can be under any heading.
  for (const kind of numbers.length > 0 ? numbers : ['']) {
    if (
      kind ||
      ONLY_LAST.test(spaced(name)) ||
      cutEnds(text, isText).cut.length > 0
    ) {
      endsIn(text, kind, name, isText).forEach((end) => hidden.lasts.add(end));
    }
    // Not for one phone number in a text, because it has order numbers too.
    if (kind === 'id' || found === 'phone' || saidBy(name).includes('phone'))
      addNumberParts(hidden, text, kind);
  }
  if (kinds.has('id') && /^\d{4}$/.test(text.trim())) {
    hidden.shorts.add(text.trim());
  }
  for (const email of text.match(EMAIL) ?? []) addAddress(email, hidden);
  // "jane_whitcombe84" and "4823917-Okonkwo" have a name in them, like an address.
  if ((kinds.has('id') || !found) && LOGIN.test(text.trim())) {
    addAddress(text.trim().replace(/^\d+[._-]/, ''), hidden);
  } else if (isPeople && text.length <= MOST_LETTERS) {
    loginsIn(text).forEach((one) =>
      addAddress(one.replace(/^\d+[._-]/, ''), hidden),
    );
  }
  // Names in text that people typed can't be told from other words.
  if (found === 'text') return;
  if (found === 'address' || found === 'birth') {
    addBeside(text, found, hidden);
    return;
  }
  // "Building 7 North" is no name.
  const withoutNumbers = text.replace(EMAIL, ' ').replace(NUMBERS.name, ' ');
  if (!found && /\d/.test(withoutNumbers)) {
    addBeside(text, found, hidden);
    return;
  }
  // "Raj Patel 212-555-0143" in a column with phone numbers has a name in it too.
  // "born 26 Apr 1967 Okonkwo, Mary" under "Owner".
  if (isPeople && text.length <= MOST_LETTERS && /\d/.test(text)) {
    addBeside(text.replace(ID_OF_SYSTEM, '$1 '), found, hidden);
  }
  // In a column of names, a web address can be somebody's page.
  const others =
    found === 'email' && /\d/.test(text) ? withoutBirth(text) : text;
  const own = isPeople
    ? text.replace(ID_OF_SYSTEM, '$1 ')
    : others.replace(HOST, ' ');
  for (const units of spellings(own).flatMap(namesIn)) {
    if (isPeople || looksLikeNames(units, text)) {
      if (units.length > 1 || !NOBODY.has(units[0].join(''))) {
        addNames(units, hidden);
        if (units.length > 1) addName(hidden, units.flat());
      }
    }
  }
}

// A name that is in more columns, such as "first_name" and "last_name". texts: in
// that order. What is in each of them by itself is added with its own column.
export function addTogether(hidden, texts) {
  const filled = texts.filter((text) => text.trim() !== '' && !isEmpty(text));
  if (filled.length < 2) return;
  const whole = filled.join(' ');
  const { usernames, shortNames } = hidden;
  for (const one of spellings(whole)) {
    addName(
      hidden,
      partsOf(one),
      filled.flatMap(spellings).map((text) => partsOf(text).join('')),
    );
    addNames(namesIn(one.replace(/[,;]/g, ' ')).flat(), {
      words: new Set(),
      usernames,
      shortNames,
      joined: new Set(),
    });
  }
}

export const isTail = (key, { tails }) =>
  TAILS.includes(key.length) && tails.has(key);

export const isHidden = ({ found, use }) =>
  use === 'mask' || (found !== '' && use !== 'keep');

// The values that the copy hides, a bit at a time. columns: with use and found.
// valuesOf(column): its cells. isHeading(text, column): its own heading once more, as
// in two files put together.
export function* hiddenIn(columns, valuesOf, isHeading) {
  const hidden = createHidden();
  let work = 0;
  for (const column of columns.filter(isHidden)) {
    for (const text of valuesOf(column)) {
      work += Math.max(1, text.length / 50);
      if (work >= STEP) {
        work = 0;
        yield;
      }
      if (!isHeading(text, column)) addValue(hidden, text, column);
    }
  }
  return hidden;
}

// Whether a text has a whole hidden value in it.
export function showsOne(text, hidden) {
  const { keys, dates, ends } = hidden;
  if (dates.size > 0 && datesIn(text).some((date) => dates.has(date))) {
    return true;
  }
  const all = partsOf(text);
  const whole = withoutInitials(all);
  const isIn = (parts) => {
    for (const { key, own } of runsIn(parts, hidden)) {
      if (keys.has(own) || ends.has(endOf(key))) return true;
    }
    return false;
  };
  return isIn(all) || (whole.length < all.length && isIn(whole));
}

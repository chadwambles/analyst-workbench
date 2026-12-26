// R12 in specs/csv-masker.md: whether a text still shows a value that the copy hides.
// It looks for whole values, in any spelling a computer can tell is the same.
import { STEP } from '../../lib/readCsv.js';
import { readValue } from '../../lib/readValue.js';

// The zero of each other set of digits, such as the Arabic ones.
const ZEROS = [
  0x660, 0x6f0, 0x7c0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6,
  0xd66, 0xe50, 0xed0, 0xf20, 0x1040, 0x17e0, 0x1810,
];
function toDigit(letter) {
  const code = letter.codePointAt(0);
  const zero = ZEROS.find((one) => code >= one && code < one + 10);
  return zero === undefined ? letter : String(code - zero);
}

// Letters that aren't another one with an accent on it.
const LETTERS = {
  ø: 'o',
  ł: 'l',
  đ: 'd',
  ð: 'd',
  æ: 'ae',
  œ: 'oe',
  þ: 'th',
  ß: 'ss',
  ı: 'i',
};

// Without accents, letter case, wide letters, or marks that nobody can see.
const plain = (text) =>
  text
    .normalize('NFKD')
    .replace(/[\p{M}\p{Cf}\u0640]/gu, '')
    .toUpperCase()
    .toLowerCase()
    .replace(/[øłđðæœþßı]/g, (letter) => LETTERS[letter])
    .replace(/[^\0-\x7F]/gu, toDigit);

// These are written without a space between the words, or with one word stuck to the
// next. So each letter counts as a word.
const JOINED =
  '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}\\p{Script=Thai}\\p{Script=Arabic}\\p{Script=Hebrew}';
const WORD = new RegExp(`[${JOINED}]|(?:(?![${JOINED}])[\\p{L}\\p{N}])+`, 'gu');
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
const partsOf = (text) =>
  (plain(text).match(WORD) ?? []).map((word) =>
    Object.hasOwn(SHORT, word) ? SHORT[word] : word,
  );

// 0012345 is also 12345, and 0012345A is also 12345A.
const withoutZeros = (key) => key.replace(/^0+(?=\d[\p{L}\d]{4})/u, '');
// Two of these can be a whole name. In other scripts two are in too many words.
const isShortName = (key) => /^\p{Script=Han}{2}$/u.test(key);
const canTell = (key) =>
  /\p{L}/u.test(key)
    ? [...key].length >= 3 || isShortName(key)
    : key.length >= 5;

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const MONTH = `(${MONTHS.join('|')})[a-z]*`;
const BETWEEN = '[\\s,./-]*';
const YEAR = "'?(\\d{4}|\\d{2})(?!\\d)";
const DAY = '(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)';
const DATES = [
  [/(?<!\d)(\d{4})[-/. ](\d{1,2})[-/. ](\d{1,2})(?!\d)/g, [1, 2, 3]],
  [/(?<!\d)(\d{4})(\d{2})(\d{2})(?!\d)/g, [1, 2, 3]],
  [/(?<!\d)(\d{2})(\d{2})(\d{4})(?!\d)/g, [3, 1, 2]],
  [/(?<!\d)(\d{2})(\d{2})(\d{4})(?!\d)/g, [3, 2, 1]],
  [
    new RegExp(`(?<!\\d)(\\d{1,2})[-/. ]+(\\d{1,2})[-/. ]+${YEAR}`, 'g'),
    [3, 1, 2],
  ],
  [
    new RegExp(`(?<!\\d)(\\d{1,2})[-/. ]+(\\d{1,2})[-/. ]+${YEAR}`, 'g'),
    [3, 2, 1],
  ],
  [
    new RegExp(`${DAY}${BETWEEN}(?:of\\s+)?${MONTH}${BETWEEN}${YEAR}`, 'g'),
    [3, 2, 1],
  ],
  [new RegExp(`${MONTH}${BETWEEN}${DAY}${BETWEEN}${YEAR}`, 'g'), [3, 1, 2]],
];
// Every way to read the dates in a text. Of "3/4/1984" that is two. The year has two
// digits, because some people write only those.
function datesIn(text) {
  const small = plain(text);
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
const endOf = (key) =>
  /^\d+$/.test(key) && key.length >= PHONE_END ? key.slice(-PHONE_END) : null;

const EMAIL = /[^\s<>()[\]:;,"']+@[^\s<>()[\]:;,"']+/g;
const TITLES = /^(?:dr|mr|mrs|ms|miss|prof|sir)$/;
const ENDS = /^(?:jr|sr|ii|iii|iv|md|phd|esq)$/;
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
const NUMBERS = {
  phone: /\d(?:[\s().\-/\u2010-\u2013]{0,3}\d){6,}/g,
  id: /\d{5,}/g,
};
// "ann.lee" of ann.lee@example.com is a name too.
const nameIn = (email) => {
  const parts = partsOf(email.split('@')[0]);
  return parts.length > 1 && parts.every((part) => /^\p{L}{2,}$/u.test(part))
    ? [parts.join(' ')]
    : [];
};
// These stand in for a person, and are in other columns as well.
const NOBODY = new Set(
  'unassigned tbd other others internal external admin administrator system guest vacant unknown various anonymous everyone nobody pending'.split(
    ' ',
  ),
);
// "Ann Lee <ann@example.com>; Bo Yang (VIP)" has three values in it.
function piecesOf(text, found) {
  const emails = text.match(EMAIL) ?? [];
  const without = text.replace(EMAIL, ' ').replace(/\([^)]*\)|<[^>]*>/g, ' ');
  const isList = found === 'name' || found === 'email' || found === 'phone';
  const pieces = isList ? without.split(/[;|\n/&]|\band\b/i) : [without];
  // "Lee, Ann" is one name, and "Ann Lee, Bo Yang" are two.
  const names =
    found === 'name'
      ? pieces.flatMap((piece) => {
          const parts = piece.split(',');
          return parts.every((part) => partsOf(part).length > 1) ? parts : [];
        })
      : [];
  return [
    text,
    ...emails,
    ...emails.flatMap(nameIn),
    ...pieces,
    ...names,
    ...partedIn(without, found),
    ...partedIn(text, found),
    ...(text.match(NUMBERS[found] ?? /$^/) ?? []),
  ];
}
// "John Q. Smith" is also "John Smith".
const withoutInitials = (parts) => {
  const whole = parts.filter((part) => !/^[a-z]$/.test(part));
  return whole.length > 1 ? whole : parts;
};
function withoutTitles(parts) {
  const from = TITLES.test(parts[0] ?? '') ? 1 : 0;
  const to = ENDS.test(parts.at(-1) ?? '') ? -1 : undefined;
  return parts.slice(from, to);
}

// The values that the copy hides, a bit at a time. columns: with use and found.
// valuesOf(column): its cells. isHeading(text, column): its own heading once more, as
// in two files put together.
export function* hiddenIn(columns, valuesOf, isHeading) {
  const keys = new Set();
  const dates = new Set();
  const ends = new Set();
  let longest = 0;
  let work = 0;
  const add = (parts) => {
    if (parts.length === 1 && NOBODY.has(parts[0])) return;
    const key = withoutZeros(parts.join(''));
    if (!canTell(key)) return;
    keys.add(key);
    longest = Math.max(longest, parts.join('').length);
  };
  for (const column of columns) {
    const { found, use } = column;
    const isHidden = use === 'mask' || (found !== '' && use !== 'keep');
    if (!isHidden) continue;
    for (const text of valuesOf(column)) {
      work += 1;
      if (work % STEP === 0) yield;
      if (isHeading(text, column)) continue;
      const { kind } = readValue(text);
      // These are in many columns, and say nothing about a person.
      if (kind === 'none' || kind === 'yesno') continue;
      if (found === 'birth') datesIn(text).forEach((date) => dates.add(date));
      if (kind === 'date') continue;
      for (const piece of piecesOf(text, found)) {
        const parts = partsOf(piece);
        add(parts);
        if (found === 'phone') {
          const end = endOf(parts.join(''));
          if (end) ends.add(end);
        }
        // "Dr. Maria Lopez" is also "Lopez, Maria".
        if (found === 'name') {
          const name = withoutTitles(parts);
          add(name);
          add(withoutInitials(name));
          if (name.length > 1) {
            add([name.at(-1), ...name.slice(0, -1)]);
            add([...name.slice(1), name[0]]);
          }
        }
      }
    }
  }
  return { keys, dates, ends, longest };
}

export function showsOne(text, hidden) {
  const { keys, dates, ends, longest } = hidden;
  if (dates.size > 0 && datesIn(text).some((date) => dates.has(date))) {
    return true;
  }
  const all = partsOf(text);
  const whole = withoutInitials(all);
  // A country code in front makes it longer than what is hidden.
  const most = longest + 5;
  const isIn = (parts) =>
    parts.some((_, start) => {
      let key = '';
      for (let end = start; end < parts.length; end += 1) {
        key += parts[end];
        const own = withoutZeros(key);
        if (own.length > most) return false;
        if (keys.has(own) || ends.has(endOf(key))) return true;
      }
      return false;
    });
  return isIn(all) || (whole.length < all.length && isIn(whole));
}

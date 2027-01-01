// What is private and has a fixed form: an address, a card, an IBAN, a key or a password.
// Rule R8 in specs/safe-to-paste.md. The forms of keys and the lengths of IBANs can change,
// so they are in starts.js and countries.js, with the day and where they come from.
import { IBAN_LENGTHS } from './countries.js';
import { findLinks, findPrivateKeys } from './links.js';
import { findAccounts, findIps, findPhones, findSocials } from './numbers.js';
import { KEY_FORMS, KEY_STARTS, PUBLIC_STARTS } from './starts.js';

const match = (kind, from, to, isSure) => ({ kind, from, to, isSure });
const isLetterOrDigit = (sign) => /[\p{L}\p{N}]/u.test(sign ?? '');

// An address is looked for from its @ to both sides. A pattern that starts at the name
// would try every letter of a long text again and again.
const NAME_SIGN = /[\p{L}\p{N}._%+'\u2019-]/u;
const DOMAIN = /(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,62})\.)+\p{L}{2,24}/uy;
function findEmails(text) {
  const found = [];
  for (let at = text.indexOf('@'); at !== -1; at = text.indexOf('@', at + 1)) {
    let from = at;
    while (from > 0 && at - from < 64 && NAME_SIGN.test(text[from - 1]))
      from -= 1;
    while (from < at && /[.'\u2019%+-]/.test(text[from])) from += 1;
    DOMAIN.lastIndex = at + 1;
    const domain = DOMAIN.exec(text);
    if (from < at && domain)
      found.push(match('email', from, at + 1 + domain[0].length, true));
  }
  const spoken =
    /(?<![\p{L}\p{N}._+@-])[\p{L}\p{N}][\p{L}\p{N}._+-]{0,63} ?(?: at |\[at\]|\(at\)) ?(?:[\p{L}\p{N}-]{1,63}\.){1,4}\p{L}{2,24}/giu;
  for (const { 0: words, index } of text.matchAll(spoken))
    found.push(match('email', index, index + words.length, false));
  return found;
}

// The check of Luhn.
function hasCheckDigit(digits) {
  let sum = 0;
  [...digits].reverse().forEach((sign, index) => {
    const twice = Number(sign) * (index % 2 === 1 ? 2 : 1);
    sum += twice > 9 ? twice - 9 : twice;
  });
  return sum % 10 === 0;
}
const isCardLong = (digits) => /^[2-6]\d{12,18}$/.test(digits);
const ON_A_CARD = /^(?:4,4,4,4(?:,[1-3])?|4,6,[45]|4,4,4,1)$/;
const SAYS_CARD =
  /\b(?:card|visa|mastercard|amex)(?: (?:number|no\.?|nr\.?))?[ :#=]{0,3}$/i;
function findCards(text) {
  const found = [];
  for (const { 0: run, index } of text.matchAll(
    /(?<![\d.,])\d+(?:[ -]\d+)*(?![\d]|[.,]\d)/g,
  )) {
    const groups = [...run.matchAll(/\d+/g)].map(
      ({ 0: digits, index: at }) => ({
        digits,
        from: index + at,
      }),
    );
    for (let first = 0; first < groups.length;) {
      const last = lastOfCard(groups, first);
      if (last === -1) {
        first += 1;
        continue;
      }
      const used = groups.slice(first, last + 1);
      const from = groups[first].from;
      const to = groups[last].from + groups[last].digits.length;
      const digits = used.map((one) => one.digits).join('');
      const isRight = hasCheckDigit(digits);
      const says = SAYS_CARD.test(text.slice(Math.max(0, from - 24), from));
      // "ZZ12 3456 7890 1234 5678" is some other code.
      const isOfCode = /[A-Z]\d{2} $/.test(
        text.slice(Math.max(0, from - 5), from),
      );
      const isLong =
        isLetterOrDigit(text[from - 1]) || isLetterOrDigit(text[to]);
      if (!isLong && (isRight || (used.length > 1 && !isOfCode) || says))
        found.push(match('card', from, to, isRight));
      first = last + 1;
    }
  }
  return found;
}
// The last group of a card that starts at this one, or -1. All groups of a row count as
// one number, and otherwise only groups as they are on a card.
function lastOfCard(groups, first) {
  // Every card in groups starts with four digits.
  if (first > 0 && groups[first].digits.length < 4) return -1;
  let digits = '';
  const sizes = [];
  let found = -1;
  for (let at = first; at < groups.length && digits.length < 20; at += 1) {
    digits += groups[at].digits;
    sizes.push(groups[at].digits.length);
    if (!isCardLong(digits)) continue;
    const isWhole = first === 0 && at === groups.length - 1;
    const isForm = sizes.length === 1 || ON_A_CARD.test(sizes.join(','));
    if (isForm || (isWhole && hasCheckDigit(digits))) found = at;
  }
  return found;
}

// The rest after dividing by 97, with the first four signs at the end.
function hasCheckNumber(signs) {
  let rest = 0;
  for (const sign of signs.slice(4) + signs.slice(0, 4))
    for (const digit of String(parseInt(sign, 36)))
      rest = (rest * 10 + Number(digit)) % 97;
  return rest === 1;
}
const IBANS =
  /(?<![\p{L}\p{N}])([A-Z]{2})\d{2}(?:[A-Z\d]{11,40}|(?: [A-Z\d]{4}){2,8}(?: [A-Z\d]{1,4})?)(?![\p{L}\p{N}])/giu;
function findIbans(text) {
  const found = [];
  for (const { 0: words, 1: country, index } of text.matchAll(IBANS)) {
    const length = IBAN_LENGTHS[country.toUpperCase()];
    if (!length) continue;
    // In groups of four, the words of the sentence after it can look like one more group.
    const isInGroups = words.includes(' ');
    const signsIn = isInGroups ? length + Math.ceil(length / 4) - 1 : length;
    const own = words.slice(0, signsIn);
    const ends =
      own.length === signsIn && !isLetterOrDigit(text[index + signsIn]);
    const signs = own.replaceAll(' ', '').toUpperCase();
    if (ends && signs.length === length && hasCheckNumber(signs)) {
      found.push(match('iban', index, index + signsIn, true));
      continue;
    }
    // Almost one. Of groups, only those with a digit, so that words after it stay out.
    const almost = isInGroups
      ? /^\S+(?: (?=\S*\d)\S+| [A-Z]{4}(?= \S*\d))*/.exec(words)[0]
      : words;
    const count = almost.replaceAll(' ', '').length;
    if (count >= 15 && count <= 34 && /\d{3}/.test(almost.slice(4)))
      found.push(match('iban', index, index + almost.length, false));
  }
  return found;
}

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const STARTS = new RegExp(
  `(?<![A-Za-z0-9])(${[...KEY_STARTS, ...PUBLIC_STARTS]
    .map(({ start }) => start)
    .sort((a, b) => b.length - a.length)
    .map(escaped)
    .join('|')})([A-Za-z0-9_.-]+)`,
  'g',
);
const needsDigit = new Set(
  KEY_STARTS.filter((one) => one.needsDigit).map(({ start }) => start),
);
const publicStarts = new Set(PUBLIC_STARTS.map(({ start }) => start));
const AFTER_WORDS =
  /(?:(?<![A-Za-z])(?:api[ _-]?key|secret|token)|(?<=[a-z])(?:Secret|Token|ApiKey))(?:["']|\*\*|__)? ?[:=](?:\*\*|__)? ?["'`]?(?:Bearer )?([^\s"'`,;]+)/gi;
// A piece of a key of npm, and not npm_config_registry or npm_execpath.
const CUT_NPM =
  /(?<![A-Za-z0-9])npm_(?=[a-z]{0,35}[A-Z\d])[A-Za-z\d]{4,35}(?![A-Za-z\d_])/g;
const BEARER = /\bBearer +([A-Za-z0-9_.~+/=-]{12,})/gi;
// A place for a key in an example is no key.
const isPlace = (words) => /^(?:[[{<$%]|process\.|env\.|os\.)/.test(words);

function findKeys(text) {
  const found = [];
  const add = (from, words, isSure) =>
    found.push(match('key', from, from + words.length, isSure));
  for (const { 0: all, 1: start, 2: after, index } of text.matchAll(STARTS)) {
    const rest = after.replace(/[.-]+$/, '');
    if (rest === '') continue;
    if (needsDigit.has(start) && !/\d/.test(rest)) continue;
    const words = all.slice(0, start.length + rest.length);
    add(index, words, rest.length >= 16 && !publicStarts.has(start));
  }
  for (const { form } of KEY_FORMS)
    for (const { 0: words, index } of text.matchAll(form))
      add(index, words, true);
  for (const { 0: words, index } of text.matchAll(CUT_NPM))
    add(index, words, false);
  for (const { 0: all, 1: words, index } of text.matchAll(AFTER_WORDS)) {
    if (isPlace(words) || words.length < 4) continue;
    const value = words.replace(/[.)]+$/, '');
    add(
      index + all.length - words.length,
      value,
      value.length >= 12 && /\d/.test(value),
    );
  }
  for (const { 0: all, 1: words, index } of text.matchAll(BEARER))
    if (/\d/.test(words)) add(index + all.length - words.length, words, true);
  return found;
}

const PASSWORD =
  /(?:(?<![A-Za-z])(?:password|passwd|pwd|pw|passphrase|passcode|pass|pin)|(?<=[a-z])(?:Password|Passphrase|Passcode))((?:["']|\*\*|__)?[ \t]*[:=](?:\*\*|__)?[ \t]*|[ \t]+is:?[ \t]+)/gi;
function findPasswords(text) {
  const found = [];
  for (const { 0: words, 1: link, index } of text.matchAll(PASSWORD)) {
    let from = index + words.length;
    const isSure = /[:=]/.test(link);
    // On the line under it, when that has nothing else.
    const under =
      isSure &&
      /^\r?\n[ \t]*(?=\S{6,}[ \t]*(?:\r?\n|$))/.exec(
        text.slice(from, from + 200),
      );
    if (under) from += under[0].length;
    const end = text.indexOf('\n', from);
    const line = text
      .slice(from, Math.min(end === -1 ? text.length : end, from + 200))
      .replace(/\s+$/, '');
    const quoted = /^(["'`])(.+?)\1/.exec(line);
    const isRow = /[:=][^;=]*;[^;]*=/.test(line) || line.endsWith(';');
    const isPhrase = /^passphrase/i.test(words);
    let value;
    if (quoted) [, , value] = quoted;
    else if (isSure && isPhrase) value = line;
    else if (isRow || /;[^;\s]+=/.test(line)) [value] = line.split(';');
    else [value] = line.split(/\s/);
    if (!isSure) value = value.replace(/[.,!?]+$/, '');
    if (value === '') continue;
    const start = quoted ? from + 1 : from;
    found.push(
      match('password', start, start + value.length, isSure && !under),
    );
  }
  return found;
}

// With the same length, the first one wins.
const FINDERS = {
  key: findKeys,
  password: findPasswords,
  privatekey: findPrivateKeys,
  link: findLinks,
  email: findEmails,
  iban: findIbans,
  card: findCards,
  ssn: findSocials,
  itin: findSocials,
  account: findAccounts,
  phone: findPhones,
  ip: findIps,
};
const ORDER = Object.keys(FINDERS);

// Matches never overlap. The longest one wins, and with the same length the first kind.
export function withoutOverlap(all, order = ORDER) {
  const first = all.toSorted(
    (a, b) =>
      b.to - b.from - (a.to - a.from) ||
      order.indexOf(a.kind) - order.indexOf(b.kind) ||
      b.isSure - a.isSure ||
      a.from - b.from,
  );
  const taken = [];
  const places = new Set();
  for (const one of first) {
    let isFree = true;
    for (let at = one.from; at < one.to && isFree; at += 1)
      isFree = !places.has(at);
    if (!isFree) continue;
    for (let at = one.from; at < one.to; at += 1) places.add(at);
    taken.push(one);
  }
  return taken.sort((a, b) => a.from - b.from);
}

// [{ kind, from, to, isSure }] in the order of the text. Almost one of these isn't sure.
export function findForms(text, kinds = ORDER) {
  const spaced = withSpaces(text);
  const finders = new Set(kinds.map((kind) => FINDERS[kind]));
  const all = [...finders].flatMap((find) => find(spaced));
  return withoutOverlap(all.filter(({ kind }) => kinds.includes(kind)));
}
// Every space that a page or a PDF gives is a space. The places stay the same.
const withSpaces = (text) =>
  text.replace(/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' ');

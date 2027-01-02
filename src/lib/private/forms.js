// What is private and has a fixed form: an address, a card, an IBAN, a key or a password.
// Rule R8 in specs/safe-to-paste.md. The forms of keys and the lengths of IBANs can change,
// so they are in starts.js and countries.js, with the day and where they come from.
import { clean, withLongDashes, withoutMarks } from './clean.js';
import { IBAN_LENGTHS } from './countries.js';
import { findKeys } from './keys.js';
import { findLinks, findPrivateKeys } from './links.js';
import { findAccounts, findIps, findPhones, findSocials } from './numbers.js';
import { findPasswords } from './passwords.js';

const match = (kind, from, to, isSure) => ({ kind, from, to, isSure });
const isLetterOrDigit = (sign) => /[\p{L}\p{N}]/u.test(sign ?? '');
const SPELLED = new Set(
  'email iban card ssn itin account phone ip key'.split(' '),
);

// An address is looked for from its @ to both sides. A pattern that starts at the name
// would try every letter of a long text again and again.
// An accent can be a sign of its own, \p{M}.
const NAME_SIGN = /[\p{L}\p{M}\p{N}._%+'\u2019-]/u;
const DOMAIN =
  /(?:[\p{L}\p{N}](?:[\p{L}\p{M}\p{N}-]{0,62})\.)+\p{L}[\p{L}\p{M}]{1,23}/uy;
function findEmails(text) {
  const found = [];
  for (let at = text.indexOf('@'); at !== -1; at = text.indexOf('@', at + 1)) {
    let from = at;
    while (from > 0 && at - from < 64 && NAME_SIGN.test(text[from - 1]))
      from -= 1;
    while (from < at && /[.'\u2019%+-]/.test(text[from])) from += 1;
    DOMAIN.lastIndex = at + 1;
    const domain = DOMAIN.exec(text);
    // "git@github.com:acme/app" is the address of code.
    const isCode =
      domain &&
      /^(?:git|hg|svn)$/i.test(text.slice(from, at)) &&
      text[DOMAIN.lastIndex] === ':';
    if (from < at && domain && !isCode)
      found.push(match('email', from, at + 1 + domain[0].length, true));
  }
  for (const { 0: words, 1: name, 2: end, index } of text.matchAll(SPOKEN)) {
    // "Look at README.md", "I work at booking.com"
    if (/ at /i.test(words) && (NO_NAME.test(name) || FILES.test(end)))
      continue;
    found.push(match('email', index, index + words.length, false));
  }
  return found;
}
const SPOKEN =
  /(?<![\p{L}\p{M}\p{N}._+@-])([\p{L}\p{N}][\p{L}\p{M}\p{N}._+-]{0,63}) ?(?: at |\[at\]|\(at\)|@ | @) ?(?:[\p{L}\p{M}\p{N}-]{1,63}(?:\.| dot | ?\[dot\] ?| ?\(dot\) ?)){1,4}(\p{L}{2,24})(?![\p{L}\p{N}])/giu;
const NO_NAME =
  /^(?:look|looks|looked|work|works|worked|working|docs?|documentation|error|errors|fail|failed|fails|line|stop|stops|stopped|start|starts|see|read|find|found|available|hosted|is|are|was|were|be|us|me|them|it|live|here|there|page|site|website|team|stay|booked|ordered|bought|shop|visit|up|down|more|point|points|aim|arrive|sign|signup|login|register|start|online|published|served|runs|running|crash|crashed)$/i;
const FILES =
  /^(?:md|mdx|js|jsx|ts|tsx|mjs|cjs|py|css|scss|html?|json|txt|csv|xml|ya?ml|xlsx?|docx?|pptx?|pdf|png|jpe?g|gif|svg|exe|sh|bat|ps|sql|java|rb|go|rs|php|cpp|log|zip|ini|toml|lock)$/i;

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
// Between its groups stands a space or a dash, or what a table or a PDF makes of that.
// "0.4111" is a fraction, and "1,5213118088684933,0929" a line of a CSV.
const CARDS =
  /(?<!\d)(?<!\d\.)\d+(?:(?:[ \t]{1,3}|-|(?: \| |[./]|\r?\n)(?=\d{4}(?!\d)))\d+)*(?!\d|\.\d)/g;
function findCards(text) {
  const found = [];
  for (const { 0: run, index } of text.matchAll(CARDS)) {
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
      // A column of years can have the right check digit by chance.
      const isApart = /[^\d -]| {2}/.test(text.slice(from, to));
      const sizes = used.map((one) => one.digits.length).join(',');
      const isOdd = isApart && !ON_A_CARD.test(sizes);
      const says = SAYS_CARD.test(text.slice(Math.max(0, from - 24), from));
      // "ZZ12 3456 7890 1234 5678" is some other code.
      const isOfCode = /[A-Z]\d{2} $/.test(
        text.slice(Math.max(0, from - 5), from),
      );
      const isLong =
        isLetterOrDigit(text[from - 1]) || isLetterOrDigit(text[to]);
      const isAlmost = (used.length > 1 && !isOfCode && !isApart) || says;
      if (!isLong && !isOdd && (isRight || isAlmost))
        found.push({
          ...match('card', from, to, isRight && (!isApart || says)),
          ...(isRight && isApart && { isApart }),
        });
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
  let isRight = false;
  for (let at = first; at < groups.length && digits.length < 20; at += 1) {
    digits += groups[at].digits;
    sizes.push(groups[at].digits.length);
    if (!isCardLong(digits)) continue;
    const isWhole = first === 0 && at === groups.length - 1;
    const isForm = sizes.length === 1 || ON_A_CARD.test(sizes.join(','));
    const isOwnRight = hasCheckDigit(digits);
    if (!isForm && !(isWhole && isOwnRight)) continue;
    // "4111 1111 1111 1111 12" is a card with something else after it.
    if (isRight && !isOwnRight) continue;
    found = at;
    isRight = isOwnRight;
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
  /(?<![\p{L}\p{N}])([A-Z]{2})\d{2}(?:[A-Z\d]{11,40}|(?:[ .-][A-Z\d]{4}){2,8}(?:[ .-][A-Z\d]{1,4})?)(?![\p{L}\p{N}])/giu;
// Broken over a line, with more space in it, or in other groups: only with the right
// check number. It is read up to the length of its country.
const IBAN_START = /(?:(?<![\p{L}\p{N}])|(?<=iban))[A-Z]{2} ?\d{2}/giu;
const IBAN_SIGN = /(?: {1,2}|\t|\r?\n|[.-])?[A-Z\d]/iy;
function openIbanAt(text, { 0: start, index }) {
  let signs = start.replace(' ', '').toUpperCase();
  const length = IBAN_LENGTHS[signs.slice(0, 2)];
  IBAN_SIGN.lastIndex = index + start.length;
  let to = index + start.length;
  while (signs.length < length) {
    const next = IBAN_SIGN.exec(text);
    if (!next) return null;
    signs += next[0].at(-1).toUpperCase();
    to = IBAN_SIGN.lastIndex;
  }
  const isRight = length && !isLetterOrDigit(text[to]) && hasCheckNumber(signs);
  return isRight ? match('iban', index, to, true) : null;
}
function findIbans(text) {
  const found = [];
  for (const { 0: words, 1: country, index } of text.matchAll(IBANS)) {
    const length = IBAN_LENGTHS[country.toUpperCase()];
    if (!length) continue;
    // In groups of four, the words of the sentence after it can look like one more group.
    const isInGroups = /[ .-]/.test(words);
    const signsIn = isInGroups ? length + Math.ceil(length / 4) - 1 : length;
    const own = words.slice(0, signsIn);
    const ends =
      own.length === signsIn && !isLetterOrDigit(text[index + signsIn]);
    const signs = own.replace(/[ .-]/g, '').toUpperCase();
    if (ends && signs.length === length && hasCheckNumber(signs)) {
      found.push(match('iban', index, index + signsIn, true));
      continue;
    }
    // Almost one. Of groups, only those with a digit, so that words after it stay out.
    const almost = isInGroups
      ? /^[A-Z\d]+(?:[ .-](?=[A-Z]*\d)[A-Z\d]+|[ .-][A-Z]{4}(?=[ .-][A-Z]*\d))*/i.exec(
          words,
        )[0]
      : words;
    const count = almost.replace(/[ .-]/g, '').length;
    if (count >= 15 && /\d{3}/.test(almost.slice(4)))
      found.push(match('iban', index, index + almost.length, false));
  }
  for (const start of text.matchAll(IBAN_START)) {
    const own = openIbanAt(text, start);
    if (own) found.push(own);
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
const WITH_DIGITS = [
  findIbans,
  findCards,
  findSocials,
  findAccounts,
  findPhones,
  findIps,
];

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

// one: what is found when a long dash is an ordinary one. It counts where the first look
// found nothing, or only a part of this same number. Two numbers stay two.
const HAS_CHECK = new Set(['card', 'iban']);
function longerThan(first, one) {
  const inIt = first.filter(({ from, to }) => from < one.to && one.from < to);
  if (inIt.length === 0) return [one];
  const isChecked = HAS_CHECK.has(one.kind) && one.isSure;
  const [part] = inIt;
  const isPart =
    inIt.length === 1 && one.from <= part.from && part.to <= one.to;
  if (!isPart || !(isChecked || part.kind === one.kind)) return [];
  return [{ ...one, isSure: isChecked }];
}

// [{ kind, from, to, isSure }] in the order of the text. Almost one of these isn't sure.
export function findForms(text, kinds = ORDER) {
  const own = clean(text);
  const finders = [...new Set(kinds.map((kind) => FINDERS[kind]))];
  const all = placed(own, finders);
  // A number or an address can also have marks in it: "**4111** 1111", "jan\\@werk.nl".
  const plain = withoutMarks(own);
  const more = finders.filter((find) =>
    [...SPELLED].some((kind) => FINDERS[kind] === find),
  );
  if (plain.text !== own.text) all.push(...placed(plain, more));
  const digits = finders.filter((find) => WITH_DIGITS.includes(find));
  const dashes = withLongDashes(plain);
  if (digits.length > 0 && dashes.text !== plain.text) {
    const first = withoutOverlap([
      ...placed(own, WITH_DIGITS),
      ...placed(plain, WITH_DIGITS),
    ]);
    all.push(
      ...placed(dashes, digits).flatMap((one) => longerThan(first, one)),
    );
  }
  return withoutOverlap(all.filter(({ kind }) => kinds.includes(kind)));
}
const placed = ({ text, placeOf, endOf }, finders) =>
  finders.flatMap((find) =>
    find(text).map((one) => ({
      ...one,
      from: placeOf(one.from),
      to: endOf(one.to),
    })),
  );

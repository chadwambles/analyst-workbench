// Phone, account, Social Security and ITIN numbers, and IP addresses, by rule R8 in
// specs/safe-to-paste.md. Each gives [{ kind, from, to, isSure }].
const match = (kind, from, to, isSure) => ({ kind, from, to, isSure });

// What can stand between two digits of a phone number: one sign, and brackets.
const BETWEEN = '(?: - |[ .\\-/]|[ .\\-]?\\(|\\)(?: - |[ .\\-])?)?';
const RUN = new RegExp(
  `(?<![\\p{L}\\d_])(?:\\+(?: (?=\\d{1,3} ))?)?\\(?\\d(?:${BETWEEN}\\d)*`,
  'gu',
);
const IN_AMERICA = new RegExp(
  `(?<![\\p{L}\\d_]|\\d[-./])(?:1(?=\\D)${BETWEEN})?\\(?[2-9]\\d{2}(?=\\D)${BETWEEN}[2-9]\\d{2}(?=\\D)${BETWEEN}\\d{4}(?![\\d_]|[-./]\\d)`,
  'gu',
);
const SAYS_PHONE =
  /(?<!\p{L})(?:phones?|ph|telephone|tel|mobile|mob|cell|calls?(?: me)?(?: (?:on|at))?|fax|whatsapp)(?:[ _-]?(?:number|no|nr))?["'.]{0,2}[ \t]*(?:is[ \t]+|[:#=][ \t]*)?["']?$/iu;
// "call 1000000 times", "on account 100000 dollars"
const COUNTED =
  /^ (?:times|units|dollars?|euros?|pounds?|usd|eur|gbp|users?|customers?|people|pieces|items?|calls?|minutes?|hours?|days|percent|records?|rows|tokens?|requests?)\b/i;
const isCounted = (text, before, to) =>
  !/[:#=]["']?[ \t]*$/.test(before) && COUNTED.test(text.slice(to, to + 16));
// The time of a computer, in seconds, and the largest number of one.
const LAST_WORD = /(?<![A-Za-z])([A-Za-z_]+)["']?[ \t]*(?:[:=][ \t]*)?$/;
const TIME_WORD =
  /^(?:(?:date|life)?time(?:stamp|out)?|epoch|unix|created|updated|expir(?:es?|y|ed|ation)|iat|exp|nbf|int(?:eger)?)$/i;
// "created_at" and "expiresIn", and not "Maxine" or "printer".
function isTime(before) {
  const [, word = ''] = LAST_WORD.exec(before) ?? [];
  const parts = word
    .replace(/([a-z])(?=[A-Z])/g, '$1_')
    .split('_')
    .filter(Boolean);
  return (
    parts.some((part) => TIME_WORD.test(part)) ||
    // "Max" can be somebody.
    (parts.length > 1 && /^max$/i.test(parts[0]))
  );
}
// A date with a period, dash or slash, with or without a time after it.
export const DATE =
  /^(?:\d{4}([-./])\d{1,2}\1\d{1,2}|\d{1,2}([-./])\d{1,2}\2(?:\d{4}|\d{2}))(?!\d|\1\d|\2\d)/;
const DECIMALS = /^\d+[.,]\d{1,2}$/;
const countDigits = (text) => text.replace(/\D/g, '').length;

// As many whole groups as have at most this many digits.
function upTo(run, most) {
  let last = null;
  for (const { index, 0: group } of run.matchAll(/\d+/g)) {
    const all = run.slice(0, index + group.length);
    if (countDigits(all) > most) break;
    last = all;
  }
  return last;
}

// With more space in it, or broken over a line.
const APART =
  /(?<![\p{L}\d_]|\d[-./])(?:\+?1[ \t\r\n.-]{1,3})?\(?[2-9]\d{2}\)?[ \t\r\n.-]{1,3}[2-9]\d{2}[ \t\r\n.-]{1,3}\d{4}(?![\d_]|[-./]\d)/gu;
export function findPhones(text) {
  const found = [];
  for (const { 0: words, index } of text.matchAll(IN_AMERICA))
    found.push(match('phone', index, index + words.length, true));
  for (const { 0: words, index } of text.matchAll(APART))
    found.push(match('phone', index, index + words.length, false));
  for (const { 0: run, index } of text.matchAll(RUN)) {
    const add = (words, isSure) =>
      found.push(match('phone', index, index + words.length, isSure));
    const digits = countDigits(run);
    if (run.startsWith('+')) {
      const own = upTo(run, 15);
      if (own && countDigits(own) >= 7) add(own, true);
      continue;
    }
    if (DATE.test(run) || DECIMALS.test(run)) continue;
    // "1250000,50" is an amount.
    if (/^[.,]\d/.test(text.slice(index + run.length))) continue;
    const before = text.slice(Math.max(0, index - 32), index);
    if (SAYS_PHONE.test(before)) {
      const own = upTo(run, 15);
      const isCount = own && isCounted(text, before, index + own.length);
      if (own && countDigits(own) >= 7 && !isCount) add(own, true);
      if (isCount) continue;
    }
    const groups = run.match(/\d+/g).length;
    if (/^\(?0/.test(run) && groups > 1 && digits >= 9 && digits <= 11)
      add(run, false);
    // With 00 in place of the +.
    if (/^\(?00\D?[1-9]/.test(run) && digits >= 11 && digits <= 17)
      add(run, false);
    if (/^\d{10}$/.test(run) && !isTime(before) && run !== '2147483647')
      add(run, false);
  }
  return found;
}

const NUMBER_OF =
  '(?:[ _-]?(?:number|num|no\\.?|nr\\.?|#))?(?: ?\\([^()\\n]{1,12}\\))?["\']?[ \\t]*(?:is[ \\t]+|[:#=|-][ \\t]*(?:\\r?\\n[ \\t]*)?)?["\']?';
const ACCOUNT = new RegExp(
  `(?<![\\p{L}])(?:account|acct\\.?|acc\\.?(?= ?(?:no|num|nr|#|:))|a/c|routing|aba|sort[ _-]?code)${NUMBER_OF}(\\d(?:[ -]?\\d)*)(?![.,]?\\d|\\p{L})`,
  'giu',
);
const ENDS_WITH =
  /(?<!\p{L})(?:account|acct\.?|a\/c)(?: (?:number|no\.?))? (?:that )?(?:ending|ends)(?: in| with)? (\d{3,6})(?!\d)/giu;
export function findAccounts(text) {
  const found = [];
  const add = ({ 0: all, 1: number, index }, words, isSure) => {
    const from = index + all.length - number.length;
    found.push(match('account', from, from + words.length, isSure));
  };
  for (const one of text.matchAll(ACCOUNT)) {
    const [, number] = one;
    // "20-00-00" after "sort code" is no date.
    if (DATE.test(number) && !/^sort/i.test(one[0])) continue;
    const own = upTo(number, 17);
    const from = one.index + one[0].length - number.length;
    if (!own || countDigits(own) < 6) continue;
    if (isCounted(text, text.slice(one.index, from), from + own.length))
      continue;
    add(one, own, true);
  }
  for (const one of text.matchAll(ENDS_WITH)) add(one, one[1], false);
  return found;
}

const SOCIAL =
  /(?<![\p{L}\d]|\d[-.])(\d{3})([- ])(\d{2})\2(\d{4})(?![\p{L}\d]|[-.]\d)/gu;
// With periods, more space, or broken over a line.
const SOCIAL_APART =
  /(?<![\p{L}\d]|\d[-.])\d{3}(?:\.\d{2}\.|(?: - |-\r?\n)\d{2}(?: - |-)|-\d{2}(?: - |-\r?\n))\d{4}(?![\p{L}\d]|[-.]\d)/gu;
const SAYS_SOCIAL = new RegExp(
  `(?<![\\p{L}])(?:ssn|social security|itin|tin|tax[ _-]?id)${NUMBER_OF}(\\d(?:[ .-]?\\d){8})(?![\\p{L}\\d]|[-.]\\d)`,
  'giu',
);
const isGivenOut = (first, middle, last) =>
  !/^(?:000|666|9\d\d)$/.test(first) && middle !== '00' && last !== '0000';
const isItin = (first, middle) => {
  const number = Number(middle);
  return (
    first.startsWith('9') &&
    ((number >= 50 && number <= 65) ||
      (number >= 70 && number <= 88) ||
      (number >= 90 && number <= 92) ||
      number >= 94)
  );
};
export function findSocials(text) {
  const found = [];
  const add = (from, words, [first, middle, last], isSaid) => {
    const isTax = isItin(first, middle);
    const isSure = isTax || isGivenOut(first, middle, last);
    // With spaces it can be any other number.
    if (!isSure && !isSaid && !words.includes('-')) return;
    found.push(
      match(isTax ? 'itin' : 'ssn', from, from + words.length, isSure),
    );
  };
  for (const { 0: words, 1: a, 3: b, 4: c, index } of text.matchAll(SOCIAL))
    add(index, words, [a, b, c], false);
  for (const { 0: words, index } of text.matchAll(SOCIAL_APART))
    found.push({
      ...match('ssn', index, index + words.length, false),
      isApart: true,
    });
  for (const { 0: all, 1: words, index } of text.matchAll(SAYS_SOCIAL)) {
    // "12-3456789" is the tax number of a company.
    if (/^\d{2}-\d{7}$/.test(words)) {
      const from = index + all.length - words.length;
      found.push(match('itin', from, from + words.length, true));
      continue;
    }
    const [, ...parts] = /^(\d{3})(\d{2})(\d{4})$/.exec(
      words.replace(/\D/g, ''),
    );
    add(index + all.length - words.length, words, parts, true);
  }
  return found;
}

const PART = '(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)';
const FOUR = new RegExp(
  // After a dash only when another address stands in front of it, as in a range.
  `(?<![\\p{L}\\d.])(?:(?<!\\d-)|(?<=\\d\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}-))(?:${PART}\\.){3}${PART}(?![\\p{L}\\d]|\\.\\d)`,
  'gu',
);
const SAYS_VERSION =
  /(?<!\p{L})(?:versions?|ver|v|release|build|firmware|software|section|chapter|paragraph|clause|article|step|firefox|chrome|edge|safari|\.net)[.:]?[ \t]{0,3}$/iu;
// After these it can be a version and an address.
const CAN_BE_VERSION =
  /(?<!\p{L})(?:oracle|java|windows|android|ios|macos|node|python|postgres(?:ql)?|mysql|server 20\d\d)[.:]?[ \t]{0,3}$/iu;
const WITH_COLONS =
  /(?<![\p{L}\d:_.])(?=[\p{L}\d]{0,4}:)[\da-f:]{2,39}(?:\.\d{1,3}){0,3}(?![\p{L}\d_:])/giu;
function isLongAddress(words) {
  const sides = words.split('::');
  if (sides.length > 2) return false;
  // "dead::beef" can be one. "Fee::" is a word with two colons.
  if (!/\d/.test(words) && sides.some((side) => side === '')) return false;
  const last = words.slice(words.lastIndexOf(':') + 1);
  const isMixed = last.includes('.');
  if (isMixed && !new RegExp(`^(?:${PART}\\.){3}${PART}$`).test(last))
    return false;
  const parts = sides.flatMap((side) => (side === '' ? [] : side.split(':')));
  const isRight = parts.every(
    (part, at) =>
      (isMixed && at === parts.length - 1) || /^[\da-f]{1,4}$/i.test(part),
  );
  const count = parts.length + (isMixed ? 1 : 0);
  return (
    isRight && (sides.length === 2 ? count >= 1 && count <= 7 : count === 8)
  );
}
export function findIps(text) {
  const found = [];
  // The address in front. In a range, the second one is what the first one is.
  let last = null;
  for (const { 0: words, index } of text.matchAll(FOUR)) {
    const before = text.slice(Math.max(0, index - 16), index);
    const first = text[index - 1] === '-' && last?.to === index - 1 && last;
    last = {
      to: index + words.length,
      isVersion: first ? first.isVersion : SAYS_VERSION.test(before),
      isSure: first ? first.isSure : !CAN_BE_VERSION.test(before),
    };
    if (!last.isVersion) found.push(match('ip', index, last.to, last.isSure));
  }
  for (const { 0: words, index } of text.matchAll(WITH_COLONS))
    if (isLongAddress(words))
      found.push(match('ip', index, index + words.length, /\d/.test(words)));
  return found;
}

// Phone, account, Social Security and ITIN numbers, and IP addresses, by rule R8 in
// specs/safe-to-paste.md. Each gives [{ kind, from, to, isSure }].
const match = (kind, from, to, isSure) => ({ kind, from, to, isSure });

// What can stand between two digits of a phone number: one sign, and brackets.
const BETWEEN = '(?:[ .\\-/\\u00a0\\u2010-\\u2013]|[ .\\-]?\\(|\\)[ .\\-]?)?';
const RUN = new RegExp(`(?<![\\p{L}\\d_])\\+?\\(?\\d(?:${BETWEEN}\\d)*`, 'gu');
const IN_AMERICA = new RegExp(
  `(?<![\\p{L}\\d_]|\\d[-./])(?:1(?=\\D)${BETWEEN})?\\(?[2-9]\\d{2}(?=\\D)${BETWEEN}[2-9]\\d{2}(?=\\D)${BETWEEN}\\d{4}(?![\\d_]|[-./]\\d)`,
  'gu',
);
const SAYS_PHONE =
  /(?<!\p{L})(?:phones?|telephone|tel|mobile|cell|calls?|fax|whatsapp)(?:[ _-]?(?:number|no|nr))?["'.]{0,2}[ \t]*(?:is[ \t]+|[:#=][ \t]*)?["']?$/iu;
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

export function findPhones(text) {
  const found = [];
  for (const { 0: words, index } of text.matchAll(IN_AMERICA))
    found.push(match('phone', index, index + words.length, true));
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
    if (SAYS_PHONE.test(text.slice(Math.max(0, index - 32), index))) {
      const own = upTo(run, 15);
      if (own && countDigits(own) >= 7) add(own, true);
    }
    const groups = run.match(/\d+/g).length;
    if (/^\(?0/.test(run) && groups > 1 && digits >= 9 && digits <= 11)
      add(run, false);
    if (/^\d{10}$/.test(run)) add(run, false);
  }
  return found;
}

const NUMBER_OF =
  '(?:[ _-]?(?:number|num|no\\.?|nr\\.?|#))?["\']?[ \\t]*(?:is[ \\t]+|[:#=][ \\t]*)?["\']?';
const ACCOUNT = new RegExp(
  `(?<![\\p{L}])(?:account|acct\\.?|a/c|routing|aba|sort[ _-]?code)${NUMBER_OF}(\\d(?:[ -]?\\d)*)(?![.,]?\\d|\\p{L})`,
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
    if (own && countDigits(own) >= 6) add(one, own, true);
  }
  for (const one of text.matchAll(ENDS_WITH)) add(one, one[1], false);
  return found;
}

const SOCIAL =
  /(?<![\p{L}\d]|\d[-.])(\d{3})([- ])(\d{2})\2(\d{4})(?![\p{L}\d]|[-.]\d)/gu;
const SAYS_SOCIAL = new RegExp(
  `(?<![\\p{L}])(?:ssn|social security|itin|tin|tax[ _-]?id)${NUMBER_OF}(\\d(?:[ -]?\\d){8})(?![\\p{L}\\d]|[-.]\\d)`,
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
  for (const { 0: all, 1: words, index } of text.matchAll(SAYS_SOCIAL)) {
    const [, ...parts] = /^(\d{3})(\d{2})(\d{4})$/.exec(
      words.replace(/\D/g, ''),
    );
    add(index + all.length - words.length, words, parts, true);
  }
  return found;
}

const PART = '(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)';
const FOUR = new RegExp(
  `(?<![\\p{L}\\d.]|\\d[-])(?:${PART}\\.){3}${PART}(?![\\p{L}\\d]|\\.\\d)`,
  'gu',
);
const SAYS_VERSION =
  /(?<!\p{L})(?:versions?|ver|v|release|build)[.:]?[ \t]{0,3}$/iu;
const WITH_COLONS =
  /(?<![\p{L}\d:_.])(?=[\p{L}\d]{0,4}:)[\da-f:]{2,39}(?:\.\d{1,3}){0,3}(?![\p{L}\d_:])/giu;
function isLongAddress(words) {
  const sides = words.split('::');
  if (sides.length > 2 || !/\d/.test(words)) return false;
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
  for (const { 0: words, index } of text.matchAll(FOUR))
    if (!SAYS_VERSION.test(text.slice(Math.max(0, index - 16), index)))
      found.push(match('ip', index, index + words.length, true));
  for (const { 0: words, index } of text.matchAll(WITH_COLONS))
    if (isLongAddress(words))
      found.push(match('ip', index, index + words.length, true));
  return found;
}

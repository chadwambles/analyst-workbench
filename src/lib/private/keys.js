// Keys of an API, by rule R8 in specs/safe-to-paste.md. The beginnings are in starts.js.
import { withoutEnd } from './ends.js';
import { isNoSecret } from './passwords.js';
import { KEY_FORMS, KEY_STARTS, PUBLIC_STARTS } from './starts.js';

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

const CLOSES = `(?:["'\`*_\\]]|</?[a-z]{1,10}>){0,4}`;
const SIGN = '(?::=|={1,3}>?|:|->)';
const OPENS = `(?:[*_|>]{1,3}[ \\t]+)?["'\`\\u201c]?(?:Bearer |Basic )?`;
// A quote with a backslash in front is a part of the value, and two backslashes are one sign.
const ESCAPED = `\\\\(?:[\\\\"']|(?![\\\\"']))`;
const AFTER_WORDS = new RegExp(
  `(?:(?<![A-Za-z]|page[_-]?|cursor[_-]?)(?:api[ _-]?key|secret|token)|(?<=[a-z])(?:Secret|Token|ApiKey))${CLOSES} ?${SIGN}${CLOSES} ?${OPENS}((?:${ESCAPED}|[^\\s"'\`,;\\\\\\u201d])+)`,
  'gi',
);
// Other names for a key, which are also used for other things. So what comes after one has
// to look like a key: SECRET_KEY, aws_secret_access_key, SecretAccessKey, session_id.
const OTHER_NAMES =
  '(?:(?<![A-Za-z])(?:[A-Za-z]{1,20}[ _-]){0,4}(?:key|secret|token|session[ _-]?id|credentials?)(?:_base|_value)?|(?<=[a-z])(?:Key|Secret|Token))';
const LOOSE = new RegExp(
  `${OTHER_NAMES}${CLOSES}[ \\t]*(?:${SIGN}${CLOSES}|(?:is|was):?(?=[ \\t])|(?=[ \\t]))(?:[ \\t]*\\r?\\n)?[ \\t]*${OPENS}((?:${ESCAPED}|[^\\s"'\`,;<>\\\\\\u201d]){16,})`,
  'gi',
);
const looksLikeKey = (value) =>
  value.length >= 16 &&
  /\d/.test(value) &&
  /[A-Za-z]/.test(value) &&
  // An address, a path or a date in words.
  !/:\/\/|^[./~]|^[\w.-]+\.(?:com|org|net|io|js|py|json|html?)$/i.test(value) &&
  // "customer-order-status-2027"
  !/^[a-z]+(?:[-_.][a-z]+)+[-_.]?\d{0,4}$/.test(value);
// A piece of a key of npm, and not npm_config_registry or npm_execpath.
const CUT_NPM =
  /(?<![A-Za-z0-9])npm_(?=[a-z]{0,35}[A-Z\d])[A-Za-z\d]{4,35}(?![A-Za-z\d_])/g;
// In a link, the next part of it is no key.
const cutEnd = (words) => {
  const next = words.search(/&[\w.-]+=/);
  return next === -1 ? withoutEnd(words, '.)]}|*>') : words.slice(0, next);
};
const BEARER = /\bBearer +([A-Za-z0-9_.~+/=-]{12,})/gi;
const AUTHORIZATION =
  /\bAuthorization["']? ?[:=] ?["']?(?:Basic|Token|ApiKey|Digest) +([A-Za-z0-9_.~+/=-]{8,})/gi;

export function findKeys(text) {
  const found = [];
  const add = (from, words, isSure) =>
    found.push({ kind: 'key', from, to: from + words.length, isSure });
  for (const { 0: all, 1: start, 2: after, index } of text.matchAll(STARTS)) {
    const rest = withoutEnd(after, '.-');
    if (rest === '') continue;
    if (needsDigit.has(start) && !/\d/.test(rest)) continue;
    const words = all.slice(0, start.length + rest.length);
    add(index, words, rest.length >= 16 && !publicStarts.has(start));
    // The rest of it on the next line.
    const next = /^\r?\n([A-Za-z0-9_-]{8,})(?=[ \t]*(?:\r?\n|$))/.exec(
      text.slice(index + words.length, index + words.length + 300),
    );
    if (next && /\d/.test(next[1]) && /[A-Za-z]/.test(next[1]))
      add(
        index + words.length + next[0].length - next[1].length,
        next[1],
        false,
      );
  }
  for (const { form } of KEY_FORMS)
    for (const { 0: words, index } of text.matchAll(form))
      add(index, words, true);
  for (const { 0: words, index } of text.matchAll(CUT_NPM))
    add(index, words, false);
  for (const { 0: all, 1: words, index } of text.matchAll(AFTER_WORDS)) {
    if (isNoSecret(words) || words.length < 4) continue;
    const value = cutEnd(words);
    // "Secret: nobody likes the new logo"
    const isSaid =
      /^[A-Za-z]+$/.test(value) &&
      /^ +[a-z]/.test(text.slice(index + all.length, index + all.length + 9));
    if (isSaid) continue;
    if (!/[\p{L}\p{N}]/u.test(value)) continue;
    add(
      index + all.length - words.length,
      value,
      value.length >= 12 && /\d/.test(value),
    );
  }
  for (const { 0: all, 1: words, index } of text.matchAll(LOOSE)) {
    const value = cutEnd(words);
    if (isNoSecret(words) || !looksLikeKey(value)) continue;
    add(index + all.length - words.length, value, true);
  }
  for (const { 0: all, 1: words, index } of text.matchAll(BEARER))
    if (/\d/.test(words)) add(index + all.length - words.length, words, true);
  for (const { 0: all, 1: words, index } of text.matchAll(AUTHORIZATION))
    add(index + all.length - words.length, words, true);
  return found;
}

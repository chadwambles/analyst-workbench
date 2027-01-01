// Links with a key or a password in them, and private keys, by rule R8 in
// specs/safe-to-paste.md. Each gives [{ kind, from, to, isSure }].
import { PRIVATE_KEY, SECRET_PATHS } from './starts.js';

const match = (kind, from, to, isSure) => ({ kind, from, to, isSure });

const HAS_LOGIN = /^[^/?#@]*:[^/@]+@/;
const SECRET_PART =
  /(?:token|secret|password|passwd|pwd|sig|signature|auth|credentials?)$/i;
// These are in ordinary links too.
const KEY_PART = /key$|^code$/i;
const LONG = 12;
// Whether the link has something secret in it: 'sure', 'maybe' or null.
function secretIn(link) {
  const after = link.slice(link.indexOf('://') + 3);
  if (HAS_LOGIN.test(after)) return 'sure';
  if (SECRET_PATHS.some(({ form }) => form.test(link))) return 'sure';
  let found = null;
  for (const part of after.split(/[?&#;]/).slice(1)) {
    const at = part.indexOf('=');
    if (at < 1 || at === part.length - 1) continue;
    const name = part.slice(0, at);
    if (SECRET_PART.test(name)) return 'sure';
    if (!KEY_PART.test(name)) continue;
    if (part.length - at - 1 >= LONG) return 'sure';
    found = 'maybe';
  }
  return found;
}

// From its "://" to both sides. A pattern that starts at the name would try every letter
// of a long text again and again.
const REST = /[^\s<>"'`\\|]+/y;
export function findLinks(text) {
  const found = [];
  let last = 0;
  for (
    let at = text.indexOf('://');
    at !== -1;
    at = text.indexOf('://', at + 3)
  ) {
    if (at < last) continue;
    let from = at;
    while (from > last && at - from < 20 && /[a-z\d+.-]/i.test(text[from - 1]))
      from -= 1;
    while (from < at && !/[a-z]/i.test(text[from])) from += 1;
    REST.lastIndex = at + 3;
    const rest = REST.exec(text);
    if (from === at || !rest) continue;
    let words = text.slice(from, REST.lastIndex).replace(/[.,;:!?*_]+$/, '');
    // A bracket that isn't opened in it is from the text around it.
    while (/[)\]}]$/.test(words)) {
      const end = words.at(-1);
      const start = { ')': '(', ']': '[', '}': '{' }[end];
      if (words.split(start).length >= words.split(end).length) break;
      words = words.slice(0, -1).replace(/[.,;:!?*_]+$/, '');
    }
    last = from + words.length;
    const secret = secretIn(words);
    if (secret) found.push(match('link', from, last, secret === 'sure'));
  }
  return found;
}

// An empty line, also with the ">" of a mail in front of it.
const EMPTY_LINE = /\r?\n[ \t>]*(?=\r?\n)|\\n\\n/g;
export function findPrivateKeys(text) {
  const found = [];
  let last = 0;
  for (const { 0: start, 1: name, index } of text.matchAll(PRIVATE_KEY.form)) {
    if (index < last) continue;
    const body = index + start.length;
    const line = `${'-'.repeat(5)}END ${name}${'-'.repeat(5)}`;
    const end = text.indexOf(line, body);
    if (end === -1) {
      EMPTY_LINE.lastIndex = body;
      last = EMPTY_LINE.exec(text)?.index ?? text.length;
    } else last = end + line.length;
    found.push(match('privatekey', index, last, true));
  }
  return found;
}

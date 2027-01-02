// Every value once: rules R10 and R11 in specs/safe-to-paste.md.

import { ANY_DASH, clean } from '../../lib/private/clean.js';

// In these a capital letter makes another one.
const EXACT = new Set(['key', 'privatekey', 'password', 'link']);
const NUMBERS = new Set(['card', 'iban', 'account', 'ssn', 'itin', 'phone']);

// What is the same for two ways of writing one value.
export function keyOf({ kind }, words) {
  if (EXACT.has(kind)) return `${kind}:${words}`;
  const small = clean(words)
    .text.normalize('NFC')
    .toLowerCase()
    .replace(ANY_DASH, '-');
  if (NUMBERS.has(kind)) return `number:${small.replace(/[\s()./-]/g, '')}`;
  return `text:${small.replace(/\s+/g, ' ').trim()}`;
}

// found: from find.js. Gives [{ key, kind, ownKind, text, places, isSure, why }].
export function valuesIn(text, found) {
  const values = new Map();
  for (const { kind, ownKind, from, to, isSure, why } of found) {
    const words = text.slice(from, to);
    const key = keyOf({ kind }, words);
    const own = values.get(key);
    if (own) {
      own.places.push({ from, to });
      // Once sure, always sure.
      if (isSure && !own.isSure)
        Object.assign(own, { kind, ownKind, isSure, why });
      continue;
    }
    values.set(key, {
      key,
      kind,
      ownKind,
      text: words,
      places: [{ from, to }],
      isSure,
      why,
    });
  }
  return [...values.values()];
}

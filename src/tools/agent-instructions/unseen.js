// Signs that nobody sees, and that can hide a key from the rules or hold text for an agent.
// The ones that join letters and pictures stay.
const UNSEEN =
  /\u034f|[\u180b-\u180e]|[\u00ad\u061c\u115f\u1160\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\u3164\ufeff\uffa0\ufff9-\uffff\u{e0000}-\u{e0fff}]/gu;
export const seen = (text) => text.replace(UNSEEN, '').replace(/\p{Cs}/gu, '');

const inAll = (value) => {
  if (typeof value === 'string') return seen(value);
  if (Array.isArray(value)) return value.map(inAll);
  return value !== null && typeof value === 'object'
    ? Object.fromEntries(
        Object.entries(value).map(([part, own]) => [part, inAll(own)]),
      )
    : value;
};
const known = new WeakMap();
// A set or a row without them, as the made files have it. So the rules look at the same
// words that an agent gets.
export function asSeen(item) {
  if (!known.has(item)) known.set(item, inAll(item));
  return known.get(item);
}

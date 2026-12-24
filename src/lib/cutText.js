// The start of a text, at most limit long. An emoji takes two places, and half of
// one would show as a broken character.
export const cutText = (text, limit) =>
  text.slice(0, limit).replace(/[\uD800-\uDBFF]$/, '');

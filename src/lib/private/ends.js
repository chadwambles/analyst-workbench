// The text without these signs at its end. One step for each sign, where a pattern would
// start again at every sign of a long row.
export function withoutEnd(text, signs) {
  let to = text.length;
  while (to > 0 && signs.includes(text[to - 1])) to -= 1;
  return text.slice(0, to);
}

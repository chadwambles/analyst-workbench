// A short code of a value, to see later whether it is still the same. It starts with a
// letter, or a spreadsheet could take it for a number.
export function shortCode(value) {
  const text = JSON.stringify(value);
  let one = 0xdeadbeef;
  let two = 0x41c6ce57;
  for (let at = 0; at < text.length; at += 1) {
    const unit = text.charCodeAt(at);
    one = Math.imul(one ^ unit, 2654435761);
    two = Math.imul(two ^ unit, 1597334677);
  }
  return `c${(one >>> 0).toString(36)}${(two >>> 0).toString(36)}`;
}

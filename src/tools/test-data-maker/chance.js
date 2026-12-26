// Chance that is the same on every device: a number from 0 up to, and without, size,
// that only depends on key, row and turn.
function hashOf(text) {
  let hash = 2166136261;
  for (let at = 0; at < text.length; at += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(at), 16777619);
  }
  return hash >>> 0;
}

function mix(number) {
  let next = number | 0;
  next = Math.imul(next ^ (next >>> 16), 0x85ebca6b);
  next = Math.imul(next ^ (next >>> 13), 0xc2b2ae35);
  return (next ^ (next >>> 16)) >>> 0;
}

export function chanceOf(key) {
  const seed = hashOf(key);
  return (size, row, turn = 0) => {
    const one = mix(seed + Math.imul(row + 1, 0x9e3779b1) + turn * 0x7f4a7c15);
    const two = mix(one ^ 0x5bd1e995);
    // 53 bits, so that a large range has no gaps.
    return Math.floor(((one * 2 ** 21 + (two >>> 11)) / 2 ** 53) * size);
  };
}

// The numbers from 0 up to size in another order.
export function mixedUp(size, chance, turn) {
  const order = Array.from({ length: size }, (_, index) => index);
  for (let at = size - 1; at > 0; at -= 1) {
    const other = chance(at + 1, at, turn);
    [order[at], order[other]] = [order[other], order[at]];
  }
  return order;
}

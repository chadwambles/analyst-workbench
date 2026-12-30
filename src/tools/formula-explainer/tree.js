// What the explanation and the traps both need of a formula that is read. Nothing here
// calls itself: a sum of thousands of parts is thousands deep.
import { inside, plain } from '../../lib/formula/read.js';

// Every node, what is worked out first comes first, and from left to right.
export function insideOut(tree) {
  const found = [];
  const left = [tree];
  while (left.length > 0) {
    const node = left.pop();
    found.push(node);
    left.push(...inside(node));
  }
  return found.reverse();
}

// Without the parentheses around it, or a plus in front.
export function bare(node) {
  let one = node;
  while (
    one.type === 'group' ||
    one.type === 'array' ||
    (one.type === 'before' && one.sign === '+')
  )
    one = one.of;
  return one;
}

// What is typed in: a number, a text, true or false. undefined for anything else.
export function typedValue(node) {
  const one = bare(node);
  if (one.type === 'empty') return 0;
  if (['number', 'text', 'yesno'].includes(one.type)) return one.value;
  if (one.type === 'before' && one.sign === '-') {
    const of = bare(one.of);
    if (of.type === 'number') return -of.value;
  }
  return undefined;
}

function wordsOf(node, text, byCell) {
  const words = plain(text.slice(node.from, node.to));
  if (!byCell || node.type !== 'ref') return words;
  // A "$" in the name of a sheet belongs to the name.
  const at = words.lastIndexOf('!') + 1;
  return words.slice(0, at) + words.slice(at).replaceAll('$', '');
}

// A number for each node. Two nodes with the same one are the same words, apart from
// spaces, letter case and parentheses around them. byCell: $B2 is the same as B2 too,
// because it is the same cell.
export function numberSame(tree, text, { byCell = false } = {}) {
  const numbers = new Map();
  const same = new Map();
  for (const node of insideOut(tree)) {
    const one = bare(node);
    if (one !== node) {
      same.set(node, same.get(one));
      continue;
    }
    const inner = inside(node).map((part) => same.get(part));
    const own =
      node.type === 'text' || node.type === 'number'
        ? node.value
        : inner.length > 0
          ? `${node.name ?? node.sign ?? ''} ${node.rows?.map((row) => row.length) ?? ''}`
          : wordsOf(node, text, byCell);
    const key = JSON.stringify([node.type, own, inner]);
    if (!numbers.has(key)) numbers.set(key, numbers.size);
    same.set(node, numbers.get(key));
  }
  return same;
}

// The answers of the last formulas. The screen asks for the same one many times.
export function remember(work, most = 1000) {
  const known = new Map();
  return (text, options = {}) => {
    const key = JSON.stringify([
      text,
      options.program,
      options.version,
      options.copied,
    ]);
    if (!known.has(key)) {
      if (known.size >= most) known.delete(known.keys().next().value);
      known.set(key, work(text, options));
    }
    return known.get(key);
  };
}

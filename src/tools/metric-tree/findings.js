// What the tool finds in the parts of a tree. Rules R9 to R13 in
// specs/metric-tree.md.
import {
  addUp,
  exactWords,
  howFarOff,
  isPercent,
  madeWords,
  readValue,
  typedWords,
} from './numbers.js';
import { treeOf } from './tree.js';

const MOST_LEVELS = 4;
const ROUNDING = 1; // In percent.
const MOST_SHOWN = 6; // Parts in a sum. With more, the middle is left out.

const LEVELS = ['Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
// 5 is "Five", and 12 is "12".
export const levelWords = (level) => LEVELS[level - 5] ?? `${level}`;

const SIGNS = { add: '+', multiply: '\u00d7' };

// "400 + 600", or "1,000 - 300" when a part is negative.
function sumWords(how, parts) {
  const words = parts.map(({ value }, index) => {
    const number = typedWords(value);
    const isTaken = how === 'add' && index > 0 && number.startsWith('-');
    return {
      sign: isTaken ? '-' : SIGNS[how],
      number: isTaken ? number.slice(1) : number,
    };
  });
  const write = ({ sign, number }, index) =>
    index === 0 ? number : ` ${sign} ${number}`;
  if (words.length <= MOST_SHOWN) return words.map(write).join('');
  const last = words.at(-1);
  return `${words
    .slice(0, MOST_SHOWN - 1)
    .map(write)
    .join('')} ${SIGNS[how]} ... ${last.sign} ${last.number}`;
}

// R10. What the parts of a number make, or null when it can't be worked out:
// { fits, isExact, off, made, value, line }.
export function sumOf({ value, how }, parts) {
  const whole = readValue(value);
  const numbers = parts.map((part) => readValue(part.value));
  if (!how || parts.length < 2 || whole === null || numbers.includes(null))
    return null;
  const total =
    how === 'add' ? addUp(numbers) : numbers.reduce((a, b) => a * b);
  const { percent, words: off } = howFarOff(whole, total);
  const isExact = percent === 0;
  const asPercent = parts.every((part) => isPercent(part.value));
  const made = isExact
    ? exactWords(whole, asPercent)
    : madeWords(total, whole, { asPercent, typed: numbers });
  const sum = `${sumWords(how, parts)} = ${made}`;
  const own = typedWords(value);
  const fits = percent <= ROUNDING;
  const start = fits ? 'Fits, with rounding' : "Doesn't fit";
  return {
    fits,
    isExact,
    off,
    made,
    value: own,
    line: isExact
      ? `Fits: ${sum}.`
      : `${start}: ${sum}, but the value is ${own}. That is ${off} off.`,
  };
}

// ": 400 of 1,000", for a number with only one part that is less or more than that.
function shareWords({ value, how }, [part]) {
  const [whole, one] = [readValue(value), readValue(part.value)];
  const canTell = how !== 'multiply' && whole !== null && one !== null;
  if (!canTell || whole === one) return '';
  return `: ${typedWords(part.value)} of ${typedWords(value)}`;
}

// What there is to say about a part: [{ kind, line, check, isFine }]. kind is the
// name of its status in logic.js, and check is the word for it in the exports.
// shape: what treeOf gives, for who calls this for each part.
export function findingsOf(part, shape) {
  const under = shape.partsOf(part.id);
  const level = shape.levelOf(part.id);
  const found = [];
  const sum = sumOf(part, under);
  if (sum) {
    const { fits, isExact, off, line } = sum;
    const check = isExact ? 'Fits' : `${fits ? 'Rounding, ' : ''}${off} off`;
    found.push({ kind: 'sum', line, check, isFine: fits });
  }
  if (level > MOST_LEVELS)
    found.push({
      kind: 'deep',
      line: `On level ${levelWords(level).toLowerCase()}. Can you leave a level out?`,
    });
  if (under.length === 1)
    found.push({
      kind: 'onePart',
      line: `Only one part${shareWords(part, under)}. What else drives it?`,
      check: 'Only one part',
    });
  if (under.length === 0 && part.can === 'no')
    found.push({
      kind: 'fixed',
      line: "Your team can't change it. Why is it in the tree?",
      check: 'Nobody can change it',
    });
  return found;
}

// R13. The lines for one part. index counts from 0.
export const linesOf = (tree, index) =>
  findingsOf(tree.parts[index], treeOf(tree)).map(({ line }) => line);

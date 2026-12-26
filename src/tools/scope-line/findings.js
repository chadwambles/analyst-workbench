// R8 to R10 in specs/scope-line.md: what is on two sides, and what counts as empty.
import { isFilled } from '../../lib/sheet/work.js';
import { onlyWords, tidy } from '../../lib/words.js';

const NOBODY = [
  'nobody',
  'no one',
  'none',
  'not yet',
  'nobody yet',
  'no one yet',
  'tbd',
  'n/a',
  '?',
  '-',
];
const NO_DAY = [
  'soon',
  'later',
  'asap',
  'as soon as possible',
  'tbd',
  'to be decided',
  'to be determined',
  'unknown',
  'not sure',
  'sometime',
  'someday',
  'eventually',
  'when we know',
  'n/a',
  'none',
  'no date',
  '?',
  '-',
];
const isWordFor = (list) => {
  const isOne = onlyWords(list);
  return (text) => !isFilled(text) || isOne(text);
};
export const isNobody = isWordFor(NOBODY);
export const isNoDay = isWordFor(NO_DAY);

export const isOut = ({ side }) => side === 'out' || side === 'later';
export const hasSide = ({ thing, side }) => isFilled(thing) && side !== '';

const plain = (thing) =>
  tidy(thing)
    .toLowerCase()
    .replace(/[\s.!]+$/, '')
    .replace(/^(?:the|an?) /, '');

// The place of the first item above this one that is the same thing on another side,
// or -1.
export function otherSideOf({ items }, index) {
  const item = items[index];
  if (!hasSide(item)) return -1;
  return items
    .slice(0, index)
    .findIndex(
      (one) =>
        hasSide(one) &&
        one.side !== item.side &&
        plain(one.thing) === plain(item.thing),
    );
}

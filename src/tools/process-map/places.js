// The words for where a step goes, and how they are read. Rules R3, R6 and R12 in
// specs/process-map.md.

import { cutText } from '../../lib/cutText.js';
import { END, NEXT, placeOf } from './flow.js';

export const NEXT_WORDS = 'The next step';
export const END_WORDS = 'The end';
export const NOT_CHOSEN = '(not chosen yet)';

const plain = (text) => text.trim().toLowerCase().replace(/\s+/g, ' ');
const shorten = (text) => (text.length > 60 ? `${cutText(text, 60)}...` : text);

// Where a step goes, in words for a file: a step by its number. Empty when
// nothing is chosen. before: what goes in front of a number.
export function placeWords(steps, index, part, before = '') {
  const value = steps[index][part];
  if (value === NEXT) return NEXT_WORDS;
  if (value === END) return END_WORDS;
  const place = placeOf(steps, index, part);
  return place === null ? '' : `${before}${place + 1}`;
}

// Reads those words, as { value }, { number } for a step by its number, or
// { problem }. Without any, a step goes to the next one, and an "If no" is not
// given.
export function readPlace(part, text) {
  const words = plain(text);
  if (!words) return { value: part === 'next' ? NEXT : '' };
  if (words === plain(NOT_CHOSEN)) return { value: '' };
  if (words === plain(NEXT_WORDS)) return { value: NEXT };
  if (words === plain(END_WORDS)) return { value: END };
  const number = words.match(/^(?:step )?(\d+)$/)?.[1];
  if (number) return { number: Number(number) };
  return {
    problem: `"${shorten(text.trim())}" is not somewhere to go. It can be "${NEXT_WORDS}", "${END_WORDS}" or the number of a step, such as 4.`,
  };
}

// Turns the numbers that steps go to into the ids of those steps.
// steps: [{ id, number, next, ifNo }], with next and ifNo as readPlace gives them.
// item: what a number counts, such as "step".
// Returns { links } with { next, ifNo } for each step, or { problem, index } with
// the first step that can't be linked.
export function linkSteps(steps, item) {
  const links = [];
  for (const [index, step] of steps.entries()) {
    const link = {};
    for (const part of ['next', 'ifNo']) {
      const { value, number, problem } = step[part];
      if (problem) return { problem, index };
      const found = steps.filter((one) => one.number === number);
      if (number === undefined) link[part] = value;
      else if (found.length === 0) {
        return { problem: `There is no ${item} ${number} to go to.`, index };
      } else if (found.length > 1) {
        return {
          problem: `It goes to ${item} ${number}, but ${found.length} have that number.`,
          index,
        };
      } else if (found[0] === step) {
        return { problem: 'It goes to itself.', index };
      } else link[part] = found[0].id;
    }
    links.push(link);
  }
  return { links };
}

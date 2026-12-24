// The choices about a person, and how each one is read. Rules R3, R4 and R11 in
// specs/stakeholder-map.md.

import { cutText } from '../../lib/cutText.js';

export const isFilled = (text) => text.trim() !== '';

const LEVELS = [
  ['high', 'High'],
  ['low', 'Low'],
];

// As [saved, shown], in the order they are offered. An empty influence or
// interest is one that is not given yet.
export const CHOICES = {
  influence: LEVELS,
  interest: LEVELS,
  result: [
    ['', 'Not tested yet'],
    ['held', 'Held up'],
    ['wrong', 'Was wrong'],
    ['unclear', "Can't tell yet"],
  ],
};

export const isChoice = (part, value) =>
  value === '' || CHOICES[part].some(([saved]) => saved === value);

export const choiceWords = (part, value) =>
  CHOICES[part].find(([saved]) => saved === value)?.[1] ?? '';

// R4. In the order of the grid.
export const GROUPS = [
  {
    id: 'closely',
    words: 'Manage closely',
    influence: 'high',
    interest: 'high',
    line: 'Decide with them, and talk often.',
  },
  {
    id: 'satisfied',
    words: 'Keep satisfied',
    influence: 'high',
    interest: 'low',
    line: 'Keep it short, and ask before anything that touches them.',
  },
  {
    id: 'informed',
    words: 'Keep informed',
    influence: 'low',
    interest: 'high',
    line: 'Tell them early, and ask what you have missed.',
  },
  {
    id: 'monitor',
    words: 'Monitor',
    influence: 'low',
    interest: 'low',
    line: 'Check now and then if anything has changed.',
  },
];

export const NOT_PLACED = 'Not placed yet';

// The group of a person, or undefined while they are not placed.
export const groupOf = (person) =>
  GROUPS.find(
    ({ influence, interest }) =>
      person.influence === influence && person.interest === interest,
  );

const plain = (text) =>
  text.trim().toLowerCase().replace(/\s+/g, ' ').replaceAll('\u2019', "'");
const shorten = (text) => (text.length > 60 ? `${cutText(text, 60)}...` : text);

const NAMED = {
  influence: 'an influence',
  interest: 'an interest',
  result: 'a result',
};

function choiceList(part) {
  const words = CHOICES[part].map(([, shown]) => shown);
  return `It can be ${words.slice(0, -1).join(', ')} or ${words.at(-1)}.`;
}

// R5 and R11. A choice from its words, as { value }, or { problem } in words.
export function readChoice(part, text) {
  const words = plain(text);
  if (!words) return { value: '' };
  const found = CHOICES[part].find(([, shown]) => plain(shown) === words);
  return found
    ? { value: found[0] }
    : {
        problem: `"${shorten(text.trim())}" is not ${NAMED[part]}. ${choiceList(part)}`,
      };
}

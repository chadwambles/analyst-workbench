// The words for each choice, and how they are read. Rules R3, R5, R8 and R14 in
// specs/readout-builder.md.

import { cutText } from '../../lib/cutText.js';

export const KINDS = {
  problem: 'Problem',
  good: 'Going well',
  know: 'Worth knowing',
};

export const GOES_TO = {
  both: 'Both',
  sponsor: 'Sponsor only',
  team: 'Team only',
};

export const NEEDS = {
  decision: 'A decision',
  help: 'Help with something',
  nothing: 'Nothing right now',
};

// The shorter words that import takes too, and what no words mean.
const READ = {
  kind: { choices: KINDS, empty: '', name: 'a kind' },
  goesTo: {
    choices: GOES_TO,
    also: { sponsor: 'sponsor', team: 'team' },
    empty: 'both',
    name: 'who gets it',
  },
  need: {
    choices: NEEDS,
    also: { decision: 'decision', help: 'help', nothing: 'nothing' },
    empty: '',
    name: 'what you need',
  },
};

const plain = (text) => text.trim().toLowerCase().replace(/\s+/g, ' ');
const shorten = (text) => (text.length > 60 ? `${cutText(text, 60)}...` : text);

// Reads the words for a kind, who gets a fact or a need, as { value }, or
// { problem }.
export function readChoice(part, text) {
  const { choices, also = {}, empty, name } = READ[part];
  const words = plain(text);
  if (!words) return { value: empty };
  const found = Object.entries(choices).find(
    ([, choice]) => plain(choice) === words,
  );
  const value = found?.[0] ?? (Object.hasOwn(also, words) && also[words]);
  if (value) return { value };
  const [first, second, last] = Object.values(choices);
  return {
    problem: `"${shorten(text.trim())}" is not ${name}. It can be "${first}", "${second}" or "${last}".`,
  };
}

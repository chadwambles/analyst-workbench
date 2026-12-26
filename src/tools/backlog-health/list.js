// R15 in specs/backlog-health.md: what to talk about with the team.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { findingsOf, inDays } from './findings.js';

const GROUPS = [
  {
    kind: 'double',
    heading: 'Merge, or close one',
    words: ({ number, title, own }) =>
      `the same as ${own || `item ${number}`}, ${title.trim()}`,
  },
  {
    kind: 'stuck',
    heading: 'Ask what is in the way',
    words: ({ days }) => `in progress for ${inDays(days)}`,
  },
  {
    kind: 'big',
    heading: 'Split into smaller items',
    words: ({ size }) => `size ${size}`,
  },
  {
    kind: 'old',
    heading: 'Close, or say why not',
    words: ({ days }) => `waiting for ${inDays(days)}`,
  },
  {
    kind: 'vague',
    heading: 'Say what has to change',
    words: ({ words }) => (words ? `says "${words}"` : 'a very short title'),
  },
  { kind: 'noWhy', heading: 'Say why it matters', words: () => '' },
];

function pointOf({ number, title }, words) {
  const name = [number, title].filter(isFilled).map((text) => text.trim());
  return withEnd(
    [name.join(', '), words].filter(Boolean).join(': '),
    words ? '.' : undefined,
  );
}

// See TextResult. Null while nothing needs a look.
export function listOf(backlog) {
  const found = findingsOf(backlog);
  const open = backlog.items
    .filter(({ id, keep }) => found.has(id) && !isFilled(keep))
    .map((item) => ({ item, first: found.get(item.id)[0] }));
  if (open.length === 0) return null;
  const all = backlog.items.length;
  return {
    title: backlog.title,
    parts: [
      {
        text: `${open.length} of ${all} ${all === 1 ? 'item' : 'items'} ${open.length === 1 ? 'needs' : 'need'} a look.`,
      },
      ...GROUPS.map(({ kind, heading, words }) => ({
        heading,
        items: open
          .filter(({ first }) => first.kind === kind)
          .map(({ item, first }) => pointOf(item, words(first))),
      })),
    ],
  };
}

const copied = (toText) => (backlog) => {
  const list = listOf(backlog);
  return list ? toText(list) : '';
};
export const listText = copied(toMarkdownResult);
export const listPlain = copied(toPlainResult);

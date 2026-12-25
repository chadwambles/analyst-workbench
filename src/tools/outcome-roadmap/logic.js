// The rules from specs/outcome-roadmap.md. findings.js has what is found in an
// item, and board.js the roadmap itself. src/lib/sheet/ holds, saves, exports and
// imports the roadmaps.
import { isFilled } from '../../lib/sheet/work.js';
import { WHEN } from './board.js';
import { findingsOf, foundWords } from './findings.js';

export const STATUS = {
  noItems: 'Add an item',
  noText: 'Write every item',
  noWhen: 'Say when',
  noResult: 'Say what it changes',
  feature: 'Say more than the feature',
  notSeen: 'Say how you will see it',
  noNumber: 'Add a number',
  date: 'Take the date out',
  much: 'Do less now',
  ready: 'Ready',
};
export const MOST_NOW = 3;

const isOpen = (item, kind) => !isFilled(item.keep) && findingsOf(item)[kind];

function featureMessage(item) {
  const { place, word } = findingsOf(item).feature;
  const about = {
    start: `starts with "${word}". That is the work, not the result.`,
    end: `ends with "${word}". That is the work, not the result.`,
    again: 'just repeats the item.',
  };
  return `The result of "${item.text.trim()}" ${about[place]} What changes for people when it is done?`;
}

// The statuses 2 to 8, in order. part: where to fix it.
const GAPS = [
  {
    status: 'noText',
    test: ({ text }) => !isFilled(text),
    part: 'text',
    ask: (_, number) => `Item ${number} has no text. What is it?`,
  },
  {
    status: 'noWhen',
    test: ({ when }) => when === '',
    part: 'when',
    ask: ({ text }) => `Is "${text.trim()}" for now, next or later?`,
  },
  {
    status: 'noResult',
    test: ({ result }) => !isFilled(result),
    part: 'result',
    ask: ({ text }) =>
      `What will be different for people once "${text.trim()}" is done?`,
  },
  {
    status: 'feature',
    test: (item) => isOpen(item, 'feature'),
    part: 'result',
    ask: featureMessage,
  },
  {
    status: 'notSeen',
    test: ({ seen }) => !isFilled(seen),
    part: 'seen',
    ask: ({ text }) => `How will you see that "${text.trim()}" worked?`,
  },
  {
    status: 'noNumber',
    test: (item) => isOpen(item, 'noNumber'),
    part: 'seen',
    ask: ({ text, seen }) =>
      `To see if "${text.trim()}" worked, you wrote "${seen.trim()}". How many, or how much?`,
  },
  {
    status: 'date',
    test: (item) => isOpen(item, 'date'),
    part: (item) => findingsOf(item).date.part,
    ask: (item) =>
      `"${item.text.trim()}" is for later, and it says "${findingsOf(item).date.word}". Take it out, or say why it can stay under "Keep it because".`,
  },
];

const under = ({ items }, name) =>
  items.filter(({ when }) => when === name).length;
export const hasTooMuch = (roadmap) => under(roadmap, 'now') > MOST_NOW;

// R1. The most important thing that is missing, or null: { status, message,
// action, goTo }.
function firstGap(roadmap) {
  const { items, much } = roadmap;
  if (items.length === 0) {
    return {
      status: 'noItems',
      message: 'What are you working on now?',
      action: 'Add an item',
      goTo: 'items',
    };
  }
  for (const { status, test, part, ask } of GAPS) {
    const index = items.findIndex(test);
    if (index !== -1) {
      const item = items[index];
      return {
        status,
        message: ask(item, index + 1),
        action: `Go to item ${index + 1}`,
        goTo: {
          row: item.id,
          part: typeof part === 'function' ? part(item) : part,
        },
      };
    }
  }
  if (hasTooMuch(roadmap) && !isFilled(much)) {
    return {
      status: 'much',
      message: `You have ${under(roadmap, 'now')} things under "Now". Move some to "Next", or say why there are so many.`,
      action: 'Go to the reason',
      goTo: { part: 'much' },
    };
  }
  return null;
}

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(roadmap) {
  const gap = firstGap(roadmap);
  return gap && { message: gap.message, action: gap.action, goTo: gap.goTo };
}

// R4.
export const counts = (roadmap) => [
  ...Object.keys(WHEN).map((name) => ({
    id: name,
    count: under(roadmap, name),
    words: name,
  })),
  {
    id: 'toChange',
    count: roadmap.items.filter((item) => GAPS.some(({ test }) => test(item)))
      .length,
    words: 'to change',
  },
];

export const sheet = {
  key: 'roadmaps',
  item: 'roadmap',
  items: 'roadmaps',
  untitled: 'Untitled roadmap',
  column: 'roadmap',
  example: 'Bike store, this year',
  fields: { much: { name: 'why so much now', limit: 200 } },
  tables: {
    items: {
      item: 'item',
      items: 'items',
      limit: 50,
      parts: {
        text: { name: 'what you will do', limit: 200 },
        when: { name: 'when', choices: WHEN },
        result: { name: 'what it changes', limit: 200 },
        seen: { name: 'how you will see it', limit: 200 },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: { rows: { items: { found: (_, item) => foundWords(item) } } },
  ready: STATUS.ready,
  status: (roadmap) => STATUS[firstGap(roadmap)?.status ?? 'ready'],
};

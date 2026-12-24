// The rules from specs/requirement-checker.md. findings.js has the ones about
// words. src/lib/sheet/ holds, saves, exports and imports the lists.
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import { findingsOf, foundWords } from './findings.js';

export const STATUS = {
  none: 'Add a requirement',
  empty: 'Write every requirement',
  noActor: 'Say who does it',
  twoNeeds: 'Split two needs',
  noNumber: 'Add a number',
  vague: 'Replace vague words',
  twice: 'Take out the one that is there twice',
  ready: 'Ready',
};

// R12. A reason closes all findings of a requirement.
export const openFindings = ({ text, keep }) =>
  isFilled(keep) ? [] : findingsOf(text);

const IN_ORDER = ['noActor', 'twoNeeds', 'noNumber', 'vague'];

// The most important thing that is missing, or null: { status, index, first,
// words }. first: for one that is there twice, where it is first.
function firstGap({ requirements }) {
  if (requirements.length === 0) return { status: 'none' };
  const empty = requirements.findIndex(({ text }) => !isFilled(text));
  if (empty !== -1) return { status: 'empty', index: empty };
  const open = requirements.map(openFindings);
  for (const kind of IN_ORDER) {
    const index = open.findIndex((all) => all.some((one) => one.kind === kind));
    if (index !== -1) {
      const { words } = open[index].find((one) => one.kind === kind);
      return { status: kind, index, words };
    }
  }
  for (const [index, { text }] of requirements.entries()) {
    const first = requirements.findIndex((one) => isSameText(one.text, text));
    if (first < index) return { status: 'twice', index, first };
  }
  return null;
}

// R1.
export const listStatus = (list) => STATUS[firstGap(list)?.status ?? 'ready'];

const MESSAGES = {
  empty: (name) => `${name} is empty. What does it have to do?`,
  noActor: (name) => `${name} does not say who does it. Who, or which system?`,
  twoNeeds: (name) =>
    `${name} holds two needs. If only one of them works, is it done?`,
  noNumber: (name, { words }) =>
    `${name} says "${words}" without a number. How much?`,
  vague: (name, { words }) =>
    `${name} says "${words}". How would you measure it?`,
  twice: (name, { first, index }) =>
    `Requirements ${first + 1} and ${index + 1} say the same. Which one stays?`,
};

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(list) {
  const gap = firstGap(list);
  if (!gap) return null;
  if (gap.status === 'none') {
    return {
      message: 'What does it have to do?',
      action: 'Add a requirement',
      goTo: 'requirements',
    };
  }
  const number = gap.index + 1;
  return {
    message: MESSAGES[gap.status](`Requirement ${number}`, gap),
    action: `Go to requirement ${number}`,
    goTo: { row: list.requirements[gap.index].id, part: 'text' },
  };
}

// R4.
export function counts({ requirements }) {
  const all = requirements.length;
  const withFindings = requirements.filter(
    ({ text }) => findingsOf(text).length > 0,
  );
  const kept = withFindings.filter(({ keep }) => isFilled(keep)).length;
  return [
    {
      id: 'all',
      count: all,
      words: all === 1 ? 'requirement' : 'requirements',
    },
    { id: 'toChange', count: withFindings.length - kept, words: 'to change' },
    { id: 'kept', count: kept, words: 'kept' },
  ];
}

export const sheet = {
  key: 'lists',
  item: 'list',
  items: 'lists',
  untitled: 'Untitled list',
  column: 'list',
  example: 'Web shop, first release',
  fields: {},
  tables: {
    requirements: {
      item: 'requirement',
      items: 'requirements',
      limit: 200,
      parts: {
        text: { name: 'requirement', limit: 500 },
        ref: { name: 'reference', limit: 40 },
        keep: { name: 'why it can stay', limit: 240 },
      },
    },
  },
  worked: {
    rows: {
      requirements: { found: (list, { text }) => foundWords(text) },
    },
  },
  ready: STATUS.ready,
  status: listStatus,
};

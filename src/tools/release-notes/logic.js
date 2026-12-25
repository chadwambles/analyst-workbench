// The rules from specs/release-notes.md. findings.js has what is found in the
// words of a change, and notes.js the notes themselves. src/lib/sheet/ holds,
// saves, exports and imports the releases.
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import { findingsOf, foundWords } from './findings.js';
import { isInNotes, KINDS } from './notes.js';

export const STATUS = {
  noChanges: 'Add a change',
  noText: 'Write every change',
  noKind: 'Choose a kind',
  words: 'Use words people know',
  noWho: 'Say who it is for',
  action: 'Does it need action?',
  noTodo: 'Say what to do',
  noBy: 'Say by when',
  twice: 'Remove the duplicate',
  nothing: 'Nothing to tell',
  ready: 'Ready',
};

// The first word that is found and has no reason to stay, or undefined.
const openWord = (change, ...kinds) =>
  isFilled(change.keep)
    ? undefined
    : findingsOf(change).find(({ kind }) => kinds.includes(kind))?.word;
const teamWord = (change) => openWord(change, 'team', 'ticket');
const actionWord = (change) => openWord(change, 'action');

const isInside = ({ kind }) => kind === 'inside';
const mustAct = (change) => !isInside(change) && change.action === 'yes';

// The statuses 2 to 8, in order. part: where to fix it.
const GAPS = [
  {
    status: 'noText',
    test: ({ text }) => !isFilled(text),
    part: 'text',
    ask: (_, number) => `Change ${number} has no text. What is different?`,
  },
  {
    status: 'noKind',
    test: ({ kind }) => kind === '',
    part: 'kind',
    ask: (_, number) => `Is change ${number} new, improved or fixed?`,
  },
  {
    status: 'words',
    test: teamWord,
    part: 'text',
    ask: (change, number) =>
      `Change ${number} says "${teamWord(change)}". What does a customer notice?`,
  },
  {
    status: 'noWho',
    test: (change) => !isInside(change) && !isFilled(change.who),
    part: 'who',
    ask: (_, number) => `Who notices change ${number}?`,
  },
  {
    status: 'action',
    test: actionWord,
    part: 'action',
    ask: (change, number) =>
      `Change ${number} says "${actionWord(change)}". Do people have to do something?`,
  },
  {
    status: 'noTodo',
    test: (change) => mustAct(change) && !isFilled(change.todo),
    part: 'todo',
    ask: (_, number) =>
      `People need to act on change ${number}. What exactly do they need to do?`,
  },
  {
    status: 'noBy',
    test: (change) => mustAct(change) && !isFilled(change.by),
    part: 'by',
    ask: (_, number) => `By when do people need to act on change ${number}?`,
  },
];

// The place of the first change with the same words.
const firstPlace = (changes, { text }) =>
  changes.findIndex((one) => isSameText(one.text, text));
const isTwin = (change, index, changes) =>
  !isFilled(change.keep) && firstPlace(changes, change) < index;

const goTo = (changes, index, part) => ({
  action: `Go to change ${index + 1}`,
  goTo: { row: changes[index].id, part },
});

// R1. The most important thing that is missing, or null: { status, message,
// action, goTo }.
function firstGap({ changes }) {
  if (changes.length === 0) {
    return {
      status: 'noChanges',
      message: 'What is different after this release?',
      action: 'Add a change',
      goTo: 'changes',
    };
  }
  for (const { status, test, part, ask } of GAPS) {
    const index = changes.findIndex(test);
    if (index !== -1) {
      return {
        status,
        message: ask(changes[index], index + 1),
        ...goTo(changes, index, part),
      };
    }
  }
  const twin = changes.findIndex(isTwin);
  if (twin !== -1) {
    const first = firstPlace(changes, changes[twin]);
    return {
      status: 'twice',
      message: `Changes ${first + 1} and ${twin + 1} say the same thing. Which one stays?`,
      ...goTo(changes, twin, 'text'),
    };
  }
  if (changes.every(isInside) && !changes.some(({ keep }) => isFilled(keep))) {
    return {
      status: 'nothing',
      message:
        'Every change is marked "Not in the notes". Is there really nothing people will notice? If so, say why under "Keep it because".',
      ...goTo(changes, 0, 'kind'),
    };
  }
  return null;
}

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(release) {
  const gap = firstGap(release);
  return gap && { message: gap.message, action: gap.action, goTo: gap.goTo };
}

// R4.
export function counts({ changes }) {
  const toChange = changes.filter(
    (change, index) =>
      GAPS.some(({ test }) => test(change)) || isTwin(change, index, changes),
  );
  return [
    {
      id: 'changes',
      count: changes.length,
      words: changes.length === 1 ? 'change' : 'changes',
    },
    {
      id: 'inNotes',
      count: changes.filter(isInNotes).length,
      words: 'in the notes',
    },
    { id: 'toChange', count: toChange.length, words: 'to change' },
  ];
}

export const sheet = {
  key: 'releases',
  item: 'release',
  items: 'releases',
  untitled: 'Untitled release',
  column: 'release',
  example: 'Library app, May',
  fields: {
    day: { name: 'day or version', limit: 40 },
    intro: { name: 'first line', limit: 300 },
  },
  tables: {
    changes: {
      item: 'change',
      items: 'changes',
      limit: 100,
      parts: {
        text: { name: 'change', limit: 300 },
        kind: { name: 'kind', choices: KINDS },
        who: { name: 'who notices', limit: 100 },
        action: {
          name: 'people need to act',
          choices: { no: 'No', yes: 'Yes' },
          start: 'no',
          also: { n: 'no', y: 'yes' },
        },
        todo: { name: 'what to do', limit: 200 },
        by: { name: 'by when', limit: 60 },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: { rows: { changes: { found: (_, change) => foundWords(change) } } },
  ready: STATUS.ready,
  status: (release) => STATUS[firstGap(release)?.status ?? 'ready'],
};

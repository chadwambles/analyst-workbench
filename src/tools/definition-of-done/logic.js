// The rules from specs/definition-of-done.md. findings.js looks at the words of a
// check, and list.js writes the list to use. src/lib/sheet/ holds, saves, exports and
// imports.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, plain } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { findingsOf, foundWords, has } from './findings.js';

// R11. A rule of thumb.
export const MOST = 10;

export const STATUS = {
  none: 'Add a check',
  noText: 'Write every check',
  vague: 'Make it a yes or no',
  story: 'Move it to its story',
  noWho: 'Say who checks it',
  nobody: 'Choose one role',
  long: 'Shorten the list',
  ready: 'Ready',
};

const isOpen = (row, id) => !isFilled(row.keep) && has(row, id);
const wordOf = (row, id) =>
  inQuotes(findingsOf(row).find((finding) => finding.id === id).word);

// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.none,
      when: ({ checks }) => checks.length === 0,
      ask: 'What has to be true every time, before you call something done? Think about the last piece of work that came back to be fixed.',
      action: 'Add a check',
      goTo: 'checks',
    },
    {
      status: STATUS.noText,
      table: 'checks',
      when: ({ check }) => !isFilled(check),
      ask: (row, number) => `Check ${number} has no text. What has to be true?`,
      part: 'check',
    },
    {
      status: STATUS.vague,
      table: 'checks',
      when: (row) => isOpen(row, 'vague'),
      ask: (row) =>
        `Two people can disagree about ${wordOf(row, 'vague')}. What would you both look at? Write it under "How you can tell".`,
      part: 'tell',
    },
    {
      status: STATUS.story,
      table: 'checks',
      when: (row) => isOpen(row, 'story'),
      ask: (row) =>
        `${wordOf(row, 'story')} sounds like it's about one story. Does this check apply to every piece of work? If not, move it to that story.`,
      part: 'check',
    },
    {
      status: STATUS.noWho,
      table: 'checks',
      when: ({ who }) => !isFilled(who),
      ask: ({ check }) => `Who checks ${inQuotes(check)}?`,
      part: 'who',
    },
    {
      status: STATUS.nobody,
      table: 'checks',
      when: (row) => isOpen(row, 'nobody'),
      ask: ({ who }) =>
        `If it's up to ${inQuotes(who)}, often nobody checks. Which one role should check it?`,
      part: 'who',
    },
    {
      status: STATUS.long,
      when: ({ checks, long }) => checks.length > MOST && !isFilled(long),
      ask: ({ checks }) =>
        `You have ${checks.length} checks. A list of more than ${MOST} tends to get skipped. Which ones can go? Which ones could a computer check? If you need them all, say why under "Why it's this long".`,
      action: 'Go to "Why it\'s this long"',
      goTo: { part: 'long' },
    },
  ],
  { rowNames: { checks: 'check' }, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4.
export const counts = (list) => {
  const roles = list.checks.filter(
    (row) => isFilled(row.who) && !has(row, 'nobody'),
  );
  return [
    countOf('checks', list.checks.length, 'check'),
    countOf('roles', new Set(roles.map(({ who }) => plain(who))).size, 'role'),
    countOf(
      'toChange',
      rules.countOpen(list, 'checks'),
      'to change',
      'to change',
    ),
  ];
};

export const sheet = {
  key: 'lists',
  item: 'checklist',
  items: 'checklists',
  untitled: 'Untitled checklist',
  column: 'checklist',
  example: 'Online store team',
  fields: { long: { name: "why it's this long", limit: 200 } },
  tables: {
    checks: {
      item: 'check',
      items: 'checks',
      limit: 50,
      parts: {
        check: { name: 'what has to be true', limit: 200 },
        who: { name: 'who checks it', limit: 80 },
        tell: { name: 'how you can tell', limit: 200 },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: { rows: { checks: { found: (list, row) => foundWords(row) } } },
  ready: STATUS.ready,
  status: rules.status,
};

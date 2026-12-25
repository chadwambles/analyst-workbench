// The rules from specs/gap-analysis.md. findings.js has the ones about words.
// src/lib/sheet/ holds, saves, exports and imports the gap analyses.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { foundWords, sameText, solutionWords } from './findings.js';

export const STATUS = {
  none: 'Add a part',
  noArea: 'Name every part',
  noNow: 'Say how it works now',
  noSource: 'Say how you know',
  noWanted: 'Say how it should work',
  same: 'Find the difference',
  noGap: 'Name the gap',
  solution: 'Name the problem',
  noPlan: 'Decide what to do',
  noFix: 'Say what closes it',
  noOwner: 'Say who owns it',
  noReason: 'Say why you leave it',
  ready: 'Ready',
};

// A gap about a row: when, ask(name of the part, the part), the part to go to.
const inPart = (status, part, when, ask) => ({
  status,
  table: 'parts',
  when,
  ask: (row, number) => ask(inQuotes(row.area), row, number),
  part,
});
const noText = (status, part, ask, needed = () => true) =>
  inPart(status, part, (row) => needed(row) && !isFilled(row[part]), ask);

const hasGap = ({ plan }) => plan !== 'none';
const closes = ({ plan }) => plan === 'close';
const isOpen = (row) => hasGap(row) && !isFilled(row.reason);

// R1 and R3.
const GAPS = [
  {
    status: STATUS.none,
    when: ({ parts }) => parts.length === 0,
    ask: 'Which part of the work do you want to look at first?',
    action: 'Add a part',
    goTo: 'parts',
  },
  noText(
    STATUS.noArea,
    'area',
    (name, row, number) =>
      `Part ${number} has no name. Which part of the work is it?`,
  ),
  noText(STATUS.noNow, 'now', (name) => `How does ${name} work now?`),
  noText(
    STATUS.noSource,
    'source',
    (name) =>
      `How do you know that ${name} works like this now? Did you see it, or did someone tell you?`,
  ),
  noText(STATUS.noWanted, 'wanted', (name) => `How should ${name} work?`),
  inPart(
    STATUS.same,
    'wanted',
    (row) => isOpen(row) && sameText(row.now, row.wanted),
    (name) =>
      `${name} has the same text for now and for should. What's the difference? If there isn't one, choose "There is no gap".`,
  ),
  noText(
    STATUS.noGap,
    'gap',
    (name) => `What goes wrong with ${name} because of the difference?`,
    hasGap,
  ),
  inPart(
    STATUS.solution,
    'gap',
    (row) => isOpen(row) && solutionWords(row.gap) !== '',
    (name, { gap }) =>
      `The gap in ${name} sounds like a solution: "${solutionWords(gap)}". What goes wrong today without it?`,
  ),
  noText(
    STATUS.noPlan,
    'plan',
    (name) => `Will you close the gap in ${name}, or leave it?`,
  ),
  noText(
    STATUS.noFix,
    'fix',
    (name) => `What will close the gap in ${name}?`,
    closes,
  ),
  noText(
    STATUS.noOwner,
    'owner',
    (name) => `Who will make sure the gap in ${name} gets closed?`,
    closes,
  ),
  noText(
    STATUS.noReason,
    'reason',
    (name) => `Why are you leaving the gap in ${name}?`,
    ({ plan }) => plan === 'leave',
  ),
];

const rules = fromGaps(GAPS, {
  rowNames: { parts: 'part' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R4.
export const counts = (analysis) => [
  countOf('all', analysis.parts.length, 'part'),
  countOf(
    'toClose',
    analysis.parts.filter(closes).length,
    'to close',
    'to close',
  ),
  countOf(
    'toChange',
    rules.countOpen(analysis, 'parts'),
    'to change',
    'to change',
  ),
];

export const sheet = {
  key: 'analyses',
  item: 'gap analysis',
  items: 'gap analyses',
  untitled: 'Untitled gap analysis',
  column: 'gap analysis',
  example: 'Visitors at the front desk',
  fields: {},
  tables: {
    parts: {
      item: 'part',
      items: 'parts',
      limit: 100,
      parts: {
        area: { name: 'part of the work', limit: 80 },
        now: { name: 'how it works now', limit: 300 },
        wanted: { name: 'how it should work', limit: 300 },
        source: { name: 'how you know', limit: 80 },
        gap: { name: 'the gap', limit: 200 },
        plan: {
          name: 'what to do',
          choices: {
            close: 'Close it',
            leave: 'Leave it',
            none: 'There is no gap',
          },
          also: { 'no gap': 'none' },
        },
        fix: { name: 'what closes it', limit: 200 },
        owner: { name: 'who owns it', limit: 80 },
        reason: { name: 'reason', limit: 200 },
      },
    },
  },
  worked: { rows: { parts: { found: (analysis, part) => foundWords(part) } } },
  ready: STATUS.ready,
  status: rules.status,
};

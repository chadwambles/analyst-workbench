// The rules from specs/finding-writer.md. findings.js has the ones about words.
// src/lib/sheet/ holds, saves, exports and imports the findings.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import {
  findingsOf,
  foundWords,
  isBlankLimit,
  isNoLimit,
  tooSureWords,
  whyWords,
} from './findings.js';

export const STATUS = {
  noClaim: 'Write the claim',
  noHow: 'Say how you know',
  why: 'Say only what you saw',
  sure: 'Say it less strongly',
  number: 'Put a number in it',
  none: 'Add a fact',
  noText: 'Write every fact',
  noSource: 'Name the source',
  noLimits: "Say what it can't tell",
  noMatter: 'Say why it matters',
  noNext: 'Say what to do',
  ready: 'Ready',
};

const inField = (status, part, when, ask, action) => ({
  status,
  when,
  ask,
  action,
  goTo: { part },
});
const inClaim = (status, kind, ask) =>
  inField(
    status,
    'claim',
    (finding) =>
      !isFilled(finding.reason) &&
      findingsOf(finding).some((one) => one.kind === kind),
    ask,
    'Go to the claim',
  );
const noField = (status, part, ask, action) =>
  inField(status, part, (finding) => !isFilled(finding[part]), ask, action);

// R1 and R3.
const GAPS = [
  noField(
    STATUS.noClaim,
    'claim',
    'What did you find, in one sentence?',
    'Go to the claim',
  ),
  noField(
    STATUS.noHow,
    'how',
    'How do you know this: from a controlled test, from numbers you already had, from what people told you, or from watching it happen?',
    'Go to "How you know"',
  ),
  inClaim(
    STATUS.why,
    'why',
    (finding) =>
      `The claim says "${whyWords(finding)}", but this didn't come from a controlled test. Something else may be the reason. Say only what you saw.`,
  ),
  inClaim(
    STATUS.sure,
    'sure',
    ({ claim }) =>
      `The claim says "${tooSureWords(claim)}". One exception would prove you wrong. Say how many, or how often.`,
  ),
  inClaim(
    STATUS.number,
    'number',
    'The claim has no number. How much, how many, or how often?',
  ),
  {
    status: STATUS.none,
    when: ({ facts }) => facts.length === 0,
    ask: 'What did you see that makes you say this?',
    action: 'Add a fact',
    goTo: 'facts',
  },
  {
    status: STATUS.noText,
    table: 'facts',
    when: ({ text }) => !isFilled(text),
    ask: (fact, number) => `Fact ${number} has no text. What did you see?`,
    part: 'text',
  },
  {
    status: STATUS.noSource,
    table: 'facts',
    when: ({ source }) => !isFilled(source),
    ask: (fact, number) => `Where does fact ${number} come from?`,
    part: 'source',
  },
  inField(
    STATUS.noLimits,
    'limits',
    ({ limits }) => isBlankLimit(limits),
    'What can this data not tell you? Think of who is not in it, how long it covers, and what else changed.',
    'Go to "What it can\'t tell you"',
  ),
  inField(
    STATUS.noLimits,
    'limits',
    ({ limits }) => isNoLimit(limits),
    ({ limits }) =>
      `"${limits.trim()}" can't be right. Who is not in the data, how long does it cover, and what else changed?`,
    'Go to "What it can\'t tell you"',
  ),
  noField(
    STATUS.noMatter,
    'matters',
    'So what? What does this change for the people who read it?',
    'Go to "Why it matters"',
  ),
  noField(
    STATUS.noNext,
    'next',
    'What should happen now?',
    'Go to "What to do"',
  ),
];

const rules = fromGaps(GAPS, {
  rowNames: { facts: 'fact' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R4.
export const counts = (finding) => [
  countOf('all', finding.facts.length, 'fact'),
  countOf(
    'toChange',
    rules.countOpen(finding, 'facts'),
    'to change',
    'to change',
  ),
];

export const sheet = {
  key: 'findings',
  item: 'finding',
  items: 'findings',
  untitled: 'Untitled finding',
  column: 'finding',
  example: 'Free returns',
  fields: {
    claim: { name: 'claim', limit: 200 },
    how: {
      name: 'how you know',
      choices: {
        test: 'A controlled test',
        numbers: 'Numbers we already had',
        asked: 'People told us',
        watched: 'We watched it happen',
      },
    },
    limits: { name: "what it can't tell you", limit: 300 },
    matters: { name: 'why it matters', limit: 200 },
    next: { name: 'what to do', limit: 200 },
    reason: { name: 'why the claim can stay as it is', limit: 200 },
  },
  tables: {
    facts: {
      item: 'fact',
      items: 'facts',
      limit: 50,
      parts: {
        text: { name: 'what you saw', limit: 200 },
        source: { name: 'source', limit: 80 },
      },
    },
  },
  worked: { fields: { found: foundWords } },
  ready: STATUS.ready,
  status: rules.status,
};

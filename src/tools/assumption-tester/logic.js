// The rules from specs/assumption-tester.md. findings.js has the lists of words, and
// order.js what to test first. src/lib/sheet/ holds, saves, exports and imports.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { cantFail, factWord, foundWords, hasTest, isLong } from './findings.js';
import { firstOf } from './order.js';

export const STATUS = {
  none: 'Add an assumption',
  noText: 'Write every assumption',
  noBasis: 'Say how you know',
  noEvidence: 'Say what you saw or heard',
  fact: 'Reword the guess',
  noHarm: 'Say how bad it is',
  wrong: 'Change the idea',
  noTest: 'Plan a test',
  cantFail: 'Make a test that can fail',
  noStop: 'Say when to stop',
  noLength: 'Say how long it takes',
  long: 'Look for a shorter test',
  ready: 'Ready',
};

// A gap about a row. ask gets the assumption in quotes, the row and its number.
const inRow = (status, part, when, ask) => ({
  status,
  table: 'assumptions',
  when: (row, index, rows, idea) => when(row, idea),
  ask: (row, number) => ask(inQuotes(row.assumption), row, number),
  part,
});

const isOpen = ({ keep }) => !isFilled(keep);

// R1 and R3.
const GAPS = [
  {
    status: STATUS.none,
    when: ({ assumptions }) => assumptions.length === 0,
    ask: 'What has to be true for this idea to work? Think about who has to want it, who has to pay, and what people have to stop doing.',
    action: 'Add an assumption',
    goTo: 'assumptions',
  },
  inRow(
    STATUS.noText,
    'assumption',
    ({ assumption }) => !isFilled(assumption),
    (name, row, number) =>
      `Assumption ${number} has no text. What has to be true?`,
  ),
  inRow(
    STATUS.noBasis,
    'basis',
    ({ basis }) => basis === '',
    (name) => `How do you know ${name}? A guess is a fine answer.`,
  ),
  inRow(
    STATUS.noEvidence,
    'evidence',
    ({ basis, evidence }) =>
      ['seen', 'told', 'wrong'].includes(basis) && !isFilled(evidence),
    (name) =>
      `What did you see or hear about ${name}? If you can't say, choose "It's a guess".`,
  ),
  inRow(
    STATUS.fact,
    'assumption',
    (row) =>
      isOpen(row) && row.basis === 'guess' && factWord(row.assumption) !== '',
    (name, { assumption }) =>
      `${name} is a guess, but "${factWord(assumption)}" makes it sound like a fact. How would you say it if you weren't sure?`,
  ),
  inRow(
    STATUS.noHarm,
    'harm',
    ({ harm }) => harm === '',
    (name) => `What happens to the idea if ${name} is wrong?`,
  ),
  inRow(
    STATUS.wrong,
    'assumption',
    (row) => isOpen(row) && row.basis === 'wrong' && row.harm !== 'small',
    (name) =>
      `${name} turned out wrong. Change the idea so that it no longer depends on this, or say why you go on under "Keep it because".`,
  ),
  inRow(
    STATUS.noTest,
    'test',
    (row, idea) => !isFilled(row.test) && firstOf(idea) === row,
    (name) =>
      `Test ${name} first. What's the quickest way to find out if it's wrong?`,
  ),
  inRow(
    STATUS.cantFail,
    (row) => cantFail(row).part,
    (row) => isOpen(row) && cantFail(row) !== null,
    (name, row) => {
      const { part, words } = cantFail(row);
      return part === 'test'
        ? `Your test for ${name} can't fail, because it says "${words}". People are polite. What could you watch them do instead?`
        : `You wrote "${words}" under "Stop if", so your test for ${name} can't fail. What result would make you stop or change the idea?`;
    },
  ),
  inRow(
    STATUS.noStop,
    'stop',
    (row) => hasTest(row) && !isFilled(row.stop),
    (name) =>
      `What result would make you stop or change the idea? Decide that before you test ${name}.`,
  ),
  inRow(
    STATUS.noLength,
    'length',
    (row) => hasTest(row) && row.length === '',
    (name) => `How long does it take to test ${name}?`,
  ),
  inRow(
    STATUS.long,
    'test',
    (row) => isOpen(row) && isLong(row),
    (name) =>
      `Your test for ${name} takes longer than a week. What could you find out in a day?`,
  ),
];

const rules = fromGaps(GAPS, {
  rowNames: { assumptions: 'assumption' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R4.
export const counts = (idea) => [
  countOf('all', idea.assumptions.length, 'assumption'),
  countOf(
    'guesses',
    idea.assumptions.filter(({ basis }) => basis === 'guess').length,
    'guess',
    'guesses',
  ),
  countOf(
    'toChange',
    rules.countOpen(idea, 'assumptions'),
    'to change',
    'to change',
  ),
];

export const sheet = {
  key: 'ideas',
  item: 'idea',
  items: 'ideas',
  untitled: 'Untitled idea',
  column: 'idea',
  example: 'Shift changes by phone',
  fields: {},
  tables: {
    assumptions: {
      item: 'assumption',
      items: 'assumptions',
      limit: 50,
      parts: {
        assumption: { name: 'what has to be true', limit: 200 },
        basis: {
          name: 'how you know',
          choices: {
            seen: 'We saw it happen',
            told: 'People told us',
            guess: "It's a guess",
            wrong: 'It turned out wrong',
          },
        },
        harm: {
          name: "if it's wrong",
          choices: {
            stop: 'The idea fails',
            change: 'We change the plan',
            small: 'Not much happens',
          },
        },
        evidence: { name: 'what you saw or heard', limit: 200 },
        test: { name: 'how to test it', limit: 200 },
        stop: { name: 'stop if', limit: 200 },
        length: {
          name: 'how long it takes',
          choices: {
            day: 'A day or less',
            week: 'A week or less',
            longer: 'Longer',
          },
        },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: { rows: { assumptions: { found: (idea, row) => foundWords(row) } } },
  ready: STATUS.ready,
  status: rules.status,
};

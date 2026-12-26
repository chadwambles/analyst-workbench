// The rules from specs/quality-requirements.md. topics.js has the ten topics,
// findings.js says what is wrong with a need, and page.js writes the page to send.
// src/lib/sheet/ holds, saves, exports and imports.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { findingOf } from './findings.js';
import {
  addWords,
  askAbout,
  inSentence,
  missingTopics,
  QUESTIONS,
  TOPICS,
} from './topics.js';

export const STATUS = {
  none: 'Add the topics',
  noTopic: 'Choose every topic',
  noChoice: 'Decide what is needed',
  noReason: "Say why it isn't needed",
  noNeed: 'Say what is needed',
  noNumber: 'Add a number',
  hard: 'Check the number',
  noMeasure: 'Say how to measure it',
  noWho: 'Say who asked for it',
  missing: 'Look at every topic',
  ready: 'Ready',
};

// A gap about a row. ask gets the row and its number.
const inRow = (status, part, when, ask) => ({
  status,
  table: 'topics',
  when,
  ask,
  part,
});
// The same, for a row that is needed.
const inNeed = (status, part, when, ask) =>
  inRow(status, part, (row) => row.needed === 'yes' && when(row), ask);
const isOpen = (id) => (row) => !isFilled(row.why) && findingOf(row)?.id === id;

// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.none,
      when: ({ topics }) => topics.length === 0,
      ask: 'Go through ten topics that people often forget. For each one, say what is needed, or why nothing is.',
      action: 'Add the 10 topics',
      goTo: { press: 'Add the 10 topics' },
    },
    inRow(
      STATUS.noTopic,
      'topic',
      ({ topic }) => topic === '',
      (row, number) => `Row ${number} has no topic. What is it about?`,
    ),
    inRow(
      STATUS.noChoice,
      'needed',
      ({ needed }) => needed === '',
      ({ topic }) =>
        `${askAbout(topic)} If it doesn't matter here, choose "No" and say why.`,
    ),
    inRow(
      STATUS.noReason,
      'why',
      ({ needed, why }) => needed === 'no' && !isFilled(why),
      ({ topic }) =>
        `Why ${topic === 'devices' ? "don't" : "doesn't"} ${inSentence(topic)} matter here? Someone will ask.`,
    ),
    inNeed(
      STATUS.noNeed,
      'need',
      ({ need }) => !isFilled(need),
      ({ topic }) => askAbout(topic),
    ),
    inNeed(
      STATUS.noNumber,
      'need',
      isOpen('number'),
      ({ need }) =>
        `${inQuotes(need)} has no number, so it's hard to test. How much, how long or how many? If it doesn't need one, say why under "Reason".`,
    ),
    inNeed(
      STATUS.hard,
      'need',
      isOpen('hard'),
      (row) =>
        `"${findingOf(row).word}" is very hard to reach, and it costs a lot. Does someone really need it? If so, say why under "Reason".`,
    ),
    inNeed(
      STATUS.noMeasure,
      'measure',
      ({ measure }) => !isFilled(measure),
      ({ need }) => `How will you find out whether ${inQuotes(need)} is true?`,
    ),
    inNeed(
      STATUS.noWho,
      'who',
      ({ who }) => !isFilled(who),
      ({ need }) =>
        `Who asked for ${inQuotes(need)}? If it was your own idea, check it with someone who needs it.`,
    ),
    {
      status: STATUS.missing,
      when: (product) => missingTopics(product).length > 0,
      ask: (product) => {
        const [first] = missingTopics(product);
        return `Nobody has looked at ${inSentence(first)} yet. ${QUESTIONS[first]}`;
      },
      action: (product) => addWords(missingTopics(product).slice(0, 1)),
      goTo: (product) => ({
        add: 'topics',
        parts: { topic: missingTopics(product)[0] },
      }),
    },
  ],
  { rowNames: { topics: 'topic' }, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4.
export const counts = (product) => [
  countOf('topics', product.topics.length, 'topic', 'topics'),
  countOf(
    'needed',
    product.topics.filter(({ needed }) => needed === 'yes').length,
    'needed',
    'needed',
  ),
  countOf(
    'toChange',
    rules.countOpen(product, 'topics'),
    'to change',
    'to change',
  ),
];

const FOUND = { number: 'No number', hard: 'Very hard to reach' };

export const sheet = {
  key: 'products',
  item: 'product',
  items: 'products',
  untitled: 'Untitled product',
  column: 'product',
  example: 'Library search',
  fields: {},
  tables: {
    topics: {
      item: 'topic',
      items: 'topics',
      limit: 40,
      parts: {
        topic: { name: 'topic', choices: TOPICS },
        needed: { name: 'is it needed?', choices: { yes: 'Yes', no: 'No' } },
        need: { name: 'what is needed', limit: 200 },
        measure: { name: 'how to measure it', limit: 200 },
        who: { name: 'who asked for it', limit: 80 },
        why: { name: 'reason', limit: 200 },
      },
    },
  },
  worked: {
    rows: {
      topics: {
        found: (product, row) => FOUND[findingOf(row)?.id] ?? '',
      },
    },
  },
  ready: STATUS.ready,
  status: rules.status,
};

// The rules from specs/data-request.md. findings.js has the ones about words.
// src/lib/sheet/ holds, saves, exports and imports the requests.
import { countOf, earlierTwin, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import {
  findingsOf,
  foundWords,
  linesOf,
  isNoDay,
  noDecisionWords,
} from './findings.js';

export const STATUS = {
  none: 'Add a question',
  noText: 'Write every question',
  data: 'Ask a question',
  everything: 'Narrow it down',
  two: 'Split the question',
  twice: 'Remove the duplicate',
  noDecision: 'Name the decision',
  noDecider: 'Say who decides',
  noDay: 'Say by when',
  noHave: 'Say what you have',
  ready: 'Ready',
};

const isOpen = (kind) => (question) =>
  !isFilled(question.keep) &&
  findingsOf(question).some((one) => one.kind === kind);
const found = (question, kind) =>
  findingsOf(question).find((one) => one.kind === kind);

// The same question about another part of the data is another question.
const twinOf = (questions, index) =>
  earlierTwin(questions, index, 'text', 'part');

// R1 and R3.
const GAPS = [
  {
    status: STATUS.none,
    when: ({ questions }) => questions.length === 0,
    ask: 'What do you want to know?',
    action: 'Add a question',
    goTo: 'questions',
  },
  {
    status: STATUS.noText,
    table: 'questions',
    when: ({ text }) => !isFilled(text),
    ask: (question, number) =>
      `Question ${number} has no text. What do you want to know?`,
    part: 'text',
  },
  {
    status: STATUS.data,
    table: 'questions',
    when: isOpen('data'),
    ask: (question, number) =>
      `Question ${number} asks for data. What do you want to know from it?`,
    part: 'text',
  },
  {
    status: STATUS.everything,
    table: 'questions',
    when: isOpen('everything'),
    ask: (question, number) =>
      `Question ${number} says "${found(question, 'everything').words}". What is the least data that would answer it?`,
    part: (question) => found(question, 'everything').part,
  },
  {
    status: STATUS.two,
    table: 'questions',
    when: isOpen('two'),
    ask: (question, number) =>
      `Question ${number} looks like two questions in one. Can you split it?`,
    part: 'text',
  },
  {
    status: STATUS.twice,
    table: 'questions',
    when: ({ keep }, index, all) =>
      !isFilled(keep) && twinOf(all, index) !== -1,
    ask: (question, number, { questions }) =>
      `Questions ${twinOf(questions, number - 1) + 1} and ${number} are the same. Which one stays?`,
    part: 'text',
  },
  {
    status: STATUS.noDecision,
    when: ({ decision, none }) =>
      !isFilled(none) &&
      (!isFilled(decision) || noDecisionWords(decision) !== ''),
    ask: ({ decision }) =>
      isFilled(decision)
        ? `The decision says "${noDecisionWords(decision)}". What will you do differently once you know?`
        : 'What will you decide with the answers?',
    action: 'Go to the decision',
    goTo: { part: 'decision' },
  },
  {
    status: STATUS.noDecider,
    when: ({ decider, none }) => !isFilled(none) && !isFilled(decider),
    ask: 'Who makes this decision?',
    action: 'Go to who decides',
    goTo: { part: 'decider' },
  },
  {
    status: STATUS.noDay,
    when: ({ by }) => !isFilled(by) || isNoDay(by),
    ask: ({ by }) =>
      `${isFilled(by) ? `"${by.trim()}" is not a date. ` : ''}What day do you need the answers by?`,
    action: 'Go to the day',
    goTo: { part: 'by' },
  },
  {
    status: STATUS.noHave,
    when: ({ have }) => !isFilled(have),
    ask: 'What do you already have, such as a report or an older export? If you have nothing, write "Nothing yet".',
    action: 'Go to what you have',
    goTo: { part: 'have' },
  },
];

const rules = fromGaps(GAPS, {
  rowNames: { questions: 'question' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R14. All that was found in the question at this place.
export function linesAt({ questions }, index) {
  const twin = twinOf(questions, index);
  return [
    ...linesOf(questions[index]),
    ...(twin === -1 ? [] : [`The same as question ${twin + 1}.`]),
  ];
}

// R4.
export const counts = (request) => [
  countOf('all', request.questions.length, 'question'),
  countOf(
    'toChange',
    rules.countOpen(request, 'questions'),
    'to change',
    'to change',
  ),
];

export const sheet = {
  key: 'requests',
  item: 'request',
  items: 'requests',
  untitled: 'Untitled request',
  column: 'request',
  example: 'Late deliveries in Ohio',
  fields: {
    asker: { name: 'who is asking', limit: 80 },
    decision: { name: 'what you will decide', limit: 200 },
    decider: { name: 'who decides', limit: 80 },
    by: { name: 'answers needed by', limit: 40 },
    have: { name: 'what you already have', limit: 200 },
    none: { name: 'why there is no decision', limit: 200 },
  },
  tables: {
    questions: {
      item: 'question',
      items: 'questions',
      limit: 50,
      parts: {
        text: { name: 'question', limit: 200 },
        part: { name: 'which part of the data', limit: 200 },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: {
    rows: { questions: { found: (request, question) => foundWords(question) } },
  },
  ready: STATUS.ready,
  status: rules.status,
};

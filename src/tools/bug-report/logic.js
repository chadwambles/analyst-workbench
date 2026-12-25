// The rules from specs/bug-report.md. findings.js has the ones about words.
// src/lib/sheet/ holds, saves, exports and imports the reports.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import {
  failedWords,
  FIELDS,
  foundWords,
  privateKind,
  twoBugsWords,
  unclearWords,
} from './findings.js';

export const STATUS = {
  private: 'Take out private details',
  none: 'Add a step',
  noText: 'Write every step',
  noHappened: 'Say what happened',
  onlyFailed: 'Say what you saw',
  two: 'Split the report',
  noExpected: 'Say what you expected',
  unclear: 'Make every step clear',
  noPlace: 'Say where',
  noVersion: 'Say which version',
  noOften: 'Say how often',
  ready: 'Ready',
};

const privateField = (report) =>
  FIELDS.find(({ part }) => privateKind(report[part]) !== '');

// R14. Whether something in it still has to come out before it is sent.
export const hasPrivate = (report) =>
  (!isFilled(report.reason) && privateField(report) !== undefined) ||
  report.steps.some(
    ({ text, keep }) => !isFilled(keep) && privateKind(text) !== '',
  );

const takeOut = (where, text) =>
  `${where} has ${privateKind(text)} in it. Take it out before you send this to anyone.`;

const noField = (status, part, ask, action) => ({
  status,
  when: (report) => !isFilled(report[part]),
  ask,
  action,
  goTo: { part },
});

// R1 and R3.
const GAPS = [
  {
    status: STATUS.private,
    when: (report) =>
      !isFilled(report.reason) && privateField(report) !== undefined,
    ask: (report) => {
      const { part, label } = privateField(report);
      return takeOut(`"${label}"`, report[part]);
    },
    action: (report) => `Go to ${privateField(report).name}`,
    goTo: (report) => {
      const { part } = privateField(report);
      return part === 'title' ? 'title' : { part };
    },
  },
  {
    status: STATUS.private,
    table: 'steps',
    when: ({ text, keep }) => !isFilled(keep) && privateKind(text) !== '',
    ask: ({ text }, number) => takeOut(`Step ${number}`, text),
    part: 'text',
  },
  {
    status: STATUS.none,
    when: ({ steps }) => steps.length === 0,
    ask: 'What did you do first?',
    action: 'Add a step',
    goTo: 'steps',
  },
  {
    status: STATUS.noText,
    table: 'steps',
    when: ({ text }) => !isFilled(text),
    ask: (step, number) => `Step ${number} has no text. What did you do?`,
    part: 'text',
  },
  noField(
    STATUS.noHappened,
    'happened',
    'What did you see?',
    'Go to what happened',
  ),
  {
    status: STATUS.onlyFailed,
    when: ({ happened, reason }) =>
      !isFilled(reason) && failedWords(happened) !== '',
    ask: ({ happened }) => {
      const words = failedWords(happened);
      return `"${words[0].toUpperCase()}${words.slice(1)}" can mean many things. What did you see on the screen?`;
    },
    action: 'Go to what happened',
    goTo: { part: 'happened' },
  },
  {
    status: STATUS.two,
    when: ({ happened, reason }) =>
      !isFilled(reason) && twoBugsWords(happened) !== '',
    ask: ({ happened }) =>
      `"What happened" says "${twoBugsWords(happened)}". If these are two bugs, write a report for each.`,
    action: 'Go to what happened',
    goTo: { part: 'happened' },
  },
  noField(
    STATUS.noExpected,
    'expected',
    'What did you expect to see?',
    'Go to what you expected',
  ),
  {
    status: STATUS.noExpected,
    when: ({ happened, expected }) => isSameText(happened, expected),
    ask: 'What you expected is the same as what happened. What should have been different?',
    action: 'Go to what you expected',
    goTo: { part: 'expected' },
  },
  {
    status: STATUS.unclear,
    table: 'steps',
    when: ({ text, keep }) => !isFilled(keep) && unclearWords(text) !== '',
    ask: ({ text }, number) =>
      `Step ${number} says "${unclearWords(text)}". What exactly did you do?`,
    part: 'text',
  },
  noField(
    STATUS.noPlace,
    'place',
    'On which page or screen did it happen?',
    'Go to where',
  ),
  noField(
    STATUS.noVersion,
    'version',
    'Which version was it, and on which device or browser?',
    'Go to the version',
  ),
  noField(
    STATUS.noOften,
    'often',
    'Does it happen every time?',
    'Go to how often',
  ),
];

const rules = fromGaps(GAPS, {
  rowNames: { steps: 'step' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R4.
export const counts = (report) => [
  countOf('all', report.steps.length, 'step'),
  countOf(
    'toChange',
    rules.countOpen(report, 'steps'),
    'to change',
    'to change',
  ),
];

export const sheet = {
  key: 'reports',
  item: 'report',
  items: 'reports',
  untitled: 'Untitled report',
  column: 'report',
  example: 'Order disappears after paying',
  fields: {
    happened: { name: 'what happened', limit: 300 },
    expected: { name: 'what you expected', limit: 300 },
    place: { name: 'where', limit: 200 },
    version: { name: 'version and device', limit: 200 },
    often: {
      name: 'how often',
      choices: {
        always: 'Every time',
        sometimes: 'Sometimes',
        once: 'Only once',
      },
      also: { always: 'always', once: 'once' },
    },
    extra: { name: 'anything else', limit: 300 },
    reason: { name: 'why it can stay as it is', limit: 200 },
  },
  tables: {
    steps: {
      item: 'step',
      items: 'steps',
      limit: 50,
      parts: {
        text: { name: 'step', limit: 200 },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: {
    rows: { steps: { found: (report, step) => foundWords(step) } },
  },
  ready: STATUS.ready,
  status: rules.status,
};

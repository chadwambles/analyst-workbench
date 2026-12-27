// The rules from specs/use-case-writer.md. findings.js has the ones about words.
// src/lib/sheet/ holds, saves, exports and imports the use cases.
import { cutText } from '../../lib/cutText.js';
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { foundWords, screenWords } from './findings.js';

export const STATUS = {
  noWho: 'Say who it is for',
  noGoal: 'Name the goal',
  noSteps: 'Add a step',
  noText: 'Write every step',
  noDoer: 'Say who does it',
  screen: 'Leave the screen out',
  noPaths: 'Add a path',
  noWhen: 'Say what else can happen',
  noStep: 'Say at which step',
  noThen: 'Say what happens then',
  noEnd: 'Say where it goes',
  noAfter: 'Say what is true after',
  ready: 'Ready',
};

const short = (text) => {
  const words = text.trim();
  return words.length > 60 ? `${cutText(words, 60)}...` : words;
};

const isEmpty = (part) => (row) => !isFilled(row[part]);

// R1 and R3.
const GAPS = [
  {
    status: STATUS.noWho,
    when: isEmpty('who'),
    ask: 'Who wants to get something done?',
    action: 'Go to who',
    goTo: { part: 'who' },
  },
  {
    status: STATUS.noGoal,
    when: isEmpty('goal'),
    ask: 'What does this person want to get done?',
    action: 'Go to the goal',
    goTo: { part: 'goal' },
  },
  {
    status: STATUS.noSteps,
    when: ({ steps }) => steps.length === 0,
    ask: 'What happens first?',
    action: 'Add a step',
    goTo: 'steps',
  },
  {
    status: STATUS.noText,
    table: 'steps',
    when: isEmpty('text'),
    ask: (step, number) => `Step ${number} has no text. What happens?`,
    part: 'text',
  },
  {
    status: STATUS.noDoer,
    table: 'steps',
    when: isEmpty('who'),
    ask: (step, number) => `Who does step ${number}: a person, or the system?`,
    part: 'who',
  },
  {
    status: STATUS.screen,
    table: 'steps',
    when: ({ text, keep }) => !isFilled(keep) && screenWords(text) !== '',
    ask: ({ text }, number) =>
      `Step ${number} says "${screenWords(text)}". What does this step get done, no matter what the screen looks like?`,
    part: 'text',
  },
  {
    status: STATUS.noPaths,
    when: ({ paths, only }) => paths.length === 0 && !isFilled(only),
    ask: 'What else can happen along the way? Go through the steps and ask of each: what could happen instead?',
    action: 'Add a path',
    goTo: 'paths',
  },
  {
    status: STATUS.noWhen,
    table: 'paths',
    when: isEmpty('when'),
    ask: (path, number) => `Path ${number} doesn't say what else can happen.`,
    part: 'when',
  },
  {
    status: STATUS.noStep,
    table: 'paths',
    when: isEmpty('step'),
    ask: ({ when }) => `At which step does this happen: "${short(when)}"?`,
    part: 'step',
  },
  {
    status: STATUS.noThen,
    table: 'paths',
    when: isEmpty('then'),
    ask: ({ when }) => `What happens after this: "${short(when)}"?`,
    part: 'then',
  },
  {
    status: STATUS.noEnd,
    table: 'paths',
    when: ({ ends, back }) => ends === '' || (ends === 'back' && back === ''),
    ask: ({ ends }, number) =>
      ends === ''
        ? `Where does path ${number} go after that? Back to a step, or does it end there?`
        : `Path ${number} goes back. To which step?`,
    part: ({ ends }) => (ends === '' ? 'ends' : 'back'),
  },
  {
    status: STATUS.noAfter,
    when: isEmpty('after'),
    ask: 'What is true once it has worked?',
    action: 'Go to "What is true after"',
    goTo: { part: 'after' },
  },
];

const rules = fromGaps(GAPS, {
  rowNames: { steps: 'step', paths: 'path' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R4.
export const counts = (useCase) => [
  countOf('steps', useCase.steps.length, 'step'),
  countOf('paths', useCase.paths.length, 'other path'),
  countOf(
    'toChange',
    rules.countOpen(useCase, 'steps') + rules.countOpen(useCase, 'paths'),
    'to change',
    'to change',
  ),
];

export const sheet = {
  key: 'cases',
  item: 'use case',
  items: 'use cases',
  untitled: 'Untitled use case',
  column: 'use case',
  example: 'Send a gift',
  main: 'steps',
  fields: {
    who: { name: 'who', limit: 80 },
    goal: { name: 'what they want', limit: 200 },
    before: { name: 'what has to be true first', limit: 200 },
    after: { name: 'what is true after', limit: 200 },
    only: { name: 'why nothing else can happen', limit: 200 },
  },
  tables: {
    steps: {
      item: 'step',
      items: 'steps',
      limit: 50,
      parts: {
        text: { name: 'what happens', limit: 200 },
        who: { name: 'who does it', limit: 80 },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
    paths: {
      item: 'path',
      items: 'paths',
      limit: 50,
      parts: {
        when: { name: 'what else can happen', limit: 200 },
        step: { name: 'at step', label: 'step', rowOf: 'steps' },
        then: { name: 'what happens then', limit: 200 },
        ends: {
          name: 'after that',
          choices: {
            back: 'Goes back to a step',
            end: 'It ends there',
          },
        },
        back: { name: 'back to step', label: 'step', rowOf: 'steps' },
      },
    },
  },
  worked: { rows: { steps: { found: (useCase, step) => foundWords(step) } } },
  ready: STATUS.ready,
  status: rules.status,
};

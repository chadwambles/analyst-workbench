// The rules from specs/dashboard-planner.md. findings.js has the ones about words.
// src/lib/sheet/ holds, saves, exports and imports the dashboards.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, plain } from '../../lib/sheet/work.js';
import { foundWords, noActionWords, sameAs } from './findings.js';

const START = '8';

export const STATUS = {
  none: 'Add a chart',
  noQuestion: 'Write every question',
  noReader: 'Say who asks',
  noAct: 'Say what they will do',
  notAnAct: 'Find the action',
  twice: 'Remove the duplicate',
  noSource: 'Name the source',
  noOften: 'Say how often',
  badLimit: 'Fix the limit',
  tooMany: 'Take some charts off',
  ready: 'Ready',
};

// R10. Empty is 8. Null when it isn't a whole number from 1 to 50.
const limitOf = ({ most }) => {
  if (!isFilled(most)) return Number(START);
  return /^0?[1-9]$|^[1-4]\d$|^50$/.test(most.trim()) ? Number(most) : null;
};

const isEmpty = (part) => (chart) => !isFilled(chart[part]);

// R1 and R3.
const GAPS = [
  {
    status: STATUS.none,
    when: ({ charts }) => charts.length === 0,
    ask: 'What is the first question people want answered?',
    action: 'Add a chart',
    goTo: 'charts',
  },
  {
    status: STATUS.noQuestion,
    table: 'charts',
    when: isEmpty('question'),
    ask: (chart, number) =>
      `Chart ${number} has no question. What should it answer?`,
    part: 'question',
  },
  {
    status: STATUS.noReader,
    table: 'charts',
    when: isEmpty('who'),
    ask: (chart, number) => `Who asks the question in chart ${number}?`,
    part: 'who',
  },
  {
    status: STATUS.noAct,
    table: 'charts',
    when: isEmpty('act'),
    ask: ({ who }, number) =>
      `Chart ${number} is for "${who.trim()}". What do they do when the number changes? If the answer is nothing, delete the chart, or write "Nothing" and say under "Keep it because" why it stays.`,
    part: 'act',
  },
  {
    status: STATUS.notAnAct,
    table: 'charts',
    when: ({ act, keep }) => !isFilled(keep) && noActionWords(act) !== '',
    ask: ({ act }, number) =>
      `Chart ${number} says "${noActionWords(act)}". What does someone do differently when the number changes?`,
    part: 'act',
  },
  {
    status: STATUS.twice,
    table: 'charts',
    when: ({ keep }, index, all) => !isFilled(keep) && sameAs(all, index) > 0,
    ask: (chart, number, { charts }) =>
      `Charts ${sameAs(charts, number - 1)} and ${number} seem to ask the same question. Can one chart serve everyone who asks it?`,
    part: 'question',
  },
  {
    status: STATUS.noSource,
    table: 'charts',
    when: isEmpty('source'),
    ask: (chart, number) =>
      `Where does the number in chart ${number} come from?`,
    part: 'source',
  },
  {
    status: STATUS.noOften,
    table: 'charts',
    when: isEmpty('often'),
    ask: (chart, number) => `How often does someone look at chart ${number}?`,
    part: 'often',
  },
  {
    status: STATUS.badLimit,
    when: (dashboard) => limitOf(dashboard) === null,
    ask: '"Chart limit" has to be a whole number from 1 to 50.',
    action: 'Go to the limit',
    goTo: { part: 'most' },
  },
  {
    status: STATUS.tooMany,
    when: (dashboard) =>
      !isFilled(dashboard.full) && dashboard.charts.length > limitOf(dashboard),
    ask: (dashboard) => {
      const { length } = dashboard.charts;
      const limit = limitOf(dashboard);
      return `There are ${length} charts, and the limit is ${limit}. ${length - limit === 1 ? 'Which one can go, or move to a page of its own?' : `Which ${length - limit} can go, or move to a page of their own?`}`;
    },
    action: 'Go to the limit',
    goTo: { part: 'most' },
  },
];

const rules = fromGaps(GAPS, {
  rowNames: { charts: 'chart' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R4.
export const counts = (dashboard) => {
  const { charts } = dashboard;
  const readers = new Set(
    charts.filter(({ who }) => isFilled(who)).map(({ who }) => plain(who)),
  );
  return [
    countOf('all', charts.length, 'chart'),
    countOf('readers', readers.size, 'reader'),
    countOf(
      'toChange',
      rules.countOpen(dashboard, 'charts'),
      'to change',
      'to change',
    ),
  ];
};

export const sheet = {
  key: 'dashboards',
  item: 'dashboard',
  items: 'dashboards',
  untitled: 'Untitled dashboard',
  column: 'dashboard',
  example: 'Packing floor',
  fields: {
    most: {
      name: 'chart limit',
      limit: 6,
      start: START,
      isNumber: true,
    },
    full: { name: 'why you need more', limit: 200 },
  },
  tables: {
    charts: {
      item: 'chart',
      items: 'charts',
      limit: 50,
      parts: {
        question: { name: 'question', limit: 200 },
        who: { name: 'who asks', limit: 80 },
        often: {
          name: 'how often',
          choices: {
            daily: 'Every day',
            weekly: 'Every week',
            monthly: 'Every month',
            quarterly: 'Every quarter',
            rarely: 'Less often',
          },
          also: {
            yearly: 'rarely',
          },
        },
        act: { name: 'what they do when it changes', limit: 200 },
        source: { name: 'source', limit: 80 },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: { rows: { charts: { found: foundWords } } },
  ready: STATUS.ready,
  status: rules.status,
};

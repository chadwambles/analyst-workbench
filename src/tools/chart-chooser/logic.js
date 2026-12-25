// The rules from specs/chart-chooser.md. needs.js says what is missing, and advice.js
// chooses the chart. src/lib/sheet/ holds, saves, exports and imports the charts.
import { isFilled } from '../../lib/sheet/work.js';
import { choiceOf, OWN, warningsOf } from './advice.js';
import { missingIn } from './needs.js';

export const STATUS = {
  say: 'Say what to show',
  show: 'Choose the message',
  noColumns: 'Add a column',
  columns: 'Finish the columns',
  many: 'Say how many',
  fit: "The data doesn't fit",
  warning: 'Fix the warning',
  ready: 'Ready',
};

const toOwn = { action: 'Go to your chart', goTo: { part: 'own' } };
// What to ask about each warning.
const ASK = {
  axis: () => ({
    message:
      "The axis doesn't start at zero, so a small difference looks big. Can it start at zero?",
    action: 'Go to the axis',
    goTo: { part: 'zero' },
  }),
  slices: (line) => ({
    message: `${line} Can you put the small ones together, or use bars?`,
    ...toOwn,
  }),
  lines: (line) => ({
    message: `${line} Can you give each one its own small chart?`,
    ...toOwn,
  }),
  scales: () => ({
    message:
      'With two scales, you can make any two lines cross. Can you use two charts instead?',
    action: 'Go to the scales',
    goTo: { part: 'scales' },
  }),
  color: () => ({
    message:
      "Some people can't tell the colors apart. Can you write the names next to the lines or bars?",
    action: 'Go to the colors',
    goTo: { part: 'color' },
  }),
  chart: (line) => ({
    message: `${line} Do you want to use that instead?`,
    ...toOwn,
  }),
};

// R1. The most important thing that is missing, or null: { status, message,
// action, goTo }.
function firstGap(chart) {
  const missing = missingIn(chart);
  if (missing) return missing;
  const [warning] = isFilled(chart.keep) ? [] : warningsOf(chart);
  return warning
    ? { status: 'warning', ...ASK[warning.kind](warning.line) }
    : null;
}

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(chart) {
  const gap = firstGap(chart);
  return gap && { message: gap.message, action: gap.action, goTo: gap.goTo };
}

// R4.
export function counts(chart) {
  const columns = chart.columns.length;
  const found = warningsOf(chart).length;
  const open = isFilled(chart.keep) ? 0 : found;
  return [
    {
      id: 'columns',
      count: columns,
      words: columns === 1 ? 'column' : 'columns',
    },
    { id: 'open', count: open, words: open === 1 ? 'warning' : 'warnings' },
    { id: 'kept', count: found - open, words: 'kept' },
  ];
}

// The warnings in the exports.
const WARNINGS = {
  axis: 'Cut axis',
  slices: 'Too many slices',
  lines: 'Too many lines',
  scales: 'Two scales',
  color: 'Color alone',
  chart: 'Wrong chart',
};

const yesOrNo = (name, start) => ({
  name,
  choices:
    start === 'yes' ? { yes: 'Yes', no: 'No' } : { no: 'No', yes: 'Yes' },
  start,
  also: { y: 'yes', n: 'no' },
});

export const sheet = {
  key: 'charts',
  item: 'chart',
  items: 'charts',
  untitled: 'Untitled chart',
  column: 'chart',
  example: 'Sales for each region',
  fields: {
    say: { name: 'what people should see', limit: 200 },
    show: {
      name: 'kind of message',
      choices: {
        compare: 'Compare things',
        time: 'Change over time',
        parts: 'Parts of a whole',
        spread: 'How values are spread',
        relate: 'How two numbers relate',
        target: 'A number against a target',
      },
    },
    own: {
      name: 'chart you want to use',
      choices: OWN,
      also: { pie: 'pie', donut: 'pie', '3d': 'three', radar: 'radar' },
    },
    zero: yesOrNo('axis starts at zero', 'yes'),
    scales: yesOrNo('two scales', 'no'),
    color: yesOrNo('color alone', 'no'),
    keep: { name: 'keep it because', limit: 200 },
  },
  tables: {
    columns: {
      item: 'column',
      items: 'columns',
      limit: 12,
      parts: {
        name: { name: 'column', limit: 80 },
        kind: {
          name: 'kind',
          choices: { group: 'Group', date: 'Date', number: 'Number' },
        },
        many: { name: 'how many different', limit: 10 },
      },
    },
  },
  worked: {
    fields: {
      use: (chart) => (missingIn(chart) ? '' : choiceOf(chart).name),
      warnings: (chart) =>
        warningsOf(chart)
          .map(({ kind }) => WARNINGS[kind])
          .join('; '),
    },
  },
  ready: STATUS.ready,
  status: (chart) => STATUS[firstGap(chart)?.status ?? 'ready'],
};

// What is missing before a chart can be chosen: the statuses 1 to 6. Rules R3, R8
// and R9 in specs/chart-chooser.md.
import { isFilled } from '../../lib/sheet/work.js';

const MOST_VALUES = 1_000_000;

// How many different values a column has, or null when that can't be read.
function readMany(many) {
  if (!/^\s*(?:\d{1,3}(?:,\d{3})+|\d+)\s*$/.test(many)) return null;
  const number = Number(many.replaceAll(',', ''));
  return number >= 1 && number <= MOST_VALUES ? number : null;
}

// The columns by kind: { groups: [many], dates: [many], numbers: how many }.
export function readColumns({ columns }) {
  const ofKind = (kind) =>
    columns.filter((column) => column.kind === kind).map(({ many }) => many);
  return {
    groups: ofKind('group').map(readMany),
    dates: ofKind('date').map(readMany),
    numbers: ofKind('number').length,
  };
}

const QUESTIONS = {
  number: 'Every chart needs a number. Which column has it?',
  compare:
    'To compare things, you need a group, such as a region. Which column has it?',
  time: 'To show change over time, you need a date. Which column has it?',
  parts:
    'To show parts, you need a group, such as a department. Which column has it?',
  relate:
    'To show how two numbers relate, you need two numbers. What is the other one?',
};

// R9. What the message needs and the columns don't have: { kind, message }, or null.
function missingColumn(chart) {
  const { show } = chart;
  const { groups, dates, numbers } = readColumns(chart);
  if (numbers === 0) return { kind: 'number', message: QUESTIONS.number };
  const isMissing = {
    compare: groups.length + dates.length === 0 && 'group',
    time: dates.length === 0 && 'date',
    parts: groups.length + dates.length === 0 && 'group',
    relate: numbers < 2 && 'number',
  }[show];
  return isMissing ? { kind: isMissing, message: QUESTIONS[show] } : null;
}

// What to ask about a column: { status, message, action, goTo }.
const askAbout = ({ columns }, column, status, part, message) => ({
  status,
  message,
  action: `Go to column ${columns.indexOf(column) + 1}`,
  goTo: { row: column.id, part },
});
const howMany = ({ name }) =>
  `How many different values does "${name.trim()}" have?`;

function unfinishedColumn(chart) {
  const column = chart.columns.find(
    ({ name, kind }) => !isFilled(name) || !kind,
  );
  if (!column) return null;
  return isFilled(column.name)
    ? askAbout(
        chart,
        column,
        'columns',
        'kind',
        `What kind of data is "${column.name.trim()}"?`,
      )
    : askAbout(
        chart,
        column,
        'columns',
        'name',
        `Column ${chart.columns.indexOf(column) + 1} has no name. What is in it?`,
      );
}

function unreadMany(chart) {
  const column = chart.columns.find(
    ({ kind, many }) => kind !== 'number' && readMany(many) === null,
  );
  if (!column) return null;
  const { many } = column;
  return askAbout(
    chart,
    column,
    'many',
    'many',
    isFilled(many)
      ? `"${many.trim()}" isn't a whole number from 1 to 1,000,000. ${howMany(column)}`
      : howMany(column),
  );
}

// R9. One date can't show change, and one part isn't a part of anything.
const AT_LEAST = {
  compare: 'To compare things, you need at least two.',
  time: 'To show change over time, you need at least two dates.',
  parts: 'To show parts of a whole, you need at least two parts.',
};
function onlyOne(chart) {
  const { show, columns } = chart;
  if (!(show in AT_LEAST)) return null;
  const kinds = show === 'time' ? ['date'] : ['group', 'date'];
  const own = kinds.flatMap((kind) =>
    columns.filter((column) => column.kind === kind),
  );
  if (own.some(({ many }) => readMany(many) > 1)) return null;
  return askAbout(
    chart,
    own[0],
    'fit',
    'many',
    `${AT_LEAST[show]} ${howMany(own[0])}`,
  );
}

// The first of these that is missing, or null: { status, message, action, goTo }.
export function missingIn(chart) {
  if (!isFilled(chart.say)) {
    return {
      status: 'say',
      message: 'What should people see at a glance?',
      action: 'Go to what people should see',
      goTo: { part: 'say' },
    };
  }
  if (!chart.show) {
    return {
      status: 'show',
      message:
        'Are you comparing things, showing change over time, or something else?',
      action: 'Go to the message',
      goTo: { part: 'show' },
    };
  }
  if (chart.columns.length === 0) {
    return {
      status: 'noColumns',
      message: 'What is in your data? Start with the number you want to show.',
      action: 'Add a column',
      goTo: 'columns',
    };
  }
  const gap = unfinishedColumn(chart) ?? unreadMany(chart);
  if (gap) return gap;
  const missing = missingColumn(chart);
  return missing
    ? {
        status: 'fit',
        message: missing.message,
        action: 'Add a column',
        goTo: { add: 'columns', parts: { kind: missing.kind } },
      }
    : onlyOne(chart);
}

// Whether the columns are enough to choose a chart.
export const hasData = (chart) =>
  chart.columns.length > 0 &&
  Boolean(chart.show) &&
  !missingColumn(chart) &&
  !onlyOne(chart);

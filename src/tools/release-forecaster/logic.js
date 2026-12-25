// The rules from specs/release-forecaster.md. runs.js draws the runs, and
// forecast.js has what is shown of them. src/lib/sheet/ holds, saves, exports and
// imports the forecasts.
import { isFilled } from '../../lib/sheet/work.js';
import { countsOf, dateFor, lengthOf } from './forecast.js';
import { MOST, periodsFor, readDate, readNumber } from './runs.js';

export const STATUS = {
  noLeft: 'Say how much is left',
  noStart: 'Say when it starts',
  wrong: 'Fix a period',
  little: 'Add more history',
  nothing: 'Nothing was finished',
  target: 'Fix the date',
  far: 'Cut the work',
  ready: 'Ready',
};

export const LEAST_HISTORY = 5;

const isWrong = ({ done }) => readNumber(done) === null;

// What is wrong with a field, in words, or null. An empty one is not wrong yet.
const PROBLEMS = {
  left(text) {
    const number = readNumber(text);
    if (number === null) {
      return `"${text.trim()}" is not a number. Write it like 40 or 7.5.`;
    }
    return number === 0 ? '0 is left. There is nothing to forecast.' : null;
  },
  start: (text) =>
    readDate(text) === null
      ? `"${text.trim()}" is not a date. Write it like 2027-05-03.`
      : null,
  target(text, { start }) {
    const day = readDate(text);
    if (day === null) {
      return `"${text.trim()}" is not a date. Write it like 2027-06-30.`;
    }
    const first = readDate(start);
    return first !== null && day < first
      ? `${text.trim()} is before the next period starts.`
      : null;
  },
};

export const fieldProblem = (forecast, part) =>
  isFilled(forecast[part]) ? PROBLEMS[part](forecast[part], forecast) : null;

const toField = (status, part, message, action) => ({
  status,
  message,
  action,
  goTo: { part },
});

function fieldGap(forecast) {
  if (!isFilled(forecast.left) || fieldProblem(forecast, 'left')) {
    return toField(
      STATUS.noLeft,
      'left',
      fieldProblem(forecast, 'left') ??
        'How much is left to do? Count it the same way as what was finished.',
      'Go to what is left',
    );
  }
  if (!isFilled(forecast.start) || fieldProblem(forecast, 'start')) {
    return toField(
      STATUS.noStart,
      'start',
      fieldProblem(forecast, 'start') ?? 'When does the next period start?',
      'Go to the start',
    );
  }
  return null;
}

function historyGap({ periods }) {
  const wrong = periods.findIndex(isWrong);
  if (wrong !== -1) {
    const { id, done } = periods[wrong];
    const number = wrong + 1;
    return {
      status: STATUS.wrong,
      message: isFilled(done)
        ? `Period ${number} has "${done.trim()}". Write it like 10 or 7.5.`
        : `How much was finished in period ${number}? Write 0 if it was nothing.`,
      action: `Go to period ${number}`,
      goTo: { row: id, part: 'done' },
    };
  }
  const count = periods.length;
  if (count < LEAST_HISTORY) {
    return {
      status: STATUS.little,
      message:
        count === 0
          ? `What was finished in each of the last weeks? ${LEAST_HISTORY} of them make a forecast.`
          : `${count} ${count === 1 ? 'period says' : 'periods say'} too little. Add ${LEAST_HISTORY - count} more, and there is a forecast.`,
      action: 'Add a period',
      goTo: { add: 'periods', parts: {} },
    };
  }
  return periods.every(({ done }) => readNumber(done) === 0)
    ? {
        status: STATUS.nothing,
        message:
          'Nothing was finished in any period, so no date can be worked out.',
        action: 'Go to period 1',
        goTo: { row: periods[0].id, part: 'done' },
      }
    : null;
}

function dateGap(forecast) {
  const problem = fieldProblem(forecast, 'target');
  if (problem) {
    return toField(STATUS.target, 'target', problem, 'Go to the date');
  }
  return periodsFor(countsOf(forecast), 95) > MOST
    ? toField(
        STATUS.far,
        'left',
        `This takes more than ${MOST} periods. Forecast a smaller part first.`,
        'Go to what is left',
      )
    : null;
}

const firstGap = (forecast) =>
  fieldGap(forecast) ?? historyGap(forecast) ?? dateGap(forecast);

// R1.
export const forecastStatus = (forecast) =>
  firstGap(forecast)?.status ?? STATUS.ready;

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(forecast) {
  const gap = firstGap(forecast);
  if (!gap) return null;
  const { message, action, goTo } = gap;
  return { message, action, goTo };
}

// R4.
export function counts({ periods }) {
  const numbers = periods
    .map(({ done }) => readNumber(done))
    .filter((number) => number !== null);
  const first = {
    id: 'periods',
    count: numbers.length,
    words: numbers.length === 1 ? 'period' : 'periods',
  };
  if (numbers.length === 0) return [first];
  return [
    first,
    { id: 'least', count: Math.min(...numbers), words: 'at least' },
    { id: 'most', count: Math.max(...numbers), words: 'at most' },
  ];
}

const dateIn = (percent) => (forecast) =>
  forecastStatus(forecast) === STATUS.ready
    ? dateFor(forecast, periodsFor(countsOf(forecast), percent))
    : '';

const PERIODS = Object.fromEntries(
  ['week', 'two', 'three', 'four'].map((period) => {
    const { weeks } = lengthOf({ period });
    return [period, `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`];
  }),
);

export const sheet = {
  key: 'forecasts',
  item: 'forecast',
  items: 'forecasts',
  untitled: 'Untitled forecast',
  column: 'forecast',
  example: 'Web shop, first release',
  fields: {
    // With room for spaces around it.
    left: { name: 'left', limit: 20, isNumber: true },
    period: {
      name: 'length',
      choices: PERIODS,
      start: 'week',
      also: { 1: 'week', 2: 'two', 3: 'three', 4: 'four' },
    },
    start: { name: 'start', limit: 20 },
    target: { name: 'asked for', limit: 20 },
  },
  tables: {
    periods: {
      item: 'period',
      items: 'periods',
      limit: 100,
      parts: {
        when: { name: 'when', limit: 40, canStartWithNumber: true },
        done: { name: 'finished', limit: 10, isNumber: true },
      },
    },
  },
  // A list with one column holds what was finished.
  partsToPaste: (forecast, table, width) =>
    width === 1 ? ['done'] : ['when', 'done'],
  worked: { fields: { '50 percent': dateIn(50), '85 percent': dateIn(85) } },
  ready: STATUS.ready,
  status: forecastStatus,
};

// What is shown of the runs: rules R8, R10 and R11 in specs/release-forecaster.md.
import { toMarkdownTable } from '../../lib/sheet/out.js';
import { isFilled } from '../../lib/sheet/work.js';
import {
  dayWords,
  doneIn,
  MOST,
  periodsFor,
  readDate,
  readNumber,
  RUNS,
  runsFor,
} from './runs.js';

const LENGTHS = { week: 1, two: 2, three: 3, four: 4 };

export const lengthOf = ({ period }) => ({
  weeks: LENGTHS[period],
  days: 7 * LENGTHS[period],
});

// The list asks for the status of every forecast with each key. So the runs are
// kept as long as the forecast itself, and the last ones also by their numbers.
const runsOf = new WeakMap();
const known = new Map();
const KEPT = 200;

function countsFor({ left, periods }) {
  const history = periods.map(({ done }) => readNumber(done));
  const key = JSON.stringify([readNumber(left), history]);
  if (!known.has(key)) {
    if (known.size >= KEPT) known.delete(known.keys().next().value);
    known.set(key, runsFor(readNumber(left), history));
  }
  return known.get(key);
}

// The runs of a forecast whose numbers are all right.
export function countsOf(forecast) {
  if (!runsOf.has(forecast)) runsOf.set(forecast, countsFor(forecast));
  return runsOf.get(forecast);
}

// The last day of so many periods, in words.
export const dateFor = (forecast, periods) =>
  dayWords(readDate(forecast.start) + periods * lengthOf(forecast).days - 1);

export const CHANCES = [
  { percent: 50, words: '50 percent, an even chance' },
  { percent: 70, words: '70 percent' },
  { percent: 85, words: '85 percent, a date you can promise' },
  { percent: 95, words: '95 percent, almost certain' },
];

export const LITTLE = 10;

function percentWords(runs) {
  const percent = Math.floor((runs * 100) / RUNS);
  if (percent < 1) return 'less than 1 percent';
  return runs > RUNS * 0.99 ? 'more than 99 percent' : `${percent} percent`;
}

// R11.
function targetOf(forecast, counts) {
  if (!isFilled(forecast.target)) return null;
  const day = readDate(forecast.target);
  const open = day - readDate(forecast.start) + 1;
  const periods = Math.floor(open / lengthOf(forecast).days);
  const runs = doneIn(counts, Math.min(periods, MOST));
  return { date: dayWords(day), runs, words: percentWords(runs) };
}

const isNumber = (text) => readNumber(text) !== null;

// Whether there is enough to draw from.
const canRun = ({ left, start, target, periods }) =>
  readNumber(left) > 0 &&
  readDate(start) !== null &&
  (!isFilled(target) || readDate(target) >= readDate(start)) &&
  periods.length >= 5 &&
  periods.every(({ done }) => isNumber(done)) &&
  periods.some(({ done }) => readNumber(done) > 0);

// What the page shows, or null while the forecast is not Ready.
export function forecastOf(forecast) {
  if (!canRun(forecast)) return null;
  const counts = countsOf(forecast);
  if (periodsFor(counts, 95) > MOST) return null;
  const rows = CHANCES.map(({ percent }) => {
    const periods = periodsFor(counts, percent);
    return { percent, periods, date: dateFor(forecast, periods) };
  });
  return {
    rows,
    isSame: rows[0].periods === rows.at(-1).periods,
    isLittle: forecast.periods.length < LITTLE,
    target: targetOf(forecast, counts),
  };
}

export const COLUMNS = ['At least this sure', 'Done by', 'Periods'];

// The table in words.
export const tableRows = ({ rows }) =>
  rows.map(({ date, periods }, index) => [
    CHANCES[index].words,
    date,
    String(periods),
  ]);

export function toTable(forecast) {
  const worked = forecastOf(forecast);
  return worked ? toMarkdownTable(COLUMNS, tableRows(worked)) : '';
}

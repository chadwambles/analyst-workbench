// What the page says about the rows, the question and the result. The lines under the result
// are those of R8 and R10 in specs/pivot-planner.md.
import { toCells } from '../../lib/export.js';
import { isCount, isOverTime, measureOf, sideBySide } from './question.js';
import { dateOrder, openPeriod, placeOf } from './rows.js';
import { showShare } from './numbers.js';
import { countedColumn } from './steps.js';

const MOST_LINES = 3;
const MOST_NAMES = 10;
export const count = (number) => number.toLocaleString('en-US');
export const many = (number, one) =>
  `${count(number)} ${one}${number === 1 ? '' : 's'}`;
export const listed = (words) =>
  words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

export const sizeOf = ({ size, columns }) =>
  `${many(Number(size), 'row')} and ${many(columns.length, 'column')}`;

// ---- What each column is ----

const USED = {
  amount: ['amount', 'amounts'],
  id: ['ID', 'IDs'],
  category: ['year', 'years'],
  rate: ['average or percentage', 'averages or percentages'],
};
export const usesIn = (columns) =>
  listed(
    Object.entries(USED).flatMap(([use, [one, more]]) => {
      const all = columns.filter((column) => column.use === use).length;
      return all === 0 ? [] : [`${all} ${all === 1 ? one : more}`];
    }),
  );
export function otherColumns(columns) {
  const names = columns.filter(({ use }) => !use).map(({ name }) => name);
  if (names.length === 0) return null;
  const more = names.length - MOST_NAMES;
  return `Not numbers: ${
    more > 0
      ? `${names.slice(0, MOST_NAMES).join(', ')} and ${count(more)} more`
      : listed(names)
  }.`;
}

// ---- The four kinds, with the visitor's own columns ----

export function examplesFor({ columns }, table) {
  const first = (isIt) => columns.find(isIt)?.name;
  const isGroup = ({ name, kind }) => {
    if (kind !== 'text') return false;
    if (!table) return true;
    const { cells } = table.info[placeOf(table, name)];
    return cells.size >= 2 && cells.size <= 50;
  };
  const amount = first(({ use }) => use === 'amount');
  const group = first(isGroup);
  const date = first(({ kind }) => kind === 'date');
  const id = first(({ use, name }) => use === 'id' && name !== group);
  return {
    each:
      amount && group
        ? `Such as the total of ${amount} for each ${group}`
        : 'Such as the total for each region',
    time: date
      ? amount
        ? `Such as the total of ${amount} by month of ${date}`
        : `Such as the number of rows by month of ${date}`
      : 'There is no column of dates in these rows.',
    share:
      amount && group
        ? `Such as the share that each ${group} has in the total of ${amount}`
        : 'Such as the share that each region has in the total',
    different:
      id && group
        ? `Such as how many different values of ${id} there are for each ${group}`
        : 'Such as how many different customers there are for each region',
  };
}

// ---- The one question about a date ----

const MONTHS = [
  ...['January', 'February', 'March', 'April', 'May', 'June', 'July'],
  ...['August', 'September', 'October', 'November', 'December'],
];
// { words, answers: [[order, words]] }
export function orderQuestion({ date }, table) {
  const example = (table && dateOrder(table, date).example) || '3/4/2027';
  const [one, two] = /^\D*(\d+)\D+(\d+)/.exec(example).slice(1).map(Number);
  const [mdy, dmy] = [`${MONTHS[one - 1]} ${two}`, `${MONTHS[two - 1]} ${one}`];
  return {
    words: `Is ${example} ${mdy} or ${dmy}?`,
    answers: [
      ['mdy', mdy],
      ['dmy', dmy],
    ],
  };
}

// ---- The one question about a period ----

// What 1.234 or 12.000 is with each sign for decimals.
function readBothWays(example) {
  const [front, behind] = example.split('.');
  const isRound = behind === '000';
  return {
    isRound,
    comma: isRound ? `${front} thousand` : `more than ${front} thousand`,
    period: isRound ? front : `a little more than ${front}`,
  };
}
const capital = (words) => words.charAt(0).toUpperCase() + words.slice(1);
// { words, answers: [[decimals, words]] }
export function periodQuestion({ value }, table) {
  const example =
    (table && openPeriod(table, placeOf(table, value))) || '1.234';
  const { isRound, comma, period } = readBothWays(example);
  return {
    words: `Is ${example} ${comma}, or ${isRound ? 'only ' : ''}${period}?`,
    answers: [
      ['comma', capital(comma)],
      ['period', capital(period)],
    ],
  };
}
// By the result, because a sheet can read the same amount in the other way.
const compareWords = (example, decimals) =>
  `Is ${example} also ${readBothWays(example)[decimals]} in your sheet? If not, the date and number fixer can clean the column first.`;

// ---- The result ----

// At most three, or nobody reads them.
export function linesUnder(item, { rows, notes, period, skipped }) {
  const isExcel = item.program === 'excel';
  const has = (note) => notes.includes(note);
  const added = rows.reduce(
    (sum, { total }) => sum + Math.round((total ?? 0) * 1000),
    0,
  );
  const decimals = item.columns.find(
    ({ name }) => name === item.value,
  )?.decimals;
  const lines = [
    period && decimals && compareWords(period, decimals),
    skipped &&
      (skipped === 1
        ? `1 row has no ${item.value}, so it isn't in these numbers.`
        : `${skipped.toLocaleString('en-US')} rows have no ${item.value}, so they aren't in these numbers.`),
    isOverTime(item) &&
      item.step !== 'year' &&
      isExcel &&
      `Excel shows the year${item.step === 'day' ? ', the month' : ''} and the ${item.step} under each other. Without Years it would put ${item.step === 'quarter' ? 'the first quarter' : 'March'} of all years together.`,
    isOverTime(item) &&
      item.step === 'month' &&
      !isExcel &&
      'Google Sheets writes 2027-03 as 2027-Mar.',
    measureOf(item) === 'average' &&
      'The total is the average of all rows, and not of the averages.',
    has('total-less') &&
      'The total counts each one once, so it can be less than the rows added up.',
    has('blank-one') && 'One of these is the empty cell.',
    has('sheets-differ') &&
      'In Google Sheets this can differ: it leaves out empty cells, and takes C1 and c1 as two.',
    has('rounded') &&
      `The shares add up to ${(added / 10).toFixed(1)}%, because each one is rounded.`,
    isCount(item) &&
      countedColumn(item) &&
      `A pivot table skips empty cells when it counts. ${countedColumn(item)} has none, so the steps use it.`,
    has('case') &&
      `Capital letters don't matter here, as in Excel. ${isExcel ? '' : 'Google Sheets makes a group of its own of each spelling.'}`.trim(),
    has('code') &&
      item.keeps.some(
        ({ finding, why }) => finding === 'code' && why.trim() !== '',
      ) &&
      'A sheet turns 0012 into 12 when it opens the file, and then two codes can become one.',
    has('names-order') &&
      isExcel &&
      'Excel puts days and months in the order of the week and the year.',
  ];
  return lines.filter(Boolean).slice(0, MOST_LINES);
}
export const NO_SHARES = 'The total is 0, so there are no shares.';

// The result as cells, to paste in a sheet. A number is for the sheet to read, without
// rounding. The name of a group stays the text that it is.
const MOST_DIGITS = 15;
const isNumber = (text) =>
  /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(text) && text.length <= MOST_DIGITS;
export function resultCells(item, result, headings) {
  const own = (number) => {
    if (number === null) return '';
    return {
      asIs: item.kind === 'share' ? showShare(number) : String(number),
    };
  };
  const text = (words) => (isNumber(words) ? { asIs: words } : words);
  const row = (label, values, total) => [
    text(label),
    ...values.map(own),
    own(total),
  ];
  return toCells([
    headings.map(text),
    ...result.rows.map(({ label, values, total }) => row(label, values, total)),
    row('Total', result.totals, result.total),
  ]);
}
export const hasSides = (item) => sideBySide(item).trim() !== '';

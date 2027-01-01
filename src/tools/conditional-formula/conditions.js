// The conditions of a rule: which there are, and what can be wrong with one. R3 and R8 in
// specs/conditional-formula.md.
import { isFilled } from '../../lib/sheet/work.js';

export const KINDS = { number: 'Number', date: 'Date', text: 'Text' };
// { [op]: { number, date, text } }, in words. Without a kind it isn't there for that one.
const same = (words) => ({ number: words, date: words, text: words });
export const OPS = {
  any: same('anything'),
  is: same('is'),
  not: same('is not'),
  under: { number: 'under', date: 'before' },
  most: { number: 'at most', date: 'up to and including' },
  over: { number: 'over', date: 'after' },
  least: { number: 'at least', date: 'from' },
  between: { number: 'between', date: 'between' },
  blank: same('is empty'),
  filled: same('is filled in'),
};
export const isFor = (kind, op) => OPS[op]?.[kind] !== undefined;
// How many values stand behind it.
export const valuesOf = (op) =>
  ['any', 'blank', 'filled'].includes(op) ? 0 : op === 'between' ? 2 : 1;

// Excel keeps 15 digits of a number.
const MOST_DIGITS = 15;
const NUMBER = /^-?\d+(\.\d+)?$/;
export const isNumber = (text) =>
  NUMBER.test(text.trim()) &&
  text.replace(/\D/g, '').replace(/^0+/, '').length <= MOST_DIGITS;

// 0.0000001, where String gives 1e-7.
export const digitsOf = (number) =>
  number.toLocaleString('en-US', {
    useGrouping: false,
    maximumSignificantDigits: 15,
  });

const DAY = 86400000;
const START = Date.UTC(1899, 11, 30);
const utc = (text) => Date.parse(`${text}T00:00:00Z`);
// A date as Excel counts it. It has a 29 February 1900, which never was.
export function daysOf(text) {
  const days = Math.round((utc(text.trim()) - START) / DAY);
  return days <= 60 ? days - 1 : days;
}
export const LAST_DAY = 2958465;
export const shiftDate = (text, days) =>
  new Date(utc(text.trim()) + days * DAY).toISOString().slice(0, 10);
// "2027-03-04" of a number of days.
export const dateOf = (days) =>
  new Date(START + (days < 60 ? days + 1 : days) * DAY)
    .toISOString()
    .slice(0, 10);

// The same, with the 29 February 1900 of Excel.
export const dayWords = (days) => (days === 60 ? '1900-02-29' : dateOf(days));

export function isDate(text) {
  const own = text.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(own) || Number(own.slice(0, 4)) < 1900)
    return false;
  const time = utc(own);
  return (
    !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === own
  );
}

const short = (text) => {
  const own = text.trim();
  return own.length > 40 ? `${own.slice(0, 39).trimEnd()}...` : own;
};
export function numberProblem(text) {
  const own = text.trim();
  if (isNumber(own)) return null;
  if (own.includes('%') && isNumber(own.replace(/%$/, '').trim()))
    return 'Write 0.10 for 10%, because that is what the cell holds.';
  if (NUMBER.test(own))
    return 'A sheet keeps 15 digits of a number. Is it a code? Then the column is a text.';
  // $1,200 is 1200. 1,5 can be 1.5 or 15.
  const plain = own.replace(/[$€£¥\s]/g, '').replace(/,(?=\d{3}(\D|$))/g, '');
  const example = isNumber(plain) ? plain : '1200.50';
  return `"${short(own)}" isn't a number here. Write it as ${example}, without a sign for money or a comma.`;
}
export function dateProblem(text) {
  const own = text.trim();
  if (isDate(own)) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(own) && Number(own.slice(0, 4)) < 1900
    ? 'This tool has no dates before 1900.'
    : `"${short(own)}" isn't a date. Write it as 2027-03-03.`;
}

// What is wrong with a condition, in words, or null.
export function conditionProblem({ kind }, op, a, b) {
  if (!isFor(kind, op))
    return `"${OPS[op]?.number ?? op}" is only for numbers and dates.`;
  const words = OPS[op][kind];
  const needed = [a, b].slice(0, valuesOf(op));
  if (needed.some((value) => !isFilled(value)))
    return op === 'between'
      ? `"between" needs two ${kind === 'date' ? 'dates' : 'numbers'}.`
      : `no ${kind} behind "${words}"`;
  if (kind === 'text') return null;
  const check = kind === 'date' ? dateProblem : numberProblem;
  return needed.map(check).find(Boolean) ?? null;
}
// The same in a sentence that names the rule.
export const sayInRule = (number, problem) =>
  problem.startsWith('no ') ? `Rule ${number} has ${problem}.` : problem;

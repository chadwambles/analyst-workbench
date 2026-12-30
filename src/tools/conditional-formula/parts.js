// What a rule set has filled in. R1 in specs/conditional-formula.md.
import { isFilled } from '../../lib/sheet/work.js';
import { conditionProblem, digitsOf, isNumber } from './conditions.js';

export const PLACES = [1, 2, 3];
// The condition of a rule on one column: { op, a, b }.
export const conditionAt = (rule, at) => ({
  op: rule[`op${at + 1}`],
  a: rule[`a${at + 1}`],
  b: rule[`b${at + 1}`],
});
export const isTotal = ({ kind }) => kind === 'total';
// For a total, only the first rule counts.
export const rulesOf = (set) =>
  isTotal(set) ? set.rules.slice(0, 1) : set.rules;

// 'Prices'!$A$2, or a range: { sheet, first, last }, where each is { column, row } and a
// whole column has no rows. Or null.
const SHEET = String.raw`(?:('(?:[^'\\/?*[\]:]|'')+'|[\p{L}_][\p{L}\p{N}_.]*)!)?`;
const CELL = new RegExp(
  String.raw`^${SHEET}\$?([A-Z]{1,3})\$?([1-9]\d{0,6})$`,
  'iu',
);
const RANGE = new RegExp(
  String.raw`^${SHEET}\$?([A-Z]{1,3})\$?([1-9]\d{0,6})?:\$?([A-Z]{1,3})\$?([1-9]\d{0,6})?$`,
  'iu',
);
export const LAST_ROW = 1048576;
const columnOf = (letters) =>
  [...letters.toUpperCase()].reduce(
    (sum, letter) => sum * 26 + letter.charCodeAt(0) - 64,
    0,
  );
const isInSheet = ({ column, row }) => column <= 16384 && row <= LAST_ROW;
const place = (letters, digits) => ({
  letters: letters.toUpperCase(),
  column: columnOf(letters),
  row: Number(digits),
});
export function readCell(text) {
  const [, sheet = '', letters, digits] = CELL.exec(text.trim()) ?? [];
  if (!letters) return null;
  const one = place(letters, digits);
  return isInSheet(one) ? { sheet, ...one } : null;
}
// 'my prices'!b3 as 'my prices'!B3: the name of a sheet stays as it is.
export const asCell = (text) =>
  text.trim().replace(/[a-z$\d]+$/i, (own) => own.toUpperCase());
export function readRange(text) {
  const [, sheet = '', from, top, to, bottom] = RANGE.exec(text.trim()) ?? [];
  if (!from || Boolean(top) !== Boolean(bottom)) return null;
  const isWhole = !top;
  const [one, two] = [place(from, top ?? 1), place(to, bottom ?? LAST_ROW)];
  if (!isInSheet(one) || !isInSheet(two)) return null;
  return {
    sheet,
    isWhole,
    first: one,
    last: two,
    rows: Math.abs(two.row - one.row) + 1,
    columns: Math.abs(two.column - one.column) + 1,
  };
}

// "=B2*5%" or "B2*0.05", which would come out as these words. Not "Q1/2027" or "Q1-Q2", which can be the name of something.
const NAME = String.raw`\$?[A-Z]{1,3}\$?[1-9]\d{0,6}`;
export const CALCULATION = new RegExp(
  String.raw`(?<![\w$])${NAME}\s*\*|\*\s*${NAME}(?!\w)`,
  'i',
);
// As a text, "2 * A4" and "Q1*" can be what somebody means. With an equals sign, a $, a
// percent or decimals it is a calculation for sure.
const isCalculation = (answer, answerKind) =>
  CALCULATION.test(answer) &&
  (answerKind !== 'text' || /^\s*=|\$|\d\s*%|\d\.\d/.test(answer));
// 5% as 0.05.
export const rateOf = (text) =>
  digitsOf(Number((parseFloat(text) / 100).toPrecision(12)));
export const answerProblem = (answer, answerKind) => {
  if (isCalculation(answer, answerKind))
    return `"${answer.trim()}" is a calculation, and an answer here is a number, a text or a cell. Give the rate, such as 0.05, and multiply by the cell in front of the finished formula.`;
  if (answerKind === 'number' && /^\s*-?\d+(\.\d+)?\s*%\s*$/.test(answer))
    return `Write ${answer.trim()} as ${rateOf(answer)}, or choose "a text".`;
  if (answerKind === 'number' && !isNumber(answer))
    return `"${answer.trim()}" isn't a number. Write it as 1200.50, or choose "a text".`;
  if (answerKind === 'cell' && !readCell(answer))
    return `"${answer.trim()}" isn't a cell. Write it as B2, or choose "a text".`;
  return null;
};
export const hasAnswer = ({ answer, answerKind }) =>
  isFilled(answer) && answerProblem(answer, answerKind) === null;
// The answer for what no rule covers, or null.
export const otherwiseOf = ({ otherwise, otherwiseKind }) =>
  otherwiseKind !== 'empty' &&
  isFilled(otherwise) &&
  !answerProblem(otherwise, otherwiseKind)
    ? { answer: otherwise, answerKind: otherwiseKind }
    : null;

// The first column without a name or a cell, with what is wrong, or null.
export function columnGap(set) {
  const { columns } = set;
  if (columns.length === 0) return { index: 0, part: 'name', words: null };
  for (const [index, { name, cell }] of columns.entries()) {
    if (!isFilled(name)) return { index, part: 'name', words: null };
    if (!isFilled(cell)) return { index, part: 'cell', words: null };
    const words = cellProblem(set, cell);
    if (words) return { index, part: 'cell', words };
  }
  return null;
}
export function cellProblem(set, cell) {
  if (!isFilled(cell)) return null;
  if (isTotal(set))
    return readRange(cell)
      ? null
      : /^.*[A-Z]\$?\d+:\$?[A-Z]+$/i.test(cell.trim())
        ? `"${cell.trim()}" has no last row. Write it as A2:A500, or A:A.`
        : `"${cell.trim()}" isn't a range. Write it as A2:A500, or A:A.`;
  return readCell(cell)
    ? null
    : `"${cell.trim()}" isn't one cell. Write the first one, such as A2.`;
}
// The first condition that isn't finished: { number, at, words }, or null.
export function conditionGap(set) {
  for (const [index, rule] of rulesOf(set).entries())
    for (const [at, column] of set.columns.entries()) {
      const { op, a, b } = conditionAt(rule, at);
      const words = conditionProblem(column, op, a, b);
      if (words) return { number: index + 1, at, words };
    }
  return null;
}
// An average can't be made from a total less that day.
export const leavesOutDay = (set) =>
  isTotal(set) &&
  rulesOf(set).some((rule) =>
    set.columns.some(
      ({ kind }, at) => kind === 'date' && conditionAt(rule, at).op === 'not',
    ),
  );
// Whether the rules can be worked out. A column without a name or a cell is no trouble.
export const isWorkable = (set) =>
  set.columns.length > 0 && set.rules.length > 0 && !conditionGap(set);
// The set without the rules that aren't finished. Those that stay keep their number.
export function finished(set) {
  const isDone = (rule) =>
    set.columns.every((column, at) => {
      const { op, a, b } = conditionAt(rule, at);
      return conditionProblem(column, op, a, b) === null;
    });
  const numbered = set.rules.map((rule, index) => ({
    ...rule,
    number: index + 1,
  }));
  return { ...set, rules: numbered.filter(isDone) };
}
export const numberOf = ({ rules }, index) => rules[index].number ?? index + 1;

// What an answer is: 0.10 is a number, Q1 a cell, and 007 and the rest are texts.
export function readAnswer(text) {
  if (isNumber(text) && !/^-?0\d/.test(text.trim())) return 'number';
  return readCell(text) ? 'cell' : 'text';
}
// The kind after a change of the text. One that the visitor chose stays.
export const kindAfter = (before, kind, text) =>
  !isFilled(before) || kind === 'empty' || kind === readAnswer(before)
    ? readAnswer(text)
    : kind;

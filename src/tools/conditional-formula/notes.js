// What the visitor should know about the formula, one line each: [{ words, isWrong }]. R9 to
// R13 in specs/conditional-formula.md. Tried in Excel on 30 December 2026.
import { isFilled } from '../../lib/sheet/work.js';
import { digitsOf, isDate, OPS } from './conditions.js';
import { emptyGets, uncoveredCount, textGets } from './cover.js';
import {
  asCell,
  CALCULATION,
  conditionAt,
  isTotal,
  leavesOutDay,
  otherwiseOf,
  rateOf,
  readCell,
  readRange,
  rulesOf,
  hasAnswer,
} from './parts.js';
import { asNumber, readsAs } from './readsAs.js';
import { answerFor, fits } from './result.js';

const SIZES = ['is', 'under', 'most', 'over', 'least', 'between'];
const MANY = 7;

// Every condition that asks something: { column, op, a, b }.
const conditionsOf = (set) =>
  rulesOf(set).flatMap((rule) =>
    set.columns
      .map((column, at) => ({ column, ...conditionAt(rule, at) }))
      .filter(({ op }) => op !== 'any'),
  );
export const inWords = ({ column, op, a, b }) =>
  [
    // One that is left from another kind of column.
    OPS[op][column.kind] ?? OPS[op].number,
    ['any', 'blank', 'filled'].includes(op) ? '' : a.trim(),
    op === 'between' ? `and ${b.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' ');

// Whether SUMIFS and the others read this text as something else.
function readAs(text, op) {
  const own = text.trim();
  const kind = readsAs(own);
  if (!kind)
    return readsAs(own, { isDayFirst: true })
      ? `A sheet that writes the day first reads "${own}" as a date, and then it isn't only the text that ${op === 'not' ? 'is left out' : 'counts'}.`
      : null;
  if (kind === 'an error')
    return op === 'not'
      ? `"is not ${own}" only leaves out cells with that error, and not the text.`
      : `"${own}" counts the cells with that error, and not the text.`;
  if (op === 'not')
    return `"is not ${own}" only leaves out a real ${/^[tf]/i.test(own) ? own.toUpperCase() : 'number or date'}. A cell with ${own} as a text still counts.`;
  if (/^(true|false)$/i.test(own))
    return `"${own}" only counts a real ${own.toUpperCase()}, and not a text.`;
  if (asNumber(own) === null)
    return `"${own}" can also count ${kind}, because a sheet can read it as one.`;
  return own.replace(/\D/g, '').length > 15
    ? `"${own}" is a long code. In a total, a sheet reads it as a number and only looks at the first 15 digits.`
    : `"${own}" is read as a number in a total, so it also counts ${digitsOf(Number(own))}, as a number or written in another way.`;
}

function totalNotes(set) {
  const all = conditionsOf(set);
  const size = all.find(
    (one) =>
      one.column.kind !== 'text' &&
      SIZES.includes(one.op) &&
      fits(one.column.kind, one, null),
  );
  const empty = emptyGets(set);
  return [
    set.total === 'average' &&
      'It gives #DIV/0! when no row fits, or when the rows that fit have no number.',
    size &&
      `An empty cell never fits "${inWords(size)}" in a total. In IF it does.`,
    empty &&
      `${empty.words} Do you want those? If not, add a column with "is filled in".`,
    all.some(({ op }) => op === 'filled') &&
      'A formula that gives "" counts as filled in here. In IF it is empty.',
    ...all
      .filter(
        ({ column, op }) =>
          column.kind === 'text' && ['is', 'not'].includes(op),
      )
      .map(({ a, op }) => readAs(a, op)),
    ...all
      .filter(({ column, op }) => column.kind === 'number' && op === 'not')
      .map(({ a }) => `A cell with ${a.trim()} as a text counts too.`),
    set.total === 'sum' &&
      leavesOutDay(set) &&
      'An error in the column that is added up shows as the answer, also on a day that is left out.',
    wholeColumn(set, all),
    shifted(set),
  ];
}
// A:A has the heading and a million empty cells too.
function wholeColumn(set, all) {
  const whole = set.columns
    .map(({ cell }) => cell.trim())
    .find((cell) => readRange(cell)?.isWhole);
  if (!whole) return null;
  // Every condition has to fit, and a heading isn't over 5.
  const fitAll = (...ops) => all.every(({ op }) => ops.includes(op));
  const extra = [
    fitAll('filled', 'not') && 'the heading',
    fitAll('blank', 'not') && 'the empty cells under your rows',
  ].filter(Boolean);
  return set.total === 'count' && extra.length > 0
    ? `${whole} is the whole column, so ${extra.join(' and ')} can count too. Write where your rows are, such as A2:A500.`
    : null;
}
function shifted(set) {
  const all = [
    ...set.columns.map(({ cell }) => cell),
    ...(set.total === 'count' ? [] : [set.add]),
  ].map((cell) => ({ cell: cell.trim(), range: readRange(cell) }));
  const [first, ...others] = all.filter(({ range }) => range);
  // A500:A2 is the same as A2:A500.
  const top = ({ range }) => Math.min(range.first.row, range.last.row);
  const other = others.find((one) => top(one) !== top(first));
  return other
    ? `${first.cell} and ${other.cell} start in different rows, so a row goes with a value from another row. Is that what you want?`
    : null;
}
function labelNotes(set) {
  const cells = [...set.rules, otherwiseOf(set)]
    .filter((one) => one?.answerKind === 'cell' && readCell(one.answer))
    .map(({ answer }) => asCell(answer));
  const [cell] = cells;
  const calculation = [...set.rules, otherwiseOf(set)].find(
    (one) =>
      one?.answerKind === 'text' &&
      (/^\s*=./.test(one.answer) || CALCULATION.test(one.answer)),
  );
  const rate = [...set.rules, otherwiseOf(set)].find(
    (one) =>
      one?.answerKind === 'text' &&
      /^\s*-?\d+(\.\d+)?\s*%\s*$/.test(one.answer),
  );
  const isFixed = ({ cell: own }) => /\$\d+$/.test(own.trim());
  const fixed = set.columns.find(isFixed);
  const number = conditionsOf(set).find(
    ({ column, op, a }) =>
      column.kind === 'text' &&
      ['is', 'not'].includes(op) &&
      asNumber(a) !== null,
  );
  return [
    cell && set.program === 'excel' && `When ${cell} is empty, Excel shows 0.`,
    calculation &&
      `"${calculation.answer.trim()}" comes out as these words, because nothing in an answer is calculated.`,
    rate &&
      `"${rate.answer.trim()}" is a text here, so a sheet can't always calculate with it. For a number, choose "a number" and write it as ${rateOf(rate.answer)}.`,
    fixed &&
      `${fixed.cell.trim()} stays the same when you copy the formula, so every row ${set.columns.every(isFixed) ? 'gets the same answer' : 'looks at that one cell'}. Take out the $ in front of the row ${set.columns.every(isFixed) ? 'to copy it down' : 'if each row has its own'}.`,
    number &&
      `"${number.a.trim()}" is a text here. A cell with the number ${digitsOf(Number(number.a))} is something else.`,
    set.columns.length === 1 &&
      set.columns[0].kind === 'number' &&
      set.rules.length > MANY &&
      'With this many limits, a small table with steps is easier to change. The lookup builder makes that formula.',
  ];
}
export function notesFor(set) {
  const hasDate = conditionsOf(set).some(
    ({ column, a }) => column.kind === 'date' && isDate(a),
  );
  const own = isTotal(set) ? totalNotes(set) : labelNotes(set);
  const isLeft = !isTotal(set) && !otherwiseOf(set) && uncoveredCount(set) > 0;
  return [
    ...(isLeft
      ? [
          {
            words: 'What no rule covers gives #N/A in IFS, and FALSE in IF.',
            isWrong: true,
          },
        ]
      : []),
    ...[
      hasDate &&
        'A date takes the whole day, so a cell with a date and a time counts for that day too.',
      ...own,
    ]
      .filter(Boolean)
      .map((words) => ({ words })),
  ];
}

const KINDS = {
  number: 'Every number',
  date: 'Every date',
  text: 'Every text',
};
export const sayGives = (gives) => {
  if (gives?.error) return gives.error;
  if (gives?.isOpen) return 'nothing yet';
  if (gives?.cell) return `what is in ${gives.cell}`;
  return typeof gives === 'string' ? `"${gives}"` : digitsOf(gives);
};
// The same for a text among the numbers, when there are more columns.
function textLine(set) {
  const found = textGets(set);
  if (!found) return null;
  const { kind, name } = set.columns[found.at];
  const text = `A text in ${isFilled(name) ? `"${name.trim()}"` : `a column of ${kind}s`}`;
  const otherwise = otherwiseOf(set);
  if (!found.rule && !otherwise)
    return `${text} can fit no rule, and then it gets #N/A.`;
  const { answer, answerKind } = found.rule ?? otherwise;
  if (!hasAnswer({ answer, answerKind })) return null;
  const gets =
    answerKind === 'cell'
      ? `what is in ${asCell(answer)}`
      : answerKind === 'text'
        ? `"${answer}"`
        : answer.trim();
  return `${text} can get ${gets}${found.rule ? `, because it counts as larger than every ${kind}` : ''}.`;
}
// The line under "Not covered" when nothing is left.
export function coveredWords(set) {
  const otherwise = otherwiseOf(set);
  if (otherwise && uncoveredCount(set) > 0) {
    const { answer, answerKind } = otherwise;
    return `Every other row gets ${answerKind === 'cell' ? `what is in ${asCell(answer)}` : answerKind === 'text' ? `"${answer}"` : answer.trim()}.`;
  }
  if (set.columns.length > 1)
    return ['Every combination gets an answer.', textLine(set)]
      .filter(Boolean)
      .join(' ');
  const [{ kind }] = set.columns;
  const line = `${KINDS[kind]}, and an empty cell, gets an answer.`;
  if (kind === 'text') return line;
  const { rule, gives } = answerFor(set, ['n/a']);
  const isSize =
    rule === 'otherwise' ||
    (rule !== null &&
      !['filled', 'any'].includes(conditionAt(set.rules[rule - 1], 0).op));
  if (gives?.isOpen)
    return `${line} A text fits rule ${rule}, which has no answer yet.`;
  return `${line} ${
    rule === null
      ? 'A text fits no rule, so it gets #N/A.'
      : `A text gets ${sayGives(gives)}${isSize ? `, because it counts as larger than every ${kind}` : ''}.`
  }`;
}
export const isKept = ({ keep }) => isFilled(keep);

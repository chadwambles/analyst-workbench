// What the visitor should know about the formula, one line each: [{ words, isWrong }]. R9 to
// R13 in specs/conditional-formula.md. Tried in Excel on 30 December 2026.
import { isFilled } from '../../lib/sheet/work.js';
import { isDate, OPS } from './conditions.js';
import { emptyGets, uncoveredCount } from './cover.js';
import {
  conditionAt,
  isTotal,
  otherwiseOf,
  readCell,
  rulesOf,
} from './parts.js';
import { answerFor, asNumber, fits } from './result.js';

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
    OPS[op][column.kind],
    ['any', 'blank', 'filled'].includes(op) ? '' : a.trim(),
    op === 'between' ? `and ${b.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' ');

// Whether SUMIFS and the others read this text as something else.
function readAs(text, op) {
  const own = text.trim();
  const isOther =
    /^(true|false)$/i.test(own) ||
    /^\d+[/-]\d+([/-]\d+)?$/.test(own) ||
    asNumber(own) !== null;
  if (!isOther) return null;
  if (op === 'not')
    return `"is not ${own}" only leaves out a real ${/^[tf]/i.test(own) ? own.toUpperCase() : 'number or date'}. A cell with ${own} as a text still counts.`;
  if (/^(true|false)$/i.test(own))
    return `"${own}" only counts a real ${own.toUpperCase()}, and not a text.`;
  if (/^\d+[/-]\d+([/-]\d+)?$/.test(own))
    return `"${own}" can also count a date, because a sheet can read it as one.`;
  return own.replace(/\D/g, '').length > 15
    ? `"${own}" is a long code. In a total, a sheet reads it as a number and only looks at the first 15 digits.`
    : `"${own}" is read as a number in a total, so it also counts ${Number(own)}, as a number or written in another way.`;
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
  ];
}
function labelNotes(set) {
  const cells = [...set.rules, otherwiseOf(set)]
    .filter((one) => one?.answerKind === 'cell' && readCell(one.answer))
    .map(({ answer }) => answer.trim().toUpperCase());
  const [cell] = cells;
  const number = conditionsOf(set).find(
    ({ column, op, a }) =>
      column.kind === 'text' &&
      ['is', 'not'].includes(op) &&
      asNumber(a) !== null,
  );
  return [
    cell && set.program === 'excel' && `When ${cell} is empty, Excel shows 0.`,
    number &&
      `"${number.a.trim()}" is a text here. A cell with the number ${Number(number.a)} is something else.`,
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
  if (gives?.cell) return `what is in ${gives.cell}`;
  return typeof gives === 'string' ? `"${gives}"` : String(gives);
};
// The line under "Not covered" when nothing is left.
export function coveredWords(set) {
  const otherwise = otherwiseOf(set);
  if (otherwise && uncoveredCount(set) > 0) {
    const { answer, answerKind } = otherwise;
    return `Every other row gets ${answerKind === 'cell' ? `what is in ${answer.trim().toUpperCase()}` : answerKind === 'text' ? `"${answer}"` : answer.trim()}.`;
  }
  if (set.columns.length > 1) return 'Every combination gets an answer.';
  const [{ kind }] = set.columns;
  const line = `${KINDS[kind]}, and an empty cell, gets an answer.`;
  if (kind === 'text') return line;
  const { rule, gives } = answerFor(set, ['n/a']);
  return `${line} ${
    rule === null
      ? 'A text fits no rule, so it gets #N/A.'
      : `A text gets ${sayGives(gives)}, because it counts as larger than every ${kind}.`
  }`;
}
export const isKept = ({ keep }) => isFilled(keep);

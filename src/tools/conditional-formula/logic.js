// The rules from specs/conditional-formula.md. conditions.js knows the conditions, result.js
// what a row gets, cover.js what no rule covers, and formula.js makes the formulas.
// src/lib/sheet/ holds, saves, exports and imports the rule sets.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, isFull, newRow } from '../../lib/sheet/work.js';
import { isFor, KINDS, OPS, sayInRule, valuesOf } from './conditions.js';
import { emptyGets, never, uncovered, uncoveredCount } from './cover.js';
import { aboutAnswers, formatsFor } from './files.js';
import { formulasFor, oddRange, rangesProblem } from './formula.js';
import {
  answerProblem,
  columnGap,
  conditionAt,
  conditionGap,
  finished,
  isTotal,
  leavesOutDay,
  otherwiseOf,
  hasAnswer,
} from './parts.js';

export const STATUS = {
  columns: 'Name the columns',
  rule: 'Add a rule',
  condition: 'Finish every condition',
  answer: 'Fill in every answer',
  ranges: 'Fix the ranges',
  never: 'Fix a rule that never counts',
  otherwise: 'Say what happens otherwise',
  empty: 'Say what an empty cell gets',
  ready: 'Ready',
};

const ANSWERS = { text: 'Text', number: 'Number', cell: 'Cell' };
const YES = { yes: 'Yes' };
const CONDITIONS = Object.fromEntries(
  Object.entries(OPS).map(([op, words]) => [op, words.number]),
);
const conditionParts = Object.fromEntries(
  [1, 2, 3].flatMap((nr) => [
    [`op${nr}`, { name: `condition ${nr}`, choices: CONDITIONS, start: 'any' }],
    [`a${nr}`, { name: `value ${nr}`, limit: 80 }],
    [`b${nr}`, { name: `second value ${nr}`, limit: 80 }],
  ]),
);
const shape = {
  key: 'sets',
  item: 'rule set',
  items: 'rule sets',
  untitled: 'Untitled rule set',
  column: 'name',
  main: 'rules',
  required: 'answer',
  hasNoRow: true,
  example: 'Size of an order',
  fields: {
    program: {
      name: 'for',
      choices: { excel: 'Excel', sheets: 'Google Sheets' },
      start: 'excel',
    },
    kind: {
      name: 'what',
      choices: {
        label: 'Give each row a label or a number',
        total: 'Add up or count the rows that fit',
      },
      start: 'label',
    },
    total: {
      name: 'total',
      choices: { sum: 'Add up', count: 'Count', average: 'Average' },
      start: 'sum',
    },
    add: { name: 'add up', limit: 80 },
    otherwise: { name: 'otherwise', limit: 120 },
    otherwiseKind: {
      name: 'otherwise is',
      choices: { empty: 'Empty', ...ANSWERS },
      start: 'empty',
    },
    keep: { name: "that's fine because", limit: 200 },
    copies: { name: 'copied', choices: YES },
    sameCell: { name: 'same cell', choices: YES },
    semicolon: { name: 'uses ;', choices: YES },
  },
  tables: {
    columns: {
      item: 'column',
      items: 'columns',
      limit: 3,
      parts: {
        name: { name: 'column', limit: 80 },
        kind: { name: 'kind', choices: KINDS, start: 'number' },
        cell: { name: 'cell', limit: 80 },
      },
    },
    rules: {
      item: 'rule',
      items: 'rules',
      limit: 20,
      parts: {
        ...conditionParts,
        answer: { name: 'answer', limit: 120 },
        answerKind: { name: 'answer is', choices: ANSWERS, start: 'text' },
      },
    },
  },
};

// A new rule set shows one empty column. It is saved once something is in it.
export const FIRST_COLUMN = newRow(shape, 'columns', 'columns-1');
export const columnsIn = ({ columns }) =>
  columns.length > 0 ? columns : [FIRST_COLUMN];
// How a new rule starts.
export const newRule = (set) => ({
  op1: columnsIn(set)[0].kind === 'text' ? 'is' : 'under',
});
// A deleted column takes its conditions along.
export function withoutColumn(set, id) {
  const gone = set.columns.findIndex((column) => column.id === id);
  const kept = [0, 1, 2].filter((at) => at !== gone);
  return {
    ...set,
    columns: set.columns.filter((column) => column.id !== id),
    rules: set.rules.map((rule) => {
      const next = { ...rule };
      for (const at of [0, 1, 2]) {
        const from = kept[at];
        const { op, a, b } =
          from === undefined
            ? { op: 'any', a: '', b: '' }
            : conditionAt(rule, from);
        Object.assign(next, {
          [`op${at + 1}`]: op,
          [`a${at + 1}`]: a,
          [`b${at + 1}`]: b,
        });
      }
      return next;
    }),
  };
}

// The range that differs from the others, or the numbers.
function rangePlace(set) {
  const odd = oddRange(set);
  return odd === -1
    ? { part: 'add' }
    : { row: set.columns[odd].id, part: 'cell' };
}
const isLabel = (set) => !isTotal(set);
const isEmptyOpen = (set) =>
  isLabel(set) && !isFilled(set.keep) && Boolean(emptyGets(set)?.isSize);
const toRule = (number) => `Go to rule ${number}`;
const COLUMN_ASK =
  'Which column do the rules look at, and in which cell is its first value?';
function askColumn(set) {
  const { index, part, words } = columnGap(set);
  if (words) return words;
  // Of one that has a name, only the cell is missing. The first one asks for both.
  if (part === 'name' || index === 0) return COLUMN_ASK;
  const name = set.columns[index].name.trim();
  return isTotal(set)
    ? `In which cells is "${name}", such as B2:B500?`
    : `In which cell is the first value of "${name}"?`;
}
const PLACES = ['first', 'second', 'third'];

function askCondition(set) {
  const { number, at, words } = conditionGap(set);
  const { op } = conditionAt(set.rules[number - 1], at);
  return isFor(set.columns[at].kind, op)
    ? sayInRule(number, words)
    : `"${OPS[op].number}" doesn't go with a text. Choose another condition in rule ${number}.`;
}
// The part of a condition to go to: { row, part }.
function placeOf(set) {
  const { number, at } = conditionGap(set);
  const rule = set.rules[number - 1];
  const column = set.columns[at];
  const { op, a } = conditionAt(rule, at);
  if (!isFor(column.kind, op)) return { row: rule.id, part: `op${at + 1}` };
  const isSecond =
    valuesOf(op) === 2 &&
    isFilled(a) &&
    conditionGap({
      columns: [column],
      rules: [{ op1: 'least', a1: a, b1: '' }],
    }) === null;
  return { row: rule.id, part: `${isSecond ? 'b' : 'a'}${at + 1}` };
}
const openAnswer = (set) =>
  isTotal(set) ? -1 : set.rules.findIndex((rule) => !hasAnswer(rule));
const dayLeftOut = (set) =>
  set.columns.findIndex(
    ({ kind }, at) =>
      kind === 'date' && conditionAt(set.rules[0], at).op === 'not',
  );

// What a wrong "Otherwise" says, or null.
export const otherwiseProblem = ({ otherwise, otherwiseKind }) =>
  isFilled(otherwise) && otherwiseKind !== 'empty'
    ? answerProblem(otherwise, otherwiseKind)
    : null;

// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.columns,
      when: (set) => columnGap(set) !== null,
      ask: askColumn,
      action: (set) => `Go to the ${PLACES[columnGap(set).index]} column`,
      goTo: (set) => {
        const { index, part } = columnGap(set);
        return { row: set.columns[index]?.id ?? FIRST_COLUMN.id, part };
      },
    },
    {
      status: STATUS.rule,
      when: ({ rules: all }) => all.length === 0,
      ask: 'What is the first rule?',
      action: 'Add a rule',
      goTo: (set) => ({ add: 'rules', parts: newRule(set) }),
    },
    {
      status: STATUS.condition,
      when: (set) => conditionGap(set) !== null,
      ask: askCondition,
      action: (set) => toRule(conditionGap(set).number),
      goTo: placeOf,
    },
    {
      status: STATUS.condition,
      when: (set) => set.total === 'average' && leavesOutDay(set),
      ask: `An average can't leave out one day. Use "before" or "after", or make a sum and a count.`,
      action: toRule(1),
      goTo: (set) => ({
        row: set.rules[0].id,
        part: `op${dayLeftOut(set) + 1}`,
      }),
    },
    {
      status: STATUS.answer,
      when: (set) => openAnswer(set) !== -1,
      ask: (set) => {
        const index = openAnswer(set);
        const { answer, answerKind } = set.rules[index];
        return isFilled(answer)
          ? answerProblem(answer, answerKind)
          : `What does a row get when it fits rule ${index + 1}?`;
      },
      action: (set) => toRule(openAnswer(set) + 1),
      goTo: (set) => ({ row: set.rules[openAnswer(set)].id, part: 'answer' }),
    },
    {
      status: STATUS.ranges,
      when: (set) => rangesProblem(set) !== null,
      ask: rangesProblem,
      action: 'Go to the ranges',
      goTo: rangePlace,
    },
    {
      status: STATUS.never,
      when: (set) => never(set).length > 0,
      ask: (set) => never(set)[0].words,
      action: (set) => toRule(never(set)[0].number),
      goTo: (set) => ({
        row: set.rules[never(set)[0].number - 1].id,
        part: 'place',
      }),
    },
    {
      status: STATUS.otherwise,
      when: (set) => isLabel(set) && otherwiseProblem(set) !== null,
      ask: otherwiseProblem,
      action: 'Go to "Otherwise"',
      goTo: { part: 'otherwise' },
    },
    {
      status: STATUS.otherwise,
      when: (set) => !otherwiseOf(set) && uncoveredCount(set) > 0,
      ask: (set) =>
        `No rule covers ${uncovered(set, 1)[0].words}. What should it get?`,
      action: 'Go to "Otherwise"',
      goTo: { part: 'otherwise' },
    },
    {
      status: STATUS.empty,
      when: (set) => isEmptyOpen(set) && isFull(sheet, set, 'rules'),
      ask: (set) => `${emptyGets(set).words} Say why it's fine.`,
      action: 'Go to "Empty cells"',
      goTo: { part: 'keep' },
    },
    {
      status: STATUS.empty,
      when: isEmptyOpen,
      ask: (set) =>
        `${emptyGets(set).words} Add a rule for empty cells, or say why it's fine.`,
      action: 'Go to "Empty cells"',
      goTo: { place: 'empty' },
    },
  ],
  { rowNames: {}, ready: STATUS.ready },
);
export const { nextStep } = rules;

// As on the page: the rules that are finished count.
function notCovered(set) {
  const done = finished({ ...set, columns: columnsIn(set) });
  return done.rules.length > 0 ? uncoveredCount(done) : 0;
}
// R4. With "Otherwise", nothing is left. A total has nothing to cover.
export function counts(set) {
  const own = countOf('rules', set.rules.length, 'rule');
  if (isTotal(set)) return [own];
  const left = otherwiseOf(set) ? 0 : notCovered(set);
  return [own, countOf('uncovered', left, 'not covered', 'not covered')];
}

export const sheet = {
  ...shape,
  ...formatsFor(shape),
  about: aboutAnswers,
  ready: STATUS.ready,
  status: rules.status,
  worked: {
    isOnlyInCsv: true,
    fields: {
      'not covered': (set) =>
        isTotal(set) || otherwiseOf(set) ? '' : String(notCovered(set)),
      formula: (set) => formulasFor(set)[0]?.formula ?? '',
    },
    steps: (set) =>
      formulasFor(set).map(({ name, formula }) => ({
        words: name,
        code: formula,
      })),
  },
};

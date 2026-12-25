// The rules from specs/decision-table.md. combinations.js has the ones about
// combinations. src/lib/sheet/ holds, saves, exports and imports the rules.
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import {
  ANSWER_LIMIT,
  combinationCount,
  combinationsOf,
  conditionProblem,
  conditionsOf,
  inWords,
  isInUse,
  NUMBERS,
  ROW_LIMIT,
  rowFor,
} from './combinations.js';

export const STATUS = {
  none: 'Add a condition',
  unfinished: 'Finish the conditions',
  twice: 'Say it once',
  tooMany: 'Split the rule',
  noRows: 'Add a row',
  wrong: 'Fix a row',
  noOutcome: 'Write every outcome',
  disagree: 'Rows disagree',
  open: 'Cover every combination',
  ready: 'Ready',
};

export const ANY = 'Any';

const addFor = (rule, answers) => ({
  message: `When ${inWords(rule, answers)}, what happens?`,
  action: 'Add this combination',
  goTo: { add: 'rows', parts: rowFor(rule, answers) },
});

// An answer that is not one of its condition: { index, number, message }.
function wrongAnswer(rule) {
  const conditions = conditionsOf(rule);
  for (const [index, row] of rule.rows.entries()) {
    for (const number of NUMBERS) {
      const own = row[`when${number}`];
      if (!isFilled(own)) continue;
      const condition = conditions.find((one) => one.number === number);
      const says = `Row ${index + 1} has "${own.trim()}"`;
      if (!condition) {
        return {
          index,
          number,
          message: `${says} for condition ${number}, which has no name or answers.`,
        };
      }
      if (!condition.answers.some((answer) => isSameText(answer, own))) {
        return {
          index,
          number,
          message: `${says}, which is not an answer of "${condition.name}" now.`,
        };
      }
    }
  }
  return null;
}

const goToRow = (rule, index, part) => ({
  action: `Go to row ${index + 1}`,
  goTo: { row: rule.rows[index].id, part },
});

// The numbers of the first two rows that differ.
function firstTwo(rule, { rows }) {
  const outcomeOf = (number) => rule.rows[number - 1].outcome;
  const [first] = rows;
  return [
    first,
    rows.find((number) => !isSameText(outcomeOf(number), outcomeOf(first))),
  ];
}

// The most important thing that is missing, or null: { status, message, action,
// goTo }.
function firstGap(rule) {
  const problem = conditionProblem(rule);
  if (problem) {
    const { status, number, message, part } = problem;
    return {
      status,
      message,
      action: part.startsWith('answers')
        ? 'Go to the answers'
        : `Go to condition ${number}`,
      goTo: { part },
    };
  }
  const combinations = combinationsOf(rule);
  if (rule.rows.length === 0) {
    return { status: STATUS.noRows, ...addFor(rule, combinations[0].answers) };
  }
  const wrong = wrongAnswer(rule);
  if (wrong) {
    return {
      status: STATUS.wrong,
      message: wrong.message,
      ...goToRow(rule, wrong.index, `when${wrong.number}`),
    };
  }
  const empty = rule.rows.findIndex(({ outcome }) => !isFilled(outcome));
  if (empty !== -1) {
    return {
      status: STATUS.noOutcome,
      message: `Row ${empty + 1} has no outcome. What happens then?`,
      ...goToRow(rule, empty, 'outcome'),
    };
  }
  const split = combinations.find(({ outcomes }) => outcomes.length > 1);
  if (split) {
    const [one, other] = firstTwo(rule, split);
    return {
      status: STATUS.disagree,
      message: `Rows ${one} and ${other} disagree when ${inWords(rule, split.answers)}. Which one is right?`,
      ...goToRow(rule, other - 1, 'outcome'),
    };
  }
  const open = combinations.find(({ rows }) => rows.length === 0);
  return open ? { status: STATUS.open, ...addFor(rule, open.answers) } : null;
}

// R1.
export const ruleStatus = (rule) => firstGap(rule)?.status ?? STATUS.ready;

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(rule) {
  const gap = firstGap(rule);
  if (!gap) return null;
  const { message, action, goTo } = gap;
  return { message, action, goTo };
}

// R4.
export function counts(rule) {
  const conditions = conditionsOf(rule);
  const first = {
    id: 'conditions',
    count: conditions.length,
    words: conditions.length === 1 ? 'condition' : 'conditions',
  };
  if (conditionProblem(rule)) return [first];
  const count = combinationCount(conditions);
  const all = combinationsOf(rule);
  return [
    first,
    {
      id: 'combinations',
      count,
      words: count === 1 ? 'combination' : 'combinations',
    },
    {
      id: 'missing',
      count: all.filter(({ rows }) => rows.length === 0).length,
      words: 'without an outcome',
    },
    {
      id: 'disagree',
      count: all.filter(({ outcomes }) => outcomes.length > 1).length,
      words: 'with two outcomes',
    },
  ];
}

// "Member is Yes, Order is Any".
const rowWords = (rule, row) =>
  inWords(
    rule,
    conditionsOf(rule).map(({ number }) => row[`when${number}`].trim() || ANY),
    ', ',
  );

// "Any" that was typed or pasted, unless that is an answer.
const isTypedAny = (rule, number, text) =>
  isSameText(text, ANY) &&
  !conditionsOf(rule)
    .find((one) => one.number === number)
    ?.answers.some((answer) => isSameText(answer, ANY));

const withoutAny = (rule) => ({
  ...rule,
  rows: rule.rows.map((row) => {
    const next = { ...row };
    for (const number of NUMBERS) {
      const part = `when${number}`;
      if (isTypedAny(rule, number, row[part])) next[part] = '';
    }
    return next;
  }),
});

const perNumber = (make) =>
  Object.fromEntries(NUMBERS.flatMap((number) => make(number)));

export const sheet = {
  key: 'rules',
  item: 'rule',
  items: 'rules',
  untitled: 'Untitled rule',
  column: 'rule',
  example: 'Shipping price',
  fields: perNumber((number) => [
    [`condition${number}`, { name: `condition ${number}`, limit: 60 }],
    [`answers${number}`, { name: `answers ${number}`, limit: 300 }],
  ]),
  tables: {
    rows: {
      item: 'row',
      items: 'rows',
      limit: ROW_LIMIT,
      parts: {
        outcome: { name: 'outcome', limit: 200 },
        ...perNumber((number) => [
          [`when${number}`, { name: `when ${number}`, limit: ANSWER_LIMIT }],
        ]),
      },
    },
  },
  worked: { rows: { rows: { 'in words': rowWords } } },
  partsToPaste: (rule) => {
    const shown = shownConditions(rule);
    const all = Object.keys(sheet.tables.rows.parts);
    return shown.length === 0
      ? all
      : ['outcome', ...shown.map(({ number }) => `when${number}`)];
  },
  // After an import or a paste.
  settle: withoutAny,
  ready: STATUS.ready,
  status: ruleStatus,
};

// Whether the fields of a condition show. Rule R7.
export const isConditionShown = (rule, number) =>
  number <= 2 || isInUse(rule, number) || isInUse(rule, number - 1);

// The conditions with a column in the table of rows: { number, name, answers }.
export const shownConditions = (rule) =>
  NUMBERS.filter(
    (number) =>
      isInUse(rule, number) ||
      rule.rows.some((row) => isFilled(row[`when${number}`])),
  ).map((number) => {
    const own = conditionsOf(rule).find((one) => one.number === number);
    return {
      number,
      name: own?.name || `Condition ${number}`,
      answers: own?.answers ?? [],
    };
  });

// Every combination of a rule's answers, and what its rows say about each. Rules
// R7 to R11 in specs/decision-table.md. It compares words, and works nothing out.
import { toMarkdownTable } from '../../lib/sheet/out.js';
import { isFilled, isSameText } from '../../lib/sheet/work.js';

export const NUMBERS = [1, 2, 3, 4];
export const ANSWER_LIMIT = 60;
const MOST_ANSWERS = 10;
export const MOST = 200;
export const ROW_LIMIT = 200;

// A comma can be part of an answer once there is a semicolon.
const answersIn = (text) =>
  text
    .split(text.includes(';') ? ';' : ',')
    .map((answer) => answer.trim())
    .filter(Boolean);

// Those in use: [{ number, name, answers }].
export const conditionsOf = (rule) =>
  NUMBERS.filter((number) => isInUse(rule, number)).map((number) => ({
    number,
    name: rule[`condition${number}`].trim(),
    answers: answersIn(rule[`answers${number}`]),
  }));

export const isInUse = (rule, number) =>
  isFilled(rule[`condition${number}`]) || isFilled(rule[`answers${number}`]);

export const combinationCount = (conditions) =>
  conditions.reduce((product, { answers }) => product * answers.length, 1);

// The first text that is the same as one before it, or undefined.
const twiceIn = (texts) =>
  texts.find((text, index) =>
    texts.slice(0, index).some((earlier) => isSameText(earlier, text)),
  );

function unfinished({ number, name, answers }) {
  const problem = (message, part = `answers${number}`) => ({ message, part });
  if (!name) {
    return problem(
      `Condition ${number} has no name. What does the outcome depend on?`,
      `condition${number}`,
    );
  }
  if (answers.length < 2) {
    return problem(`"${name}" needs at least two answers, such as Yes, No.`);
  }
  if (answers.length > MOST_ANSWERS) {
    return problem(
      `"${name}" has more than ${MOST_ANSWERS} answers. Which ones have the same outcome?`,
    );
  }
  if (answers.some(({ length }) => length > ANSWER_LIMIT)) {
    return problem(
      `An answer of "${name}" is over ${ANSWER_LIMIT} characters. Can you say it shorter?`,
    );
  }
  return null;
}

function saidTwice({ number, name, answers }, before) {
  if (before.some((other) => isSameText(other.name, name))) {
    return {
      message: `Two conditions are called "${name}". What is the difference?`,
      part: `condition${number}`,
    };
  }
  const twice = twiceIn(answers);
  return twice === undefined
    ? null
    : {
        message: `"${name}" has the answer "${twice}" twice.`,
        part: `answers${number}`,
      };
}

// The first four statuses of R1: { status, number, message, part }, or null.
export function conditionProblem(rule) {
  const conditions = conditionsOf(rule);
  if (conditions.length === 0) {
    return {
      status: 'Add a condition',
      number: 1,
      message: 'What does the outcome depend on?',
      part: 'condition1',
    };
  }
  for (const [status, look] of [
    ['Finish the conditions', unfinished],
    ['Say it once', saidTwice],
  ]) {
    for (const [index, condition] of conditions.entries()) {
      const problem = look(condition, conditions.slice(0, index));
      if (problem) return { status, number: condition.number, ...problem };
    }
  }
  const count = combinationCount(conditions);
  if (count > MOST) {
    const [{ number }] = conditions;
    return {
      status: 'Split the rule',
      number,
      message: `There are ${count} combinations, and ${MOST} is the most. Which condition can have a rule of its own?`,
      part: `condition${number}`,
    };
  }
  return null;
}

const covers = (row, conditions, answers) =>
  conditions.every(({ number }, index) => {
    const own = row[`when${number}`];
    return !isFilled(own) || isSameText(own, answers[index]);
  });

const differentIn = (texts) =>
  texts.filter(
    (text, index) =>
      texts.findIndex((other) => isSameText(other, text)) === index,
  );

// Each with its answers, the numbers of the rows with an outcome that cover it, and
// their different outcomes.
export function combinationsOf(rule) {
  if (conditionProblem(rule)) return [];
  const conditions = conditionsOf(rule);
  const all = conditions.reduce(
    (made, { answers }) =>
      made.flatMap((start) => answers.map((answer) => [...start, answer])),
    [[]],
  );
  const decided = rule.rows
    .map((row, index) => ({ ...row, number: index + 1 }))
    .filter(({ outcome }) => isFilled(outcome));
  return all.map((answers) => {
    const rows = decided.filter((row) => covers(row, conditions, answers));
    return {
      answers,
      rows: rows.map(({ number }) => number),
      outcomes: differentIn(rows.map(({ outcome }) => outcome.trim())),
    };
  });
}

// "Member is Yes and Order is Under 50".
export const inWords = (rule, answers, between = ' and ') =>
  conditionsOf(rule)
    .map(({ name }, index) => `${name} is ${answers[index]}`)
    .join(between);

// The answers of a new row for a combination.
export function rowFor(rule, answers) {
  const row = Object.fromEntries(
    NUMBERS.map((number) => [`when${number}`, '']),
  );
  for (const [index, { number }] of conditionsOf(rule).entries()) {
    row[`when${number}`] = answers[index];
  }
  return row;
}

// The rows that "Add the missing ones" adds. One that waits for its outcome is
// there already. Never more than there is room for.
export function missingRows(rule) {
  const conditions = conditionsOf(rule);
  return combinationsOf(rule)
    .filter(
      ({ outcomes, answers }) =>
        outcomes.length === 0 &&
        !rule.rows.some((row) => covers(row, conditions, answers)),
    )
    .slice(0, Math.max(0, ROW_LIMIT - rule.rows.length))
    .map(({ answers }) => rowFor(rule, answers));
}

// What the table of combinations says under "Outcome".
export function outcomeWords({ outcomes }) {
  if (outcomes.length === 0) return 'No outcome yet';
  if (outcomes.length === 1) return outcomes[0];
  const quoted = outcomes.map((outcome) => `"${outcome}"`);
  const many = outcomes.length === 2 ? 'Two' : outcomes.length;
  return `${many} outcomes: ${quoted.slice(0, -1).join(', ')} and ${quoted.at(-1)}`;
}

export const columnNames = (rule) => [
  ...conditionsOf(rule).map(({ name }) => name),
  'Outcome',
  'Rows',
];

// What the table shows, and what "Copy table" copies.
export const tableRows = (rule) =>
  combinationsOf(rule).map((one) => [
    ...one.answers,
    outcomeWords(one),
    one.rows.join(', '),
  ]);

export const toTable = (rule) =>
  toMarkdownTable(columnNames(rule), tableRows(rule));

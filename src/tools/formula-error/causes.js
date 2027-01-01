// The likely causes of an error for one formula, the most likely first. The rules are R7 to
// R9 in specs/formula-error.md.
import { MOST, lookAt } from './parts.js';
import { ROWS, unclosed, COMES_FROM } from './rows.js';

const BOTH = ['excel', 'sheets'];
export const ERRORS = {
  na: { shown: '#N/A', words: "A value wasn't found", programs: BOTH },
  ref: {
    shown: '#REF!',
    words: "A cell or range isn't there any more",
    programs: BOTH,
  },
  value: {
    shown: '#VALUE!',
    words:
      'A part is of the wrong kind, such as a text where a number should be',
    programs: BOTH,
  },
  name: {
    shown: '#NAME?',
    words: "A name or function isn't known",
    programs: BOTH,
  },
  div0: {
    shown: '#DIV/0!',
    words: 'A number is divided by zero',
    programs: BOTH,
  },
  num: { shown: '#NUM!', words: "A number isn't possible", programs: BOTH },
  null: { shown: '#NULL!', words: "Two ranges don't cross", programs: BOTH },
  spill: {
    shown: '#SPILL!',
    words: 'There is no room for the answers',
    programs: ['excel'],
  },
  calc: {
    shown: '#CALC!',
    words:
      "Excel can't work this out, often because the answer is an empty list",
    programs: ['excel'],
  },
  error: {
    shown: '#ERROR!',
    words: "The formula can't be read",
    programs: ['sheets'],
  },
  hashes: {
    shown: '#####',
    words: 'The column is too narrow, or a date is negative',
    programs: BOTH,
  },
  circular: {
    shown:
      'A message about a circular reference, or a 0 where you expect a number',
    words: 'The formula uses its own cell',
    programs: BOTH,
  },
  text: {
    shown: 'The formula itself, as text',
    words: 'The cell shows =SUM(A1:A9) and no answer',
    programs: BOTH,
  },
};

const ELSEWHERE = {
  'sheets spill':
    "Google Sheets doesn't show #SPILL!. It shows #REF! when there is no room.",
  'sheets calc':
    "Google Sheets doesn't show #CALC!. A FILTER that finds nothing shows #N/A there.",
  'excel error':
    "Excel doesn't show #ERROR!. It shows a message when you press Enter, and keeps the formula open.",
};
export const aboutProgram = ({ program, error }) =>
  ELSEWHERE[`${program} ${error}`] ?? null;

const PASS_ON = ['na', 'ref', 'value', 'name', 'div0', 'num', 'null', 'calc'];

// The first question of a check, or its first sentence, for the bar at the bottom.
function questionIn(check) {
  const sentences = check.split(/(?<=[.?]) (?=[A-Z])/);
  return sentences.find((one) => one.endsWith('?')) ?? sentences[0];
}

// { id, name, ask, check, fix, parts, marks }. ask: the check in one short question. In
// these texts a formula to type is between backticks. There are up to three parts, and every place of them.
const tidyDots = (words) => words?.replace(/\.{4,}/g, '...');
function finished({ id, name }, { about, check, fix, ask }, facts) {
  const { formula, nodes } = facts;
  const places = about
    .filter(Boolean)
    .map(({ from, to }) => ({ from, to: Math.min(to, formula.length) }))
    .filter(({ from, to }) => from < to);
  const partOf = ({ from, to }) => formula.slice(from, to);
  const parts = [...new Set(places.map(partOf))].slice(0, MOST);
  const seen = new Set();
  const marks = [...places, ...nodes]
    .map(({ from, to }) => ({ from, to: Math.min(to, formula.length) }))
    .filter(({ from, to }) => {
      const key = `${from} ${to}`;
      if (seen.has(key) || !parts.includes(partOf({ from, to }))) return false;
      seen.add(key);
      return true;
    })
    .toSorted((one, two) => one.from - two.from);
  // A long part ends with dots of its own.
  const said = tidyDots(check);
  return {
    id,
    name,
    ask: tidyDots(ask ?? questionIn(said)),
    check: said,
    fix: tidyDots(fix),
    parts,
    marks,
  };
}

// Which program the causes are for, when it isn't the chosen one.
export const causesAreFor = ({ program, error }) => {
  const programs = ERRORS[error]?.programs ?? [program];
  return programs.includes(program) ? null : programs[0];
};

// An error that this program doesn't show keeps the causes of the one that does.
function listCauses({ program: chosen, error, formula, cell }) {
  const isEmpty = !formula.trim();
  if (!ERRORS[error] || (isEmpty && error !== 'hashes')) return [];
  const { programs } = ERRORS[error];
  const program = programs.includes(chosen) ? chosen : programs[0];
  const facts = lookAt(formula, program);
  const found = [];
  const add = (row, cause) => {
    if (cause) found.push(finished(row, cause, facts));
  };
  for (const row of ROWS) {
    if (row.error !== error) continue;
    if (row.program && row.program !== program) continue;
    add({ ...row, id: row.as ?? row.id }, row.find(facts, program, cell));
  }
  // R8: where it stops comes first. A curly quote says so by itself.
  const isFirst =
    error === 'text' || (error === 'name' && found[0]?.id !== 'curly');
  if (isFirst && facts.problem) {
    const row = ROWS.find(({ id }) => id === 'unclosed');
    found.unshift(finished(row, unclosed(facts.problem, formula), facts));
  }
  if (PASS_ON.includes(error)) {
    const cause = COMES_FROM.find(facts);
    if (cause) found.splice(1, 0, finished(COMES_FROM, cause, facts));
  }
  return found;
}

// The last answers. The screen asks for the same ones many times.
const last = new Map();
export function causesOf({ program, error, formula, cell = '' }) {
  const key = JSON.stringify([program, error, cell, formula]);
  if (!last.has(key)) {
    if (last.size >= 200) last.delete(last.keys().next().value);
    last.set(key, listCauses({ program, error, formula, cell }));
  }
  return last.get(key);
}

// The name of each cause, by its id, for the files.
export const CAUSES = Object.fromEntries(
  [...ROWS, COMES_FROM].map(({ id, as, name }) => [as ?? id, name]),
);

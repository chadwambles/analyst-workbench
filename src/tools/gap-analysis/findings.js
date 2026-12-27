// R8, R9 and R11 in specs/gap-analysis.md: what the words say.
import { isFilled } from '../../lib/sheet/work.js';
import { oneOf, tidy, whole } from '../../lib/words.js';

const SMALL = new Set(
  'a an the is are be will should must now today still then'.split(' '),
);

// A number with its minus and its point, a sign that changes the meaning, or a word.
const PIECES = /-?\d+(?:[.,]\d+)*|[<>=\u2264\u2265+#]|[\p{L}\p{N}]+/gu;

// The words that matter, or all of them when there are none.
function keyOf(text) {
  const words =
    tidy(text)
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .match(PIECES) ?? [];
  const own = words.filter((word) => !SMALL.has(word));
  return (own.length > 0 ? own : words).join(' ') || tidy(text);
}

export const sameText = (now, wanted) =>
  isFilled(now) && isFilled(wanted) && keyOf(now) === keyOf(wanted);

const list = (words) => oneOf(words.split(', '));
const START = new RegExp(
  `^[\\s"\u201c*-]*(?:(?:we|they|to|please|need to)\\s)*(${list(
    'buy, build, install, implement, introduce, develop, create, add, hire, replace, automate, set up, roll out, switch to, move to, upgrade, migrate',
  )})(?![\\p{L}\\p{N}-])`,
  'iu',
);
const NEED = whole(
  list(
    'need to buy, needs to buy, need to build, needs to build, should buy, should build',
  ),
);
const PRODUCT = list(
  'app, application, system, tool, software, platform, dashboard, database, portal, chatbot, AI, CRM, ERP, module, integration, API',
);
const NONE = list(
  "no, without, without a, without an, there is no, have no, has no, don't have a, don't have an, doesn't have a, doesn't have an, do not have a, do not have an, does not have a, does not have an, there isn't a, there isn't an, there is not a, there is not an, lack a, lacks a, lack of a, lack of an, missing, need, need a, need an, need new, need more, needs, needs a, needs an, needs new, needs more, should have a, should have an",
);
const MISSING = whole(
  `(?:${NONE})(?!\\sone\\b)(?:\\s(?!(?:from|in|into|on|at|for|to|of|with|by|between)\\b)[\\p{L}\\p{N}'-]+){0,2}?\\s(?:${PRODUCT})s?`,
);

// The words that make a gap only a solution, as they were typed, or ''.
export function solutionWords(gap) {
  const text = tidy(gap);
  return (
    text.match(START)?.[1] ??
    text.match(NEED)?.[0] ??
    text.match(MISSING)?.[0] ??
    ''
  );
}

// Each thing found in a part, in the order of R11: { kind, words }.
const allOf = ({ now, wanted, gap, plan }) =>
  plan === 'none'
    ? []
    : [
        { kind: 'same', words: sameText(now, wanted) ? 'same' : '' },
        { kind: 'solution', words: solutionWords(gap) },
      ].filter(({ words }) => words !== '');

const LINES = {
  same: () => '"Now" and "should" say the same. What\'s the difference?',
  solution: (words) =>
    `Sounds like a solution: "${words}". What goes wrong today without it?`,
};
const SHORT = {
  same: () => '"Now" and "should" say the same',
  solution: (words) => `Sounds like a solution: "${words}"`,
};

export const findingsOf = (part) =>
  allOf(part).map(({ kind, words }) => LINES[kind](words));

// For the exports.
export const foundWords = (part) =>
  allOf(part)
    .map(({ kind, words }) => SHORT[kind](words))
    .join('; ');

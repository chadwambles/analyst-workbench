// The rules from specs/prioritization-scorer.md. Nothing here changes the work
// it is given. Functions that edit return a new copy. values.js reads the
// scores, and scores.js works out the order.

import { cutText } from '../../lib/cutText.js';
import { divideEffort, labelOf, scoreProblems } from './scores.js';
import {
  CHOICES,
  isChoice,
  isFilled,
  METHODS,
  PART_WORDS,
  readNumber,
} from './values.js';

export const TITLE_LIMIT = 80;
export const REACH_UNIT_LIMIT = 60;
export const MUST_REASON_LIMIT = 240;
export const OPTION_LIMIT = 200;
export const UNTITLED = 'Untitled ranking';

// The most characters each field that is typed in takes.
export const LIMITS = { name: 120, reach: 20, effort: 20, work: 20, why: 240 };

// R1. In order. The first one that fits wins.
export const STATUS = {
  noOptions: 'No options yet',
  noName: 'Finish the options',
  onlyOne: 'Add another option',
  badNumber: 'Fix a number',
  noScore: 'Score every option',
  noReachUnit: 'Say what reach counts',
  noSmallest: 'Start each score at 1',
  allLeftOut: 'Everything is left out',
  tooManyMusts: 'Too many Musts',
  noReason: 'Score with no reason',
  ready: 'Ready',
};

// The whole tool's data: { rankings, selectedId }.
export const EMPTY = { rankings: [], selectedId: null };

// What an option with an empty name is called in a file or in Markdown. Import
// reads it as empty.
export const NO_NAME = '(no name yet)';

// What Excel would change, such as a name like mar2 or an effort of 1/2. A number
// that can be used stays a number.
const isUnusable = (part) => (text) => Boolean(readNumber(part, text)?.problem);
const AT_RISK = {
  ranking: true,
  'reach counts': true,
  option: (text) => text !== NO_NAME,
  'why more than 60%': true,
  why: true,
  reach: isUnusable('reach'),
  effort: isUnusable('effort'),
  'moscow effort': isUnusable('work'),
};

export const CSV_COLUMNS = [
  'ranking',
  'method',
  'reach counts',
  'option',
  'reach',
  'impact',
  'confidence',
  'effort',
  'value',
  'urgency',
  'risk',
  'job size',
  'group',
  'moscow effort',
  'why more than 60%',
  'why',
  'rank',
  'score',
  'missing',
  'ranking number',
].map((key) => ({ key, label: key, isReference: AT_RISK[key] }));

// R3. A new ranking uses the same method as the one that is open.
export const createRanking = (id, now, method = 'rice') => ({
  id,
  title: UNTITLED,
  method,
  reachUnit: '',
  mustReason: '',
  options: [],
  updatedAt: now,
});

const cutTitle = (text) => cutText(text.trim(), TITLE_LIMIT).trim();

// R2.
export const renameRanking = (ranking, text) => ({
  ...ranking,
  title: cutTitle(text) || UNTITLED,
});

// R3. The scores of the other methods stay.
export const changeMethod = (ranking, method) => ({ ...ranking, method });

export const changeReachUnit = (ranking, text) => ({
  ...ranking,
  reachUnit: text.slice(0, REACH_UNIT_LIMIT),
});

export const changeMustReason = (ranking, text) => ({
  ...ranking,
  mustReason: text.slice(0, MUST_REASON_LIMIT),
});

// R2. New rankings go on top and are selected.
export function addRanking(data, ranking) {
  return { rankings: [ranking, ...data.rankings], selectedId: ranking.id };
}

export function selectRanking(data, id) {
  return data.rankings.some((ranking) => ranking.id === id)
    ? { ...data, selectedId: id }
    : data;
}

// change takes the ranking and returns the new one.
export function updateRanking(data, id, change, now) {
  return {
    ...data,
    rankings: data.rankings.map((ranking) =>
      ranking.id === id ? { ...change(ranking), updatedAt: now } : ranking,
    ),
  };
}

// An option with anything not given left empty.
export const newOption = (id, parts = {}) => ({
  id,
  name: '',
  reach: '',
  impact: '',
  confidence: '',
  effort: '',
  value: '',
  urgency: '',
  risk: '',
  size: '',
  group: '',
  work: '',
  why: '',
  ...parts,
});

export const isFull = (ranking) => ranking.options.length >= OPTION_LIMIT;

// R9. An empty option at the end of the list.
export const addOption = (ranking, id) =>
  isFull(ranking)
    ? ranking
    : { ...ranking, options: [...ranking.options, newOption(id)] };

export const updateOption = (ranking, id, part, value) => ({
  ...ranking,
  options: ranking.options.map((option) =>
    option.id === id
      ? { ...option, [part]: value.slice(0, LIMITS[part]) }
      : option,
  ),
});

// The options with these ids, to see if they have changed.
export const pickOptions = (ranking, ids) =>
  ranking.options.filter(({ id }) => ids.includes(id));

export const deleteOptions = (ranking, ids) => ({
  ...ranking,
  options: ranking.options.filter(({ id }) => !ids.includes(id)),
});

// R12. New options go at the end, so the place is counted from the start.
export function restoreOption(ranking, { option, index }) {
  if (ranking.options.some(({ id }) => id === option.id)) return ranking;
  return {
    ...ranking,
    options: [
      ...ranking.options.slice(0, index),
      option,
      ...ranking.options.slice(index),
    ],
  };
}

const isMissing = ({ message }) => message === null;

// R1. The problems of the options, in the order of R1.
const OPTION_PROBLEMS = {
  noName: (option) => (isFilled(option.name) ? null : { part: 'name' }),
  badNumber: (option, method) =>
    scoreProblems(option, method).find((one) => !isMissing(one)) ?? null,
  noScore: (option, method) =>
    scoreProblems(option, method).find(isMissing) ?? null,
  noReason: (option) => (isFilled(option.why) ? null : { part: 'why' }),
};

// R5. The first score that nothing in the list has a 1 for.
const withoutSmallest = ({ options }) =>
  METHODS.wsjf.parts.find((part) =>
    options.every((option) => option[part] !== '1'),
  );

export const hasTooManyMusts = ({ method, options }) =>
  method === 'moscow' && Boolean(divideEffort(options)?.isOver);

// R1. The problems of the ranking as a whole.
const RANKING_PROBLEMS = {
  onlyOne: ({ options }) => options.length === 1,
  noReachUnit: ({ method, reachUnit }) =>
    method === 'rice' && !isFilled(reachUnit),
  noSmallest: (ranking) =>
    ranking.method === 'wsjf' &&
    ranking.options.length > 0 &&
    Boolean(withoutSmallest(ranking)),
  allLeftOut: ({ method, options }) =>
    method === 'moscow' &&
    options.length > 0 &&
    options.every(({ group }) => group === 'wont'),
  tooManyMusts: (ranking) =>
    hasTooManyMusts(ranking) && !isFilled(ranking.mustReason),
};

// R1 and R10. The first thing missing, as { problem, index, part, message }, or
// null. index is the option that has it, if it is about one.
export function firstProblem(ranking) {
  const { options, method } = ranking;
  if (options.length === 0) return { problem: 'noOptions' };
  for (const problem of Object.keys(STATUS)) {
    if (RANKING_PROBLEMS[problem]?.(ranking)) return { problem };
    const find = OPTION_PROBLEMS[problem];
    if (!find) continue;
    for (const [index, option] of options.entries()) {
      const found = find(option, method);
      if (found) return { problem, index, ...found };
    }
  }
  return null;
}

// R1.
export const rankingStatus = (ranking) =>
  STATUS[firstProblem(ranking)?.problem ?? 'ready'];

// Everything missing, in words, for the CSV: { whole, options }, where options
// has a list of words for each option.
export function listProblems(ranking) {
  const { options, method } = ranking;
  const names = Object.keys(STATUS);
  return {
    whole: [
      options.length === 0 && STATUS.noOptions,
      ...names.map(
        (problem) => RANKING_PROBLEMS[problem]?.(ranking) && STATUS[problem],
      ),
    ].filter(Boolean),
    options: options.map((option) => [
      ...(isFilled(option.name) ? [] : ['No name']),
      ...scoreProblems(option, method).map(({ part, message }) =>
        message ? message : `No ${PART_WORDS[part]}`,
      ),
      ...(isFilled(option.why) ? [] : ['No reason']),
    ]),
  };
}

const SMALLEST = {
  value: 'Which option is worth the least?',
  urgency: 'Which option can wait longest?',
  risk: 'Which option changes the least about your risks?',
  size: 'Which option is the smallest?',
};

const lowerFirst = (text) => text[0].toLowerCase() + text.slice(1);
const shorten = (name) => (name.length > 40 ? `${cutText(name, 40)}...` : name);

// R10. What the callout says, or null when the ranking is ready. fieldId is
// where to go. Without one, the button adds an option.
export function nextStep(ranking) {
  const first = firstProblem(ranking);
  if (!first) return null;
  const { problem, index, part, message } = first;
  const { options } = ranking;
  const label = index === undefined ? '' : labelOf(options[index], index);
  const goTo = (action, fieldId, words) => ({
    message: words,
    action,
    fieldId,
  });
  const toOption = (words) =>
    goTo(`Go to ${shorten(label)}`, `${options[index].id}-${part}`, words);
  switch (problem) {
    case 'noOptions':
      return {
        message: 'What are you choosing between?',
        action: 'Add an option',
      };
    case 'onlyOne':
      return {
        message: 'One option is not a choice yet. What else could you do?',
        action: 'Add an option',
      };
    case 'noName':
      return {
        ...toOption(`${label} has no name yet.`),
        action: `Go to ${lowerFirst(label)}`,
      };
    case 'badNumber':
      return {
        ...toOption(`${label}: ${lowerFirst(message)}`),
        action: 'Go to the number',
      };
    case 'noScore':
      return toOption(`${label} has no ${PART_WORDS[part]} yet.`);
    case 'noReachUnit':
      return goTo(
        'Go to reach',
        `${ranking.id}-reachUnit`,
        'What does reach count, and over how long?',
      );
    case 'noSmallest': {
      const score = withoutSmallest(ranking);
      return goTo(
        `Go to ${PART_WORDS[score]}`,
        `${options[0].id}-${score}`,
        `Nothing has a 1 for ${PART_WORDS[score]}. ${SMALLEST[score]}`,
      );
    }
    case 'allLeftOut':
      return goTo(
        'Go to the first option',
        `${options[0].id}-group`,
        'Every option is left out this time. Which one will you do?',
      );
    case 'tooManyMusts':
      return goTo(
        'Go to the reason',
        `${ranking.id}-mustReason`,
        `The Musts take ${divideEffort(options).shares.must}% of the effort. If time runs short, which could you do without? If none, say why.`,
      );
    default:
      return toOption(`Why does ${label} get these scores?`);
  }
}

// R11. An option with two problems is one gap.
export function countLabels(ranking) {
  const { options, method } = ranking;
  const isScored = (option) => scoreProblems(option, method).length === 0;
  const hasGap = (option) =>
    Object.values(OPTION_PROBLEMS).some((find) => find(option, method));
  const gaps =
    options.filter(hasGap).length +
    Object.values(RANKING_PROBLEMS).filter((applies) => applies(ranking))
      .length;
  const count = (id, number, one, many) => ({
    id,
    count: number,
    words: number === 1 ? one : many,
  });
  return [
    count('options', options.length, 'option', 'options'),
    count('scored', options.filter(isScored).length, 'scored', 'scored'),
    count('gaps', gaps, 'gap', 'gaps'),
  ];
}

// makeId gives a new id each time it is called.
const withNewIds = (ranking, makeId, now) => ({
  ...ranking,
  id: makeId(),
  options: ranking.options.map((option) => ({ ...option, id: makeId() })),
  updatedAt: now,
});

// R2.
export const copyRanking = (ranking, makeId, now) => ({
  ...withNewIds(ranking, makeId, now),
  title: cutTitle(`Copy of ${ranking.title}`),
});

// R15. At the end, in the order of the file. The first one opens.
export function addImported(data, imported, makeId, now) {
  const rankings = imported.map((ranking) => withNewIds(ranking, makeId, now));
  return {
    rankings: [...data.rankings, ...rankings],
    selectedId: rankings[0].id,
  };
}

// Takes an import back out. before is the work from before it, and ids are the
// rankings it added.
export function undoImport(data, before, ids) {
  const rankings = data.rankings.filter(({ id }) => !ids.includes(id));
  if (!ids.includes(data.selectedId)) return { ...data, rankings };
  const last = rankings.find(({ id }) => id === before.selectedId);
  return { rankings, selectedId: (last ?? rankings[0])?.id ?? null };
}

// The next ranking down is selected, or the one above if it was the last.
export function deleteRanking(data, id) {
  const index = data.rankings.findIndex((ranking) => ranking.id === id);
  if (index === -1) return data;
  const rankings = data.rankings.filter((ranking) => ranking.id !== id);
  const neighbor = rankings[Math.min(index, rankings.length - 1)];
  return { rankings, selectedId: neighbor?.id ?? null };
}

// R12. before is the work just before the ranking was deleted. New rankings go on
// top, so the place is counted from the end.
export function restoreRanking(data, before, id) {
  if (data.rankings.some((ranking) => ranking.id === id)) return data;
  const index = before.rankings.findIndex((ranking) => ranking.id === id);
  const below = before.rankings.length - 1 - index;
  const place = Math.max(0, data.rankings.length - below);
  return {
    rankings: [
      ...data.rankings.slice(0, place),
      before.rankings[index],
      ...data.rankings.slice(place),
    ],
    selectedId: id,
  };
}

const allText = (item, keys) =>
  keys.every((key) => typeof item?.[key] === 'string');
const isUnique = (values) => new Set(values).size === values.length;

const isOption = (option) =>
  allText(option, Object.keys(newOption(''))) &&
  Object.keys(CHOICES).every((part) => isChoice(part, option[part]));

const isRanking = (ranking) =>
  allText(ranking, ['id', 'title', 'reachUnit', 'mustReason', 'updatedAt']) &&
  Object.hasOwn(METHODS, ranking.method) &&
  Array.isArray(ranking.options) &&
  ranking.options.every(isOption) &&
  isUnique(ranking.options.map(({ id }) => id));

// R13. Whether saved data has the shape in the spec.
export const isSavedWork = (data) =>
  Array.isArray(data?.rankings) &&
  data.rankings.every(isRanking) &&
  isUnique(data.rankings.map(({ id }) => id)) &&
  (data.selectedId === null || typeof data.selectedId === 'string');

// R13. Opening another ranking is not a change to the work.
export const isSameWork = (a, b) =>
  JSON.stringify(a.rankings) === JSON.stringify(b.rankings);

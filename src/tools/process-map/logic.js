// The rules from specs/process-map.md. Nothing here changes the work it is given.
// Functions that edit return a new copy. flow.js works out where the work goes.

import { cutText } from '../../lib/cutText.js';
import {
  countHandoffs,
  END,
  findEnding,
  isFilled,
  isQuestion,
  listLanes,
  listReached,
  NEXT,
  placeOf,
} from './flow.js';

export const TITLE_LIMIT = 80;
export const REASON_LIMIT = 240;
export const STEP_LIMIT = 60;
export const UNTITLED = 'Untitled map';

// The most characters each field that is typed in takes.
export const LIMITS = { name: 120, who: 60 };

export const PART_NAMES = { name: 'The step', who: '"Who does it"' };

// R1. In order. The first one that fits wins.
export const STATUS = {
  noSteps: 'No steps yet',
  noName: 'Finish the steps',
  onlyOne: 'Add another step',
  noWho: 'Say who does it',
  noNext: 'Say what comes next',
  badQuestion: 'Finish the questions',
  notConnected: 'Connect every step',
  noEnd: 'Give every path an end',
  noQuestion: 'Ask what can go wrong',
  ready: 'Ready',
};

// The whole tool's data: { maps, selectedId }.
export const EMPTY = { maps: [], selectedId: null };

// What a step with an empty name is called in a file or in Markdown. Import
// reads it as empty.
export const NO_NAME = '(no name yet)';
export const isNoName = (text) => text.trim().toLowerCase() === NO_NAME;

// The columns with text that Excel could change, such as a name like mar2.
const TYPED = {
  map: true,
  step: (text) => text !== NO_NAME,
  'who does it': true,
  'why nothing can go wrong': true,
};

export const CSV_COLUMNS = [
  'map',
  'step number',
  'step',
  'who does it',
  'next',
  'if no',
  'why nothing can go wrong',
  'missing',
  'map number',
].map((key) => ({ key, label: key, isReference: TYPED[key] }));

export const createMap = (id, now) => ({
  id,
  title: UNTITLED,
  noQuestionReason: '',
  steps: [],
  updatedAt: now,
});

const cutTitle = (text) => cutText(text.trim(), TITLE_LIMIT).trim();

// R2.
export const renameMap = (map, text) => ({
  ...map,
  title: cutTitle(text) || UNTITLED,
});

export const changeReason = (map, text) => ({
  ...map,
  noQuestionReason: text.slice(0, REASON_LIMIT),
});

// R2. New maps go on top and are selected.
export function addMap(data, map) {
  return { maps: [map, ...data.maps], selectedId: map.id };
}

export function selectMap(data, id) {
  return data.maps.some((map) => map.id === id)
    ? { ...data, selectedId: id }
    : data;
}

// change takes the map and returns the new one.
export function updateMap(data, id, change, now) {
  return {
    ...data,
    maps: data.maps.map((map) =>
      map.id === id ? { ...change(map), updatedAt: now } : map,
    ),
  };
}

// A step that goes to the next one, with anything else not given left empty.
export const newStep = (id, parts = {}) => ({
  id,
  name: '',
  who: '',
  next: NEXT,
  ifNo: '',
  ...parts,
});

export const isFull = (map) => map.steps.length >= STEP_LIMIT;

// R6. An empty step at the end of the list.
export const addStep = (map, id) =>
  isFull(map) ? map : { ...map, steps: [...map.steps, newStep(id)] };

export const updateStep = (map, id, part, value) => ({
  ...map,
  steps: map.steps.map((step) =>
    step.id === id ? { ...step, [part]: value.slice(0, LIMITS[part]) } : step,
  ),
});

// R3. place: the number the step gets, counted from 1.
export function moveStep(map, id, place) {
  const step = map.steps.find((one) => one.id === id);
  const others = map.steps.filter((one) => one !== step);
  return {
    ...map,
    steps: [...others.slice(0, place - 1), step, ...others.slice(place - 1)],
  };
}

// The arrows that were chosen to go to one of these steps from another one, as
// [{ id, part }].
export const arrowsTo = (map, ids) =>
  map.steps
    .filter(({ id }) => !ids.includes(id))
    .flatMap((step) =>
      ['next', 'ifNo']
        .filter((part) => ids.includes(step[part]))
        .map((part) => ({ id: step.id, part })),
    );

const setArrows = (steps, arrows, value) =>
  steps.map((step) => {
    const parts = arrows.filter(({ id }) => id === step.id);
    return parts.reduce((one, { part }) => ({ ...one, [part]: value }), step);
  });

// R9. The arrows that went to them are emptied.
export const deleteSteps = (map, ids) => ({
  ...map,
  steps: setArrows(
    map.steps.filter(({ id }) => !ids.includes(id)),
    arrowsTo(map, ids),
    '',
  ),
});

// R9. arrows: the ones that went to the step and have not been chosen again. New
// steps go at the end, so the place is counted from the start.
export function restoreStep(map, { step, index, arrows }) {
  if (map.steps.some(({ id }) => id === step.id)) return map;
  const isThere = (value) =>
    ['', NEXT, END].includes(value) || map.steps.some(({ id }) => id === value);
  const back = { ...step };
  for (const part of ['next', 'ifNo'])
    if (!isThere(step[part])) back[part] = '';
  const empty = arrows.filter(({ id, part }) =>
    map.steps.some((one) => one.id === id && one[part] === ''),
  );
  const steps = setArrows(map.steps, empty, step.id);
  return {
    ...map,
    steps: [...steps.slice(0, index), back, ...steps.slice(index)],
  };
}

// R1. What a step misses, as the part to change, or null.
const STEP_PROBLEMS = {
  noName: ({ name }) => (isFilled(name) ? null : 'name'),
  noWho: ({ who }) => (isFilled(who) ? null : 'who'),
  noNext: ({ next }) => (next ? null : 'next'),
  badQuestion: (step, steps, index) =>
    questionProblem(step, steps, index) ? 'ifNo' : null,
};

// R1. What is wrong with the "If no" of a step, or null.
function questionProblem(step, steps, index) {
  if (!isQuestion(step)) return step.ifNo ? 'notQuestion' : null;
  if (!step.ifNo) return 'noAnswer';
  const [yes, no] = ['next', 'ifNo'].map((part) => placeOf(steps, index, part));
  return yes === no ? 'same' : null;
}

const hasGap = (step, index, steps) =>
  Object.values(STEP_PROBLEMS).some((find) => find(step, steps, index));

// R8. Paths are only looked at once every step is complete.
const isComplete = ({ steps }) => steps.length > 1 && !steps.some(hasGap);

const findUnreached = (steps) => {
  const reached = listReached(steps);
  return steps.findIndex((_, index) => !reached.includes(index));
};

// R7. Of the steps that never get to the end, the one that is reached last.
// Ending there cuts nothing off.
const findEndless = (steps) => {
  const ending = findEnding(steps);
  return listReached(steps).findLast((index) => !ending.has(index)) ?? -1;
};

// R4. Whether to ask why nothing can go wrong.
export const asksForReason = (map) =>
  isComplete(map) &&
  findUnreached(map.steps) === -1 &&
  findEndless(map.steps) === -1 &&
  !map.steps.some(isQuestion);

// R1. The problems of the map as a whole.
const MAP_PROBLEMS = {
  onlyOne: ({ steps }) => steps.length === 1,
  notConnected: (map) => isComplete(map) && findUnreached(map.steps) !== -1,
  noEnd: (map) =>
    isComplete(map) && findEnding(map.steps).size < map.steps.length,
  noQuestion: (map) => asksForReason(map) && !isFilled(map.noQuestionReason),
};

// R1 and R7. The first thing missing, as { problem, index, part }, or null. index
// is the step it is about, if there is one.
export function firstProblem(map) {
  const { steps } = map;
  if (steps.length === 0) return { problem: 'noSteps' };
  for (const problem of Object.keys(STATUS)) {
    if (MAP_PROBLEMS[problem]?.(map)) {
      if (problem === 'notConnected') {
        return { problem, index: findUnreached(steps) };
      }
      if (problem === 'noEnd') return { problem, index: findEndless(steps) };
      return { problem };
    }
    const find = STEP_PROBLEMS[problem];
    if (!find) continue;
    const index = steps.findIndex((step, place) => find(step, steps, place));
    if (index !== -1) {
      return { problem, index, part: find(steps[index], steps, index) };
    }
  }
  return null;
}

// R1.
export const mapStatus = (map) => STATUS[firstProblem(map)?.problem ?? 'ready'];

const QUESTION_WORDS = {
  noAnswer: 'No "If no"',
  same: 'Both answers go to the same place',
  notQuestion: '"If no" without a question',
};

// Everything missing, in words, for the CSV: { whole, steps }, where steps has a
// list of words for each step.
export function listProblems(map) {
  const { steps } = map;
  const reached = listReached(steps);
  const ending = findEnding(steps);
  const looksAtPaths = isComplete(map);
  return {
    whole: [
      steps.length === 0 && STATUS.noSteps,
      ...['onlyOne', 'noQuestion'].map(
        (problem) => MAP_PROBLEMS[problem](map) && STATUS[problem],
      ),
    ].filter(Boolean),
    steps: steps.map((step, index) => {
      const { noName, noWho, noNext } = STEP_PROBLEMS;
      return [
        noName(step) && 'No name',
        noWho(step) && 'Nobody does it',
        noNext(step) && 'No next step',
        QUESTION_WORDS[questionProblem(step, steps, index)],
        looksAtPaths && !reached.includes(index) && 'Nothing leads here',
        looksAtPaths && !ending.has(index) && 'Never gets to the end',
      ].filter(Boolean);
    }),
  };
}

// R7. "step 3, Is it in stock?", in the middle of a sentence.
const nameStep = ({ name }, index) => `step ${index + 1}, ${name.trim()}`;

const askAboutNo = {
  noAnswer: (step) => `What happens after ${step}, if the answer is no?`,
  same: (step) =>
    `Both answers to ${step}, go to the same place. What is different if the answer is no?`,
  notQuestion: (step) =>
    `S${step.slice(1)}, has an "If no" but is not a question. End it with a question mark, or empty its "If no".`,
};

// R7. What the callout says, or null when the map is ready. fieldId is where to
// go. Without one, the button adds a step.
export function nextStep(map) {
  const first = firstProblem(map);
  if (!first) return null;
  const { problem, index } = first;
  const { steps } = map;
  const goTo = (place, part, message) => ({
    message,
    action: `Go to step ${place + 1}`,
    fieldId: `${steps[place].id}-${part}`,
  });
  switch (problem) {
    case 'noSteps':
      return { message: 'What happens first?', action: 'Add a step' };
    case 'onlyOne':
      return {
        message: 'One step is not a process yet. What happens after it?',
        action: 'Add a step',
      };
    case 'noQuestion':
      return {
        message:
          'Where can this go another way? Add a question, such as "Is the order complete?". If nothing can go wrong, say why.',
        action: 'Go to the reason',
        fieldId: `${map.id}-noQuestionReason`,
      };
    case 'noName':
      return goTo(index, 'name', `Step ${index + 1} has no name yet.`);
  }
  const step = steps[index];
  const name = nameStep(step, index);
  switch (problem) {
    case 'noWho':
      return goTo(index, 'who', `Who does ${endWith(name)}`);
    case 'noNext':
      return goTo(
        index,
        'next',
        isQuestion(step)
          ? `What happens after ${name}, if the answer is yes?`
          : `What comes after ${name}?`,
      );
    case 'badQuestion':
      return goTo(
        index,
        'ifNo',
        askAboutNo[questionProblem(step, steps, index)](name),
      );
    case 'notConnected':
      // The step above is connected and goes somewhere else.
      return goTo(
        index - 1,
        'next',
        `Nothing leads to ${name}. Which step goes there? It can also be the "If no" of a question further up.`,
      );
    default:
      return goTo(
        index,
        isQuestion(step) ? 'ifNo' : 'next',
        `After ${name}, the work goes around and never ends. Where does it stop?`,
      );
  }
}

// A question about a step whose name is a question has one question mark.
const endWith = (name) => (isQuestion({ name }) ? name : `${name}?`);

// R8. A step with two problems is one gap, and so are all the steps that nothing
// leads to.
export function countLabels(map) {
  const { steps } = map;
  const { lanes, hasNobody } = listLanes(steps);
  const gaps =
    steps.filter(hasGap).length +
    Object.values(MAP_PROBLEMS).filter((applies) => applies(map)).length;
  const count = (id, number, one, many) => ({
    id,
    count: number,
    words: number === 1 ? one : many,
  });
  return [
    count('steps', steps.length, 'step', 'steps'),
    count('lanes', lanes.length - (hasNobody ? 1 : 0), 'lane', 'lanes'),
    count('handoffs', countHandoffs(steps), 'handoff', 'handoffs'),
    count('gaps', gaps, 'gap', 'gaps'),
  ];
}

// makeId gives a new id each time it is called.
function withNewIds(map, makeId, now) {
  const id = makeId();
  const ids = new Map(map.steps.map((step) => [step.id, makeId()]));
  return {
    ...map,
    id,
    steps: map.steps.map((step) => ({
      ...step,
      id: ids.get(step.id),
      next: ids.get(step.next) ?? step.next,
      ifNo: ids.get(step.ifNo) ?? step.ifNo,
    })),
    updatedAt: now,
  };
}

// R2.
export const copyMap = (map, makeId, now) => ({
  ...withNewIds(map, makeId, now),
  title: cutTitle(`Copy of ${map.title}`),
});

// R12. At the end, in the order of the file. The first one opens.
export function addImported(data, imported, makeId, now) {
  const maps = imported.map((map) => withNewIds(map, makeId, now));
  return { maps: [...data.maps, ...maps], selectedId: maps[0].id };
}

// Takes an import back out. before is the work from before it, and ids are the
// maps it added.
export function undoImport(data, before, ids) {
  const maps = data.maps.filter(({ id }) => !ids.includes(id));
  if (!ids.includes(data.selectedId)) return { ...data, maps };
  const last = maps.find(({ id }) => id === before.selectedId);
  return { maps, selectedId: (last ?? maps[0])?.id ?? null };
}

// The next map down is selected, or the one above if it was the last.
export function deleteMap(data, id) {
  const index = data.maps.findIndex((map) => map.id === id);
  if (index === -1) return data;
  const maps = data.maps.filter((map) => map.id !== id);
  const neighbor = maps[Math.min(index, maps.length - 1)];
  return { maps, selectedId: neighbor?.id ?? null };
}

// R9. before is the work just before the map was deleted. New maps go on top, so
// the place is counted from the end.
export function restoreMap(data, before, id) {
  if (data.maps.some((map) => map.id === id)) return data;
  const index = before.maps.findIndex((map) => map.id === id);
  const below = before.maps.length - 1 - index;
  const place = Math.max(0, data.maps.length - below);
  return {
    maps: [
      ...data.maps.slice(0, place),
      before.maps[index],
      ...data.maps.slice(place),
    ],
    selectedId: id,
  };
}

const allText = (item, keys) =>
  keys.every((key) => typeof item?.[key] === 'string');
const isUnique = (values) => new Set(values).size === values.length;

function hasSteps({ steps }) {
  if (!Array.isArray(steps)) return false;
  if (!steps.every((step) => allText(step, Object.keys(newStep(''))))) {
    return false;
  }
  const ids = steps.map(({ id }) => id);
  const fixed = ['', NEXT, END];
  const isPlace = (value, id) =>
    fixed.includes(value) || (value !== id && ids.includes(value));
  return (
    isUnique(ids) &&
    !ids.some((id) => fixed.includes(id)) &&
    steps.every(({ id, next, ifNo }) => isPlace(next, id) && isPlace(ifNo, id))
  );
}

const isMap = (map) =>
  allText(map, ['id', 'title', 'noQuestionReason', 'updatedAt']) &&
  hasSteps(map);

// R10. Whether saved data has the shape in the spec.
export const isSavedWork = (data) =>
  Array.isArray(data?.maps) &&
  data.maps.every(isMap) &&
  isUnique(data.maps.map(({ id }) => id)) &&
  (data.selectedId === null || typeof data.selectedId === 'string');

// R10. Opening another map is not a change to the work.
export const isSameWork = (a, b) =>
  JSON.stringify(a.maps) === JSON.stringify(b.maps);

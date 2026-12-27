// The rules from specs/data-lineage.md. flow.js finds out what is behind what,
// diagram.js draws it, and behind.js writes it down. src/lib/sheet/ holds, saves,
// exports and imports.
import { countOf, earlierTwin, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { boxCount, MOST_BOXES } from './diagram.js';
import {
  flowOf,
  hasOwner,
  isKept,
  isReport,
  isUnknownSource,
  loopAt,
  neededByAll,
  openLoopAt,
} from './flow.js';

export const STATUS = {
  none: 'Add a step',
  noName: 'Name every step',
  twin: 'Rename a duplicate step',
  tooMany: 'Make it smaller',
  noKind: 'Say what each step is',
  noReport: 'Add a report',
  noFrom: 'Say where the numbers come from',
  missing: 'Add the missing step',
  unknown: 'Find the source',
  loop: 'Break the loop',
  noOwner: 'Say who owns it',
  noWay: "Say how it's updated",
  hand: 'Check what is done by hand',
  allNeedIt: 'Plan for the step every report needs',
  ready: 'Ready',
};
const MOST_NAME = 80;

const missingAt = (map, index) =>
  flowOf(map).missing.filter(({ step }) => step === index);
const isUnknownAt = (map, index) =>
  flowOf(map).unknown.includes(index) || isUnknownSource(map.steps[index]);

const spots = new WeakMap();

// The step that every report depends on and is flagged: { step, isOpen }, or null. When
// there are more, one reason is enough. But a reason for something else, such as an
// update by hand, says nothing about the others, so a step without that goes first.
// Around an open loop everything depends on everything, so then it isn't looked for.
// The steps of a map never change by themselves, so each list is looked at once.
function weakSpotOf(map) {
  if (!spots.has(map.steps)) spots.set(map.steps, findWeakSpot(map));
  return spots.get(map.steps);
}
function findWeakSpot(map) {
  const { steps } = map;
  const needed = neededByAll(map);
  if (needed.length === 0) return null;
  if (steps.some((_step, index) => openLoopAt(map, index))) return null;
  const isElse = (at) =>
    steps[at].way === 'hand' ||
    !hasOwner(steps[at]) ||
    isUnknownAt(map, at) ||
    missingAt(map, at).length > 0 ||
    loopAt(map, at) !== null;
  const plainOnes = needed.filter((at) => !isElse(at));
  const all = plainOnes.length > 0 ? plainOnes : needed;
  const kept = all.find((at) => isKept(steps[at]));
  return { step: kept ?? all[0], isOpen: kept === undefined };
}

// A gap about a row. ask gets its name in quotes, its number, the map and the row.
const inRow = (status, part, when, ask, more) => ({
  status,
  table: 'steps',
  when: (step, index, steps, map) => when(step, index, map),
  ask: (step, number, map) => ask(inQuotes(step.name), number, map, step),
  part,
  ...more,
});
// One that a reason closes.
const unlessKept = (status, part, when, ask, more) =>
  inRow(
    status,
    part,
    (step, index, map) => !isKept(step) && when(step, index, map),
    ask,
    more,
  );

// "All 3 reports depend on", or the others when the step is a report too.
function whoDepends(map, step) {
  const reports = map.steps.filter(isReport).length;
  if (isReport(step)) {
    return reports === 2
      ? 'The other report depends on'
      : `The other ${reports - 1} reports depend on`;
  }
  return reports === 2
    ? 'Both reports depend on'
    : `All ${reports} reports depend on`;
}

// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.none,
      when: ({ steps }) => steps.length === 0,
      ask: 'Which report do you want to trace? Add it first, then add what it gets its numbers from.',
      action: 'Add a step',
      goTo: 'steps',
    },
    inRow(
      STATUS.noName,
      'name',
      ({ name }) => !isFilled(name),
      (name, number) => `Step ${number} has no name. What do people call it?`,
    ),
    inRow(
      STATUS.twin,
      'name',
      (step, index, { steps }) => earlierTwin(steps, index, 'name') !== -1,
      (name, number, { steps }) => {
        const twin = earlierTwin(steps, number - 1, 'name');
        return `Step ${number} has the same name as step ${twin + 1}, ${inQuotes(steps[twin].name)}. Rename one of them, or delete it.`;
      },
    ),
    {
      status: STATUS.tooMany,
      when: (map) => boxCount(map) > MOST_BOXES,
      ask: (map) =>
        `This map has ${boxCount(map)} boxes. More than ${MOST_BOXES} is hard to read in one picture. Split it into smaller maps, such as one for each report.`,
      action: ({ steps }) =>
        `Go to step ${Math.min(steps.length, MOST_BOXES + 1)}`,
      goTo: ({ steps }) => ({
        row: (steps[MOST_BOXES] ?? steps.at(-1)).id,
        part: 'name',
      }),
    },
    inRow(
      STATUS.noKind,
      'kind',
      ({ kind }) => kind === '',
      (name) =>
        `Is ${name} where the numbers start, a report, or something in between?`,
    ),
    {
      status: STATUS.noReport,
      when: ({ steps }) => !steps.some(isReport),
      ask: 'Which report do these numbers end up in? If it\'s already in the table, choose "Report" under "What it is".',
      action: 'Add a report',
      goTo: { add: 'steps', parts: { kind: 'report' } },
    },
    inRow(
      STATUS.noFrom,
      'from',
      ({ kind }, index, map) =>
        ['step', 'report'].includes(kind) &&
        flowOf(map).sources[index].length === 0,
      (name) =>
        `What does ${name} get its numbers from? If nobody knows, write "Unknown".`,
    ),
    unlessKept(
      STATUS.missing,
      'from',
      (step, index, map) => missingAt(map, index).length > 0,
      (name, number, map) =>
        `${name} gets its numbers from ${inQuotes(missingAt(map, number - 1)[0].name)}, but that isn't in the table. Add it, or say why it's fine under "Keep it because".`,
      {
        // One that is too long for a name has to be changed first.
        action: (step, number, map) => {
          const [{ name }] = missingAt(map, number - 1);
          return name.length > MOST_NAME ? undefined : `Add ${inQuotes(name)}`;
        },
        goTo: (step, number, map) => {
          const [{ name }] = missingAt(map, number - 1);
          return name.length > MOST_NAME
            ? undefined
            : { add: 'steps', parts: { name } };
        },
      },
    ),
    unlessKept(
      STATUS.unknown,
      (step) => (isUnknownSource(step) ? 'name' : 'from'),
      (step, index, map) => isUnknownAt(map, index),
      (name, number, map, step) =>
        isUnknownSource(step)
          ? `Nobody can say what the source ${name} is. Who uses it, or who would notice if it were gone? If you can't find out, say why that's OK under "Keep it because".`
          : `Nobody can say where some of the numbers in ${name} come from. Who built it, or who would notice if it stopped? If you can't find out, say why that's OK under "Keep it because".`,
    ),
    inRow(
      STATUS.loop,
      'from',
      (step, index, map) => openLoopAt(map, index) !== null,
      (name, number, map) => {
        const [, next, third] = openLoopAt(map, number - 1);
        if (next === undefined) {
          return `${name} gets its numbers from itself. Take its own name out.`;
        }
        const other = inQuotes(map.steps[next].name);
        const start =
          third === undefined
            ? `${name} and ${other} get their numbers from each other.`
            : `${name} gets its numbers from itself, through ${other} and others.`;
        return `${start} Which one comes first? Take the other one out of its "Gets its numbers from", or say why the loop is fine under "Keep it because".`;
      },
    ),
    unlessKept(
      STATUS.noOwner,
      'who',
      (step) => !hasOwner(step),
      (name) => `Who do you call when ${name} is wrong?`,
    ),
    inRow(
      STATUS.noWay,
      'way',
      ({ way }) => way === '',
      (name) => `Does ${name} update by itself, or does someone do it by hand?`,
    ),
    unlessKept(
      STATUS.hand,
      'keep',
      ({ way }) => way === 'hand',
      (name) =>
        `Someone updates ${name} by hand. Who does it when they're on vacation, and who would notice a typo? Write the answer under "Keep it because", or find a way to automate it.`,
    ),
    inRow(
      STATUS.allNeedIt,
      'keep',
      (step, index, map) => {
        const spot = weakSpotOf(map);
        return spot?.isOpen === true && spot.step === index;
      },
      (name, number, map, step) =>
        `${whoDepends(map, step)} ${name}. What happens when it's down for a day? Write your plan under "Keep it because".`,
    ),
  ],
  { rowNames: { steps: 'step' }, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R12. What is wrong at a step: [{ id, line }]. With a reason too, because a reason
// closes it and doesn't take it away.
const FOUND = {
  missing: 'Missing step',
  unknown: 'Unknown source',
  loop: 'Loop',
  owner: 'No owner',
  hand: 'By hand',
  all: 'Every report depends on it',
};
export function findingsAt(map, index) {
  const step = map.steps[index];
  if (!isFilled(step.name)) return [];
  const isLoop = isKept(step) ? loopAt(map, index) : openLoopAt(map, index);
  return [
    ...missingAt(map, index).map(({ name }) => ({
      id: 'missing',
      line: `"${name}" isn't in the table.`,
    })),
    isUnknownAt(map, index) && {
      id: 'unknown',
      line: isUnknownSource(step)
        ? 'Nobody can say what this source is.'
        : 'Nobody can say where some of its numbers come from.',
    },
    isLoop && { id: 'loop', line: 'It gets its numbers from itself.' },
    step.kind !== '' &&
      !hasOwner(step) && { id: 'owner', line: 'Nobody owns it.' },
    step.way === 'hand' && { id: 'hand', line: 'Someone updates it by hand.' },
    weakSpotOf(map)?.step === index && {
      id: 'all',
      line: 'Every report depends on it.',
    },
  ].filter(Boolean);
}

// R4.
export const counts = (map) => [
  countOf('steps', map.steps.length, 'step'),
  countOf('reports', map.steps.filter(isReport).length, 'report'),
  countOf('toChange', rules.countOpen(map, 'steps'), 'to change', 'to change'),
];

export const sheet = {
  key: 'maps',
  item: 'map',
  items: 'maps',
  untitled: 'Untitled map',
  column: 'map',
  example: 'Monthly sales report',
  fields: {},
  tables: {
    steps: {
      item: 'step',
      items: 'steps',
      limit: 60,
      parts: {
        name: { name: 'name', limit: MOST_NAME },
        kind: {
          name: 'what it is',
          choices: { source: 'Source', step: 'In between', report: 'Report' },
          also: { step: 'step' },
        },
        from: { name: 'gets its numbers from', limit: 300 },
        does: { name: 'what happens here', limit: 200 },
        who: { name: 'who owns it', limit: 80 },
        way: {
          name: "how it's updated",
          choices: { auto: 'By itself', hand: 'By hand' },
          also: {
            auto: 'auto',
            automatic: 'auto',
            hand: 'hand',
            manual: 'hand',
          },
        },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: {
    rows: {
      steps: {
        found: (map, row) => {
          const ids = findingsAt(map, map.steps.indexOf(row));
          return [...new Set(ids.map(({ id }) => FOUND[id]))].join('; ');
        },
      },
    },
  },
  ready: STATUS.ready,
  status: rules.status,
};

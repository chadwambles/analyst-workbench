// R8 to R10 in specs/data-lineage.md: which step gets its numbers from which, what
// nobody can name, loops, and what every report depends on. Steps are meant by their
// place in the table.
import { isFilled, plain } from '../../lib/sheet/work.js';
import { onlyWords } from '../../lib/words.js';

const isNoSource = onlyWords([
  'unknown',
  'not known',
  'unknown source',
  'not sure',
  'no idea',
  "don't know",
  'nobody knows',
  'someone',
  'somewhere',
  'a file',
  'a spreadsheet',
  'an old file',
  'tbd',
  'n/a',
]);
const isUnknown = (text) =>
  /^\?+$/.test(text.trim()) || isNoSource(text.replace(/[\s.?!]+$/, ''));

const isNoOwner = onlyWords([
  'nobody',
  'no one',
  'none',
  'unknown',
  'not sure',
  'everyone',
  'tbd',
  'n/a',
  '?',
  '-',
]);
export const hasOwner = ({ who }) => isFilled(who) && !isNoOwner(who);

export const isKept = ({ keep }) => isFilled(keep);
export const isReport = ({ kind }) => kind === 'report';
export const isUnknownSource = ({ kind, name }) =>
  kind === 'source' && isFilled(name) && isUnknown(name);

// The parts between the commas. A name in the table can have commas of its own, so the
// longest one that fits is taken.
function split(from, places) {
  const pieces = from.split(/([,;])/); // The marks stay in between.
  const marksIn = (name) => name.split(/[,;]/).length - 1;
  const most = 2 * Math.max(0, ...[...places.keys()].map(marksIn));
  const parts = [];
  let at = 0;
  while (at < pieces.length) {
    let last = Math.min(at + most, pieces.length - 1);
    const text = () => pieces.slice(at, last + 1).join('');
    while (last > at && !places.has(plain(text()))) last -= 1;
    parts.push(text());
    at = last + 2;
  }
  return parts;
}

// The names under "Gets its numbers from", each once.
function namesIn(from, places) {
  const all = split(from, places);
  const names = new Map();
  for (const name of all.filter(isFilled)) {
    if (!names.has(plain(name))) names.set(plain(name), name.trim());
  }
  return [...names];
}

const flows = new WeakMap();

// {
//   sources: for each step, what it gets its numbers from, in the order it was typed:
//     { name, step } for one in the table, { name, isMissing } or { name, isUnknown }
//   links: [{ from, to }], missing: [{ step, name }], unknown: [step]
// }
// The steps of a map never change by themselves, so each list is read once.
export function flowOf({ steps }) {
  if (!flows.has(steps)) flows.set(steps, readFlow(steps));
  return flows.get(steps);
}

function readFlow(steps) {
  const places = new Map();
  steps.forEach(({ name }, index) => {
    if (isFilled(name) && !places.has(plain(name)))
      places.set(plain(name), index);
  });
  const sources = steps.map(({ from }) =>
    namesIn(from, places).map(([key, name]) => {
      if (places.has(key)) return { name, step: places.get(key) };
      return isUnknown(name)
        ? { name, isUnknown: true }
        : { name, isMissing: true };
    }),
  );
  const each = (pick) =>
    sources.flatMap((all, step) =>
      all.flatMap((source) => pick(source, step) ?? []),
    );
  return {
    sources,
    links: each((source, to) =>
      source.step === undefined ? null : { from: source.step, to },
    ),
    missing: each(({ name, isMissing }, step) =>
      isMissing ? { step, name } : null,
    ),
    unknown: [
      ...new Set(each((source, step) => (source.isUnknown ? [step] : null))),
    ],
  };
}

const stepsBefore = (map, index) =>
  flowOf(map)
    .sources[index].map(({ step }) => step)
    .filter((step) => step !== undefined);

// The shortest loop with this step in it: the step, what it gets its numbers from,
// and so on, or null. isIn(step): which steps may be a part of it.
export function loopAt(map, index, isIn = () => true) {
  if (!isIn(map.steps[index])) return null;
  let ways = [[index]];
  const seen = new Set();
  while (ways.length > 0) {
    const next = [];
    for (const way of ways) {
      for (const step of stepsBefore(map, way.at(-1))) {
        if (step === index) return way;
        if (seen.has(step) || !isIn(map.steps[step])) continue;
        seen.add(step);
        next.push([...way, step]);
      }
    }
    ways = next;
  }
  return null;
}

// A reason at any of its steps closes a loop.
export const openLoopAt = (map, index) =>
  loopAt(map, index, (step) => !isKept(step));

function allBehind(map, index) {
  const seen = new Set();
  const left = [index];
  while (left.length > 0) {
    for (const step of stepsBefore(map, left.pop())) {
      if (!seen.has(step)) {
        seen.add(step);
        left.push(step);
      }
    }
  }
  return seen;
}

// The steps that are behind every report. A report is not behind itself.
export function neededByAll(map) {
  const reports = [...map.steps.keys()].filter((at) => isReport(map.steps[at]));
  if (reports.length < 2) return [];
  const behind = new Map(reports.map((at) => [at, allBehind(map, at)]));
  return [...map.steps.keys()].filter((step) =>
    reports.every((at) => at === step || behind.get(at).has(step)),
  );
}

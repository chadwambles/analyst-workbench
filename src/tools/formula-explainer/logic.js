// The rules from specs/formula-explainer.md. src/lib/formula/ reads a formula,
// explain.js says what it does and traps.js finds the traps. src/lib/sheet/ holds,
// saves, exports and imports the formulas.
import { readFormula, sameWords, sayProblem } from '../../lib/formula/read.js';
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { newId } from '../../lib/ids.js';
import { oneLine } from '../../lib/sheet/in.js';
import { isFilled, newRow } from '../../lib/sheet/work.js';
import { cutText } from '../../lib/cutText.js';
import { explain } from './explain.js';
import { shape } from './sheet.js';
import { findTraps, movesIfCopied } from './traps.js';

export const STATUS = {
  empty: 'Paste a formula',
  open: "Find what isn't closed",
  lookUp: 'Look up a function',
  copy: 'Say if you copy it',
  look: 'Look at what was found',
  ready: 'Explained',
};

// The part of a finding as a reason keeps it. A file has it on one line. Of a long one,
// it is the start and the end, because long parts often start with the same words.
const PART = shape.tables.keeps.parts.part.limit;
const END = 75;
const DOTS = ' ... ';
export function partOf({ part }) {
  const line = oneLine(part);
  return line.length <= PART
    ? line
    : cutText(line, PART - DOTS.length - END) +
        DOTS +
        line.slice(-END).replace(/^[\uDC00-\uDFFF]/, '');
}

// The reason for a finding, or undefined. It belongs to the words, not to the place, so
// it stays when another part of the formula changes.
export const reasonFor = ({ keeps }, found) =>
  keeps.find(
    ({ trap, part }) => trap === found.id && sameWords(part, partOf(found)),
  );

// Every finding, with its reason and whether that closes it.
export const findingsOf = (item) =>
  findTraps(item.formula, item).map((found) => {
    const reason = reasonFor(item, found)?.why ?? '';
    return { ...found, reason, isKept: isFilled(reason) };
  });

// The item with another reason for a finding. An empty one goes. In a full list, one that
// fits nothing in this formula makes room. Without one, the item stays the same.
export function setReason(item, found, why) {
  const own = reasonFor(item, found);
  const { keeps } = item;
  if (why === '') return { ...item, keeps: keeps.filter((one) => one !== own) };
  if (own)
    return {
      ...item,
      keeps: keeps.map((one) => (one === own ? { ...one, why } : one)),
    };
  const added = newRow(shape, 'keeps', newId(), {
    trap: found.id,
    part: partOf(found),
    why,
  });
  const all = findTraps(item.formula, item);
  const isFull = keeps.length >= shape.tables.keeps.limit;
  const spare = isFull
    ? keeps.find((one) => !all.some((it) => reasonFor(item, it) === one))
    : null;
  if (isFull && !spare) return item;
  return { ...item, keeps: [...keeps.filter((one) => one !== spare), added] };
}

// Whether it still has to be said if the formula is copied, because a range would move.
export const isAsked = (item) =>
  item.copied === '' && Boolean(movesIfCopied(item.formula, item));
const openOf = (item) => findingsOf(item).filter(({ isKept }) => !isKept);

const problemOf = ({ formula, program }) =>
  readFormula(formula, { program }).problem;
const goToFinding = (find) => (item) => {
  const { id, from, to } = find(item);
  return { part: `why-${id}-${from}`, marks: [{ from, to }] };
};
const unknown = (item) => openOf(item).find(({ id }) => id === 'unknown');
const first = (item) => openOf(item)[0];

// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.empty,
      when: ({ formula }) => !isFilled(formula),
      ask: "Paste the formula you want to understand. It's never calculated.",
      action: 'Go to "Formula"',
      goTo: { part: 'formula' },
    },
    {
      status: STATUS.open,
      when: (item) => Boolean(problemOf(item)),
      ask: (item) => sayProblem(problemOf(item)),
      action: (item) =>
        problemOf(item).kind === 'empty' ? 'Go to "Formula"' : 'Show it',
      goTo: (item) => ({ part: 'formula', at: problemOf(item).at }),
    },
    {
      status: STATUS.lookUp,
      when: (item) => Boolean(unknown(item)),
      ask: (item) =>
        `${unknown(item).ask} Look it up, then write it under "Why that's fine".`,
      action: (item) => `Go to ${unknown(item).called}`,
      goTo: goToFinding(unknown),
    },
    {
      status: STATUS.copy,
      when: isAsked,
      ask: (item) =>
        `Will you copy this formula to other cells? Then ${cutText(movesIfCopied(item.formula, item).part, 60)} moves along with it.`,
      action: 'Go to "Will you copy it"',
      goTo: { part: 'copied' },
    },
    {
      status: STATUS.look,
      when: (item) => Boolean(first(item)),
      ask: (item) => `${first(item).ask} Fix it, or say why it's fine.`,
      action: (item) => `Go to ${first(item).called}`,
      goTo: goToFinding(first),
    },
  ],
  { rowNames: {}, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4.
export const counts = (item) => {
  const { steps } = explain(item.formula, item);
  const open = openOf(item).length;
  return [
    countOf('steps', steps.length, 'step'),
    countOf('open', open, 'to look at', 'to look at'),
    countOf('kept', findingsOf(item).length - open, 'kept', 'kept'),
  ];
};

// Said after "Copy as Markdown", which only has the traps with a reason.
export function copiedNote(item) {
  // A function that the tool doesn't know is no trap.
  const open = openOf(item).filter(({ id }) => id !== 'unknown').length;
  if (open === 0) return '';
  return open === 1
    ? "1 trap isn't in it, because it has no reason yet."
    : `${open} traps aren't in it, because they have no reason yet.`;
}

export const sheet = {
  ...shape,
  ready: STATUS.ready,
  status: rules.status,
  nothing: {
    words: 'No formula yet.',
    when: ({ formula }) => !isFilled(formula),
  },
  worked: {
    isOnlyInCsv: true,
    fields: {
      found: (item) =>
        findingsOf(item)
          .map(({ name }) => name)
          .join('; '),
    },
    steps: (item) =>
      explain(item.formula, item).steps.map(
        ({ written, says }) => `${written}: ${says}`,
      ),
  },
};

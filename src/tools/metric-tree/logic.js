// The rules from specs/metric-tree.md. numbers.js reads the values, tree.js has
// the shape of the tree, and findings.js checks the sums. src/lib/sheet/ holds,
// saves, exports and imports the trees.
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import { findingsOf, levelWords, sumOf } from './findings.js';
import { readValue } from './numbers.js';
import { treeOf } from './tree.js';

export const STATUS = {
  noParts: 'Add the number',
  noName: 'Name every part',
  circle: 'Break the circle',
  tops: 'Say what it is part of',
  deep: 'Too many levels',
  alone: 'Break it down',
  double: 'Remove the duplicate',
  noHow: 'Say how the parts combine',
  onePart: 'Find the other parts',
  badValue: 'Fill in or fix a number',
  sum: "The parts don't fit",
  noSource: 'Say where it comes from',
  noCan: 'Say if you can change it',
  fixed: 'Nobody can change it',
  ready: 'Ready',
};

const quoted = ({ name }) => `"${name.trim()}"`;

// Whether a finding of this kind is still open.
const isOpen = (part, shape, kind) =>
  !isFilled(part.keep) &&
  findingsOf(part, shape).some((one) => one.kind === kind && !one.isFine);
const isEnd = ({ id }, shape) => shape.partsOf(id).length === 0;

// What can be wrong with a part, in the order of the statuses. test(part, shape)
// says whether it is, ask gives the question, and field is where to answer it.
const GAPS = [
  {
    status: 'noName',
    field: 'name',
    test: ({ name }) => !isFilled(name),
    ask: (part, shape, number) =>
      `Part ${number} has no name. What does it measure?`,
  },
  {
    status: 'circle',
    field: 'parent',
    test: ({ id }, { circle }) => circle.has(id),
    ask: (part) =>
      `${quoted(part)} is a part of itself. What is it really a part of?`,
  },
  {
    status: 'tops',
    field: 'parent',
    test: (part, { tops, main }) => tops.includes(part) && part !== main,
    ask: (part) =>
      `${quoted(part)} is at the top too. Which number is it a part of?`,
  },
  {
    status: 'deep',
    field: 'parent',
    test: (part, shape) => isOpen(part, shape, 'deep'),
    ask: (part, { levelOf }) =>
      `${quoted(part)} is on level ${levelWords(levelOf(part.id)).toLowerCase()}. Can you leave a level out?`,
  },
  {
    status: 'double',
    field: 'name',
    test(part, { partsOf }) {
      if (!part.parent || !isFilled(part.name)) return false;
      const same = partsOf(part.parent).filter((one) =>
        isSameText(one.name, part.name),
      );
      return same.indexOf(part) > 0;
    },
    ask: (part, shape, number, { parts }) =>
      `${quoted(part)} is under ${quoted(parts.find(({ id }) => id === part.parent))} twice. Which one do you want to keep?`,
  },
  {
    status: 'noHow',
    field: 'how',
    test: ({ id, how }, { partsOf }) => partsOf(id).length > 1 && !how,
    ask: (part) => `Do you add or multiply the parts of ${quoted(part)}?`,
  },
  {
    status: 'onePart',
    field: 'name',
    test: (part, shape) => isOpen(part, shape, 'onePart'),
    ask: (part, { partsOf }) =>
      `${quoted(part)} has only one part, ${quoted(partsOf(part.id)[0])}. What else drives it?`,
  },
  {
    status: 'badValue',
    field: 'value',
    test: ({ value }) => readValue(value) === null,
    ask: (part) =>
      isFilled(part.value)
        ? `"${part.value.trim()}" can't be read. Write a number like 1200, 1,200 or 2.5%, with 15 digits at most.`
        : `What is the value of ${quoted(part)}?`,
  },
  {
    status: 'sum',
    field: 'value',
    test: (part, shape) => isOpen(part, shape, 'sum'),
    ask(part, { partsOf }) {
      const { made, value, off } = sumOf(part, partsOf(part.id));
      return `The parts of ${quoted(part)} come to ${made}, but ${quoted(part)} is ${value}. That is ${off} off. What is missing?`;
    },
  },
  {
    status: 'noSource',
    field: 'source',
    test: (part, shape) => isEnd(part, shape) && !isFilled(part.source),
    ask: (part) => `Where does the number for ${quoted(part)} come from?`,
  },
  {
    status: 'noCan',
    field: 'can',
    test: (part, shape) => isEnd(part, shape) && !part.can,
    ask: (part) => `Can your team make ${quoted(part)} go up or down?`,
  },
  {
    status: 'fixed',
    field: 'keep',
    test: (part, shape) => isOpen(part, shape, 'fixed'),
    ask: (part) =>
      `Your team can't change ${quoted(part)}. Why is it in the tree?`,
  },
];
const BEFORE_ALONE = GAPS.findIndex(({ status }) => status === 'double');

// The ids of the parts with something to settle.
export function openParts(tree) {
  const shape = treeOf(tree);
  return new Set(
    tree.parts
      .filter((part) => GAPS.some(({ test }) => test(part, shape)))
      .map(({ id }) => id),
  );
}

// The first of these gaps, or null.
function gapIn(tree, shape, gaps) {
  for (const { status, field, test, ask } of gaps) {
    const index = tree.parts.findIndex((part) => test(part, shape));
    if (index === -1) continue;
    const part = tree.parts[index];
    return {
      status,
      message: ask(part, shape, index + 1, tree),
      action: `Go to part ${index + 1}`,
      goTo: { row: part.id, part: field },
    };
  }
  return null;
}

// R1. The most important thing that is missing, or null: { status, message,
// action, goTo }.
function firstGap(tree) {
  const { parts } = tree;
  if (parts.length === 0) {
    return {
      status: 'noParts',
      message: 'Which number do you want to explain?',
      action: 'Add a part',
      goTo: 'parts',
    };
  }
  const shape = treeOf(tree);
  const gap = gapIn(tree, shape, GAPS.slice(0, BEFORE_ALONE));
  if (gap) return gap;
  if (parts.length === 1) {
    return {
      status: 'alone',
      message: `What makes ${quoted(parts[0])} go up or down?`,
      action: 'Add a part',
      goTo: { add: 'parts', parts: { parent: parts[0].id } },
    };
  }
  return gapIn(tree, shape, GAPS.slice(BEFORE_ALONE));
}

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(tree) {
  const gap = firstGap(tree);
  return gap && { message: gap.message, action: gap.action, goTo: gap.goTo };
}

// R4.
export function counts(tree) {
  const count = tree.parts.length;
  const { levels } = treeOf(tree);
  return [
    { id: 'parts', count, words: count === 1 ? 'part' : 'parts' },
    { id: 'levels', count: levels, words: levels === 1 ? 'level' : 'levels' },
    { id: 'open', count: openParts(tree).size, words: 'to settle' },
  ];
}

export const sheet = {
  key: 'trees',
  item: 'tree',
  items: 'trees',
  untitled: 'Untitled tree',
  column: 'tree',
  example: 'Orders in the online store',
  fields: {},
  tables: {
    parts: {
      item: 'part',
      items: 'parts',
      limit: 40,
      parts: {
        name: { name: 'part', limit: 80 },
        parent: { name: 'part of', rowOf: 'parts' },
        value: { name: 'value', limit: 20 },
        how: {
          name: 'its parts',
          choices: { add: 'Add up', multiply: 'Multiply' },
        },
        source: { name: 'source', limit: 200 },
        can: { name: 'can you change it', choices: { yes: 'Yes', no: 'No' } },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: {
    rows: {
      parts: {
        level: (tree, { id }) => `${treeOf(tree).levelOf(id) ?? ''}`,
        check: (tree, part) =>
          findingsOf(part, treeOf(tree))
            .flatMap(({ check }) => check ?? [])
            .join('; '),
      },
    },
  },
  ready: STATUS.ready,
  status: (tree) => STATUS[firstGap(tree)?.status ?? 'ready'],
};

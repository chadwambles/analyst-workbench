// The rules from specs/join-checker.md. read.js reads the names and the filter,
// findings.js and rows.js say what the join does, and sql.js writes the queries.
// src/lib/sheet/ holds, saves, exports and imports the joins.
import { isFilled } from '../../lib/sheet/work.js';
import { DATABASES } from '../../lib/sqlNames.js';
import { findingsOf, isKept, nameOf, placeOfEmpty } from './findings.js';
import {
  filterProblem,
  otherSide,
  readColumn,
  readSum,
  readTable,
} from './read.js';
import { summaryOf } from './rows.js';

export const STATUS = {
  names: 'Name both tables',
  rows: 'Say what one row is',
  noLinks: 'Add a link',
  columns: 'Name both columns',
  twice: 'Say if it can repeat',
  isEmpty: 'Say if it can be empty',
  badSum: 'Fix the sum',
  badFilter: 'Fix the filter',
  sum: 'The sum counts twice',
  filter: 'The filter drops rows',
  both: 'Rows repeat both ways',
  empty: 'Empty links never match',
  ready: 'Ready',
};

const SIDES = [
  {
    side: 'left',
    words: 'first table',
    row: 'leftRow',
    twice: 'leftTwice',
    column: 'a',
    isEmpty: 'aEmpty',
    ask: 'Which table do you start with?',
  },
  {
    side: 'right',
    words: 'second table',
    row: 'rightRow',
    twice: 'rightTwice',
    column: 'b',
    isEmpty: 'bEmpty',
    ask: 'Which table do you join to the first one?',
  },
];

// What is missing in the tables, or null.
function tableGap(join, test, status, part, message) {
  const one = SIDES.find(test);
  return (
    one && {
      status,
      message: message(one),
      action: `Go to the ${one.words}`,
      goTo: { part: one[part] },
    }
  );
}

// What is missing in the links, or null.
function linkGap(join, test, status, part, message) {
  for (const [index, link] of join.links.entries()) {
    const one = SIDES.find((side) => test(link[side[part]]));
    if (one)
      return {
        status,
        message: message(one, link, index + 1),
        action: `Go to link ${index + 1}`,
        goTo: { row: link.id, part: one[part] },
      };
  }
  return null;
}

const nameProblem = (join, side) => readTable(join, join[side]).problem;

// The first of the statuses 1 to 8, or null. In order, so each can count on what
// the ones above it have settled.
const GAPS = [
  (join) =>
    tableGap(
      join,
      ({ side }) => nameProblem(join, side),
      'names',
      'side',
      ({ side, words, ask }) =>
        isFilled(join[side])
          ? `The name of the ${words} can't be used: ${nameProblem(join, side)}`
          : ask,
    ),
  (join) =>
    tableGap(
      join,
      ({ row }) => !isFilled(join[row]),
      'rows',
      'row',
      ({ side }) => `What is one row in "${nameOf(join, side)}"?`,
    ),
  ({ links }) =>
    links.length === 0 && {
      status: 'noLinks',
      message: 'Which column links the two tables?',
      action: 'Add a link',
      goTo: 'links',
    },
  (join) =>
    linkGap(
      join,
      (name) => readColumn(name).problem,
      'columns',
      'column',
      ({ side, column }, link, number) => {
        const table = nameOf(join, side);
        return isFilled(link[column])
          ? `The column of "${table}" in link ${number} can't be used: ${readColumn(link[column]).problem}`
          : `Which column of "${table}" is in link ${number}?`;
      },
    ),
  (join) =>
    tableGap(
      join,
      ({ twice }) => join[twice] === '',
      'twice',
      'twice',
      ({ side }) =>
        `Can two rows of "${nameOf(join, side)}" have the same link? If you're not sure, run the SQL below.`,
    ),
  (join) =>
    linkGap(
      join,
      (answer) => answer === '',
      'isEmpty',
      'isEmpty',
      ({ side }) =>
        `Can the link be empty in "${nameOf(join, side)}"? If you're not sure, run the SQL below.`,
    ),
  (join) =>
    isFilled(join.sum) &&
    !readSum(join) && {
      status: 'badSum',
      message: /^\s*[ab]\s*\./i.test(join.sum)
        ? 'Name one column to add up, such as a.amount. Put quotes around a name with signs in it.'
        : 'Put a. or b. in front of the column to add up, such as a.amount or b.amount.',
      action: 'Go to the sum',
      goTo: { part: 'sum' },
    },
  (join) =>
    filterProblem(join) && {
      status: 'badFilter',
      message: filterProblem(join),
      action: 'Go to the filter',
      goTo: { part: 'filter' },
    },
];

// What to say about each finding: the statuses 9 to 12.
const ASK = {
  sum: (join) => {
    const { side } = readSum(join);
    return {
      message: `A row of "${nameOf(join, side)}" appears once for each match in "${nameOf(join, otherSide(side))}", so ${join.sum.trim()} is added up more than once. Can you get the other table down to one row for each link first, and then join?`,
      action: 'Go to the sum',
      goTo: { part: 'sum' },
    };
  },
  filter: (join) => ({
    message: `The filter on "${nameOf(join, 'right')}" also drops the rows of "${nameOf(join, 'left')}" without a match. Did you want to keep those?`,
    action: 'Go to the filter',
    goTo: { part: 'filter' },
  }),
  both: ({ links }) => ({
    message:
      'The same link can appear more than once in both tables. Two rows that match three rows become six. Is there another column that links them?',
    action: 'Go to link 1',
    goTo: { row: links[0].id, part: 'a' },
  }),
  empty: (join) => {
    const place = placeOfEmpty(join);
    const { side } = SIDES.find(({ isEmpty }) => isEmpty === place.part);
    return {
      message: `Rows of "${nameOf(join, side)}" with an empty link never match. Is that fine? If so, say why under "Keep it because".`,
      action: `Go to link ${join.links.findIndex(({ id }) => id === place.row) + 1}`,
      goTo: place,
    };
  },
};

function firstMissing(join) {
  for (const gap of GAPS) {
    const found = gap(join);
    if (found) return found;
  }
  return null;
}
// Whether the names of the tables and the columns can be read. The first queries
// need no more than that.
export const hasNames = (join) =>
  SIDES.every(({ side }) => !nameProblem(join, side)) &&
  join.links.length > 0 &&
  join.links.every(
    ({ a, b }) => !readColumn(a).problem && !readColumn(b).problem,
  );
// Whether everything is filled in that the other queries need.
export const isSettled = (join) => firstMissing(join) === null;

// R1. The most important thing that is missing, or null: { status, message,
// action, goTo }.
function firstGap(join) {
  const missing = firstMissing(join);
  if (missing) return missing;
  const [found] = isKept(join) ? [] : findingsOf(join);
  return found ? { status: found.kind, ...ASK[found.kind](join) } : null;
}

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(join) {
  const gap = firstGap(join);
  return gap && { message: gap.message, action: gap.action, goTo: gap.goTo };
}

// R4.
export function counts(join) {
  const found = findingsOf(join).length;
  return [
    {
      id: 'links',
      count: join.links.length,
      words: join.links.length === 1 ? 'link' : 'links',
    },
    { id: 'open', count: isKept(join) ? 0 : found, words: 'to look at' },
    { id: 'kept', count: isKept(join) ? found : 0, words: 'kept' },
  ];
}

const yesOrNo = (name) => ({
  name,
  choices: { no: 'No', yes: 'Yes' },
  also: { n: 'no', y: 'yes' },
});

export const sheet = {
  key: 'joins',
  item: 'join',
  items: 'joins',
  untitled: 'Untitled join',
  column: 'join',
  example: 'Orders with their customer',
  fields: {
    database: {
      name: 'database',
      choices: Object.fromEntries(
        Object.entries(DATABASES).map(([id, { words }]) => [id, words]),
      ),
      start: 'postgresql',
    },
    left: { name: 'first table', limit: 120 },
    leftRow: { name: 'one row of the first is', limit: 120 },
    leftTwice: yesOrNo('same link twice in the first'),
    right: { name: 'second table', limit: 120 },
    rightRow: { name: 'one row of the second is', limit: 120 },
    rightTwice: yesOrNo('same link twice in the second'),
    kind: {
      name: 'kind of join',
      choices: { left: 'Left join', inner: 'Inner join' },
      start: 'left',
      also: { left: 'left', inner: 'inner' },
    },
    sum: { name: 'column to add up', limit: 120 },
    filter: { name: 'filter', limit: 300 },
    place: {
      name: 'where it goes',
      choices: { where: 'WHERE', on: 'ON' },
      start: 'where',
    },
    keep: { name: 'keep it because', limit: 200 },
  },
  tables: {
    links: {
      item: 'link',
      items: 'links',
      limit: 5,
      parts: {
        a: { name: 'column in the first table', limit: 120 },
        b: { name: 'column in the second table', limit: 120 },
        aEmpty: yesOrNo('empty in the first'),
        bEmpty: yesOrNo('empty in the second'),
      },
    },
  },
  worked: {
    fields: {
      rows: summaryOf,
      found: (join) =>
        findingsOf(join)
          .map(({ kind }) => STATUS[kind])
          .join('; '),
    },
  },
  ready: STATUS.ready,
  status: (join) => STATUS[firstGap(join)?.status ?? 'ready'],
};

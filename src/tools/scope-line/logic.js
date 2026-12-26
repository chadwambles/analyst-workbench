// The rules from specs/scope-line.md. findings.js says what is on two sides, and
// page.js writes the page to send. src/lib/sheet/ holds, saves, exports and imports.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { isNobody, isNoDay, isOut, otherSideOf } from './findings.js';

export const SIDES = {
  in: 'In',
  out: 'Out',
  later: 'Out for now',
  open: 'Undecided',
};
export const sideWords = ({ side }) => SIDES[side].toLowerCase();

export const STATUS = {
  none: 'Add an item',
  noText: 'Name every item',
  noSide: "Say if it's in or out",
  both: 'Choose one side',
  noWhy: "Say why it's out",
  noWho: 'Say who agreed',
  noDecider: 'Say who decides',
  noDay: "Say when you'll decide",
  untold: "Tell someone it's out",
  allIn: 'Say what is out',
  ready: 'Ready',
};

// A gap about a row. ask gets the item in quotes, the row, its number and the scope.
const inRow = (status, part, when, ask) => ({
  status,
  table: 'items',
  when,
  ask: (row, number, scope) => ask(inQuotes(row.thing), row, number, scope),
  part,
});

// R11.
export const isAllIn = ({ items }) =>
  items.some(({ side }) => side === 'in') && !items.some(isOut);

// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.none,
      when: ({ items }) => items.length === 0,
      ask: "What will this project do? Start with one thing that is in, and one that people might expect but won't get.",
      action: 'Add an item',
      goTo: 'items',
    },
    inRow(
      STATUS.noText,
      'thing',
      ({ thing }) => !isFilled(thing),
      (name, row, number) => `Item ${number} has no text. What is it about?`,
    ),
    inRow(
      STATUS.noSide,
      'side',
      ({ side }) => side === '',
      (name) =>
        `Is ${name} in or out? If you don't know yet, choose "Undecided".`,
    ),
    inRow(
      STATUS.both,
      'side',
      ({ keep }, index, items, scope) =>
        !isFilled(keep) && otherSideOf(scope, index) !== -1,
      (name, row, number, scope) => {
        const other = otherSideOf(scope, number - 1);
        return `${name} is ${sideWords(row)} here, but ${sideWords(scope.items[other])} under item ${other + 1}. Which one is right? Change the other. If both are right, say why under "Keep it because".`;
      },
    ),
    inRow(
      STATUS.noWhy,
      'why',
      (row) => isOut(row) && !isFilled(row.why),
      (name, row) => `Why is ${name} ${sideWords(row)}? Someone will ask.`,
    ),
    inRow(
      STATUS.noWho,
      'who',
      ({ side, who }) => !['', 'open'].includes(side) && isNobody(who),
      (name, row) => `Who agreed that ${name} is ${sideWords(row)}?`,
    ),
    inRow(
      STATUS.noDecider,
      'who',
      ({ side, who }) => side === 'open' && isNobody(who),
      (name) => `Who decides on ${name}?`,
    ),
    inRow(
      STATUS.noDay,
      'by',
      ({ side, by }) => side === 'open' && isNoDay(by),
      (name) =>
        `When do you need a decision on ${name}? Write a date, such as June 12.`,
    ),
    inRow(
      STATUS.untold,
      'told',
      (row) => isOut(row) && isNobody(row.told),
      (name, row) =>
        `Who expects ${name}? Tell them it's ${sideWords(row)}, and write down who you told. If nobody expects it, write "Nobody expects it".`,
    ),
    {
      status: STATUS.allIn,
      when: (scope) => isAllIn(scope) && !isFilled(scope.all),
      ask: 'Nothing is out so far. What might people expect that they won\'t get? If nothing is out, say why under "Why nothing is out".',
      action: 'Add an item',
      goTo: { add: 'items', parts: { side: 'out' } },
    },
  ],
  { rowNames: { items: 'item' }, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4.
export const counts = (scope) => {
  const count = (id, when, words) =>
    countOf(id, scope.items.filter(when).length, words, words);
  return [
    count('in', ({ side }) => side === 'in', 'in'),
    count('out', isOut, 'out'),
    count('open', ({ side }) => side === 'open', 'undecided'),
    countOf(
      'toChange',
      rules.countOpen(scope, 'items'),
      'to change',
      'to change',
    ),
  ];
};

export const sheet = {
  key: 'scopes',
  item: 'scope',
  items: 'scopes',
  untitled: 'Untitled scope',
  column: 'scope',
  example: 'Online ordering',
  fields: { all: { name: 'why nothing is out', limit: 200 } },
  tables: {
    items: {
      item: 'item',
      items: 'items',
      limit: 100,
      parts: {
        thing: { name: 'what it is', limit: 200 },
        side: { name: 'in or out', choices: SIDES },
        why: { name: 'why', limit: 200 },
        who: { name: 'who agreed', limit: 80 },
        told: { name: 'who was told', limit: 80 },
        by: { name: 'decide by', limit: 40 },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: {
    rows: {
      items: {
        found: (scope, row) =>
          otherSideOf(scope, scope.items.indexOf(row)) === -1
            ? ''
            : 'On two sides',
      },
    },
  },
  ready: STATUS.ready,
  status: rules.status,
};

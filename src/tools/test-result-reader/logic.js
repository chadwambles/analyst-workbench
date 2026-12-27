// The rules from specs/test-result-reader.md. stats.js has the math, read.js what a
// test result says so far, and result.js the words. src/lib/sheet/ holds, saves,
// exports and imports the test results.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import {
  countIn,
  FLAGS,
  earlyEnd,
  isOpen,
  mainOf,
  mainOnes,
  openFlags,
  peopleIn,
  peopleOf,
  plannedOf,
  pointsOf,
  readNumber,
  splitOf,
  wrongSizes,
} from './read.js';
import { whole } from './stats.js';

export const STATUS = {
  noChange: 'Say what you changed',
  noPeople: 'Fill in the number of people',
  badSplit: 'Check the planned split',
  none: 'Add what people did',
  noWhat: 'Name every number',
  noCount: 'Fill in the counts',
  badMatters: 'Check the smallest difference',
  noMain: 'Pick the main number',
  noPlanned: 'Say how many people you planned',
  noLooked: 'Say if anyone looked early',
  noPicked: 'Say when you picked the number',
  size: 'Check the group sizes',
  few: 'Get more people',
  end: 'Look at how it ended',
  picked: 'Look at when you picked the number',
  ready: 'Ready',
};

export const LOOKED = {
  no: 'Nobody looked',
  looked: 'Someone looked, and we kept going',
  stopped: 'We stopped because of what we saw',
  unknown: "I don't know",
};
export const PICKED = {
  before: 'Before the test',
  after: 'After seeing the results',
};
const GOOD = { more: 'More people', fewer: 'Fewer people' };
const YES_NO = { yes: 'Yes', no: 'No' };
const NUMBER = 'a whole number, such as 4,000. Count people, not visits.';

const inField = (status, part, label, when, ask) => ({
  status,
  when,
  ask,
  action: `Go to "${label}"`,
  goTo: { part },
});
const flagged = (flag, part, label, ask) =>
  inField(STATUS[flag], part, label, (result) => isOpen(result, flag), ask);

const wrongSide = (number, result) =>
  ['old', 'new'].find(
    (side) => countIn(number[`${side}Count`], peopleOf(result[side])) === null,
  );

const END = 'or say why this is fine under "Why the end is fine".';
const ENDED = {
  stopped: () =>
    `Someone stopped the test because of what they saw. A good moment can be luck. Run it again, ${END}`,
  noPlan: () =>
    `Nobody planned how many people to include, so nobody can tell if the test ran long enough. Run it again with a plan, ${END}`,
  short: (result) =>
    `You planned for ${whole(plannedOf(result.planned))} people, and there were ${whole(peopleIn(result))}. Let the test run to the end, ${END}`,
};

const nameOfMain = (result) => inQuotes(mainOf(result).what);

// R1 and R3.
const GAPS = [
  inField(
    STATUS.noChange,
    'changed',
    'What you changed',
    ({ changed }) => !isFilled(changed),
    "What did people with the new version see that the others didn't?",
  ),
  ...['old', 'new'].map((side) =>
    inField(
      STATUS.noPeople,
      side,
      `People with the ${side} version`,
      (result) => peopleOf(result[side]) === null,
      `How many people were in the test with the ${side} version? Use ${NUMBER}`,
    ),
  ),
  inField(
    STATUS.badSplit,
    'split',
    'Planned for the new version',
    ({ split }) => splitOf(split) === null,
    'What percent of people were supposed to get the new version? Use a number from 1 to 99. An even split is 50.',
  ),
  {
    status: STATUS.none,
    when: ({ numbers }) => numbers.length === 0,
    ask: 'What did you count? Start with the number that decides, such as "Paid for an order".',
    action: 'Add a number',
    goTo: 'numbers',
  },
  {
    status: STATUS.noWhat,
    table: 'numbers',
    when: ({ what }) => !isFilled(what),
    ask: (row, number) => `Number ${number} has no name. What did people do?`,
    part: 'what',
  },
  {
    status: STATUS.noCount,
    table: 'numbers',
    when: (row, index, rows, result) => wrongSide(row, result) !== undefined,
    ask: (row, number, result) => {
      const side = wrongSide(row, result);
      const people = whole(peopleOf(result[side]));
      return `How many of the ${people} people with the ${side} version did this: ${inQuotes(row.what)}? Use a whole number, up to ${people}.`;
    },
    part: (row, number, result) => `${wrongSide(row, result)}Count`,
  },
  inField(
    STATUS.badMatters,
    'matters',
    'Smallest difference that matters',
    ({ matters }) => isFilled(matters) && pointsOf(matters) === null,
    'How many points does a difference have to be before it matters to you? Use a number from 0.01 to 100, such as 1, or leave it empty. From 10 to 12 percent is 2 points.',
  ),
  {
    status: STATUS.noMain,
    table: 'numbers',
    when: (row, index, rows, result) => {
      const all = mainOnes(result);
      return all.length === 0
        ? index === 0
        : all.length > 1 && row === all.at(-1);
    },
    ask: (row, number, result) => {
      const { length } = mainOnes(result);
      return length === 0
        ? 'Which number decides? Choose "Yes" under "Main number" for one of them.'
        : `There are ${length} main numbers. Only one can decide. Which one did you pick before the test?`;
    },
    part: 'main',
  },
  inField(
    STATUS.noPlanned,
    'planned',
    'People you planned',
    ({ planned }) => plannedOf(planned) === null,
    'How many people did you plan to include, both versions together? Use a whole number. If nobody planned it, use 0.',
  ),
  inField(
    STATUS.noLooked,
    'looked',
    'Did anyone look before the end',
    ({ looked }) => looked === '',
    'Did anyone look at the results before the test ended? A test that is stopped at a good moment looks better than it is.',
  ),
  inField(
    STATUS.noPicked,
    'picked',
    'When you picked the main number',
    ({ numbers, picked }) => numbers.length > 1 && picked === '',
    (result) =>
      `You counted ${result.numbers.length} numbers. When did you pick ${nameOfMain(result)} as the main one?`,
  ),
  flagged('size', 'whySize', 'Why the group sizes are fine', (result) => {
    const wanted = wrongSizes(result);
    return `${whole(peopleOf(result.old))} people had the old version, and ${whole(peopleOf(result.new))} had the new one. With your split it should be about ${whole(wanted.old)} and ${whole(wanted.new)}. Chance alone rarely makes a gap that big, so something may have gone wrong. If you know why it's fine, say so under "Why the group sizes are fine".`;
  }),
  flagged(
    'few',
    'whyFew',
    'Why so few people is fine',
    (result) =>
      `${nameOfMain(result)} has fewer than 10 people who did it, or who didn't, with one of the versions. With so few, one or two more change a lot. Get more people, or say why this is enough under "Why so few people is fine".`,
  ),
  flagged('end', 'whyEnd', 'Why the end is fine', (result) =>
    ENDED[earlyEnd(result)](result),
  ),
  flagged(
    'picked',
    'whyPicked',
    'Why picking it later is fine',
    (result) =>
      `You picked ${nameOfMain(result)} after seeing the results. With ${result.numbers.length} numbers, one can look good by luck. Test it again, or say why this is fine under "Why picking it later is fine".`,
  ),
];

const rules = fromGaps(GAPS, {
  rowNames: { numbers: 'number' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// When the main number has to be picked, and when each reason is asked for.
export const APPLIES = {
  picked: ({ numbers }) => numbers.length > 1,
  ...Object.fromEntries(
    Object.values(FLAGS).map(({ why, isFlagged }) => [why, isFlagged]),
  ),
};

// R4.
export const counts = (result) => [
  countOf('numbers', result.numbers.length, 'number'),
  { id: 'people', count: whole(peopleIn(result) ?? 0), words: 'people' },
  countOf('toLook', openFlags(result).length, 'to look at', 'to look at'),
];

const worked = (part) => (result, number) => {
  const read = readNumber(result, number);
  return read ? read.rounded[part] : '';
};

export const sheet = {
  key: 'results',
  item: 'test result',
  items: 'test results',
  untitled: 'Untitled test result',
  column: 'test result',
  example: 'Pay button at the top',
  fields: {
    changed: { name: 'what you changed', limit: 200 },
    old: { name: 'people with the old version', limit: 13, isNumber: true },
    new: { name: 'people with the new version', limit: 13, isNumber: true },
    split: {
      name: 'planned for the new version',
      limit: 5,
      isNumber: true,
      start: '50',
    },
    matters: {
      name: 'smallest difference that matters',
      limit: 6,
      isNumber: true,
    },
    planned: { name: 'people you planned', limit: 13, isNumber: true },
    looked: { name: 'did anyone look before the end', choices: LOOKED },
    picked: { name: 'when you picked the main number', choices: PICKED },
    whySize: { name: 'why the group sizes are fine', limit: 200 },
    whyFew: { name: 'why so few people is fine', limit: 200 },
    whyEnd: { name: 'why the end is fine', limit: 200 },
    whyPicked: { name: 'why picking it later is fine', limit: 200 },
  },
  tables: {
    numbers: {
      item: 'number',
      items: 'numbers',
      limit: 20,
      parts: {
        what: { name: 'what people did', limit: 100 },
        oldCount: { name: 'old version', limit: 13, isNumber: true },
        newCount: { name: 'new version', limit: 13, isNumber: true },
        good: { name: 'better is', choices: GOOD, start: 'more' },
        main: { name: 'main number', choices: YES_NO, start: 'no' },
      },
    },
  },
  worked: {
    rows: {
      numbers: {
        'old percent': worked('old'),
        'new percent': worked('new'),
        difference: worked('difference'),
        from: worked('from'),
        to: worked('to'),
      },
    },
  },
  ready: STATUS.ready,
  status: rules.status,
};

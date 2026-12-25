// The rules from specs/experiment-planner.md. sample.js works out the people and
// the days. src/lib/sheet/ holds, saves, exports and imports the plans.
import { isFilled, plain } from '../../lib/sheet/work.js';
import {
  becomesWith,
  canBe,
  MOST_DAYS,
  MOST_PEOPLE,
  readPercent,
  readWhole,
  smallestInTime,
  whatItTakes,
} from './sample.js';

export const STATUS = {
  noIdea: 'Say what to test',
  noCount: 'Say what you count',
  badNumber: 'Fix a number',
  noNow: 'Say where you are now',
  noChange: 'Say what change is worth it',
  noPeople: 'Say how many people come',
  noDays: 'Say how long you can wait',
  never: 'It would never finish',
  noResult: 'Say what you will do',
  noUse: 'Skip the test',
  noStop: 'Say when to stop',
  ready: 'Ready',
};

const count = (number) => number.toLocaleString('en-US');

const noPercent = (text) =>
  /^\d+\.\d{3,}\s*%?$/.test(text.trim())
    ? `"${text.trim()}" has too many digits. Use two after the period, such as 2.55.`
    : `"${text.trim()}" isn't a percentage. Write it like 10 or 2.5.`;

const PROBLEMS = {
  now({ now }) {
    const number = readPercent(now);
    if (number === null) {
      return noPercent(now);
    }
    return canBe(number)
      ? ''
      : `${number} percent won't work. It has to be more than 0 and less than 100.`;
  },
  change({ now, way, change }) {
    const number = readPercent(change);
    if (number === null) {
      return noPercent(change);
    }
    if (number === 0) return "A change of 0 isn't a change.";
    const from = readPercent(now);
    if (!canBe(from) || canBe(becomesWith(from, way, number))) return '';
    return way === 'down'
      ? `From ${from} it can't go down by ${number}. It has to stay above 0.`
      : `From ${from} it can't go up by ${number}. It has to stay under 100.`;
  },
  people({ people }) {
    const number = readWhole(people);
    if (number > MOST_PEOPLE)
      return 'That is more than 100,000,000 people a day.';
    return number >= 1 && number <= MOST_PEOPLE
      ? ''
      : `"${people.trim()}" isn't a number of people. Write it like 500 or 1500.`;
  },
  days({ days }) {
    const number = readWhole(days);
    if (number > MOST_DAYS)
      return 'That is more than 1,000 days. Nobody waits that long.';
    return number >= 1 && number <= MOST_DAYS
      ? ''
      : `"${days.trim()}" isn't a number of days. Write it like 28.`;
  },
};

// R7. What is wrong with a number that is filled in, or ''.
export const problemOf = (plan, part) =>
  isFilled(plan[part]) ? PROBLEMS[part](plan) : '';

const GO_TO = {
  now: 'Go to now',
  change: 'Go to the change',
  people: 'Go to the people',
  days: 'Go to the days',
};
const NUMBERS = Object.keys(GO_TO);

const asksFor = (status, part, message, action = GO_TO[part]) => ({
  status,
  part,
  message,
  action,
});
const EMPTY = [
  asksFor(STATUS.noNow, 'now', 'How many people out of 100 do it now?'),
  asksFor(
    STATUS.noChange,
    'change',
    'What is the smallest change that you would act on?',
  ),
  asksFor(
    STATUS.noPeople,
    'people',
    'How many people a day can be in the test?',
  ),
  asksFor(STATUS.noDays, 'days', 'How many days can you wait for an answer?'),
];
const RESULTS = [
  ['better', 'What will you do if it is better?'],
  ['same', 'What will you do if there is no clear difference?'],
  ['worse', 'What will you do if it is worse?'],
].map(([part, message]) =>
  asksFor(STATUS.noResult, part, message, 'Go to that result'),
);

const field = ({ status, part, message, action }) => ({
  status,
  message,
  action,
  goTo: { part },
});

function neverFinishes(plan) {
  const { days, most } = whatItTakes(plan);
  if (days <= most) return null;
  const start = `This takes ${count(days)} days, but you can only wait ${count(most)}.`;
  const say = (part, words) =>
    field(asksFor(STATUS.never, part, `${start} ${words}`));
  if (most < 7) return say('days', 'A test takes at least one full week.');
  const change = smallestInTime(plan);
  return change === null
    ? say('people', 'No change is large enough to see in that time.')
    : say(
        'change',
        `In that time, you can only see a change of ${change} or more.`,
      );
}

const deed = (text) => plain(text).replace(/\s*\.+$/, '');

function firstWatch({ watches }) {
  const index = watches.findIndex(
    ({ name, stop }) => !isFilled(name) || !isFilled(stop),
  );
  if (index === -1) return null;
  const { id, name } = watches[index];
  return {
    status: STATUS.noStop,
    message: isFilled(name)
      ? `When is "${name.trim()}" so bad that you stop?`
      : `Number to watch ${index + 1} has no name. What must not get worse?`,
    action: `Go to number to watch ${index + 1}`,
    goTo: { row: id, part: isFilled(name) ? 'stop' : 'name' },
  };
}

function firstGap(plan) {
  if (!isFilled(plan.idea)) {
    return field(
      asksFor(
        STATUS.noIdea,
        'idea',
        'What will one group see that the other does not?',
        'Go to what to test',
      ),
    );
  }
  if (!isFilled(plan.count)) {
    return field(
      asksFor(
        STATUS.noCount,
        'count',
        'What will people do when it works? Choose one thing.',
        'Go to what you count',
      ),
    );
  }
  const wrong = NUMBERS.find((part) => problemOf(plan, part));
  if (wrong) {
    return field(asksFor(STATUS.badNumber, wrong, problemOf(plan, wrong)));
  }
  const isEmpty = ({ part }) => !isFilled(plan[part]);
  const empty = EMPTY.find(isEmpty);
  if (empty) return field(empty);
  const never = neverFinishes(plan);
  if (never) return never;
  const result = RESULTS.find(isEmpty);
  if (result) return field(result);
  const deeds = [plan.better, plan.same, plan.worse].map(deed);
  if (new Set(deeds).size === 1) {
    return field(
      asksFor(
        STATUS.noUse,
        'same',
        'You would do the same thing no matter what. Do it now, or change what you will do.',
        'Go to that result',
      ),
    );
  }
  return firstWatch(plan);
}

// R1.
export const planStatus = (plan) => firstGap(plan)?.status ?? STATUS.ready;

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(plan) {
  const gap = firstGap(plan);
  if (!gap) return null;
  const { message, action, goTo } = gap;
  return { message, action, goTo };
}

// R4.
export function counts(plan) {
  const worked = whatItTakes(plan);
  return [
    ...(worked
      ? [
          { id: 'each', count: count(worked.inEach), words: 'in each group' },
          { id: 'days', count: count(worked.days), words: 'days' },
        ]
      : []),
    { id: 'watches', count: plan.watches.length, words: 'to watch' },
  ];
}

const workedOut = (part) => (plan) => {
  const worked = whatItTakes(plan);
  return worked ? String(worked[part]) : '';
};

const sure = (number) => ({
  [number]: number,
  [`${number}%`]: number,
  [`${number} %`]: number,
});

export const sheet = {
  key: 'plans',
  item: 'plan',
  items: 'plans',
  untitled: 'Untitled plan',
  column: 'plan',
  example: 'Shorter order form',
  fields: {
    idea: { name: 'what to test', limit: 200 },
    count: { name: 'what you count', limit: 200 },
    now: { name: 'now', limit: 10, isNumber: true },
    way: {
      name: 'it should go',
      choices: { up: 'Up', down: 'Down' },
      start: 'up',
    },
    change: { name: 'change', limit: 10, isNumber: true },
    power: {
      name: 'how sure',
      choices: { 80: '80 percent', 90: '90 percent' },
      start: '80',
      also: { ...sure('80'), ...sure('90') },
    },
    people: { name: 'people a day', limit: 10, isNumber: true },
    days: { name: 'days you can wait', limit: 10, isNumber: true },
    better: { name: 'if better', limit: 200 },
    same: { name: 'if no difference', limit: 200 },
    worse: { name: 'if worse', limit: 200 },
  },
  tables: {
    watches: {
      item: 'number to watch',
      items: 'numbers to watch',
      limit: 20,
      parts: {
        name: { name: 'number to watch', limit: 80 },
        stop: { name: 'stop when', limit: 200 },
      },
    },
  },
  worked: {
    fields: {
      'in each group': workedOut('inEach'),
      'days it takes': workedOut('days'),
    },
  },
  ready: STATUS.ready,
  status: planStatus,
};

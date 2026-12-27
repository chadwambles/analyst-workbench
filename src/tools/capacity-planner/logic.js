// The rules from specs/capacity-planner.md. sum.js has the days. src/lib/sheet/
// holds, saves, exports and imports the capacity plans.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import {
  daysOf,
  dependsOn,
  dutiesOf,
  hoursOf,
  inDays,
  meetingsOf,
  mostDaysOff,
  offOf,
  sizeOf,
  spareOf,
  totalsOf,
  workdaysOf,
} from './sum.js';

const LITTLE_ROOM = 10;
export const ANYONE = 'Anyone on the team';

export const STATUS = {
  noDays: 'Say how many workdays',
  noHours: 'Say how long a workday is',
  noSpare: 'Leave room for surprises',
  nobody: 'Add a person',
  noWho: 'Name everyone',
  noOff: 'Say how many days off',
  noMeetings: 'Fill in meetings and duties',
  noTime: 'Check who has no time',
  lowSpare: 'Leave more room',
  noTasks: 'Add a task',
  noTask: 'Name every task',
  noSize: 'Give every task a size',
  noBackup: 'Say if someone else can do it',
  alone: "Don't depend on one person",
  tooMuch: 'Plan less',
  ready: 'Ready',
};

const inField = (status, part, label, when, ask) => ({
  status,
  when,
  ask,
  action: `Go to "${label}"`,
  goTo: { part },
});
const aboutPerson = (status, part, when, ask) => ({
  status,
  table: 'people',
  when: (person, index, people, plan) => when(person, plan),
  ask: (person, number, plan) => ask(inQuotes(person.who), person, plan),
  part,
});
const hasNoTime = ({ id }, plan) =>
  daysOf(plan).some((one) => one.id === id && one.left === 0);
const whoDoes = ({ person }, { people }) =>
  people.find(({ id }) => id === person);

export function dependsLine({ who, days, planned }) {
  const some =
    days === planned
      ? `${planned === 1 ? 'The' : 'All of the'} ${inDays(planned, 'planned days')}`
      : `${days} of the ${planned} planned days`;
  return `${some} ${days === 1 ? 'is' : 'are'} for tasks that only ${inQuotes(who)} can do.`;
}

function tooMuchLine(plan) {
  const totals = totalsOf(plan);
  if (totals.isTooMuch) {
    const { planned, left } = totals;
    return `${inDays(planned)} ${planned === 1 ? 'is' : 'are'} planned, but only ${left} ${left === 1 ? 'is' : 'are'} left for work. What can wait?`;
  }
  const { who, planned, left } = totals.people.find(
    ({ isTooMuch }) => isTooMuch,
  );
  return `${inQuotes(who)} has ${inDays(planned)} of tasks, but only ${inDays(left)} left for work. What can wait, or who can take over?`;
}
function hasTooMuch(plan) {
  const totals = totalsOf(plan);
  return Boolean(
    totals && [totals, ...totals.people].some(({ isTooMuch }) => isTooMuch),
  );
}

// R1 and R3.
const GAPS = [
  inField(
    STATUS.noDays,
    'days',
    'Workdays',
    (plan) => workdaysOf(plan) === null,
    'How many workdays are in this period? Use a whole number from 1 to 130. Two weeks is 10.',
  ),
  inField(
    STATUS.noHours,
    'hours',
    'Hours in a workday',
    (plan) => hoursOf(plan) === null,
    'How many hours are in a workday? Use a number from 1 to 12, such as 8 or 7.5.',
  ),
  inField(
    STATUS.noSpare,
    'spare',
    'Room for surprises',
    (plan) => spareOf(plan) === null,
    'How much time do you keep free for sick days, bugs and questions? Use a percentage from 5 to 60. Many teams start with 20.',
  ),
  {
    status: STATUS.nobody,
    when: ({ people }) => people.length === 0,
    ask: 'Who is on the team? Write a role, not a name.',
    action: 'Add a person',
    goTo: 'people',
  },
  {
    status: STATUS.noWho,
    table: 'people',
    when: ({ who }) => !isFilled(who),
    ask: (person, number) => `Person ${number} has no role. What do they do?`,
    part: 'who',
  },
  aboutPerson(
    STATUS.noOff,
    'off',
    (person, plan) => offOf(person, plan) === null,
    (name, person, plan) =>
      `How many days off does ${name} have? Use a number from 0 to ${mostDaysOff(plan)}. Count holidays, and the days a part-time person doesn't work.`,
  ),
  aboutPerson(
    STATUS.noMeetings,
    (person) => (meetingsOf(person) === null ? 'meetings' : 'duties'),
    (person) => meetingsOf(person) === null || dutiesOf(person) === null,
    (name, person) =>
      meetingsOf(person) === null
        ? `How many hours a week does ${name} spend in meetings? Use a number from 0 to 60.`
        : `How many hours a week does ${name} spend on other duties? Use a number from 0 to 60, or leave it empty.`,
  ),
  aboutPerson(
    STATUS.noTime,
    'off',
    (person, plan) => !isFilled(plan.idle) && hasNoTime(person, plan),
    (name) =>
      `${name} has no time left for work. Check the days off and the hours. If it's right, say why under "Why someone has no time".`,
  ),
  inField(
    STATUS.lowSpare,
    'spare',
    'Room for surprises',
    (plan) => spareOf(plan) < LITTLE_ROOM && !isFilled(plan.low),
    (plan) =>
      `You keep only ${spareOf(plan)} percent free. What happens when someone is sick for a day? Leave more room, or say why this is enough under "Why so little room".`,
  ),
  {
    status: STATUS.noTasks,
    when: ({ tasks }) => tasks.length === 0,
    ask: 'What do you want to get done in this period? Start with the most important task.',
    action: 'Add a task',
    goTo: 'tasks',
  },
  {
    status: STATUS.noTask,
    table: 'tasks',
    when: ({ task }) => !isFilled(task),
    ask: (task, number) => `Task ${number} has no text. What has to be done?`,
    part: 'task',
  },
  {
    status: STATUS.noSize,
    table: 'tasks',
    when: (task) => sizeOf(task) === null,
    ask: ({ task }) =>
      `How many days of work is ${inQuotes(task)}? Use a number from 0.1 to 500. A guess is fine.`,
    part: 'size',
  },
  {
    status: STATUS.noBackup,
    table: 'tasks',
    when: ({ person, backup }) => person !== '' && backup === '',
    ask: (task, number, plan) =>
      `If ${inQuotes(whoDoes(task, plan).who)} is out, can someone else do ${inQuotes(task.task)}?`,
    part: 'backup',
  },
  inField(
    STATUS.alone,
    'alone',
    'Why one person is fine',
    (plan) => !isFilled(plan.alone) && dependsOn(plan) !== null,
    (plan) =>
      `${dependsLine(dependsOn(plan))} Who can learn it, or what can wait? If it's fine, say why under "Why one person is fine".`,
  ),
  inField(
    STATUS.tooMuch,
    'tight',
    'Why it still fits',
    (plan) => !isFilled(plan.tight) && hasTooMuch(plan),
    (plan) =>
      `${tooMuchLine(plan)} If it does fit, say why under "Why it still fits".`,
  ),
];

const rules = fromGaps(GAPS, {
  rowNames: { people: 'person', tasks: 'task' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// When the tool asks for each of the four reasons.
export const ASKS_WHY = {
  low: (plan) => spareOf(plan) !== null && spareOf(plan) < LITTLE_ROOM,
  idle: (plan) => plan.people.some((person) => hasNoTime(person, plan)),
  tight: hasTooMuch,
  alone: (plan) => dependsOn(plan) !== null,
};

// R4.
export const counts = (plan) => [
  countOf('people', plan.people.length, 'person', 'people'),
  countOf('tasks', plan.tasks.length, 'task'),
  countOf(
    'left',
    totalsOf(plan)?.left ?? 0,
    'day left for work',
    'days left for work',
  ),
  countOf(
    'toChange',
    rules.countOpen(plan, 'people') + rules.countOpen(plan, 'tasks'),
    'to change',
    'to change',
  ),
];

export const sheet = {
  key: 'plans',
  item: 'capacity plan',
  items: 'capacity plans',
  untitled: 'Untitled capacity plan',
  column: 'capacity plan',
  example: 'Two weeks in June',
  fields: {
    days: { name: 'workdays', limit: 6, isNumber: true },
    hours: { name: 'hours in a workday', limit: 6, isNumber: true },
    spare: { name: 'room for surprises', limit: 6, isNumber: true },
    low: { name: 'why so little room', limit: 200 },
    idle: { name: 'why someone has no time', limit: 200 },
    tight: { name: 'why it still fits', limit: 200 },
    alone: { name: 'why one person is fine', limit: 200 },
  },
  tables: {
    people: {
      item: 'person',
      items: 'people',
      limit: 50,
      parts: {
        who: { name: 'who', limit: 80 },
        off: { name: 'days off', limit: 6, isNumber: true },
        meetings: { name: 'meetings', limit: 6, isNumber: true },
        duties: { name: 'other duties', limit: 6, isNumber: true },
      },
    },
    tasks: {
      item: 'task',
      items: 'tasks',
      limit: 100,
      parts: {
        task: { name: 'task', limit: 200 },
        size: { name: 'size in days', limit: 6, isNumber: true },
        person: {
          name: 'who does it',
          label: 'person',
          rowOf: 'people',
          empty: ANYONE,
          clears: ['backup'],
        },
        backup: {
          name: 'can someone else do it',
          choices: { yes: 'Yes', no: 'No, only this person' },
        },
      },
    },
  },
  worked: {
    rows: {
      people: {
        'left for work': (plan, { id }) => {
          const one = daysOf(plan).find((days) => days.id === id);
          return one ? `${one.left}` : '';
        },
      },
    },
  },
  ready: STATUS.ready,
  status: rules.status,
};

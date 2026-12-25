// The rules from specs/uat-planner.md. findings.js has the ones about testers, and
// time.js the sum. src/lib/sheet/ holds, saves, exports and imports the plans.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, plain } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { foundWords, hasNoUser, isBuilder } from './findings.js';
import { daysOf, hoursOf, minutesOf, testsOf, timesOf } from './time.js';

export const STATUS = {
  none: 'Add an area',
  noArea: 'Name every area',
  noWho: 'Say who tests it',
  noLink: 'Say who the tester is',
  builder: 'Find another tester',
  noUser: 'Find a real user',
  noDay: 'Say when',
  noData: 'Say which data',
  noTests: 'Say how many tests',
  noMinutes: 'Say how long a test takes',
  noDays: 'Say how many days',
  noHours: 'Say how many hours',
  tight: 'Make it fit',
  noDone: 'Say when you are done',
  noSigner: 'Say who signs off',
  ready: 'Ready',
};

// A gap about a row. ask gets the names of the area and of the tester.
const inArea = (status, part, when, ask) => ({
  status,
  table: 'areas',
  when: (area, index, areas, plan) => when(area, plan),
  ask: (area, number) => ask(inQuotes(area.area), inQuotes(area.who), number),
  part,
});
const noText = (status, part, ask) =>
  inArea(status, part, (area) => !isFilled(area[part]), ask);
const inField = (status, part, when, ask, label) => ({
  status,
  when,
  ask,
  action: `Go to "${label}"`,
  goTo: { part },
});

const tooMuch = (plan) => timesOf(plan).find(({ isTooMuch }) => isTooMuch);

// R1 and R3.
const GAPS = [
  {
    status: STATUS.none,
    when: ({ areas }) => areas.length === 0,
    ask: 'What do people need to be able to do when this goes live? Start with the most important thing.',
    action: 'Add an area',
    goTo: 'areas',
  },
  noText(
    STATUS.noArea,
    'area',
    (area, who, number) => `Area ${number} has no name. What gets tested?`,
  ),
  noText(STATUS.noWho, 'who', (area) => `Who tests ${area}?`),
  noText(
    STATUS.noLink,
    'link',
    (area, who) => `Will ${who} use this at work, or did they help build it?`,
  ),
  inArea(
    STATUS.builder,
    'who',
    (area, plan) => !isFilled(area.keep) && isBuilder(area, plan),
    (area, who) => `${who} helped build ${area}. Who else can test it?`,
  ),
  inArea(
    STATUS.noUser,
    'who',
    (area, plan) => !isFilled(area.keep) && hasNoUser(area, plan),
    (area) => `Nobody who will do ${area} at work is testing it. Who can?`,
  ),
  noText(STATUS.noDay, 'day', (area, who) => `When does ${who} test ${area}?`),
  noText(
    STATUS.noData,
    'data',
    (area, who) =>
      `What does ${who} need to test ${area}? Think of accounts, orders and dates.`,
  ),
  inArea(
    STATUS.noTests,
    'tests',
    (area) => testsOf(area) === null,
    (area) =>
      `How many tests are there for ${area}? Use a whole number from 1 to 500.`,
  ),
  inArea(
    STATUS.noMinutes,
    'minutes',
    (area) => minutesOf(area) === null,
    (area) =>
      `How many minutes does one test of ${area} take? Use a whole number from 1 to 480.`,
  ),
  inField(
    STATUS.noDays,
    'days',
    (plan) => daysOf(plan) === null,
    'How many days do you have for testing? Use a whole number from 1 to 60.',
    'Test days',
  ),
  inField(
    STATUS.noHours,
    'hours',
    (plan) => hoursOf(plan) === null,
    'How many hours a day can one person test? Use a number from 0.5 to 12, such as 2 or 1.25.',
    'Hours a day',
  ),
  inField(
    STATUS.tight,
    'days',
    (plan) => !isFilled(plan.tight) && tooMuch(plan) !== undefined,
    (plan) => {
      const { who, needed, has } = tooMuch(plan);
      return `${inQuotes(who)} has ${needed} of tests, and ${has} to do them. Cut some tests, add a tester or add days. If it does fit, say why under "Why it still fits".`;
    },
    'Test days',
  ),
  inField(
    STATUS.noDone,
    'done',
    ({ done }) => !isFilled(done),
    'What has to be true before this can go live? Decide that before you start testing.',
    'When we are done',
  ),
  inField(
    STATUS.noSigner,
    'signer',
    ({ signer }) => !isFilled(signer),
    'Who makes the final call to go live? Name one person or role.',
    'Who signs off',
  ),
];

const rules = fromGaps(GAPS, {
  rowNames: { areas: 'area' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R4.
export const counts = (plan) => {
  const testers = new Set(
    plan.areas.filter(({ who }) => isFilled(who)).map(({ who }) => plain(who)),
  );
  return [
    countOf('all', plan.areas.length, 'area'),
    countOf('testers', testers.size, 'tester'),
    countOf(
      'toChange',
      rules.countOpen(plan, 'areas'),
      'to change',
      'to change',
    ),
  ];
};

export const sheet = {
  key: 'plans',
  item: 'test plan',
  items: 'test plans',
  untitled: 'Untitled test plan',
  column: 'test plan',
  example: 'New checkout in the stores',
  fields: {
    days: { name: 'test days', limit: 6, isNumber: true },
    hours: { name: 'hours a day', limit: 6, isNumber: true },
    done: { name: 'when we are done', limit: 200 },
    signer: { name: 'who signs off', limit: 80 },
    tight: { name: 'why it still fits', limit: 200 },
  },
  tables: {
    areas: {
      item: 'area',
      items: 'areas',
      limit: 100,
      parts: {
        area: { name: 'what gets tested', limit: 80 },
        who: { name: 'who tests it', limit: 80 },
        link: {
          name: 'who the tester is',
          choices: {
            user: 'Will use it at work',
            built: 'Helped build it',
            other: 'Someone else',
          },
        },
        day: { name: 'when', limit: 80 },
        data: { name: 'test data', limit: 200 },
        tests: { name: 'tests', limit: 6, isNumber: true },
        minutes: { name: 'minutes for one test', limit: 6, isNumber: true },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: { rows: { areas: { found: foundWords } } },
  ready: STATUS.ready,
  status: rules.status,
};

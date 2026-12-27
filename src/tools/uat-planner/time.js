// R9 and R11 in specs/uat-planner.md: whether it fits.
import { isFilled, plain } from '../../lib/sheet/work.js';
import { typedNumber } from '../../lib/typedNumber.js';

export const testsOf = ({ tests }) => typedNumber(tests, { min: 1, max: 500 });
export const minutesOf = ({ minutes }) =>
  typedNumber(minutes, { min: 1, max: 480 });
export const daysOf = ({ days }) => typedNumber(days, { min: 1, max: 60 });
export const hoursOf = ({ hours }) =>
  typedNumber(hours, { min: 0.5, max: 12, decimals: 2 });

const amount = (number, word) =>
  number === 0 ? '' : `${number} ${word}${number === 1 ? '' : 's'}`;

export const hoursWords = (minutes) =>
  `${amount(Math.floor(minutes / 60), 'hour')} ${amount(minutes % 60, 'minute')}`.trim();

// The minutes that each tester has, or null.
function timeThere(plan) {
  const [days, hours] = [daysOf(plan), hoursOf(plan)];
  // Without the digits that a computer adds to 0.1 times 3.
  return days && hours ? Math.round(days * hours * 60) : null;
}

export function timesOf(plan) {
  const there = timeThere(plan);
  const testers = new Map();
  for (const area of plan.areas) {
    const [tests, minutes] = [testsOf(area), minutesOf(area)];
    if (!isFilled(area.who) || !tests || !minutes) continue;
    const key = plain(area.who);
    const tester = testers.get(key) ?? {
      who: area.who.trim(),
      tests: 0,
      minutes: 0,
    };
    tester.tests += tests;
    tester.minutes += tests * minutes;
    testers.set(key, tester);
  }
  return [...testers.values()].map(({ who, tests, minutes }) => ({
    who,
    tests,
    needed: hoursWords(minutes),
    has: there === null ? '' : hoursWords(there),
    isTooMuch: there !== null && minutes > there,
  }));
}

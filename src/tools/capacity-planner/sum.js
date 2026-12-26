// R8, R9 and R10 in specs/capacity-planner.md: the days there are, and the days
// that are planned.
import { typedNumber } from '../../lib/typedNumber.js';

const WEEK = 5;
const HOURS_A_WEEK = { min: 0, max: 60, decimals: 2 };

export const workdaysOf = ({ days }) => typedNumber(days, { min: 1, max: 130 });
export const hoursOf = ({ hours }) =>
  typedNumber(hours, { min: 1, max: 12, decimals: 2 });
export const spareOf = ({ spare }) =>
  typedNumber(spare, { min: 5, max: 60, decimals: 2 });
export const mostDaysOff = (plan) => workdaysOf(plan) ?? 130;
export const offOf = ({ off }, plan) =>
  typedNumber(off, { min: 0, max: mostDaysOff(plan), decimals: 2 });
export const meetingsOf = ({ meetings }) => typedNumber(meetings, HOURS_A_WEEK);
export const dutiesOf = ({ duties }) =>
  duties.trim() === '' ? 0 : typedNumber(duties, HOURS_A_WEEK);
export const sizeOf = ({ size }) =>
  typedNumber(size, { min: 0.1, max: 500, decimals: 2 });

// The small bit makes 1.15 go up, although the computer holds it as 1.1499.
const rounded = (number, power) => Math.round((number + 1e-9) * power) / power;
const oneDigit = (number) => rounded(number, 10);
// Sizes have two digits, and a sum of them never needs more.
const sumOf = (numbers) =>
  rounded(
    numbers.reduce((sum, number) => sum + number, 0),
    100,
  );

// A person without a role yet has a number.
export const nameOf = ({ who }, index) => who.trim() || `Person ${index + 1}`;

// Each person who counts, with the steps in days.
export function daysOf(plan) {
  const [days, hours, spare] = [workdaysOf(plan), hoursOf(plan), spareOf(plan)];
  if (days === null || hours === null || spare === null) return [];
  return plan.people.flatMap((person, index) => {
    const parts = [offOf(person, plan), meetingsOf(person), dutiesOf(person)];
    if (parts.includes(null)) return [];
    const [off, meetings, duties] = parts;
    const there = oneDigit(days - off);
    const lost = Math.min(
      there,
      oneDigit((there * (meetings + duties)) / (WEEK * hours)),
    );
    const free = oneDigit(there - lost);
    const room = oneDigit((free * spare) / 100);
    const left = oneDigit(free - room);
    return [
      { id: person.id, who: nameOf(person, index), there, lost, room, left },
    ];
  });
}

const planned = (tasks) => sumOf(tasks.map((task) => sizeOf(task) ?? 0));

// The days there are against the days that are planned, or null while nobody counts.
export function totalsOf(plan) {
  const days = daysOf(plan);
  if (days.length === 0) return null;
  const against = (left, tasks) => {
    const own = planned(tasks);
    return { left, planned: own, isTooMuch: own > left };
  };
  const team = against(sumOf(days.map(({ left }) => left)), plan.tasks);
  const missing = plan.people.length - days.length;
  return {
    ...team,
    // Someone who doesn't count yet may have the time for it.
    isTooMuch: team.isTooMuch && missing === 0,
    missing,
    people: days.map(({ id, who, left }) => ({
      id,
      who,
      ...against(
        left,
        plan.tasks.filter(({ person }) => person === id),
      ),
    })),
    anyone: planned(plan.tasks.filter(({ person }) => person === '')),
  };
}

// The person that at least half of the planned days depend on: { who, days,
// planned }, or null.
export function dependsOn({ people, tasks }) {
  const all = planned(tasks);
  if (people.length < 2 || all === 0) return null;
  const alone = people.map((person, index) => ({
    who: nameOf(person, index),
    days: planned(
      tasks.filter((task) => task.person === person.id && task.backup === 'no'),
    ),
    planned: all,
  }));
  const most = Math.max(...alone.map(({ days }) => days));
  return most * 2 >= all ? alone.find(({ days }) => days === most) : null;
}

export const inDays = (number, words = 'days') =>
  `${number} ${number === 1 ? words.replace('days', 'day') : words}`;

// The rows of the table in R11, with "Total" as the last one.
export function tableOf(plan) {
  const totals = totalsOf(plan);
  if (!totals) return [];
  const steps = daysOf(plan).map((days, index) => ({
    ...days,
    ...totals.people[index],
    days: workdaysOf(plan),
    off: offOf(
      plan.people.find(({ id }) => id === days.id),
      plan,
    ),
  }));
  const all = (part) => sumOf(steps.map((step) => step[part]));
  return [
    ...steps,
    ...(totals.anyone > 0
      ? [{ id: 'anyone', who: 'Anyone on the team', planned: totals.anyone }]
      : []),
    {
      id: 'together',
      who: 'Total',
      days: all('days'),
      off: all('off'),
      lost: all('lost'),
      room: all('room'),
      left: totals.left,
      planned: totals.planned,
      isTooMuch: totals.isTooMuch,
    },
  ];
}

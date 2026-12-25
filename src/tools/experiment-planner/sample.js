// How many people and days a test needs: R7 to R10 in
// specs/experiment-planner.md.
import { toMarkdownTable } from '../../lib/sheet/out.js';

// How far from the middle of the normal curve: 97.5, 80 and 90 percent of it.
const BOTH_WAYS = 1.959964;
const SURE = { 80: 0.841621, 90: 1.281552 };
const WEEK = 7;
// More than 8 weeks.
const LONG = 56;
const OTHERS = [0.5, 1, 2, 3];
// 7.0000000001 is 7.
const roundUp = (number) => Math.ceil(number - 1e-9);
// 127.49999999 is 127.5.
const round = (number) => Math.round(Number((number * 100).toFixed(6))) / 100;

export function readPercent(text) {
  const [, digits] =
    /^(\d+(?:\.\d{1,2})?)\s*(?:%|percent)?$/i.exec(text.trim()) ?? [];
  return digits === undefined ? null : Number(digits);
}

export function readWhole(text) {
  return /^\d+$/.test(text.trim()) ? Number(text) : null;
}

export const canBe = (percent) => percent > 0 && percent < 100;

export function peopleInEach(now, becomes, sure) {
  const [a, b] = [now / 100, becomes / 100];
  const middle = (a + b) / 2;
  const chance =
    BOTH_WAYS * Math.sqrt(2 * middle * (1 - middle)) +
    SURE[sure] * Math.sqrt(a * (1 - a) + b * (1 - b));
  return roundUp((chance / (a - b)) ** 2);
}

export const daysFor = (inEach, peopleADay) =>
  Math.ceil(Math.ceil((2 * inEach) / peopleADay) / WEEK) * WEEK;

export const becomesWith = (now, way, change) =>
  round(way === 'down' ? now - change : now + change);

// The numbers of a plan, or null when one is missing or not right.
function numbersOf({ now, way, change, power, people, days }) {
  const read = {
    now: readPercent(now),
    change: readPercent(change),
    people: readWhole(people),
    most: readWhole(days),
  };
  const isRight =
    canBe(read.now) &&
    read.change > 0 &&
    canBe(becomesWith(read.now, way, read.change)) &&
    read.people >= 1 &&
    read.people <= MOST_PEOPLE &&
    read.most >= 1 &&
    read.most <= MOST_DAYS;
  return isRight ? { ...read, way, power } : null;
}

export const MOST_PEOPLE = 100000000;
export const MOST_DAYS = 1000;

function takes({ now, way, power, people }, change) {
  const to = becomesWith(now, way, change);
  const inEach = peopleInEach(now, to, power);
  return { change, from: now, to, inEach, days: daysFor(inEach, people) };
}

// R9.
export function whatItTakes(plan) {
  const numbers = numbersOf(plan);
  if (!numbers) return null;
  const { now, way, change, most } = numbers;
  const mine = takes(numbers, change);
  const changes = OTHERS.map((times) => round(times * change)).filter(
    (other, index) =>
      OTHERS[index] === 1 ||
      (other !== change && canBe(becomesWith(now, way, other))),
  );
  return {
    inEach: mine.inEach,
    days: mine.days,
    most,
    isLong: mine.days > LONG,
    isFew: mine.inEach < FEW,
    rows: changes.map((other) => {
      const row = takes(numbers, other);
      return { ...row, isMine: other === change, isTooLong: row.days > most };
    }),
  };
}

// With fewer in each group, one person more or less changes the result.
const FEW = 30;

// R10. In steps of 0.1, or of 0.01 where 0.1 is too coarse.
export function smallestInTime(plan) {
  const numbers = numbersOf(plan);
  if (!numbers) return null;
  const { now, way, most } = numbers;
  const first = (steps) => {
    for (let at = 1; canBe(becomesWith(now, way, at / steps)); at += 1) {
      if (takes(numbers, at / steps).days <= most) return at / steps;
    }
    return null;
  };
  const coarse = first(10);
  return coarse === null || coarse === 0.1 ? first(100) : coarse;
}

const count = (number) => number.toLocaleString('en-US');

export const COLUMNS = ['Change', 'From and to', 'In each group', 'Days'];

// The table in words.
export const rowsInWords = ({ rows }) =>
  rows.map(({ change, from, to, inEach, days, isMine, isTooLong }) => [
    `${change}${isMine ? ', yours' : ''}`,
    `${from} to ${to} percent`,
    count(inEach),
    `${count(days)}${isTooLong ? ', too long' : ''}`,
  ]);

// What "Copy table" copies.
export const toTable = (plan) =>
  toMarkdownTable(COLUMNS, rowsInWords(whatItTakes(plan)));

// What the query does, in words. Rules R12 and R14.
import { DATABASES } from '../../lib/sqlNames.js';
import { inQuotes } from '../../lib/words.js';
import { canWrite } from './logic.js';
import { isSameName, planOf, resultName } from './plan.js';
import { WAYS } from './sheet.js';

const inDigits = (number) => number.toLocaleString('en-US');
const listed = (names) =>
  names.length < 2
    ? names.join('')
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

const quoted = (names) => listed(names.map((name) => inQuotes(name)));

const START = {
  total: (number) => `Adds up ${number} from the first row to this one`,
  rank: () => 'Gives each row its place',
  before: (column, { number, isChange }) => {
    const row =
      number === 1 ? 'the row before' : `${inDigits(number)} rows before`;
    return isChange
      ? `Shows how much ${column} changed since ${row}`
      : `Shows ${column} from ${row}`;
  },
  average: (column, { number }) =>
    `Averages ${column} over this row and the ${number === 2 ? 'row' : `${inDigits(number - 1)} rows`} before it`,
};

// What happens to rows that are alike, when they get the same result.
const SHARED = {
  total: () => 'Rows that are alike get the same total.',
  rank: ({ isSkipped }) =>
    `Rows that are alike share a place, and after two in first place comes ${isSkipped ? 3 : 2}.`,
};

export function inWords(query) {
  if (!canWrite(query)) return '';
  const plan = planOf(query);
  const { want, order, number, value } = plan;
  const column = value && inQuotes(value.name);
  const groups = quoted(plan.groups.map(({ name }) => name));
  if (want === 'share') {
    return `Shows each row's percentage of the total ${column} for ${groups ? `its ${groups}` : 'all rows'}.`;
  }
  const ways = order.map(
    ({ name, way }) => `${inQuotes(name)} (${WAYS[way].toLowerCase()})`,
  );
  return [
    `${START[want](column, plan)}.`,
    `The rows go by ${ways.join(', then ')}.`,
    groups ? `It starts again for each ${groups}.` : "It doesn't start again.",
    plan.isShared && SHARED[want](plan),
    want === 'rank' &&
      number !== null &&
      (number === 1
        ? 'Only first place is kept.'
        : `Only places 1 to ${inDigits(number)} are kept.`),
  ]
    .filter(Boolean)
    .join(' ');
}

const TESTED = {
  postgresql: 'We tested this SQL on PostgreSQL.',
  sqlserver:
    "We haven't tested this SQL on SQL Server. Try it on a few rows first.",
  // The product owner ran it by hand.
  mysql: 'We tested this SQL on MySQL 8.0. It needs MySQL 8 or later.',
};

export function goodToKnow(query) {
  if (!canWrite(query)) return [];
  const plan = planOf(query);
  const { want, database, groups, number } = plan;
  const { words } = DATABASES[database];
  const isTop = want === 'rank' && number !== null;
  const inGroup = groups.length > 0 ? ' of each group' : '';
  // A share comes out with the highest number first.
  const [{ name, way }] =
    want === 'share' ? [{ ...plan.value, way: 'down' }] : plan.order;
  // What it starts again for comes first in the result, lowest first.
  const isUp =
    way === 'up' || groups.some((group) => isSameName(group, { name }));
  const isLast = (database === 'postgresql') === isUp;
  return [
    !isTop &&
      `To filter on ${resultName(plan)}, put this query inside another one and use WHERE there. It doesn't work in the same query.`,
    `To see more columns, such as a name, add them after ${isTop ? 'the second ' : ''}SELECT.`,
    `In ${words}, rows with an empty ${name} come ${isLast ? 'last' : 'first'}.`,
    want === 'before' &&
      (number === 1
        ? `The first row${inGroup} has nothing before it, so its result is empty.`
        : `The first ${inDigits(number)} rows${inGroup} have nothing that far before them, so their result is empty.`),
    plan.isChange &&
      want === 'before' &&
      'This is for a column with numbers. The days between two dates need other SQL.',
    want === 'average' &&
      "It counts rows, not days. If a day is missing, the average goes back further than you'd expect.",
    isTop &&
      plan.isShared &&
      `With ties, you can get more than ${inDigits(number)} ${number === 1 ? 'row' : 'rows'}${groups.length > 0 ? ' in a group' : ''}.`,
    want === 'share' &&
      'Because of rounding, the shares may not add up to exactly 100.',
    TESTED[database],
  ].filter(Boolean);
}

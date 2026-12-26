// What the query does, in words. Rules R12 and R14.
import { DATABASES } from '../../lib/sqlNames.js';
import { canWrite } from './logic.js';
import { planOf } from './plan.js';
import { WAYS } from './sheet.js';

const inDigits = (number) => number.toLocaleString('en-US');
const listed = (names) =>
  names.length < 2
    ? names.join('')
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

const START = {
  total: ({ value }) => `Adds up ${value.name} from the first row to this one`,
  rank: () => 'Gives each row its place',
  before: ({ value, number, isChange }) => {
    const row =
      number === 1 ? 'the row before' : `${inDigits(number)} rows before`;
    return isChange
      ? `Shows how much ${value.name} changed since ${row}`
      : `Shows ${value.name} from ${row}`;
  },
  average: ({ value, number }) =>
    `Averages ${value.name} over this row and the ${number === 2 ? 'row' : `${inDigits(number - 1)} rows`} before it`,
  share: ({ value }) =>
    `Shows what percentage of the total ${value.name} each row is`,
};

export function inWords(query) {
  if (!canWrite(query)) return '';
  const plan = planOf(query);
  const { want, order, number } = plan;
  const groups = listed(plan.groups.map(({ name }) => name));
  const ways = order.map(
    ({ name, way }) => `${name} (${WAYS[way].toLowerCase()})`,
  );
  const ordered =
    ways.length > 0
      ? `, with the rows in order of ${ways.join(', then ')}`
      : '';
  const all =
    want === 'share'
      ? `The total is that of ${groups ? `its ${groups}` : 'all rows'}.`
      : groups
        ? `It starts again for each ${groups}.`
        : 'It goes on over all rows.';
  const top =
    want === 'rank' && number !== null
      ? ` Only ${number === 1 ? 'place 1 stays' : `places 1 to ${inDigits(number)} stay`}.`
      : '';
  return `${START[want](plan)}${ordered}. ${all}${top}`;
}

export function goodToKnow(query) {
  if (!canWrite(query)) return [];
  const { want, database, groups, order, number, isShared } = planOf(query);
  const isTop = want === 'rank' && number !== null;
  const inGroup = groups.length > 0 ? ' of each group' : '';
  const lines = [];
  if (!isTop) {
    lines.push(
      "You can't use the result in WHERE in the same query. Put this query inside another one, and filter there.",
    );
  }
  if (order.length > 0) {
    const [{ name, way }] = order;
    const isLast = (database === 'postgresql') === (way === 'up');
    lines.push(
      `In ${DATABASES[database].words}, rows with an empty ${name} come ${isLast ? 'last' : 'first'}.`,
    );
  }
  if (want === 'before') {
    lines.push(
      number === 1
        ? `The first row${inGroup} has nothing before it, so its result is empty.`
        : `The first ${inDigits(number)} rows${inGroup} have nothing that far before them, so their result is empty.`,
    );
  }
  if (want === 'average') {
    lines.push(
      'It counts rows, not days. When a day has no row, the average reaches further back.',
    );
  }
  if (isTop && isShared) {
    lines.push(
      `With ties, more than ${inDigits(number)} ${number === 1 ? 'row' : 'rows'} can stay${groups.length > 0 ? ' in a group' : ''}.`,
    );
  }
  if (want === 'share') {
    lines.push(
      'Because of rounding, the shares may not add up to exactly 100.',
    );
  }
  lines.push(
    'We tested the SQL on PostgreSQL, but not on SQL Server or MySQL.',
  );
  return lines;
}

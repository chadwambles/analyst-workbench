// A few made-up rows, and what the query returns for them. Rule R15. It follows the
// same rules as the SQL, and sql.test.js compares the two in a real database.
import { canWrite } from './logic.js';
import { isSameName, planOf, resultName, selected } from './plan.js';

const NUMBERS = [20, 35, 15, 40, 10, 25, 30, 45, 5, 50, 55, 60];
const MONTH = /month$/i;
const TIME =
  /(?:^|_)(?:day|week|on|at)$|[a-z](?:On|At)$|date$|datetime|timestamp/i;
const two = (number) => String(number + 1).padStart(2, '0');
const day = (number) => `2027-05-${two(number)}`;
const month = (number) => `2027-${two(number)}-01`;
const sum = (list) => list.reduce((total, one) => total + one, 0);
const inside = (low, number, high) => Math.min(high, Math.max(low, number));

// How many rows each group has, so that there is something to see.
function sizesOf({ groups, want, number }) {
  const enough = want === 'share' || number === null ? 0 : number + 1;
  return groups.length > 0
    ? [inside(4, enough, 8), 4]
    : [inside(5, enough, 12)];
}

// The first of the two rows that are alike. For a top 3 it is the third, because
// that is where it matters.
function tieAt({ want, order, number }, size) {
  if (want !== 'rank' || number === null) return 1;
  const place = inside(1, number, size - 1);
  return order[0].way === 'down' ? size - 1 - place : place - 1;
}

// The rows of the table: { columns: [{ name }], groups: [[{ [name]: value }]] }.
function made(plan) {
  const { groups, order, value, isAlike } = plan;
  const columns = selected(plan);
  const isIn = (list, column) => list.some((one) => isSameName(one, column));
  const valueFor = (column, group, row, tie) => {
    const place = order.findIndex((one) => isSameName(one, column));
    // Two rows are alike, or only the next column tells them apart.
    const isTied = isAlike || (place === 0 && order.length > 1);
    const step = isTied && row > tie ? row - 1 : row;
    const isValue = value && isSameName(value, column);
    if (isIn(groups, column)) return isValue ? (group + 1) * 10 : 'AB'[group];
    if (place !== -1) {
      if (!isValue && MONTH.test(column.name)) return month(step);
      return !isValue && TIME.test(column.name) ? day(step) : (step + 1) * 10;
    }
    return NUMBERS[row] + group;
  };
  return {
    columns,
    groups: sizesOf(plan).map((size, group) =>
      Array.from({ length: size }, (_, row) =>
        columns.map((column) =>
          valueFor(column, group, row, tieAt(plan, size)),
        ),
      ),
    ),
  };
}

const compare = (a, b) => {
  if (a === b) return 0;
  return a < b ? -1 : 1;
};

// The result for each row of one group, in its order. at: the place of the number in
// a row. isAlike(a, b): whether two rows are the same in the whole order.
function resultsIn(rows, at, isAlike, plan) {
  const { want, number, isShared, isSkipped, isShort, isChange } = plan;
  const values = rows.map((row) => row[at]);
  const firstLike = (row) => rows.findIndex((one) => isAlike(one, row));
  const lastLike = (row) => rows.findLastIndex((one) => isAlike(one, row));
  const kinds = {
    total: (row, index) =>
      sum(values.slice(0, (isShared ? lastLike(row) : index) + 1)),
    rank: (row, index) => {
      if (!isShared) return index + 1;
      const first = firstLike(row);
      if (isSkipped) return first + 1;
      return rows.filter(
        (one, place) => place <= first && firstLike(one) === place,
      ).length;
    },
    before: (row, index) => {
      if (index < number) return null;
      const old = values[index - number];
      return isChange ? values[index] - old : old;
    },
    average: (row, index) => {
      const some = values.slice(Math.max(0, index - number + 1), index + 1);
      return isShort && some.length < number ? null : sum(some) / some.length;
    },
    share: (row, index) => (100 * values[index]) / sum(values),
  };
  return rows.map(kinds[want]);
}

const toText = (result, want) => {
  if (result === null) return '';
  return want === 'share'
    ? result.toFixed(2)
    : String(Math.round(result * 100) / 100);
};

const CHANCE =
  'Some of these rows are alike. Next time, they can come in a different order.';
const CUT =
  'Another row is just like the last one here. Next time, you can get that one instead.';

export function exampleRows(query) {
  if (!canWrite(query)) return null;
  const { columns, groups } = made(planOf(query));
  return {
    columns: columns.map(({ name }) => name),
    rows: groups.flat().map((row) => row.map(String)),
  };
}

// { columns: [name], rows: [[text]], note }, or null while there is no SQL.
export function exampleOf(query) {
  if (!canWrite(query)) return null;
  const plan = planOf(query);
  const { want, value, order, number, isShared } = plan;
  const { columns, groups } = made(plan);
  const placeOf = (column) =>
    columns.findIndex((one) => isSameName(one, column));
  const at = value ? placeOf(value) : -1;
  const steps =
    want === 'share'
      ? [{ place: at, turn: -1 }]
      : order.map((column) => ({
          place: placeOf(column),
          turn: column.way === 'down' ? -1 : 1,
        }));
  const inOrder = (a, b) =>
    steps.reduce(
      (found, { place, turn }) => found || turn * compare(a[place], b[place]),
      0,
    );
  const isAlike = (a, b) => inOrder(a, b) === 0;
  const isIn = (result) =>
    want !== 'rank' || number === null || result <= number;
  let note = '';
  const rows = groups.flatMap((group) => {
    const sorted = group.toSorted(inOrder);
    const results = resultsIn(sorted, at, isAlike, plan);
    if (want !== 'share' && !isShared) {
      sorted.slice(1).forEach((row, index) => {
        if (!isAlike(row, sorted[index]) || !isIn(results[index])) return;
        note ||= isIn(results[index + 1]) ? CHANCE : CUT;
      });
    }
    return sorted
      .map((row, index) => ({ row, result: results[index] }))
      .filter(({ result }) => isIn(result))
      .map(({ row, result }) => [...row.map(String), toText(result, want)]);
  });
  return {
    columns: [...columns.map(({ name }) => name), resultName(plan)],
    rows,
    note,
  };
}

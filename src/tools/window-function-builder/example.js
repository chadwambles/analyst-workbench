// A few made-up rows, and what the query returns for them. Rule R15. It follows the
// same rules as the SQL, and sql.test.js compares the two in a real database.
import { canWrite } from './logic.js';
import { isSameName, planOf, resultName, selected } from './plan.js';

const NUMBERS = [20, 35, 15, 40, 10, 25, 30, 45, 5, 50, 55, 60];
const TIME =
  /(?:^|_|\b)(?:date|day|month|year|week|time|on|at)(?:$|_|\b)|date|time/i;
const day = (number) => `2027-05-${String(number + 1).padStart(2, '0')}`;
const sum = (list) => list.reduce((total, one) => total + one, 0);
const inside = (low, number, high) => Math.min(high, Math.max(low, number));

// How many rows each group has, so that there is something to see.
function sizesOf({ groups, want, number }) {
  const enough = want === 'before' || want === 'average' ? number + 1 : 0;
  return groups.length > 0
    ? [inside(4, enough, 8), 4]
    : [inside(5, enough, 12)];
}

// The rows of the table: { columns: [{ name }], groups: [[{ [name]: value }]] }.
function made(plan) {
  const { groups, order, value, isAlike } = plan;
  const columns = selected(plan);
  const isIn = (list, column) => list.some((one) => isSameName(one, column));
  const valueFor = (column, group, row) => {
    const place = order.findIndex((one) => isSameName(one, column));
    // Rows 2 and 3 are alike, or only the next column tells them apart.
    const isTied = isAlike || (place === 0 && order.length > 1);
    const step = isTied && row > 1 ? row - 1 : row;
    const isValue = value && isSameName(value, column);
    if (isIn(groups, column)) return isValue ? (group + 1) * 10 : 'AB'[group];
    if (place !== -1) {
      return TIME.test(column.name) && !isValue ? day(step) : (step + 1) * 10;
    }
    return NUMBERS[row] + group;
  };
  return {
    columns,
    groups: sizesOf(plan).map((size, group) =>
      Array.from({ length: size }, (_, row) =>
        columns.map((column) => valueFor(column, group, row)),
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
  let isChance = false;
  const rows = groups.flatMap((group) => {
    const sorted = group.toSorted(inOrder);
    isChance ||=
      want !== 'share' &&
      !isShared &&
      sorted.some((row, index) => index > 0 && isAlike(row, sorted[index - 1]));
    const results = resultsIn(sorted, at, isAlike, plan);
    return sorted
      .map((row, index) => ({ row, result: results[index] }))
      .filter(
        ({ result }) => want !== 'rank' || number === null || result <= number,
      )
      .map(({ row, result }) => [...row.map(String), toText(result, want)]);
  });
  return {
    columns: [...columns.map(({ name }) => name), resultName(plan)],
    rows,
    note: isChance
      ? 'Two of these rows are alike. Next time, they can be the other way around.'
      : '',
  };
}

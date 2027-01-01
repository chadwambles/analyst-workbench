// The result, in the way of a pivot table. R10 in specs/pivot-planner.md.
import {
  hasFilter,
  isOverTime,
  isPeriodOpen,
  measureOf,
  missingIn,
  rowsBy,
  sideBySide,
  usesAmounts,
} from './question.js';
import { dateOrder, numberIn, openPeriod, placeOf } from './rows.js';

export const BLANK = '(blank)';
export const NO_DATE = 'Not a date';

// Without the digits that only a computer makes, such as 0.30000000000000004.
const tidy = (number) =>
  number === null ? null : Number(number.toPrecision(15));
const two = (number) => String(number).padStart(2, '0');

// ---- The groups of a column ----

// Whether spaces at the end count. In the Data Model of Excel they don't.
export const isModel = ({ kind, program }) =>
  kind === 'different' && program === 'excel';

function dayOf(cell, order) {
  const { year, month, day } = cell;
  const isTurned = cell.order === 'unclear' && order === 'dmy';
  const [m, d] = isTurned ? [day, month] : [month, day];
  return { year: String(year).padStart(4, '0'), month: m, day: d };
}
const STEPS = {
  day: ({ year, month, day }) => `${year}-${two(month)}-${two(day)}`,
  month: ({ year, month }) => `${year}-${two(month)}`,
  quarter: ({ year, month }) => `${year}-Q${Math.ceil(month / 3)}`,
  year: ({ year }) => year,
};
// A date with a T in it, or with a time zone, is a text in Excel.
export const isTextDate = (text) =>
  text.includes(':') && /\dT\d|Z$|[+-]\d{2}:?\d{2}$/i.test(text.trim());
const TIME = /(\d{1,2}):(\d{2})(?::(\d{2}))?\S*?(?: ?([AP])M)?$/i;
// " 10:30" for a date with a time. Midnight is the date alone.
function timeOf(text) {
  const [, hours, minutes, seconds = '00', half] = TIME.exec(text.trim()) ?? [];
  if (!hours) return '';
  const isLate = half?.toLowerCase() === 'p';
  const hour = half ? (Number(hours) % 12) + (isLate ? 12 : 0) : Number(hours);
  const time = `${two(hour)}:${minutes}${seconds === '00' ? '' : `:${seconds}`}`;
  return time === '00:00' ? '' : ` ${time}`;
}
const NONE = { key: '', label: BLANK, rank: 3 };

// text => { key, label, rank, sortBy }. Cells with the same key are one group. The groups
// are in the order of rank, and then of sortBy.
function groupsOf(table, name, { step, order, withoutEnd }) {
  const at = placeOf(table, name);
  const { cells } = table.info[at];
  const { kind } = table.columns[at];
  const known = new Map();
  const make = (text) => {
    const cell = cells.get(text);
    if (cell.kind === 'empty') return NONE;
    const isDate = cell.kind === 'date' && (step || !isTextDate(text));
    if (isDate && (step || order !== null)) {
      const day = STEPS[step ?? 'day'](dayOf(cell, order));
      // Each time is a group of its own, until a pivot table groups the dates.
      const label = step ? day : day + timeOf(text);
      return { key: `d${label}`, label, rank: 0, sortBy: label };
    }
    if (step) return { key: 'x', label: NO_DATE, rank: 2 };
    if (cell.kind === 'number' && kind === 'number') {
      const number = numberIn(table, at, text);
      return { key: `n${number}`, label: text.trim(), rank: 0, sortBy: number };
    }
    const own = withoutEnd ? text.trimEnd() : text;
    return { key: `t${own.toLowerCase()}`, label: own, rank: 1, sortBy: own };
  };
  return (text) => {
    let group = known.get(text);
    if (!group) {
      group = make(text);
      known.set(text, group);
    }
    return group;
  };
}
const byName = new Intl.Collator('en', { sensitivity: 'base' }).compare;
const inOrder = (one, two) => {
  if (one.rank !== two.rank) return one.rank - two.rank;
  if (typeof one.sortBy === 'number') return one.sortBy - two.sortBy;
  return byName(one.sortBy ?? '', two.sortBy ?? '');
};

// ---- Counting ----

const createCount = () => ({
  rows: 0,
  amounts: 0,
  // Amounts that aren't a number, and those that are a date.
  texts: 0,
  dates: 0,
  sum: 0,
  // What the computer lost in adding up, and how large the amounts are without their sign.
  lost: 0,
  size: 0,
  low: Infinity,
  high: -Infinity,
  different: null,
});
// amount: a number, null for an empty cell, or undefined for a text.
function add(count, amount, one) {
  count.rows += 1;
  if (one !== null) (count.different ??= new Set()).add(one);
  if (amount === undefined) count.texts += 1;
  if (amount === DATE) count.dates += 1;
  if (typeof amount !== 'number') return;
  count.amounts += 1;
  const sum = count.sum + amount;
  count.lost +=
    Math.abs(count.sum) >= Math.abs(amount)
      ? count.sum - sum + amount
      : amount - sum + count.sum;
  count.sum = sum;
  count.size += Math.abs(amount);
  if (amount < count.low) count.low = amount;
  if (amount > count.high) count.high = amount;
}
// 0.1 + 0.2 - 0.3 is 0 in Excel too.
function sumOf({ sum, lost, size }) {
  const own = sum + lost;
  return Math.abs(own) <= size * 1e-15 ? 0 : own;
}
const DATE = 'date';
const NO_NUMBER = { empty: null, date: DATE };
const amountIn = (table, at, text) =>
  numberIn(table, at, text) ?? NO_NUMBER[table.info[at].cells.get(text).kind];
// null when there are no rows, or no amounts among them. A sheet adds up a date as a large
// number, such as 46450, and that can be the highest too. So there is nothing to compare
// with then.
function resultOf(count, measure) {
  if (!count) return null;
  if (measure === 'count') return count.rows;
  if (measure === 'different') return count.different?.size ?? 0;
  if (count.dates > 0) return null;
  // Excel adds up only texts to 0.
  if (count.amounts === 0)
    return measure === 'sum' && count.texts > 0 ? 0 : null;
  return tidy(
    {
      sum: sumOf(count),
      average: sumOf(count) / count.amounts,
      lowest: count.low,
      highest: count.high,
    }[measure],
  );
}

const NAMES = new Set(
  [
    'monday tuesday wednesday thursday friday saturday sunday mon tue wed thu fri sat sun',
    'january february march april may june july august september october november december',
    'jan feb mar apr jun jul aug sep oct nov dec',
  ]
    .join(' ')
    .split(' '),
);
const areNames = (groups) => {
  const labels = groups.filter(({ rank }) => rank < 2);
  return (
    labels.length > 1 &&
    labels.every(({ label }) => NAMES.has(label.trim().toLowerCase()))
  );
};
// Shares with one decimal.
export const roundedShare = (share) => Math.round(share * 1000) / 10;

// The order of the dates, by proof or by the answer. null: it isn't known.
function orderFor(table, item, name) {
  const { order, isOpen, isBoth, openYear } = dateOrder(table, name);
  if (isBoth || openYear) return null;
  if (!isOpen) return order;
  return name === item.date && item.order ? item.order : null;
}

// { rows: [{ label, values, total }], across, totals, total, size, notes, period }, or null
// while the question isn't finished, or the order of its dates or what its periods mean isn't
// known. size: the rows that count. period: an amount such as 1.234 that the visitor said the
// meaning of, when there is one.
// notes: what to say about it, see lines in words.js.
export function pivotOf(
  table,
  item,
  { isLargestFirst = item.largest === 'yes' } = {},
) {
  if (missingIn(item)) return null;
  if (isPeriodOpen({ ...item, columns: table.columns })) return null;
  const measure = measureOf(item);
  const rowName = rowsBy(item);
  const side = sideBySide(item);
  const value = measure === 'count' ? '' : item.value;
  const names = [rowName, side, value, item.filter];
  if (names.some((name) => name.trim() && placeOf(table, name) === -1))
    return null;

  const withoutEnd = isModel(item);
  const step = isOverTime(item) ? item.step : undefined;
  const order = orderFor(table, item, rowName);
  // The year is the same in both orders.
  if (step && order === null && step !== 'year') return null;
  if (step && dateOrder(table, rowName).openYear) return null;
  const group = (name, own = {}) =>
    groupsOf(table, name, {
      order: orderFor(table, item, name),
      withoutEnd,
      ...own,
    });
  const at = (name) => (name.trim() ? placeOf(table, name) : -1);
  const [rowAt, sideAt, valueAt, filterAt] = names.map(at);
  const rowGroup = group(rowName, { step, order });
  const sideGroup = sideAt === -1 ? null : group(side);
  const oneOf = measure === 'different' ? group(value) : null;
  const isKept = hasFilter(item) ? keptIn(table, item) : null;

  const rows = new Map();
  const columns = new Map();
  const whole = createCount();
  // The capital letters of the first of each group.
  const spelled = new Map();
  let hasCase = false;
  let hasBlankOne = false;
  let isOther = false;
  // How the value of the filter is written.
  const kept = new Set();
  function spell(place, { key, rank }, text) {
    if (rank !== 1) return;
    const own = text.trimEnd();
    const known = spelled.get(place + key);
    if (known === undefined) spelled.set(place + key, own);
    else if (known !== own) hasCase = true;
  }
  const place = (map, found) => {
    let own = map.get(found.key);
    if (!own) {
      own = { ...found, count: createCount(), cells: new Map() };
      map.set(found.key, own);
    }
    return own;
  };
  for (const cells of table.rows) {
    const text = (index) => cells[index] ?? '';
    if (isKept && !isKept(text(filterAt))) continue;
    if (isKept) kept.add(text(filterAt).trim());
    const amount =
      valueAt === -1 || oneOf ? null : amountIn(table, valueAt, text(valueAt));
    let one = null;
    if (oneOf) {
      const found = oneOf(text(valueAt));
      one = found.key;
      if (one === '') hasBlankOne = true;
      const before = hasCase;
      spell('v', found, text(valueAt));
      if (hasCase && !before) isOther = true;
      // Only a group in the result has the line about capital letters.
      hasCase = before;
    }
    const rowFound = rowGroup(text(rowAt));
    spell('r', rowFound, text(rowAt));
    const row = place(rows, rowFound);
    add(row.count, amount, one);
    add(whole, amount, one);
    if (!sideGroup) continue;
    const sideFound = sideGroup(text(sideAt));
    spell('c', sideFound, text(sideAt));
    add(place(columns, sideFound).count, amount, one);
    let cell = row.cells.get(sideFound.key);
    if (!cell) {
      cell = createCount();
      row.cells.set(sideFound.key, cell);
    }
    add(cell, amount, one);
  }

  const sides = [...columns.values()].toSorted(inOrder);
  const own = [...rows.values()].toSorted(inOrder);
  const isShare = item.kind === 'share';
  const total = resultOf(whole, measure);
  const shareOf = (part) => (total && part !== null ? part / total : null);
  const show = (count) => {
    const found = resultOf(count, measure);
    return isShare ? shareOf(found) : found;
  };
  const found = own.map(({ label, count, cells }) => ({
    label,
    values: sides.map(({ key }) => show(cells.get(key))),
    total: show(count),
  }));
  if (isLargestFirst && !step)
    found.sort(
      (first, second) =>
        (second.total ?? -Infinity) - (first.total ?? -Infinity) || 0,
    );
  const shares = found.reduce(
    (sum, row) => sum + Math.round((row.total ?? 0) * 1000),
    0,
  );
  const isCode = (name) => {
    const { codes = 0 } = table.info[placeOf(table, name)] ?? {};
    return codes > 0;
  };
  const notes = Object.entries({
    blank: [...own, ...sides].some(({ label }) => label === BLANK),
    'total-less': measure === 'different',
    'blank-one': hasBlankOne && item.program === 'excel',
    'sheets-differ': item.program === 'sheets' && (hasBlankOne || isOther),
    'no-share': isShare && total === 0,
    rounded: isShare && Boolean(total) && shares !== 1000,
    case: hasCase,
    'filter-case': kept.size > 1,
    gap: Boolean(table.hasGap),
    title: Boolean(table.hasTitle),
    'names-order': areNames(sides) || (areNames(own) && !isLargestFirst),
    code: isCode(rowName) || (sideAt !== -1 && isCode(side)),
  }).flatMap(([id, isThere]) => (isThere ? [id] : []));
  const period = usesAmounts(item) ? openPeriod(table, valueAt) : '';
  const skipped = usesAmounts(item)
    ? whole.rows - whole.amounts - whole.texts - whole.dates
    : 0;
  return {
    rows: found,
    across: sides.map(({ label }) => label),
    totals: sides.map(({ count }) => show(count)),
    total: isShare ? shareOf(total) : total,
    size: whole.rows,
    notes,
    ...(period && { period }),
    // The rows with an empty amount, which a pivot table leaves out without a word.
    ...(skipped > 0 && { skipped }),
  };
}

// text => whether the filter keeps a row with it. The value may have been typed, so it need
// not be in the rows. Excel keeps "North" apart from "North " with a space behind it, but not
// in its Data Model. When only the one with a space is there, that is the one.
export function keptIn(table, item) {
  const withoutEnd = isModel(item);
  const group = groupsOf(table, item.filter, {
    order: orderFor(table, item, item.filter),
    withoutEnd,
  });
  const { cells } = table.info[placeOf(table, item.filter)];
  const small = (text) => text.toLowerCase();
  const wanted = small(item.keepOnly.trim());
  const isIt = (text) => {
    const { label, rank } = group(text);
    // A cell with only a space isn't in (blank), when there are empty ones too.
    if (rank === 3)
      return wanted === BLANK && (withoutEnd || text === '' || !cells.has(''));
    return small(text.trim()) === wanted || small(label.trim()) === wanted;
  };
  const isExact = (text) =>
    small(withoutEnd ? text.trimEnd() : text) === wanted;
  // 5 and 5.00 are one number, and 3/4/2027 and 2027-03-04 one date.
  const same = new Set(
    [...cells.keys()]
      .filter((text) => isIt(text) && group(text).rank === 0)
      .map((text) => group(text).key),
  );
  const hasExact = [...cells.keys()].some(isExact);
  return (text) =>
    same.has(group(text).key) ||
    (isIt(text) && (!hasExact || isExact(text) || text === text.trim()));
}
// The values that a filter can keep, in order: up to most of them, or null when there are
// more.
export function valuesIn(table, item, name, most) {
  const group = groupsOf(table, name, {
    order: orderFor(table, item, name),
    withoutEnd: true,
  });
  const at = placeOf(table, name);
  const found = new Map();
  for (const cells of table.rows) {
    const own = group(cells[at] ?? '');
    // North with a space around it is no choice of its own: what is chosen has none.
    const label = own.label.trim();
    const key = own.rank === 1 ? `t${label.toLowerCase()}` : own.key;
    if (!found.has(key)) found.set(key, { ...own, label });
    if (found.size > most) return null;
  }
  return [...found.values()].toSorted(inOrder).map(({ label }) => label);
}

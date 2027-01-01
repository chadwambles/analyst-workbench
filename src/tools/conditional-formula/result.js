// What a row gets, in the way of a spreadsheet. R7, R8, R11 and R12 in
// specs/conditional-formula.md. Tried in Excel on 30 December 2026.
import { daysOf, LAST_DAY } from './conditions.js';
import { asNumber, ERROR, readsAs } from './readsAs.js';
import {
  asCell,
  conditionAt,
  hasAnswer,
  isTotal,
  leavesOutDay,
  otherwiseOf,
  rulesOf,
} from './parts.js';

const isError = (cell) => typeof cell === 'object' && Boolean(cell?.error);
// null for an empty cell, a number, a text, or true or false.
const plain = (cell) => {
  if (cell === null || typeof cell !== 'object') return cell;
  return 'date' in cell ? cell.date : '';
};
const small = (text) => text.toLowerCase();

// The limits of a condition on a number or a date: from and to, each { value, isIn }. A
// date takes the whole day.
function limitsOf(kind, { op, a, b }) {
  const isDate = kind === 'date';
  const at = (text) => (isDate ? daysOf(text) : Number(text));
  const from = (text) => ({ value: at(text), isIn: true });
  const past = (text) =>
    isDate
      ? { value: at(text) + 1, isIn: true }
      : { value: at(text), isIn: false };
  const until = (text) =>
    isDate
      ? { value: at(text) + 1, isIn: false }
      : { value: at(text), isIn: true };
  const before = (text) => ({ value: at(text), isIn: false });
  // Only the one that is asked for is worked out, because "Try it" asks very often.
  return {
    is: () => ({ from: from(a), to: until(a) }),
    not: () => ({ from: from(a), to: until(a) }),
    under: () => ({ to: before(a) }),
    most: () => ({ to: until(a) }),
    over: () => ({ from: past(a) }),
    least: () => ({ from: from(a) }),
    between: () => ({ from: from(a), to: until(b) }),
  }[op]();
}
const isWithin = (number, { from, to }) =>
  (!from || number > from.value || (from.isIn && number === from.value)) &&
  (!to || number < to.value || (to.isIn && number === to.value));

// Whether a cell fits a condition in IF: an empty cell is 0, and a text is more than any
// number.
export function fits(kind, condition, cell) {
  const { op, a } = condition;
  const value = plain(cell);
  if (op === 'any') return true;
  if (op === 'blank') return value === null || value === '';
  if (op === 'filled') return !(value === null || value === '');
  if (kind === 'text') {
    const isSame = typeof value === 'string' && small(value) === small(a);
    return op === 'is' ? isSame : !isSame;
  }
  const number = value ?? 0;
  const isIn = isWithin(
    typeof number === 'number' ? number : Infinity,
    limitsOf(kind, condition),
  );
  return op === 'not' ? !isIn : isIn;
}

// Whether a cell counts for a condition of SUMIFS, COUNTIFS and AVERAGEIFS. Only a number
// has a size there, and 90 as a text is the same as 90.
function isCounted(kind, condition, cell) {
  const { op, a } = condition;
  const value = plain(cell);
  if (op === 'any') return true;
  if (kind === 'text' && ['is', 'not'].includes(op) && ERROR.test(a.trim())) {
    const isIt = isError(cell) && cell.error === a.trim().toUpperCase();
    return op === 'is' ? isIt : !isIt;
  }
  if (op === 'not') {
    const isSize = kind !== 'text' || readsAs(a) !== null;
    // "<>90" only leaves out a real 90. The text "90" counts.
    if (isSize && typeof value === 'string') return true;
    return !isCounted(kind, { ...condition, op: 'is' }, cell);
  }
  if (op === 'filled') return value !== null;
  if (isError(cell)) return false;
  if (op === 'blank') return value === null || value === '';
  if (kind === 'text' && asNumber(a) === null) {
    if (/^(true|false)$/i.test(a)) return value === (small(a) === 'true');
    return typeof value === 'string' && small(value) === small(a);
  }
  const number =
    typeof value === 'string' && op === 'is' && kind !== 'date'
      ? asNumber(value)
      : value;
  if (typeof number !== 'number') return false;
  return kind === 'text'
    ? number === asNumber(a)
    : isWithin(number, limitsOf(kind, condition));
}

const inUse = (set, rule) =>
  set.columns
    .map(({ kind }, at) => ({ kind, at, condition: conditionAt(rule, at) }))
    .filter(({ condition }) => condition.op !== 'any');

// What an answer is in the sheet. { cell } when nobody said what is in that cell.
function valueOf({ answer, answerKind }, others) {
  if (!hasAnswer({ answer, answerKind })) return { isOpen: true };
  if (answerKind === 'number') return Number(answer);
  if (answerKind !== 'cell') return answer;
  const cell = answer.trim();
  return cell in others ? (others[cell] ?? 0) : { cell: asCell(cell) };
}
// What IFS gives for the cells of one row: { rule, gives }.
export function answerFor(set, cells, others = {}) {
  for (const [index, rule] of set.rules.entries()) {
    const used = inUse(set, rule);
    // AND looks at every part, so an error in any of them is what it gives.
    const wrong = used.find(({ at }) => isError(cells[at]));
    if (wrong) return { rule: null, gives: cells[wrong.at] };
    if (
      used.every(({ kind, at, condition }) => fits(kind, condition, cells[at]))
    )
      return { rule: index + 1, gives: valueOf(rule, others) };
  }
  const otherwise = otherwiseOf(set);
  return otherwise
    ? { rule: 'otherwise', gives: valueOf(otherwise, others) }
    : { rule: null, gives: { error: '#N/A' } };
}

// Whether a row is in the total.
export const counts = (set, cells, isAsked = () => true) =>
  rulesOf(set).every((rule) =>
    inUse(set, rule)
      .filter(isAsked)
      .every(({ kind, at, condition }) =>
        isCounted(kind, condition, cells[at]),
      ),
  );
const isDayLeftOut = ({ kind, condition }) =>
  kind === 'date' && condition.op === 'not';
export function totalOf(set, rows) {
  const own = rows.filter(({ cells }) => counts(set, cells));
  if (set.total === 'count') return own.length;
  // A sum less a day also takes the rows of that day.
  const taken = leavesOutDay(set)
    ? rows.filter(({ cells }) =>
        counts(set, cells, (one) => !isDayLeftOut(one)),
      )
    : own;
  const wrong = taken.find(({ add }) => isError(add));
  if (wrong) return wrong.add;
  const numbers = own
    .map(({ add }) => plain(add))
    .filter((value) => typeof value === 'number');
  const sum = numbers.reduce((all, number) => all + number, 0);
  // 0.1 + 0.2 is 0.3 in the 15 digits of a sheet.
  if (set.total === 'sum') return Number(sum.toPrecision(15));
  return numbers.length === 0
    ? { error: '#DIV/0!' }
    : Number((sum / numbers.length).toPrecision(15));
}

const decimalsOf = (text) => /\.(\d+)/.exec(text)?.[1].length ?? 0;
// The values that a column's conditions name, each once.
export const namedIn = (set, at) =>
  rulesOf(set).flatMap((rule) => {
    const { op, a, b } = conditionAt(rule, at);
    if (['any', 'blank', 'filled'].includes(op)) return [];
    return op === 'between' ? [a, b] : [a];
  });
// A text that no rule names.
export function anotherText(names) {
  const known = new Set(names.map(small));
  const tries = ['Something else', 'Another one'];
  for (let count = 1; ; count += 1) {
    const text = tries.shift() ?? `Something else ${count}`;
    if (!known.has(small(text))) return text;
  }
}

// The values to try in a column, from small to large, then an empty cell and a text.
function valuesToTry(set, at) {
  const { kind } = set.columns[at];
  const named = namedIn(set, at);
  if (kind === 'text') {
    const seen = new Set();
    const own = named.filter(
      (text) => !seen.has(small(text)) && seen.add(small(text)),
    );
    return [...own, anotherText(named), null];
  }
  const numbers = named.flatMap((text) => {
    if (kind === 'date') {
      const day = daysOf(text);
      return [day - 1, day, day + 1].filter(
        (one) =>
          one > 0 &&
          one <= LAST_DAY &&
          // Only Excel has a 29 February 1900.
          (one !== 60 || set.program !== 'sheets'),
      );
    }
    const places = decimalsOf(text);
    const step = 10 ** -places;
    const own = Number(text);
    return [own - step, own, own + step].map((one) =>
      Number(one.toFixed(places)),
    );
  });
  const sorted = [...new Set(numbers)].toSorted((one, two) => one - two);
  return [
    ...(kind === 'date' ? sorted.map((date) => ({ date })) : sorted),
    null,
    'n/a',
    // As a text it counts in another way than the number does.
    ...(kind === 'number' && named.length > 0 ? [named[0].trim()] : []),
  ];
}

const ADDS = [10, 20, 30, 40, 50];
// "Try it": rows on both sides of each limit, with what they get.
// With more columns, a rule can be the one that fits in none of the usual rows. Those get
// a row of their own, where one is found quickly.
const MOST_TRIES = 2000;
function rowsForTheRest(set, values, usualRows) {
  if (isTotal(set) || set.columns.length === 1) return [];
  const shown = new Set(usualRows.map((cells) => answerFor(set, cells).rule));
  return set.rules.flatMap((rule, index) => {
    if (shown.has(index + 1)) return [];
    let rows = [[]];
    for (const [at, { kind }] of set.columns.entries()) {
      const fitting = values[at].filter((cell) =>
        fits(kind, conditionAt(rule, at), cell),
      );
      rows = rows
        .flatMap((row) => fitting.map((cell) => [...row, cell]))
        .slice(0, MOST_TRIES);
    }
    const own = rows.find((cells) => answerFor(set, cells).rule === index + 1);
    return own ? [own] : [];
  });
}
// What the other columns hold beside the limits of this one: what shows the most rules.
// When a first rule says "Canada", each limit would only show that rule otherwise. bits:
// for each value of each column the rules that fit it, as 1, 2, 4 and so on.
function othersFor(set, at, values, usual, bits) {
  const own = [...new Set(bits[at])];
  const rulesWith = (rest) =>
    new Set(own.map((one) => one & rest & -(one & rest))).size;
  // Values that the same rules fit are one here.
  let all = [{ cells: [], rest: -1 }];
  for (const [index, column] of values.entries()) {
    const kinds = new Map();
    if (index === at) kinds.set(-1, usual[at]);
    else
      for (const [nr, cell] of column.entries())
        if (!kinds.has(bits[index][nr])) kinds.set(bits[index][nr], cell);
    all = all.flatMap(({ cells, rest }) =>
      [...kinds].map(([one, cell]) => ({
        cells: [...cells, cell],
        rest: rest & one,
      })),
    );
  }
  const usualRest = usual.reduce(
    (rest, cell, index) =>
      index === at ? rest : rest & bits[index][values[index].indexOf(cell)],
    -1,
  );
  let best = usual;
  let most = rulesWith(usualRest);
  for (const { cells, rest } of all) {
    const count = rulesWith(rest);
    if (count > most) [best, most] = [cells, count];
  }
  return best;
}
export function tryRows(set) {
  const used = set.columns
    .map((_, at) => at)
    .filter((at) =>
      rulesOf(set).some((rule) => conditionAt(rule, at).op !== 'any'),
    );
  const places = used.length > 0 ? used : [0];
  const check = isTotal(set) ? isCounted : fits;
  const values = set.columns.map((_, at) => valuesToTry(set, at));
  // The other columns have a value that fits the first rule.
  const usual = set.columns.map(({ kind }, at) => {
    const condition = conditionAt(set.rules[0], at);
    const fitting = values[at].filter((cell) => check(kind, condition, cell));
    // A number in a column of numbers says more than a text or an empty cell.
    const isUsual = (cell) =>
      cell !== null && (kind === 'text' || typeof cell !== 'string');
    return fitting.find(isUsual) ?? fitting[0] ?? values[at][0];
  });
  const seen = new Set();
  const isAlone = isTotal(set) || set.columns.length === 1;
  const bits =
    !isAlone &&
    values.map((column, at) => {
      const conditions = set.rules.map((rule) => conditionAt(rule, at));
      return column.map((cell) =>
        conditions.reduce(
          (sum, condition, nr) =>
            fits(set.columns[at].kind, condition, cell) ? sum | (1 << nr) : sum,
          0,
        ),
      );
    });
  const usualRows = places.flatMap((at) => {
    const own = isAlone ? usual : othersFor(set, at, values, usual, bits);
    return values[at].map((cell) => own.with(at, cell));
  });
  return [...usualRows, ...rowsForTheRest(set, values, usualRows)]
    .filter((cells) => {
      const key = JSON.stringify(cells);
      return !seen.has(key) && seen.add(key);
    })
    .map((cells, index) =>
      isTotal(set)
        ? { cells, add: ADDS[index % ADDS.length], counts: counts(set, cells) }
        : { cells, ...answerFor(set, cells) },
    );
}

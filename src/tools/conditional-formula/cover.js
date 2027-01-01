// What no rule covers, which rule is never reached, and what an empty cell gets. R9 to R11
// in specs/conditional-formula.md. Each column is cut into kinds of cells that every rule
// treats the same: below, on and between the limits, each text, and an empty cell.
import { dateOf, daysOf, digitsOf, LAST_DAY } from './conditions.js';
import {
  asCell,
  conditionAt,
  hasAnswer,
  isTotal,
  isWorkable,
  numberOf,
} from './parts.js';
import { anotherText, fits, namedIn } from './result.js';

// "Total" becomes "total", and "ID" stays.
const small = (name) =>
  (name.trim() || 'value').replace(/^\p{Lu}(?=\p{Ll})/u, (letter) =>
    letter.toLowerCase(),
  );
const a = (name) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;

// A number between two others, with as few decimals as it can have.
function between(low, high) {
  const middle = (low + high) / 2;
  for (let places = 0; places < 15; places += 1) {
    const tried = Number(middle.toFixed(places));
    if (tried > low && tried < high) return tried;
  }
  return middle;
}

// The kinds of cells of a column: [{ cell, words }]. words(name) goes behind "No rule
// covers". isAlone: there is no other column to name.
function kindsOf(set, at) {
  const { kind, name } = set.columns[at];
  const conditions = set.rules.map((rule) => conditionAt(rule, at));
  const called = small(name);
  const empty = {
    cell: null,
    alone: 'an empty cell',
    first: a(`row with an empty ${called}`),
    next: `an empty ${called}`,
  };
  const any = { alone: 'any other cell', first: '', next: '' };
  if (conditions.every(({ op }) => op === 'any'))
    return [
      { ...any, cell: { number: 1, date: { date: 46450 }, text: 'Any' }[kind] },
    ];
  const named = namedIn(set, at);
  if (kind === 'text') {
    const texts = new Map();
    for (const text of named)
      if (!texts.has(text.toLowerCase())) texts.set(text.toLowerCase(), text);
    const isNone = texts.size === 0;
    return [
      ...[...texts.values()].map((text) => ({
        cell: text,
        alone: `the ${called} ${quoted(text)}`,
        first: `the ${called} ${quoted(text)}`,
        next: `the ${called} ${quoted(text)}`,
      })),
      {
        cell: anotherText(named),
        alone: isNone
          ? a(`${called} that is filled in`)
          : `any other ${called}`,
        first: isNone
          ? a(`${called} that is filled in`)
          : `any other ${called}`,
        next: isNone ? a(`${called} that is filled in`) : `any other ${called}`,
      },
      empty,
    ];
  }

  const isDay = kind === 'date';
  const limits = [
    ...new Set(named.map((text) => (isDay ? daysOf(text) : Number(text)))),
  ].toSorted((one, two) => one - two);
  const say = (limit) => (isDay ? dateOf(limit) : digitsOf(limit));
  const [under, over] = isDay ? ['before', 'after'] : ['under', 'over'];
  const made = (value, words, alone = a(`${called} ${words}`)) => ({
    cell: isDay ? { date: value } : value,
    alone,
    first: a(`${called} ${words}`),
    next: a(`${called} ${words}`),
  });
  if (limits.length === 0)
    return [made(isDay ? 46450 : 1, 'that is filled in'), empty];
  const kinds = [];
  // The first day of a sheet is 1.
  if (!isDay || limits[0] > 1)
    kinds.push(made(limits[0] - 1, `${under} ${say(limits[0])}`));
  for (const [index, limit] of limits.entries()) {
    kinds.push(made(limit, `of ${say(limit)}`, `exactly ${say(limit)}`));
    const next = limits[index + 1];
    if (next === undefined) {
      if (!isDay || limit < LAST_DAY)
        kinds.push(made(limit + 1, `${over} ${say(limit)}`));
    } else if (!isDay || next > limit + 1)
      kinds.push(
        made(
          isDay ? limit + 1 : between(limit, next),
          `${over} ${say(limit)} and ${under} ${say(next)}`,
        ),
      );
  }
  return [...kinds, empty];
}
const quoted = (text) => (text === text.trim() ? text : `"${text}"`);

// Each kind of cell with the rules that fit it, as bits: 1 for the first rule, then 2, 4.
function look(set) {
  const columns = set.columns.map(({ kind }, at) => {
    const conditions = set.rules.map((rule) => conditionAt(rule, at));
    return kindsOf(set, at).map((one) => ({
      ...one,
      bits: conditions.reduce(
        (bits, condition, nr) =>
          fits(kind, condition, one.cell) ? bits | (1 << nr) : bits,
        0,
      ),
    }));
  });
  // Kinds that the same rules fit are one here, with how many there are.
  const groups = columns.map((kinds) => {
    const byBits = new Map();
    for (const one of kinds) {
      const found = byBits.get(one.bits);
      if (found) found.count += 1;
      else byBits.set(one.bits, { ...one, count: 1 });
    }
    return [...byBits.values()];
  });
  const cases = groups.reduce(
    (all, group) =>
      all.flatMap(({ bits, count, kinds }) =>
        group.map((one) => ({
          bits: bits & one.bits,
          count: count * one.count,
          kinds: [...kinds, one],
        })),
      ),
    [{ bits: 2 ** set.rules.length - 1, count: 1, kinds: [] }],
  );
  return { columns, cases };
}
const looked = new WeakMap();
const NONE = { columns: [], cases: [] };
function workOut(set) {
  if (isTotal(set) || !isWorkable(set)) return NONE;
  if (!looked.has(set)) looked.set(set, look(set));
  return looked.get(set);
}

function sayCase(kinds) {
  const used = kinds.filter(({ first }) => first);
  if (used.length < 2) return (used[0] ?? kinds[0]).alone;
  const [one, ...others] = used;
  const more = others.map(({ next }) => next);
  return `${one.first} with ${[more.slice(0, -1).join(', '), more.at(-1)].filter(Boolean).join(' and ')}`;
}

// R9: every kind of case that no rule covers, or the first few.
export function uncovered(set, most = Infinity) {
  const { columns, cases } = workOut(set);
  if (!cases.some(({ bits }) => bits === 0)) return [];
  const found = [];
  const walk = (at, bits, kinds) => {
    if (found.length >= most) return;
    if (at === columns.length) {
      if (bits === 0)
        found.push({
          cells: kinds.map(({ cell }) => cell),
          words: sayCase(kinds),
        });
      return;
    }
    for (const one of columns[at])
      walk(at + 1, bits & one.bits, [...kinds, one]);
  };
  walk(0, 2 ** set.rules.length - 1, []);
  return found;
}
export const uncoveredCount = (set) =>
  workOut(set)
    .cases.filter(({ bits }) => bits === 0)
    .reduce((sum, { count }) => sum + count, 0);

const lowest = (bits) => 31 - Math.clz32(bits & -bits);
const or = (numbers) =>
  numbers
    .map((number) => `rule ${number}`)
    .join(', ')
    .replace(/, (?=[^,]*$)/, ' or ');
// Between 10 and 5 can't be.
function crossed(set, rule) {
  for (const [at, { kind }] of set.columns.entries()) {
    const { op, a: low, b: high } = conditionAt(rule, at);
    const isDay = kind === 'date';
    const size = isDay ? daysOf : Number;
    if (op === 'between' && size(low) > size(high))
      return `, because ${low.trim()} is ${isDay ? 'after' : 'more than'} ${high.trim()}`;
  }
  return '';
}
// R10: the rules that no case gets to.
export function never(set) {
  const { cases } = workOut(set);
  if (cases.length === 0) return [];
  return set.rules.flatMap((_, index) => {
    const own = cases.filter(({ bits }) => bits & (1 << index));
    const number = numberOf(set, index);
    if (own.length === 0)
      return [
        {
          number,
          by: [],
          words: `Rule ${number} never fits${crossed(set, set.rules[index])}.`,
        },
      ];
    if (own.some(({ bits }) => lowest(bits) === index)) return [];
    const one = set.rules
      .slice(0, index)
      .findIndex((_rule, earlier) =>
        own.every(({ bits }) => bits & (1 << earlier)),
      );
    const by =
      one === -1
        ? [...new Set(own.map(({ bits }) => lowest(bits) + 1))].toSorted(
            (first, second) => first - second,
          )
        : [one + 1];
    const named = by.map((earlier) => numberOf(set, earlier - 1));
    return [
      {
        number,
        by: named,
        words: `Rule ${number} is never reached. Everything that fits it already fits ${or(named)}.`,
      },
    ];
  });
}

const sayCell = (cell) => {
  if (cell === null) return 'An empty cell';
  if (typeof cell === 'object') return dateOf(Math.floor(cell.date));
  return typeof cell === 'number' ? digitsOf(cell) : quoted(cell);
};
const sayAnswer = ({ answer, answerKind }, isQuoted) => {
  if (answerKind === 'cell') return `what is in ${asCell(answer)}`;
  return isQuoted && answerKind === 'text' ? `"${answer}"` : answer.trim();
};
// R10: two rules that fit the same case and give something else, each pair once.
export function twoFit(set) {
  const { cases } = workOut(set);
  const pairs = new Map();
  for (const { bits, kinds } of cases) {
    if (bits === 0) continue;
    const first = lowest(bits);
    for (let second = first + 1; second < set.rules.length; second += 1) {
      const key = `${first} ${second}`;
      if (!(bits & (1 << second)) || pairs.has(key)) continue;
      const [one, other] = [set.rules[first], set.rules[second]];
      if (one.answer === other.answer && one.answerKind === other.answerKind)
        continue;
      const cells = kinds.map(({ cell }) => cell);
      const used = kinds.filter((kind) => kind.first);
      const what =
        used.length < 2
          ? sayCell((used[0] ?? kinds[0]).cell)
          : sayCase(kinds).replace(/^./, (letter) => letter.toUpperCase());
      pairs.set(key, {
        cells,
        first: numberOf(set, first),
        second: numberOf(set, second),
        words: `${what} fits rule ${numberOf(set, first)} and rule ${numberOf(set, second)}. The first one wins, so it gets ${sayAnswer(one)}.`,
      });
    }
  }
  return [...pairs.values()].toSorted(
    (one, two) => one.first - two.first || one.second - two.second,
  );
}

const SIZES = ['is', 'not', 'under', 'most', 'over', 'least', 'between'];
// R11: the rule that an empty cell gets, though it is not about empty cells: { rule,
// words, isSize }. isSize: because empty counts as 0. Or null.
export function emptyGets(set) {
  if (isTotal(set)) {
    if (!isWorkable(set)) return null;
    const all = set.columns.flatMap((_, at) => {
      const { op, a: value } = conditionAt(set.rules[0], at);
      return op === 'not'
        ? [`${sayEmpty(set, at)} isn't ${value.trim()} either`]
        : [];
    });
    if (all.length === 0) return null;
    const words = all.map((one, nr) =>
      nr === 0 ? one : one.replace(/^A/, 'a'),
    );
    return {
      rule: 1,
      isSize: false,
      words: `${[words.slice(0, -1).join(', '), words.at(-1)].filter(Boolean).join(', and ')}, so ${all.length === 1 ? 'it counts' : 'those count'}.`,
    };
  }
  const { cases } = workOut(set);
  const places = set.columns
    .map((_, at) => at)
    .toSorted(
      (one, two) =>
        (set.columns[one].kind === 'text') - (set.columns[two].kind === 'text'),
    );
  for (const at of places) {
    const { kind } = set.columns[at];
    const conditions = set.rules.map((rule) => conditionAt(rule, at));
    const own = conditions.reduce(
      (bits, condition, nr) =>
        fits(kind, condition, null) ? bits | (1 << nr) : bits,
      0,
    );
    // The others can have anything in them.
    const rest = others(set, at, cases);
    for (const bits of rest) {
      const both = bits & own;
      if (both === 0) continue;
      const rule = lowest(both);
      if (!SIZES.includes(conditions[rule].op)) continue;
      // Without an answer there is nothing to say yet.
      if (!hasAnswer(set.rules[rule])) return null;
      const isSize = kind !== 'text';
      // With another column, that one has to fit too.
      const gets = `so it ${set.columns.length > 1 ? 'can get' : 'gets'} ${sayAnswer(set.rules[rule], true)}.`;
      return {
        rule: numberOf(set, rule),
        at,
        isSize,
        words: isSize
          ? `${sayEmpty(set, at)} counts as 0, ${gets}`
          : `${sayEmpty(set, at)} isn't ${quoted(conditions[rule].a)}, ${gets}`,
      };
    }
  }
  return null;
}
// What a text in a column of numbers or dates can get, when there are more columns:
// { at, rule }, for a rule about a size, because a text counts as larger than all of them.
// rule is null when it can fit no rule. Or null.
export function textGets(set) {
  const { cases } = workOut(set);
  let none = null;
  for (const [at, { kind }] of set.columns.entries()) {
    if (kind === 'text') continue;
    const conditions = set.rules.map((rule) => conditionAt(rule, at));
    const own = conditions.reduce(
      (bits, condition, nr) =>
        fits(kind, condition, 'n/a') ? bits | (1 << nr) : bits,
      0,
    );
    for (const bits of others(set, at, cases)) {
      const both = bits & own;
      if (both === 0) none ??= { at, rule: null };
      else if (SIZES.includes(conditions[lowest(both)].op))
        return { at, rule: set.rules[lowest(both)] };
    }
  }
  return none;
}
const sayEmpty = ({ columns }, at) =>
  columns.length === 1
    ? 'An empty cell'
    : `An empty ${small(columns[at].name)}`;
// The rules that fit the other columns, for every combination of them.
function others(set, at, cases) {
  if (cases.length === 0) return [];
  const all = 2 ** set.rules.length - 1;
  const { columns } = workOut(set);
  return columns.reduce(
    (found, kinds, index) =>
      index === at
        ? found
        : [
            ...new Set(
              found.flatMap((bits) => kinds.map((one) => bits & one.bits)),
            ),
          ],
    [all],
  );
}

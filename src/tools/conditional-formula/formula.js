// The formula for a rule set. R8 and R13 in specs/conditional-formula.md. Every special case
// was tried in Excel on 30 December 2026.
import { isFilled } from '../../lib/sheet/work.js';
import { daysOf, digitsOf, LAST_DAY, shiftDate } from './conditions.js';
import {
  columnGap,
  conditionAt,
  isTotal,
  isWorkable,
  hasAnswer,
  leavesOutDay,
  otherwiseOf,
  readCell,
  readRange,
  rulesOf,
} from './parts.js';

export const MOST_CHARACTERS = 8192;
export const FORMULAS = {
  ifs: {
    name: 'IFS',
    worksIn: 'Excel 2019 or newer, Microsoft 365, Google Sheets',
  },
  if: {
    name: 'IF in IF',
    worksIn:
      'Excel 2007 or newer, Google Sheets. Older ones take only 7 levels',
  },
  total: { worksIn: 'Every version since Excel 2007, Google Sheets' },
};

const text = (words) => `"${words.replaceAll('"', '""')}"`;
const addressOf = ({ letters, row }, isFixed, isWhole) =>
  isFixed
    ? `$${letters}${isWhole ? '' : `$${row}`}`
    : `${letters}${isWhole ? '' : row}`;
const sheetOf = ({ sheet }) => (sheet ? `${sheet}!` : '');

// What writes the parts: between them, a number, a date, a call and a cell.
function writer(set) {
  const isComma = set.semicolon === 'yes';
  const call = (name, ...parts) =>
    `${name}(${parts.join(isComma ? ';' : ',')})`;
  const number = (value) =>
    isComma ? value.trim().replace('.', ',') : value.trim();
  const date = (value) =>
    call(
      'DATE',
      ...value
        .trim()
        .split('-')
        .map((part) => digitsOf(Number(part))),
    );
  // The day after, also behind the last day there is.
  const next = (value) =>
    daysOf(value) >= LAST_DAY ? `${date(value)}+1` : date(shiftDate(value, 1));
  const cell = (typed, isFixed) => {
    const one = readCell(typed);
    // A $ that was typed stays.
    if (!isFixed)
      return typed.trim().replace(/[a-z$\d]+$/i, (own) => own.toUpperCase());
    return `${sheetOf(one)}${addressOf(one, true)}`;
  };
  const range = (typed) => {
    const one = readRange(typed);
    if (set.copies !== 'yes')
      return typed
        .trim()
        .replace(/[a-z$\d]+:[a-z$\d]+$/i, (own) => own.toUpperCase());
    const { first, last, isWhole } = one;
    return `${sheetOf(one)}${addressOf(first, true, isWhole)}:${addressOf(last, true, isWhole)}`;
  };
  return { call, number, date, next, cell, range };
}

// The size of a condition in signs: [[sign, value]], where a date takes the whole day.
function sizesOf({ kind }, { op, a, b }, { number, date, next }) {
  if (kind === 'date')
    return {
      is: () => [
        ['>=', date(a)],
        ['<', next(a)],
      ],
      under: () => [['<', date(a)]],
      most: () => [['<', next(a)]],
      over: () => [['>=', next(a)]],
      least: () => [['>=', date(a)]],
      between: () => [
        ['>=', date(a)],
        ['<', next(b)],
      ],
    }[op]();
  return {
    is: () => [['=', number(a)]],
    not: () => [['<>', number(a)]],
    under: () => [['<', number(a)]],
    most: () => [['<=', number(a)]],
    over: () => [['>', number(a)]],
    least: () => [['>=', number(a)]],
    between: () => [
      ['>=', number(a)],
      ['<=', number(b)],
    ],
  }[op]();
}

// The parts of a condition in a label, all of which have to be true.
function tests(column, condition, write) {
  const cell = write.cell(column.cell);
  const { op, a } = condition;
  if (op === 'any') return [];
  if (op === 'blank') return [`${cell}=""`];
  if (op === 'filled') return [`${cell}<>""`];
  if (column.kind === 'text')
    return [`${cell}${op === 'is' ? '=' : '<>'}${text(a)}`];
  if (column.kind === 'date' && op === 'not')
    return [
      write.call('OR', `${cell}<${write.date(a)}`, `${cell}>=${write.next(a)}`),
    ];
  return sizesOf(column, condition, write).map(
    ([sign, value]) => `${cell}${sign}${value}`,
  );
}
function label(set, write) {
  const rules = set.rules.map((rule) => {
    const parts = set.columns.flatMap((column, at) =>
      tests(column, conditionAt(rule, at), write),
    );
    const test =
      parts.length === 0
        ? 'TRUE'
        : parts.length === 1
          ? parts[0]
          : write.call('AND', ...parts);
    return { test, gives: answer(rule, set, write) };
  });
  const otherwise = otherwiseOf(set);
  const last = otherwise && answer(otherwise, set, write);
  const ifs = write.call(
    'IFS',
    ...rules.flatMap(({ test, gives }) => [test, gives]),
    ...(last === null ? [] : ['TRUE', last]),
  );
  const nested = rules.reduceRight(
    (inside, { test, gives }) =>
      write.call('IF', test, gives, ...(inside === null ? [] : [inside])),
    last,
  );
  return [
    { id: 'ifs', formula: `=${ifs}` },
    { id: 'if', formula: `=${nested}` },
  ];
}
function answer({ answer: words, answerKind }, set, write) {
  if (answerKind === 'number') return write.number(words);
  if (answerKind === 'cell') return write.cell(words, set.sameCell === 'yes');
  return text(words);
}

// Whether a range has more than one column.
const isWide = (cell) => {
  const [from, to = from] = cell
    .replace(/^.*!/, '')
    .replaceAll('$', '')
    .match(/[A-Z]+/gi);
  return from.toUpperCase() !== to.toUpperCase();
};

// In COUNTIFS, a ~ only has a meaning when there is a * or a ? too.
const literal = (words) =>
  /[*?]/.test(words) ? words.replace(/[~*?]/g, '~$&') : words;
// A condition of a total: pairs of a range and what it has to be.
function pairs(column, condition, write) {
  const range = write.range(column.cell);
  const { op, a } = condition;
  const pair = (words) => [range, words];
  if (op === 'any') return [];
  if (op === 'blank') return pair('""');
  if (op === 'filled') return pair('"<>"');
  if (column.kind === 'text') {
    const words = literal(a);
    return pair(
      text(
        op === 'not'
          ? `<>${words}`
          : /^[=<>]/.test(words)
            ? `=${words}`
            : words,
      ),
    );
  }
  return sizesOf(column, condition, write).flatMap(([sign, value]) =>
    pair(
      column.kind === 'date'
        ? `"${sign}"&${value}`
        : `"${sign === '=' ? '' : sign}${value}"`,
    ),
  );
}
const NAMES = { sum: 'SUMIFS', count: 'COUNTIFS', average: 'AVERAGEIFS' };
function total(set, write) {
  const [rule] = set.rules;
  const add = set.total === 'count' ? [] : [write.range(set.add)];
  const all = set.columns.map((column, at) => ({
    column,
    condition: conditionAt(rule, at),
  }));
  // One pair can't leave out a day, so those days are taken off.
  const isDay = ({ column, condition }) =>
    column.kind === 'date' && condition.op === 'not';
  const usual = all
    .filter((one) => !isDay(one))
    .flatMap(({ column, condition }) => pairs(column, condition, write));
  const days = all
    .filter(isDay)
    .map(({ column, condition }) =>
      pairs(column, { ...condition, op: 'is' }, write),
    );
  // COUNTIFS looks at every cell, also of a range of more than one column.
  const cellsOf = (cell) =>
    ['ROWS', ...(isWide(cell) ? ['COLUMNS'] : [])]
      .map((name) => write.call(name, write.range(cell)))
      .join('*');
  const every = () =>
    set.total === 'count'
      ? cellsOf(set.columns[0].cell)
      : write.call(set.total === 'sum' ? 'SUM' : 'AVERAGE', ...add);
  const term = (parts) =>
    parts.length === 0
      ? every()
      : write.call(NAMES[set.total], ...add, ...parts);
  // Of two days, a row with both is taken off twice, so it is added once.
  const terms = days.reduce(
    (found, day) => [
      ...found,
      ...found.map(({ sign, parts }) => ({
        sign: sign === '-' ? '+' : '-',
        parts: [...parts, ...day],
      })),
    ],
    [{ sign: '', parts: usual }],
  );
  return [
    {
      id: 'total',
      formula: `=${terms.map(({ sign, parts }) => `${sign}${term(parts)}`).join('')}`,
    },
  ];
}

const many = (count, one) =>
  `${count.toLocaleString('en-US')} ${one}${count === 1 ? '' : 's'}`;
// R1: what is wrong with the ranges of a total, in words, or null.
export function rangesProblem(set) {
  if (!isTotal(set)) return null;
  const ranges = set.columns.map(({ cell }) => cell);
  if (set.total !== 'count') {
    if (!isFilled(set.add))
      return `Which numbers do you want to ${set.total === 'sum' ? 'add up' : 'average'}? Write the range, such as C2:C500.`;
    if (!readRange(set.add))
      return `"${set.add.trim()}" isn't a range. Write it as C2:C500, or C:C.`;
    ranges.push(set.add);
  }
  const read = ranges
    .map((typed) => ({ typed: typed.trim(), ...readRange(typed) }))
    .filter(({ rows }) => rows);
  const [first, ...others] = read;
  for (const other of others) {
    if (first.columns !== other.columns)
      return `${first.typed} has ${many(first.columns, 'column')} and ${other.typed} has ${other.columns}. They have to be the same.`;
    if (first.rows !== other.rows) {
      const size = (one, words) =>
        one.isWhole
          ? `${one.typed} is a whole column`
          : `${one.typed} has ${words}`;
      return `${size(first, many(first.rows, 'row'))} and ${size(other, first.isWhole ? many(other.rows, 'row') : other.rows.toLocaleString('en-US'))}. They have to be the same.`;
    }
  }
  return null;
}
// The place of the column whose range has another size than most, or -1 for the numbers.
export function oddRange(set) {
  const sizes = (by) => ({
    all: set.columns.map(({ cell }) => readRange(cell)?.[by]),
    add: set.total === 'count' ? null : (readRange(set.add)?.[by] ?? null),
  });
  const wide = sizes('columns');
  const isWide =
    new Set([...wide.all, ...(wide.add === null ? [] : [wide.add])]).size > 1;
  const { all, add } = isWide ? wide : sizes('rows');
  if (set.total !== 'count' && add === null) return -1;
  const rows = [...all, ...(add === null ? [] : [add])];
  // One column is usual, whatever the others have.
  const usual = isWide
    ? Math.min(...rows)
    : rows.toSorted(
        (one, two) =>
          rows.filter((row) => row === two).length -
          rows.filter((row) => row === one).length,
      )[0];
  const place = all.findLastIndex((row) => row !== usual);
  return place === -1 && add === usual ? all.length - 1 : place;
}

// The formulas: { id, name, formula, worksIn }. None while something isn't finished, and
// none that is longer than Excel takes.
export function writeAll(set) {
  if (columnGap(set) || !isWorkable(set)) return [];
  if (isTotal(set)) {
    if (rangesProblem(set)) return [];
    if (set.total === 'average' && leavesOutDay(set)) return [];
  } else if (!rulesOf(set).every(hasAnswer)) return [];
  const write = writer(set);
  const made = isTotal(set) ? total(set, write) : label(set, write);
  return made.map((one) => ({
    name: NAMES[set.total],
    ...FORMULAS[one.id],
    ...one,
  }));
}
export const formulasFor = (set) =>
  writeAll(set).filter(({ formula }) => formula.length <= MOST_CHARACTERS);

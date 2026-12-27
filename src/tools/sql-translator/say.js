// The values and conditions of a query in words. Rule R11 in specs/sql-translator.md.
import { unitOf } from '../../lib/sql/statement.js';
import {
  dateWords,
  inTicks,
  isDateName,
  isNumberName,
  listOf,
  oneOf,
  plain,
  textWords,
  withA,
} from './names.js';

// Its name, with the short one behind it when the table is there twice.
export const tableWords = ({ name, alias }, all) => {
  const isTwice =
    all.filter((one) => one.name?.toLowerCase() === name?.toLowerCase())
      .length > 1;
  if (!name) return plain(alias);
  return isTwice && alias ? `${plain(name)} (${plain(alias)})` : plain(name);
};

const TOTALS = {
  SUM: 'the total of',
  AVG: 'the average of',
  MIN: 'the lowest',
  MAX: 'the highest',
};
const LISTS = ['STRING_AGG', 'GROUP_CONCAT', 'LISTAGG', 'ARRAY_AGG'];
export const isTotal = ({ kind, name }) =>
  kind === 'call' &&
  (Boolean(TOTALS[name]) || ['COUNT', 'COUNT_BIG', ...LISTS].includes(name));

const RANKS = {
  ROW_NUMBER: 'the row number',
  RANK: 'the rank',
  DENSE_RANK: 'the rank without gaps',
  PERCENT_RANK: 'the rank from 0 to 1',
  CUME_DIST: 'the share of rows up to this one',
};

const TYPES = [
  [
    /^(?:tiny|small|big|medium)?int(?:eger)?\d?\b|^(?:un)?signed|^serial/,
    'a whole number',
  ],
  [/^(?:decimal|numeric|float|real|double|money|number)/, 'a number'],
  [/^text in /, 'text'],
  [/^(?:n?(?:var)?char|character|text|string)/, 'text'],
  [/^(?:timestamp|(?:small)?datetime)/, 'a date and time'],
  [/^date\b/, 'a date'],
  [/^time\b/, 'a time'],
  [/^(?:bool|bit\b)/, 'true or false'],
];
const typeWords = (type) =>
  TYPES.find(([form]) => form.test(type))?.[1] ?? inTicks(type);

const many = (number, unit) => `${number} ${unit}${number === '1' ? '' : 's'}`;
const isNumber = (value) => value?.kind === 'number';
const isMinus = (value) => value?.kind === 'minus' && isNumber(value.value);

// Every value directly inside this one. Not those of a query inside it.
export function insideOf(value) {
  const { kind } = value;
  if (kind === 'case') {
    const { of, whens, other } = value;
    return [
      of,
      ...whens.flatMap(({ when, then }) => [when, then]),
      other,
    ].filter(Boolean);
  }
  if (kind === 'window') {
    const { call, window } = value;
    return [
      ...call.args,
      ...(window.by ?? []),
      ...(window.order ?? []).map((one) => one.value),
    ];
  }
  if (kind === 'call') return [...value.args, value.filter].filter(Boolean);
  if (value.all) return value.all;
  return [
    value.value,
    value.left,
    value.right,
    value.low,
    value.high,
    value.pattern,
    ...(value.list ?? []),
  ].filter((one) => one?.kind);
}

export const holds = (value, test) =>
  test(value) || insideOf(value).some((one) => holds(one, test));

// raw(part): the query as it was typed there. tables: [{ name, alias }] that a column can
// belong to, with those of a query around it. windows: { [name]: window }, those with a
// name. isTwice(name): whether a column with this name is there from two tables. Returns { value, condition, order, sortOf, isNumeric, isDate }.
export function speaker(
  raw,
  tables,
  { around = [], windows = {}, isTwice = () => false } = {},
) {
  const isAlone = tables.length < 2;
  // The table behind o in o.total.
  const tableOf = (name) => {
    const same = (one) => one?.toLowerCase() === name.toLowerCase();
    const found = [...tables, ...around].find(({ alias, name: own }) =>
      same(alias || own),
    );
    return found ? tableWords(found, [...tables, ...around]) : plain(name);
  };
  const columnWords = ({ names }) => {
    const own = plain(names.at(-1));
    return names.length > 1 && isTwice(names.at(-1))
      ? `${own} of ${tableOf(names.at(-2))}`
      : own;
  };

  const isDate = (one) =>
    one.kind === 'now' ||
    (one.kind === 'column' && isDateName(one.names.at(-1))) ||
    (one.kind === 'text' && Boolean(dateWords(one.text))) ||
    (one.kind === 'cast' &&
      /^(?:date|timestamp|datetime|smalldatetime)/.test(one.type)) ||
    (one.kind === 'sum' &&
      (one.left.kind === 'span' ||
        one.right.kind === 'span' ||
        isDate(one.left)) &&
      !(isDate(one.left) && isDate(one.right))) ||
    (one.kind === 'call' &&
      (/^(?:DATE|DATE_TRUNC|DATETRUNC|DATEADD|DATE_ADD|DATE_SUB|EOMONTH|LAST_DAY)$/.test(
        one.name,
      ) ||
        (['MIN', 'MAX', 'COALESCE'].includes(one.name) &&
          one.args.some(isDate))));

  const isNumeric = (one) =>
    isNumber(one) ||
    (one.kind === 'column' && isNumberName(one.names.at(-1))) ||
    one.kind === 'minus' ||
    (one.kind === 'sum' && one.sign !== '||' && !isDate(one)) ||
    (one.kind === 'cast' && /number/.test(typeWords(one.type))) ||
    (one.kind === 'call' &&
      /^(?:COUNT|COUNT_BIG|SUM|AVG|ROUND|ABS|FLOOR|CEIL|CEILING|LENGTH|LEN|DATEDIFF|EXTRACT|DATE_PART|DATEPART|YEAR|MONTH|DAY)$/.test(
        one.name,
      )) ||
    (['MIN', 'MAX', 'COALESCE'].includes(one.name) &&
      one.args.some(isNumeric)) ||
    (one.kind === 'window' &&
      (Boolean(RANKS[one.call.name]) || isNumeric(one.call)));

  // The words, in parentheses when they are a sum in a larger one.
  const inSum = (one) =>
    one.isGrouped && one.kind === 'sum' ? `(${value(one)})` : value(one);

  function spanWords({ number, unit }) {
    return typeof number === 'string'
      ? many(number, unit)
      : `${value(number)} ${unit}s`;
  }
  const moved = (span, isBack, from) =>
    `${span} ${isBack ? 'before' : 'after'} ${value(from)}`;

  const SIGNS = { '+': 'plus', '-': 'minus', '*': 'times', '/': 'divided by' };
  function sumWords({ sign, left, right }) {
    if (sign === '||') return `${putTogether([left, right])}`;
    if (sign === '%') {
      return `what is left of ${inSum(left)} divided by ${inSum(right)}`;
    }
    if (right.kind === 'span' && (sign === '-' || sign === '+')) {
      return moved(spanWords(right), sign === '-', left);
    }
    if (isNumber(right) && isDate(left) && (sign === '-' || sign === '+')) {
      return moved(many(right.text, 'day'), sign === '-', left);
    }
    return `${inSum(left)} ${SIGNS[sign]} ${inSum(right)}`;
  }
  // a || ' ' || b is one list.
  const putTogether = (parts) => {
    const all = parts.flatMap((one) =>
      one.kind === 'sum' && one.sign === '||' ? joinedIn(one) : [one],
    );
    return `${listOf(all.map(value))} put together`;
  };
  const joinedIn = ({ left, right }) =>
    [left, right].flatMap((one) =>
      one.kind === 'sum' && one.sign === '||' ? joinedIn(one) : [one],
    );

  const unitIn = (one) => {
    if (one?.kind === 'text' || one?.kind === 'word') return unitOf(one.text);
    if (one?.kind === 'column') return unitOf(one.names.at(-1));
    return undefined;
  };

  // Functions, by name. Each gives its words, or undefined when it is used in another
  // way than expected.
  const CALLS = {
    CONCAT: (args) => args.length > 1 && putTogether(args),
    NOW: () => 'now',
    GETDATE: () => 'now',
    SYSDATETIME: () => 'now',
    CURDATE: () => 'today',
    DATE_TRUNC: ([unit, of]) =>
      of && unitIn(unit) && `the ${unitIn(unit)} of ${value(of)}`,
    DATEADD: ([unit, number, of]) => {
      if (!of || !unitIn(unit)) return undefined;
      const isBack = isMinus(number);
      const amount = isBack ? number.value : number;
      const words = isNumber(amount)
        ? many(amount.text, unitIn(unit))
        : `${value(amount)} ${unitIn(unit)}s`;
      return moved(words, isBack, of);
    },
    DATE_ADD: ([of, span]) =>
      span?.kind === 'span' && moved(spanWords(span), false, of),
    DATE_SUB: ([of, span]) =>
      span?.kind === 'span' && moved(spanWords(span), true, of),
    DATEDIFF: (args) => {
      if (args.length === 2) {
        return `the number of days from ${value(args[1])} to ${value(args[0])}`;
      }
      const unit = unitIn(args[0]);
      return (
        unit &&
        args.length === 3 &&
        `the number of ${unit}s from ${value(args[1])} to ${value(args[2])}`
      );
    },
    DATE: ([of]) => of && `the date of ${value(of)}`,
    YEAR: ([of]) => of && `the year of ${value(of)}`,
    MONTH: ([of]) => of && `the month of ${value(of)}`,
    DAY: ([of]) => of && `the day of ${value(of)}`,
    EOMONTH: ([of, more]) =>
      of && !more && `the last day of the month of ${value(of)}`,
    COALESCE: (args) =>
      args.length === 2
        ? `${value(args[0])}, or ${value(args[1])} when it is empty`
        : args.length > 2 &&
          `the first of ${listOf(args.map(value))} that isn't empty`,
    NULLIF: ([a, b]) => b && `${value(a)}, or empty when it is ${value(b)}`,
    UPPER: ([of]) => of && `${value(of)} in capitals`,
    LOWER: ([of]) => of && `${value(of)} in small letters`,
    TRIM: ([of, more]) =>
      of && !more && `${value(of)} without spaces around it`,
    LENGTH: ([of]) => of && `the number of characters in ${value(of)}`,
    LEFT: ([of, number]) =>
      number && `the first ${many(value(number), 'character')} of ${value(of)}`,
    RIGHT: ([of, number]) =>
      number && `the last ${many(value(number), 'character')} of ${value(of)}`,
    SUBSTRING: ([of, from, number]) =>
      number &&
      `${many(value(number), 'character')} of ${value(of)} from number ${value(from)}`,
    REPLACE: ([of, from, to]) =>
      to &&
      (to.kind === 'text' && to.text === ''
        ? `${value(of)} without ${quoted(from)}`
        : `${value(of)} with ${quoted(from)} replaced by ${quoted(to)}`),
    ROUND: ([of, number]) => {
      if (!of) return undefined;
      const isWhole = !number || (isNumber(number) && number.text === '0');
      const to = isWhole ? 'a whole number' : many(value(number), 'decimal');
      return `${value(of)} rounded to ${to}`;
    },
    FLOOR: ([of]) => of && `${value(of)} rounded down`,
    CEIL: ([of]) => of && `${value(of)} rounded up`,
    ABS: ([of]) => of && `${value(of)} without its minus sign`,
    GREATEST: (args) =>
      args.length > 1 && `the highest of ${listOf(args.map(value))}`,
    LEAST: (args) =>
      args.length > 1 && `the lowest of ${listOf(args.map(value))}`,
    IF: ([when, a, b]) =>
      b && `${value(a)} when ${condition(when)}, and otherwise ${value(b)}`,
  };
  Object.assign(CALLS, {
    ISNULL: CALLS.COALESCE,
    IFNULL: CALLS.COALESCE,
    NVL: CALLS.COALESCE,
    LEN: CALLS.LENGTH,
    CHAR_LENGTH: CALLS.LENGTH,
    SUBSTR: CALLS.SUBSTRING,
    CEILING: CALLS.CEIL,
    DATETRUNC: CALLS.DATE_TRUNC,
    EXTRACT: CALLS.DATE_TRUNC,
    DATEPART: CALLS.DATE_TRUNC,
    DATE_PART: CALLS.DATE_TRUNC,
    LAST_DAY: CALLS.EOMONTH,
    IIF: CALLS.IF,
    CURRENT_TIMESTAMP: CALLS.NOW,
  });
  const quoted = (one) =>
    one.kind === 'text' && one.text ? `"${one.text}"` : value(one);

  // [the words before what is counted or added up, and what]
  function totalWords({ name, args, isDistinct }) {
    const [of] = args;
    if (name === 'COUNT' || name === 'COUNT_BIG') {
      if (!of || of.kind === 'star' || isNumber(of)) {
        const isPlural = isAlone && tables[0]?.name && oneOf(tables[0].name);
        return `the number of ${isPlural ? plain(tables[0].name) : 'rows'}`;
      }
      return isDistinct
        ? `the number of different values of ${listOf(args.map(value))}`
        : `the number of rows with ${withA(value(of))}`;
    }
    if (LISTS.includes(name)) return `all values of ${value(of)} in one text`;
    const words = isDate(of) && TIMES[name] ? TIMES[name] : TOTALS[name];
    // "The earliest ordered on" is no English.
    const isOdd = isDate(of) && TIMES[name] && / (?:on|at)$/.test(value(of));
    return `${words} ${isOdd ? 'value of ' : ''}${isDistinct ? 'the different values of ' : ''}${value(of)}`;
  }
  const TIMES = { MIN: 'the earliest', MAX: 'the latest' };

  function callWords(call, isInWindow) {
    if (isTotal(call) && call.args.length > 0) {
      const only =
        call.filter && !isInWindow
          ? `, only where ${condition(call.filter)}`
          : '';
      return totalWords(call) + only;
    }
    const known =
      Object.hasOwn(CALLS, call.name) &&
      !call.isDistinct &&
      call.args.every(({ kind }) => kind !== 'star') &&
      CALLS[call.name](call.args);
    return known || `the result of ${inTicks(rawLine(call))}`;
  }
  const rawLine = (part) => raw(part).replace(/\s+/g, ' ').trim();

  function windowWords({ call, window: own, ...part }) {
    const { name, args } = call;
    const named = own.name && windows[own.name.toLowerCase()];
    if (own.name && !named) return `the result of ${inTicks(rawLine(part))}`;
    const window = named
      ? { ...named, ...(own.order?.length > 0 && { order: own.order }) }
      : own;
    const { by = [], order = [], frame = '' } = window;
    const group =
      by.length === 0
        ? ''
        : ` in each ${by.length === 1 ? value(by[0]).replace(/^the /, '') : `combination of ${listOf(by.map(value))}`}`;
    const sorted = order.length > 0 ? `, by ${orderWords(order)}` : '';
    const back =
      /^ROWS (?:BETWEEN )?(\d+) PRECEDING(?: AND CURRENT ROW)?$/.exec(frame);
    const isSoFar =
      frame === '' ||
      /^(?:ROWS|RANGE) (?:BETWEEN )?UNBOUNDED PRECEDING(?: AND CURRENT ROW)?$/.test(
        frame,
      );
    const isAll = /UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING$/.test(frame);
    if (RANKS[name]) return RANKS[name] + group + sorted;
    if (name === 'NTILE' && args[0]) {
      return `which of ${value(args[0])} equal parts it is in${group && `,${group}`}${sorted}`;
    }
    if ((name === 'LAG' || name === 'LEAD') && args[0]) {
      const [of, number] = args;
      const side = name === 'LAG' ? 'before' : 'after';
      const many_ =
        number && value(number) !== '1' ? `${value(number)} rows` : 'the row';
      return `${value(of)} of ${many_} ${side} it${group}${sorted}`;
    }
    if ((name === 'FIRST_VALUE' || name === 'LAST_VALUE') && args[0]) {
      const which = name === 'FIRST_VALUE' ? 'first' : 'last';
      return `the ${which} ${value(args[0])}${group}${sorted}`;
    }
    const words = callWords(call, true);
    if (order.length === 0 || isAll) return words + (group || ' over all rows');
    if (back) {
      const rows = back[1] === '1' ? 'the one' : `the ${back[1]}`;
      return `${words} over the row and ${rows} before it${group}${sorted}`;
    }
    if (isSoFar) return `${words} so far${group}${sorted}`;
    return `${words}${group}${sorted}, over ${inTicks(frame)}`;
  }

  function caseWords({ of, whens, other }) {
    const parts = whens.map(({ when, then }) => {
      const test = of ? `${value(of)} is ${value(when)}` : condition(when);
      return `${value(then)} when ${test}`;
    });
    return `${parts.join(', ')}, and otherwise ${other ? value(other) : 'empty'}`;
  }

  function castWords({ value: of, type }) {
    if (/^date\b/.test(type)) {
      const isDay = of.kind === 'call' && /^DATE_?TRUNC$/.test(of.name);
      return isDay ? value(of) : `the date of ${value(of)}`;
    }
    return `${value(of)} as ${typeWords(type)}`;
  }

  function value(one) {
    switch (one.kind) {
      case 'column':
        return columnWords(one);
      case 'text':
        return textWords(one.text);
      case 'number':
        return one.text;
      case 'minus':
        return `-${value(one.value)}`;
      case 'null':
        return 'empty';
      case 'truth':
        return one.isTrue ? 'true' : 'false';
      case 'now':
        return { today: 'today', now: 'now', time: 'the time now' }[one.what];
      case 'span':
        return spanWords(one);
      case 'sum':
        return sumWords(one);
      case 'call':
        return callWords(one);
      case 'window':
        return windowWords(one);
      case 'case':
        return caseWords(one);
      case 'cast':
        return castWords(one);
      case 'collate':
        return `${value(one.value)}, compared by the rules of ${inTicks(one.rules)}`;
      case 'unread':
        return "a part that can't be read";
      case 'query-value':
        return 'the result of a query of its own';
      case 'star':
        return one.table
          ? `every column of ${tableOf(one.table)}`
          : 'every column';
      case 'row':
        return listOf(one.all.map(value));
      case 'word':
        return one.text.toLowerCase();
      default:
        // A condition that is shown as a value.
        return `whether ${condition(one)}`;
    }
  }

  const SIDES = {
    '>': 'more than',
    '<': 'less than',
    '>=': 'at least',
    '<=': 'at most',
  };
  const DATE_SIDES = {
    '>': 'after',
    '<': 'before',
    '>=': 'on or after',
    '<=': 'on or before',
  };
  function existsWords({ query, isNot }) {
    const own =
      query.kind === 'query' && query.withs.length === 0 && query.body;
    const [first, ...others] = (own && own.from) || [];
    return first?.table.kind === 'table' && others.length === 0 && !own.having
      ? `there is ${isNot ? 'no' : 'a'} matching row in ${plain(first.table.name)}`
      : `a query of its own finds ${isNot ? 'no' : 'a'} row`;
  }
  const isOr = (one) => one.kind === 'or';

  function likeWords({ value: of, pattern, isNot, escape }) {
    const words = value(of);
    const text = pattern.kind === 'text' ? pattern.text : null;
    const [, before, middle, after] =
      (!escape && text !== null && /^(%?)([^%_]+)(%?)$/.exec(text)) || [];
    if (!middle) {
      return `${words} ${isNot ? "doesn't fit" : 'fits'} the pattern ${quoted(pattern)}`;
    }
    const does = (yes, no) =>
      `${words} ${isNot ? `doesn't ${no}` : yes} "${middle}"`;
    if (before && after) return does('contains', 'contain');
    if (after) return does('starts with', 'start with');
    if (before) return does('ends with', 'end with');
    return `${words} ${isNot ? "isn't" : 'is'} "${middle}"`;
  }

  function condition(one) {
    const is = one.isNot ? "isn't" : 'is';
    switch (one.kind) {
      case 'and': {
        const parts = one.all.map((part) =>
          isOr(part) ? `(${condition(part)})` : condition(part),
        );
        return parts.length === 2
          ? parts.join(' and ')
          : `${parts.slice(0, -1).join(', and ')}, and ${parts.at(-1)}`;
      }
      case 'or':
        return one.all
          .map((part) =>
            part.kind === 'and' ? `(${condition(part)})` : condition(part),
          )
          .join(' or ');
      case 'not': {
        const { value: of } = one;
        if (of.kind === 'column') return `${value(of)} is false`;
        return of.kind === 'and' || of.kind === 'or'
          ? `not (${condition(of)})`
          : `not (${condition(of)})`;
      }
      case 'compare': {
        const { sign, some, left, right } = one;
        const what =
          some === ''
            ? value(right)
            : `${some === 'ALL' ? 'every' : 'any'} result of a query of its own`;
        if (sign === '=' || sign === '<=>') return `${value(left)} is ${what}`;
        if (sign === '<>' || sign === '!=')
          return `${value(left)} isn't ${what}`;
        const isTime =
          !some && (isDate(right) || (isDate(left) && right.kind !== 'number'));
        return `${value(left)} is ${(isTime ? DATE_SIDES : SIDES)[sign]} ${what}`;
      }
      case 'differs':
        // "IS NOT DISTINCT FROM" is the same as "=", also for empty values.
        return `${value(one.left)} ${one.isNot ? 'is' : "isn't"} ${value(one.right)}, and empty counts as a value`;
      case 'in':
        return one.query
          ? `${value(one.value)} ${is} in the result of a query of its own`
          : `${value(one.value)} ${is} ${listOf(one.list.map(value), 'or')}`;
      case 'between':
        return `${value(one.value)} ${is} from ${value(one.low)} to ${value(one.high)}`;
      case 'like':
        return likeWords(one);
      case 'empty': {
        const words = value(one.value);
        return one.isNot ? `${words} is filled in` : `${words} is empty`;
      }
      case 'is':
        return `${value(one.value)} ${is} ${one.truth ? 'true' : 'false'}`;
      case 'exists':
        return existsWords(one);
      case 'truth':
        return value(one);
      default:
        return `${value(one)} is true`;
    }
  }

  // "highest first", or null when it can't be known what is sorted.
  function sortOf({ value: of, isDown }) {
    if (isDate(of)) return isDown ? 'latest first' : 'earliest first';
    if (isNumeric(of)) return isDown ? 'highest first' : 'lowest first';
    return isDown ? 'from last to first' : null;
  }
  const orderOne = (one) => {
    const sorted = sortOf(one);
    return `${value(one.value)}${sorted ? `, ${sorted}` : ''}`;
  };
  function orderWords(order) {
    return order.map(orderOne).join(', and then by ');
  }

  return {
    condition,
    isDate,
    isNumeric,
    orderOne,
    orderWords,
    sortOf,
    tableOf,
    value,
  };
}

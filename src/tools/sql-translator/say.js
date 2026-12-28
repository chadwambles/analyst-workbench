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
// Other functions that make one value of many rows. They are named as they are.
const OTHER_TOTALS =
  /^(?:STD|STDDEV|STDEVP?|STDDEV_(?:POP|SAMP)|VARIANCE|VARP?|VAR_(?:POP|SAMP)|CORR|COVAR_\w+|REGR_\w+|BOOL_(?:OR|AND)|EVERY|BIT_(?:AND|OR|XOR)|JSONB?_(?:OBJECT_)?AGG|JSON_(?:ARRAY|OBJECT)AGG|XMLAGG|PERCENTILE_(?:CONT|DISC)|MODE|MEDIAN|ANY_VALUE|APPROX_COUNT_DISTINCT|CHECKSUM_AGG|RANGE_AGG)$/;
// And those that make one value of one row.
const PER_ROW =
  /^(?:TO_(?:CHAR|DATE|TIMESTAMP|NUMBER)|FORMAT|[LR]PAD|[LRB]TRIM|INITCAP|SPLIT_PART|STRPOS|POSITION|CHARINDEX|PATINDEX|INSTR|LOCATE|REVERSE|CONCAT_WS|SIGN|POW(?:ER)?|SQRT|EXP|LN|LOG(?:10|2)?|MOD|RANDOM|RAND|NEWID|UUID|GEN_RANDOM_UUID|AGE|DATE_FORMAT|DATENAME|STR_TO_DATE|MAKE_DATE|MAKEDATE|DATEFROMPARTS|WEEK|QUARTER|HOUR|MINUTE|SECOND|DAYNAME|MONTHNAME|WEEKDAY|DAYOF(?:WEEK|MONTH|YEAR)|TIMESTAMPDIFF|UNIX_TIMESTAMP|FROM_UNIXTIME|MD5|SHA[12]?|SHA256|HASHBYTES|JSON_(?:EXTRACT|VALUE|QUERY)|JSONB?_EXTRACT_PATH(?:_TEXT)?|REGEXP_(?:REPLACE|SUBSTR)|TRY_CONVERT|PARSE|TRY_PARSE|CHR|CHAR|ASCII|TRUNC|TRUNCATE|GETUTCDATE|SYSUTCDATETIME|CHOOSE|STUFF|REPLICATE|REPEAT|SPACE|TRANSLATE|QUOTENAME|DATALENGTH|OCTET_LENGTH|UTC_TIMESTAMP)$/;
const LISTS = ['STRING_AGG', 'GROUP_CONCAT', 'LISTAGG', 'ARRAY_AGG'];
export const isTotal = ({ kind, name }) =>
  kind === 'call' &&
  (Boolean(TOTALS[name]) ||
    ['COUNT', 'COUNT_BIG', ...LISTS].includes(name) ||
    OTHER_TOTALS.test(name));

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
// belong to, with those of a query around it (around). windows: { [name]: window }, those with a
// name. isTwice(name): whether a column with this name is there from two tables. Returns { value, condition, order, sortOf, isNumeric, isDate }.
export function speaker(
  raw,
  tables,
  { around = [], windows = {}, isTwice = () => false, database = '' } = {},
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
        // MySQL makes a number of a date there, such as 20270314.
        (isDate(one.left) && database !== 'mysql')) &&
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

  // The words, in parentheses when they are a sum in a larger one. isLeft: more words
  // come behind it, and "the total of price times qty" could be the total of all that.
  const inSum = (one, isLeft) => {
    const words =
      one.kind === 'sum' && !one.isGrouped ? sumWords(one, isLeft) : value(one);
    const isOpen =
      isLeft &&
      ['call', 'cast', 'window'].includes(one.kind) &&
      / (?:of|in|from|to|for|by|as) /.test(words) &&
      !/^the number of \S+$/.test(words);
    const isLong =
      one.kind === 'sum'
        ? one.isGrouped
        : / (?:plus|minus|times|divided by|when|rounded|without) /.test(words);
    return isLong || isOpen ? `(${words})` : words;
  };
  // The words of what more words come behind, such as "rounded to 2 decimals".
  const whole = (one) => {
    const words = value(one);
    return one.kind === 'sum' || one.kind === 'case' || /, or /.test(words)
      ? `(${words})`
      : words;
  };
  // And of what an "or 0 when it is empty" belongs to.
  const within = (one) => {
    const words = value(one);
    return one.kind === 'case' || / when it is /.test(words)
      ? `(${words})`
      : words;
  };

  function spanWords({ number, unit }) {
    return typeof number === 'string'
      ? many(number, unit)
      : isNumber(number)
        ? many(number.text, unit)
        : `${value(number)} ${unit}s`;
  }
  const moved = (span, isBack, from) =>
    `${span} ${isBack ? 'before' : 'after'} ${value(from)}`;

  const SIGNS = { '+': 'plus', '-': 'minus', '*': 'times', '/': 'divided by' };
  // isLeft: more of the sum comes behind it.
  function sumWords({ sign, left, right }, isLeft) {
    if (sign === '||') return `${putTogether([left, right])}`;
    if (sign === '%') {
      return `what is left of ${inSum(left, true)} divided by ${inSum(right)}`;
    }
    if (right.kind === 'span' && (sign === '-' || sign === '+')) {
      return moved(spanWords(right), sign === '-', left);
    }
    if (
      isNumber(right) &&
      isDate(left) &&
      database !== 'mysql' &&
      (sign === '-' || sign === '+')
    ) {
      return moved(many(right.text, 'day'), sign === '-', left);
    }
    return `${inSum(left, true)} ${SIGNS[sign]} ${inSum(right, isLeft)}`;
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

  // A part of a date, without the larger ones. The month number of March is always 3.
  const NUMBERS = {
    month: 'month number',
    quarter: 'quarter number',
    week: 'week number',
    day: 'day of the month',
    hour: 'hour of the day',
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
      of && unitIn(unit) && `the start of the ${unitIn(unit)} of ${value(of)}`,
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
      if (!unit || args.length !== 3) return undefined;
      const [from, to] = [value(args[1]), value(args[2])];
      // December 31 to January 1 is one year there.
      return ['day', 'second'].includes(unit)
        ? `the number of ${unit}s from ${from} to ${to}`
        : `how many times a new ${unit} starts from ${from} to ${to}`;
    },
    DATE: ([of]) => of && `the date of ${value(of)}`,
    EXTRACT: ([unit, of]) => {
      if (!of || !unitIn(unit)) return undefined;
      // The time between two dates has no month, but it has days.
      if (
        (of.kind === 'sum' && !isDate(of)) ||
        (of.kind === 'sum' &&
          of.sign === '-' &&
          of.right.kind !== 'span' &&
          !isNumeric(of.right)) ||
        of.kind === 'span' ||
        (of.kind === 'call' && of.name === 'AGE')
      ) {
        return (
          of.kind === 'sum' &&
          unitIn(unit) === 'day' &&
          `the number of whole days in ${value(of)}`
        );
      }
      return `the ${NUMBERS[unitIn(unit)] ?? unitIn(unit)} of ${value(of)}`;
    },
    YEAR: ([of]) => of && `the year of ${value(of)}`,
    MONTH: ([of]) => of && `the ${NUMBERS.month} of ${value(of)}`,
    DAY: ([of]) => of && `the ${NUMBERS.day} of ${value(of)}`,
    EOMONTH: ([of, more]) =>
      of && !more && `the last day of the month of ${value(of)}`,
    COALESCE: (args) =>
      args.length === 2
        ? `${within(args[0])}, or ${value(args[1])} when it is empty`
        : args.length > 2 &&
          `the first of ${listOf(args.map(value))} that isn't empty`,
    NULLIF: ([a, b]) => b && `${within(a)}, or empty when it is ${value(b)}`,
    UPPER: ([of]) => of && `${whole(of)} in capitals`,
    LOWER: ([of]) => of && `${whole(of)} in small letters`,
    TRIM: ([of, more]) =>
      of && !more && `${value(of)} without spaces around it`,
    CHAR_LENGTH: ([of]) => of && `the number of characters in ${value(of)}`,
    LENGTH: ([of]) =>
      of &&
      `the number of ${database === 'mysql' ? 'bytes' : 'characters'} in ${value(of)}`,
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
    ROUND: ([of, number, how]) => {
      // With a third part, SQL Server can cut off instead of rounding.
      if (!of || how) return undefined;
      const isWhole = !number || (isNumber(number) && number.text === '0');
      const to = isWhole ? 'a whole number' : many(value(number), 'decimal');
      return `${whole(of)} rounded to ${to}`;
    },
    FLOOR: ([of]) => of && `${whole(of)} rounded down`,
    CEIL: ([of]) => of && `${whole(of)} rounded up`,
    ABS: ([of]) => of && `${whole(of)} without its minus sign`,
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

    SUBSTR: CALLS.SUBSTRING,
    CEILING: CALLS.CEIL,
    DATETRUNC: CALLS.DATE_TRUNC,
    DATEPART: CALLS.EXTRACT,
    DATE_PART: CALLS.EXTRACT,
    LAST_DAY: CALLS.EOMONTH,
    IIF: CALLS.IF,
    CURRENT_TIMESTAMP: CALLS.NOW,
  });
  const quoted = (one) =>
    one.kind === 'text' && one.text ? `"${one.text}"` : value(one);

  // [the words before what is counted or added up, and what]
  function totalWords(call) {
    const { name, args, isDistinct, order } = call;
    const [of] = args;
    if (name === 'COUNT' || name === 'COUNT_BIG') {
      if (!of || of.kind === 'star' || isNumber(of)) {
        const isPlural = isAlone && tables[0]?.name && oneOf(tables[0].name);
        return `the number of ${isPlural ? plain(tables[0].name) : 'rows'}`;
      }
      return isDistinct
        ? `the number of different values of ${listOf(args.map(value))}`
        : `the number of rows with ${withA(within(of))}`;
    }
    if (LISTS.includes(name)) {
      const isText = name !== 'ARRAY_AGG';
      const isApart = name === 'STRING_AGG' || name === 'LISTAGG';
      const separator = call.separator ?? (isApart ? args[1] : null);
      const between = separator
        ? `, with ${quoted(separator)} between them`
        : '';
      const sorted = order ? `, sorted by ${orderWords(order)}` : '';
      const parts = isApart ? args.slice(0, 1) : args;
      return `all ${isDistinct ? 'different ' : ''}values of ${listOf(parts.map(value))} in one ${isText ? 'text' : 'list'}${between}${sorted}`;
    }
    if (OTHER_TOTALS.test(name))
      return `the result of ${inTicks(rawLine(call))}`;
    const words = isDate(of) && TIMES[name] ? TIMES[name] : TOTALS[name];
    // "The earliest ordered on" is no English.
    const isOdd = isDate(of) && TIMES[name] && / (?:on|at)$/.test(value(of));
    return `${words} ${isOdd ? 'value of ' : ''}${isDistinct ? 'the different values of ' : ''}${within(of)}`;
  }
  const TIMES = { MIN: 'the earliest', MAX: 'the latest' };

  function callWords(call, isInWindow) {
    if (isTotal(call) && call.args.length > 0) {
      const only =
        call.filter && !isInWindow
          ? `, only where ${condition(call.filter)}`
          : '';
      return totalWords(call) + (OTHER_TOTALS.test(call.name) ? '' : only);
    }
    const known =
      Object.hasOwn(CALLS, call.name) &&
      !call.isDistinct &&
      call.args.every(({ kind }) => kind !== 'star') &&
      CALLS[call.name](call.args);
    return known || `the result of ${inTicks(rawLine(call))}`;
  }
  const rawLine = (part) => raw(part).replace(/\s+/g, ' ').trim();

  function windowWords(one) {
    const { filter } = one.call;
    return `${windowOnly(one)}${filter ? `, only where ${condition(filter)}` : ''}`;
  }
  function windowOnly({ call, window: own, ...part }) {
    const { name, args } = call;
    const named = own.name && windows[own.name.toLowerCase()];
    if (own.name && !named) return `the result of ${inTicks(rawLine(part))}`;
    const window = named
      ? {
          ...named,
          ...(own.order?.length > 0 && { order: own.order }),
          ...(own.frame && { frame: own.frame }),
        }
      : own;
    const { by = [], order = [], frame = '' } = window;
    const group =
      by.length === 0
        ? ''
        : ` in each ${by.length === 1 ? shown(by[0]).replace(/^the /, '') : `combination of ${listOf(by.map(shown))}`}`;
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
      const [of, number, other] = args;
      const side = name === 'LAG' ? 'before' : 'after';
      const many_ =
        number && value(number) !== '1' ? `${value(number)} rows` : 'the row';
      const none = other ? `, or ${value(other)} when there is none` : '';
      return `${value(of)} of ${many_} ${side} it${group}${sorted}${none}`;
    }
    if ((name === 'FIRST_VALUE' || name === 'LAST_VALUE') && args[0]) {
      const which = name === 'FIRST_VALUE' ? 'first' : 'last';
      // By itself it looks no further than the row and those equal to it.
      const far =
        name === 'LAST_VALUE' && order.length > 0 && isSoFar ? ' so far' : '';
      const rows = isSoFar || isAll ? '' : `, over ${inTicks(frame)}`;
      return `the ${which} ${value(args[0])}${far}${group}${sorted}${rows}`;
    }
    const words = callWords(call, true);
    if ((order.length === 0 && frame === '') || isAll)
      return words + (group || ' over all rows');
    if (order.length === 0) return `${words}${group}, over ${inTicks(frame)}`;
    if (back) {
      const rows = back[1] === '1' ? 'the one' : `the ${back[1]}`;
      return `${words} over the row and ${rows} before it${group}${sorted}`;
    }
    if (isSoFar) return `${words} so far${group}${sorted}`;
    return `${words}${group}${sorted}, over ${inTicks(frame)}`;
  }

  function caseWords({ of, whens, other }) {
    const parts = whens.map(({ when, then }) => {
      const test = !of
        ? condition(when)
        : when.kind === 'null'
          ? never(`${value(of)} = NULL`)
          : `${value(of)} is ${value(when)}`;
      return `${inCase(then)} when ${test}`;
    });
    return `${parts.join(', ')}, and otherwise ${other ? inCase(other) : 'empty'}`;
  }
  // A CASE in a CASE.
  const inCase = (one) =>
    holds(one, ({ kind }) => kind === 'case') ? `(${value(one)})` : value(one);

  // A longer text is seldom cut off.
  const MOST_CUT = 10;
  function castWords({ value: of, type, style }) {
    if (/^date\b/.test(type)) {
      const isDay = of.kind === 'call' && /^DATE_?TRUNC$/.test(of.name);
      return isDay ? value(of) : `the date of ${value(of)}`;
    }
    const words = `${whole(of)} as ${typeWords(type)}`;
    // varchar(7) cuts off, and decimal(10, 0) rounds.
    const [, first, second] = /\((\d+)(?:\s*,\s*(\d+))?\)/.exec(type) ?? [];
    if (first && typeWords(type) === 'text') {
      const how = style ? `, in style ${style}` : '';
      return Number(first) <= MOST_CUT
        ? `${words} of up to ${many(first, 'character')}${how}`
        : words + how;
    }
    if (first && typeWords(type) === 'a number') {
      return second && second !== '0'
        ? `${words} with ${many(second, 'decimal')}`
        : `${whole(of)} as a whole number`;
    }
    return style ? `${words}, in style ${style}` : words;
  }

  // As a column or a group: "the month of ordered on" holds the whole month there. In a
  // comparison or a sum it is the first moment of it.
  function shown(one) {
    const words = value(one);
    return isCutOff(one) ? words.replace(/^the start of /, '') : words;
  }
  function isCutOff(one) {
    const of = one.kind === 'cast' ? one.value : one;
    return of.kind === 'call' && /^DATE_?TRUNC$/.test(of.name);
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
        return `-${whole(one.value)}`;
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

  // [what is before the text, the text, what is behind it], or [] when it is no plain
  // text. A sign behind the escape sign is itself.
  function partsOf(pattern, escape) {
    if (pattern.kind !== 'text') return [];
    const sign = escape || (database === 'sqlserver' ? '' : '\\');
    const all = [];
    for (let at = 0; at < pattern.text.length; at += 1) {
      const letter = pattern.text[at];
      if (sign && letter === sign) {
        at += 1;
        all.push({ letter: pattern.text[at] ?? '' });
      } else {
        const isAny =
          '%_'.includes(letter) || (database === 'sqlserver' && letter === '[');
        all.push({ letter, isAny });
      }
    }
    const isMany = (one) => one?.isAny && one.letter === '%';
    const [before, after] = [
      isMany(all[0]),
      all.length > 1 && isMany(all.at(-1)),
    ];
    const middle = all.slice(before ? 1 : 0, after ? -1 : undefined);
    if (middle.length === 0 || middle.some(({ isAny }) => isAny)) return [];
    return [before, middle.map(({ letter }) => letter).join(''), after];
  }

  function likeWords({ value: of, pattern, isNot, escape }) {
    const words = value(of);
    const [before, middle, after] = partsOf(pattern, escape);
    if (!middle) {
      const sign = escape
        ? `, where "${escape}" makes the next sign an ordinary one`
        : '';
      return `${words} ${isNot ? "doesn't fit" : 'fits'} the pattern ${quoted(pattern)}${sign}`;
    }
    const does = (yes, no) =>
      `${words} ${isNot ? `doesn't ${no}` : yes} "${middle}"`;
    if (before && after) return does('contains', 'contain');
    if (after) return does('starts with', 'start with');
    if (before) return does('ends with', 'end with');
    return `${words} ${isNot ? "isn't" : 'is'} "${middle}"`;
  }

  const never = (words) => `${words}, which is never true`;
  // <= "January 31 at 00:00" has only the first moment of that day.
  const momentWords = (one) =>
    (one.kind === 'text' && dateWords(one.text, true)) || value(one);
  // = ANY (...), with a query or a list in it.
  function someWords({ sign, some, left, right }) {
    const isQuery = right.kind === 'query';
    const of = isQuery
      ? 'the result of a query of its own'
      : `the list ${value(right)}`;
    const isEvery = some === 'ALL';
    const what = value(left);
    if (sign === '=' && !isEvery) return `${what} is in ${of}`;
    if ((sign === '<>' || sign === '!=') && isEvery)
      return `${what} isn't in ${of}`;
    const each = `${isEvery ? 'every' : 'at least one'} value in ${of}`;
    if (sign === '=') return `${what} is the same as ${each}`;
    if (sign === '<>' || sign === '!=')
      return `${what} is different from ${each}`;
    return `${what} is ${SIDES[sign]} ${each}`;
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
        if (some !== '') return someWords(one);
        if (sign !== '<=>' && (left.kind === 'null' || right.kind === 'null')) {
          const said = (part) => (part.kind === 'null' ? 'NULL' : value(part));
          return never(`${said(left)} ${sign} ${said(right)}`);
        }
        if (left.kind === 'row' && SIDES[sign]) {
          const side = {
            '>': 'comes after',
            '<': 'comes before',
            '>=': 'is or comes after',
            '<=': 'is or comes before',
          }[sign];
          return `the combination of ${value(left)} ${side} ${value(right)}, looking at the first one first`;
        }
        // The same month, or another.
        if (
          ['=', '<=>', '<>', '!='].includes(sign) &&
          isCutOff(left) &&
          isCutOff(right)
        ) {
          return `${shown(left)} ${sign === '=' || sign === '<=>' ? 'is' : "isn't"} ${shown(right)}`;
        }
        // In double quotes it is a column there, which people don't expect.
        const isOddName =
          right.kind === 'column' &&
          right.names.length === 1 &&
          raw(right).startsWith('"') &&
          sign === '=';
        if (isOddName)
          return `${value(left)} is the same as the column ${value(right)}`;
        const what =
          sign === '<=' || sign === '>' ? momentWords(right) : value(right);
        if (sign === '=' || sign === '<=>') return `${value(left)} is ${what}`;
        if (sign === '<>' || sign === '!=')
          return `${value(left)} isn't ${what}`;
        const isTime =
          isDate(right) || (isDate(left) && right.kind !== 'number');
        return `${value(left)} is ${(isTime ? DATE_SIDES : SIDES)[sign]} ${what}`;
      }
      case 'differs':
        // "IS NOT DISTINCT FROM" is the same as "=", also for empty values.
        return `${value(one.left)} ${one.isNot ? 'is' : "isn't"} ${value(one.right)}, and empty counts as a value`;
      case 'in': {
        if (one.query) {
          return `${value(one.value)} ${is} in the result of a query of its own`;
        }
        const filled = one.list.filter(({ kind }) => kind !== 'null');
        const isOdd = filled.length < one.list.length;
        const all = filled.map(value);
        // Nothing equals NULL, and nothing is known to be different from it.
        if (isOdd && (one.isNot || all.length === 0)) {
          return never(
            `${value(one.value)} ${one.isNot ? 'NOT IN' : 'IN'} (${[...all, 'NULL'].join(', ')})`,
          );
        }
        return `${value(one.value)} ${is} ${listOf(all, 'or')}`;
      }
      case 'between':
        return `${value(one.value)} ${is} from ${value(one.low)} to ${momentWords(one.high)}`;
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
  function sortOf(one) {
    const empty = one.nulls ? `empty ones ${one.nulls.toLowerCase()}` : null;
    return [sideOf(one), empty].filter(Boolean).join(', ') || null;
  }
  function sideOf({ value: of, isDown }) {
    if (isDate(of)) return isDown ? 'latest first' : 'earliest first';
    if (isNumeric(of)) return isDown ? 'highest first' : 'lowest first';
    return isDown ? 'from last to first' : null;
  }
  const orderOne = (one) => {
    const sorted = sortOf(one);
    return `${shown(one.value)}${sorted ? `, ${sorted}` : ''}`;
  };
  function orderWords(order) {
    return order.map(orderOne).join(', and then by ');
  }

  // Whether it is known that a function gives one value for each row.
  const isPerRow = ({ kind, name }) =>
    kind !== 'call' || Object.hasOwn(CALLS, name) || PER_ROW.test(name);

  return {
    condition,
    isDate,
    isPerRow,
    isNumeric,
    orderOne,
    orderWords,
    sortOf,
    tableOf,
    value: shown,
  };
}

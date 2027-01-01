// How each program writes something: PostgreSQL, SQL Server, MySQL and DAX. The tables of
// R10 in specs/formula-converter.md. What goes in here has its parentheses already.
import { known } from '../../lib/formula/functions.js';
import {
  DATABASES,
  isPlainName,
  nameWriter,
  readName,
} from '../../lib/sqlNames.js';

const two = (number) => String(number).padStart(2, '0');
const isWhole = (text) => /^-?\d+$/.test(text);

// A name as somebody types it, with or without quotes around it.
function partsOf(text, most) {
  const typed = text.trim();
  const { parts } = readName(typed, most);
  const isRead =
    parts?.length > 0 &&
    parts.every(({ name, quoted }) => quoted || isPlainName(name));
  return isRead ? parts : [{ name: typed, quoted: false }];
}

function sqlNames(database) {
  const write = nameWriter(database);
  const one = ({ name, quoted }) =>
    write({
      name,
      // Without quotes PostgreSQL would look for it in small letters.
      quoted: quoted || (database === 'postgresql' && /\p{Lu}/u.test(name)),
    });
  return {
    table: (text) =>
      partsOf(text, DATABASES[database].parts).map(one).join('.'),
    column: (text) => one(partsOf(text, 1)[0]),
  };
}

const cases = (pairs, last) =>
  `CASE ${pairs.map(([when, then]) => `WHEN ${when} THEN ${then}`).join(' ')}${last === null ? '' : ` ELSE ${last}`} END`;

// What the three databases share. own: what one of them does in its own way.
const sql = (database, own) => ({
  ...sqlNames(database),
  isSql: true,
  dot: '.',
  text: (value) => `'${value.replaceAll("'", "''")}'`,
  number: (value) => String(value),
  yes: 'TRUE',
  no: 'FALSE',
  isTrue: (text) => text,
  always: 'TRUE',
  never: 'FALSE',
  isEmpty: (x) => `${x} IS NULL`,
  isFilled: (x) => `${x} IS NOT NULL`,
  and: ' AND ',
  or: ' OR ',
  percent: (x) => `(${x} / 100.0)`,
  choose: cases,
  asAnswer: (condition) => condition,
  int: (x) => `FLOOR(${x})`,
  part: (x, start, count) => `SUBSTRING(${x}, ${start}, ${count})`,
  substitute: (x, old, next) => `REPLACE(${x}, ${old}, ${next})`,
  compared: (x) => x,
  joined: (parts) => `CONCAT(${parts.join(', ')})`,
  weekday: null,
  datePart: (name, x) => `${name}(${x})`,
  sum: (x) => `SUM(${x})`,
  wholeSum: (x) => `SUM(${x})`,
  ...own,
});

const WRITERS = {
  postgresql: sql('postgresql', {
    date: (year, month, day) => `DATE '${year}-${two(month)}-${two(day)}'`,
    divide: (a, b) => `${a}::numeric / ${b}`,
    power: (a, b) => `POWER(${a}::numeric, ${b})`,
    round: (x, n) => `ROUND(${x}::numeric, ${n})`,
    wholeNumber: (n) => (isWhole(n) ? n : `${n}::integer`),
    addDays: (x, n) => `${x} + ${n}`,
    takeDays: (x, n) => `${x} - ${n}`,
    addTimeDays: (x, n) => `${x} + ${n} * INTERVAL '1 day'`,
    between: (later, earlier) => `${later} - ${earlier}`,
    length: (x) => `LENGTH(${x})`,
    trim: (x) => `TRIM(REGEXP_REPLACE(${x}, ' +', ' ', 'g'))`,
    today: 'CURRENT_DATE',
    datePart: (name, x) => `EXTRACT(${name} FROM ${x})`,
    weekday: (x, type) =>
      type === 2 ? `EXTRACT(ISODOW FROM ${x})` : `EXTRACT(DOW FROM ${x}) + 1`,
    addMonths: (x, n) => `(${x} + ${n} * INTERVAL '1 month')::date`,
    endOfMonth: (x, n) =>
      `(DATE_TRUNC('month', ${x}) + (${n} + 1) * INTERVAL '1 month' - INTERVAL '1 day')::date`,
    average: (x) => `AVG(${x})`,
  }),
  sqlserver: sql('sqlserver', {
    text: (value) =>
      `${/[^\s -~]/.test(value) ? 'N' : ''}'${value.replaceAll("'", "''")}'`,
    date: (year, month, day) =>
      `CAST('${year}${two(month)}${two(day)}' AS date)`,
    yes: '1',
    no: '0',
    isTrue: (text) => `${text} = 1`,
    always: '1 = 1',
    never: '1 = 0',
    asAnswer: (condition) => cases([[condition, '1']], '0'),
    divide: (a, b) => `CAST(${a} AS float) / ${b}`,
    power: (a, b) => `POWER(CAST(${a} AS float), ${b})`,
    round: (x, n) => `ROUND(CAST(${x} AS decimal(38, 10)), ${n})`,
    wholeNumber: (n) => n,
    addDays: (x, n) => `DATEADD(day, ${n}, ${x})`,
    takeDays: (x, n) =>
      `DATEADD(day, ${isWhole(n) ? -n : n.startsWith('-') ? `-(${n})` : `-${n}`}, ${x})`,
    between: (later, earlier) => `DATEDIFF(day, ${earlier}, ${later})`,
    // It takes two parts or more.
    joined: (parts) =>
      `CONCAT(${(parts.length === 1 ? [...parts, "''"] : parts).join(', ')})`,
    // LEN doesn't count spaces at the end.
    length: (x) => `LEN(${x} + '.') - 1`,
    trim: (x) =>
      `TRIM(REPLACE(REPLACE(REPLACE(${x}, ' ', ' ' + CHAR(7)), CHAR(7) + ' ', ''), CHAR(7), ''))`,
    // In a sheet capital letters matter here.
    substitute: (x, old, next) =>
      `REPLACE(${x} COLLATE Latin1_General_BIN2, ${old}, ${next})`,
    compared: (x) => `${x} COLLATE DATABASE_DEFAULT`,
    today: 'CAST(GETDATE() AS date)',
    weekday: (x, type) =>
      `(DATEDIFF(day, '${type === 2 ? '19000101' : '19000107'}', ${x}) % 7) + 1`,
    addMonths: (x, n) => `DATEADD(month, ${n}, ${x})`,
    endOfMonth: (x, n) => `EOMONTH(${x}, ${n})`,
    average: (x) => `AVG(CAST(${x} AS float))`,
    wholeSum: (x) => `SUM(CAST(${x} AS bigint))`,
  }),
  mysql: sql('mysql', {
    text: (value) =>
      `'${value.replaceAll('\\', '\\\\').replaceAll("'", "''")}'`,
    date: (year, month, day) => `DATE '${year}-${two(month)}-${two(day)}'`,
    divide: (a, b) => `${a} * 1.0e0 / ${b}`,
    power: (a, b) => `POWER(${a}, ${b})`,
    round: (x, n) => `ROUND(CAST(${x} AS DECIMAL(38, 10)), ${n})`,
    wholeNumber: (n) => n,
    addDays: (x, n) => `DATE_ADD(${x}, INTERVAL ${n} DAY)`,
    takeDays: (x, n) =>
      `DATE_ADD(${x}, INTERVAL ${isWhole(n) ? -n : `-${n}`} DAY)`,
    between: (later, earlier) => `DATEDIFF(${later}, ${earlier})`,
    length: (x) => `CHAR_LENGTH(${x})`,
    trim: (x) => `TRIM(REGEXP_REPLACE(${x}, ' +', ' '))`,
    today: 'CURRENT_DATE',
    weekday: (x, type) =>
      type === 2 ? `WEEKDAY(${x}) + 1` : `DAYOFWEEK(${x})`,
    addMonths: (x, n) => `DATE_ADD(${x}, INTERVAL ${n} MONTH)`,
    endOfMonth: (x, n) => `LAST_DAY(DATE_ADD(${x}, INTERVAL ${n} MONTH))`,
    average: (x) => `AVG(${x} * 1.0e0)`,
  }),
  dax: {
    table(text) {
      const { name } = partsOf(text, 1)[0];
      return /^[A-Za-z_]\w*$/.test(name) && !isDaxWord(name)
        ? name
        : `'${name.replaceAll("'", "''")}'`;
    },
    column: (text) => `[${partsOf(text, 1)[0].name.replaceAll(']', ']]')}]`,
    isSql: false,
    dot: '',
    text: (value) => `"${value.replaceAll('"', '""')}"`,
    number: (value) => String(value),
    yes: 'TRUE()',
    no: 'FALSE()',
    isTrue: (text) => text,
    always: 'TRUE()',
    never: 'FALSE()',
    date: (year, month, day) => `DATE(${year}, ${month}, ${day})`,
    isEmpty: (x) => `ISBLANK(${x})`,
    isFilled: (x) => `NOT ISBLANK(${x})`,
    and: ' && ',
    or: ' || ',
    percent: (x) => `(${x} / 100)`,
    choose: (pairs, last, several = false) =>
      !several && last !== null
        ? `IF(${pairs[0][0]}, ${pairs[0][1]}, ${last})`
        : `SWITCH(${['TRUE()', ...pairs.flat(), ...(last === null ? [] : [last])].join(', ')})`,
    asAnswer: (condition) => condition,
    divide: (a, b) => `DIVIDE(${a}, ${b})`,
    power: (a, b) => `POWER(${a}, ${b})`,
    round: (x, n) => `ROUND(${x}, ${n})`,
    int: (x) => `INT(${x})`,
    wholeNumber: (n) => n,
    addDays: (x, n) => `${x} + ${n}`,
    takeDays: (x, n) => `${x} - ${n}`,
    between: (later, earlier) => `DATEDIFF(${earlier}, ${later}, DAY)`,
    part: (x, start, count) => `MID(${x}, ${start}, ${count})`,
    length: (x) => `LEN(${x})`,
    trim: (x) => `TRIM(${x})`,
    substitute: (x, old, next) => `SUBSTITUTE(${x}, ${old}, ${next})`,
    compared: (x) => x,
    joined: (parts) =>
      parts.length === 1 ? `${parts[0]} & ""` : parts.join(' & '),
    today: 'TODAY()',
    datePart: (name, x) => `${name}(${x})`,
    weekday: (x, type) => `WEEKDAY(${x}, ${type})`,
    addMonths: (x, n) => `EDATE(${x}, ${n})`,
    endOfMonth: (x, n) => `EOMONTH(${x}, ${n})`,
  },
};

// Words that mean something in DAX, and names that Power BI gives by itself.
const DAX_WORDS =
  `VAR RETURN DEFINE EVALUATE MEASURE COLUMN TABLE ORDER BY ASC DESC START AT IN NOT
  AND OR TRUE FALSE BLANK CALENDAR FORMAT RELATED ALL VALUES CALCULATE TIME DATE
  CURRENCY INTEGER DOUBLE STRING BOOLEAN DATETIME KEEPFILTERS EARLIER RANKX TOPN UNION
  DISTINCT SUMX AVERAGEX COUNTROWS DIVIDE USERNAME QUARTER SECOND`.split(/\s+/);
export const isDaxWord = (name) =>
  DAX_WORDS.includes(name.toUpperCase()) || Boolean(known(name));

export const writerFor = (to) => WRITERS[to];

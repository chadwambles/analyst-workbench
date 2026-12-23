// R8 in specs/data-profile-queries.md. Turns a table into queries that a
// visitor runs in their own database. Every one of them only reads.

import { canWriteSql, listChecks, nextStep, trace } from './logic.js';
import { DATABASES } from './values.js';

// Words that mean something in SQL in at least one of the databases. As a
// name, they need quotes. Quotes around a word that did not need them do no
// harm.
const RESERVED = new Set(
  `accessible add all alter analyse analyze and any array as asc asensitive
  asymmetric authorization backup before begin between bigint binary blob both
  break browse bulk by call cascade case cast change char character check
  checkpoint close clustered coalesce collate collation column commit compute
  concurrently condition constraint contains containstable continue convert
  create cross cube cume_dist current current_catalog current_date
  current_role current_schema current_time current_timestamp current_user
  cursor database databases day_hour day_microsecond day_minute day_second
  dbcc deallocate dec decimal declare default deferrable delayed delete
  dense_rank deny desc describe deterministic disk distinct distinctrow
  distributed div do double drop dual dump each else elseif empty enclosed end
  errlvl escape escaped except exec execute exists exit explain external false
  fetch file fillfactor first_value float float4 float8 for force foreign
  freetext freetexttable freeze from full fulltext function generated get goto
  grant group grouping groups having high_priority holdlock hour_microsecond
  hour_minute hour_second identity identity_insert identitycol if ignore ilike
  in index infile initially inner inout insensitive insert int int1 int2 int3
  int4 int8 integer intersect interval into io_after_gtids io_before_gtids is
  isnull iterate join json_table key keys kill lag last_value lateral lead
  leading leave left like limit linear lineno lines load localtime
  localtimestamp lock long longblob longtext loop low_priority manual
  master_bind master_ssl_verify_server_cert match maxvalue mediumblob
  mediumint mediumtext merge middleint minute_microsecond minute_second mod
  modifies national natural no_write_to_binlog nocheck nonclustered not
  notnull nth_value ntile null nullif numeric of off offset offsets on only
  open opendatasource openquery openrowset openxml optimize optimizer_costs
  option optionally or order out outer outfile over overlaps parallel
  partition percent percent_rank pivot placing plan precision primary print
  proc procedure public purge qualify raiserror range rank read read_write
  reads readtext real reconfigure recursive references regexp release rename
  repeat replace replication require resignal restore restrict return
  returning revert revoke right rlike rollback row row_number rowcount
  rowguidcol rows rule save schema schemas second_microsecond securityaudit
  select semantickeyphrasetable semanticsimilaritydetailstable
  semanticsimilaritytable sensitive separator session_user set setuser show
  shutdown signal similar smallint some spatial specific sql sql_big_result
  sql_calc_found_rows sql_small_result sqlexception sqlstate sqlwarning ssl
  starting statistics stored straight_join symmetric system system_user table
  tablesample terminated textsize then tinyblob tinyint tinytext to top
  trailing tran transaction trigger true truncate try_convert tsequal undo
  union unique unlock unpivot unsigned update updatetext usage use user using
  utc_date utc_time utc_timestamp values varbinary varchar varcharacter
  variadic varying verbose view virtual waitfor when where while window with
  within write writetext xor year_month zerofill`.split(/\s+/),
);

const isPlainName = (name) => /^[\p{L}_][\p{L}\p{Nd}_]*$/u.test(name);

// What differs between the databases. toText is for a value of any kind.
// exactText is toText without anything lost, to compare values with. textToFind
// is for comparing with a column that may have other rules for letters. A backslash has a meaning in MySQL, and in SQL Server at the end of a
// line.
const sqlServerText = (value) => `CONVERT(nvarchar(max), ${value}, 126)`;

// Turns 1.234567800000000e+007 back into 12345678, so a code stored as a number
// is the same as one stored as text.
function sqlServerExactText(value) {
  const text = sqlServerText(value);
  const number = `TRY_CAST(TRY_CAST(${text} AS float) AS decimal(38, 6))`;
  return `CASE WHEN ${text} LIKE '%.%e[+-]0[01]_' THEN FORMAT(${number}, '0.######', 'en-US') ELSE ${text} END`;
}

const DIALECTS = {
  postgresql: {
    literal: (text) => `'${text.replaceAll("'", "''")}'`,
    toText: (value) => `CAST(${value} AS text)`,
    numberToText: (value) => `CAST(${value} AS text)`,
    dateToText: (value) => `CAST(${value} AS text)`,
    exactText: (value) => `CAST(${value} AS text)`,
    textToFind: (value) => `CAST(${value} AS text)`,
    noNumber: 'CAST(NULL AS integer)',
    today: 'CURRENT_DATE',
  },
  sqlserver: {
    literal: (text) => {
      const parts = `N'${text.replaceAll("'", "''")}'`;
      return /\\[\r\n]/.test(parts)
        ? `(${parts.replace(/\\(?=[\r\n])/g, "\\' + N'")})`
        : parts;
    },
    // CAST would turn 12345678.0 into 1.23457e+007, and drop seconds. 126 keeps
    // all of a date, and all digits of a number, as 1.234567800000000e+007.
    toText: sqlServerText,
    numberToText: (value) => `FORMAT(${value}, 'G', 'en-US')`,
    // 121 is year, month, day, then the time.
    dateToText: (value) => `CONVERT(nvarchar(max), ${value}, 121)`,
    exactText: sqlServerExactText,
    textToFind: (value) =>
      `${sqlServerExactText(value)} COLLATE DATABASE_DEFAULT`,
    noNumber: 'CAST(NULL AS int)',
    today: 'CAST(GETDATE() AS date)',
  },
  mysql: {
    literal: (text) =>
      `'${text.replaceAll('\\', '\\\\').replaceAll("'", "''")}'`,
    toText: (value) => `CAST(${value} AS char)`,
    numberToText: (value) => `CAST(${value} AS char)`,
    dateToText: (value) => `CAST(${value} AS char)`,
    // CAST would forget whether capitals matter in the column.
    exactText: (value) => `CONCAT(${value})`,
    // Here it has to forget, or two columns that differ in it can't be compared.
    textToFind: (value) => `CAST(${value} AS char)`,
    noNumber: 'CAST(NULL AS signed)',
    today: 'CURRENT_DATE',
  },
};

// The functions that write one table's SQL.
function writerFor(table) {
  const { database } = table;
  const [open, close] = DATABASES[database].quotes;
  const dialect = DIALECTS[database];

  function writeName({ name, quoted }) {
    const isWord = RESERVED.has(name.toLowerCase());
    if (!quoted && !isWord && isPlainName(name)) return name;
    // PostgreSQL stores a name typed without quotes in lowercase.
    const exact =
      isWord && !quoted && database === 'postgresql'
        ? name.toLowerCase()
        : name;
    return `${open}${exact.replaceAll(close, close + close)}${close}`;
  }
  const writeNames = (parts) => parts.map(writeName).join('.');
  const inTable = ({ name }) => `checked.${writeName(name)}`;

  const isText = ({ column }) => column.type === 'text';
  // Text is compared as text, whatever the database stores.
  const valueOf = (item) =>
    isText(item) ? dialect.exactText(inTable(item)) : inTable(item);
  const trimmed = (item) => `TRIM(${dialect.toText(inTable(item))})`;
  const isEmpty = (item) =>
    isText(item)
      ? `(${inTable(item)} IS NULL OR ${trimmed(item)} = '')`
      : `${inTable(item)} IS NULL`;
  const isFilled = (item) =>
    isText(item)
      ? `(${inTable(item)} IS NOT NULL AND ${trimmed(item)} <> '')`
      : `${inTable(item)} IS NOT NULL`;

  const date = (day) =>
    day === 'today' ? dialect.today : `CAST('${day}' AS date)`;

  // True for a value that is filled and not allowed.
  function isNotAllowed(item) {
    const { type } = item.column;
    const { values, low, high } = item.allowed;
    if (values) {
      const list = type === 'text' ? values.map(dialect.literal) : values;
      return `${valueOf(item)} NOT IN (${list.join(', ')})`;
    }
    const isDate = type !== 'number';
    // The whole last day counts, whatever the time.
    const value = isDate ? `CAST(${inTable(item)} AS date)` : inTable(item);
    const end = (limit) => (isDate ? date(limit) : limit);
    const tests = [
      low !== undefined && `${value} < ${end(low)}`,
      high !== undefined && `${value} > ${end(high)}`,
    ].filter(Boolean);
    return tests.length === 1 ? tests[0] : `(${tests.join(' OR ')})`;
  }

  // Not NOT IN, which finds nothing if the other column has an empty value.
  function isNotThere(item) {
    const { table: other, column } = item.foundIn;
    const write = isText(item) ? dialect.textToFind : (place) => place;
    const there = write(`other.${writeName(column)}`);
    return `NOT EXISTS (SELECT 1 FROM ${writeNames(other)} AS other WHERE ${there} = ${write(inTable(item))})`;
  }

  // What makes a row wrong, for a check on one column.
  function isWrong({ kind, items: [item] }) {
    if (kind === 'filled') return isEmpty(item);
    return `${isFilled(item)} AND ${kind === 'allowed' ? isNotAllowed(item) : isNotThere(item)}`;
  }

  const from = `${writeNames(trace(table).name)} AS checked`;

  return {
    ...dialect,
    from,
    inTable,
    isEmpty,
    isFilled,
    isWrong,
    valueOf,
  };
}

const columnNames = (items) => items.map(({ label }) => label).join(', ');

// Text for a comment. A line break would end the comment early.
const oneLine = (text) => text.replace(/[\s\p{Cc}\u2028\u2029]+/gu, ' ').trim();
const comment = (lines) =>
  lines.map((line) => `-- ${oneLine(line)}`).join('\n');

// The lines above every query.
function headerLines(table, about) {
  const { columns } = trace(table);
  const leftOut = columns.filter(({ name }) => !name).map(({ label }) => label);
  const next = nextStep(table);
  return [
    table.title,
    `For ${DATABASES[table.database].words}. It only reads.`,
    ...about,
    ...(next ? [`Not ready yet. ${next.message}`] : []),
    ...(leftOut.length > 0 ? [`Left out: ${leftOut.join(', ')}`] : []),
  ];
}

const join = (selects) =>
  selects
    .map(
      (lines) =>
        `SELECT\n${lines.fields.map((f) => `  ${f}`).join(',\n')}\n${lines.rest}`,
    )
    .join('\nUNION ALL\n');

// One row for each column: what is in it.
export function profileQuery(table) {
  if (!canWriteSql(table)) return null;
  const sql = writerFor(table);
  const nothing = sql.toText('NULL');
  const selects = trace(table)
    .columns.filter(({ name }) => name)
    .map((item, index) => {
      const { type } = item.column;
      const value = sql.inTable(item);
      const isDate = type === 'date' || type === 'datetime';
      const write = isDate ? sql.dateToText : sql.numberToText;
      const hasOrder = isDate || type === 'number';
      const different =
        type === 'other'
          ? sql.noNumber
          : `COUNT(DISTINCT CASE WHEN ${sql.isFilled(item)} THEN ${sql.valueOf(item)} END)`;
      return {
        fields: [
          `${index + 1} AS column_number`,
          `${sql.literal(item.label)} AS column_name`,
          'COUNT(*) AS all_rows',
          `COUNT(CASE WHEN ${sql.isEmpty(item)} THEN 1 END) AS empty_rows`,
          `${different} AS different_values`,
          `${hasOrder ? write(`MIN(${value})`) : nothing} AS lowest`,
          `${hasOrder ? write(`MAX(${value})`) : nothing} AS highest`,
        ],
        rest: `FROM ${sql.from}`,
      };
    });
  const about = ['What is in the table. One row for each column.'];
  return `${comment(headerLines(table, about))}\n${join(selects)}\nORDER BY column_number;\n`;
}

// The rows that share their Key, grouped. Empty ones are left to "is filled".
function repeatedKeys(sql, items, fields) {
  return [
    `SELECT ${fields}`,
    `FROM ${sql.from}`,
    `WHERE ${items.map(sql.isFilled).join(' AND ')}`,
    `GROUP BY ${items.map((item) => sql.valueOf(item)).join(', ')}`,
    'HAVING COUNT(*) > 1',
  ].join('\n    ');
}

// One row for each check: how many rows break it.
export function checksQuery(table) {
  if (!canWriteSql(table)) return null;
  const sql = writerFor(table);
  const selects = listChecks(table).map((check, index) => {
    const { kind, items, words } = check;
    const select = (count, rest) => ({
      fields: [
        `${index + 1} AS check_number`,
        `${sql.literal(columnNames(items))} AS column_name`,
        `${sql.literal(words)} AS check_name`,
        `${count} AS wrong_rows`,
      ],
      rest,
    });
    if (kind === 'rows') {
      return select(
        'CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END',
        `FROM ${sql.from}`,
      );
    }
    if (kind === 'unique') {
      return select(
        'COALESCE(SUM(repeated.row_count), 0)',
        `FROM (\n    ${repeatedKeys(sql, items, 'COUNT(*) AS row_count')}\n) AS repeated`,
      );
    }
    return select('COUNT(*)', `FROM ${sql.from}\nWHERE ${sql.isWrong(check)}`);
  });
  const about = [
    'What is wrong. One row for each check. A check passes when wrong_rows is 0.',
  ];
  return `${comment(headerLines(table, about))}\n${join(selects)}\nORDER BY check_number;\n`;
}

// The wrong rows of one check from listChecks, with every column of the table.
// null for a check that is not about rows.
export function rowsQuery(table, check) {
  if (!canWriteSql(table) || check.kind === 'rows') return null;
  const sql = writerFor(table);
  const about = [`The rows that break this check: ${check.words}`];
  const start = comment(headerLines(table, about));
  if (check.kind !== 'unique') {
    return `${start}\nSELECT checked.*\nFROM ${sql.from}\nWHERE ${sql.isWrong(check)};\n`;
  }
  const { items } = check;
  const keys = items.map(
    (item, index) => `${sql.valueOf(item)} AS key_${index + 1}`,
  );
  const matches = items.map(
    (item, index) => `repeated.key_${index + 1} = ${sql.valueOf(item)}`,
  );
  const order = items.map((_, index) => `repeated.key_${index + 1}`);
  return [
    start,
    'SELECT checked.*',
    `FROM ${sql.from}`,
    `INNER JOIN (\n    ${repeatedKeys(sql, items, keys.join(', '))}\n) AS repeated`,
    `  ON ${matches.join(' AND ')}`,
    `ORDER BY ${order.join(', ')};`,
    '',
  ].join('\n');
}

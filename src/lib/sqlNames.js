// Names of tables and columns in SQL, read as a visitor types them and written with
// quotes where they need them. For the data profile queries (R3 and R8 in its spec)
// and the join checker (R8 in its spec).

// quotes: what goes around a name in SQL. parts: how many a table's name
// can have, such as shop.sales.orders.
export const DATABASES = {
  postgresql: { words: 'PostgreSQL', quotes: ['"', '"'], parts: 3 },
  sqlserver: { words: 'SQL Server', quotes: ['[', ']'], parts: 3 },
  mysql: { words: 'MySQL', quotes: ['`', '`'], parts: 2 },
};

const CLOSING = { '"': '"', '[': ']', '`': '`' };

// The parts of a name, as { parts: [{ name, quoted }] }. Quotes of any
// database are read, and a period inside them does not start a new part.
export function readName(text, most) {
  const all = text.trim();
  const parts = [];
  let at = 0;
  for (;;) {
    while (/\s/.test(all[at] ?? '')) at += 1;
    const close = CLOSING[all[at]];
    let name = '';
    if (close) {
      at += 1;
      for (;;) {
        if (at >= all.length) return { problem: 'the name has an open quote.' };
        if (all[at] === close && all[at + 1] === close) at += 1;
        else if (all[at] === close) break;
        name += all[at];
        at += 1;
      }
      at += 1;
      while (/\s/.test(all[at] ?? '')) at += 1;
      if (at < all.length && all[at] !== '.') {
        return { problem: 'the name has text right after a quote.' };
      }
    } else {
      const end = all.indexOf('.', at);
      const stop = end === -1 ? all.length : end;
      name = all.slice(at, stop).trim();
      at = stop;
    }
    if (name.trim() === '') return { problem: 'the name has an empty part.' };
    parts.push({ name, quoted: Boolean(close) });
    if (at >= all.length) break;
    at += 1;
  }
  if (parts.length > most) {
    return {
      problem:
        most === 1
          ? 'a column name with a period in it needs quotes around it.'
          : `the name has ${parts.length} parts. The limit is ${most}.`,
    };
  }
  return { parts };
}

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

export const isPlainName = (name) => /^[\p{L}_][\p{L}\p{Nd}_]*$/u.test(name);

export const isReserved = (word) => RESERVED.has(word.toLowerCase());

// Writes a part of a name for one database.
export function nameWriter(database) {
  const [open, close] = DATABASES[database].quotes;
  return ({ name, quoted }) => {
    const isWord = isReserved(name);
    if (!quoted && !isWord && isPlainName(name)) return name;
    // PostgreSQL stores a name typed without quotes in lowercase.
    const exact =
      isWord && !quoted && database === 'postgresql'
        ? name.toLowerCase()
        : name;
    return `${open}${exact.replaceAll(close, close + close)}${close}`;
  };
}

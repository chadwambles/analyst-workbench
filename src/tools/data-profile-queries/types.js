// Reads the words for a type, "Needed" and the database, from a pasted table, a
// statement or a file. Rules R4, R9 and R15 in specs/data-profile-queries.md.

import { DATABASES, NEEDED, TYPES } from './values.js';

const words = (text) => new Set(text.split(',').map((word) => word.trim()));

const DATABASE_TYPES = {
  text: words(`varchar, nvarchar, char, nchar, character, character varying,
    char varying, national character, national character varying, national char,
    national varchar, nchar varying, bpchar, varchar2, nvarchar2, string, ntext,
    tinytext, mediumtext, longtext, citext, name, sysname, uuid,
    uniqueidentifier, enum, set`),
  number: words(`int, integer, bigint, smallint, tinyint, mediumint, int2, int4,
    int8, serial, bigserial, smallserial, serial2, serial4, serial8, decimal,
    dec, numeric, fixed, float, float4, float8, real, double, double precision,
    money, smallmoney, year`),
  datetime: words(`datetime, datetime2, smalldatetime, datetimeoffset,
    timestamp, timestamptz, timestamp with time zone,
    timestamp without time zone, timestamp with local time zone`),
  yesno: words('bit, bool, boolean, yes/no'),
  other: words(`json, jsonb, xml, blob, tinyblob, mediumblob, longblob, bytea,
    binary, varbinary, binary varying, image, time, time with time zone,
    time without time zone, timetz, interval, geometry, geography, point,
    hstore, tsvector, vector, rowversion, sql_variant, hierarchyid`),
};

const plain = (text) => text.trim().toLowerCase().replace(/\s+/g, ' ');

const byWords = (choices, text) =>
  Object.keys(choices).find((id) => choices[id].toLowerCase() === text) ?? null;

// One of the six types, or null for one the tool does not know. Takes the
// tool's own words, and the types of a database, such as varchar(20).
export function readType(text, database) {
  const own = byWords(TYPES, plain(text));
  if (own) return own;
  // integer[] and integer ARRAY hold many values.
  if (/\[\d*\]\s*$|\sarray\b/i.test(text)) return 'other';
  const [, size = ''] = text.match(/\(([^)]*)\)/) ?? [];
  const name = plain(text.replace(/\([^]*\)/, ' '))
    .replace(/( (unsigned|signed|zerofill))+$/, '')
    .trim();
  const isOne = size.trim() === '1';
  if (name === 'tinyint' && isOne) return 'yesno';
  if (name === 'bit' && size && !isOne) return 'other';
  // Counts the changes to a row there. It is not a date.
  if (name === 'timestamp' && database === 'sqlserver') return 'other';
  // Can't be compared with a plain number there.
  if (name === 'money' && database === 'postgresql') return 'other';
  return (
    Object.keys(DATABASE_TYPES).find((id) => DATABASE_TYPES[id].has(name)) ??
    null
  );
}

// An empty one gets the choice that a new column or table has. null: not known.
export const readNeeded = (text) =>
  plain(text) ? byWords(NEEDED, plain(text)) : 'optional';

export function readDatabase(text) {
  if (!plain(text)) return 'postgresql';
  return Object.hasOwn(DATABASES, plain(text))
    ? plain(text)
    : byWords(
        Object.fromEntries(
          Object.entries(DATABASES).map(([id, one]) => [id, one.words]),
        ),
        plain(text),
      );
}

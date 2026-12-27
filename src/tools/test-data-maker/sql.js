// R13 in specs/test-data-maker.md: the rows as SQL.
import { DATABASES, nameWriter, readName } from '../../lib/sqlNames.js';
import { isFilled } from '../../lib/sheet/work.js';
import { choicesIn } from './kinds.js';
import { longestOf, WITH_TEXT } from './limits.js';
import { rowsOf } from './rows.js';

const EACH = 500;
const DEFAULT_TABLE = 'test_data';
const AS_THEY_ARE = ['count', 'whole', 'amount'];

const TYPES = {
  count: 'BIGINT',
  whole: 'BIGINT',
  amount: 'DECIMAL(14, 2)',
  date: 'DATE',
  time: {
    postgresql: 'TIMESTAMP',
    sqlserver: 'DATETIME2(0)',
    mysql: 'DATETIME',
  },
  yesno: { postgresql: 'BOOLEAN', sqlserver: 'BIT', mysql: 'BOOLEAN' },
};
function lengthOf(column) {
  if (WITH_TEXT.includes(column.kind)) return longestOf(column);
  const choices = column.kind === 'list' ? choicesIn(column) : [];
  return Math.max(100, ...choices.map((choice) => choice.length));
}
function typeOf(column, database) {
  const type = TYPES[column.kind];
  if (type) return type[database] ?? type;
  const word = database === 'sqlserver' ? 'NVARCHAR' : 'VARCHAR';
  return `${word}(${lengthOf(column)})`;
}
// They can't keep an index on a longer text.
const MOST_UNIQUE = { mysql: 768, sqlserver: 850 };
function canBeUnique(column, database) {
  if (TYPES[column.kind]) return true;
  if (lengthOf(column) > (MOST_UNIQUE[database] ?? Infinity)) return false;
  // To MySQL, "resume" and "r\u00e9sum\u00e9" are the same.
  return !(
    database === 'mysql' &&
    column.kind === 'list' &&
    /[^ -~]/.test(column.list)
  );
}
// A row in MySQL has room for 65,535 bytes, and a character can take 4. TEXT is kept
// somewhere else.
const isTooWide = (columns) =>
  columns
    .filter(({ kind }) => !TYPES[kind])
    .reduce((total, column) => total + 4 * lengthOf(column) + 2, 0) > 60_000;

function valueOf(text, { kind }, database) {
  if (text === '') return 'NULL';
  if (AS_THEY_ARE.includes(kind)) return text;
  if (kind === 'yesno') {
    if (database === 'sqlserver') return text === 'true' ? '1' : '0';
    return text.toUpperCase();
  }
  const slashes = database === 'mysql' ? text.replaceAll('\\', '\\\\') : text;
  const inQuotes = `'${slashes.replaceAll("'", "''")}'`;
  const isDate = kind === 'date' || kind === 'time';
  return database === 'sqlserver' && !isDate ? `N${inQuotes}` : inQuotes;
}

function tableName(table, database) {
  const text = isFilled(table) ? table.trim() : DEFAULT_TABLE;
  // One that can't be read as shop.orders is one name with something odd in it.
  const { parts = [{ name: text, quoted: true }] } = readName(
    text,
    DATABASES[database].parts,
  );
  return parts.map(nameWriter(database)).join('.');
}

// The script, or '' when the rows can't be made. most: only so many rows.
export function sqlOf(item, most) {
  const made = rowsOf(item, most);
  if (!made) return '';
  const { database, columns } = item;
  const table = tableName(item.table, database);
  const write = nameWriter(database);
  const names = columns.map(({ name }) =>
    write({ name: name.trim(), quoted: false }),
  );
  const lines = [
    '-- Invented data from analystworkbench.app. No real people.',
    `-- Written for ${DATABASES[database].words}. Try it on a test database first.`,
    '',
  ];
  if (item.script === 'table') {
    const usesText = database === 'mysql' && isTooWide(columns);
    const parts = columns.map((column, place) => {
      const { kind, rule } = column;
      const isUnique = kind === 'count' || rule === 'unique';
      const mayBeEmpty = kind !== 'count' && rule === 'empty';
      const isText = usesText && !TYPES[kind];
      const type = isText ? 'TEXT' : typeOf(column, database);
      const canBe = !isText && canBeUnique(column, database);
      return `  ${names[place]} ${type}${mayBeEmpty ? '' : ' NOT NULL'}${isUnique && canBe ? ' UNIQUE' : ''}`;
    });
    // Other letters and emoji need this in MySQL.
    const end = database === 'mysql' ? ') CHARACTER SET utf8mb4;' : ');';
    lines.push(`CREATE TABLE ${table} (`, parts.join(',\n'), end, '');
  }
  for (let from = 0; from < made.rows.length; from += EACH) {
    const values = made.rows
      .slice(from, from + EACH)
      .map(
        (row) =>
          `  (${row.map((text, place) => valueOf(text, columns[place], database)).join(', ')})`,
      );
    lines.push(
      `INSERT INTO ${table} (${names.join(', ')}) VALUES`,
      `${values.join(',\n')};`,
      '',
    );
  }
  return lines.join('\n');
}

// Runs what the converter makes in real databases: PostgreSQL in every test run, SQL
// Server and MySQL where they are. Only made-up rows, in a database of its own that is
// deleted afterward. AC-11 and R14 in specs/formula-converter.md.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { PGlite } from '@electric-sql/pglite';

// Test files run side by side, and each makes and drops its own.
const OWN = `aw_formula_test_${Number(process.env.VITEST_POOL_ID ?? 0)}`;
// The place of a row, because a database has no order of its own.
const ORDER = 'aw_row';

const TYPES = {
  postgresql: {
    whole: 'integer',
    number: 'numeric(18, 4)',
    text: 'text',
    date: 'date',
    datetime: 'timestamp',
    yesno: 'boolean',
  },
  sqlserver: {
    whole: 'int',
    number: 'decimal(18, 4)',
    text: 'nvarchar(200)',
    date: 'date',
    datetime: 'datetime2(0)',
    yesno: 'bit',
  },
  mysql: {
    whole: 'int',
    number: 'decimal(18, 4)',
    text: 'varchar(200)',
    date: 'date',
    datetime: 'datetime',
    yesno: 'boolean',
  },
};
const NAME = {
  postgresql: (name) => `"${name.replaceAll('"', '""')}"`,
  sqlserver: (name) => `[${name.replaceAll(']', ']]')}]`,
  mysql: (name) => `\`${name.replaceAll('`', '``')}\``,
};

function literal(value, database) {
  if (value === undefined || value === null) return 'NULL';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean')
    return database === 'postgresql' ? String(value) : value ? '1' : '0';
  const text = typeof value === 'string' ? value : value.date;
  const safe = text.replaceAll("'", "''");
  if (database === 'mysql') return `'${safe.replaceAll('\\', '\\\\')}'`;
  return `${database === 'sqlserver' ? 'N' : ''}'${safe}'`;
}

// tables: { [name]: { [column]: { kind, values } } }.
function seedOf(tables, database) {
  const name = NAME[database];
  return Object.entries(tables).flatMap(([table, columns]) => {
    const all = Object.entries(columns);
    const count = Math.max(...all.map(([, { values }]) => values.length));
    const rows = Array.from(
      { length: count },
      (_, at) =>
        `(${[at, ...all.map(([, { values }]) => literal(values[at], database))].join(', ')})`,
    );
    return [
      `CREATE TABLE ${name(table)} (${[
        `${ORDER} int`,
        ...all.map(([column, { kind }]) => {
          const type = TYPES[database][kind];
          if (!type) throw new Error(`What is a ${kind}?`);
          return `${name(column)} ${type}`;
        }),
      ].join(', ')})`,
      `INSERT INTO ${name(table)} VALUES ${rows.join(', ')}`,
    ];
  });
}

// The query with the place of each row beside it.
const inOrder = (query, table, database, isTotal) =>
  isTotal
    ? query.replace(' AS result', ` AS result, 0 AS ${ORDER}`)
    : query.replace(
        ' AS result\nFROM',
        ` AS result, ${NAME[database](table)}.${ORDER} AS ${ORDER}\nFROM`,
      );

// What a program gives, as the tests compare it: numbers as numbers, days as text.
function plain(value) {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return value;
  const text = String(value);
  if (/^-?\d+(?:\.\d+)?(?:e[-+]?\d+)?$/i.test(text) && !/^-?0\d/.test(text))
    return Number(text);
  return text.replace(/[T ]00:00:00(?:\.0+)?$/, '').replace('T', ' ');
}

// jobs: [{ tables, query, table, isTotal, isText }]. Gives for each the rows, or an
// { error }. isText: the answer is a text, also when it looks like a number.
export async function runAll(database, jobs) {
  return database === 'postgresql'
    ? inPostgres(jobs)
    : inProgram(database, jobs);
}

async function inPostgres(jobs) {
  const db = new PGlite();
  const text = (value) => value;
  const parsers = Object.fromEntries(
    [20, 21, 23, 25, 700, 701, 1082, 1114, 1700].map((type) => [type, text]),
  );
  const found = [];
  try {
    for (const job of jobs) {
      await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
      await db.exec(seedOf(job.tables, 'postgresql').join(';\n'));
      const query = `SELECT * FROM (${inOrder(job.query, job.table, 'postgresql', job.isTotal)}) AS x ORDER BY ${ORDER}`;
      try {
        const { rows } = await db.query(query, [], { parsers });
        found.push(
          rows.map(({ result }) => (job.isText ? result : plain(result))),
        );
      } catch (error) {
        found.push({ error: error.message });
      }
    }
  } finally {
    await db.close();
  }
  return found;
}

const START = '#start';
const END = '#end';
function scriptFor(database, jobs) {
  const isServer = database === 'sqlserver';
  const go = isServer ? '\nGO\n' : ';\n';
  const lines = isServer
    ? [
        'SET NOCOUNT ON',
        `IF DB_ID('${OWN}') IS NOT NULL DROP DATABASE ${OWN}`,
        `CREATE DATABASE ${OWN}`,
        `USE ${OWN}`,
      ]
    : [
        `DROP DATABASE IF EXISTS ${OWN}`,
        `CREATE DATABASE ${OWN} CHARACTER SET utf8mb4`,
        `USE ${OWN}`,
      ];
  for (const [at, job] of jobs.entries()) {
    const names = Object.keys(job.tables).map(NAME[database]);
    const query = inOrder(job.query, job.table, database, job.isTotal);
    const row = isServer
      ? '(SELECT x.result FOR JSON PATH, INCLUDE_NULL_VALUES, WITHOUT_ARRAY_WRAPPER)'
      : "JSON_OBJECT('result', x.result)";
    lines.push(
      ...seedOf(job.tables, database),
      `SELECT '${START} ${at}'`,
      `SELECT ${row} FROM (${query}) AS x ORDER BY x.${ORDER}`,
      `SELECT '${END}'`,
      ...names.map((name) => `DROP TABLE ${name}`),
    );
  }
  lines.push(...(isServer ? ['USE master'] : []), `DROP DATABASE ${OWN}`);
  return lines.join(go) + go;
}

function inProgram(database, jobs) {
  const folder = mkdtempSync(join(tmpdir(), 'aw-sql-'));
  const script = join(folder, 'all.sql');
  try {
    let output;
    if (database === 'sqlserver') {
      // The sign in front says that it is UTF-8.
      writeFileSync(script, `\ufeff${scriptFor(database, jobs)}`);
      output = execFileSync(
        'sqlcmd',
        [
          ...['-S', process.env.SQLSERVER, '-E', '-C', '-f', '65001'],
          ...['-y', '0', '-r', '0', '-i', script],
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      );
    } else {
      output = execFileSync(
        'mysql',
        [
          ...['--batch', '--raw', '--skip-column-names', '--force'],
          '--default-character-set=utf8mb4',
          ...(process.env.MYSQL_ARGS ?? '').split(' ').filter(Boolean),
        ],
        {
          encoding: 'utf8',
          input: scriptFor(database, jobs),
          stdio: ['pipe', 'pipe', 'pipe'],
        },
      );
    }
    return read(output, jobs);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function read(output, jobs) {
  const lines = output.split(/\r?\n/);
  return jobs.map((job, at) => {
    const start = lines.indexOf(`${START} ${at}`);
    const end = lines.indexOf(END, start);
    if (start < 0 || end < 0) return { error: 'It did not run.' };
    const rows = lines.slice(start + 1, end).filter((line) => line.trim());
    try {
      return rows.map((line) => {
        const { result } = JSON.parse(line);
        return job.isText ? result : plain(result);
      });
    } catch {
      return { error: rows.join('\n') };
    }
  });
}

// The same, apart from the last digits that a sheet doesn't keep either.
export function isSame(one, two) {
  if (typeof one === 'boolean' && typeof two === 'number')
    return Number(one) === two;
  if (typeof one === 'number' && typeof two === 'boolean')
    return one === Number(two);
  if (typeof one !== 'number' || typeof two !== 'number') return one === two;
  return (
    Math.abs(one - two) <= 1e-9 * Math.max(1, Math.abs(one), Math.abs(two))
  );
}

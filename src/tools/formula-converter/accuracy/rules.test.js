// AC-11, AC-19 and AC-20: each rule gives in a database what it gives in a sheet.
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { expect, test } from 'vitest';
import { createItem } from '../../../lib/sheet/work.js';
import { changed, sheet } from '../logic.js';
import { convert } from '../convert.js';
import { isSame, runAll } from './engines.js';
import { asInDatabase, filled, RULES, tables } from './rules.js';

const KNOWN = JSON.parse(
  readFileSync(new URL('./rules.json', import.meta.url), 'utf8'),
);
const START = createItem(sheet, 'c1', '2027-05-20T09:00:00.000Z');
const serial = (text) => Date.parse(text) / 86400000 + 25569;

async function wrongIn(to) {
  const jobs = RULES.map(({ formula, isTotal }) => {
    const item = filled(changed(START, { to, formula }));
    const { result, refused, missing, shape } = convert(item);
    if (refused || missing || (shape === 'total') !== isTotal)
      throw new Error(`${formula}: ${refused?.why ?? missing} ${shape}`);
    const all = KNOWN[formula].map(asInDatabase);
    const isText = all.some((value) => typeof value === 'string');
    // A sheet writes 0 for an empty cell that a lookup found, also between texts. The
    // spec has an empty text there.
    const gives = all.map((value) => (isText && value === 0 ? '' : value));
    return {
      ...{ formula, isTotal, tables, query: result, table: 'sales', gives },
      isText,
    };
  });
  const found = await runAll(to, jobs);
  return jobs.flatMap(({ formula, gives, query }, at) => {
    // A day is a number in a sheet.
    const rows = Array.isArray(found[at])
      ? found[at].map((value, row) =>
          typeof gives[row] === 'number' && /^\d{4}-\d\d-\d\d$/.test(value)
            ? serial(value)
            : value,
        )
      : found[at];
    const isRight =
      Array.isArray(rows) &&
      rows.length === gives.length &&
      rows.every((value, row) => isSame(gives[row], value));
    return isRight ? [] : [{ formula, query, gives, found: rows }];
  });
}

test('PostgreSQL gives what a sheet gives', async () => {
  expect(await wrongIn('postgresql')).toEqual([]);
}, 120_000);
test.runIf(process.env.SQLSERVER)(
  'so does SQL Server',
  async () => {
    expect(await wrongIn('sqlserver')).toEqual([]);
  },
  120_000,
);
test.runIf(process.env.MYSQL_ARGS)(
  'so does MySQL',
  async () => {
    expect(await wrongIn('mysql')).toEqual([]);
  },
  120_000,
);

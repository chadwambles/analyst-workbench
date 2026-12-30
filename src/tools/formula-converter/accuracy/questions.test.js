// R14 and AC-22: both halves of the questions. The closed half was opened when the
// converter was finished, in step 77.8.
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { expect, test } from 'vitest';
import { checkRuns, checkWords } from './run.js';

const read = (name) =>
  JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const QUESTIONS = [...read('./open.json'), ...read('./closed.json')];

test.each(
  QUESTIONS.map((question) => [question.id, question.formula, question]),
)('%s: %s', (_, __, question) => {
  expect(checkWords(question)).toEqual([]);
});

test('PostgreSQL gives what the sheet gives', async () => {
  const found = await checkRuns('postgresql', QUESTIONS);
  expect(found.length).toBeGreaterThan(10);
  expect(found.filter(({ wrong }) => wrong)).toEqual([]);
}, 60_000);

// Only where they are: SQLSERVER is the name of a server, and MYSQL_ARGS how to get in.
test.runIf(process.env.SQLSERVER)(
  'SQL Server too',
  async () => {
    const found = await checkRuns('sqlserver', QUESTIONS);
    expect(found.length).toBeGreaterThan(10);
    expect(found.filter(({ wrong }) => wrong)).toEqual([]);
  },
  60_000,
);

test.runIf(process.env.MYSQL_ARGS)(
  'MySQL too',
  async () => {
    const found = await checkRuns('mysql', QUESTIONS);
    expect(found.length).toBeGreaterThan(10);
    expect(found.filter(({ wrong }) => wrong)).toEqual([]);
  },
  60_000,
);

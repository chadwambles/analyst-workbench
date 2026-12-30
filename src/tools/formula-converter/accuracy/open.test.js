// R14 and AC-22: the open half of the questions.
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { expect, test } from 'vitest';
import { checkRuns, checkWords } from './run.js';

const QUESTIONS = JSON.parse(
  readFileSync(new URL('./open.json', import.meta.url), 'utf8'),
);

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

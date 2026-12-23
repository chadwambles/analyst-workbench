import { expect, test } from 'vitest';
import { readRows, REQUIRED } from './import.js';
import { CSV_COLUMNS } from './logic.js';

const HEADER = CSV_COLUMNS.map(({ label }) => label).join(',');

test('reads a file with the columns from "Download CSV"', () => {
  const { rows } = readRows(`${HEADER}\nsome text\n`);
  expect(rows).toHaveLength(1);
});

test('says why a file cannot be used', () => {
  expect(REQUIRED).toContain('matrix');
  expect(
    readRows(
      'kind,reference,text,links to,left out because,gap,matrix number\nx\n',
    ).problem,
  ).toContain('"matrix"');
  expect(readRows(HEADER).problem).toContain('no matrices');
});

test.todo('a CSV from this tool comes back with nothing lost');
test.todo('copied Markdown comes back');
test.todo('the example in SKILL.md is ready, with no errors');

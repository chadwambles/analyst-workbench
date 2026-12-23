import { expect, test } from 'vitest';
import { readRows, REQUIRED } from './import.js';
import { CSV_COLUMNS } from './logic.js';

const HEADER = CSV_COLUMNS.map(({ label }) => label).join(',');

test('reads a file with the columns from "Download CSV"', () => {
  const { rows } = readRows(`${HEADER}\nsome text\n`);
  expect(rows).toHaveLength(1);
});

test('says why a file cannot be used', () => {
  expect(REQUIRED).toContain('ranking');
  expect(
    readRows(
      'method,reach counts,option,reach,impact,confidence,effort,value,urgency,risk,job size,group,moscow effort,why more than 60%,why,rank,score,missing,ranking number\nx\n',
    ).problem,
  ).toContain('"ranking"');
  expect(readRows(HEADER).problem).toContain('no rankings');
});

test.todo('a CSV from this tool comes back with nothing lost');
test.todo('copied Markdown comes back');
test.todo('the example in SKILL.md is ready, with no errors');

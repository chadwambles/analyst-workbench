import { expect, test } from 'vitest';
import { readRows, REQUIRED } from './import.js';
import { CSV_COLUMNS } from './logic.js';

const HEADER = CSV_COLUMNS.map(({ label }) => label).join(',');

test('reads a file with the columns from "Download CSV"', () => {
  const { rows } = readRows(`${HEADER}\nsome text\n`);
  expect(rows).toHaveLength(1);
});

test('says why a file cannot be used', () => {
  expect(REQUIRED).toContain('readout');
  expect(
    readRows(
      'fact,kind,who gets it,for the sponsor,for the team,as of,bottom line,needed from the sponsor,what exactly,by when,why there is no problem,why only one hears about a problem,missing,readout number\nx\n',
    ).problem,
  ).toContain('"readout"');
  expect(readRows(HEADER).problem).toContain('no readouts');
});

test.todo('a CSV from this tool comes back with nothing lost');
test.todo('copied Markdown comes back');
test.todo('the example in SKILL.md is ready, with no errors');

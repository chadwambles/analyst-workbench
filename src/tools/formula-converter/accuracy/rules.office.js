// AC-11: a real spreadsheet program gives what rules.json says, so the databases are
// compared with that. With MAKE=yes it writes rules.json, which only Excel may do.
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { expect, test } from 'vitest';
import {
  calculateAll,
  differences,
  isExcel,
} from '../../../../scripts/office/calculate.js';
import { makeWorkbook } from '../../../../scripts/office/workbook.js';
import { lettersOf } from '../cells.js';
import { ROWS, RULES, sheetsOf } from './rules.js';

const FILE = new URL('./rules.json', import.meta.url);
const letterAt = (index) => lettersOf(19 + index);

test('AC-11: the sheet gives what the databases are compared with', () => {
  const [found] = calculateAll([makeWorkbook(sheetsOf(letterAt))]);
  const valuesAt = (index, isTotal) =>
    Array.from(
      { length: isTotal ? 1 : ROWS },
      (_, row) => found.Sales[`${letterAt(index)}${row + 2}`] ?? null,
    );
  if (process.env.MAKE === 'yes' && isExcel) {
    const all = Object.fromEntries(
      RULES.map(({ formula, isTotal }, at) => [formula, valuesAt(at, isTotal)]),
    );
    writeFileSync(FILE, `${JSON.stringify(all, null, 1)}\n`);
  }
  const known = JSON.parse(readFileSync(FILE, 'utf8'));
  expect(Object.keys(known)).toEqual(RULES.map(({ formula }) => formula));
  const expected = Object.fromEntries(
    RULES.flatMap(({ formula }, at) =>
      known[formula].map((value, row) => [`${letterAt(at)}${row + 2}`, value]),
    ),
  );
  expect(differences(expected, found.Sales)).toEqual([]);
});

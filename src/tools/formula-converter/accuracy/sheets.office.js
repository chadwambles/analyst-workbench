// AC-11: a real spreadsheet program gives the same for a formula and for what the converter
// made of it. LibreOffice and Excel have no ARRAYFORMULA, but calculate every formula as
// if it is there. A function that only Google Sheets has is left out.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import {
  calculateAll,
  differences,
  isExcel,
} from '../../../../scripts/office/calculate.js';
import { makeWorkbook } from '../../../../scripts/office/workbook.js';
import { lettersOf } from '../cells.js';
import { convert } from '../convert.js';

const read = (name) =>
  JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const QUESTIONS = [...read('./open.json'), ...read('./closed.json')].filter(
  ({ to, refused }) => ['excel', 'sheets'].includes(to) && refused === null,
);

// Written in the way of Google Sheets, so no other program reads it.
const ONLY_SHEETS =
  /REGEXMATCH|C2:C,|C2:C5,TRUE\)|IFNA\(FILTER|REGEXEXTRACT|COUNTUNIQUE|SPLIT\(A2,"[^"]*"(?:,FALSE,FALSE)?\)|:B\)|FALSE\)$|C2:C6>10\)$|,5;/;
const NOT_IN_LIBREOFFICE =
  /TEXTBEFORE|TEXTSPLIT|REGEXEXTRACT|REGEXTEST|TEXTAFTER/;
const canRun = (text, program) => {
  if (!isExcel && NOT_IN_LIBREOFFICE.test(text)) return false;
  return program === 'excel' || !ONLY_SHEETS.test(text);
};
// A file has a point in a number, and commas between the parts.
const asInFile = (text) =>
  /\d,\d+;/.test(text)
    ? text.replace(/(\d),(\d)/g, '$1.$2').replaceAll(';', ',')
    : text;
const asTyped = (text) => {
  const plain = asInFile(text).replace(/ARRAYFORMULA\((.*)\)/, '$1');
  return plain.startsWith('=') ? plain : `=${plain}`;
};
const START = 30;
// A date in the questions is { date }, and in a cell the number of that day.
const FIRST = Date.UTC(1899, 11, 30);
const plain = (value) =>
  value?.date ? (Date.parse(value.date) - FIRST) / 86400000 : value;

const jobs = QUESTIONS.flatMap((question) => {
  const { id, from, to, formula, data, gives } = question;
  return [
    [`${id} as it was`, formula, from],
    [`${id} converted`, convert(question).text, to],
  ]
    .filter(([, text, program]) => canRun(text, program))
    .map(([name, text]) => ({ name, text, data, gives }));
});

test('AC-11: both formulas give the same', () => {
  expect(jobs.length).toBeGreaterThan(20);
  const made = jobs.map(({ text, data, gives }) => {
    const grid = Array.isArray(gives) ? gives : [[gives]];
    const place = (row, column) => `${lettersOf(START + column)}${2 + row}`;
    const over = `${place(0, 0)}:${place(grid.length - 1, grid[0].length - 1)}`;
    const cells = {
      ...Object.fromEntries(
        Object.entries(data.Sheet1).map(([name, value]) => [
          name,
          plain(value),
        ]),
      ),
      [place(0, 0)]: {
        formula: asTyped(text),
        ...(over !== `${place(0, 0)}:${place(0, 0)}` && { over }),
        ...(text.startsWith('=LET(') && { names: ['total'] }),
      },
    };
    const expected = Object.fromEntries(
      grid.flatMap((row, r) =>
        row.map((value, c) => [place(r, c), plain(value)]),
      ),
    );
    return { book: makeWorkbook([{ name: 'Sheet1', cells }]), expected };
  });
  const found = calculateAll(made.map(({ book }) => book));
  const wrong = jobs.flatMap(({ name, text }, at) =>
    differences(made[at].expected, found[at].Sheet1).map(
      (line) => `${name}, ${text}: ${line}`,
    ),
  );
  expect(wrong).toEqual([]);
});

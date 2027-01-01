// Everything that the tool says about many workbooks, next to what was approved in
// said.txt. When a rule changes, `UPDATE=yes npx vitest run src/tools/workbook-checker/said`
// writes the file again. Read what changed before it is committed.
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { expect, test } from 'vitest';
import { toZip } from '../../lib/zip.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { openWorkbook } from './book.js';
import { lettersOf, readPlace } from './cells.js';
import { findIn } from './find.js';
import {
  nameOfFile,
  onlyName,
  withoutFolders,
  withoutPath,
} from './folders.js';
import { keyOf, moved } from './formulas.js';
import { countsOf, leftOutOf } from './groups.js';
import { counts, nextStep, sheet as shape } from './logic.js';
import samples from './sample.json';
import {
  addressOf,
  askWhy,
  counted,
  formulasOf,
  HAS_NO_ANSWER,
  listForOwner,
  noteOf,
  sayDate,
  sayWhole,
  titleOf,
  whatToDo,
} from './say.js';
import { bookFrom } from './testBook.js';
import { titled } from './title.js';
import { tellAll, tellItem } from './told.js';
import {
  looksLikeAnother,
  sayUnread,
  withFile,
  withNewer,
} from './versions.js';

const APPROVED = new URL('./said.txt', import.meta.url);
const NOW = '2027-03-04T12:00:00.000Z';
const LATER = '2027-03-11T12:00:00.000Z';

// ---- Sheets in few words ----

// down('D2', 1, '=B#*C#', 5): cells under each other. # is the row, and null is nothing.
const down = (start, ...all) => {
  const { row, column } = readPlace(start);
  return Object.fromEntries(
    all.flatMap((what, index) => {
      if (what === null) return [];
      const own = row + index;
      return [
        [
          `${lettersOf(column)}${own}`,
          typeof what === 'string' ? what.replaceAll('#', own) : what,
        ],
      ];
    }),
  );
};
// The same to the right. # is the letter of the column.
const right = (start, ...all) => {
  const { row, column } = readPlace(start);
  return Object.fromEntries(
    all.flatMap((what, index) => {
      if (what === null) return [];
      const own = lettersOf(column + index);
      return [
        [
          `${own}${row}`,
          typeof what === 'string' ? what.replaceAll('#', own) : what,
        ],
      ];
    }),
  );
};
const times = (count, what) => Array.from({ length: count }, () => what);
const F = '=B#*C#';
const S = '=#2+#3';
const error = (words, formula) => ({ error: words, formula });

// ---- What is found ----

const lineOf = (one) => {
  const { kind, count, detail, value, print } = one;
  return `- ${sayWhole(one)} (${[kind, count].filter(Boolean).join(' ')}) ${detail}${value ? ` {${value}}` : ''}${print ? ' [cut]' : ''}`;
};
const saysOf = ({ findings, more }) => {
  const lines = findings.map(lineOf);
  if (Object.keys(more).length > 0) lines.push(`more: ${JSON.stringify(more)}`);
  return lines.length > 0 ? lines : ['(nothing)'];
};

// A sheet called Prices with these cells. [cells, about the sheet, about the book]
const CASES = {
  // 1. A number typed over a formula
  'typed: in the middle': [down('D2', F, F, 500, F, F)],
  'typed: in the last cell': [down('D2', F, F, F, 500)],
  'typed: in the last cell, after two': [down('D2', F, F, 500)],
  'typed: in the first cell': [down('D2', 500, F, F, F, F)],
  'typed: two formulas and one': [down('D2', F, F, 500, F)],
  'typed: one formula on each side': [down('D2', F, 500, F)],
  'typed: 0 and less': [down('D2', F, F, F, 0, F, -4.5, F, F)],
  'typed: three in a row': [down('D2', F, F, 1, 2, 3, F, F)],
  'typed: as many as there are formulas': [down('D2', F, F, 1, 2, 3, F)],
  'typed: with a $ in it': [
    down('D2', '=B#*$F$1', '=B#*$F$1', 9, '=B#*$F$1', '=B#*F$1'),
  ],
  'typed: a text over a formula': [down('D2', F, F, 'none', F, F)],
  'typed: yes over a formula': [down('D2', F, F, true, F, F)],
  'typed: nothing over a formula': [down('D2', F, F, null, F, F)],
  'typed: other formulas around it': [
    down('D2', '=B#*2', '=B#*3+1', '=A#', 9, F, F, F),
  ],
  'typed: before a total': [down('D2', F, F, F, 40, '=SUM(D2:D5)')],
  'typed: before another formula': [
    down('D2', F, F, F, 40, '=B#-C#', '=B#-C#'),
  ],
  'typed: shipping under an invoice': [
    {
      ...down('B2', 1, 2, 3),
      ...down('C2', 5, 6, 7),
      ...down('D2', F, F, F, 40),
    },
  ],
  'typed: the last line of an invoice': [
    {
      ...down('B2', 1, 2, 3, 4),
      ...down('C2', 5, 6, 7, 8),
      ...down('D2', F, F, F, 40),
    },
  ],
  'typed: in a row': [right('B4', S, S, 7, S, S)],
  'typed: the last of a row': [right('B4', S, S, S, 7)],
  'typed: two columns of them': [
    {
      ...down('D2', F, F, 5, F, F),
      ...down('E2', '=D#+1', '=D#+1', 6, '=D#+1', '=D#+1'),
    },
  ],
  'typed: a column with amounts beside rows with formulas': [
    {
      ...right('B2', '=A2', '=B2', '=C2', 11),
      ...right('B3', '=A3', '=B3', '=C3', 12),
      ...right('B4', '=A4', '=B4', '=C4', 13),
    },
  ],
  'typed: in an array formula': [
    down('D2', { formula: '=B2:B6*C2:C6', value: 1 }, 2, 3, 4, 5),
    { arrays: ['D2:D6'] },
  ],
  'typed: under a spill': [
    down('D2', { formula: '=B2:B4*2', value: 1 }, 2, 3, 40),
    { arrays: ['D2:D4'] },
  ],
  'typed: a long formula': [
    down(
      'D2',
      ...times(3, `=B#+${times(60, 'C#').join('+')}`),
      9,
      `=B#+${times(60, 'C#').join('+')}`,
    ),
  ],

  'typed: a line of an invoice with only an amount': [
    {
      ...down('B2', 1, 2, 3, 4),
      ...down('C2', 5, 6, 7),
      ...down('D2', F, F, F, 40),
    },
  ],
  'typed: in a table that is the same both ways': [
    Object.assign(
      {},
      ...[2, 3, 4, 5, 6].map((nr) =>
        right(`B${nr}`, ...times(5, `=$A${nr}*#$1`)),
      ),
      { D4: 7 },
    ),
  ],
  'typed: in a spill that is larger than the sheet': [
    {
      ...down('D2', { formula: '=B2:B900', value: 1 }, 2, 3, 4),
      ...down('F2', '=E#', '=E#', '=E#', 9),
    },
    { arrays: ['D2:D900'] },
  ],
  'typed: cells that are not in order': [
    Object.fromEntries(
      Object.entries({
        ...down('B2', F, F, F, 6),
        ...down('D2', F, F, F, 5),
      }).reverse(),
    ),
  ],

  // 2. A formula that differs from its neighbors
  'differs: in the middle': [down('D2', F, F, '=B#+C#', F, F)],
  'differs: a fixed answer to one row': [down('D2', F, F, F, '=B4*C4', F, F)],
  'differs: with one on a side': [down('D2', F, '=B#+C#', F, F, F)],
  'differs: at the end': [down('D2', F, F, F, F, '=B#+C#')],
  'differs: two of them': [down('D2', F, F, F, '=B#+C#', '=B#+C#', F, F, F)],
  'differs: two of them, with two on both sides': [
    down('D2', F, F, '=B#+C#', '=B#+C#', F, F),
  ],
  'differs: two that are each another one': [
    down('D2', F, F, '=B#+C#', '=B#-C#', F, F),
  ],
  'differs: another formula after it': [
    down('D2', F, F, '=B#+C#', '=B#-1', '=B#-1'),
  ],
  'differs: only the letter case': [down('D2', F, F, '=b#*c#', F, F)],
  'differs: a total between them': [
    down('D2', F, F, F, '=SUM(D2:D4)', F, F, F),
  ],
  'differs: a total with plus signs': [
    down('D2', F, F, F, '=D2+D3+D4', F, F, F),
  ],
  'differs: plus signs with a cell of another column': [
    down('D2', F, F, F, '=D2+D3+C4', F, F, F),
  ],
  'differs: one cell of its own column': [down('D2', F, F, F, '=D2', F, F, F)],
  'differs: in a row': [right('B4', S, S, '=D2-D3', S, S)],
  'differs: a total with plus signs in a row': [
    right('B4', S, S, '=B4+C4', S, S),
  ],
  'differs: a column of its own': [
    {
      ...right('B4', S, S, '=D2-D3', S, S),
      ...right('B5', '=#3+#4', '=#3+#4', '=D3-D4', '=#3+#4', '=#3+#4'),
    },
  ],
  'differs: its answer is yes': [
    down('D2', F, F, { formula: '=B4>C4', value: true }, F, F),
  ],
  'differs: its answer is an error': [
    down('D2', F, F, error('#DIV/0!', '=B4/C4'), F, F),
  ],
  'differs: its answer is a text': [
    down('D2', F, F, { formula: '=B4&C4', text: 'ab' }, F, F),
  ],
  'differs: without an answer': [down('D2', F, F, { formula: '=B4+C4' }, F, F)],
  'differs: long formulas': [
    down(
      'D2',
      ...times(2, `=B#+${times(60, 'C#').join('+')}`),
      `=B#-${times(60, 'C#').join('-')}`,
      ...times(2, `=B#+${times(60, 'C#').join('+')}`),
    ),
  ],
  'differs: a short one between long ones': [
    down(
      'D2',
      ...times(2, `=B#+${times(60, 'C#').join('+')}`),
      '=B#',
      ...times(2, `=B#+${times(60, 'C#').join('+')}`),
    ),
  ],

  'differs: plus signs with something else in it': [
    {
      ...down('D2', F, F, F, '=D2+D3*2', F, F, F),
      ...down('F2', '=D#', '=D#', '=D#', '=F2+F3+5', '=D#', '=D#', '=D#'),
    },
  ],
  'differs: in a row, with another formula under it': [
    { ...right('B4', S, S, '=D2-D3', S, S), D5: '=A1' },
  ],
  'differs: in a table that is the same both ways': [
    Object.assign(
      {},
      ...[2, 3, 4, 5, 6].map((nr) =>
        right(`B${nr}`, ...times(5, `=$A${nr}*#$1`)),
      ),
      { D4: '=$A4+D$1' },
    ),
  ],

  // 3. A total that leaves out rows
  'total: the row under the range': [
    down('D2', 1, 3, 5, 4, null, '=SUM(D2:D4)'),
  ],
  'total: the row above the range': [down('D2', 3.5, 4, 5, '=SUM(D3:D4)')],
  'total: rows on both sides': [down('D2', 3.5, 8, 4, 5, 6, 9, '=SUM(D4:D5)')],
  'total: all rows are in it': [down('D2', 1, 3, 5, '=SUM(D2:D4)')],
  'total: an empty row between': [down('D2', 1, 3, null, 5, '=SUM(D2:D3)')],
  'total: the total above the numbers': [down('D2', '=SUM(D3:D4)', 3, 8, 5)],
  'total: a year on top': [down('D2', 2027, 3, 5, '=SUM(D3:D4)')],
  'total: a text on top': [down('D2', 'Price', 3, 5, '=SUM(D3:D4)')],
  'total: a year at the end': [down('D2', 3, 5, 2027, '=SUM(D2:D3)')],
  'total: a year that is no year': [down('D2', 1899, 3, 5, '=SUM(D3:D4)')],
  'total: the last year that is one': [down('D2', 2100, 3, 5, '=SUM(D3:D4)')],
  'total: 1900 and 2101': [
    {
      ...down('D2', 1900, 3, 5, '=SUM(D3:D4)'),
      ...down('F2', 2101, 3, 5, '=SUM(F3:F4)'),
    },
  ],
  'total: weeks on top': [
    {
      ...right('B1', 1, 2, 3),
      ...down('B2', 5, 8, '=SUM(B2:B3)'),
      ...down('C2', 6, 7, '=SUM(C2:C3)'),
      ...down('D2', 6, 9, '=SUM(D2:D3)'),
    },
  ],
  'total: Week in front of a number on top': [
    { A1: 'Week', B1: 14, ...down('B2', 5, 8, '=SUM(B2:B3)') },
  ],
  'total: a number on top without a name': [
    { A1: 'Costs', B1: 14, ...down('B2', 5, 8, '=SUM(B2:B3)') },
  ],
  'total: a subtotal': [down('D2', 1, 3, '=SUM(D2:D3)', 5, 6, '=SUM(D5:D6)')],
  'total: a range that starts below a subtotal': [
    down('D2', 1, 3, '=SUM(D2:D3)', 5, 6, 7, '=SUM(D6:D7)'),
  ],
  'total: the rest is in it too': [down('D2', 1, 3, 5, 6, '=SUM(D2:D3)+D4+D5')],
  'total: the rest is in a second range': [
    down('D2', 1, 3, 5, 6, '=SUM(D2:D3,D4:D5)'),
  ],
  'total: a range from the bottom up': [down('D2', 1, 3, 5, 6, '=SUM(D4:D3)')],
  'total: other functions': [
    {
      ...down('B2', 1, 3, 5, '=AVERAGE(B2:B3)'),
      ...down('C2', 1, 3, 5, '=COUNT(C2:C3)'),
      ...down('D2', 1, 3, 5, '=MIN(D2:D3)'),
      ...down('E2', 1, 3, 5, '=MAX(E2:E3)'),
      ...down('F2', 1, 3, 5, '=SUBTOTAL(9,F2:F3)'),
      ...down('G2', 1, 3, 5, '=COUNTA(G2:G3)'),
      ...down('H2', 1, 3, 5, '=PRODUCT(H2:H3)'),
    },
  ],
  'total: in another function': [down('D2', 1, 3, 5, '=ROUND(SUM(D2:D3),2)')],
  'total: of another column': [{ ...down('D2', 1, 3, 5), E5: '=SUM(D2:D3)' }],
  'total: of another sheet': [down('D2', 1, 3, 5, '=SUM(Costs!D2:D3)')],
  'total: of two columns': [
    { ...down('C2', 1, 3, 5), ...down('D2', 1, 3, 5, '=SUM(C2:D3)') },
  ],
  'total: with $ in it': [down('D2', 1, 3, 5, '=SUM($D$2:$D$3)')],
  'total: of one cell': [down('D2', 1, 3, 5, '=SUM(D4)')],
  'total: a text after it': [down('D2', 1, 3, 'none', '=SUM(D2:D3)')],
  'total: a number stored as text after it': [
    down('D2', 1, 3, '5', '=SUM(D2:D3)'),
  ],
  'total: a date on top': [
    down('D2', { value: 46000, isDate: true }, 3, 5, '=SUM(D3:D4)'),
  ],
  'total: the latest of dates': [
    down(
      'D2',
      { value: 46000, isDate: true },
      { value: 46001, isDate: true },
      { value: 46003, isDate: true },
      { formula: '=MAX(D2:D3)', value: 46001, isDate: true },
    ),
  ],
  'total: of formulas': [down('D2', F, F, F, F, '=SUM(D2:D4)')],
  'total: profit uses the number and the total': [
    { ...down('B2', 90, 3, 5, '=SUM(B3:B4)'), B7: '=B2-B5' },
  ],
  'total: another formula uses only the number': [
    { ...down('B2', 90, 3, 5, '=SUM(B3:B4)'), B7: '=B2-C5' },
  ],
  'total: in a row': [right('B3', 1, 3, 5, '=SUM(B3:C3)')],
  'total: two columns before it': [right('B3', 1.5, 2, 3, 5, '=SUM(D3:E3)')],
  'total: a year in front of a row': [right('B3', 2027, 3, 5, '=SUM(C3:D3)')],
  'total: a customer number in front of a row': [
    {
      ...right('B2', 'Customer', 'Jan', 'Feb', 'Total'),
      ...right('B3', 118, 3, 5, '=SUM(C3:D3)'),
    },
  ],
  'total: an amount in front of a row': [
    {
      ...right('B2', 'Start', 'Jan', 'Feb', 'Total'),
      ...right('B3', 118, 3, 5, '=SUM(C3:D3)'),
    },
  ],
  'total: names of rows': [
    Object.assign(
      {},
      ...[
        { text: '#' },
        'No.',
        'Order ID',
        'Item code',
        'Week 1',
        'Idea',
        'Notes',
      ].map((name, index) => ({
        ...right(`${lettersOf(1 + index * 5)}2`, name, 'Jan', 'Feb', 'Total'),
        ...right(
          `${lettersOf(1 + index * 5)}3`,
          118,
          3,
          5,
          `=SUM(${lettersOf(2 + index * 5)}3:${lettersOf(3 + index * 5)}3)`,
        ),
      })),
    ),
  ],
  'total: totals beside each other': [
    {
      ...down('B2', 1, 3, 5, '=SUM(B2:B3)'),
      ...down('C2', 1, 3, 5, '=SUM(C2:C3)'),
      ...down('D2', 1, 3, 5, '=SUM(D2:D4)'),
    },
  ],
  'total: rows and columns': [
    {
      ...down('D1', 4, 5, 6),
      ...right('A4', 1, 2, 3, '=SUM(D1:D2)+SUM(A4:B4)'),
    },
  ],
  'total: a long formula': [
    down('D2', 1, 3, 5, `=SUM(D2:D3)+${times(60, 'C5').join('+')}`),
  ],

  'total: a number like a year on top': [
    down('D2', 2027.5, 3, 5, '=SUM(D3:D4)'),
  ],
  'total: of this column and the next': [
    { ...down('D2', 1, 3, 5, '=SUM(D2:E3)'), ...down('E2', 1, 3, 5) },
  ],
  'total: of this row and another': [
    {
      ...right('B2', 1, 3, 5, '=SUM(B2:C3)'),
      ...right('B5', 1, 3, 5, '=SUM(B4:C5)'),
    },
  ],
  'total: in a row, with a range from right to left': [
    right('B3', 1, 3, 5, 6, '=SUM(B3:C3)+SUM(E3:D3)'),
  ],
  'total: Customer lower in the column': [
    {
      ...right('B2', 'Start', 'Jan', 'Feb', 'Total'),
      ...right('B3', 118, 3, 5, '=SUM(C3:D3)'),
      B5: 'Customer',
    },
  ],
  'total: Customer with spaces': [
    {
      ...right('B2', ' Customer ', 'Jan', 'Feb', 'Total'),
      ...right('B3', 118, 3, 5, '=SUM(C3:D3)'),
    },
  ],

  // 4. An error
  'error: each of them': [
    down(
      'B2',
      error('#N/A', '=VLOOKUP(A#,F:G,2,0)'.replace('#', 2)),
      error('#REF!', '=A3+#REF!'),
      error('#VALUE!', '=A4+"a"'),
      error('#NAME?', '=SUMM(A5)'),
      error('#DIV/0!', '=A6/C6'),
      error('#NUM!', '=SQRT(-A7)'),
      error('#NULL!', '=SUM(A1 B1)'),
      error('#SPILL!', '=E1:E9'),
      error('#CALC!', '=FILTER(A1:A9,A1:A9>5)'),
    ),
  ],
  'error: the same down a column': [
    down('B2', ...[2, 3, 4].map((row) => error('#N/A', `=A${row}`))),
  ],
  'error: two kinds in the same formula': [
    down(
      'B2',
      error('#N/A', '=A2'),
      error('#REF!', '=A3'),
      error('#REF!', '=A4'),
    ),
  ],
  'error: typed, without a formula': [{ B2: error('#N/A') }],
  'error: a lost cell that is hidden': [{ B2: '=IFERROR(#REF!,0)' }],
  'error: a lost cell in a text or in a name': [
    { B2: '="#REF!"', B4: "='#REF!'!A1" },
  ],
  'error: in a spill': [
    down('B2', error('#N/A', '=A2:A4*1'), error('#N/A'), error('#DIV/0!')),
    { arrays: ['B2:B4'] },
  ],
  'error: a sheet that was deleted': [{ B2: '=#REF!A1+A2' }],
  'error: none': [{ B2: '=IFERROR(A2,"#N/A")' }],

  // 5. Numbers stored as text
  'text: with numbers in the column': [down('B2', 5, '7', 8)],
  'text: two without a number': [down('B2', 'Price', '7', '8')],
  'text: three without a number': [down('B2', 'Price', '7', '8', '9')],
  'text: next to each other and apart': [
    down('B1', 'Price', 5, '7', '8', 9, '10'),
  ],
  'text: each way to write a number': [
    down(
      'B1',
      'Price',
      1,
      ...[
        '-5',
        '1.5',
        '1,250',
        '1,234,567.89',
        '$40',
        '-$40',
        '$-40',
        '12%',
        '(500)',
        '€5',
        '£5',
        '¥5',
        ' 7 ',
        '0',
        '0.5',
        '123456789012345',
      ].flatMap((text) => [text, 1]),
    ),
  ],
  'text: no numbers': [
    down(
      'B1',
      'Price',
      1,
      ...[
        '1,25',
        '1.2.3',
        '5 kg',
        'five',
        '3/4/2027',
        '1234567890123456',
        { text: '#5' },
        '(500)5',
        '5(500)',
        '',
        ' ',
      ],
    ),
  ],
  'text: zeros in front': [down('B2', 5, '007', '12', 8)],
  'text: codes in the column': [
    {
      ...down('B2', 5, '10235', '10235B'),
      ...down('C2', 5, '1023', 'AB-1023'),
      ...down('D2', 5, '1023', 'ABCDE-1023'),
      ...down('E2', 5, '102', '102B'),
      ...down('F2', 5, '102', 'Q1'),
    },
  ],
  'text: a code with spaces': [down('B2', 5, '12', ' 007 ')],
  'text: a heading': [
    { ...right('B1', '2026', '2027', '2028'), ...right('B2', 5, 6, 7) },
  ],
  'text: a heading of a table': [
    { ...down('B1', 'x', '2026', 5, 6) },
    { headings: new Set(['B2']) },
  ],
  'text: on top, with another under it': [down('B1', '4', '5', 6)],
  'text: the answer of a formula': [
    down('B1', 5, { formula: '=A2&""', text: '7' }, 8),
  ],
  'text: in a spill': [
    down('B1', 5, { formula: '=A2:A3&""', text: '7' }, '8', 9),
    { arrays: ['B2:B3'] },
  ],

  // 9. Hidden rows and columns
  'rows: one of each': [
    { ...down('B2', 1.5, 3, 5), ...right('B9', 1.5, 3, 5) },
    { hiddenRows: [[3, 3]], hiddenColumns: [[3, 3]] },
  ],
  'rows: some of each': [
    { ...down('B2', 1.5, 3, 5), ...right('B9', 1.5, 3, 5) },
    {
      hiddenRows: [
        [3, 4],
        [9, 9],
      ],
      hiddenColumns: [[2, 4]],
    },
  ],
  'rows: with nothing in them': [
    down('B2', 1.5, null, null, 5),
    { hiddenRows: [[3, 4]], hiddenColumns: [[5, 6]] },
  ],
  'rows: by a filter': [
    down('B1', 'Name', 'a', 'b', 'c', 'd'),
    { hiddenRows: [[3, 4]], filters: ['B1:B5'] },
  ],
  'rows: by a filter, and more below it': [
    down('B1', 'Name', 'a', 'b', 'c', 'd', 'e', 'f'),
    { hiddenRows: [[3, 7]], filters: ['B1:B5'] },
  ],
  'rows: from above a filter to below it': [
    down('B1', 'Top', 'Name', 'b', 'c', 'd', 'e', 'f'),
    { hiddenRows: [[1, 7]], filters: ['B2:B4'] },
  ],
  'rows: with an empty part': [
    down('B1', 'Name', 'a', 'b', null, null, 'e', 'f'),
    { hiddenRows: [[3, 5]], filters: ['B1:B3'] },
  ],
  'rows: one below a filter': [
    down('B1', 'Name', 'a', 'b', 'c', 'd', 'e'),
    { hiddenRows: [[3, 6]], filters: ['B1:B5'] },
  ],
  'rows: only a column in front of what is there': [
    down('B1', 1.5, 3),
    { hiddenColumns: [[1, 1]] },
  ],
  'rows: two filters': [
    down('B1', ...times(9, 'a')),
    { hiddenRows: [[2, 8]], filters: ['B4:B6', 'B1:B3'] },
  ],
  'rows: a filter without a range': [
    down('B1', 'Name', 'a', 'b'),
    { hiddenRows: [[3, 3]], filters: [''] },
  ],

  // 8, 11 and 12. The sheet and the file
  'sheet: hidden': [{ A1: 'a' }, { state: 'hidden' }],
  'sheet: very hidden': [{ A1: 'a' }, { state: 'veryHidden' }],
  'sheet: hidden, with an error in it': [
    { A1: error('#N/A') },
    { state: 'hidden' },
  ],
  'macros: in the file and in a sheet': [
    { A1: 'a' },
    { isMacro: true },
    { hasMacros: true, isManual: true },
  ],

  // 7. Links that aren't in a cell
  'link: in names and in the list': [
    { A1: "='[Rates.xlsx]March'!A1" },
    {},
    {
      names: [
        { name: 'Rate', formula: '=[Tax.xlsx]Sheet1!$A$1' },
        { name: 'Own', formula: '=Prices!$A$1' },
        { name: 'Both', formula: '=[Tax.xlsx]A!$A$1+[Old.xlsx]A!$A$1' },
      ],
      links: ['rates.xlsx', 'Tax.xlsx', 'Costs.xlsx', 'Costs.xlsx'],
    },
  ],

  'link: two cells to one file': [
    down('B2', '=[A.xlsx]S!A#', '=[A.xlsx]S!A#', '=[A.xlsx]S!$C$1'),
  ],

  // Cells with the same finding
  'groups: a block of them': [
    {
      ...down('B2', '=A#*1.07', '=A#*1.07', '=A#*1.07'),
      ...down('C2', '=B#*1.07', '=B#*1.07', '=B#*1.07'),
    },
  ],
  'groups: in a row': [right('B4', '=#1*1.07', '=#1*1.07', '=#1*1.07')],
  'groups: a gap in it': [down('B2', '=A#*1.07', '=A#*1.07', null, '=A#*1.07')],
  'groups: from top to bottom, and then from left to right': [
    { C2: '=A9*1.1', B2: '=A9*1.2', B1: '=A9*1.3', C1: '=A9*1.4' },
  ],
  'groups: two long formulas that start the same': [
    {
      B2: `=A2*1.07+${times(70, 'C2').join('+')}`,
      B4: `=A4*1.07+${times(70, 'C4').join('+')}+1.08`,
    },
  ],
  'signs: text that is turned around': [
    { B2: 5, B3: '\u200e7', B4: '="a\u202eb"&TODAY()' },
  ],
  'a line break in a formula': [{ B2: '=A2\r\n*1.07\n+A3\r' }],
  'an empty sheet': [{}],
};

const booksOf = ([cells, about = {}, more = {}]) =>
  bookFrom({ Prices: cells }, { ...more, sheets: { Prices: about } });

// 6, 7 and 10. One formula in a cell, and nothing around it.
const FORMULAS = [
  '=A2*1.07',
  '=A2/1.07',
  '=A2+5',
  '=A2-5',
  '=5-A2',
  '=1.07*A2',
  '=A2*-5',
  '=A2*(5)',
  '=A2*(-5)',
  '=A2*(5+B2)',
  '=A2*1.05^3',
  '=A2*(1.05^B2)',
  '=A2^3',
  '=A2^0.5',
  '=(A2+3)*1.21/4',
  '=A2*3+B2*3',
  '=A2*10%',
  '=A2*7%',
  '=A2*(7%)',
  '=A2*(1+7%)',
  '=A2*(1-15%)',
  '=A2>5',
  '=A2&5',
  '=IF(A2>5,3,4)',
  '=ROUND(A2,3)',
  '=ROUND(A2*1.21,3)',
  '=5*1.07',
  '=Rate*1.07',
  '=Sales[Price]*1.07',
  '=SUM(A2:A9)*1.07',
  '=A2*1.07*1.08*1.09',
  '=A2*1.5+"3*4"',
  '=A2*.5',
  '=A2*1E3',
  '=A2*1000000',
  ...[0, 1, 2, 7, 10, 12, 24, 30, 52, 60, 100, 360, 365, 1000, 1440].map(
    (number) => `=A2*${number}`,
  ),
  ...[3, 11, 31, 366, 1001].map((number) => `=A2/${number}`),
  '=TODAY()',
  '=now()-A2',
  '=RAND()*A2',
  '=RANDBETWEEN(1,6)',
  '=RANDARRAY(5)',
  '=OFFSET(A2,1,0)',
  '=INDIRECT("A2")',
  '=CELL("row",A2)',
  '=INFO("release")',
  '=TODAY ()+NOW()+TODAY()',
  '="TODAY()"',
  "='NOW()'!A1",
  '=MY.TODAY()',
  '=TODAYS(A2)',
  '=TODAY+A2',
  '=[Rates.xlsx]March!A1',
  "='[Rates 2027.xlsx]March'!A1",
  "='C:\\Users\\Dana\\[Rates.xlsx]March'!A1",
  "='[Dana''s rates.xlsx]March'!A1",
  "='[Rates.xlsx]It''s'!A1",
  '=[A.xlsx]S!A1+[B.xlsx]S!A1+[A.xlsx]T!A1',
  '=Rates.xlsx!Rate',
  "='Rates 2027.xlsx'!Rate",
  "='Dana''s rates.xlsm'!Rate",
  '=Sales[Price]',
  '=Sales[[#This Row],[Price]]',
  '="[Rates.xlsx]March!A1"',
  "=Costs!A1+'My costs'!B2",
  '=INDIRECT("C:\\Users\\Dana\\Rates.xlsx")',
  '=HYPERLINK("https://example.com/a?key=9f3c")',
  '=A2*',
  '=A2**1.07',
  '=)(',
];

// ---- The words of a finding ----

const WORDS = [
  {
    kind: 'typed',
    sheet: 'Prices',
    place: 'D14',
    count: '1',
    detail: '=B14*C14',
    value: '500',
  },
  {
    kind: 'typed',
    sheet: 'My prices',
    place: 'D14 to D20',
    count: '7',
    detail: '=B14*C14',
  },
  { kind: 'typed', sheet: 'Prices', place: 'D14', count: '1' },
  {
    kind: 'differs',
    sheet: 'Prices',
    place: 'D20',
    count: '1',
    detail: '=B20+C20, in place of =B20*C20',
  },
  {
    kind: 'differs',
    sheet: "Dana's",
    place: 'D20 to D21',
    count: '2',
    detail: '=B20+C20, in place of =B20*C…',
  },
  {
    kind: 'total',
    sheet: 'Prices',
    place: 'D31',
    count: '1',
    detail: '=SUM(D2:D29), without row 30',
  },
  {
    kind: 'total',
    sheet: 'Prices',
    place: 'D31 to F31',
    count: '3',
    detail: '=SUM(D2:D27), without rows 28 and 30',
  },
  {
    kind: 'total',
    sheet: 'Prices',
    place: 'D31',
    count: '1',
    detail: '=SUM(A31:B31), without column C',
  },
  { kind: 'total', sheet: 'Prices', place: 'D31', count: '1' },
  {
    kind: 'error',
    sheet: 'Prices',
    place: 'E5',
    count: '1',
    detail: '#N/A in =VLOOKUP(A2,F:G,2,0)',
  },
  {
    kind: 'error',
    sheet: 'Prices',
    place: 'E5',
    count: '1',
    detail: '#REF! in =A2+#REF!',
  },
  {
    kind: 'error',
    sheet: 'Prices',
    place: 'E5',
    count: '1',
    detail: '#N/A in =A2+#REF!',
  },
  { kind: 'rows', sheet: 'Prices', place: 'Rows 15 to 19', count: '5' },
  { kind: 'rows', sheet: 'Prices', place: 'Columns AB to AD', count: '3' },
  { kind: 'rows', sheet: 'Costs', place: 'Row 12', count: '1' },
  {
    kind: 'error',
    sheet: 'Prices',
    place: 'E5',
    count: '1',
    detail: '#REF! in =A2',
  },
  { kind: 'error', sheet: 'Prices', place: 'E5', count: '1', detail: '#N/A' },
  { kind: 'error', sheet: 'Prices', place: 'E5', count: '1' },
  { kind: 'text', sheet: 'Q1', place: 'A2', count: '1' },
  { kind: 'text', sheet: 'Q1', place: 'A2 to A4', count: '3', value: '12' },
  {
    kind: 'fixed',
    sheet: 'Prices',
    place: 'F2 to F8',
    count: '7',
    detail: '1.07 in =A2*1.07',
  },
  {
    kind: 'fixed',
    sheet: 'Prices',
    place: 'F2',
    count: '1',
    detail: '1.07 and 3 in =A2*1.07+3',
  },
  { kind: 'fixed', sheet: 'Prices', place: 'F2', count: '1' },
  {
    kind: 'link',
    sheet: 'Prices',
    place: 'G2',
    count: '1',
    detail: 'Rates.xlsx',
  },
  { kind: 'link', detail: 'Rates.xlsx in the name Rate' },
  { kind: 'link', detail: 'Rates.xlsx' },
  { kind: 'link' },
  { kind: 'sheet', sheet: 'Old', detail: 'Hidden' },
  { kind: 'sheet', sheet: 'Old', detail: 'Very hidden' },
  { kind: 'rows', sheet: 'Prices', place: 'Rows 5 to 9', count: '5' },
  { kind: 'rows', sheet: 'Prices', place: 'Row 5', count: '1' },
  { kind: 'rows', sheet: 'Prices', place: 'Column C', count: '1' },
  { kind: 'rows', sheet: 'Prices', place: 'Columns C to E', count: '3' },
  {
    kind: 'rows',
    sheet: 'Prices',
    place: 'Rows 5 to 9',
    count: '5',
    detail: 'Probably hidden by the filter',
  },
  {
    kind: 'volatile',
    sheet: 'Prices',
    place: 'H2',
    count: '1',
    detail: 'TODAY in =TODAY()-A2',
  },
  {
    kind: 'volatile',
    sheet: 'Prices',
    place: 'H2',
    count: '1',
    detail: 'OFFSET and INDIRECT in =OFFSET(A2,1,0)+INDIRECT("A2")',
  },
  {
    kind: 'volatile',
    sheet: 'Prices',
    place: 'H2',
    count: '1',
    detail: 'OFFSET and RAND in =OFFSET(A2,RAND(),0)',
  },
  { kind: 'volatile', sheet: 'Prices', place: 'H2', count: '1' },
  { kind: 'macros', detail: 'Macros' },
  { kind: 'macros', sheet: 'Macro1', detail: 'Excel 4.0 macros' },
  { kind: 'manual' },
];
const SHEETS = [
  'Prices',
  'My prices',
  "Dana's",
  'Q1',
  '2027',
  'R',
  'rc',
  'C',
  'RCA',
  'Año',
  'a_b.c',
  '_a',
  '.a',
  'a-b',
  'Prices2',
];
const ends = (cells, count, left, isCut) => ({
  partly: { cells, sheet: 'Costs', isCut },
  sheets: Array.from({ length: count }, () => ({})),
  left,
});
const UNREAD = [
  { partly: null },
  ends(500000, 3, 2, false),
  ends(500000, 3, 2, true),
  ends(500000, 3, 0, true),
  ends(1200, 200, 1, false),
];
const EMPTY = { sheet: '', place: '', count: '', detail: '', value: '' };
const findingOf = (parts, id = 'f1') =>
  newRow(shape, 'findings', id, { ...EMPTY, ...parts });
const itemOf = (findings, parts = {}) => ({
  ...createItem(shape, 'w1', NOW),
  title: 'Budget',
  file: 'Budget 2027.xlsx',
  ...parts,
  findings: findings.map((one, index) => findingOf(one, `f${index + 1}`)),
});
const wordsOf = (parts) => {
  const one = findingOf(parts);
  const own = listForOwner(itemOf([{ ...parts, answer: 'fix' }]));
  return [
    `# ${[parts.kind, parts.sheet, parts.place, parts.count, parts.detail].map((word) => word ?? '').join(' | ')}`,
    `whole: ${sayWhole(one)}`,
    `why: ${askWhy(one)}`,
    `do: ${whatToDo(one)}`,
    `title: ${titleOf(one)} | copy: ${addressOf(one)} | note: ${noteOf(one)}`,
    ...formulasOf(one).map(
      ({ heading, formula, isCut }) =>
        `${heading}: ${formula}${isCut ? ' (cut)' : ''}`,
    ),
    `owner: ${own.split('\n').slice(2).join(' / ')}`,
  ].join('\n');
};

// ---- What the file has ----

const HEAD = '<?xml version="1.0" encoding="UTF-8"?>';
const TYPES =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const relations = (...all) =>
  `${HEAD}<Relationships>${all
    .map(
      ([id, type, target, isOutside]) =>
        `<Relationship Id="${id}" Type="${TYPES}/${type}" Target="${target}"${isOutside ? ' TargetMode="External"' : ''}/>`,
    )
    .join('')}</Relationships>`;
// rows, or a whole sheet when it starts with "<worksheet".
const sheetXml = (rows) =>
  rows.startsWith('<')
    ? rows.startsWith('<row')
      ? `${HEAD}<worksheet><sheetData>${rows}</sheetData></worksheet>`
      : rows
    : `${HEAD}<worksheet><sheetData/></worksheet>`;
function partsOf(
  rows,
  { texts, styles, links = [], more = {}, book = {} } = {},
) {
  const { sheets = '<sheet name="Prices" r:id="rId1"/>', rest = '' } = book;
  return {
    '_rels/.rels': relations(['rId1', 'officeDocument', 'xl/workbook.xml']),
    'xl/workbook.xml': `${HEAD}<workbook><sheets>${sheets}</sheets>${rest}</workbook>`,
    'xl/_rels/workbook.xml.rels': relations(
      ['rId1', 'worksheet', 'worksheets/sheet1.xml'],
      ...(texts ? [['t', 'sharedStrings', 'sharedStrings.xml']] : []),
      ...(styles ? [['s', 'styles', 'styles.xml']] : []),
      ...links,
    ),
    'xl/worksheets/sheet1.xml': sheetXml(rows),
    ...(texts && { 'xl/sharedStrings.xml': `<sst>${texts}</sst>` }),
    ...(styles && { 'xl/styles.xml': `<styleSheet>${styles}</styleSheet>` }),
    ...more,
  };
}
const zipped = (parts) =>
  toZip(
    Object.entries(parts)
      .filter(([, what]) => what !== undefined)
      .map(([path, what]) =>
        typeof what === 'string' ? { path, text: what } : { path, bytes: what },
      ),
    new Date(NOW),
  );
const cellWords = (cell) =>
  [
    `${cell.place}${cell.isDate ? ' (date)' : ''}: ${JSON.stringify(cell.value)}`,
    cell.error && `error ${cell.error}`,
    cell.formula,
  ]
    .filter(Boolean)
    .join(' ');
function bookWords(answer) {
  if (answer === null) return ['stopped'];
  const { problem, book } = answer;
  if (problem) return [problem];
  const { sheets, names, links, ...rest } = book;
  return [
    JSON.stringify(rest),
    ...(names.length ? [`names: ${JSON.stringify(names)}`] : []),
    ...(links.length ? [`links: ${JSON.stringify(links)}`] : []),
    ...sheets.flatMap((sheet) => [
      `sheet ${JSON.stringify(sheet.name)} ${sheet.state}${sheet.isMacro ? ' macros' : ''} ${JSON.stringify([sheet.hiddenRows, sheet.hiddenColumns, sheet.filters, sheet.arrays, [...sheet.headings], [...sheet.totals]])}`,
      ...[...sheet.all()].map((cell) => `  ${cellWords(cell)}`),
    ]),
  ];
}

const outside = (...targets) => ({
  links: targets.map((_, index) => [
    `x${index + 1}`,
    'externalLink',
    `externalLinks/e${index + 1}.xml`,
  ]),
  book: {
    rest: `<externalReferences>${targets.map((_, index) => `<externalReference r:id="x${index + 1}"/>`).join('')}</externalReferences>`,
  },
  more: Object.fromEntries(
    targets.flatMap((target, index) => [
      [`xl/externalLinks/e${index + 1}.xml`, '<externalLink/>'],
      [
        `xl/externalLinks/_rels/e${index + 1}.xml.rels`,
        relations(['rId1', 'externalLinkPath', target, true]),
      ],
    ]),
  ),
});
const table = (attributes, inside = '') => ({
  more: {
    'xl/worksheets/_rels/sheet1.xml.rels': relations([
      'rId1',
      'table',
      '../tables/table1.xml',
    ]),
    'xl/tables/table1.xml': `<table ${attributes}>${inside}</table>`,
  },
});
const marked = (errors, { shapes, data } = {}) => ({
  links: [
    ['m1', 'sheetMetadata', 'metadata.xml'],
    ['m2', 'rdRichValue', 'richData/rdrichvalue.xml'],
    ['m3', 'rdRichValueStructure', '/xl/richData/shapes.xml'],
  ],
  more: {
    'xl/metadata.xml':
      data ??
      `<metadata><metadataTypes><metadataType name="XLDAPR"/><metadataType name="XLRICHVALUE"/></metadataTypes><futureMetadata name="XLDAPR"><bk><rvb i="9"/></bk></futureMetadata><futureMetadata name="XLRICHVALUE">${errors.map((_, index) => `<bk><rvb i="${index}"/></bk>`).join('')}</futureMetadata><cellMetadata><bk><rc t="1" v="0"/></bk></cellMetadata><valueMetadata>${errors.map((_, index) => `<bk><rc t="2" v="${index}"/></bk>`).join('')}<bk><rc t="1" v="0"/></bk></valueMetadata></metadata>`,
    'xl/richData/rdrichvalue.xml': `<rvData>${errors.map(([nr, ...values]) => `<rv s="${nr}">${values.map((value) => `<v>${value}</v>`).join('')}</rv>`).join('')}</rvData>`,
    'xl/richData/shapes.xml':
      shapes ??
      '<rvStructures><s t="_error"><k n="colOffset"/><k n="errorType"/></s><s t="_localImage"><k n="id"/></s><s t="_webimage"><k n="id"/></s><s t="_other"><k n="id"/></s></rvStructures>',
  },
});

const c = (place, value, more = '') =>
  `<c r="${place}"${more}><v>${value}</v></c>`;
const row = (nr, cells, more = '') => `<row r="${nr}"${more}>${cells}</row>`;
const f = (place, formula, attributes = '', value = '1') =>
  `<c r="${place}"><f${attributes}>${formula}</f>${value === null ? '' : `<v>${value}</v>`}</c>`;
const xf = (...ids) =>
  `<cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs>${ids.map((id) => `<xf numFmtId="${id}"/>`).join('')}</cellXfs><cellStyles><xf numFmtId="14"/></cellStyles>`;
const formats = (...codes) =>
  `<numFmts>${codes.map((code, index) => `<numFmt numFmtId="${164 + index}" formatCode="${code.replaceAll('"', '&quot;')}"/>`).join('')}</numFmts>${xf(...codes.map((_, index) => 164 + index))}`;
const styled = (count) =>
  row(
    1,
    Array.from({ length: count }, (_, at) =>
      c(`${lettersOf(at + 1)}1`, at, ` s="${at}"`),
    ).join(''),
  );
const FORMATS = [
  'yyyy-mm-dd',
  'h:mm',
  '[h]:mm',
  '[mm]:ss',
  '[ss]',
  'General',
  'General" days"',
  '0.00',
  '0" days"',
  '[Red]0.00',
  '[$-409]d',
  '[$USD]0',
  '0\\d',
  '0_d',
  '*d0',
  '0;d',
  'd;0',
  'MMM',
  '[hh]',
  '[mm]',
];

const BOOKS = {
  'one number': [row(1, c('A1', 5))],
  'every type of cell': [
    row(
      1,
      [
        c('A1', 0, ' t="s"'),
        c('B1', 1, ' t="s"'),
        c('C1', 7, ' t="s"'),
        c('D1', 'text_x000D_ &amp; more', ' t="str"'),
        '<c r="E1" t="inlineStr"><is><r><t>one </t></r><r><t>two</t></r><rPh><t>three</t></rPh></is></c>',
        c('F1', 1, ' t="b"'),
        c('G1', 0, ' t="b"'),
        c('H1', 'true', ' t="b"'),
        c('I1', '#N/A', ' t="e"'),
        c('J1', 'Dana', ' t="e"'),
        c('K1', '2027-03-04', ' t="d"'),
        c('L1', '2027-03-04T00:00:00Z', ' t="d"'),
        c('M1', 'soon', ' t="d"'),
        c('N1', '1.5E3'),
        c('O1', 3, ' t="n"'),
        '<c r="P1" s="3"/>',
      ].join(''),
    ),
    {
      texts:
        '<si><t>first</t></si><si><r><t>se</t></r><rPh sb="0"><t>no</t></rPh><r><t>cond</t></r></si>',
    },
  ],
  'errors that are known': [
    row(
      1,
      [
        '#NULL!',
        '#DIV/0!',
        '#VALUE!',
        '#REF!',
        '#NAME?',
        '#NUM!',
        '#SPILL!',
        '#GETTING_DATA',
        '#n/a',
      ]
        .map((words, at) => c(`${lettersOf(at + 1)}1`, words, ' t="e"'))
        .join(''),
    ),
  ],
  'without addresses': [
    '<row><c><v>1</v></c><c><v>2</v></c></row><row r="5"><c><v>3</v></c><c r="F5"><v>4</v></c><c><v>5</v></c></row><row><c><v>6</v></c></row>',
  ],
  'formulas without an answer': [
    row(1, f('A1', 'B1*2', '', null) + f('B1', '5', '', '5') + c('C1', 6)),
  ],
  'a formula without words': [row(1, f('A1', '', ' t="shared" si="4"'))],
  'a formula with spaces around it': [row(1, f('A1', ' B1 '))],
  'shared formulas': [
    row(1, f('B1', 'A1*$C$1', ' t="shared" ref="B1:B3" si="0"')) +
      row(2, f('B2', '', ' t="shared" si="0"') + c('C2', 5)) +
      row(3, f('B3', 'A3*2')) +
      row(4, f('B4', '', ' t="shared" si="0"')),
  ],
  'an array formula, a spill and a what-if table': [
    row(
      1,
      f('A1', 'B1:B3*2', ' t="array" ref="A1:A3"') +
        f('D1', '', ' t="dataTable" ref="D1:E2" r1="A1"') +
        f('F1', 'B1', ' t="array"') +
        f('G1', 'B1', ' ref="G1:G5"'),
    ),
  ],
  'names in front of functions': [
    row(
      1,
      [
        '_xlfn.XLOOKUP(A2,B:B,C:C)',
        '_xlfn._xlws.FILTER(A1:A9,B1:B9)',
        '_xlfn.LET(_xlpm.x,1,_xlpm.x+A1)',
        'SUM(_xlfn.ANCHORARRAY(B2))',
        '_xlfn.SINGLE(B2:B9)*2',
        '"_xlfn.A"&amp;A1',
      ]
        .map((words, at) => f(`${lettersOf(at + 1)}1`, words))
        .join(''),
    ),
  ],
  'links to other files': [
    row(
      1,
      [
        '[1]March!A1',
        "'[1]My march'!A1",
        "'[2]It''s'!A1",
        '[2]March!A1',
        '[1]!Rate',
        '[2]!Rate',
        '[3]March!A1',
        '[0]!Rate',
        'Sales[1]',
        '"[1]March!A1"',
        'SUM([1]March!A1:A9,[2]March!A1)',
      ]
        .map((words, at) => f(`${lettersOf(at + 1)}1`, words))
        .join(''),
    ),
    outside('file:///C:\\Users\\Dana\\Rates.xlsx', "Dana's%20costs.xlsx"),
  ],
  'a list of links with parts that are not there': [
    row(1, f('A1', '[1]S!A1+[2]S!A1+[3]S!A1')),
    {
      ...outside('Rates.xlsx'),
      book: {
        rest: '<externalReferences><externalReference r:id="none"/><externalReference r:id="rId1"/><externalReference r:id="x1"/></externalReferences>',
      },
    },
  ],
  'a link to another program': [
    row(1, f('A1', '[1]!A1')),
    {
      ...outside('x'),
      more: {
        'xl/externalLinks/e1.xml':
          '<externalLink><other ddeTopic="no.xlsx"/><ddeLink ddeService="Excel" ddeTopic="C:\\Dana\\Old.xls"/><ddeLink ddeTopic="second.xls"/></externalLink>',
      },
    },
  ],
  'names and the way it calculates': [
    row(1, c('A1', 5)),
    {
      ...outside('Rates.xlsx'),
      book: {
        rest: '<externalReferences><externalReference r:id="x1"/></externalReferences><definedNames><definedName name="Rate"> [1]A!$A$1 </definedName><definedName name="Own">Prices!$A$1</definedName><definedName>5</definedName></definedNames><calcPr calcMode="manual"/>',
      },
    },
  ],
  'calculated by itself': [
    row(1, c('A1', 5)),
    { book: { rest: '<calcPr calcMode="auto"/>' } },
  ],
  'states of sheets': [
    row(1, c('A1', 5)),
    {
      book: {
        sheets:
          '<sheet name="Pri&#10;  ces" state="visible" r:id="rId1"/><sheet name="A" state="hidden" r:id="rId1"/><sheet name="B" state="veryHidden" r:id="rId1"/><sheet name="C" state="gone" r:id="rId1"/><sheet r:id="m"/><sheet name="D" r:id="n"/><sheet name="E" r:id="o"/>',
      },
      links: [
        ['m', 'xlMacrosheet', 'macrosheets/sheet1.xml'],
        ['n', 'xlIntlMacrosheet', 'macrosheets/sheet2.xml'],
        ['o', 'chartsheet', 'chartsheets/sheet1.xml'],
      ],
    },
  ],
  'no sheets': [row(1, c('A1', 5)), { book: { sheets: ' ' } }],
  'a sheet without a link': [
    row(1, c('A1', 5)),
    { book: { sheets: '<sheet name="A" r:id="rId9"/>' } },
  ],
  'a sheet that is something else': ['<chart><row r="1"/></chart>'],
  'dates by their number': [
    styled(24),
    {
      styles: xf(
        ...[0, 13, 14, 22, 23, 26, 27, 36, 37, 44, 45, 47, 48, 49, 50, 58, 59],
      ),
    },
  ],
  'dates by their format': [
    styled(FORMATS.length + 1),
    { styles: formats(...FORMATS) },
  ],
  'styles without numbers': [
    row(1, c('A1', 5) + c('B1', 5, ' s="1"') + c('C1', 5, ' s="9"')),
    {
      styles:
        '<numFmts><numFmt numFmtId="170"/></numFmts><cellXfs><xf/><xf numFmtId="170"/></cellXfs>',
    },
  ],
  'the first style is a date': [
    row(1, c('A1', 5) + c('B1', 5, ' s="1"')),
    { styles: xf(14, 0) },
  ],
  'hidden rows and columns': [
    `<worksheet><cols><col min="2" max="3" hidden="1"/><col min="4" max="4"/><col min="6" max="16384" hidden="true"/><col min="5" max="5" hidden="0"/></cols><sheetData>${row(1, c('B1', 5) + c('D1', 5) + c('E1', 5) + c('G1', 5) + c('H1', 5) + c('J1', 5))}${row(2, c('A2', 5) + c('B2', 5), ' hidden="1"')}${row(3, c('A3', 5), ' hidden="true"')}${row(4, c('A4', 5), ' hidden="0"')}${row(5, c('A5', 5), ' hidden="1"')}${row(6, '<c r="A6" s="1"/>', ' hidden="1"')}</sheetData></worksheet>`,
  ],
  'a filter that is on, and one that is off': [
    `<worksheet><sheetData>${row(1, c('A1', 5))}</sheetData><autoFilter ref="A1:B9"><filterColumn colId="0"><filters/></filterColumn><filterColumn colId="1"/></autoFilter></worksheet>`,
  ],
  'a filter that is off': [
    `<worksheet><sheetData>${row(1, c('A1', 5))}</sheetData><autoFilter ref="A1:B9"/></worksheet>`,
  ],
  'a table': [row(1, c('A1', 5)), table('ref="B2:D9"')],
  'a table with totals': [
    row(1, c('A1', 5)),
    table('ref="B2:D9" totalsRowCount="1"', '<autoFilter ref="B2:D8"/>'),
  ],
  'a table with a filter that is on': [
    row(1, c('A1', 5)),
    table(
      'ref="B2:D9"',
      '<autoFilter ref="B2:D9"><filterColumn colId="0"/><filterColumn colId="1"/></autoFilter>',
    ),
  ],
  'a table without headings': [
    row(1, c('A1', 5)),
    table('ref="B2:D9" headerRowCount="0"'),
  ],
  'a table without a range': [row(1, c('A1', 5)), table('name="a"')],
  'a table that is not there': [
    row(1, c('A1', 5)),
    {
      more: {
        'xl/worksheets/_rels/sheet1.xml.rels': relations([
          'rId1',
          'table',
          '../tables/table1.xml',
        ]),
      },
    },
  ],
  'errors with a mark': [
    row(
      1,
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
        .map((nr) =>
          c(
            `${lettersOf(nr)}1`,
            '#VALUE!',
            ` t="e"${nr > 11 ? '' : ` vm="${nr}"`}`,
          ),
        )
        .join(''),
    ),
    marked([
      [0, 1, 8],
      [0, 1, 9],
      [0, 1, 10],
      [0, 1, 11],
      [0, 1, 12],
      [0, 1, 13],
      [0, 1, 7],
      [1, 5],
      [2, 5],
      [3, 5],
    ]),
  ],
  'a mark without its parts': [
    row(1, c('A1', '#VALUE!', ' t="e" vm="1"')),
    { ...marked([[0, 1, 8]]), more: {} },
  ],
  'a mark that leads nowhere': [
    row(1, c('A1', '#VALUE!', ' t="e" vm="1"') + c('B1', 5, ' vm="2"')),
    marked([[9, 1, 8]]),
  ],
  'other names in front of tags': [
    '<x:worksheet xmlns:x="a"><x:sheetData><x:row r="1"><x:c r="A1"><x:f>B1*2</x:f><x:v>5</x:v></x:c></x:row></x:sheetData></x:worksheet>',
  ],
  'remarks, instructions and CDATA': [
    '<?xml version="1.0"?><!-- <row> --><worksheet ><sheetData\n><row r=\'1\'><!-- a --><c r = "A1" t="str" ><v><![CDATA[a<b&amp;]]> &lt;&#65;&#x42;&quot;&apos;&gt;&none;&#0;&#1114112;</v ></c></row></sheetData></worksheet>',
  ],
  'an attribute with > and another quote in it': [
    '<worksheet a="1>2" b=\'"\'><sheetData><row r="1"><c xr="B9" r="A1"><v>5</v></c></row></sheetData></worksheet>',
  ],
  'a DOCTYPE': [
    `<!DOCTYPE a><worksheet><sheetData>${row(1, c('A1', 5))}</sheetData></worksheet>`,
  ],
  'a tab and other white space in a tag': [
    '<worksheet><sheetData><row\tr="1"><c\r\nr="A1"\tt="str"><v>&#x10FFFF;</v></c></row></sheetData></worksheet>',
  ],
  'a tag that is not closed': ['<worksheet><sheetData></worksheet>'],
  'a tag that is cut off': ['<worksheet><sheetData'],
  'a sheet that is cut off': ['<worksheet><sheetData><row r="1">'],
  'a remark that is cut off': ['<worksheet><!-- </worksheet>'],
  'a quote that is cut off': ['<worksheet a="></worksheet>'],
  'the last cell of a sheet': [row(1048576, c('XFD1048576', 5))],
  'a row below a sheet': [row(1048577, c('A1048577', 5))],
  'a column beside a sheet': [row(1, c('XFE1', 5))],
  'a row of 0': ['<row r="0"><c><v>5</v></c></row>'],
  'a part with macros': [
    row(1, c('A1', 5)),
    { links: [['v', 'vbaProject', 'vbaProject.bin']] },
  ],
  'a part with macros that nothing leads to': [
    row(1, c('A1', 5)),
    { more: { 'xl/vbaProject.bin': 'a' } },
  ],
  'a part that only looks like macros': [
    row(1, c('A1', 5)),
    { more: { 'xl/myvbaProject.bin': 'a', 'xl/vbaProject.bin.txt': 'a' } },
  ],
};
// Files that are put together in another way.
const PLAIN = partsOf(row(1, c('A1', 5)));
const FILES = {
  'the workbook has another place': {
    '_rels/.rels': relations(
      ['a', 'other', 'other.xml'],
      ['rId1', 'officeDocument', '/book/./sub/../workbook2.xml'],
    ),
    'book/workbook2.xml': PLAIN['xl/workbook.xml'],
    'book/_rels/workbook2.xml.rels': relations([
      'rId1',
      'worksheet',
      '../sheets/a.xml',
    ]),
    'sheets/a.xml': PLAIN['xl/worksheets/sheet1.xml'],
  },
  'capital letters in the names of parts': {
    '_Rels/.Rels': PLAIN['_rels/.rels'],
    'XL/Workbook.xml': PLAIN['xl/workbook.xml'],
    'xl/_rels/WORKBOOK.xml.rels': PLAIN['xl/_rels/workbook.xml.rels'],
    'xl/Worksheets/Sheet1.xml': PLAIN['xl/worksheets/sheet1.xml'],
  },
  'names that start with a slash or have \\ in them': Object.fromEntries(
    Object.entries(PLAIN).map(([name, text]) => [
      `/${name.replaceAll('/', '\\')}`,
      text,
    ]),
  ),
  'without the links of the file itself': {
    ...PLAIN,
    '_rels/.rels': undefined,
  },
  'without the links of the workbook': {
    ...PLAIN,
    'xl/_rels/workbook.xml.rels': undefined,
  },
  'without the workbook': { ...PLAIN, 'xl/workbook.xml': undefined },
  'without the sheet': { ...PLAIN, 'xl/worksheets/sheet1.xml': undefined },
  'a Word file': {
    '_rels/.rels': relations(['a', 'officeDocument', 'word/document.xml']),
    'word/document.xml': '<document/>',
  },
  'a file with only a list of links': { '_rels/.rels': relations() },
  'another zip': { 'a.txt': 'a' },
  'an empty zip': {},
  'an .xlsb': {
    '_rels/.rels': relations(['a', 'officeDocument', 'xl/workbook.bin']),
    'xl/workbook.bin': 'a',
  },
  'an .xlsb without its links': { 'xl/workbook.bin': 'a' },
  'in UTF-16': {
    ...PLAIN,
    'xl/worksheets/sheet1.xml': new Uint8Array([
      0xff,
      0xfe,
      ...[...PLAIN['xl/worksheets/sheet1.xml']].flatMap((letter) => [
        letter.charCodeAt(0),
        0,
      ]),
    ]),
  },
  'in UTF-16, the other way around': {
    ...PLAIN,
    'xl/worksheets/sheet1.xml': new Uint8Array([
      0xfe,
      0xff,
      ...[...PLAIN['xl/worksheets/sheet1.xml']].flatMap((letter) => [
        0,
        letter.charCodeAt(0),
      ]),
    ]),
  },
};
const wide = (text) => [...text].flatMap((one) => [one.charCodeAt(0), 0]);
const OLD = [0xd0, 0xcf, 0x11, 0xe0];
const bytesOf = (text) => new TextEncoder().encode(text);
// [bytes, name]
const RAW = {
  'an old file': [[...OLD, 0, ...wide('WoWorkbook')], 'a.xls'],
  'an old file of Excel 95': [[...OLD, ...wide('Book')], 'a.xls'],
  'a password': [[...OLD, ...wide('Workbook EncryptedPackage')], 'a.xlsx'],
  'rules of an organization': [
    [...OLD, ...wide('EncryptedPackage DRMEncrypted')],
    'a.xlsx',
  ],
  'an old file that says nothing': [[...OLD, ...wide('Boo')], 'a.xls'],
  'the start of an old file only in part': [[0xd0, 0xcf, 0x11, 0], 'a.xls'],
  nothing: [[], 'a.csv'],
  'a CSV': [bytesOf('a,b'), 'A.CSV'],
  'a TSV': [bytesOf('a,b'), 'a.tsv'],
  'a text file': [bytesOf('a,b'), 'a.txt'],
  'a text without a name': [bytesOf('a,b'), undefined],
  'a CSV called .csv.bak': [bytesOf('a,b'), 'a.csv.bak'],
  'a CSV with a zero in it': [[97, 0, 98], 'a.csv'],
  'only the start of a zip': [bytesOf('PK'), 'a.xlsx'],
  'P without K': [bytesOf('PDF'), 'a.xlsx'],
};

// ---- Formulas that move ----

const MOVES = [
  '=A1+$A1+A$1+$A$1',
  '=SUM(A:C)+SUM($A:C)+SUM(2:4)+SUM($2:4)',
  '=a1+xfd1+XFE1+A0',
  '=A1048576',
  "=\"A1\"&'A1'!A1&'It''s A1'!B2",
  '=Sales[A1]+A1_B+_A1+A1.b+Q1!A1',
  '=LOG10(A1)+LOG10+A1(2)',
  '=[1]S!A1',
  '=IF(b2>"b2",TRUE,x)',
];
const STEPS = [
  [0, 0],
  [1, 0],
  [0, 1],
  [3, 2],
  [-1, 0],
  [0, -1],
];

// ---- Names of files ----

const ADDRESSES = [
  'Rates.xlsx',
  'Rates',
  '',
  'C:\\Users\\Dana\\Rates.xlsx',
  'C:\\Users\\Dana\\',
  'C:\\Users\\Dana',
  '/Users/Dana/My rates.xlsx',
  'file:///C:/Users/Dana/My%20rates.xlsx',
  'file:///C:/Users/Dana/100%.xlsx',
  '\\\\server\\Dana\\Rates.xlsx',
  '..\\Rates.xlsx',
  'Dana%2FRates.xlsx',
  'Dana%5CRates.xlsx',
  'HD:Users:Dana:Rates.xls',
  'Rates.xlsx#March!A1',
  'Rates.xlsx?key=9f3c',
  'What? Rates.xlsx',
  'https://example.com/dana/Rates.xlsx?key=9f3c',
  'https://example.com/dana/Rates.xlsx#A1',
  'https://example.com/dana/',
  'https://example.com',
  'https://dana:secret@example.com:8080/a',
  'https://example.com/a/Rates%20%E2%82%AC.xlsx;v=1',
  'https://example.com/a/Rates%ZZ.xlsx',
  'https://',
  'http://example.com/Rates.xlsx%3Fkey=1',
  'C:Dana',
  '10:30.xlsx',
  'Notes: Rates.xlsx',
];
const TEXTS = [
  'Dana\\Rates.xlsx is old',
  'see C:\\Users\\Dana\\Rates.xlsx',
  'see C:\\Users\\Dana',
  'see https://example.com/dana/Rates.xlsx?key=1',
  'see https://dana@example.com',
  'see ../Dana/Rates.csv',
  'see ~/Dana/Rates.csv',
  'see /home/dana/a',
  'and/or',
  'A/B 3/4/2027',
  '1/2',
];
const HIDDEN = [
  "='C:\\Users\\Dana\\[Rates.xlsx]March'!A1",
  "='HD:Dana:[Rates.xls]March'!A1",
  "='March'!A1",
  "='/home/dana/[Rates.xlsx]It''s'!A1",
  '=INDIRECT("C:\\Users\\Dana\\Rates.xlsx")&"C:\\"',
  '="https://example.com/"&A2&"&key=9f3c"',
  '="https://example.com/"&A2&"/Rates.xlsx"',
  '="https://example.com/"&A2&""',
  '="https://example.com/",A2,"key"',
  '="https://example.com/"&A2&"Rates.xlsx"',
  '="https://example.com/" & A2 & "key"',
  '="https://example.com/"&A2,"key"',
  '="a"&A2&"b"',
  '="C:\\Users\\Dana',
  "='C:\\Users\\Dana\\[Rat",
];

// ---- Files that are opened again ----

const opened = (what, now = NOW, file = 'Budget.xlsx', size = 9000) => {
  const [sheets, more = {}] = what;
  const book = bookFrom(sheets, more);
  return { book, found: findIn(book), file, size, now };
};
const raised = (from, to) =>
  Object.fromEntries(
    Array.from({ length: to - from + 1 }, (_, at) => [
      `B${from + at}`,
      `=A${from + at}*1.07`,
    ]),
  );
const one = (cells, more) => [{ Prices: cells }, more];
const HIDE = (state) => ({ sheets: { Prices: { state } } });
const hide = (rows, columns = []) => ({
  sheets: { Prices: { hiddenRows: rows, hiddenColumns: columns } },
});
// [the first file, the next one, and the one after that]
const VERSIONS = {
  'nothing changed': [one(raised(2, 4)), one(raised(2, 4))],
  'a row above it': [one(raised(2, 4)), one({ A1: 5, ...raised(3, 5) })],
  'a column in front of it': [
    one(raised(2, 4)),
    one(down('C2', '=B#*1.07', '=B#*1.07', '=B#*1.07')),
  ],
  'further than the end of the sheet moved': [
    one({ ...raised(2, 4), A20: 5 }),
    one({ ...raised(8, 10), A21: 5 }),
  ],
  'the other way than the end of the sheet moved': [
    one({ ...raised(6, 8), A20: 5 }),
    one({ ...raised(4, 6), A22: 5 }),
  ],
  'more cells': [one(raised(2, 4)), one(raised(2, 9))],
  'fewer cells': [one(raised(2, 9)), one(raised(2, 4))],
  'another number in it': [one(raised(2, 4)), one({ B2: '=A2*1.08' })],
  'repaired, and nothing else': [one(raised(2, 4)), one({ B2: '=A2*C2' })],
  'repaired, and another one in that column': [
    one(raised(2, 4)),
    one({ B12: '=A12*1.09' }),
  ],
  'repaired, and another one in another column': [
    one(raised(2, 4)),
    one({ D12: '=C12*1.09' }),
  ],
  'repaired, and then back': [
    one(raised(2, 4)),
    one({ B2: '=A2*C2' }),
    one(raised(2, 4)),
  ],
  'repaired, and then back in another place': [
    one(raised(2, 4)),
    one({ B2: '=A2*C2' }),
    one(raised(3, 5)),
  ],
  'repaired, and then back in more cells': [
    one(down('D2', F, F, F, 5, F, F, F)),
    one(down('D2', F, F, F, F, F, F, F)),
    one(down('D2', F, F, F, 5, 6, F, F)),
  ],
  'a typed number, the same': [
    one(down('D2', F, F, F, 5, F)),
    one(down('D2', F, F, F, 6, F)),
  ],
  'a typed number, one row lower with everything': [
    one(down('D2', F, F, F, 5, F)),
    one(down('D3', F, F, F, 5, F)),
  ],
  'a typed number, in another row': [
    one(down('D2', F, F, F, 5, F, F, F)),
    one(down('D2', F, F, F, F, 5, F, F)),
  ],
  'a typed number, and one more beside it': [
    one(down('D2', F, F, F, 5, F, F, F)),
    one(down('D2', F, F, F, 5, 6, F, F)),
  ],
  'a typed number below the old end': [
    one(down('D2', F, F, F, 5)),
    one(down('D2', F, F, F, F, 5)),
  ],
  'two typed numbers, one of them repaired': [
    one(down('D2', F, F, F, 5, F, F, 6, F)),
    one(down('D2', F, F, F, F, F, F, 6, F)),
  ],
  'two typed numbers, one row lower': [
    one(down('D2', F, F, F, 5, F, F, 6, F)),
    one(down('D3', F, F, F, 5, F, F, 6, F)),
  ],
  'two that take the place of each other': [
    one(down('D2', F, F, F, 5, 6.5, F, F, 6, F, F)),
    one(down('D1', F, F, F, F, 5, F, F, 6, F, F)),
  ],
  'a formula that differs, and another one now': [
    one(down('D2', F, F, '=B#+C#', F, F)),
    one(down('D2', F, F, '=B#-C#', F, F)),
  ],
  'an error, and another error in the same formula': [
    one({ B2: error('#N/A', '=A2') }),
    one({ B2: error('#REF!', '=A2') }),
  ],
  'an error without a formula': [
    one({ B2: error('#N/A') }),
    one({ B2: error('#N/A'), B3: 5 }),
  ],
  'a total that leaves out another row': [
    one(down('D2', 1, 3, 5, '=SUM(D2:D3)')),
    one(down('D2', 1, 3, 5, 8, '=SUM(D2:D3)')),
  ],
  'texts that moved with the sheet': [
    one(down('B2', 5, '7', '8', 9)),
    one(down('B3', 5, '7', '8', 9)),
  ],
  'rows that moved with the sheet': [
    one(down('B1', ...times(9, 1.5)), hide([[3, 4]])),
    one(down('B1', ...times(10, 1.5)), hide([[4, 5]])),
  ],
  'rows that are shown now, and others hidden': [
    one(down('B1', ...times(9, 1.5)), hide([[3, 4]])),
    one(down('B1', ...times(9, 1.5)), hide([[6, 8]])),
  ],
  'a column that is hidden now, and no rows': [
    one(right('A1', ...times(9, 1.5)), hide([[1, 1]])),
    one(right('A1', ...times(9, 1.5)), hide([], [[3, 3]])),
  ],
  'columns that moved with the sheet': [
    one(right('A1', ...times(9, 1.5)), hide([], [[3, 3]])),
    one(right('A1', ...times(10, 1.5)), hide([], [[4, 4]])),
  ],
  'a hidden sheet, and very hidden now': [
    one({ A1: 5 }, HIDE('hidden')),
    one({ A1: 5 }, HIDE('veryHidden')),
  ],
  'a sheet with another name': [
    [{ Prices: raised(2, 4), Costs: { A1: 5 } }],
    [{ 'Prices 2': raised(2, 4), Costs: { A1: 5 } }],
  ],
  'every sheet has another name': [
    [{ Prices: raised(2, 4) }],
    [{ Costs: raised(2, 4) }],
  ],
  'texts in another column': [
    one(down('B2', 5, '7', '8', 9)),
    one(down('D2', 5, '7', '8', 9)),
  ],
  'one more row that is hidden': [
    one(down('B1', ...times(9, 1.5)), hide([[3, 4]])),
    one(down('B1', ...times(9, 1.5)), hide([[3, 5]])),
  ],
  'three rows lower, where another one was': [
    one(down('D2', F, F, F, 5, F, F, 6, F, F)),
    one(down('D5', F, F, F, 5, F, F, 6, F, F)),
  ],
  'one row lower, and one of them further': [
    one(down('D2', F, F, F, 5, F, F, 6, F, F, F)),
    one(down('D3', F, F, F, 5, F, F, F, 6, F, F)),
  ],
  'a typed number beside the old end': [
    one(right('B4', S, S, S, 7)),
    one(right('B4', S, S, S, S, 7)),
  ],
  'formulas without an answer, and a sheet with macros': [
    one({ A1: 5 }, { unsaved: 3, sheets: { Prices: { isMacro: true } } }),
    one({ A1: 5 }),
  ],
  'macros and links that are gone': [
    one({ A1: 5 }, { hasMacros: true, isManual: true, links: ['A.xlsx'] }),
    one({ A1: 5 }),
  ],
  'a link that is another one now': [
    one({ A1: 5 }, { links: ['A.xlsx', 'B.xlsx'] }),
    one({ A1: 5 }, { links: ['B.xlsx', 'C.xlsx'] }),
  ],
  'gone, in a file that is only partly read': [
    one(raised(2, 4)),
    one(
      { A1: 5 },
      { partly: { cells: 500000, sheet: 'Prices', isCut: true }, left: 0 },
    ),
  ],
  'gone, in a file with too many of them': [
    one(raised(2, 4)),
    one(
      Object.fromEntries(
        Array.from({ length: 62 }, (_, at) => [
          `E${at * 2 + 1}`,
          `=A${at + 1}*1.5`,
        ]),
      ),
    ),
  ],
  'long formulas that differ at their end': [
    one({ B2: `=A2*1.07+${times(70, 'C2').join('+')}+D2` }),
    one({ B2: `=A2*1.07+${times(70, 'C2').join('+')}+E2` }),
  ],
  'a long formula that moved': [
    one({ B2: `=A2*1.07+${times(70, 'C2').join('+')}` }),
    one({ B3: `=A3*1.07+${times(70, 'C3').join('+')}` }),
  ],
};
const answered = (item) => ({
  ...item,
  findings: item.findings.map((own, at) =>
    own.answer === ''
      ? {
          ...own,
          answer: 'fine',
          why: `reason ${item.checked.slice(-2)} ${at + 1}`,
        }
      : own,
  ),
});
const itemWords = (item) => {
  const { findings, id, updatedAt, createdAt, ...rest } = item;
  void [id, updatedAt, createdAt];
  const lines = findings.map((own) => {
    const {
      kind,
      sheet,
      place,
      count,
      detail,
      value,
      answer,
      why,
      gone,
      print,
    } = own;
    return `  ${[kind, sheet, place, count, detail, value, answer, why, gone, print && 'cut'].join(' | ')}`;
  });
  // Of a long list only the start and the end.
  const shown =
    lines.length > 12
      ? [
          ...lines.slice(0, 3),
          `  and ${lines.length - 5} more`,
          ...lines.slice(-2),
        ]
      : lines;
  return [
    Object.entries(rest)
      .filter(([, what]) => what !== '')
      .map(([name, what]) => `${name}: ${JSON.stringify(what)}`)
      .join(', '),
    ...shown,
  ];
};
function versionWords([first, ...others]) {
  let item = answered(withFile(createItem(shape, 'w1', NOW), opened(first)));
  const lines = itemWords(item);
  for (const next of others) {
    const what = opened(next, LATER, 'Budget 2.xlsx', 3 * 1024 * 1024);
    lines.push(`another one? ${looksLikeAnother(item, what.book)}`);
    item = withNewer(item, what);
    lines.push(...itemWords(item), String(countsOf(item)));
    item = answered(item);
  }
  return lines;
}

// ---- Files that come in ----

const CSV = {
  'only what is needed': 'finding\nAn error',
  'every column':
    "name,file,checked,sheets,formulas,macros,finding,sheet,cell,cells,detail,value,answer,why it's fine,gone,missing,workbook number\nBudget,C:\\Users\\Dana\\Budget.xlsx,2027-03-04,4,12,Yes,An error,Prices,D14,1,#N/A in =A2,#N/A,Fine,Known,New,x,1\nBudget,C:\\Users\\Dana\\Budget.xlsx,2027-03-04,4,12,Yes,A hidden sheet,Old,,,Very hidden,,Has to be fixed,,Not found again,x,1",
  'folders in a link and in a formula':
    'finding,sheet,cell,detail,value\nA link to another file,A,B2,C:\\Users\\Dana\\Rates.xlsx,\nA link to another file,,,C:\\Users\\Dana\\Rates.xlsx in the name Rate,\nA fixed number in a formula,A,B3,"3 in =\'C:\\Dana\\[R.xlsx]A\'!A1*3",C:\\Users\\Dana\\a.csv',
  'a finding that is no finding': 'name,finding\nA,Something else\nB,An error',
  'an answer that is no answer': 'finding,answer\nAn error,maybe',
  'a workbook without a finding': 'name,file,finding\nEmpty,a.xlsx,',
  'too long': `finding,sheet\nAn error,${'x'.repeat(32)}`,
  'a file that differs':
    'workbook number,file,finding\n1,a.xlsx,An error\n1,b.xlsx,An error',
  'no finding column': 'name,file\nA,a.xlsx',
};
const comesIn = ({ problem, found = [], ...rest }) => [
  `problem: ${problem ?? 'none'} ${JSON.stringify(rest)}`,
  ...found.flatMap(({ title, detail, status, problem: own, value }) =>
    value
      ? [`${title}: ${detail} ${status}`, ...itemWords(value)]
      : [`${title}: ${own}`],
  ),
];

// ---- What the page says about a workbook ----

const N = {
  kind: 'error',
  sheet: 'Prices',
  place: 'B2',
  count: '1',
  detail: '#N/A',
};
const O = { kind: 'sheet', sheet: 'Old', detail: 'Hidden' };
const FINE = { answer: 'fine', why: 'Known' };
const ITEMS = {
  'nothing yet': itemOf([], { file: '', title: 'Untitled workbook' }),
  'a file and no findings': itemOf([]),
  'findings and no file': itemOf([N], { file: ' ' }),
  'one without an answer': itemOf([{ ...N, ...FINE }, O]),
  'a gone one without an answer': itemOf([{ ...N, gone: 'gone' }]),
  'a lost one without an answer': itemOf([{ ...N, gone: 'lost' }]),
  'fine without a reason': itemOf(
    [N, O].map((own) => ({ ...own, answer: 'fine', why: ' ' })),
  ),
  'a gone one without a reason': itemOf([
    { ...N, answer: 'fine', gone: 'gone' },
  ]),
  'one to fix': itemOf([
    { ...N, answer: 'fix' },
    { ...O, ...FINE },
  ]),
  'three to fix': itemOf([
    { ...N, answer: 'fix' },
    { ...O, answer: 'fix' },
    { kind: 'macros', detail: 'Macros', answer: 'fix', gone: 'new' },
    { kind: 'manual', answer: 'fix', gone: 'gone' },
  ]),
  'all fine': itemOf([N, O].map((own) => ({ ...own, ...FINE }))),
  'sheets with a sign in front': itemOf(
    ['=A', '+A', '-A', '@A', 'A=B'].map((sheet) => ({
      ...N,
      sheet,
      answer: 'fix',
    })),
    { file: '' },
  ),
  'values and links': itemOf(
    [
      { ...N, value: '#N/A' },
      {
        kind: 'link',
        sheet: 'Costs',
        place: 'A1',
        count: '1',
        detail: 'Rates.xlsx',
        value: '',
      },
    ],
    { values: 'yes', sheets: 'Prices\nCosts\nOther' },
  ),
  'a link in a formula': itemOf([
    { ...N, detail: '#N/A in =[Rates.xlsx]A!A1', value: 'a' },
    { ...N, place: 'B9', value: 'b' },
  ]),
  '12 sheets': itemOf([], {
    sheets: Array.from({ length: 12 }, (_, at) => `S${at + 1}`).join('\n'),
  }),
  '14 sheets and no file': itemOf([], {
    file: '',
    sheets: Array.from({ length: 14 }, (_, at) => `S${at + 1}`).join('\n'),
  }),
};
const pageWords = (item) => {
  const step = nextStep(item);
  return [
    `status: ${shape.status(item)}`,
    step
      ? `next: ${step.message} [${step.action}] ${JSON.stringify(step.goTo)}`
      : 'next: nothing',
    `counts: ${counts(item)
      .map(({ count, words }) => `${count} ${words}`)
      .join(', ')}`,
    `told: ${tellItem(item)}`,
    `list: ${JSON.stringify(listForOwner(item))}`,
    toMarkdown(shape, item),
    `csv: ${JSON.stringify(csvRows(shape, { workbooks: [item], selectedId: null }))}`,
  ];
};

// ---- All of it ----

const part = (name, lines) => `## ${name}\n${lines.join('\n')}`;
async function saidOf() {
  const parts = Object.entries(CASES).map(([name, what]) =>
    part(name, saysOf(findIn(booksOf(what)))),
  );
  parts.push(
    part(
      'one formula',
      FORMULAS.map((formula) => {
        const { findings } = findIn(booksOf([{ E5: formula }]));
        return `${formula} => ${findings.map(({ kind, detail }) => `${kind}: ${detail}`).join(' ; ') || '-'}`;
      }),
    ),
    part('the words', WORDS.map(wordsOf)),
    part(
      'what to do in a hidden sheet',
      [true, 'veryHidden'].map((isHiddenSheet) =>
        whatToDo(findingOf(WORDS[0]), { isHiddenSheet }),
      ),
    ),
    part(
      'the name of a sheet',
      SHEETS.map(
        (sheet) =>
          `${sheet} => ${addressOf({ sheet, place: 'A2 to A4', kind: 'text' })}`,
      ),
    ),
    part('small words', [
      ...['0', '1', ' 1 ', '1240', 'many', '12 or so', 'about 12', ''].map(
        (text) => `${text} => ${counted(text, 'sheet')}`,
      ),
      HAS_NO_ANSWER(1),
      HAS_NO_ANSWER(1240),
      ...[
        '2027-03-04',
        '2027-12-31',
        '2027-13-01',
        '2027-03-04T10',
        'on 2027-03-04',
        'soon',
        '',
      ].map((text) => `${text} => ${sayDate(text)}`),
      ...[
        'Budget.xlsx',
        'Budget.XLSM',
        ' Budget .xlsx',
        'Budget.xls',
        'Budget',
        '.xlsx',
        `${'y'.repeat(90)}.xlsx`,
        'a.xlsx.csv',
      ].map(
        (file) =>
          `${file} => ${titled(createItem(shape, 'w1', NOW), file).title}`,
      ),
      titled({ ...createItem(shape, 'w1', NOW), title: 'Mine' }, 'a.xlsx')
        .title,
      ...['text 214, fixed 3', '', 'text 0', 'other 5', 'text many'].map(
        (more) => `${more} => ${JSON.stringify(leftOutOf({ more }))}`,
      ),
      ...UNREAD.map((what) => `unread: ${sayUnread(what)}`),
    ]),
    part(
      'formulas that move',
      MOVES.flatMap((formula) => [
        formula,
        ...STEPS.map(
          ([rows, columns]) =>
            `  ${rows} ${columns}: ${moved(formula, rows, columns)}`,
        ),
        `  key in B2: ${keyOf(formula, 'B2')}`,
      ]),
    ),
    part(
      'the name of a file',
      ADDRESSES.map(
        (address) =>
          `${address} => ${nameOfFile(address)} | ${onlyName(address)}`,
      ),
    ),
    part(
      'texts without a folder',
      TEXTS.map((text) => `${text} => ${withoutPath(text)}`),
    ),
    part(
      'formulas without a folder',
      HIDDEN.map((formula) => `${formula} => ${withoutFolders(formula)}`),
    ),
  );
  for (const [name, [rows, about]] of Object.entries(BOOKS))
    parts.push(
      part(
        `read: ${name}`,
        bookWords(await openWorkbook(zipped(partsOf(rows, about)))),
      ),
    );
  for (const [name, files] of Object.entries(FILES))
    parts.push(
      part(`read: ${name}`, bookWords(await openWorkbook(zipped(files)))),
    );
  for (const [name, [bytes, file]] of Object.entries(RAW))
    parts.push(
      part(
        `read: ${name}`,
        bookWords(await openWorkbook(Uint8Array.from(bytes), { name: file })),
      ),
    );
  for (const [name, files] of Object.entries(VERSIONS))
    parts.push(part(`again: ${name}`, versionWords(files)));
  for (const [name, item] of Object.entries(ITEMS))
    parts.push(part(`page: ${name}`, pageWords(item)));
  parts.push(
    part('page: two workbooks', [
      String(tellAll([ITEMS['all fine'], ITEMS['one to fix']])),
      String(tellAll([ITEMS['12 sheets'], ITEMS['12 sheets']])),
      String(
        tellAll([ITEMS['values and links'], ITEMS['14 sheets and no file']]),
      ),
      String(tellAll([ITEMS['nothing yet'], ITEMS['nothing yet']])),
      String(tellAll([ITEMS['nothing yet'], ITEMS['a file and no findings']])),
      String(tellAll([ITEMS['nothing yet']])),
    ]),
  );
  for (const [name, text] of Object.entries(CSV))
    parts.push(part(`in: ${name}`, comesIn(fromCsv(shape, text))));
  for (const item of samples.workbooks)
    parts.push(
      part(`sample: ${item.title}`, [
        ...pageWords(item),
        ...comesIn(fromText(shape, toMarkdown(shape, item))),
      ]),
    );
  return `${parts.join('\n\n')}\n`.replace(
    /x{20,}/g,
    (all) => `(${all.length} x)`,
  );
}

test('every sentence is as it was approved', async () => {
  const said = await saidOf();
  if (process.env.UPDATE) writeFileSync(APPROVED, said);
  expect(said).toBe(readFileSync(APPROVED, 'utf8').replaceAll('\r\n', '\n'));
}, 20000);

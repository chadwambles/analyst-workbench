// Everything that the tool says about many lookups, next to what was approved in said.txt.
// When a rule changes, `UPDATE=yes npx vitest run src/tools/lookup-builder/said` writes the
// file again. Read what changed before it is committed.
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { expect, test } from 'vitest';
import { hasNoHeadings } from '../../lib/columnNames.js';
import { csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { areOnTop, formulasFor } from './formulas.js';
import {
  askedOf,
  counts,
  firstCellProblem,
  foundWords,
  nextStep,
  rowProblem,
  secondCellProblem,
  sheet,
  sheetProblem,
  withChoice,
  withFound,
  withTable,
} from './logic.js';
import { questions, resultCells, suggested, toShow, workOut } from './match.js';
import samples from './sample.json';
import sampleRows from './sampleRows.js';
import { readTable } from './tables.js';

const APPROVED = new URL('./said.txt', import.meta.url);
const NOW = '2027-05-20T09:00:00.000Z';
const NONE = { first: null, second: null };

const listed = (all) => (all.length > 0 ? all.join('\n') : '(nothing)');
function saysOf(item, tables) {
  const step = nextStep(item);
  const place = (goTo) => JSON.stringify(goTo);
  const lines = [
    `status: ${sheet.status(item)}`,
    step
      ? `next: ${step.message} [${step.action}] ${place(step.goTo)}`
      : 'next: nothing',
    `counts: ${counts(item)
      .map(({ words, id, count }) => words ?? `${id} ${count}`)
      .join(', ')}`,
    `saved: ${JSON.stringify([item.rows, item.secondRows, item.noMatch, item.twice, item.other, item.lastRow])}`,
    `problems: ${JSON.stringify([firstCellProblem(item), secondCellProblem(item), sheetProblem(item), rowProblem(item), areOnTop(item)])}`,
    `asked: ${askedOf(item)
      .map((one) => Object.values(one).join(' '))
      .join(' | ')}`,
    `found: ${foundWords(item)
      .map(({ id, words, needsReason }) => `${id} ${needsReason} ${words}`)
      .join(' | ')}`,
    ...formulasFor(item).flatMap(({ name, formulas, left }) => [
      `${name}: ${left ?? ''}`,
      ...formulas.map(
        ({ id, formula, worksIn }) => `  ${id} ${formula} (${worksIn})`,
      ),
    ]),
  ];
  if (tables.first && tables.second) {
    lines.push(`suggested: ${JSON.stringify(suggested(item))}`);
    lines.push(
      ...questions(item, tables).map(
        (one) => `question: ${Object.values(one).join(' ')}`,
      ),
    );
    const result = workOut(item, tables);
    if (result) {
      const { rows, findings, good, example, others } = result;
      lines.push(`good: ${good}`, `example: ${JSON.stringify(example)}`);
      lines.push(
        ...findings.map(
          ({ id, words, values, needsReason }) =>
            `finding ${id} ${needsReason}: ${words} ${JSON.stringify(values)}`,
        ),
      );
      lines.push(
        ...toShow(rows)
          .slice(0, 12)
          .map((row) => `row: ${JSON.stringify(row)}`),
      );
      lines.push(...others.map((one) => `other: ${JSON.stringify(one)}`));
      lines.push(`to paste: ${JSON.stringify(resultCells(rows))}`);
    } else lines.push('no result');
  }
  return lines;
}

// first and second: what is pasted, with "," between cells. parts: what is chosen.
const parse = (text, which) =>
  text ? readTable(text.replaceAll(',', '\t'), which) : null;
function build(first, second, { bring = ['Price'], ...parts } = {}) {
  const tables = {
    first: parse(first, 'first'),
    second: parse(second, 'second'),
  };
  let item = createItem(sheet, 'l1', NOW);
  for (const which of ['first', 'second'])
    if (tables[which]) item = withTable(item, which, tables[which]);
  item = {
    ...item,
    columns: item.columns.map((column, index) => ({
      ...column,
      id: `c${index}`,
      bring:
        column.table === 'second' && bring.includes(column.name) ? 'yes' : 'no',
    })),
  };
  return {
    item: withChoice(item, { find: 'ID', match: 'ID', ...parts }, tables),
    tables,
  };
}
const PRICES = 'ID,Name,Price\nA1,Pen,1.50\nB2,Ink,20\nC3,Pad,3';
const NUMBERS = { findKind: 'number', matchKind: 'number' };
const DATES = { findKind: 'date', matchKind: 'date' };
const TEXTS = { findKind: 'text', matchKind: 'text' };
const long = 'x'.repeat(256);
const many = (count, make) =>
  Array.from({ length: count }, (_, at) => make(at)).join('\n');

const CASES = {
  'nothing yet': [null, null],
  'only the first table': ['ID\nA1', null],
  'only the second table': [null, PRICES],
  'no column to match': ['ID\nA1', PRICES, { find: '', match: '' }],
  'one column to match': ['ID\nA1', PRICES, { match: '' }],
  'nothing to bring back': ['ID\nA1', PRICES, { bring: [] }],
  'all good': ['ID\nA1\nB2', PRICES],
  'one row': ['ID\nA1', PRICES],
  'two columns back': [
    'Order,ID\n1,C3\n2,A1',
    PRICES,
    {
      bring: ['Name', 'Price'],
      sheet: 'My list',
      firstCell: 'C5',
      secondCell: 'AA10',
    },
  ],
  'to the left': ['ID\n3', 'Price,ID\n9,3\n8,4', TEXTS],
  'one without a match': ['ID\nA1\nZ9', PRICES],
  'seven without a match': ['ID\nZ1\nZ2\nZ3\nZ4\nZ5\nZ6\nZ7\nz1', PRICES],
  'a text when nothing is found': [
    'ID\nA1\nZ9\n\nB2',
    PRICES,
    { none: 'not "there"' },
  ],
  'an error to find': ['ID\n#N/A\n #ref! \nA1', PRICES, { none: 'none' }],
  'there twice, the same': ['ID\nA1\nA1', `${PRICES}\nA1,Pen,1.50`],
  'there twice, and it differs': [
    'ID\nA1\nB2',
    `${PRICES}\nA1,Pen,2\na1,Pen,7`,
  ],
  'two that are there twice': ['ID\nA1\nB2', `${PRICES}\nA1,Pen,2\nB2,Pen,7`],
  'one missing and one twice': ['ID\nA1\nZ9', `${PRICES}\nA1,Pen,2`],
  'two missing and two twice': [
    'ID\nA1\nB2\nZ9\nZ8',
    `${PRICES}\nA1,Pen,2\nB2,Pen,7`,
  ],
  'fine, with a reason': ['ID\nA1\nZ9', PRICES, { keep: 'Z9 is new' }],
  'a space at the end': ['ID\nA1 \nB2', PRICES],
  'a space in front': ['ID\n A1\nB2', PRICES],
  'spaces around it': ['ID\n A1 \nB2', PRICES],
  'a hidden space': [
    'ID\nA1\u00a0\n\u00a0B2\nC\u00a03',
    'ID,Price\nA1,1\nB2,2\nC 3,3',
  ],
  'a space in the second': ['ID\nA1\nB2\nC3', 'ID,Price\nA1 ,1\nB2 ,2\nC3,3'],
  'other spaces in both': ['ID\nA1 \nB2', 'ID,Price\n A1,1\nB2,2'],
  'number or text': ['ID\n1\n2', 'ID,Price\n1,5\n2,6'],
  'the first is answered': [
    'ID\n1\n2',
    'ID,Price\n1,5\n2,6',
    { findKind: 'number' },
  ],
  'a number and a text': [
    'ID\n1\n2',
    'Key,Price\n1,5\n2,6',
    { match: 'Key', findKind: 'number', matchKind: 'text' },
  ],
  'the same name, two kinds': [
    'ID\n1\n2',
    'ID,Price\n1,5\n2,6',
    { findKind: 'text', matchKind: 'number' },
  ],
  'a text between numbers': [
    'ID\n1\nA2\n3',
    'ID,Price\n1,5\nA2,6\n3,4',
    NUMBERS,
  ],
  'texts between numbers in one': [
    'ID\n1\n3',
    'Key,Price\n1,5\nA2,6\nA3,4\n3,4\n5,5',
    { ...NUMBERS, match: 'Key' },
  ],
  'dates, not answered': ['ID\n3/4/2027', 'ID,Price\n3/4/2027,5'],
  'dates, the order not answered': [
    'ID\n3/4/2027',
    'ID,Price\n3/4/2027,5',
    DATES,
  ],
  'dates, the day first': [
    'ID\n3/4/2027\n5/6/2027',
    'ID,Price\n2027-04-03,5\n2027-06-05,6',
    { ...DATES, findOrder: 'day' },
  ],
  'dates, the month first': [
    'ID\n3/4/2027 14:30',
    'ID,Price\n2027-03-04 2:30 PM,5',
    { ...DATES, findOrder: 'month' },
  ],
  'a text between dates': [
    'ID\n2027-03-04\nsoon',
    'ID,Price\n2027-03-04,5\nlater,3',
    DATES,
  ],
  'dates and texts': [
    'ID\n2027-03-04',
    'ID,Price\n2027-03-04,5',
    { findKind: 'date', matchKind: 'text' },
  ],
  'an order that shows itself': [
    'ID\n25/4/2027\n3/4/2027',
    'ID,Price\n4/25/2027,5\n4/3/2027,3',
    DATES,
  ],
  'a point or a thousand': ['ID\n1.000', 'ID,Price\n1.000,5', NUMBERS],
  'a thousand with a point': [
    'ID\n1.000',
    'ID,Price\n1.000,5',
    { ...NUMBERS, semicolon: 'yes' },
  ],
  'percentages, times and spaces': [
    'ID\n1.1%\n9:30\n1 000 000',
    'ID,Price\n0.011,5\n0.3958333333333333,3\n1000000,4',
    NUMBERS,
  ],
  'more than 15 digits': [
    'ID\n1234567890123456\n1234567890123457',
    'ID,Price\n1234567890123456,1\n1234567890123457,2',
  ],
  steps: [
    'ID\n5\n10\n25',
    'ID,Price\n0,none\n10,low\n20,high',
    { ...NUMBERS, mode: 'steps' },
  ],
  'steps, exactly on them': [
    'ID\n10\n20',
    'ID,Price\n0,none\n10,low\n20,high',
    { ...NUMBERS, mode: 'steps', none: 'none' },
  ],
  'steps, one below': [
    'ID\n5\n-1',
    'ID,Price\n0,none\n10,low',
    { ...NUMBERS, mode: 'steps' },
  ],
  'steps, two below with a text': [
    'ID\n5\n-1\n-2',
    'ID,Price\n0,none\n10,low',
    { ...NUMBERS, mode: 'steps', none: 'too low' },
  ],
  'steps, one below with a text': [
    'ID\n5\n-1',
    'ID,Price\n0,none\n10,low',
    { ...NUMBERS, mode: 'steps', none: 'too low' },
  ],
  'steps, two below': [
    'ID\n5\n-1\n-2',
    'ID,Price\n0,none\n10,low',
    { ...NUMBERS, mode: 'steps' },
  ],
  'steps that go down': [
    'ID\n5',
    'ID,Price\n10,a\n0,b',
    { ...NUMBERS, mode: 'steps' },
  ],
  'a step that is there twice': [
    'ID\n5\n12',
    'ID,Price\n0,a\n10,b\n10,c',
    { ...NUMBERS, mode: 'steps' },
  ],
  'a step that is no number': [
    'ID\n5\n#N/A',
    'ID,Price\n0,a\nten,b',
    { ...NUMBERS, mode: 'steps' },
  ],
  'steps, a text to find': [
    'ID\n5\nsoon',
    'ID,Price\n0,a\n\n10,b',
    { ...NUMBERS, mode: 'steps' },
  ],
  'a star': ['ID\nA*\nB2', PRICES],
  'a star in both': ['ID\nA*', 'ID,Price\nAB,1\nA*,2'],
  'a question mark and a tilde': [
    'ID\nA?\nB~2\n~*',
    'ID,Price\nA1,1\nB2,2\n~*,3\n*,4\nA?,5',
  ],
  'a value of 256 characters': [`ID\n${long}\nA1`, `ID,Price\n${long},1\nA1,2`],
  'two long ones, and a star': [
    `ID\n${long}\n${long}y\nA*`,
    `ID,Price\n${long},1\n${long}y,2\nA*,3`,
  ],
  'long, in Google Sheets': [
    `ID\n${long}`,
    `ID,Price\n${long},1`,
    { program: 'sheets' },
  ],
  'a hidden #N/A': ['ID\nA1\nB2', 'ID,Price\nA1,#N/A\nB2,2', { none: 'none' }],
  'a long value': [`ID\n${'long '.repeat(9)}\n${'y'.repeat(40)}`, PRICES],
  'a lower last row': ['ID\nA1\nC3', PRICES, { lastRow: '3' }],
  'a higher last row': ['ID\nA1\nC3', PRICES, { lastRow: '90' }],
  'the last row itself': ['ID\nA1\nC3', PRICES, { lastRow: '4' }],
  'a last row above the list': ['ID\nA1', PRICES, { lastRow: '1' }],
  'the first row as the last': ['ID\nA1', PRICES, { lastRow: '2' }],
  'no last row at all': ['ID\nA1', PRICES, { lastRow: 'ten' }],
  'a last row like 1.5': ['ID\nA1', PRICES, { lastRow: '12a' }],
  'a last row below a sheet': ['ID\nA1', PRICES, { lastRow: '1048577' }],
  'the last row of a sheet': ['ID\nA1', PRICES, { lastRow: ' 1048576 ' }],
  'no first cell': ['ID\nA1', PRICES, { firstCell: 'A' }],
  'no second cell': ['ID\nA1', PRICES, { secondCell: '' }],
  'the first off the sheet': ['ID\nA1\nB2', PRICES, { firstCell: 'a1048576' }],
  'the second off the sheet': ['ID\nA1', PRICES, { secondCell: ' xfc2 ' }],
  'just on the sheet': [
    'ID\nA1\nB2',
    PRICES,
    { firstCell: 'A1048575', secondCell: 'XFB2' },
  ],
  'on the same cells': ['ID\nA1', PRICES, { secondCell: 'A2' }],
  'beside each other': ['ID\nA1', PRICES, { secondCell: 'B2' }],
  'under each other': ['ID\nA1', PRICES, { secondCell: 'A3', sheet: '' }],
  'a name that is no sheet': ['ID\nA1', PRICES, { sheet: 'a/b' }],
  'the same in Google Sheets': [
    'ID\nA1',
    PRICES,
    { sheet: "a/b's", program: 'sheets' },
  ],
  'a sheet named R': [
    'ID\nA1',
    PRICES,
    { sheet: 'R', semicolon: 'yes', none: 'x' },
  ],
  'more than a thousand': [`ID\n${many(1000, (at) => `Z${at}`)}`, PRICES],
  'a thousand that match': [`ID\n${many(1000, () => 'A1')}`, PRICES],
};

const saidOf = () => {
  const parts = Object.entries(CASES).map(([name, given]) => {
    const { item, tables } = build(...given);
    const lines = saysOf(item, tables);
    // The same after a refresh, when the rows are gone.
    const after = saysOf(withChoice(item, { mode: item.mode }, NONE), NONE);
    const said = after.filter((line) => !lines.includes(line));
    return `## ${name}\n${lines.join('\n')}\n-- without the rows\n${listed(said)}`;
  });
  const own = samples.lookups.map((item) => {
    const read = (part) => {
      const paste = sampleRows[item[part]];
      return paste ? readTable(paste.text, paste.which) : null;
    };
    const tables = { first: read('firstPaste'), second: read('secondPaste') };
    return `## sample: ${item.title}\n${saysOf(withFound(item, tables), tables).join('\n')}\n${toMarkdown(sheet, item)}${JSON.stringify(csvRows(sheet, { ...samples, lookups: [item] }))}`;
  });
  const all = `${[...parts, ...own].join('\n\n')}\n`;
  return all.replace(/x{20,}/g, (long_) => `(${long_.length} x)`);
};

test('every sentence is as it was approved', () => {
  const said = saidOf();
  if (process.env.UPDATE) writeFileSync(APPROVED, said);
  expect(said).toBe(readFileSync(APPROVED, 'utf8').replaceAll('\r\n', '\n'));
});

const table = (columns, ...rows) => ({ columns, rows });
test('what was chosen stays for a column with the same name', () => {
  const { item, tables } = build('ID\n1', 'ID,Price\n1,5', NUMBERS);
  const again = withTable(
    item,
    'second',
    table(['ID', 'Price', 'New'], ['1', '6', '7'], ['2', '6', '7']),
  );
  expect(again).toMatchObject({
    match: 'ID',
    matchKind: 'number',
    secondRows: '2',
    lastRow: '',
    noMatch: '',
    twice: '',
  });
  expect(again.other).toBe('first-number:1 second-number:1 needsFirst');
  expect(again.columns.map(({ name, bring }) => `${name} ${bring}`)).toEqual([
    'ID no',
    'ID no',
    'Price yes',
    'New no',
  ]);
  // The column to bring back is gone, so its questions are too.
  const other = withTable(item, 'second', table(['ID', 'Cost'], ['1', '6']));
  expect(other).toMatchObject({
    match: 'ID',
    matchKind: 'number',
    other: 'needsFirst',
  });
  const gone = withTable(item, 'second', table(['Key', 'Price'], ['1', '6']));
  expect(gone).toMatchObject({
    match: '',
    matchKind: '',
    matchOrder: '',
    other: 'needsFirst',
  });
  expect(withTable(item, 'first', tables.first).other).toContain('needsSecond');
});
test.each([
  ['', '3', ''],
  ['4', '3', ''],
  ['5', '3', '5'],
  ['3', '3', ''],
])('a last row of %s with %s rows becomes "%s"', (lastRow, rows, kept) => {
  const { item } = build('ID\n1', PRICES, { lastRow });
  const own = Array.from({ length: Number(rows) }, () => ['a', 'b', 'c']);
  expect(
    withTable(item, 'second', table(['ID', 'Name', 'Price'], ...own)).lastRow,
  ).toBe(kept);
});
test('a choice without the rows forgets what was found', () => {
  const { item } = build('ID\n1\n9', 'ID,Price\n1,5', NUMBERS);
  expect(withChoice(item, { mode: 'steps' }, NONE)).toMatchObject({
    noMatch: '',
    twice: '',
    other: 'first-number:1 second-number:1',
  });
  expect(withChoice(item, { match: 'Price' }, NONE).other).toBe('');
  expect(withChoice(item, { find: '' }, NONE).other).toBe('');
});
test.each([
  ['A1', 'A2', true],
  ['Order', 'Name', false],
  ['2027', 'week', false],
  ['53', 'week', false],
  ['54', 'week', true],
  ['1899', 'week', true],
  ['P-01', 'P-02', true],
  ['P-01', 'P-2', true],
  ['P-01', 'PO-2', false],
])('whether %s above %s is no heading: %s', (name, next, isData) =>
  expect(hasNoHeadings(table([name, 'Price'], [next, '5']))).toBe(isData),
);
test('what a file says about the columns', () => {
  const settle = (parts) =>
    sheet.settle({
      ...createItem(sheet, 'l1', NOW),
      find: 'ID',
      match: 'Key',
      ...parts,
    });
  const shown = ({ problem, columns }) =>
    problem ??
    columns.map((one) => `${one.id} ${one.table} ${one.name} ${one.bring}`);
  const said = (columns, parts) =>
    shown(
      settle({
        columns: columns.map(([name, at = '']) => ({ name, at })),
        ...parts,
      }),
    );
  expect(said([['Price']])).toEqual([
    'columns-1 first ID no',
    'columns-2 second Key no',
    'columns-3 second Price yes',
  ]);
  expect(said([['Price', ' d ']], { findAt: 'C', matchAt: 'B' })).toEqual([
    'columns-1 first Column A no',
    'columns-2 first Column B no',
    'columns-3 first ID no',
    'columns-4 second Column A no',
    'columns-5 second Key no',
    'columns-6 second Column C no',
    'columns-7 second Price yes',
  ]);
  expect(said([['Column A', 'C']], { matchAt: 'B' })).toContain(
    'columns-2 second Column A (2) no',
  );
  expect(said([['Price', 'T']]).length).toBe(21);
  expect(said([['Price', 'U']])).toBe(
    '"U" can\'t be the column of "Price". The table starts in A, and can have 20 columns.',
  );
  expect(said([['Price', 'A']], { secondCell: 'C2' })).toBe(
    '"A" can\'t be the column of "Price". The table starts in C, and can have 20 columns.',
  );
  expect(said([['Price', '1B']])).toBe(
    '"1B" can\'t be the column of "Price". The table starts in A, and can have 20 columns.',
  );
  expect(said([['Price', 'B2']])).toBe(
    '"B2" can\'t be the column of "Price". The table starts in A, and can have 20 columns.',
  );
  expect(
    said([
      ['Price', 'B'],
      ['Price', 'C'],
    ]),
  ).toBe('"Price" is there with two columns.');
  expect(
    said([
      ['Price', 'B'],
      ['Price', 'B'],
    ]),
  ).toHaveLength(3);
  expect(said([['Price', 'A']], { matchAt: 'A' })).toBe(
    '"Key" and "Price" can\'t both be column A.',
  );
  const five = ['a', 'b', 'c', 'd', 'e'].map((name) => [name]);
  expect(said(five)).toHaveLength(7);
  expect(said([...five, ['f']])).toBe('A lookup can bring back 5 columns.');
});

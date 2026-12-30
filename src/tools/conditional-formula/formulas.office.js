// AC-18, AC-19, AC-21 and AC-25: a real program calculates each formula, and has to give
// what the page says for the same cells.
import { expect, test } from 'vitest';
import {
  calculateAll,
  differences,
  isExcel,
} from '../../../scripts/office/calculate.js';
import { makeWorkbook } from '../../../scripts/office/workbook.js';
import { createItem } from '../../lib/sheet/work.js';
import closed from './accuracy/closed.json';
import open from './accuracy/open.json';
import { formulasFor } from './formula.js';
import { sheet } from './logic.js';
import { answerFor, totalOf } from './result.js';

const LETTERS = 'ABC';
const NONE = { formula: '=""' };
const day = (date) => ({ date });

// Cells that a sheet reads in a way of its own, for every kind of column.
// LibreOffice counts TRUE as 1, and Excel puts it after every text.
const ODD = [
  ...[null, NONE, 'n/a', '90'],
  ...[isExcel ? true : 'yes', { error: '#N/A' }],
];
const CELLS = {
  number: [...ODD, -5, 0, 0.5, 4.99, 5, 5.01, 90, 99, 100, 1200.5, 7],
  date: [...ODD, 0, 46449.5, 46450, 46450.75, 46451, 46477.9, 46478].map(
    (cell) => (typeof cell === 'number' ? day(cell) : cell),
  ),
  text: [
    ...ODD,
    'North',
    'NORTH',
    'North ',
    ' ',
    'A*',
    'AB',
    'What?',
    'Whats',
    '~old',
    'b~c',
    'b~cd*',
    '>5',
    '<5',
    '=1+1',
    '<>',
    '<>x',
    '=',
    '5" pipe',
    'Zürich',
    'TRUE',
    5,
    6,
    '5',
    '05',
    '007',
    7,
    100,
    'true',
  ],
};
const VALUES = {
  number: ['0', '5', '-5', '4.99', '90', '100', '1200.50'],
  date: ['2027-03-04', '2027-03-05', '2027-03-31', '9999-12-31'],
  text: [
    'North',
    'North ',
    'A*',
    'What?',
    '~old',
    'b~c',
    'b~cd*',
    '>5',
    '<5',
    '=1+1',
    '<>',
    '<>x',
    '=',
    '5" pipe',
    'zürich',
    'n/a',
    '5',
    '90',
    '007',
    'TRUE',
    '1e2',
  ],
};
const OPS = {
  text: ['is', 'is', 'not', 'not', 'blank', 'filled', 'any'],
  number: [
    'is',
    'not',
    'under',
    'most',
    'over',
    'least',
    'between',
    'blank',
    'filled',
    'any',
  ],
};
OPS.date = OPS.number;

// The same rules on every run.
let seed = 2027;
const random = () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
const oneOf = (list) => list[Math.floor(random() * list.length)];
const times = (count, make) =>
  Array.from({ length: count }, (_, nr) => make(nr));

function randomRule(kinds, nr) {
  const rule = { id: `r${nr}`, answer: `Rule ${nr + 1}`, answerKind: 'text' };
  if (nr === 1) Object.assign(rule, { answer: '-0.25', answerKind: 'number' });
  if (nr === 2) Object.assign(rule, { answer: 'E2', answerKind: 'cell' });
  for (const at of [0, 1, 2]) {
    const kind = kinds[at] ?? 'text';
    const op = at < kinds.length ? oneOf(OPS[kind]) : 'any';
    Object.assign(rule, {
      [`op${at + 1}`]: op,
      [`a${at + 1}`]: oneOf(VALUES[kind]),
      [`b${at + 1}`]: oneOf(VALUES[kind]),
    });
  }
  return rule;
}
const setOf = (parts) => ({
  ...createItem(sheet, 's1', '2027-05-20T09:00:00.000Z'),
  ...parts,
});
// Every kind of column has every cell in one of the first rows.
function randomSet(kind, nr) {
  const kinds = times(1 + (nr % 3), () => oneOf(['number', 'date', 'text']));
  const most = Math.max(...kinds.map((one) => CELLS[one].length));
  const rows = times(most, (row) => ({
    cells: kinds.map((one, at) =>
      at === 0 ? (CELLS[one][row] ?? null) : oneOf(CELLS[one]),
    ),
    add: oneOf([10, 0.1, -3, null, 'x', '7', NONE]),
  }));
  return {
    name: `random ${kind} ${nr + 1}`,
    set: setOf({
      kind,
      total: ['sum', 'count', 'average'][nr % 3],
      otherwise: nr % 2 ? '7.5' : '',
      otherwiseKind: nr % 2 ? 'number' : 'empty',
      columns: kinds.map((one, at) => ({
        id: `c${at}`,
        name: `Column ${at}`,
        kind: one,
        cell: '',
      })),
      rules: times(kind === 'total' ? 1 : 1 + (nr % 5), (at) =>
        randomRule(kinds, at),
      ),
    }),
    rows,
    others: { E2: oneOf(['from a cell', 12, null]) },
  };
}

// A cell as the workbook takes it. A cell with nothing isn't in it.
const inBook = (cell) => (cell?.error ? { formula: `=NA()` } : cell);
const put = (cells, place, cell) => {
  if (cell !== null && cell !== undefined) cells[place] = inBook(cell);
};
// Where each cell of an answer is: E2 stays, whatever the row.
const placed = (set, cellAt) => ({
  ...set,
  columns: set.columns.map((column, at) => ({ ...column, cell: cellAt(at) })),
});

function madeLabel({ set, rows, others }) {
  const cells = {};
  const expected = {};
  put(cells, 'E2', others.E2);
  rows.forEach((row, down) => {
    const nr = down + 2;
    row.cells.forEach((cell, at) => put(cells, `${LETTERS[at]}${nr}`, cell));
    const own = placed(set, (at) => `${LETTERS[at]}${nr}`);
    const { rule: number, gives } = answerFor(own, row.cells, others);
    const [ifs, nested] = formulasFor(own);
    cells[`G${nr}`] = { formula: ifs.formula };
    cells[`H${nr}`] = { formula: nested.formula };
    expected[`G${nr}`] = gives;
    // R9: what no rule covers is #N/A in IFS and FALSE in IF.
    const isWrong = row.cells.some(
      (cell, at) =>
        cell?.error && set.rules.some((rule) => rule[`op${at + 1}`] !== 'any'),
    );
    const isLeft = number === null && !isWrong;
    expected[`H${nr}`] = isLeft ? false : gives;
  });
  return { cells, expected };
}
function madeTotal({ set, rows }) {
  const cells = {};
  rows.forEach((row, down) => {
    row.cells.forEach((cell, at) =>
      put(cells, `${LETTERS[at]}${down + 2}`, cell),
    );
    put(cells, `D${down + 2}`, row.add);
  });
  const own = {
    ...placed(set, (at) => `${LETTERS[at]}2:${LETTERS[at]}${rows.length + 1}`),
    add: `D2:D${rows.length + 1}`,
  };
  const [total] = formulasFor(own);
  if (!total) return null;
  cells.G2 = { formula: total.formula };
  return { cells, expected: { G2: totalOf(own, rows) } };
}
const made = (one) =>
  one.set.kind === 'total' ? madeTotal(one) : madeLabel(one);

// All on sheets of a few workbooks, because opening one takes long.
function wrongIn(cases) {
  const all = cases
    .map((one) => ({ name: one.name, ...made(one) }))
    .filter(({ cells }) => cells);
  const books = times(Math.ceil(all.length / 40), (nr) =>
    all.slice(nr * 40, nr * 40 + 40),
  );
  const values = calculateAll(
    books.map((own) =>
      makeWorkbook(own.map(({ cells }, nr) => ({ name: `S${nr}`, cells }))),
    ),
  );
  return books.flatMap((own, book) =>
    own.flatMap(({ name, cells, expected }, nr) =>
      differences(expected, values[book][`S${nr}`]).map((words) => {
        const place = words.split(':')[0];
        const row = place.slice(1);
        const about = [...LETTERS]
          .map((letter) => JSON.stringify(cells[`${letter}${row}`] ?? null))
          .join(' ');
        return `${name}. ${words}. ${cells[place].formula} ${name.includes('label') ? about : ''}`;
      }),
    ),
  );
}

test('AC-18: a label gives what the page says', () => {
  expect(wrongIn(times(120, (nr) => randomSet('label', nr)))).toEqual([]);
});

test('AC-19 and AC-21: a total gives what the page says', () => {
  // Which texts LibreOffice takes for a number or a sign isn't what Excel does.
  const sets = times(120, (nr) => randomSet('total', nr)).filter(
    ({ set }) => isExcel || set.columns.every(({ kind }) => kind !== 'text'),
  );
  expect(sets.length).toBeGreaterThan(20);
  expect(wrongIn(sets)).toEqual([]);
});

// The 120 questions of R14, with the answers that were written before this tool existed.
const [FORMULA, NESTED] = ['Y', 'Z'];
const down = (place, by) =>
  place.replace(/(?<=[A-Z])\d+$/i, (row) => `${Number(row) + by}`);
const firstOf = (range) => range.replaceAll('$', '').split(':')[0];
function madeQuestion({ set: given, rows, others = {}, total }) {
  const set = setOf(given);
  const cells = {};
  const expected = {};
  for (const [place, cell] of Object.entries(others)) put(cells, place, cell);
  rows.forEach((row, by) => {
    row.cells.forEach((cell, at) =>
      put(cells, down(firstOf(set.columns[at].cell), by), cell),
    );
    if (set.add) put(cells, down(firstOf(set.add), by), row.add);
    if (set.kind === 'total') return;
    const move = (answer, kind) =>
      kind === 'cell' && !set.sameCell ? down(answer, by) : answer;
    const formulas = formulasFor({
      ...set,
      columns: set.columns.map((own) => ({ ...own, cell: down(own.cell, by) })),
      rules: set.rules.map((rule) => ({
        ...rule,
        answer: move(rule.answer, rule.answerKind),
      })),
      otherwise: move(set.otherwise, set.otherwiseKind),
    });
    formulas.forEach(({ formula }, nr) => {
      const place = `${[FORMULA, NESTED][nr]}${by + 2}`;
      cells[place] = { formula };
      // R9: what no rule covers is FALSE in IF. An error in a cell stays that error.
      const isLeft = row.rule === null && !row.cells.some((one) => one?.error);
      expected[place] = nr === 1 && isLeft ? false : row.gives;
    });
  });
  if (set.kind === 'total') {
    cells[`${FORMULA}2`] = { formula: formulasFor(set)[0].formula };
    expected[`${FORMULA}2`] = total;
  }
  return { cells, expected };
}

test('AC-25: the 120 questions, calculated', () => {
  const all = [...open, ...closed];
  expect(all).toHaveLength(120);
  const made = all
    .filter(({ noFormula }) => !noFormula)
    // LibreOffice reads "~~old" in a condition as it is written.
    .filter(({ id }) => isExcel || id !== 'o50')
    .map((question) => ({ name: question.id, ...madeQuestion(question) }));
  const [found] = calculateAll([
    makeWorkbook(made.map(({ name, cells }) => ({ name, cells }))),
  ]);
  const wrong = made.flatMap(({ name, expected }) =>
    differences(expected, found[name]).map((words) => `${name} ${words}`),
  );
  expect(wrong).toEqual([]);
});

// Which texts are read as something else depends on the program and its language. This is
// an English Excel.
test.runIf(isExcel)('R11: a text that Excel reads as something else', () => {
  const texts = [
    'MAR1',
    'March 2027',
    '5%',
    '$5',
    '10:30',
    '1,000',
    '(5)',
    '007',
    '45-67',
    '13/13',
    'DEC500',
    'DEC50',
    '5pm',
    '5 pm',
    '1 1/2',
    '1,23',
  ];
  const cells = {};
  const expected = {};
  [...texts, '#N/A', '1234567890123456'].forEach((text, nr) => {
    const row = nr + 1;
    put(cells, `A${row}`, text);
    put(cells, `B${row}`, { error: '#N/A' });
    put(cells, `C${row}`, '1234567890123457');
    ['A', 'B', 'C'].forEach((letter, at) => {
      ['is', 'not'].forEach((op, down) => {
        const own = setOf({
          kind: 'total',
          total: 'count',
          columns: [
            {
              id: 'c',
              name: 'Code',
              kind: 'text',
              cell: `${letter}${row}:${letter}${row}`,
            },
          ],
          rules: [{ ...randomRule([], 0), op1: op, a1: text, answer: '' }],
        });
        const place = `${'FGHIJK'[at * 2 + down]}${row}`;
        cells[place] = { formula: formulasFor(own)[0].formula };
        const cell = [text, { error: '#N/A' }, '1234567890123457'][at];
        expected[place] = totalOf(own, [{ cells: [cell] }]);
      });
    });
  });
  const [found] = calculateAll([makeWorkbook([{ name: 'S', cells }])]);
  expect(differences(expected, found.S)).toEqual([]);
});

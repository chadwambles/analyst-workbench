// AC-13, AC-25 and AC-27: a real program calculates each formula. Every cell has to be what
// the page says or "check". A wrong value is the worst that this tool can give.
import { expect, test } from 'vitest';
import { calculateAll, isExcel } from '../../../scripts/office/calculate.js';
import { makeWorkbook } from '../../../scripts/office/workbook.js';
import { cleanColumn } from './clean.js';
import { coversRow, formsIn, formulaFor } from './formula.js';

const NONE = { order: '', mark: '', years: '', serial: '' };
const CHECK = 'check';
// Neither LibreOffice nor Excel has these, or not with the same meaning.
const ONLY_GOOGLE =
  /\b(?:ARRAYFORMULA|REGEXEXTRACT|REGEXMATCH|REGEXREPLACE|SPLIT|TO_DATE|TO_PURE_NUMBER)\(/i;
const canCalculate = ({ formula }) => !ONLY_GOOGLE.test(formula);

// 2027-03-04 14:30 as days, as a sheet counts them. Excel has a 29 February 1900 that
// never was, so there the days before it are one less.
function dayOf(text) {
  const [year, month, day, hours = 0, minutes = 0, seconds = 0] = text
    .split(/[- :]/)
    .map(Number);
  const days =
    (Date.UTC(year, month - 1, day) - Date.UTC(1899, 11, 30)) / 86_400_000;
  const inProgram = isExcel && days < 61 ? days - 1 : days;
  return inProgram + (hours * 3600 + minutes * 60 + seconds) / 86_400;
}
const valueOf = (kind, text) => (kind === 'date' ? dayOf(text) : Number(text));
// Times to the second, and numbers to the last of 12 digits.
function isSame(kind, one, two) {
  if (typeof one !== 'number' || typeof two !== 'number') return one === two;
  return kind === 'date'
    ? Math.round(one * 86_400) === Math.round(two * 86_400)
    : Math.abs(one - two) <= Math.abs(one) * 1e-12;
}

// name, kind, the values that were pasted, the answers, and other cells below them:
// [what is in it, the only answers that are right].
function columnOf({ name, kind, values, answers, others = [] }, program) {
  const found = cleanColumn(values, { kind, ...NONE, ...answers });
  const choices = {
    kind,
    ...NONE,
    ...answers,
    order: found.order,
    mark: found.mark,
    forms: formsIn(found.rows),
    program,
    semicolon: false,
  };
  const formulaAt = (row) => formulaFor({ ...choices, cell: `A${row}` });
  const pasted = found.rows.map((row) => {
    if (row.reason === 'empty') return [null, ['']];
    // Where the page has a value, it says whether the formula has it too.
    const right = coversRow(row, { ...choices, cell: 'A2' })
      ? valueOf(kind, row.becomes)
      : CHECK;
    return [row.value, [right]];
  });
  return {
    name: `${name}, ${program}`,
    kind,
    formula: formulaAt(2),
    formulaAt,
    cells: [...pasted, ...others],
  };
}

// What a sheet can hold beside texts. A real date or number stays as it is, and nothing
// stays empty.
const REAL = {
  date: [
    [null, ['']],
    [{ date: 46450 }, [46450]],
    [{ date: 46450.5 }, [46450.5]],
    [46450, [46450]],
  ],
  number: [
    [null, ['']],
    [0, [0]],
    [1234.5, [1234.5]],
    [-3, [-3]],
    [1.234, [1.234]],
    [{ date: 46450 }, [46450]],
  ],
};

// Every way of writing in R8. The first three say the order themselves.
const DATES = {
  iso: ['2027-03-04', '2028-02-29', '2027-03-14 14:30', '2027-02-29'],
  isoSlash: ['2027/3/4', '2027/12/31', '2027/4/31'],
  digits: ['20270304', '20280229', '20270229'],
  longDay: ['4 March 2027', '29 February 2028', '31 April 2027', '1 may 2027'],
  shortDay: ['4-Mar-2027', '29-Feb-2028', '30-FEB-2028'],
  longMonth: ['March 4, 2027', 'December 31, 2027', 'February 29, 2027'],
  shortMonth: ['Mar 4 2027', 'Sep 9 2027', 'Apr 31 2027'],
  weekday: ['Thursday, March 4, 2027', 'Wednesday, March 3, 2027'],
  dmySlash: ['14/3/2027', '3/4/2027', '31/4/2027', '29/2/2027', '29/2/2028'],
  dmyPoint: ['14.3.2027', '3.4.2027', '31.4.2027'],
  dmyDash: ['14-03-2027', '03-04-2027', '31-04-2027'],
  dmySpace: ['14 3 2027', '3 4 2027', '31 4 2027'],
  dmyTime: ['14/3/2027 14:30', '3/4/2027 2:30 PM', '3/4/2027 12:00 AM'],
  isoT: ['2027-03-04T14:30', '2027-03-04T14:30:15', '2027-02-29T14:30'],
  dmyComma: ['14/3/2027, 14:30', '3/4/2027, 2:30 PM'],
  dmySeconds: ['14/3/2027 14:30:15', '3/4/2027 2:30:59 PM', '3/4/2027 0:00:01'],
  dmyNoon: ['14/3/2027 12:00 PM', '3/4/2027 00:00', '14/3/2027 23:59'],
  dmyOld: ['31/12/1899', '14/3/1900', '31/1/1900', '31/12/9999'],
  dmyHidden: ['14/3/2027\u00a0', '\u00a03/4/2027', ' 5/6/2027 '],
  mdySlash: ['3/14/2027', '3/4/2027', '4/31/2027', '2/29/2027', '2/29/2028'],
  mdyPoint: ['3.14.2027', '3.4.2027'],
  mdyTime: ['3/14/2027 14:30', '3/4/2027 2:30 AM', '3/4/2027 12:30 PM'],
};
const SHORT_YEARS = {
  dmyShort: ['14.3.27', '3/4/29', '3/4/30', '3/4/31', '29/2/00', '29/2/31'],
  mdyShort: ['3/14/27', '3/4/29', '3/4/30', '3/4/99', '2/29/32'],
  monthShort: ['4-Mar-27', '4-Mar-29', '4-Mar-30', '31-Apr-27'],
};
const LEFT_DATES = [
  'soon',
  '#N/A',
  '3/4',
  '14/3/2027/5',
  '14/13/2027',
  // One sign or one zero too many. The page leaves them, so the formula has to as well.
  '3/4/2027/',
  '3.4.2027.',
  '003/4/2027',
  '3/004/2027',
  '2027-003-04',
  '2027-3-4-',
  'March 004, 2027',
  '3/4/2027 14:30/',
  '3/4/31/',
];

// Every way of writing in R9, by the sign for decimals.
const NUMBERS = {
  period: {
    both: ['1,234.56', '1,234,567.89', '1,234'],
    twice: ['1,234,567', '1,234'],
    decimals: ['1.5', '0.75', '12.3456', '1234.567', '1.234', '0.750'],
    minus: ['(1,234.56)', '1,234.56-', '-1,234.56', '(500)', '500-', '-500'],
    percent: ['12.5%', '-5%', '100%', '7%'],
    apart: ['12 %', '500 -', '( 500 )', '- 500', '\u2212500', '1\u2019200.5'],
    money: ['$1,200.00', '$1,200', '($1,200.00)', '-$5.50'],
    word: ['USD 1,200.00', 'USD 5'],
    spaces: ['1 200', '1\u00a0200', '1\u202f200', '1\u2009200', "1'200.5"],
    science: ['1.2E+05', '5.5'],
    ids: ['00123', '1234567890123456', '123456789012345', '007.5', '0'],
  },
  comma: {
    both: ['1.234,56', '1.234.567,89', '1.234'],
    twice: ['1.234.567', '1.234'],
    decimals: ['1,5', '0,75', '12,3456', '1234,567', '1,234', '0,750'],
    minus: ['(1.234,56)', '1.234,56-', '-1.234,56', '(500)', '500-', '-500'],
    percent: ['12,5%', '-5%', '100%'],
    apart: ['12 %', '500 -', '( 500 )', '\u2212500', '1\u2019200,5'],
    money: ['1.200,00 €', '1.200 €', '€5,50', '-5,50 €'],
    word: ['1.200,00 EUR', 'EUR 5'],
    spaces: ['1 200', '1\u00a0200', '1\u202f200,50', "1'200,5"],
    ids: ['00123', '1234567890123456', '007,5', '0'],
  },
};
const LEFT_NUMBERS = [
  '5 kg',
  'abc',
  '#N/A',
  '=1+1',
  '--5',
  '5 👍',
  '(-500)',
  '(-5%)',
  '($-7)',
  '-5-',
];

const orderOf = (name) =>
  name.startsWith('dmy') ? 'dmy' : name.startsWith('mdy') ? 'mdy' : '';
const dateColumns = [
  ...Object.entries(DATES).map(([name, values]) => ({
    name,
    kind: 'date',
    values,
    answers: { order: orderOf(name) },
  })),
  ...['1900', '2000'].flatMap((years) =>
    Object.entries(SHORT_YEARS).map(([name, values]) => ({
      name: `${name} ${years}`,
      kind: 'date',
      values,
      answers: { order: orderOf(name), years },
    })),
  ),
  // The year is in front, or last, by an answer.
  ...['1900', '2000'].flatMap((years) =>
    ['ymd', 'dmy', 'mdy'].map((order) => ({
      name: `short ${order} ${years}`,
      kind: 'date',
      values: ['05-03-04', '05-03-04 14:30', '12-11-10 2:30 PM', '03-03-03'],
      answers: { order, years },
    })),
  ),
  // 85-03-14 proves it. 29 and 30 are where a sheet changes the century by itself.
  ...['1900', '2000'].map((years) => ({
    name: `short year in front ${years}`,
    kind: 'date',
    values: ['85-03-14', '29-02-10', '30-01-02', '00-02-29', '28-02-29'],
    answers: { years },
    others: [
      ['27-3-14', [CHECK]],
      ['27-13-10', [CHECK]],
      ['27/03/14', [CHECK]],
      ['85 03 14', [CHECK]],
    ],
  })),
  // Where one doesn't fit the others, and where 27-03-14 has its day first.
  ...[
    ['3-14-27', '27-03-14', '05-03-04', '12-03-12', '3/14/2027'],
    ['01-02-31', '27-03-14', '05-03-04', '3/4/2027'],
    ['85-03-14', '27-03-14', '14/3/2027', '3/4/2027'],
  ].map((values) => ({
    name: `short, ${values.join(' and ')}`,
    kind: 'date',
    values,
    answers: { years: '2000' },
  })),
  // A February 29 that isn't there proves nothing.
  ...['ymd', 'dmy', 'mdy'].map((order) => ({
    name: `short ${order} with 27-02-29`,
    kind: 'date',
    values: ['05-03-04', '27-02-29', '05-02-29'],
    answers: { order, years: '2000' },
  })),
  ...['dmy', 'mdy'].map((order) => ({
    name: `27-02-29 next to 3/4/2027, ${order}`,
    kind: 'date',
    values: ['3/4/2027', '27-02-29'],
    answers: { order, years: '2000' },
  })),
  // Next to a date with a slash or a period, the year is still only in front with hyphens.
  {
    name: 'short year in front, next to other signs',
    kind: 'date',
    values: ['2027/03/04', '2027.03.05', '85-03-14', '85/03/14', '85.03.14'],
    answers: { years: '2000' },
  },
  // Only an answer says the order, and nothing proves it.
  ...['dmy', 'mdy'].map((order) => ({
    name: `answer ${order}`,
    kind: 'date',
    values: ['3/4/2027', '5/6/2027', '12/12/2027'],
    answers: { order },
  })),
  // A number such as 20270304 has a part of the formula of its own.
  {
    name: 'numbers of eight digits',
    kind: 'date',
    values: ['20270304', '20270314'],
    others: [
      [20270304, [46450]],
      [20270229, [CHECK]],
    ],
  },
].map((column) => ({
  ...column,
  values: [...column.values, ...LEFT_DATES, ''],
  others: [...(column.others ?? []), ...REAL.date],
}));
const numberColumns = Object.entries(NUMBERS)
  .flatMap(([mark, ways]) =>
    Object.entries(ways).map(([name, values]) => ({
      name: `${name} ${mark}`,
      kind: 'number',
      values,
      answers: { mark },
    })),
  )
  .map((column) => ({
    ...column,
    values: [...column.values, ...LEFT_NUMBERS, ''],
    others: REAL.number,
  }));

// The same columns on every run.
let seed = 74;
const random = () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
const oneOf = (list) => list[Math.floor(random() * list.length)];
const times = (count, make) =>
  Array.from({ length: count }, (_, nr) => make(nr));

const randomDates = times(60, (nr) => {
  const order = nr % 2 ? 'dmy' : 'mdy';
  const ways = Object.entries({ ...DATES, ...SHORT_YEARS })
    .filter(([name]) => ['', order].includes(orderOf(name)))
    .map(([, values]) => values);
  return {
    name: `random dates ${nr + 1}`,
    kind: 'date',
    values: times(12, () => oneOf(oneOf(ways))),
    answers: { order, years: nr % 4 < 2 ? '1900' : '2000' },
    others: REAL.date,
  };
});
const randomNumbers = times(60, (nr) => {
  const mark = nr % 2 ? 'comma' : 'period';
  const ways = Object.values(NUMBERS[mark]);
  return {
    name: `random numbers ${nr + 1}`,
    kind: 'number',
    values: times(12, () => oneOf(oneOf(ways))),
    answers: { mark },
    others: REAL.number,
  };
});

// A formula that meets a value that wasn't in the column when it was made: what it is, or
// "check". 14/3/2027 is day 46460, and 29/2/2028 is day 46812.
const strange = [
  {
    name: 'other dates, day first',
    kind: 'date',
    values: ['14/3/2027'],
    others: [
      ['3/14/2027', [46460, CHECK]],
      ['31/4/2027', [CHECK]],
      ['29/2/2027', [CHECK]],
      ['29/2/2028', [46812]],
      ['31/12/1899', [CHECK]],
      ['0/3/2027', [CHECK]],
      ['14/0/2027', [CHECK]],
      ['14/3/2027 25:00', [CHECK]],
      ['14/3', [CHECK]],
      ['14/3/2027/5', [CHECK]],
      ['soon', [CHECK]],
      ['00123', [CHECK]],
    ],
  },
  {
    name: 'other dates, month first',
    kind: 'date',
    values: ['3/14/2027'],
    others: [
      ['14/3/2027', [46460, CHECK]],
      ['4/31/2027', [CHECK]],
      ['2/29/2027', [CHECK]],
      ['2/29/2028', [46812]],
      ['3/0/2027', [CHECK]],
      ['5 kg', [CHECK]],
    ],
  },
  {
    name: 'other numbers, with a period for decimals',
    kind: 'number',
    values: ['1,234.56'],
    others: [
      // NUMBERVALUE makes 15 of it.
      ['1,5', [CHECK]],
      ['12,34', [CHECK]],
      ['1,2345', [CHECK]],
      ['1,234,5', [CHECK]],
      ['1.234,56', [1234.56, CHECK]],
      ['1.2.3', [CHECK]],
      ['00123', [CHECK]],
      ['1234567890123456', [CHECK]],
      ['5 kg', [CHECK]],
      ['12%', [0.12, CHECK]],
      ['(500)', [-500, CHECK]],
      ['500-', [-500, CHECK]],
      ['€5', [5, CHECK]],
      ['14/3/2027', [CHECK]],
    ],
  },
  {
    name: 'two currencies in one value',
    kind: 'number',
    values: ['$5.50', 'USD 7.00', '€ 4.00'],
    others: [
      ['$1,200 USD', [CHECK]],
      ['$€5.50', [CHECK]],
      ['$5$', [CHECK]],
      ['USD 5 USD', [CHECK]],
    ],
  },
  {
    name: 'other numbers, with a comma for decimals',
    kind: 'number',
    values: ['1.234,56'],
    others: [
      ['1.5', [1.5, CHECK]],
      ['12.34', [12.34, CHECK]],
      ['1.2345', [1.2345, CHECK]],
      ['1.234.5', [CHECK]],
      ['1,234.56', [1234.56, CHECK]],
      ['00123', [CHECK]],
      ['1234567890123456', [CHECK]],
      ['5 kg', [CHECK]],
      ['-5%', [-0.05, CHECK]],
      ['14.3.2027', [CHECK]],
    ],
  },
];

const inBothPrograms = (columns) =>
  ['excel', 'sheets'].flatMap((program) =>
    columns.map((column) => columnOf(column, program)),
  );

// All on sheets of a few workbooks, because opening one takes long.
function wrongIn(columns) {
  const all = inBothPrograms(columns).filter(canCalculate);
  const books = times(Math.ceil(all.length / 40), (nr) =>
    all.slice(nr * 40, nr * 40 + 40),
  );
  // CHAR(160) depends on the language of the computer in LibreOffice, so it gets the
  // other hidden space.
  const inCell = (cell) =>
    isExcel || typeof cell !== 'string'
      ? cell
      : cell.replaceAll('\u00a0', '\u202f');
  const sheetOf = ({ cells, formulaAt }, nr) => ({
    name: `S${nr}`,
    cells: Object.fromEntries(
      cells.flatMap(([cell], down) => [
        ...(cell === null ? [] : [[`A${down + 2}`, inCell(cell)]]),
        [`C${down + 2}`, { formula: formulaAt(down + 2) }],
      ]),
    ),
  });
  const values = calculateAll(
    books.map((own) => makeWorkbook(own.map(sheetOf))),
  );
  return books.flatMap((own, book) =>
    own.flatMap(({ name, kind, cells, formulaAt }, nr) =>
      cells.flatMap(([cell, right], down) => {
        const found = values[book][`S${nr}`][`C${down + 2}`] ?? null;
        return right.some((one) => isSame(kind, one, found))
          ? []
          : [
              `${name}: ${JSON.stringify(cell)} gives ${JSON.stringify(found)}, and not ${right.map((one) => JSON.stringify(one)).join(' or ')}. ${formulaAt(down + 2)}`,
            ];
      }),
    ),
  );
}

test('AC-27: only formulas for Google Sheets are left out', () => {
  const all = inBothPrograms([
    ...dateColumns,
    ...numberColumns,
    ...randomDates,
    ...randomNumbers,
    ...strange,
  ]);
  expect(all.filter(({ formula }) => !formula)).toEqual([]);
  const leftOut = all.filter((column) => !canCalculate(column));
  expect(leftOut.filter(({ name }) => name.endsWith('excel'))).toEqual([]);
});
test('AC-13, AC-25 and AC-27: dates, for every way of writing', () => {
  expect(wrongIn(dateColumns)).toEqual([]);
});
test('AC-25 and AC-27: numbers, for every way of writing', () => {
  expect(wrongIn(numberColumns)).toEqual([]);
});
test('AC-25 and AC-27: dates in several ways of writing', () => {
  expect(wrongIn(randomDates)).toEqual([]);
});
test('AC-25 and AC-27: numbers in several ways of writing', () => {
  expect(wrongIn(randomNumbers)).toEqual([]);
});
test('AC-25: a value that was not in the column', () => {
  expect(wrongIn(strange)).toEqual([]);
});

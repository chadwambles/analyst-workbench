import { describe, expect, test } from 'vitest';
import { cleanColumn } from './clean.js';
import { coversRow, formsIn, formulaFor } from './formula.js';

const NONE = { order: '', mark: '', years: '', serial: '' };
// The formula for a column, with what it was made from.
function made(kind, values, answers = {}, looks = {}) {
  const found = cleanColumn(values, { kind, ...NONE, ...answers });
  const choices = {
    kind,
    ...NONE,
    ...answers,
    order: found.order,
    mark: found.mark,
    forms: formsIn(found.rows),
    cell: 'A2',
    program: 'excel',
    semicolon: false,
    ...looks,
  };
  return { ...found, choices, formula: formulaFor(choices) };
}
const PROGRAMS = ['excel', 'sheets'];
// Without texts, and without lists such as {1,2}, which have signs of their own.
const outsideQuotes = (formula) =>
  formula.replace(/"(?:[^"]|"")*"/g, '""').replace(/\{[^}]*\}/g, '{}');
const functionsIn = (formula) =>
  [...outsideQuotes(formula).matchAll(/([A-Z][A-Z0-9_.]*)\(/gi)].map(
    ([, name]) => name.toUpperCase(),
  );

const DATES = [
  ['2027-03-04'],
  ['2027/3/4'],
  ['20270304'],
  ['14/3/2027'],
  ['14.3.2027'],
  ['14-3-2027'],
  ['3/14/2027'],
  ['4 March 2027'],
  ['4-Mar-2027'],
  ['March 4, 2027'],
  ['Mar 4 2027'],
  ['Thursday, March 4, 2027'],
  ['14.3.27', { years: '1900' }],
  ['14.3.31', { years: '2000' }],
  ['4-Mar-27', { years: '2000' }],
  ['14/3/2027 14:30'],
  ['14/3/2027 2:30 PM'],
];
const NUMBERS = [
  ['1.234,56'],
  ['1,234.56'],
  ['1,234,567'],
  ['1.234.567'],
  ['1,5'],
  ['0,75'],
  ['12,3456'],
  ['1234,567'],
  ['1,234', { mark: 'period' }],
  ['1,234', { mark: 'comma' }],
  ['1.234', { mark: 'period' }],
  ['1.234', { mark: 'comma' }],
  ['1 200'],
  ['1\u00a0200'],
  ["1'200"],
  ['(500)'],
  ['500-'],
  ['-500'],
  ['12%'],
  ['$1,200.00'],
  ['1.200,00 €'],
  ['USD 1,200.00'],
];
const ALL = PROGRAMS.flatMap((program) => [
  ...DATES.map(([value, answers]) => [program, 'date', value, answers]),
  ...NUMBERS.map(([value, answers]) => [program, 'number', value, answers]),
]);

describe('AC-25: a formula for each way of writing', () => {
  test.each(ALL)('%s, %s: %s', (program, kind, value, answers) => {
    const { formula, rows, choices } = made(kind, [value, value], answers, {
      program,
    });
    expect(rows[0].becomes).not.toBe('');
    expect(formula).toMatch(/^=/);
    expect(formula).toMatch(/\bA2\b/);
    expect(formula).toContain('"check"');
    // With one way of writing in the column, the formula does all of it.
    expect(rows.map((row) => coversRow(row, choices))).toEqual([true, true]);
  });
  test.each(PROGRAMS)('%s: it never does what the page leaves', (program) => {
    const dates = made(
      'date',
      ['14/3/2027', '31/4/2027', '31/12/1899', 'soon', '#N/A'],
      {},
      { program },
    );
    expect(dates.rows.map((row) => coversRow(row, dates.choices))).toEqual([
      true,
      false,
      false,
      false,
      false,
    ]);
    const numbers = made(
      'number',
      ['1,234.56', '00123', '1234567890123456', '5 kg'],
      {},
      { program },
    );
    expect(numbers.rows.map((row) => coversRow(row, numbers.choices))).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });
  test('without a clean value there is nothing to do', () => {
    expect(made('date', ['3/4/2027']).formula).toBe('');
    expect(made('number', ['abc', '00123']).formula).toBe('');
  });
  test('it uses the first cell that I say', () => {
    const { formula } = made('date', ['14/3/2027'], {}, { cell: 'BC17' });
    expect(formula).toMatch(/\bBC17\b/);
    expect(formula).not.toMatch(/\bA2\b/);
  });
});

describe('AC-26: a date with a slash', () => {
  test.each(PROGRAMS)('%s: no DATEVALUE, and DATE instead', (program) => {
    for (const value of ['14/3/2027', '3/14/2027', '14/3/2027 14:30']) {
      const names = functionsIn(made('date', [value], {}, { program }).formula);
      expect(names).not.toContain('DATEVALUE');
      expect(names).toContain('DATE');
    }
  });
});

describe('AC-25: how the formula is made, by R12', () => {
  // Excel functions from after Excel 2013.
  const NEWER = [
    'ARRAYTOTEXT',
    'BYCOL',
    'BYROW',
    'CHOOSECOLS',
    'CHOOSEROWS',
    'CONCAT',
    'DROP',
    'EXPAND',
    'FILTER',
    'HSTACK',
    'IFS',
    'LAMBDA',
    'LET',
    'MAKEARRAY',
    'MAP',
    'MAXIFS',
    'MINIFS',
    'RANDARRAY',
    'REDUCE',
    'REGEXEXTRACT',
    'REGEXREPLACE',
    'REGEXTEST',
    'SCAN',
    'SEQUENCE',
    'SORT',
    'SORTBY',
    'SWITCH',
    'TAKE',
    'TEXTAFTER',
    'TEXTBEFORE',
    'TEXTJOIN',
    'TEXTSPLIT',
    'TOCOL',
    'TOROW',
    'UNIQUE',
    'VALUETOTEXT',
    'VSTACK',
    'WRAPCOLS',
    'WRAPROWS',
    'XLOOKUP',
    'XMATCH',
  ];
  test.each(ALL.filter(([program]) => program === 'excel'))(
    '%s, %s: %s needs nothing from after Excel 2013',
    (program, kind, value, answers) => {
      const { formula } = made(kind, [value], answers, { program });
      const names = functionsIn(formula);
      expect(names.filter((name) => NEWER.includes(name))).toEqual([]);
      // The longest formula that Excel takes.
      expect(formula.length).toBeLessThanOrEqual(8192);
    },
  );
  test('AC-22: hidden spaces are taken out by name', () => {
    for (const program of PROGRAMS) {
      const { formula } = made(
        'number',
        ['1\u00a0200', '1\u202f200'],
        {},
        { program },
      );
      expect(formula).toContain('SUBSTITUTE(');
      expect(formula).toContain('CHAR(160)');
      expect(formula).toContain('UNICHAR(8239)');
    }
  });
  test('Excel reads a number with NUMBERVALUE, and Google Sheets without', () => {
    const inProgram = (program) =>
      functionsIn(made('number', ['1,234.56'], {}, { program }).formula);
    expect(inProgram('excel')).toContain('NUMBERVALUE');
    expect(inProgram('sheets')).not.toContain('NUMBERVALUE');
  });
  test.each(ALL)('%s, %s: %s with "My sheet uses ;"', (...about) => {
    const [program, kind, value, answers] = about;
    const own = (semicolon) =>
      outsideQuotes(
        made(kind, [value], answers, { program, semicolon }).formula,
      );
    expect(own(false)).not.toContain(';');
    expect(own(true)).not.toContain(',');
    expect(own(true)).toContain(';');
    expect(functionsIn(own(true))).toEqual(functionsIn(own(false)));
  });
});

// What breaking the fixer found: a question without two answers, and a formula that did more
// than the page.
import { expect, test } from 'vitest';
import { cleanColumn } from './clean.js';
import { formsIn, formulaFor } from './formula.js';
import { questionFor } from './words.js';

const NONE = { order: '', mark: '', years: '', serial: '' };
const clean = (kind, values, answers = {}) =>
  cleanColumn(values, { kind, ...NONE, ...answers });

test.each([
  ['03-03-03', '3/4/2027'],
  ['3/3/27', '3/4/2027'],
  ['12-12-12', '11/12/2013'],
  ['12-12-12', '11.12.13'],
])('with %s first, the question is about %s', (same, other) => {
  const { rows, asks } = clean('date', [same, other]);
  expect(asks).toContain('order');
  const { words, answers } = questionFor('order', rows);
  expect(words).toContain(other);
  expect(new Set(answers.map(([, own]) => own)).size).toBe(answers.length);
});

test('99-02-29 is no date in any order, and asks nothing', () => {
  for (const values of [['99-02-29'], ['99-02-29', '98-03-04']]) {
    const { rows, asks } = clean('date', values, { years: '2000' });
    expect(rows[0].reason).toBe('not-real');
    expect(asks).toEqual([]);
  }
  expect(clean('date', ['99-02-29']).rows[0].reason).toBe('not-real');
});

test.each(['excel', 'sheets'])(
  'the formula for %s says "check" for two currencies, as the page leaves them',
  (program) => {
    const found = clean('number', ['$1,200 USD', '$5.50', 'USD 7.00']);
    expect(found.rows[0].becomes).toBe('');
    const formula = formulaFor({
      ...NONE,
      kind: 'number',
      mark: found.mark,
      forms: formsIn(found.rows),
      cell: 'A2',
      program,
      semicolon: false,
    });
    expect(formula).toContain(
      '(LEN(A2)-LEN(SUBSTITUTE(A2,"$","")))+(LEN(A2)-LEN(SUBSTITUTE(A2,"USD","")))/3<2',
    );
  },
);

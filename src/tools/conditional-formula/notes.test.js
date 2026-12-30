import { describe, expect, test } from 'vitest';
import { aboutAnswers, answerWords, readAnswerWords } from './files.js';
import { formulasFor } from './formula.js';
import { coveredWords, notesFor } from './notes.js';
import { counts } from './result.js';

const column = (name, kind, cell) => ({ id: name, name, kind, cell });
const FREE = { op: 'any', a: '', b: '' };
const rule = (answer, ...conditions) => ({
  id: answer,
  answer,
  answerKind: 'text',
  ...Object.fromEntries(
    [0, 1, 2].flatMap((at) => {
      const [op, a = '', b = ''] = conditions[at] ?? [FREE.op];
      return Object.entries({ op, a, b }).map(([part, value]) => [
        `${part}${at + 1}`,
        value,
      ]);
    }),
  ),
});
const set = (more) => ({
  program: 'excel',
  kind: 'label',
  total: 'sum',
  add: 'C2:C9',
  otherwise: '',
  otherwiseKind: 'empty',
  keep: '',
  copies: '',
  sameCell: '',
  semicolon: '',
  columns: [column('Total', 'number', 'B2')],
  rules: [],
  ...more,
});
const total = (kind, condition, more) =>
  set({
    kind: 'total',
    columns: [column('Total', kind, 'B2:B9')],
    rules: [rule('', condition)],
    ...more,
  });
const words = (own) => notesFor(own).map((one) => one.words);

describe('R11: what a total does with an empty cell and a text', () => {
  test('an empty cell never fits "under 100"', () => {
    expect(words(total('number', ['under', '100']))).toContain(
      'An empty cell never fits "under 100" in a total. In IF it does.',
    );
    expect(words(total('number', ['over', '100'])).join()).not.toContain(
      'An empty cell',
    );
  });
  test('R8: a formula that gives "" counts as filled in', () => {
    expect(words(total('number', ['filled']))).toContain(
      'A formula that gives "" counts as filled in here. In IF it is empty.',
    );
  });
  test('R13: an average says when it gives #DIV/0!', () => {
    const own = total('number', ['over', '1'], { total: 'average' });
    expect(words(own)[0]).toMatch(/^It gives #DIV\/0! when no row fits/);
    expect(words({ ...own, total: 'sum' }).join()).not.toContain('#DIV/0!');
  });

  // What Excel gave on 30 December 2026.
  test.each([
    ['number', '90', 90, false],
    ['number', '90', '90', true],
    ['number', '90', '090', true],
    ['number', '90', null, true],
    ['text', '5', 5, false],
    ['text', '5', '5', true],
    ['text', '05', 5, false],
    ['text', 'x', 'X', false],
    ['text', 'x', 'y', true],
    ['text', 'TRUE', true, false],
    ['text', 'TRUE', 'TRUE', true],
  ])('%s "is not %s" with %j: counts is %s', (kind, a, cell, isCounted) => {
    expect(counts(total(kind, ['not', a]), [cell])).toBe(isCounted);
  });
  test.each([
    ['is', '007', '"007" is read as a number in a total, so it also counts 7'],
    ['not', '007', '"is not 007" only leaves out a real number or date.'],
    ['is', 'true', '"true" only counts a real TRUE, and not a text.'],
    ['not', 'true', '"is not true" only leaves out a real TRUE.'],
    ['is', '1/2', '"1/2" can also count a date'],
    ['not', '1/2', 'A cell with 1/2 as a text still counts.'],
    ['is', '1234567890123456', 'only looks at the first 15 digits'],
  ])('the page says how it reads "%s %s"', (op, a, said) => {
    expect(words(total('text', [op, a])).join()).toContain(said);
  });
  test('and nothing about a plain text', () => {
    expect(words(total('text', ['is', 'North']))).toEqual([]);
    expect(words(total('text', ['not', 'North']))).toHaveLength(1);
  });
});

describe('a label', () => {
  const label = (more) =>
    set({ otherwise: 'x', otherwiseKind: 'text', ...more });
  test('an answer that is a cell shows 0 when that is empty', () => {
    const own = { ...rule('q1', ['under', '5']), answerKind: 'cell' };
    expect(words(label({ rules: [own] }))).toContain(
      'When Q1 is empty, Excel shows 0.',
    );
    expect(words(label({ rules: [own], program: 'sheets' }))).toEqual([]);
  });
  test('a text that looks like a number is not that number', () => {
    const own = label({
      columns: [column('Code', 'text', 'B2')],
      rules: [rule('a', ['is', '090'])],
    });
    expect(words(own)).toEqual([
      '"090" is a text here. A cell with the number 90 is something else.',
    ]);
  });
  test('R9: it says what a text gets in a column of numbers', () => {
    const own = set({
      rules: [rule('Low', ['under', '5']), rule('High', ['least', '5'])],
    });
    expect(coveredWords(own)).toBe(
      'Every number, and an empty cell, gets an answer. A text gets "High", because it counts as larger than every number.',
    );
  });
});

test('R16: the preview says which answers are cells', () => {
  const cell = { ...rule('Q1', ['under', '5']), answerKind: 'cell' };
  expect(aboutAnswers(set({ rules: [cell, cell, rule('b')] }))).toBe(
    'Q1, a cell.',
  );
  expect(aboutAnswers(set({ rules: [rule('b')] }))).toBeNull();
});

test('007 as a number comes back from a file as the number it is', () => {
  expect(readAnswerWords(answerWords('007', 'number'))).toEqual({
    answer: '7',
    answerKind: 'number',
  });
  expect(readAnswerWords(answerWords('007', 'text')).answerKind).toBe('text');
  expect(answerWords('0.10', 'number')).toBe('0.10');
});

test('a count without one day takes the day off every cell of the range', () => {
  const own = (cell) =>
    formulasFor(
      set({
        kind: 'total',
        total: 'count',
        columns: [column('Sent', 'date', cell)],
        rules: [rule('', ['not', '2027-03-04'])],
      }),
    )[0].formula;
  expect(own('A2:B9')).toMatch(/^=ROWS\(A2:B9\)\*COLUMNS\(A2:B9\)-COUNTIFS/);
  expect(own('A2:A9')).toMatch(/^=ROWS\(A2:A9\)-COUNTIFS/);
});

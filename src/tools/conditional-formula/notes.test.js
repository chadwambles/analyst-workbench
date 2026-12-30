import { describe, expect, test } from 'vitest';
import { aboutAnswers, answerWords, readAnswerWords } from './files.js';
import { formulasFor } from './formula.js';
import { emptyGets, never } from './cover.js';
import { counts as bar } from './logic.js';
import { answerProblem } from './parts.js';
import { coveredWords, inWords, notesFor } from './notes.js';
import { readsAs } from './readsAs.js';
import { counts, totalOf } from './result.js';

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

describe('what formula-checker found', () => {
  test.each([
    ['MAR1', 'a date'],
    ['March 2027', 'a date'],
    ['1-Mar', 'a date'],
    ['3/4', 'a date'],
    ['10:30', 'a time'],
    ['3 PM', 'a time'],
    ['5%', 'a number'],
    ['$5', 'a number'],
    ['1,000', 'a number'],
    ['(5)', 'a number'],
    ['1 1/2', 'a number'],
    ['#N/A', 'an error'],
    ['true', 'TRUE or FALSE'],
    ['May', null],
    ['Maria 7', null],
    ['North 5', null],
    ['1.2.3', null],
    ['12h', null],
  ])('a sheet can read %s as %s', (text, kind) => {
    expect(readsAs(text)).toBe(kind);
  });
  test.each([
    ['is', 'MAR1', 'MAR1', true],
    ['not', 'MAR1', 'MAR1', true],
    ['not', '5%', '5%', true],
    ['is', '#N/A', '#N/A', false],
    ['is', '#N/A', { error: '#N/A' }, true],
    ['not', '#N/A', '#N/A', true],
    ['not', '#N/A', { error: '#N/A' }, false],
    ['is', '1234567890123456', '1234567890123457', true],
    ['is', '1234567890123456', '1234567890123556', false],
  ])('"%s %s" with %j: %s', (op, a, cell, isCounted) => {
    expect(counts(total('text', [op, a]), [cell])).toBe(isCounted);
  });
  test('a code that no sheet can read as a date is only a text', () => {
    const own = total('text', ['not', '45-67']);
    expect(counts(own, ['45-67'])).toBe(false);
    expect(words(own).join()).not.toContain('as a text still counts');
  });
  test('an error in a row of another region is no trouble', () => {
    const own = {
      ...total('date', ['not', '2027-03-04']),
    };
    own.columns = [
      ...own.columns,
      { id: 'r', name: 'Region', kind: 'text', cell: 'C2:C500' },
    ];
    own.rules = [{ ...own.rules[0], op2: 'is', a2: 'North', b2: '' }];
    const rows = [
      { cells: [{ date: 46451 }, 'South'], add: { error: '#N/A' } },
      { cells: [{ date: 46451 }, 'North'], add: 4 },
    ];
    expect(totalOf(own, rows)).toBe(4);
  });
  test('a range from bottom to top starts in the same row', () => {
    const own = { ...total('number', ['over', '5']), add: 'C2:C500' };
    own.columns = [{ ...own.columns[0], cell: 'A500:A2' }];
    expect(words(own).join()).not.toContain('start in different rows');
  });
  test('it says so', () => {
    const said = (op, a) => words(total('text', [op, a])).join(' ');
    expect(said('is', 'MAR1')).toContain('"MAR1" can also count a date');
    expect(said('not', 'MAR1')).toContain('MAR1 as a text still counts');
    expect(said('is', '#N/A')).toContain('counts the cells with that error');
    expect(said('not', '#N/A')).toContain('only leaves out cells with that');
    expect(words(total('number', ['not', '90']))).toContain(
      'A cell with 90 as a text counts too.',
    );
  });
  test('SUM takes an error in a row that is left out', () => {
    const own = total('date', ['not', '2027-03-04']);
    const rows = [
      { cells: [{ date: 46450 }], add: { error: '#N/A' } },
      { cells: [{ date: 46451 }], add: 4 },
    ];
    expect(totalOf(own, rows)).toEqual({ error: '#N/A' });
    expect(words(own).join()).toContain(
      'shows as the answer, also on a day that is left out',
    );
  });
  const count = (condition, cell, kind = 'text') =>
    total(kind, condition, {
      total: 'count',
      columns: [column('Region', kind, cell)],
    });
  test('A:A has a heading and empty cells too', () => {
    expect(words(count(['filled'], 'A:A')).join()).toContain('the heading can');
    expect(words(count(['not', 'North'], 'A:A')).join()).toContain(
      'the heading and the empty cells',
    );
    expect(words(count(['any'], 'A:A')).join()).toContain('the empty cells');
    expect(words(count(['is', 'North'], 'A:A'))).toEqual([]);
    expect(formulasFor(count(['any'], 'A:A'))[0].formula).toBe('=ROWS(A:A)');
    expect(
      formulasFor(count(['not', '2027-03-04'], 'A:A', 'date'))[0].formula,
    ).toMatch(/^=ROWS\(A:A\)-COUNTIFS/);
  });
  test('ranges that start in different rows', () => {
    const own = total('number', ['over', '1'], { add: 'C3:C10' });
    expect(words(own).join()).toContain('start in different rows');
    expect(words({ ...own, add: 'C2:C9' })).toEqual([]);
  });
  test('$A$2 stays the same when it is copied', () => {
    const own = (cell) =>
      set({
        otherwise: 'x',
        otherwiseKind: 'text',
        columns: [column('Total', 'number', cell)],
        rules: [rule('a', ['over', '5'])],
      });
    expect(words(own('$A$2')).join()).toContain('every row gets the same');
    expect(words(own('$A2'))).toEqual([]);
  });
  test('a text gets an answer for its own reason', () => {
    const own = set({
      rules: [rule('No', ['blank']), rule('Yes', ['filled'])],
    });
    expect(coveredWords(own)).toMatch(/A text gets "Yes"\.$/);
  });
  test('with two columns, an empty cell can get the answer', () => {
    const own = set({
      columns: [
        column('Price', 'number', 'A2'),
        column('Region', 'text', 'B2'),
      ],
      rules: [rule('a', ['under', '10'], ['is', 'X'])],
    });
    expect(emptyGets(own).words).toContain('so it can get "a"');
  });
});

describe('what ui-designer found', () => {
  test('the bar counts what the page lists', () => {
    const own = set({
      rules: [rule('a', ['under', '5']), rule('b', ['under', ''])],
    });
    expect(bar(own)[1].count).toBe(2);
    expect(bar(set({ rules: [rule('b', ['under', ''])] }))[1].count).toBe(0);
  });
  test('a condition that is left from numbers keeps its words', () => {
    const about = { column: { kind: 'text' }, op: 'over', a: '100', b: '' };
    expect(inWords(about)).toBe('over 100');
  });
  test('a rule that nothing fits says why', () => {
    const own = set({ rules: [rule('a', ['between', '10', '5'])] });
    expect(never(own)[0].words).toBe(
      'Rule 1 never fits, because 10 is more than 5.',
    );
  });
});

describe('an answer that somebody wants to calculate', () => {
  const answered = (answer, answerKind = 'text') =>
    answerProblem(answer, answerKind);
  test.each(['B2*5%', '=B2*0.05', '0.05 * B2', '=B2*5%', '$B$2*2'])(
    '%s is refused, with what to do',
    (answer) => {
      expect(answered(answer)).toBe(
        `"${answer}" is a calculation, and an answer here is a number, a text or a cell. Give the rate, such as 0.05, and multiply by the cell in front of the finished formula.`,
      );
    },
  );
  test('a text that may be meant has a note, and not a refusal', () => {
    const own = set({ rules: [rule('2 * A4', ['is', '1'])] });
    expect(words(own).join()).toContain('"2 * A4" comes out as these words');
  });
  test.each([
    '2 * A4',
    'A1*',
    'Q1*',
    'Q1/2027',
    'Q1-Q2',
    'B2',
    '=1+1',
    '5% off',
    'A*',
  ])('%s stays a text', (answer) => {
    expect(answered(answer)).toBeNull();
  });
  test('5% as a number says how to write it', () => {
    expect(answered('5%', 'number')).toBe(
      'Write 5% as 0.05, or choose "a text".',
    );
    expect(answered('5%')).toBeNull();
  });
});

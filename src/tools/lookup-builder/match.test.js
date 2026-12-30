import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { sheet, withFound, withTable } from './logic.js';
import { questions, resultCells, suggested, toShow, workOut } from './match.js';

// What findKind and matchKind are for dates that are real dates in the sheet.
// "Data" in the spec has no word for it: see the notes.
const REAL_DATE = 'date';
const NUMBERS = { findKind: 'number', matchKind: 'number' };
const TEXTS = { findKind: 'text', matchKind: 'text' };
const DATES = { findKind: REAL_DATE, matchKind: REAL_DATE };
const HARD_SPACE = '\u00a0';

// values: those to find. second: rows of [ID, what comes back, ...].
function build(values, second, parts = {}) {
  const { headings = ['ID', 'Price'], bring = ['Price'], ...choices } = parts;
  const tables = {
    first: { columns: ['ID'], rows: values.map((value) => [value]) },
    second: { columns: headings, rows: second },
  };
  const pasted = withTable(
    withTable(
      createItem(sheet, 'l1', '2027-05-20T09:00:00.000Z'),
      'first',
      tables.first,
    ),
    'second',
    tables.second,
  );
  const item = withFound(
    {
      ...pasted,
      find: 'ID',
      match: 'ID',
      ...choices,
      columns: pasted.columns.map((column) => ({
        ...column,
        bring:
          column.table === 'second' && bring.includes(column.name)
            ? 'yes'
            : 'no',
      })),
    },
    tables,
  );
  return { item, tables };
}
const work = (...given) => {
  const { item, tables } = build(...given);
  return workOut(item, tables);
};
// The second table with only what to look in. "b1" comes back from its first row.
const list = (...ids) => ids.map((id, index) => [id, `b${index + 1}`]);
const statesOf = ({ rows }) => rows.map(({ state }) => state);
const backOf = ({ rows }) =>
  rows.map(({ state, back }) => (state === 'found' ? back[0] : null));
const idsOf = ({ findings }) => findings.map(({ id }) => id);
const wordsOf = ({ findings }, id) =>
  findings
    .filter((one) => one.id === id)
    .map(({ words }) => words)
    .join('\n');
const asked = (...given) => {
  const { item, tables } = build(...given);
  return questions(item, tables);
};

describe('AC-9: a heading that is in both tables', () => {
  test('is suggested, and not chosen', () => {
    const start = createItem(sheet, 'l1', '2027-05-20T09:00:00.000Z');
    const one = withTable(start, 'first', {
      columns: ['Order', 'ID', 'Name'],
      rows: [['1', '2', '3']],
    });
    const two = withTable(one, 'second', {
      columns: ['Name', 'Price', 'ID'],
      rows: [['1', '2', '3']],
    });
    const found = suggested(two);
    expect(found).toHaveLength(2);
    expect(found).toContainEqual({ first: 'ID', second: 'ID' });
    expect(found).toContainEqual({ first: 'Name', second: 'Name' });
    expect(two).toMatchObject({ find: '', match: '' });
  });

  test('nothing is suggested without one', () => {
    const start = createItem(sheet, 'l1', '2027-05-20T09:00:00.000Z');
    expect(suggested(start)).toEqual([]);
    const one = withTable(start, 'first', { columns: ['Nr'], rows: [['1']] });
    expect(suggested(one)).toEqual([]);
    const two = withTable(one, 'second', { columns: ['ID'], rows: [['1']] });
    expect(suggested(two)).toEqual([]);
  });
});

describe('AC-15: what the tool asks', () => {
  test('a number or text, once for each column', () => {
    const all = asked(['1', '2'], list('1', '2'));
    expect(all.map(({ table, kind }) => `${table} ${kind}`).toSorted()).toEqual(
      ['first number', 'second number'],
    );
    for (const { words } of all) {
      expect(words).toContain('Is it a number or text in your sheet?');
    }
  });

  const firstKinds = (values) =>
    asked(values, list('P-01'))
      .filter(({ table }) => table === 'first')
      .map(({ kind }) => kind);

  test.each([
    ['whole numbers', ['1', '20']],
    ['one value', ['7']],
    ['0', ['0']],
    ['less than zero', ['-5', '3']],
    ['decimals', ['4.50', '0.5']],
    ['thousands signs', ['1,000', '12,345,678']],
    ['percent', ['5%', '12.5%']],
    ['a zero in front', ['00123', '456']],
    ['an empty cell between them', ['1', '', '2']],
  ])('it asks about %s', (_, values) => {
    expect(firstKinds(values)).toEqual(['number']);
  });

  test.each([
    ['letters', ['P-01', 'P-02']],
    ['a letter in every number', ['1a', '2b']],
    ['one value with a letter', ['1', '2', 'x3']],
    ['only empty cells', ['', '']],
  ])('it asks nothing about %s', (_, values) => {
    expect(firstKinds(values)).toEqual([]);
  });

  test('nothing is asked before the columns to match are chosen', () => {
    expect(asked(['1'], list('1'), { find: '', match: '' })).toEqual([]);
  });

  test('real dates or not', () => {
    const all = asked(['2027-03-04', '2027-12-31'], list('4 March 2027'));
    const dates = all.filter(({ kind }) => kind === 'date');
    expect(dates.map(({ table }) => table).toSorted()).toEqual([
      'first',
      'second',
    ]);
    for (const { words } of dates) {
      expect(words).toContain('Are these real dates in your sheet?');
    }
    expect(all.some(({ kind }) => kind === 'number')).toBe(false);
  });

  test('29 February is a date in 2028, and not in 2027', () => {
    expect(firstKinds(['2028-02-29'])).toContain('date');
    expect(firstKinds(['2027-02-29'])).not.toContain('date');
  });

  test('one value that is no date, and it is not a column of dates', () => {
    expect(firstKinds(['2027-03-04', 'later'])).toEqual([]);
  });

  const orderFor = (values, findKind) =>
    asked(values, list('P-01'), { findKind }).some(
      ({ table, kind }) => table === 'first' && kind === 'order',
    );

  test.each([
    ['real dates that can be read both ways', ['03/04/2027'], REAL_DATE, true],
    ['the year first', ['2027-03-04'], REAL_DATE, false],
    ['the month as a word', ['4 March 2027'], REAL_DATE, false],
    ['a day above 12', ['25/12/2027'], REAL_DATE, false],
    ['the same day and month', ['04/04/2027'], REAL_DATE, false],
    ['dates that are text', ['03/04/2027'], 'text', false],
  ])('which comes first, for %s: %s', (_, values, findKind, isAsked) => {
    expect(orderFor(values, findKind)).toBe(isAsked);
  });
});

describe('R10: an exact match', () => {
  test('AC-10: each row says what comes back, in the order of the first table', () => {
    const { rows } = work(
      ['P-02', 'P-09', 'P-01', 'P-02'],
      [
        ['P-01', '4.50'],
        ['P-02', '7'],
      ],
    );
    expect(rows).toHaveLength(4);
    expect(rows.map(({ value }) => value)).toEqual([
      'P-02',
      'P-09',
      'P-01',
      'P-02',
    ]);
    expect(rows[0]).toMatchObject({ state: 'found', times: 1, back: ['7'] });
    expect(rows[1]).toMatchObject({ state: 'none', times: 0 });
    expect(rows[2]).toMatchObject({ state: 'found', times: 1, back: ['4.50'] });
    expect(rows[3]).toMatchObject({ state: 'found', times: 1, back: ['7'] });
  });

  test('several columns come back in the order of the table', () => {
    const { rows } = work(['P-01'], [['Red', 'P-01', '4.50', 'Umbra']], {
      headings: ['Color', 'ID', 'Price', 'Supplier'],
      bring: ['Supplier', 'Color'],
    });
    expect(rows[0].back).toEqual(['Red', 'Umbra']);
  });

  test('AC-12: the first one from the top counts', () => {
    const result = work(['P-04'], list('P-01', 'P-04', 'P-04', 'P-04'));
    expect(result.rows[0]).toMatchObject({
      state: 'found',
      times: 3,
      back: ['b2'],
    });
  });

  // [name, to find, in the second table, choices, whether it matches]
  test.each([
    ['AC-18: small and capital letters', 'ab1', 'AB1', {}, true],
    ['small and capital letters with an accent', 'café', 'CAFÉ', {}, true],
    ['an accent and none', 'cafe', 'café', {}, false],
    ['an emoji', 'a🙂', 'A🙂', {}, true],
    ['a part of a text', 'AB', 'AB1', {}, false],
    ['a space at the end', 'AB1', 'AB1 ', {}, false],
    ['the same space at the end', 'AB1 ', 'ab1 ', {}, true],
    ['a space in front', ' AB1', 'AB1', {}, false],
    ['a hidden space', `AB${HARD_SPACE}1`, 'AB 1', {}, false],
    ['two spaces and one', 'AB  1', 'AB 1', {}, false],
    ['a thousands sign, as numbers', '1,000', '1000', NUMBERS, true],
    ['a thousands sign, as texts', '1,000', '1000', TEXTS, false],
    ['percent, as numbers', '5%', '0.05', NUMBERS, true],
    ['percent with a decimal, as numbers', '1.1%', '0.011', NUMBERS, true],
    ['percent, as texts', '5%', '0.05', TEXTS, false],
    ['percent and the number in front of it', '5%', '5', NUMBERS, false],
    ['a zero at the end, as numbers', '4.50', '4.5', NUMBERS, true],
    ['a zero at the end, as texts', '4.50', '4.5', TEXTS, false],
    ['zeros in front, as numbers', '00123', '123', NUMBERS, true],
    ['zeros in front, as texts', '00123', '123', TEXTS, false],
    ['the same zeros in front, as texts', '00123', '00123', TEXTS, true],
    ['a minus', '-5', '5', NUMBERS, false],
    ['zero', '0', '0.00', NUMBERS, true],
    [
      'a number and a text',
      '123',
      '123',
      { findKind: 'number', matchKind: 'text' },
      false,
    ],
    [
      'a text and a number',
      '123',
      '123',
      { findKind: 'text', matchKind: 'number' },
      false,
    ],
    [
      'AC-18: real dates in two ways',
      '2027-03-04',
      '4 March 2027',
      DATES,
      true,
    ],
    ['29 February', '2028-02-29', 'Feb 29, 2028', DATES, true],
    ['real dates, a day apart', '2027-03-04', '5 March 2027', DATES, false],
    ['dates as texts in two ways', '2027-03-04', '4 March 2027', TEXTS, false],
    ['dates as the same texts', '4 March 2027', '4 march 2027', TEXTS, true],
    [
      'a real date and the same as text',
      '2027-03-04',
      '2027-03-04',
      { findKind: REAL_DATE, matchKind: 'text' },
      false,
    ],
    ['* is only a sign', 'A*', 'AB1', {}, false],
    ['? is only a sign', 'A?', 'AB', {}, false],
    ['a sign is found as it is', 'A*?~', 'a*?~', {}, true],
    ['signs of a pattern', 'A.1', 'AB1', {}, false],
  ])('%s: %j and %j', (_, value, other, choices, isFound) => {
    const { rows } = work([value], list(other), choices);
    expect(rows[0].state).toBe(isFound ? 'found' : 'none');
    expect(rows[0].times).toBe(isFound ? 1 : 0);
  });

  test('a sign does not find the first value that fits', () => {
    expect(backOf(work(['A*'], list('AB1', 'A*')))).toEqual(['b2']);
  });

  test('numbers that are the same count together', () => {
    const { rows } = work(['1000'], list('1,000', '1000.0', '100'), NUMBERS);
    expect(rows[0]).toMatchObject({ times: 2, back: ['b1'] });
  });

  test('words that every object has are not found by themselves', () => {
    expect(statesOf(work(['constructor', '__proto__'], list('P-01')))).toEqual([
      'none',
      'none',
    ]);
  });

  test('an empty value is not looked up, also when the list has one', () => {
    const { rows } = work(['', 'P-01'], list('', 'P-01'));
    expect(rows.map(({ state }) => state)).toEqual(['nothing', 'found']);
  });

  test('AC-18: an empty cell comes back as empty', () => {
    const { rows } = work(['P-01'], [['P-01', '']]);
    expect(rows[0]).toMatchObject({ state: 'found', times: 1, back: [''] });
  });

  test.each([
    ['no first table', {}, { first: null }],
    ['no second table', {}, { second: null }],
    ['no column in the first', { find: '' }, {}],
    ['no column in the second', { match: '' }, {}],
    ['nothing to bring back', { bring: [] }, {}],
  ])('there is no result with %s', (_, choices, without) => {
    const { item, tables } = build(['P-01'], list('P-01'), choices);
    expect(workOut(item, { ...tables, ...without })).toBeNull();
  });

  test('AC-19: 1,000 and 5,000 rows within a second', () => {
    const numbered = (start, count) =>
      Array.from({ length: count }, (_, index) => `${start}-${index}`);
    const values = [...numbered('P', 500), ...numbered('Q', 500)];
    const { item, tables } = build(values, list(...numbered('P', 5000)));
    const start = performance.now();
    const result = workOut(item, tables);
    withFound(item, tables);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(statesOf(result).filter((state) => state === 'none')).toHaveLength(
      500,
    );
  });
});

describe('AC-16: steps that go up', () => {
  const STEPS = { mode: 'steps', ...NUMBERS };
  const BANDS = list('0', '5,000', '10,000');

  test.each([
    ['0', 'b1'],
    ['4999.99', 'b1'],
    ['5000', 'b2'],
    ['5,000.01', 'b2'],
    ['9,999', 'b2'],
    ['10000', 'b3'],
    ['999,999,999', 'b3'],
  ])('%s gets the largest step that is not above it', (value, back) => {
    const result = work([value], BANDS, STEPS);
    expect(backOf(result)).toEqual([back]);
    expect(result.findings).toEqual([]);
  });

  test('below the first step nothing comes back', () => {
    const result = work(['-1', '0'], BANDS, STEPS);
    expect(statesOf(result)).toEqual(['none', 'found']);
  });

  test('an empty value is not looked up', () => {
    expect(statesOf(work(['', '7'], BANDS, STEPS))).toEqual([
      'nothing',
      'found',
    ]);
  });

  test.each([
    ['minus and percent', ['-10', '-5%', '0', '5%', '0.1'], '0.07', 'b4'],
    ['numbers, not texts', ['9', '80', '700'], '100', 'b2'],
  ])('steps are compared as numbers: %s', (_, steps, value, back) => {
    const result = work([value], list(...steps), STEPS);
    expect(idsOf(result)).not.toContain('order');
    expect(backOf(result)).toEqual([back]);
  });

  test('real dates can be steps', () => {
    const result = work(
      ['2027-03-31', '1 April 2027'],
      list('2027-01-01', '2027-04-01'),
      { mode: 'steps', ...DATES },
    );
    expect(backOf(result)).toEqual(['b1', 'b2']);
  });
});

describe('AC-11: no match', () => {
  test('the values are named', () => {
    const result = work(['P-17', 'P-01', 'P-20', 'P-31'], list('P-01'));
    const found = result.findings.find(({ id }) => id === 'noMatch');
    expect(found).toMatchObject({
      words: '3 values have no match: P-17, P-20 and P-31.',
      needsReason: true,
      values: ['P-17', 'P-20', 'P-31'],
    });
  });

  const many = (count) =>
    Array.from({ length: count }, (_, index) => `P-${index + 11}`);

  test('five are named', () => {
    const words = wordsOf(work(many(5), list('P-01')), 'noMatch');
    for (const value of many(5)) expect(words).toContain(value);
    expect(words).not.toContain('more');
  });

  test.each([
    [6, 'and 1 more'],
    [17, 'and 12 more'],
  ])('of %i, five are named', (count, more) => {
    const words = wordsOf(work(many(count), list('P-01')), 'noMatch');
    for (const value of many(5)) expect(words).toContain(value);
    expect(words).not.toContain('P-16');
    expect(words).toContain(more);
    expect(words).toContain(`${count} values have no match`);
  });

  test.each([
    ['every value is there', ['P-01', 'p-02'], ['P-01', 'P-02'], {}],
    ['an empty value', ['P-01', ''], ['P-01'], {}],
    ['a value that only the list has', ['P-01'], ['P-01', 'P-09'], {}],
    ['steps', ['-1', '5'], ['0'], { mode: 'steps', ...NUMBERS }],
  ])('not for %s', (_, values, ids, choices) => {
    expect(idsOf(work(values, list(...ids), choices))).not.toContain('noMatch');
  });

  test('nothing is found when every value has one match', () => {
    expect(work(['P-01', 'P-02'], list('P-02', 'P-01')).findings).toEqual([]);
  });
});

describe('AC-12: there twice', () => {
  test('the rows differ', () => {
    const result = work(['P-04', 'P-01'], list('P-01', 'P-04', 'p-04'));
    expect(wordsOf(result, 'twice')).toBe(
      'P-04 is there 2 times, and the rows differ. Only the first one is found.',
    );
    const found = result.findings.find(({ id }) => id === 'twice');
    expect(found).toMatchObject({ needsReason: true, values: ['P-04'] });
  });

  test('the rows say the same', () => {
    const words = wordsOf(
      work(
        ['P-04'],
        [
          ['P-04', '7'],
          ['P-04', '7'],
          ['P-04', '7'],
        ],
      ),
      'twice',
    );
    expect(words).toContain('P-04');
    expect(words).toContain('3 times');
    expect(words).toContain(
      'It makes no difference here, because they say the same.',
    );
    expect(words).not.toContain('differ.');
  });

  test.each([
    ['nobody looks for it', ['P-01'], ['P-01', 'P-04', 'P-04'], {}],
    ['it is twice in the first table', ['P-01', 'P-01'], ['P-01'], {}],
    ['one has a space', ['P-01'], ['P-01', 'P-01 '], {}],
    ['one has another zero in front', ['1'], ['1', '01'], TEXTS],
    ['only empty cells are there twice', ['', 'P-01'], ['', '', 'P-01'], {}],
    ['it is a step', ['5'], ['0', '5', '5'], { mode: 'steps', ...NUMBERS }],
  ])('not when %s', (_, values, ids, choices) => {
    expect(idsOf(work(values, list(...ids), choices))).not.toContain('twice');
  });
});

describe('AC-13: a space', () => {
  test('at the end in the second table', () => {
    const result = work(['P-09'], list('P-09 '));
    expect(statesOf(result)).toEqual(['none']);
    expect(wordsOf(result, 'space')).toBe(
      'P-09 has a space at the end in the second table. Without it, it matches.',
    );
    expect(result.findings.find(({ id }) => id === 'space').needsReason).toBe(
      true,
    );
  });

  test.each([
    ['at the end in the first table', 'P-09 ', 'P-09', 'first table'],
    ['in front in the first table', ' P-09', 'P-09', 'first table'],
    ['in front in the second table', 'P-09', '  P-09', 'second table'],
    ['a hidden one at the end', 'P-09', `P-09${HARD_SPACE}`, 'second table'],
  ])('%s', (_, value, other, where) => {
    const result = work([value], list(other));
    expect(statesOf(result)).toEqual(['none']);
    const words = wordsOf(result, 'space');
    expect(words).toContain('P-09');
    expect(words).toContain(where);
  });

  test.each([
    ['a hidden one in the middle', `Desk${HARD_SPACE}lamp`, 'Desk lamp'],
    ['one in both, on another side', ' P-09', 'P-09 '],
    ['one, and other letters', 'p-09', 'P-09 '],
  ])('%s', (_, value, other) => {
    const result = work([value], list(other));
    expect(statesOf(result)).toEqual(['none']);
    expect(idsOf(result)).toContain('space');
  });

  test.each([
    ['no value without it', ['P-08'], ['P-09 ']],
    ['a match as it is', ['P-09'], ['P-09', 'P-09 ']],
    ['the same space in both', ['P-09 '], ['P-09 ']],
    ['two common spaces in the middle', ['Desk  lamp'], ['Desk lamp']],
    ['no space in the middle', ['Desklamp'], ['Desk lamp']],
  ])('not for %s', (_, values, ids) => {
    expect(idsOf(work(values, list(...ids)))).not.toContain('space');
  });
});

describe('AC-14: number and text', () => {
  test('a number in the first and a text in the second', () => {
    const result = work(['1', '2'], list('1', '2'), {
      findKind: 'number',
      matchKind: 'text',
    });
    expect(statesOf(result)).toEqual(['none', 'none']);
    expect(wordsOf(result, 'kinds')).toBe(
      'ID is a number in the first table and text in the second, so nothing matches. Make them the same.',
    );
    expect(result.findings.find(({ id }) => id === 'kinds').needsReason).toBe(
      true,
    );
  });

  test('a text in the first and a number in the second', () => {
    const result = work(['1', '2'], list('1', '2'), {
      findKind: 'text',
      matchKind: 'number',
    });
    expect(statesOf(result)).toEqual(['none', 'none']);
    expect(wordsOf(result, 'kinds')).toMatch(
      /^ID is .*, so nothing matches\. Make them the same\.$/,
    );
  });

  test('numbers in one, and values with letters in the other', () => {
    const result = work(['1', '2'], list('P-01', 'P-02'), {
      findKind: 'number',
    });
    expect(idsOf(result)).toContain('kinds');
  });

  test('one column has both', () => {
    // 28 numbers and 12 texts are 40 values. The empty cell is no value.
    const numbers = Array.from({ length: 28 }, (_, index) => `${index + 1}`);
    const texts = Array.from({ length: 12 }, (_, index) => `x${index + 1}`);
    const result = work([...numbers, '', ...texts], list(...numbers), {
      matchKind: 'number',
    });
    expect(wordsOf(result, 'kinds')).toContain(
      "12 of the 40 values in ID are text. Those don't match a number.",
    );
    expect(statesOf(result)).toEqual([
      ...Array(28).fill('found'),
      'nothing',
      ...Array(12).fill('none'),
    ]);
  });

  test('both in the second table', () => {
    const result = work(['1', '2'], list('1', 'x2', '2'), {
      findKind: 'number',
    });
    expect(idsOf(result)).toContain('kinds');
    expect(statesOf(result)).toEqual(['found', 'found']);
  });

  test.each([
    ['numbers in both', ['1'], ['1'], NUMBERS],
    ['texts in both', ['1'], ['1'], TEXTS],
    ['letters in both', ['P-01'], ['P-01'], {}],
    [
      'letters, and numbers that are text',
      ['P-01'],
      ['1'],
      { matchKind: 'text' },
    ],
    ['numbers and an empty cell', ['1', ''], ['1', ''], NUMBERS],
    ['real dates in both', ['2027-03-04'], ['4 March 2027'], DATES],
  ])('not for %s', (_, values, ids, choices) => {
    expect(idsOf(work(values, list(...ids), choices))).not.toContain('kinds');
  });
});

describe('AC-17: steps out of order', () => {
  const orderOf = (steps, choices = NUMBERS) =>
    work(['7'], list(...steps), { mode: 'steps', ...choices });

  test('the first one is named', () => {
    const result = orderOf(['0', '10,000', '5,000', '20,000', '15,000']);
    expect(wordsOf(result, 'order')).toBe(
      'The steps have to go up. 5,000 comes after 10,000.',
    );
    expect(result.findings.find(({ id }) => id === 'order').needsReason).toBe(
      true,
    );
  });

  test.each([
    ['they go down', ['20', '10', '0'], NUMBERS],
    ['the last one is wrong', ['0', '10', '9.99'], NUMBERS],
    ['one is there twice', ['0', '5', '5', '10'], NUMBERS],
    ['one is there twice, written in two ways', ['0', '0.05', '5%'], NUMBERS],
    ['one is not a number', ['0', '5', 'more'], { findKind: 'number' }],
    [
      'they are text',
      ['0', '5', '10'],
      { findKind: 'number', matchKind: 'text' },
    ],
  ])('when %s', (_, steps, choices) => {
    expect(idsOf(orderOf(steps, choices))).toContain('order');
  });

  test.each([
    ['they go up', ['0', '999', '1,000', '10,000'], { mode: 'steps' }],
    ['there is one', ['0'], { mode: 'steps' }],
    ['they start below zero', ['-10', '-5', '0'], { mode: 'steps' }],
    ['the match is exact', ['10', '7', '0'], { mode: 'exact' }],
  ])('not when %s', (_, steps, { mode }) => {
    const result = work(['7'], list(...steps), { ...NUMBERS, mode });
    expect(idsOf(result)).not.toContain('order');
  });
});

describe('R11: below the first step', () => {
  const STEPS = { mode: 'steps', ...NUMBERS };

  test.each([
    ['', '2 values are below the first step, so they give #N/A.'],
    ['not found', '2 values are below the first step, so they show that text.'],
  ])('with %j for nothing found', (none, words) => {
    const result = work(['99', '-5', '100', '101'], list('100', '200'), {
      ...STEPS,
      none,
    });
    expect(wordsOf(result, 'below')).toBe(words);
    expect(statesOf(result)).toEqual(['none', 'none', 'found', 'found']);
  });

  test.each([
    ['exactly on the first step', ['100'], STEPS],
    ['above the last step', ['900'], STEPS],
    ['an empty value', ['100', ''], STEPS],
    ['an exact match', ['99'], NUMBERS],
  ])('not for %s', (_, values, choices) => {
    const result = work(values, list('100', '200'), choices);
    expect(idsOf(result)).not.toContain('below');
  });
});

describe('R11: a sign with a meaning', () => {
  test('AC-11: the words for A*', () => {
    const result = work(['A*'], list('A*'));
    expect(wordsOf(result, 'sign')).toBe(
      'A* finds the first value that starts with A in VLOOKUP and MATCH. XLOOKUP looks for the sign itself. In the other two, ~ in front of a sign means the sign itself, so use XLOOKUP or write ~*.',
    );
  });

  test.each(['A*', '*', 'Is it?', 'a~b'])('%s', (value) => {
    const words = wordsOf(work([value], list('P-01')), 'sign');
    expect(words).toContain(value);
    expect(words).toContain('XLOOKUP looks for the sign itself.');
  });

  test.each([
    ['it is only in the second table', ['P-01'], ['P-01', 'A*'], {}],
    ['the lookup is for Google Sheets', ['A*'], ['A*'], { program: 'sheets' }],
    ['there are other signs', ['A.+#%_-'], ['A.+#%_-'], {}],
    ['there are steps', ['5'], ['0'], { mode: 'steps', ...NUMBERS }],
  ])('not when %s', (_, values, ids, choices) => {
    expect(idsOf(work(values, list(...ids), choices))).not.toContain('sign');
  });
});

describe('AC-21: to the left', () => {
  const headings = ['Price', 'ID', 'Name'];
  const rows = [['4.50', 'P-01', 'Lamp']];

  test('it is a line, and needs no reason', () => {
    const result = work(['P-01'], rows, { headings, bring: ['Price'] });
    expect(result.findings).toHaveLength(1);
    expect(result.findings[0]).toMatchObject({
      id: 'left',
      words: "VLOOKUP can't look to the left, so it isn't offered.",
      needsReason: false,
    });
    expect(result.rows[0].back).toEqual(['4.50']);
  });

  test('one of two is enough', () => {
    const result = work(['P-01'], rows, { headings, bring: ['Price', 'Name'] });
    expect(idsOf(result)).toEqual(['left']);
  });

  test('not for a column to the right', () => {
    expect(
      work(['P-01'], rows, { headings, bring: ['Name'] }).findings,
    ).toEqual([]);
  });
});

describe('R11: too long', () => {
  const WORDS =
    "In Excel, VLOOKUP and MATCH give #VALUE! for it, and IFNA doesn't hide that. XLOOKUP can do it.";

  test('256 characters', () => {
    const value = 'a'.repeat(256);
    const result = work([value], list(value));
    expect(wordsOf(result, 'long')).toContain(WORDS);
    expect(statesOf(result)).toEqual(['found']);
  });

  test.each([
    ['255 characters', ['a'.repeat(255)], ['a'.repeat(255)]],
    ['a long one in the second table', ['P-01'], ['P-01', 'a'.repeat(256)]],
  ])('not for %s', (_, values, ids) => {
    expect(idsOf(work(values, list(...ids)))).not.toContain('long');
  });
});

describe('R10: the result', () => {
  const result = () =>
    work(
      ['P-01', 'P-09', 'P-02', 'P-04'],
      list('P-01', 'P-02', 'P-04', 'P-04'),
    );

  test('AC-10: rows with something to look at come first', () => {
    const { rows } = result();
    const before = structuredClone(rows);
    const shown = toShow(rows);
    expect(shown).toHaveLength(4);
    const values = shown.map(({ value }) => value);
    expect(values.slice(0, 2).toSorted()).toEqual(['P-04', 'P-09']);
    expect(values.slice(2).toSorted()).toEqual(['P-01', 'P-02']);
    for (const row of rows) expect(shown).toContainEqual(row);
    expect(rows).toEqual(before);
    expect(toShow([])).toEqual([]);
  });

  test('"Copy the results" keeps the order of the first table', () => {
    const { rows } = work(
      ['P-02', 'P-03', 'P-01'],
      [
        ['P-01', 'Lamp', 'Red'],
        ['P-02', 'Chair', 'Blue'],
        ['P-03', 'Desk', 'Gray'],
      ],
      { headings: ['ID', 'Name', 'Color'], bring: ['Name', 'Color'] },
    );
    const lines = resultCells(rows).trimEnd().split('\n');
    // Only what comes back is checked: the spec doesn't say if the value is there too.
    expect(lines.map((line) => line.split('\t').slice(-2))).toEqual([
      ['Chair', 'Blue'],
      ['Desk', 'Gray'],
      ['Lamp', 'Red'],
    ]);
  });

  // A price has to stay a number in the sheet, and a code the text that it is.
  test('a number and a date paste as they are, and a code stays a text', () => {
    const row = (nr, ...back) => ({ nr, back });
    expect(
      resultCells([
        row(0, '1.50', '-5%'),
        row(1, '$1,250.00', '2027-03-04'),
        row(2, '007', 'DEC-1'),
        row(3, '1234567890123456', '=SUM(A1)'),
        row(4, '#N/A', ''),
      ]),
    ).toBe(
      "1.50\t-5%\n$1,250.00\t2027-03-04\n'007\t'DEC-1\n'1234567890123456\t'=SUM(A1)\n#N/A\t",
    );
  });

  test('also when the rows are given in the order of the page', () => {
    const { rows } = result();
    expect(resultCells(toShow(rows))).toBe(resultCells(rows));
  });
});

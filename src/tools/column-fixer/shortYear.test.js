// A short date such as 27-03-14 can have its year in front (R8), by AC-61 to AC-64.
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { cleanColumn } from './clean.js';
import {
  cleaned,
  coveredIn,
  formulaOf,
  openQuestion,
  sheet,
  withAnswer,
  withPaste,
} from './logic.js';
import { bothOrders, findsFor, howRead, questionFor } from './words.js';

const clean = (values, answers = {}) =>
  cleanColumn(values, {
    kind: 'date',
    order: '',
    mark: '',
    years: '',
    serial: '',
    ...answers,
  });
const becomes = (values, answers) =>
  clean(values, answers).rows.map((row) => row.becomes);
// The century is not what these are about, so it has its answer.
const in2000s = (values, order = '') =>
  becomes(values, { order, years: '2000' });
const NEW = createItem(sheet, 'c1', '2027-05-20T09:00:00.000Z');
const answer = (item, answers, values) =>
  Object.entries(answers).reduce(
    (own, [id, said]) => withAnswer(own, id, said, values),
    item,
  );
const pasted = (values, answers = {}) =>
  answer(withPaste(NEW, values), answers, values);
const linesOf = (values, answers) =>
  findsFor(clean(values, answers)).map(({ words }) => words);
const answersFor = (values, answers) =>
  questionFor('order', clean(values, answers).rows).answers.map(([id]) => id);
const refreshed = (item) => JSON.parse(JSON.stringify(item));

const TWO = ['27-03-14', '26-01-02'];

describe('AC-61: only dates that can have the year in front', () => {
  test('nothing is clean before the answer, and it asks once', () => {
    const found = clean(TWO);
    expect(found).toMatchObject({
      order: '',
      orderProof: null,
      isMixed: false,
      counts: { values: 2, clean: 0, left: 2 },
    });
    expect(found.asks[0]).toBe('order');
    expect(found.asks.filter((id) => id === 'order')).toHaveLength(1);
    expect(becomes(TWO)).toEqual(['', '']);
  });
  test('the status asks which comes first, and there is no formula', () => {
    const item = pasted(TWO);
    expect(sheet.status(item)).toBe('Say which comes first');
    expect(openQuestion(item)).toBe('order');
    expect(formulaOf(item)).toBe('');
    expect(coveredIn(item)).toBe(0);
  });
  test.each([
    ['', ''],
    ['', '1900'],
    ['', '2000'],
    ['ymd', ''],
    ['dmy', ''],
  ])('with the order "%s" and the century "%s", none is clean', (...said) => {
    const [order, years] = said;
    expect(becomes(TWO, { order, years })).toEqual(['', '']);
  });
  test.each([
    ['ymd', ['2027-03-14', '2026-01-02']],
    ['dmy', ['2014-03-27', '2002-01-26']],
  ])('the answer %s changes both', (order, expected) => {
    // All years are up to 29, so both centuries give the same.
    for (const years of ['1900', '2000']) {
      const found = clean(TWO, { order, years });
      expect(found).toMatchObject({ order, orderProof: null, asks: [] });
      expect(found.counts).toEqual({ values: 2, clean: 2, left: 0 });
      expect(found.rows.map((row) => row.becomes)).toEqual(expected);
    }
  });
  test('the answer is saved, and then the century is asked', () => {
    const item = pasted(TWO, { order: 'ymd' });
    expect(item).toMatchObject({ order: 'ymd', orderFrom: 'answer' });
    expect(openQuestion(item)).toBe('years');
    expect(sheet.status(item)).toBe('Say which century');
    const done = withAnswer(item, 'years', '2000', TWO);
    expect(openQuestion(done)).toBeFalsy();
    expect(sheet.status(done)).toBe('Ready');
    expect(cleaned(done, TWO).rows.map((row) => row.becomes)).toEqual([
      '2027-03-14',
      '2026-01-02',
    ]);
  });
  test('the answer can be changed', () => {
    const item = pasted(TWO, { order: 'ymd', years: '2000' });
    const other = withAnswer(item, 'order', 'dmy', TWO);
    expect(cleaned(other, TWO).rows.map((row) => row.becomes)).toEqual([
      '2014-03-27',
      '2002-01-26',
    ]);
  });
  test('one value is enough to ask, and the same value twice asks once', () => {
    for (const values of [['27-03-14'], ['27-03-14', '27-03-14']]) {
      const { asks, counts } = clean(values);
      expect(asks.filter((id) => id === 'order')).toHaveLength(1);
      expect(counts.clean).toBe(0);
      expect(in2000s(values)).toEqual(values.map(() => ''));
      expect(in2000s(values, 'ymd')).toEqual(values.map(() => '2027-03-14'));
      expect(in2000s(values, 'dmy')).toEqual(values.map(() => '2014-03-27'));
    }
  });
  test('a heading and an empty line change nothing', () => {
    const values = ['Order date', '', '27-03-14'];
    expect(clean(values).asks[0]).toBe('order');
    expect(in2000s(values, 'ymd')).toEqual(['', '', '2027-03-14']);
  });
});

describe('AC-61: what is asked', () => {
  test('27-03-14 is March 14, 2027 or March 27, 2014', () => {
    const { words, answers } = questionFor('order', clean(['27-03-14']).rows);
    expect(words).toContain('27-03-14');
    expect(words).toContain('March 14, 2027');
    expect(words).toContain('March 27, 2014');
    // 27 can't be a month.
    expect(answers.map(([id]) => id)).toEqual(['ymd', 'dmy']);
  });
  test('05-03-04 can be three dates', () => {
    const answers = answersFor(['05-03-04']);
    expect(answers[0]).toBe('ymd');
    expect([...answers].sort()).toEqual(['dmy', 'mdy', 'ymd']);
  });
  test.each([
    ['ymd', '2005-03-04'],
    ['dmy', '2004-03-05'],
    ['mdy', '2004-05-03'],
  ])('with %s, 05-03-04 is %s', (order, expected) => {
    expect(in2000s(['05-03-04'], order)).toEqual([expected]);
  });
  test.each([
    [['05-03-04', '27-03-14']],
    [['27-03-14', '05-03-04']],
    [['05-03-04', '06-07-08', '13-01-02']],
  ])('in %j a value rules out the month', (values) => {
    expect(answersFor(values)).toEqual(['ymd', 'dmy']);
  });
  test('12 can be a month, and 13 can not', () => {
    expect(answersFor(['12-03-04'])).toContain('mdy');
    expect(answersFor(['13-03-04'])).not.toContain('mdy');
  });
  test('an answer that a value rules out makes nothing clean', () => {
    const found = clean(['27-03-14', '05-03-04'], {
      order: 'mdy',
      years: '2000',
    });
    expect(found.rows.map((row) => row.becomes)).toEqual(['', '']);
    expect(found.asks).toContain('order');
  });
});

describe('AC-62: a value proves that the year comes first', () => {
  const VALUES = ['27-03-14', '26-01-02', '85-03-14'];
  test('85-03-14 on line 3 is named', () => {
    const found = clean(VALUES, { years: '1900' });
    expect(found).toMatchObject({
      order: 'ymd',
      orderProof: { line: 3, value: '85-03-14' },
      isMixed: false,
      asks: [],
      counts: { values: 3, clean: 3, left: 0 },
    });
    expect(found.rows.map((row) => row.becomes)).toEqual([
      '2027-03-14',
      '2026-01-02',
      '1985-03-14',
    ]);
    const item = pasted(VALUES, { years: '1900' });
    const read = howRead(item, cleaned(item, VALUES), 0, false);
    expect(read).toMatchObject({ line: 3, value: '85-03-14' });
    expect(read.words).toContain('proves that the year comes first');
  });
  test('the first proof is named, and lines without a value count', () => {
    const values = ['Day', '', '27-03-14', '85-03-14', '86-03-14'];
    expect(clean(values).orderProof).toEqual({ line: 4, value: '85-03-14' });
  });
  test('it is saved as a proof, and only the century is asked', () => {
    const item = pasted(VALUES);
    expect(item).toMatchObject({ order: 'ymd', orderFrom: 'proof' });
    expect(openQuestion(item)).toBe('years');
    expect(clean(VALUES).asks).toEqual(['years']);
    expect(clean(VALUES).counts.clean).toBe(0);
  });
  test.each(['dmy', 'mdy'])('it wins over the answer %s', (order) => {
    expect(clean(VALUES, { order }).order).toBe('ymd');
    expect(in2000s(VALUES, order)).toEqual([
      '2027-03-14',
      '2026-01-02',
      '2085-03-14',
    ]);
  });
  // The other way around each of these has a day that doesn't exist.
  test.each([
    ['31-02-10', '2031-02-10', 'February has no day 31'],
    ['31-04-10', '2031-04-10', 'April has no day 31'],
    ['32-01-10', '2032-01-10', 'no month has a day 32'],
    ['00-03-14', '2000-03-14', 'there is no day 0'],
    ['29-02-27', '2029-02-27', '2027 has no February 29'],
    ['00-02-29', '2000-02-29', 'there is no day 0, and 2000 has February 29'],
  ])('%s can only be %s, because %s', (value, expected) => {
    const values = [value, '27-03-14'];
    expect(clean(values)).toMatchObject({
      order: 'ymd',
      orderProof: { line: 1, value },
    });
    expect(in2000s(values)).toEqual([expected, '2027-03-14']);
    expect(in2000s([value])).toEqual([expected]);
  });
  test.each([
    ['31-01-10', '2031-01-10', '2010-01-31'],
    ['28-02-29', '2028-02-29', '2029-02-28'],
    ['29-02-28', '2029-02-28', '2028-02-29'],
    ['30-04-10', '2030-04-10', '2010-04-30'],
  ])('%s is %s or %s, so it proves nothing', (value, first, last) => {
    expect(clean([value])).toMatchObject({ order: '', orderProof: null });
    expect(in2000s([value])).toEqual(['']);
    expect(in2000s([value], 'ymd')).toEqual([first]);
    expect(in2000s([value], 'dmy')).toEqual([last]);
  });
});

describe('AC-62: one that can not start with its year puts it last', () => {
  test.each([[['14-3-27', '27-03-14']], [['27-03-14', '14-3-27']]])(
    'nothing is asked about the order of %j',
    (values) => {
      expect(clean(values)).toMatchObject({ order: 'dmy', asks: ['years'] });
      const expected = { '14-3-27': '2027-03-14', '27-03-14': '2014-03-27' };
      expect(in2000s(values)).toEqual(values.map((value) => expected[value]));
    },
  );
  // 27-03-14 is then March 27, 2014.
  test.each([
    ['14/3/27', '2027-03-14', 'a slash'],
    ['14.03.27', '2027-03-14', 'periods'],
    ['14 03 27', '2027-03-14', 'spaces'],
    ['3-4-27', '2027-04-03', 'one digit for the day and the month'],
    ['27-3-14', '2014-03-27', 'one digit for the month'],
    ['14-03-00', '2000-03-14', 'no day 0'],
    ['28-02-31', '2031-02-28', 'no February 31'],
    ['27-02-29', '2029-02-27', 'no February 29 in 2027'],
  ])('%s beside it is %s: %s', (value, expected) => {
    expect(in2000s([value, '27-03-14'])).toEqual([expected, '2014-03-27']);
    expect(clean([value, '27-03-14']).asks).toEqual(['years']);
  });
  test('27-13-10 is no date in any order, so it proves nothing', () => {
    const found = clean(['27-13-10', '27-03-14'], { years: '2000' });
    expect(found.asks).toEqual(['order']);
    expect(found.rows.map((row) => [row.becomes, row.reason])).toEqual([
      ['', 'not-real'],
      ['', 'unclear'],
    ]);
  });
  test('04-27-03 proves that the month comes first', () => {
    // 05-03-04 is then May 3, 2004.
    expect(in2000s(['04-27-03', '05-03-04'])).toEqual([
      '2003-04-27',
      '2004-05-03',
    ]);
  });
  test('without proof, the year is not one of the answers', () => {
    const values = ['3-4-27', '05-03-04'];
    expect(clean(values).asks).toContain('order');
    expect([...answersFor(values)].sort()).toEqual(['dmy', 'mdy']);
    expect(in2000s(values)).toEqual(['', '']);
    expect(in2000s(values, 'dmy')).toEqual(['2027-04-03', '2004-03-05']);
    expect(in2000s(values, 'mdy')).toEqual(['2027-03-04', '2004-05-03']);
  });
  test.each(['', 'ymd', 'dmy', 'mdy'])(
    'with proof of both, 27-03-14 is unclear, also with the answer "%s"',
    (order) => {
      const values = ['14-3-27', '85-03-14', '27-03-14'];
      const { rows } = clean(values, { order, years: '2000' });
      expect(rows[2]).toMatchObject({ becomes: '', reason: 'unclear' });
      expect(['', '2027-03-14']).toContain(rows[0].becomes);
      expect(['', '2085-03-14']).toContain(rows[1].becomes);
    },
  );
});

describe('AC-63: beside dates with a year of four digits', () => {
  test.each([[['14/3/2027', '27-03-14']], [['27-03-14', '14/3/2027']]])(
    'in %j only 14/3/2027 is clean',
    (values) => {
      const found = clean(values);
      const at = values.indexOf('14/3/2027');
      expect(found.rows[at].becomes).toBe('2027-03-14');
      expect(found.rows[1 - at]).toMatchObject({
        value: '27-03-14',
        becomes: '',
        reason: 'unclear',
      });
      expect(found).toMatchObject({
        orderProof: { line: at + 1, value: '14/3/2027' },
        isMixed: false,
        asks: [],
        counts: { values: 2, clean: 1, left: 1 },
      });
    },
  );
  test('a line says to paste the short dates by themselves', () => {
    const values = ['14/3/2027', '27-03-14'];
    expect(clean(values).finds).toContain('year-open');
    const line = linesOf(values).find((words) =>
      words.includes('by themselves'),
    );
    expect(line).toContain('27-03-14');
    expect(line).toContain('the other dates');
  });
  test('the status is about what is left, as "Unclear"', () => {
    const item = pasted(['14/3/2027', '27-03-14']);
    expect(sheet.status(item)).toBe('Look at what is left');
    expect(item.reasons).toMatchObject([{ reason: 'Unclear', count: '1' }]);
    expect(sheet.status({ ...item, keep: 'Old orders' })).toBe('Ready');
  });
  test.each(['dmy', 'mdy'])('the century and %s do not help', (order) => {
    expect(in2000s(['14/3/2027', '27-03-14'], order)).toEqual([
      '2027-03-14',
      '',
    ]);
  });
  test('3/14/2027 says as little about it', () => {
    expect(in2000s(['3/14/2027', '05-03-04'])).toEqual(['2027-03-14', '']);
  });
  test('27-03-14 proves nothing about 3/4/2027, which is asked', () => {
    const values = ['27-03-14', '3/4/2027'];
    const found = clean(values);
    expect(found).toMatchObject({ order: '', orderProof: null });
    expect(found.asks).toContain('order');
    expect(in2000s(values)).toEqual(['', '']);
    const { words, answers } = questionFor('order', found.rows);
    expect(words).toContain('3/4/2027');
    expect(answers.map(([id]) => id).sort()).toEqual(['dmy', 'mdy']);
  });
  test.each([
    ['dmy', '2027-04-03'],
    ['mdy', '2027-03-04'],
  ])('the answer %s is only about 3/4/2027', (order, expected) => {
    const values = ['27-03-14', '3/4/2027'];
    const found = clean(values, { order, years: '2000' });
    expect(found.rows.map((row) => row.becomes)).toEqual(['', expected]);
    expect(found.asks).toEqual([]);
    expect(found.finds).toContain('year-open');
  });
  test('85-03-14 still proves it for the short ones', () => {
    const values = ['14/3/2027', '27-03-14', '85-03-14'];
    expect(becomes(values, { years: '1900' })).toEqual([
      '2027-03-14',
      '2027-03-14',
      '1985-03-14',
    ]);
    expect(clean(values, { years: '1900' }).finds).not.toContain('year-open');
  });
  test('85-03-14 proves nothing about 3/4/2027', () => {
    const values = ['85-03-14', '3/4/2027'];
    expect(clean(values).asks).toContain('order');
    expect(in2000s(values)[1]).toBe('');
  });
  test('with 14-3-27 the year is last in all', () => {
    const values = ['14/3/2027', '14-3-27', '27-03-14'];
    expect(in2000s(values)).toEqual(['2027-03-14', '2027-03-14', '2014-03-27']);
    expect(clean(values).finds).not.toContain('year-open');
  });
  test.each([
    ['2027-03-04', '2027-03-04'],
    ['20270304', '2027-03-04'],
    ['4 March 2027', '2027-03-04'],
  ])('%s proves nothing, so 27-03-14 is asked', (value, expected) => {
    const values = [value, '27-03-14'];
    expect(clean(values).asks[0]).toBe('order');
    expect(clean(values).finds).not.toContain('year-open');
    expect(answersFor(values)).toEqual(['ymd', 'dmy']);
    expect(in2000s(values)).toEqual([expected, '']);
    expect(in2000s(values, 'ymd')).toEqual([expected, '2027-03-14']);
    expect(in2000s(values, 'dmy')).toEqual([expected, '2014-03-27']);
  });
  test('4-Mar-27 has no month as a number, so it proves nothing', () => {
    expect(clean(['4-Mar-27', '27-03-14']).asks).toContain('order');
    expect(in2000s(['4-Mar-27', '27-03-14'])).toEqual(['2027-03-04', '']);
  });
});

describe('an answer from before, with a new paste', () => {
  const YEAR = pasted(TWO, { order: 'ymd', years: '2000' });
  const after = (item, values) => {
    const next = withPaste(item, values);
    return {
      next,
      becomes: cleaned(next, values).rows.map((row) => row.becomes),
    };
  };
  test('the year stays for other short dates', () => {
    const { next, becomes: found } = after(YEAR, ['25-12-24']);
    expect(next).toMatchObject({ order: 'ymd', orderFrom: 'answer' });
    expect(found).toEqual(['2025-12-24']);
  });
  test('the year says nothing about 3/4/2027, so that is asked', () => {
    const { next, becomes: found } = after(YEAR, ['3/4/2027', '5/6/2027']);
    expect(openQuestion(next)).toBe('order');
    expect(sheet.status(next)).toBe('Say which comes first');
    expect(found).toEqual(['', '']);
  });
  test('the year is not for 3-4-27, which can not start with it', () => {
    const { next, becomes: found } = after(YEAR, ['3-4-27', '05-03-04']);
    expect(openQuestion(next)).toBe('order');
    expect(found).toEqual(['', '']);
  });
  test('a proof wins over the year', () => {
    expect(after(YEAR, ['14/3/2027']).becomes).toEqual(['2027-03-14']);
    const { next, becomes: found } = after(YEAR, ['14-3-27', '27-03-14']);
    expect(found).toEqual(['2027-03-14', '2014-03-27']);
    expect(next).toMatchObject({ order: 'dmy', orderFrom: 'proof' });
  });
  test('85-03-14 wins over the day', () => {
    const day = pasted(TWO, { order: 'dmy', years: '2000' });
    const { next, becomes: found } = after(day, ['27-03-14', '85-03-14']);
    expect(found).toEqual(['2027-03-14', '2085-03-14']);
    expect(next).toMatchObject({ order: 'ymd', orderFrom: 'proof' });
  });
  test('the month is not for 27-03-14, so that is asked', () => {
    const month = pasted(['05-03-04'], { order: 'mdy', years: '2000' });
    const { next, becomes: found } = after(month, ['27-03-14']);
    expect(openQuestion(next)).toBe('order');
    expect(found).toEqual(['']);
  });
  test('what 85-03-14 proved says nothing about the next paste', () => {
    const proved = pasted(['85-03-14'], { years: '2000' });
    expect(proved.orderFrom).toBe('proof');
    const { next, becomes: found } = after(proved, ['27-03-14']);
    expect(next).toMatchObject({ order: '', orderFrom: '' });
    expect(openQuestion(next)).toBe('order');
    expect(found).toEqual(['']);
  });
});

describe('AC-61: the century is about the year that was chosen', () => {
  // Up to 29 in the 2000s and the rest in the 1900s, or all in the 2000s.
  test.each([
    ['31-03-14', 'ymd', '1931-03-14', '2031-03-14'],
    ['31-03-14', 'dmy', '2014-03-31', '2014-03-31'],
    ['14-03-31', 'ymd', '2014-03-31', '2014-03-31'],
    ['14-03-31', 'dmy', '1931-03-14', '2031-03-14'],
    ['29-03-30', 'ymd', '2029-03-30', '2029-03-30'],
    ['29-03-30', 'dmy', '1930-03-29', '2030-03-29'],
    ['30-03-29', 'ymd', '1930-03-29', '2030-03-29'],
    ['12-11-30', 'mdy', '1930-12-11', '2030-12-11'],
  ])('%s with %s is %s, or %s', (value, order, split, late) => {
    expect(clean([value], { order }).asks).toEqual(['years']);
    expect(becomes([value], { order })).toEqual(['']);
    expect(becomes([value], { order, years: '1900' })).toEqual([split]);
    expect(becomes([value], { order, years: '2000' })).toEqual([late]);
  });
});

describe('a time, and spaces that do not show', () => {
  test.each([
    ['27-03-14 14:30', '2027-03-14 14:30', '2014-03-27 14:30'],
    ['27-03-14 2:30 PM', '2027-03-14 14:30', '2014-03-27 14:30'],
    ['27-03-14 00:00', '2027-03-14 00:00', '2014-03-27 00:00'],
    ['27-03-14\u00a014:30', '2027-03-14 14:30', '2014-03-27 14:30'],
    ['\u00a027-03-14', '2027-03-14', '2014-03-27'],
    ['27-03-14\u202f', '2027-03-14', '2014-03-27'],
    ['  27-03-14 ', '2027-03-14', '2014-03-27'],
  ])('%j is asked, and then right', (value, first, last) => {
    expect(clean([value]).asks[0]).toBe('order');
    expect(in2000s([value])).toEqual(['']);
    expect(in2000s([value], 'ymd')).toEqual([first]);
    expect(in2000s([value], 'dmy')).toEqual([last]);
  });
  test.each([
    ['85-03-14 9:05', '2085-03-14 09:05'],
    ['\u00a085-03-14\u202f', '2085-03-14'],
  ])('%j proves it too', (value, expected) => {
    expect(clean([value, '27-03-14']).order).toBe('ymd');
    expect(in2000s([value, '27-03-14'])).toEqual([expected, '2027-03-14']);
  });
  test('14/3/2027 with a time leaves 27-03-14 with a time', () => {
    const values = ['14/3/2027 14:30', '27-03-14 14:30'];
    expect(in2000s(values)).toEqual(['2027-03-14 14:30', '']);
  });
});

test('the old warning about the year is gone', () => {
  for (const values of [TWO, ['14/3/2027', '27-03-14'], ['14-3-27', ...TWO]])
    for (const order of ['', 'ymd', 'dmy']) {
      const answers = { order, years: '2000' };
      expect(clean(values, answers).finds).not.toContain('year-first');
      expect(linesOf(values, answers).join(' ')).not.toContain(
        'could also be in front',
      );
    }
});

describe('nobody knows where the year is', () => {
  test.each([
    ['14/3/2027', '03-03-03'],
    ['14/3/2027', '27-03-14', '03-03-03'],
    ['14/3/2027', '27-03-14', '03-03-14'],
    ['03-03-03', '03-03-03'],
  ])('the formula leaves the short ones of %s, %s, %s', (...values) => {
    const item = pasted(values, { years: '2000' });
    const longOnes = values.filter((text) => text.includes('/')).length;
    expect(coveredIn(item)).toBe(longOnes);
    expect(item.forms).not.toMatch(/(same|dm)\.2/);
  });
  test('a date that does not exist is no reason to leave them', () => {
    const found = clean(['14/13/2027', '27-03-14'], { years: '2000' });
    expect(found.asks).toEqual(['order']);
  });
});

describe('AC-64: the formula', () => {
  test.each([
    ['ymd', '1900'],
    ['ymd', '2000'],
    ['dmy', '1900'],
    ['dmy', '2000'],
  ])('after %s and %s it does both dates', (order, years) => {
    for (const program of ['excel', 'sheets']) {
      const item = { ...pasted(TWO, { order, years }), program };
      expect(formulaOf(item)).toMatch(/^=/);
      expect(formulaOf(item)).toContain('"check"');
      expect(coveredIn(item)).toBe(2);
    }
  });
  test('the year and the day give another formula', () => {
    const formulaAfter = (order) =>
      formulaOf(pasted(TWO, { order, years: '2000' }));
    expect(formulaAfter('ymd')).not.toBe(formulaAfter('dmy'));
  });
  test('it does the dates that 85-03-14 proves', () => {
    const item = pasted(['27-03-14', '85-03-14'], { years: '1900' });
    expect(formulaOf(item)).toMatch(/^=/);
    expect(coveredIn(item)).toBe(2);
  });
  test('it does not count what is left as "Unclear"', () => {
    const item = pasted(['14/3/2027', '15/3/2027', '27-03-14']);
    expect(formulaOf(item)).toMatch(/^=/);
    expect(coveredIn(item)).toBe(2);
  });

  const ITEM = pasted(TWO, { order: 'ymd', years: '1900' });
  const expectSame = (item) => {
    expect(item).toMatchObject({
      order: 'ymd',
      orderFrom: 'answer',
      years: '1900',
    });
    expect(formulaOf(item)).toMatch(/^=/);
    expect(formulaOf(item)).toBe(formulaOf(ITEM));
    expect(coveredIn(item)).toBe(2);
  };
  test('it is the same after a refresh', () => {
    const item = refreshed(ITEM);
    expectSame(item);
    expect(sheet.status(item)).toBe('Ready');
    expect(openQuestion(item)).toBeFalsy();
  });
  test('it is the same after Markdown', () => {
    const text = toMarkdown(sheet, ITEM);
    expect(text).toContain('- **First:** Year');
    expectSame({ ...NEW, ...fromText(sheet, text).found[0].value });
  });
  test('it is the same after a CSV', () => {
    const rows = csvRows(sheet, { columns: [ITEM], selectedId: null });
    const csv = toCsv(csvColumns(sheet), rows);
    expectSame({ ...NEW, ...fromCsv(sheet, csv).found[0].value });
  });
  test('an answer after a refresh is kept for the next paste', () => {
    const item = answer(
      refreshed(pasted(TWO)),
      { order: 'ymd', years: '1900' },
      null,
    );
    expect(item).toMatchObject({ order: 'ymd', orderFrom: 'answer' });
    expectSame(withPaste(item, TWO));
  });
});

describe('AC-61: random dates are never clean without proof or an answer', () => {
  const RUNS = { numRuns: 500 };
  const two = (number) => String(number).padStart(2, '0');
  const upTo = (max) => fc.integer({ min: 1, max });
  const lists = (one) => fc.array(one, { minLength: 1, maxLength: 12 });
  const years = fc.constantFrom('1900', '2000');
  // With 1 to 28 at both ends and a month between them, both ways exist, so none is a proof.
  // The same number at both ends is one date, whichever comes first.
  const eitherWay = fc
    .tuple(upTo(28), upTo(12), upTo(28))
    .filter(([first, , last]) => first !== last)
    .map((parts) => parts.map(two).join('-'));

  test('without proof, all of them wait', async () => {
    const others = fc.constantFrom('2027-03-04', '4 March 2027', 'soon', '');
    await fc.assert(
      fc.property(lists(eitherWay), lists(others), years, (own, more, said) => {
        const found = clean([...own, ...more], { years: said });
        expect(found.order).toBe('');
        expect(found.orderProof).toBe(null);
        expect(found.asks).toContain('order');
        for (const row of found.rows.slice(0, own.length))
          expect(row).toMatchObject({ becomes: '', reason: 'unclear' });
      }),
      RUNS,
    );
  });
  test('beside 14/3/2027 or 3/14/2027, all of them are left', async () => {
    const long = fc.constantFrom('14/3/2027', '3/14/2027');
    const orders = fc.constantFrom('', 'dmy', 'mdy');
    await fc.assert(
      fc.property(lists(eitherWay), long, orders, (own, value, order) => {
        const found = clean([value, ...own], { order, years: '2000' });
        expect(found.rows[0].becomes).toBe('2027-03-14');
        for (const row of found.rows.slice(1))
          expect(row).toMatchObject({ becomes: '', reason: 'unclear' });
      }),
      RUNS,
    );
  });

  // Real dates, all written in one way, in the 100 years that the answer is about.
  const HUNDRED_YEARS = 36525;
  const datesFrom = (first) =>
    lists(
      fc
        .integer({ min: 0, max: HUNDRED_YEARS - 1 })
        .map((days) =>
          new Date(Date.UTC(first, 0, 1 + days)).toISOString().slice(0, 10),
        ),
    );
  const write = (date, order) => {
    const [y, m, d] = date.slice(2).split('-');
    return { ymd: [y, m, d], dmy: [d, m, y], mdy: [m, d, y] }[order].join('-');
  };
  describe.each([
    ['1900', 1930],
    ['2000', 2000],
  ])('with the century %s', (said, first) => {
    test.each(['ymd', 'dmy', 'mdy'])('all are written as %s', async (order) => {
      await fc.assert(
        fc.property(datesFrom(first), (dates) => {
          const values = dates.map((date) => write(date, order));
          expect(becomes(values, { order, years: said })).toEqual(dates);
          becomes(values, { years: said }).forEach((found, nr) =>
            expect(['', dates[nr]]).toContain(found),
          );
          expect(clean(values).counts.clean).toBe(0);
        }),
        RUNS,
      );
    });
  });
});

describe('a date that could start with its year is no proof of the day or the month', () => {
  test('14-03-14 says nothing about 3/4/2027', () => {
    const found = clean(['3/4/2027', '14-03-14'], { years: '2000' });
    expect(found.orderProof).toBe(null);
    expect(found.asks).toContain('order');
    expect(found.rows.map((row) => row.becomes)).toEqual(['', '2014-03-14']);
  });
  test('it is no second order either', () => {
    const found = clean(['3/14/2027', '14-03-14'], { years: '2000' });
    expect(found.isMixed).toBe(false);
    expect(found.rows.map((row) => row.becomes)).toEqual([
      '2027-03-14',
      '2014-03-14',
    ]);
  });
  test('nothing is proved while the question is open', () => {
    const item = pasted(['27-03-14', '14-03-14']);
    expect(item).toMatchObject({ order: '', orderFrom: '' });
    expect(openQuestion(item)).toBe('order');
  });
  test.each([
    ['3/14/2027', 'mdy', '2027-03-14'],
    ['3/4/2027', 'mdy', '2027-03-04'],
    ['3/4/2027', 'dmy', '2027-04-03'],
  ])(
    '12-03-12 is March 12 next to %s and 27-03-14, order %s',
    (long, order, becomesLong) => {
      expect(in2000s([long, '27-03-14', '12-03-12'], order)).toEqual([
        becomesLong,
        '',
        '2012-03-12',
      ]);
    },
  );
});

describe('a date that does not exist takes no answer away', () => {
  test.each(['00-00-00', '27-13-10', '31/4/2027'])('%s', (wrong) => {
    const values = [...TWO, wrong];
    const item = pasted(values, { order: 'ymd', years: '2000' });
    expect(item).toMatchObject({
      order: 'ymd',
      orderFrom: 'answer',
      clean: '2',
      left: '1',
    });
    expect(openQuestion(item)).toBe(null);
    expect(cleaned(item, values).rows.map((row) => row.becomes)).toEqual([
      '2027-03-14',
      '2026-01-02',
      '',
    ]);
  });
  test('nor a proof', () => {
    const found = clean(['85-03-14', '27-03-14', '00-00-00'], {
      years: '2000',
    });
    expect(found.order).toBe('ymd');
    expect(found.orderProof).toEqual({ line: 1, value: '85-03-14' });
  });
});

describe('an answer is only for the question that was asked', () => {
  test.each([
    [['3/4/27', '5/6/27'], { order: 'dmy', years: '2000' }],
    [['3/4/2027', '4-Mar-27'], { order: 'dmy' }],
    [['3/4/2027'], { order: 'mdy', years: '2000' }],
  ])('%j says nothing about 27-03-14', (values, answers) => {
    const next = withPaste(pasted(values, answers), TWO);
    expect(next).toMatchObject({ order: '', clean: '0' });
    expect(openQuestion(next)).toBe('order');
  });
  test.each(['ymd', 'dmy'])(
    '%s stays for the same column after a refresh',
    (order) => {
      const item = refreshed(pasted(TWO, { order, years: '2000' }));
      expect(withPaste(item, TWO)).toMatchObject({ order, clean: '2' });
    },
  );
});

test('the formula reads the year in front only with hyphens', () => {
  const item = pasted(['85-03-14', '85 03 14'], { years: '2000' });
  expect(item).toMatchObject({ clean: '1', left: '1' });
  expect(formulaOf(item)).toContain('="--"');
});

// Written apart from the code: every way in which the whole column can be read. What is
// clean without an answer has to be the same date in each of them.
describe('AC-61: random columns are never read in only one of the ways', () => {
  const real = (year, month, day) => {
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
      ? date.toISOString().slice(0, 10)
      : '';
  };
  const full = (text) => (text.length === 2 ? 2000 : 0) + Number(text);
  const read = (text, isFront, order) => {
    const [a, b, c] = text.split(/[-/]/);
    if (isFront && /^\d\d-\d\d-\d\d$/.test(text))
      return real(full(a), Number(b), Number(c));
    return order === 'dmy'
      ? real(full(c), Number(b), Number(a))
      : real(full(c), Number(a), Number(b));
  };
  const WAYS = [true, false].flatMap((isFront) =>
    ['dmy', 'mdy'].map((order) => [isFront, order]),
  );
  const isHyphen = (text) => /^\d\d-\d\d-\d\d$/.test(text);
  const canBeFront = (text) => read(text, true, 'dmy') !== '';
  const waysOf = (values) => {
    const known = values.filter((text) =>
      WAYS.some((way) => read(text, ...way) !== ''),
    );
    return WAYS.filter(
      ([isFront, order]) =>
        known.every((text) => read(text, isFront, order) !== '') &&
        // 14-3-27 is short too, and has its year last.
        !(
          isFront &&
          known.some(
            (text) =>
              text.split(/[-/]/)[2].length === 2 &&
              !(/^\d\d-\d\d-\d\d$/.test(text) && canBeFront(text)),
          )
        ),
    );
  };
  const two = (number) => String(number).padStart(2, '0');
  const upTo = (max) => fc.integer({ min: 1, max });
  const small = fc.constantFrom(3, 4, 12, 12, 14, 14, 27);
  const short = fc
    .tuple(small, upTo(12), small)
    .map((parts) => parts.map(two).join('-'));
  const long = fc
    .tuple(fc.constantFrom(3, 5, 14), fc.constantFrom(3, 4, 14))
    .map(([a, b]) => `${a}/${b}/2027`);
  const other = fc.constantFrom(
    ...['14-3-27', '3-14-27', '3/4/27', '85-03-14', '00-00-00', '29/02/27'],
  );

  test('without an answer', async () => {
    let seen = 0;
    let odd = 0;
    await fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            { weight: 5, arbitrary: short },
            { weight: 3, arbitrary: long },
            { weight: 1, arbitrary: other },
          ),
          { minLength: 1, maxLength: 5 },
        ),
        (values) => {
          const ways = waysOf(values);
          // A column that contradicts itself has no such way. Then a date that could start
          // with its year is only clean when each way that it can be read gives the same.
          if (ways.length === 0) {
            // The short ones can still agree with each other.
            const own = waysOf(values.filter((text) => !/2027$/.test(text)));
            // 14-3-27 has its year last, and only 85-03-14 says something else.
            const isLast =
              values.some((text) => /^(14-3|3-14|3\/4)[-/]27$/.test(text)) &&
              !values.includes('85-03-14');
            const rest = WAYS.filter(([isFront]) => !(isFront && isLast));
            const isMonthSeen = values.includes('3-14-27');
            in2000s(values).forEach((date, at) => {
              if (date === '' || !isHyphen(values[at])) return;
              if (!canBeFront(values[at])) return;
              odd += 1;
              for (const [isFront, order] of own.length > 0 ? own : rest) {
                const other = read(values[at], isFront, order);
                if (other !== '' && (order === 'dmy' || isMonthSeen))
                  expect(`${values[at]} ${other}`).toBe(
                    `${values[at]} ${date}`,
                  );
              }
            });
            return;
          }
          in2000s(values).forEach((date, at) => {
            if (date === '') return;
            seen += 1;
            for (const way of ways)
              expect(`${values[at]} ${read(values[at], ...way)}`).toBe(
                `${values[at]} ${date}`,
              );
          });
        },
      ),
      { numRuns: 5000 },
    );
    expect(seen).toBeGreaterThan(1000);
    expect(odd).toBeGreaterThan(20);
  });
});

describe('what proves it is said as it is', () => {
  const read = (values, answers = {}) => {
    const item = pasted(values, { years: '2000', ...answers });
    return { item, found: cleaned(item, values) };
  };
  test('the year in front of the short dates only', () => {
    const { found } = read(['14/3/2027', '27-03-14', '85-03-14']);
    expect(found.orderProof).toMatchObject({ value: '14/3/2027' });
    expect(findsFor(found)).toContainEqual({
      id: 'year-front',
      words:
        '85-03-14 on line 3 proves that the year comes first in the short dates.',
      isQuiet: true,
    });
  });
  test('27-03-14 is not named when another value proves it by itself', () => {
    const { found } = read(['27-03-14', '27.03.14', '05-3-04']);
    expect(found.orderProof).toMatchObject({ value: '27.03.14' });
  });
  test('27-03-14 only proves the day with the value that has its year last', () => {
    const { item, found } = read(['01-02-31', '27-03-14', '30-06-05']);
    expect(found.order).toBe('dmy');
    expect(howRead(item, found, 0, false).words).toBe(
      'proves that the day comes first, because the year is last in 01-02-31.',
    );
  });
  test('27-03-14 is left when the others have the month first', () => {
    const { found } = read(['3/14/2027', '27-03-14', '3-14-27']);
    expect(found.isMixed).toBe(false);
    expect(found.rows.map((row) => row.becomes)).toEqual([
      '2027-03-14',
      '',
      '2027-03-14',
    ]);
    expect(findsFor(found).map(({ words }) => words)).toEqual([
      "27-03-14 doesn't fit the other dates, because the month can't come first in it. It may have the year in front. Ask where the column comes from.",
    ]);
  });
  test('two short dates that can not be the same way', () => {
    const { found } = read(['85-03-14', '14-3-27']);
    expect(findsFor(found).map(({ words }) => words)).toEqual([
      '85-03-14 can only have the year in front, and in 14-3-27 it is last. So nobody can say where it is in the others. Ask where the column comes from.',
    ]);
  });
  test('one question writes its years in one way', () => {
    const { words } = questionFor(
      'order',
      clean(['31-03-04', '30-01-02']).rows,
    );
    expect(words).toBe("Is 31-03-04 March 4, '31 or March 31, '04?");
  });
});

test('a hidden line separator in a value does not stop the paste', () => {
  expect(becomes(['14/3/2027', 'ab\u2028cd', '15/3/2027'])).toEqual([
    '2027-03-14',
    '',
    '2027-03-15',
  ]);
});

describe('what the last review found', () => {
  test('when 27-03-14 does not fit, 05-03-04 is not sure either', () => {
    expect(in2000s(['3-14-27', '27-03-14', '05-03-04', '12-03-12'])).toEqual([
      '2027-03-14',
      '',
      '',
      '',
    ]);
  });
  test('with both orders, a short date is left and no line says the month is first', () => {
    const values = ['14/3/2027', '3/14/2027', '3-4-27', '27-03-14'];
    const found = clean(values, { years: '2000' });
    expect(found.isMixed).toBe(true);
    expect(found.rows.at(-1).becomes).toBe('');
    expect(findsFor(found).map(({ id }) => id)).not.toContain('year-odd');
  });
  test('29/02/27 does not exist, so it proves nothing', () => {
    const item = pasted(['29/02/27', '3/4/27']);
    expect(item).toMatchObject({ order: '', orderFrom: '' });
    expect(openQuestion(item)).toBe('order');
    const values = ['29/02/27', '05-03-04'];
    const said = pasted(values, { order: 'mdy', years: '2000' });
    expect(said).toMatchObject({ order: 'mdy', orderFrom: 'answer' });
    expect(cleaned(said, values).rows[1].becomes).toBe('2004-05-03');
  });
  test('29/02/00 exists in one century, so it still proves the day', () => {
    expect(clean(['29/02/00']).orderProof).toMatchObject({ value: '29/02/00' });
  });
  test('85-03-14 is not named as one with its day first', () => {
    const found = clean(['85-03-14', '14/3/2027', '3/14/2027'], {
      years: '2000',
    });
    expect(bothOrders(found.rows)).toBe(
      '14/3/2027 on line 2 has the day first, and 3/14/2027 on line 3 has the month first.',
    );
  });
});

describe('a short date is no example for a question about another one', () => {
  const words = (id, values) => questionFor(id, clean(values).rows).words;
  test('12-03-12 is not sure when the others with their year last have the month first', () => {
    const values = ['85-03-14', '3-14-27', '27-03-14', '12-03-12', '14-03-14'];
    expect(in2000s(values)).toEqual(['', '2027-03-14', '', '', '2014-03-14']);
  });
  test.each([
    [['05-03-04', '3/4/2027']],
    [['85-03-14', '05-03-04', '3/4/2027']],
  ])('%j asks about 3/4/2027', (values) => {
    expect(clean(values).asks).toContain('order');
    expect(words('order', values)).toContain('3/4/2027');
  });
  test.each([
    [['3-14-27', '27-03-31']],
    [['85-03-14', '14-3-27', '27-03-31']],
    [['14/3/2027', '27-03-31', '4-Mar-27']],
  ])('%j asks about the century without 27-03-31', (values) => {
    expect(clean(values).asks).toContain('years');
    expect(words('years', values)).toBe(
      'The years have two digits. In which century are they?',
    );
  });
  test('14-03-14 is not named as one with its day first', () => {
    const { rows } = clean(['14-03-14', '14/3/2027', '3/14/2027'], {
      years: '2000',
    });
    expect(bothOrders(rows)).toContain('14/3/2027 on line 2 has the day first');
  });
});

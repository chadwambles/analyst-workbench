// AC-68: a February 29 that isn't there can be a mistake, so it doesn't turn a column around.
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { cleanColumn } from './clean.js';
import {
  formulaOf,
  openQuestion,
  sheet,
  withAnswer,
  withPaste,
} from './logic.js';
import { findsFor, questionFor } from './words.js';

const clean = (values, answers = {}) =>
  cleanColumn(values, {
    kind: 'date',
    order: '',
    mark: '',
    years: '2000',
    serial: '',
    ...answers,
  });
const becomes = (values, order = '') =>
  clean(values, { order }).rows.map((row) => row.becomes);
const COLUMN = ['27-03-14', '26-01-02', '27-02-29'];
const ABOUT =
  '27-02-29 only fits when the year is last, but one such date can be a mistake.';

describe('AC-68: 27-02-29 beside dates that can be read in two ways', () => {
  test.each([[COLUMN], [[...COLUMN].reverse()], [['27-03-14', '05-02-29']]])(
    'in %j nothing is clean until somebody says what comes first',
    (values) => {
      const found = clean(values);
      expect(found).toMatchObject({ order: '', orderProof: null });
      expect(found.asks[0]).toBe('order');
      expect(found.counts.clean).toBe(0);
      expect(new Set(found.rows.map(({ reason }) => reason))).toEqual(
        new Set(['unclear']),
      );
    },
  );
  test('the year first: that one date does not exist', () => {
    const { rows, asks } = clean(COLUMN, { order: 'ymd' });
    expect(rows.map((row) => row.becomes)).toEqual([
      '2027-03-14',
      '2026-01-02',
      '',
    ]);
    expect(rows[2].reason).toBe('not-real');
    expect(asks.filter(Boolean)).toEqual([]);
    expect(clean(COLUMN, { order: 'ymd', years: '' }).rows[2].reason).toBe(
      'not-real',
    );
  });
  test('the day first: all of them exist', () => {
    expect(becomes(COLUMN, 'dmy')).toEqual([
      '2014-03-27',
      '2002-01-26',
      '2029-02-27',
    ]);
  });
  test('the question has the others in it, and says why that one proves nothing', () => {
    const { words, about, answers } = questionFor('order', clean(COLUMN).rows);
    expect(words).toBe('Is 27-03-14 March 14, 2027 or March 27, 2014?');
    expect(about).toBe(ABOUT);
    expect(answers.map(([id]) => id)).toEqual(['ymd', 'dmy']);
  });
  test('the month is offered when it fits that one too', () => {
    const ids = (values) =>
      questionFor('order', clean(values).rows).answers.map(([id]) => id);
    expect(ids(['05-03-04', '06-02-29'])).toEqual(['ymd', 'dmy', 'mdy']);
    // 27-02-29 can be the mistake, so the month stays one of the answers.
    expect(ids(['05-03-04', '27-02-29'])).toEqual(['ymd', 'dmy', 'mdy']);
    expect(becomes(['05-03-04', '27-02-29'], 'mdy')).toEqual([
      '2004-05-03',
      '',
    ]);
    expect(ids(['27-02-29'])).toEqual(['ymd', 'dmy']);
    expect(becomes(['05-03-04', '06-02-29'], 'mdy')).toEqual([
      '2004-05-03',
      '2029-06-02',
    ]);
  });
  test('the status asks, and the answer gives a formula', () => {
    const item = withPaste(
      createItem(sheet, 'c1', '2027-05-20T09:00:00.000Z'),
      COLUMN,
    );
    expect(sheet.status(item)).toBe('Say which comes first');
    expect(formulaOf(item)).toBe('');
    const said = withAnswer(item, 'order', 'ymd', COLUMN);
    expect(openQuestion(said)).toBe('years');
    const done = withAnswer(said, 'years', '2000', COLUMN);
    expect(sheet.status(done)).toBe('Look at what is left');
    expect(formulaOf(done)).not.toBe('');
  });
});

describe('AC-68: where it changes nothing', () => {
  test('another date that has its year last still proves it', () => {
    expect(becomes([...COLUMN, '14-3-27'])).toEqual([
      '2014-03-27',
      '2002-01-26',
      '2029-02-27',
      '2027-03-14',
    ]);
  });
  test('3-4-27 has its year last, and the order is still asked', () => {
    const values = ['3-4-27', '27-02-29'];
    expect(clean(values).asks[0]).toBe('order');
    expect(becomes(values)).toEqual(['', '']);
    expect(becomes(values, 'dmy')).toEqual(['2027-04-03', '2029-02-27']);
    expect(becomes(values, 'mdy')).toEqual(['2027-03-04', '']);
    const { words } = questionFor('order', clean(values).rows);
    expect(words).toBe('Is 3-4-27 March 4 or April 3?');
  });
  test('3-3-27 is clear, and 27-02-29 waits for the order', () => {
    const values = ['3-3-27', '27-02-29'];
    expect(becomes(values)).toEqual(['2027-03-03', '']);
    expect(clean(values).asks[0]).toBe('order');
    expect(becomes(values, 'dmy')).toEqual(['2027-03-03', '2029-02-27']);
    expect(becomes(values, 'mdy')).toEqual(['2027-03-03', '']);
  });
  test('2028 has a February 29, so 28-02-29 is as before', () => {
    expect(becomes(['28-02-29', '27-03-14'])).toEqual(['', '']);
    expect(becomes(['28-02-29', '27-03-14'], 'ymd')).toEqual([
      '2028-02-29',
      '2027-03-14',
    ]);
  });
  test('a date with a slash has its year last', () => {
    expect(becomes(['27/02/29', '27-03-14'])).toEqual([
      '2029-02-27',
      '2014-03-27',
    ]);
  });
  test('85-03-14 still proves that the year comes first', () => {
    const { finds, rows, orderProof } = clean([
      '85-03-14',
      '27-02-29',
      '27-03-14',
    ]);
    expect(orderProof).toMatchObject({ value: '85-03-14' });
    expect(finds).not.toContain('year-both');
    expect(rows.map((row) => [row.becomes, row.reason])).toEqual([
      ['2085-03-14', ''],
      ['', 'not-real'],
      ['2027-03-14', ''],
    ]);
  });
  test('beside 85-03-14 and 14-3-27 it is unclear too', () => {
    const values = ['85-03-14', '14-3-27', '27-02-29'];
    expect(clean(values).finds).toContain('year-both');
    expect(becomes(values)[2]).toBe('');
  });
});

test('AC-68: beside 14/3/2027 the short ones are left', () => {
  const { rows, finds } = clean(['14/3/2027', '27-03-14', '27-02-29']);
  expect(rows.map((row) => row.becomes)).toEqual(['2027-03-14', '', '']);
  expect(finds).toContain('year-open');
});

describe('AC-68: it decides nothing by itself', () => {
  test.each([[['27-02-29']], [['27-02-29', '12-03-12']]])(
    '%j is asked about',
    (values) => {
      const found = clean(values);
      expect(found.asks[0]).toBe('order');
      expect(found.orderProof).toBe(null);
      expect(found.counts.clean).toBe(0);
      const { words, about } = questionFor('order', found.rows);
      expect(words).toMatch(/^(Is|Which date is) \d\d-\d\d-\d\d/);
      expect(about).toBe(ABOUT);
      expect(becomes(values, 'dmy')[0]).toBe('2029-02-27');
      expect(becomes(values, 'ymd')[0]).toBe('');
    },
  );
  test('beside 3/4/2027 that one is asked, and the short one is left', () => {
    const values = ['3/4/2027', '5/6/2027', '27-02-29'];
    const found = clean(values);
    expect(found).toMatchObject({ order: '', orderProof: null });
    expect(found.asks[0]).toBe('order');
    expect(becomes(values)).toEqual(['', '', '']);
    expect(becomes(values, 'mdy')).toEqual(['2027-03-04', '2027-05-06', '']);
    const [line] = findsFor(clean(values, { order: 'mdy' })).filter(
      ({ id }) => id === 'year-open',
    );
    expect(line.words).toContain('27-02-29 could have the year in front');
  });
  test('beside 14/3/2027 alone', () => {
    expect(becomes(['14/3/2027', '27-02-29'])).toEqual(['2027-03-14', '']);
  });
  test('beside 85-03-14 and 3/4/2027', () => {
    const values = ['85-03-14', '3/4/2027', '27-02-29'];
    expect(becomes(values)).toEqual(['2085-03-14', '', '']);
    expect(clean(values).asks[0]).toBe('order');
  });
  test('one wrong date never changes what the others become', () => {
    const columns = [
      ['3/4/2027', '5/6/2027'],
      ['14/3/2027', '27-03-14'],
      ['27-03-14', '26-01-02'],
      ['85-03-14', '27-03-14'],
      ['3-4-27', '05-03-04'],
      ['12-03-12', '11-11-11'],
      ['14-3-27', '85-03-14', '27-03-14'],
      ['04-27-03', '05-03-04'],
      ['05-05-05', '2027-03-04'],
    ];
    for (const values of columns)
      for (const order of ['', 'dmy', 'mdy', 'ymd'])
        for (const slip of ['27-02-29', '05-02-29', '27-02-29 10:30'])
          for (const all of [
            [...values, slip],
            [slip, ...values],
          ]) {
            const alone = becomes(values, order);
            const beside = becomes(all, order);
            const own = all[0] === slip ? beside.slice(1) : beside.slice(0, -1);
            own.forEach((value, at) =>
              expect(['', alone[at]]).toContain(value),
            );
          }
  });
});

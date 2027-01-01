// What somebody who used the tool for the first time ran into: shipping costs with one
// country that always pays the same.
import { describe, expect, test } from 'vitest';
import { dayWords } from './conditions.js';
import { uncoveredCount } from './cover.js';
import { coveredWords } from './notes.js';
import { toMarkdown } from '../../lib/sheet/out.js';
import sample from './sample.json';
import { sheet } from './logic.js';
import { tryRows } from './result.js';

const number = (name) => ({ id: name, name, kind: 'number', cell: 'B2' });
const text = (name) => ({ id: name, name, kind: 'text', cell: 'C2' });
const rule = (answer, ...conditions) => ({
  id: `${answer}${JSON.stringify(conditions)}`,
  answer,
  answerKind: /^\d+$/.test(answer) ? 'number' : 'text',
  ...Object.fromEntries(
    [0, 1, 2].flatMap((at) => {
      const [op, a = '', b = ''] = conditions[at] ?? ['any'];
      return [
        [`op${at + 1}`, op],
        [`a${at + 1}`, a],
        [`b${at + 1}`, b],
      ];
    }),
  ),
});
const set = (columns, rules) => ({
  goal: 'label',
  columns,
  rules,
  otherwise: '',
  otherwiseKind: 'text',
});
const ANY = ['any'];
const SHIPPING = set(
  [number('Total'), text('Country')],
  [
    rule('15', ANY, ['is', 'Canada']),
    rule('10', ['under', '100']),
    rule('5', ['between', '100', '500']),
    rule('0', ['over', '500']),
  ],
);

describe('a text in a column of numbers, when there are more columns', () => {
  const LINE = 'Every combination gets an answer.';
  test('is said, with what it can get', () => {
    expect(coveredWords(SHIPPING)).toBe(
      `${LINE} A text in "Total" can get 0, because it counts as larger than every number.`,
    );
  });
  // The last day of a sheet: no date is later, and a text still is.
  test('also when it can fit no rule', () => {
    const own = set(
      [{ id: 'd', name: 'Day', kind: 'date', cell: 'B2' }, text('Country')],
      [rule('15', ANY, ['is', 'Canada']), rule('a', ['most', '9999-12-31'])],
    );
    expect(uncoveredCount(own)).toBe(0);
    expect(coveredWords(own)).toBe(
      `${LINE} A text in "Day" can fit no rule, and then it gets #N/A.`,
    );
  });
  test('not with an answer that is refused', () => {
    const rules = SHIPPING.rules.with(3, {
      ...SHIPPING.rules[3],
      answer: '5%',
    });
    expect(coveredWords({ ...SHIPPING, rules })).toBe(LINE);
  });
  test('not when a rule about any number takes it, or without numbers', () => {
    const any = set(
      [number('Total'), text('Country')],
      [rule('15', ANY, ['is', 'Canada']), rule('5')],
    );
    expect(coveredWords(any)).toBe(LINE);
    const texts = set(
      [text('City'), text('Country')],
      [rule('a', ['is', 'X']), rule('b')],
    );
    expect(coveredWords(texts)).toBe(LINE);
  });
  test('says what a cell holds, and a column without a name', () => {
    const own = set(
      [number(''), text('Country')],
      [
        rule('15', ANY, ['is', 'Canada']),
        rule('a', ['most', '100']),
        { ...rule('Q1', ['over', '100']), answerKind: 'cell' },
      ],
    );
    expect(coveredWords(own)).toContain(
      'A text in a column of numbers can get what is in Q1, because',
    );
  });
});

describe('Try it, when the first rule is about another column', () => {
  const rows = tryRows(SHIPPING);
  const ofOther = rows.filter(
    ({ cells: [, country] }) => country !== 'Canada' && country !== null,
  );
  test('each side of each limit has the row that the limit is for', () => {
    expect(
      ofOther
        .filter(({ cells: [total] }) => typeof total === 'number')
        .map(({ cells: [total], rule: fits }) => [total, fits]),
    ).toEqual([
      [99, 2],
      [100, 3],
      [101, 3],
      [499, 3],
      [500, 3],
      [501, 4],
    ]);
  });
  test('also beside a column with many limits of its own', () => {
    const weights = Array.from({ length: 17 }, (_, nr) =>
      rule(`w${nr}`, ANY, ['is', 'Peru'], ['is', String(nr * 10)]),
    );
    const own = set(
      [number('Total'), text('Country'), number('Weight')],
      [
        ...['Canada', 'Mexico', 'Chile'].map((name) =>
          rule(name, ANY, ['is', name]),
        ),
        ...weights.slice(0, 15),
        rule('low', ['under', '100']),
        rule('high', ['least', '100']),
      ],
    );
    const found = tryRows(own).filter(({ rule: fits }) => fits >= 19);
    expect(found.map(({ cells: [total] }) => total)).toEqual(
      expect.arrayContaining([99, 100, 101]),
    );
  });
  test('the most rules, columns and dates there can be are quick', () => {
    const day = (nr) =>
      new Date(Date.UTC(2027, 0, 1 + nr)).toISOString().slice(0, 10);
    const own = set(
      ['One', 'Two', 'Three'].map((name) => ({
        id: name,
        name,
        kind: 'date',
        cell: 'B2',
      })),
      Array.from({ length: 20 }, (_, nr) =>
        rule(
          `a${nr}`,
          ...[0, 1, 2].map((at) => [
            'between',
            day(nr * 10 + at),
            day(nr * 10 + at + 5),
          ]),
        ),
      ),
    );
    const start = performance.now();
    expect(tryRows(own).length).toBeGreaterThan(100);
    expect(performance.now() - start).toBeLessThan(500);
  });
  test('the first rule still has its row', () => {
    expect(rows.some(({ rule: fits }) => fits === 1)).toBe(true);
  });
});

// Found by the privacy check: a backup that somebody changed can have line breaks in it.
test('a formula in the copied text stays one piece of code', () => {
  const [first] = sample[sheet.key];
  const bad =
    'x\n\n![p](https://example.com/q.png)\r\n\r\n<script>a</script>\n\ny';
  const rules = first.rules.map((one, index) =>
    index === 0 ? { ...one, answer: bad, answerKind: 'text' } : one,
  );
  const text = toMarkdown(sheet, { ...first, rules });
  expect(text).toContain('example.com/q.png');
  expect(text).not.toMatch(/^(?:!\[|<script)/m);
});

// Excel has a 29 February 1900, which never was. Google Sheets doesn't.
test.each([
  ['excel', ['1900-02-27', '1900-02-28', '1900-02-29']],
  ['sheets', ['1900-02-27', '1900-02-28']],
])('no day is there twice in %s', (program, days) => {
  const own = set(
    [{ id: 'd', name: 'Day', kind: 'date', cell: 'A2' }],
    [rule('old', ['most', '1900-02-28']), rule('new', ['over', '1900-02-28'])],
  );
  const cells = tryRows({ ...own, program })
    .map(({ cells: [cell] }) => cell)
    .filter((cell) => typeof cell === 'object' && cell !== null);
  expect(cells.map(({ date }) => dayWords(date))).toEqual(days);
});

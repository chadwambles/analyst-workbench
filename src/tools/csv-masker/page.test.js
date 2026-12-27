import { expect, test } from 'vitest';
import { linesOf, rowsOf, sameRowLine } from './findings.js';
import { aroundIn } from './matches.js';
import { answersOf, countAnswered, matchesOf } from './opened.js';
import { checkedPlan, maskText } from './testPlan.js';

// What the page shows of the matches: the rows, the text around them and the answers.

test('AC-73: more rows than fit are counted', () => {
  const match = { rows: [2, 3, 1500, 1501], inHeading: false };
  expect(rowsOf(match, 2)).toBe('Rows 2, 3 and 2 more');
  expect(rowsOf(match, 3)).toBe('Rows 2, 3, 1,500 and 1 more');
  expect(rowsOf(match, 4)).toBe('Rows 2, 3, 1,500 and 1,501');
  expect(rowsOf({ ...match, inHeading: true }, 2)).toBe(
    'The heading, and rows 2, 3 and 2 more',
  );
});

test('AC-73: the rows with the hidden value in them', () => {
  const end =
    ", the value you hide is in the same row. So it's probably no coincidence.";
  expect(sameRowLine({ sameRows: [] })).toBe('');
  expect(sameRowLine({ sameRows: [2, 3, 4] }, 2)).toBe(
    `In rows 2, 3 and 1 more${end}`,
  );
  expect(sameRowLine({ sameRows: [2, 3] }, 2)).toBe(`In rows 2 and 3${end}`);
  expect(sameRowLine({ sameRows: [7] }, 2)).toBe(`In row 7${end}`);
});

test('AC-73: the text around a match is at most 120 characters', () => {
  const [a, b] = ['a'.repeat(200), 'b'.repeat(200)];
  const around = (text) => {
    const from = text.indexOf('MATCH');
    return aroundIn(text, from, from + 5);
  };
  expect(around(`${a}MATCH${b}`)).toBe(
    `...${'a'.repeat(54)}MATCH${'b'.repeat(55)}...`,
  );
  expect(around(`MATCH${b}`)).toBe(`MATCH${'b'.repeat(109)}...`);
  expect(around(`${a}MATCH`)).toBe(`...${'a'.repeat(109)}MATCH`);
  // Just fits.
  const whole = `MATCH${'b'.repeat(115)}`;
  expect(around(whole)).toBe(whole);
  // No space next to the dots.
  expect(around(`${'a '.repeat(100)}MATCH${' b'.repeat(100)}`)).toMatch(
    /^\.\.\.a .* b\.\.\.$/,
  );
});

test('AC-73: a phone number keeps its own first bracket only', () => {
  const textsOf = (cell) =>
    maskText(`phone,note\n(212) 555-0188,\n,${cell}\n`, [
      { name: 'phone', use: 'mask', found: 'phone' },
      'note',
    ]).matches.map(({ text }) => text);
  expect(textsOf('Ring (212) 555-0188 now')).toEqual(['(212) 555-0188']);
  expect(textsOf('Ring 212) 555-0188 now')).toEqual(['212) 555-0188']);
});

test('AC-70: only answers to the matches of this check count', () => {
  const matches = [
    { id: 'a', canAnswer: true },
    { id: 'b', canAnswer: true },
    { id: 'c', canAnswer: false },
  ];
  expect(countAnswered({ matches }, new Set(['a', 'c', 'old']))).toBe(1);
  expect(countAnswered({ matches })).toBe(0);
  expect(countAnswered(null, new Set(['a']))).toBe(0);
  expect(countAnswered({}, new Set(['a']))).toBe(0);
  expect(answersOf({}).size).toBe(0);
  expect(answersOf({ answers: new Set(['a']) }).size).toBe(1);
});

test('AC-75: the page shows matches only while they fit the plan', () => {
  const matches = [{ id: 'a' }];
  const plan = { file: '3 rows', settings: 'now' };
  const opened = {
    line: '3 rows',
    table: {},
    result: { matches },
    code: 'now',
  };
  expect(matchesOf(plan, opened)).toBe(matches);
  expect(matchesOf(plan, { ...opened, code: 'before' })).toBeNull();
  expect(matchesOf(plan, { ...opened, line: '9 rows' })).toBeNull();
  expect(matchesOf(plan, { ...opened, result: null })).toBeNull();
  expect(matchesOf(plan, {})).toBeNull();
});

test('AC-82: which columns with typed text are named', () => {
  const lineOf = (...columns) =>
    linesOf(checkedPlan({}, [...columns, 'city']), []).filter((line) =>
      line.startsWith('People typed'),
    );
  const typed = (names) => [
    `People typed the text in ${names}. Names in it weren't looked for in the other columns.`,
  ];
  const text = (name) => ({ name, use: 'mask', found: 'text' });
  expect(lineOf(text('Notes'))).toEqual(typed('"Notes"'));
  // One phone number in it made it look like phone numbers.
  expect(lineOf({ name: 'Notes', use: 'remove', found: 'phone' })).toEqual(
    typed('"Notes"'),
  );
  expect(lineOf({ name: 'Phone', use: 'mask', found: 'phone' })).toEqual([]);
  expect(lineOf({ name: 'Notes', use: 'mask', found: 'name' })).toEqual([]);
  expect(lineOf({ name: 'Notes', use: 'keep', found: 'text' })).toEqual([]);
});

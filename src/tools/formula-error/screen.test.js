import { describe, expect, test } from 'vitest';
import { causesOf } from './causes.js';
import { answer, answerTo } from './logic.js';

// What the check of the finished screen found.

const idsOf = (item) => causesOf(item).map(({ id }) => id);

describe('AC-7: an error that this program does not show keeps its causes', () => {
  test.each([
    ['spill', 'excel', 'sheets', '=UNIQUE(A2:A90)'],
    ['calc', 'excel', 'sheets', '=FILTER(A2:A9,B2:B9="x")'],
    ['error', 'sheets', 'excel', '=SUM(A2:A9'],
  ])('%s, shown by %s, with %s chosen', (error, shows, chosen, formula) => {
    const item = { error, formula };
    expect(idsOf({ ...item, program: shows })).not.toEqual([]);
    expect(idsOf({ ...item, program: chosen })).toEqual(
      idsOf({ ...item, program: shows }),
    );
  });
});

test('A check that sends on to the next cause has no "To fix it"', () => {
  const [own] = causesOf({
    program: 'excel',
    error: 'circular',
    formula: '=SUM(D2:D20)',
    cell: 'E5',
  });
  expect(own.check).toContain("E5 isn't in a range");
  expect(own.fix).toBe('');
});

test.each([
  ['=A2/B2', 'Does A2 or B2 show the same error?'],
  ['=LEFT(A2,3)', 'Does A2 show the same error?'],
  ['=A2+B2+C2+D2', 'Does one of these cells show the same error?'],
])('The question about %s names the cells', (formula, ask) => {
  const cause = causesOf({ program: 'excel', error: 'value', formula }).find(
    ({ id }) => id === 'other-cell',
  );
  expect(cause.ask).toBe(ask);
});

test('A cause that a file has twice counts once, and an answer replaces both', () => {
  const row = (id, result) => ({ id, cause: 'not-in-list', result, note: '' });
  const item = {
    program: 'excel',
    error: 'na',
    formula: '=VLOOKUP(A2,B2:C9,2,FALSE)',
    cell: '',
    cause: '',
    fix: '',
    checks: [row('a', 'no'), row('b', 'yes')],
  };
  expect(answerTo(item, 'not-in-list').id).toBe('b');
  expect(answer(item, 'not-in-list', 'no', '').checks).toHaveLength(1);
  expect(answer(item, 'not-in-list', '', '').checks).toEqual([]);
  // Emptied by the visitor: a note doesn't fill it again.
  expect(answer(item, 'not-in-list', 'yes', 'x').cause).toBe('');
});

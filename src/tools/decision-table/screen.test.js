import { expect, test } from 'vitest';
import { addSeveral } from '../../lib/sheet/in.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import {
  counts,
  isConditionShown,
  nextStep,
  sheet,
  shownConditions,
} from './logic.js';

// What the screen shows of a rule, and where pasted cells go.

const rule = (fields, rows = []) => ({
  ...createItem(sheet, 'r', ''),
  ...fields,
  rows: rows.map((parts, index) =>
    newRow(sheet, 'rows', `row-${index}`, parts),
  ),
});
const MEMBER = { condition1: ' Member ', answers1: 'Yes, No' };
const paste = (item, text) =>
  addSeveral(sheet, item, 'rows', text, () => 'new');

test('the first two conditions show, and each next one when it can be used', () => {
  const shown = (fields) =>
    [1, 2, 3, 4].filter((number) => isConditionShown(rule(fields), number));
  expect(shown({})).toEqual([1, 2]);
  expect(shown(MEMBER)).toEqual([1, 2]);
  expect(shown({ condition2: 'Order' })).toEqual([1, 2, 3]);
  expect(shown({ answers3: 'Shop, Web' })).toEqual([1, 2, 3, 4]);
  expect(shown({ condition4: 'Land' })).toEqual([1, 2, 4]);
});

test('the rows have a column for each condition in use, and for old answers', () => {
  expect(shownConditions(rule({}))).toEqual([]);
  expect(shownConditions(rule({}, [{ outcome: 'Free' }]))).toEqual([]);
  const item = rule({ ...MEMBER, answers2: 'Low, High' }, [
    { outcome: 'Free' },
    { when4: 'NL' },
  ]);
  expect(shownConditions(item)).toEqual([
    { number: 1, name: 'Member', answers: ['Yes', 'No'] },
    { number: 2, name: 'Condition 2', answers: ['Low', 'High'] },
    { number: 4, name: 'Condition 4', answers: [] },
  ]);
});

test('pasted cells go to the columns that show', () => {
  const item = rule({
    ...MEMBER,
    condition3: 'Channel',
    answers3: 'Shop, Web',
  });
  expect(paste(item, 'Free\tNo\tWeb').item.rows[0]).toMatchObject({
    outcome: 'Free',
    when1: 'No',
    when2: '',
    when3: 'Web',
  });
  expect(paste(item, 'Free\tNo\tWeb\tx').problem).toContain(
    'more than 3 cells',
  );
  // Before there is a condition, they go in order.
  expect(paste(rule({}), 'Free\tNo\tWeb').item.rows[0]).toMatchObject({
    when1: 'No',
    when2: 'Web',
  });
});

test('"Any" is only an answer for the condition that has it', () => {
  const item = rule({
    ...MEMBER,
    condition2: 'Seat',
    answers2: 'Any, Window',
  });
  expect(paste(item, 'Free\tany\tany').item.rows[0]).toMatchObject({
    when1: '',
    when2: 'any',
  });
  expect(paste(rule({}), 'Free\tAny').item.rows[0].when1).toBe('');
});

test('spaces around an answer are not shown', () => {
  const item = rule(MEMBER, [{ outcome: 'Free', when1: ' Maybe ' }]);
  expect(nextStep(item).message).toContain('Row 1 has "Maybe"');
  expect(sheet.worked.rows.rows['in words'](item, item.rows[0])).toBe(
    'Member is Maybe',
  );
});

test('combinations are counted as more than one', () => {
  expect(counts(rule(MEMBER))[1]).toEqual({
    id: 'combinations',
    count: 2,
    words: 'combinations',
  });
});

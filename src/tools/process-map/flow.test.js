import { describe, expect, test } from 'vitest';
import {
  countHandoffs,
  findEnding,
  isQuestion,
  listArrows,
  listLanes,
  listReached,
  placeOf,
} from './flow.js';
import { newStep } from './logic.js';
import { stepsOf } from './testSteps.js';

test('R3. a step is a question when it ends with a question mark', () => {
  const asks = (name) => isQuestion({ name });
  for (const name of ['Paid?', 'Paid?  ', 'Paid\uFF1F', 'Paid\u061F', '?']) {
    expect(asks(name)).toBe(true);
  }
  for (const name of ['Paid', 'Paid? Yes', '', ' ']) {
    expect(asks(name)).toBe(false);
  }
});

test('R3. "The next step" of the last one is the end', () => {
  const steps = stepsOf('A|x|3', 'B|x|end', 'C?|x|next|-');
  expect(placeOf(steps, 0, 'next')).toBe(2);
  expect(placeOf(steps, 1, 'next')).toBe(3);
  expect(placeOf(steps, 2, 'next')).toBe(3);
  expect(placeOf(steps, 0, 'ifNo')).toBeNull();
  expect(placeOf([newStep('a', { next: 'gone' })], 0, 'next')).toBeNull();
});

test('R5. a question has two arrows, and nothing chosen has none', () => {
  const steps = stepsOf('A|x|next|3', 'B?|x|end|1', 'C|x|-');
  expect(listArrows(steps)).toEqual([
    { from: 0, to: 1, answer: '' },
    { from: 1, to: 3, answer: 'Yes' },
    { from: 1, to: 0, answer: 'No' },
  ]);
});

describe('R5. Lanes', () => {
  test('are in the order they first appear, and nobody is last', () => {
    const steps = stepsOf('A', 'B| Sales  team', 'C|Stock', 'D|sales team ');
    expect(listLanes(steps)).toEqual({
      lanes: ['Sales team', 'Stock', 'Nobody yet'],
      laneOf: [2, 0, 1, 0],
      hasNobody: true,
    });
  });

  test('a space inside a word makes another one', () => {
    expect(listLanes(stepsOf('A|Ware house', 'B|Warehouse')).lanes).toEqual([
      'Ware house',
      'Warehouse',
    ]);
    expect(listLanes([])).toEqual({ lanes: [], laneOf: [], hasNobody: false });
  });
});

test.each([
  [2, ['A|Sales', 'B|Stock', 'C|Sales']],
  [0, ['A|Sales', 'B|sales ', 'C|Sales']],
  [0, ['A|Sales', 'B', 'C|Sales']],
  [0, ['A|Sales|end', 'B|Stock']],
  [1, ['A?|Sales|next|2', 'B|Stock']],
  [2, ['A?|Sales|next|3', 'B|Stock|end', 'C|Stock']],
  [0, ['A|Sales|end|2', 'B|Stock']],
])('R8. %i handoffs in %j', (count, lines) => {
  expect(countHandoffs(stepsOf(...lines))).toBe(count);
});

test('the steps are reached in order, and the ones that end are found', () => {
  const steps = stepsOf('A|x|3', 'B|x|end', 'C?|x|4|1', 'D|x|3', 'E|x|2');
  expect(listReached(steps)).toEqual([0, 2, 3]);
  expect([...findEnding(steps)].sort()).toEqual([1, 4]);
  expect(listReached([])).toEqual([]);
});

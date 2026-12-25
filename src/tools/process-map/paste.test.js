import { expect, test } from 'vitest';
import { createMap, newStep } from './logic.js';
import { addSeveral } from './paste.js';

const map = { ...createMap('m1', ''), steps: [newStep('s0')] };
const add = (text, to = map) => {
  let id = 0;
  return addSeveral(to, text, () => `new-${(id += 1)}`);
};

test('R6. a plain list gives steps that follow each other', () => {
  const after = add('Take the order\n\n  - Pack it  \n');
  expect(after.map.steps).toEqual([
    map.steps[0],
    newStep('new-1', { name: 'Take the order' }),
    newStep('new-2', { name: 'Pack it' }),
  ]);
  expect(after.ids).toEqual(['new-1', 'new-2']);
  expect(after.message).toBe('Added 2 steps.');
  expect(add('One').message).toBe('Added 1 step.');
});

test('R6. the numbers of a numbered list are not part of the steps', () => {
  const added = (text) => add(text).map.steps.slice(1);
  for (const text of [
    '1. One\n2. Two?\tx\t\t1',
    '1.\tOne\n\n2.\tTwo?\tx\t\t1',
  ]) {
    expect(added(text)).toEqual([
      newStep('new-1', { name: 'One' }),
      newStep('new-2', { name: 'Two?', who: 'x', ifNo: 'new-1' }),
    ]);
  }
  // Not numbers of a list.
  expect(added('3. floor\n1. floor').map(({ name }) => name)).toEqual([
    '3. floor',
    '1. floor',
  ]);
  expect(added('1.5 hours of baking')[0].name).toBe('1.5 hours of baking');
});

test('R6. only the numbers of a whole list go', () => {
  const names = (text) =>
    add(text)
      .map.steps.slice(1)
      .map(({ name }) => name);
  const numbers = Array.from({ length: 11 }, (_, index) => index + 1);
  expect(names(numbers.map((n) => `  ${n})  Do it`).join('\n'))).toEqual(
    numbers.map(() => 'Do it'),
  );
  for (const lines of [
    ['1. One', 'Two'],
    ['Floor 1. Clean', 'Floor 2. Clean'],
    ['A1. Clean', 'A2. Clean'],
  ]) {
    expect(names(lines.join('\n'))).toEqual(lines);
  }
});

test('R6. text at its limit is added', () => {
  const [name, who] = ['x'.repeat(120), 'y'.repeat(60)];
  expect(add(`${name}\t${who}`).map.steps[1]).toMatchObject({ name, who });
});

test('R6. cells go in the order on screen, and a number is a line', () => {
  const text =
    'Paid?\tSales\tstep 2\tThe end\n\n"Pack\nit"\tStock\t(not chosen yet)\t1\n(No name yet)\t\tThe next step';
  expect(add(text).map.steps.slice(1)).toEqual([
    newStep('new-1', {
      name: 'Paid?',
      who: 'Sales',
      next: 'new-2',
      ifNo: 'end',
    }),
    newStep('new-2', {
      name: 'Pack it',
      who: 'Stock',
      next: '',
      ifNo: 'new-1',
    }),
    newStep('new-3'),
  ]);
});

test('R6. one line that cannot be used names it and adds nothing', () => {
  expect(add('One\n\nTwo\tx\t3')).toEqual({
    problem: 'Line 2: There is no line 3 to go to. Nothing was added.',
  });
  expect(add('One\tx\t1').problem).toBe(
    'Line 1: It goes to itself. Nothing was added.',
  );
  expect(add('One\nTwo\tx\tlater').problem).toContain('Line 2: "later" is not');
  expect(add('x'.repeat(121)).problem).toBe(
    'Line 1: The step is 121 characters. The limit is 120. Nothing was added.',
  );
  expect(add(`One\t${'x'.repeat(61)}`).problem).toBe(
    'Line 1: "Who does it" is 61 characters. The limit is 60. Nothing was added.',
  );
  expect(add('a\t\t\t\textra').problem).toBe(
    'Line 1: There are more than 4 cells. Nothing was added.',
  );
  expect(add(' \n ').problem).toBe('There is nothing to add yet.');
});

test('R6. there are 60 steps at most', () => {
  const lines = (count) => Array(count).fill('Do it').join('\n');
  expect(add(lines(59)).map.steps).toHaveLength(60);
  expect(add(lines(60)).problem).toBe(
    'That would make 61 steps. The limit is 60. Nothing was added.',
  );
});

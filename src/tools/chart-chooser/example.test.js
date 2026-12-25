import { expect, test } from 'vitest';
import { CHOICES } from './advice.js';
import { exampleOf } from './example.js';

const cornersOf = ({ type, x, y, width, height, radius, points }) => {
  if (type === 'box')
    return [
      [x, y],
      [x + width, y + height],
    ];
  if (type === 'dot')
    return [
      [x - radius, y - radius],
      [x + radius, y + radius],
    ];
  return points ?? [[x, y]];
};

test.each(CHOICES)(
  'AC-18: the example of "%s" fits, and is always the same',
  (name) => {
    const { width, height, shapes } = exampleOf(name);
    // A phone has 320px for it.
    expect(width).toBeLessThanOrEqual(320);
    for (const [x, y] of shapes.flatMap(cornersOf)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(width);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(height);
    }
    // Something is drawn, and has its name beside it.
    expect(shapes.some(({ type }) => type !== 'text')).toBe(true);
    expect(shapes.some(({ type }) => type === 'text')).toBe(true);
    expect(exampleOf(name)).toEqual({ width, height, shapes });
  },
);

// Every bar beside its number: 1.8 wide for each.
test.each([
  ['Bars', 4],
  ['Grouped bars', 4],
  ['Bars with percentages', 4],
  ['Bars with a target line', 3],
  ['One bar with a target line', 1],
])('in "%s", every bar is as long as its number says', (name, count) => {
  const { shapes } = exampleOf(name);
  const bars = shapes.filter(({ type }) => type === 'box');
  const numbers = shapes
    .filter(({ type, text }) => type === 'text' && /^\d+%?$/.test(text))
    .map(({ text }) => parseInt(text, 10))
    .filter((number) => number < 1000);
  expect(bars).toHaveLength(count);
  expect(bars.map(({ width }) => Math.round(width / 1.8))).toEqual(numbers);
});

// Compares with the saved copy in __snapshots__. After a change on purpose, look at
// all the examples before saving a new copy.
test.each(CHOICES)('the drawing of "%s" has not changed', (name) => {
  expect(exampleOf(name)).toMatchSnapshot();
});

test('no two charts have the same example', () => {
  const all = CHOICES.map((name) => JSON.stringify(exampleOf(name)));
  expect(new Set(all).size).toBe(CHOICES.length);
});

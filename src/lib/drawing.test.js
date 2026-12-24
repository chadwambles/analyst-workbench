import { expect, test } from 'vitest';
import { wrap } from './drawing.js';

const measure = (text) => text.length * 7;

test('text wraps, and a word that is too long is broken', () => {
  expect(wrap('Take the order now', 70, measure)).toEqual([
    'Take the',
    'order now',
  ]);
  expect(wrap(`a ${'x'.repeat(25)} b`, 70, measure)).toEqual([
    'a',
    'xxxxxxxxxx',
    'xxxxxxxxxx',
    'xxxxx b',
  ]);
  expect(wrap(' ', 70, measure)).toEqual([]);
});

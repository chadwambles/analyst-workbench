import { expect, test } from 'vitest';
import { cutText } from './cutText.js';

test.each([
  ['abc', 5, 'abc'],
  ['abcdef', 3, 'abc'],
  ['a😀😀', 5, 'a😀😀'],
  ['a😀😀', 4, 'a😀'],
  ['a😀😀', 3, 'a😀'],
  ['', 3, ''],
])('the start of "%s", at most %i long', (text, limit, start) => {
  expect(cutText(text, limit)).toBe(start);
});

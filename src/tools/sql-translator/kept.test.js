import { expect, test } from 'vitest';
import { keeper } from './kept.js';

test('an answer is worked out once, and the ones used last are kept', () => {
  const keep = keeper(2);
  const worked = [];
  const ask = (key) =>
    keep(key, () => {
      worked.push(key);
      return `${key}!`;
    });
  expect(['a', 'b', 'a', 'c', 'a', 'b'].map(ask)).toEqual([
    'a!',
    'b!',
    'a!',
    'c!',
    'a!',
    'b!',
  ]);
  // "b" went when "c" came, because "a" was used after it.
  expect(worked).toEqual(['a', 'b', 'c', 'b']);
});

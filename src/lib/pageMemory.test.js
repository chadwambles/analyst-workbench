import { expect, test } from 'vitest';
import { createMemory } from './pageMemory.js';

test('keeps parts for each item, and tells who listens', () => {
  const memory = createMemory();
  let times = 0;
  const stop = memory.listen(() => {
    times += 1;
  });
  // The same object each time, or React would never stop.
  expect(memory.get('a')).toBe(memory.get('b'));
  memory.keep('a', { file: 1, lines: 2 });
  memory.keep('a', { lines: 3 });
  expect(memory.get('a')).toEqual({ file: 1, lines: 3 });
  expect(memory.get('a')).toBe(memory.get('a'));
  expect(memory.get('b')).toEqual({});
  expect(createMemory().get('a')).toEqual({});
  expect(times).toBe(2);
  stop();
  memory.keep('b', {});
  expect(times).toBe(2);
});

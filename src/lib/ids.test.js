import { expect, test } from 'vitest';
import { newId } from './ids.js';

test('ids are text and never repeat', () => {
  const ids = Array.from({ length: 1000 }, newId);
  expect(new Set(ids).size).toBe(1000);
  for (const id of ids) expect(id).toMatch(/^[0-9a-f-]{36}$/);
});

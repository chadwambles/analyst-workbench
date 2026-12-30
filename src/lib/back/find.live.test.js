import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { needs } from '../../tools/needs.js';
import { tools } from '../../tools/registry.js';
import { find, makeIndex } from './find.js';

// The same as at the end of find.test.js, with the tools that the live site has. How much
// a word counts depends on how many tools there are.
const index = makeIndex(tools, needs);
const share = (name) => {
  const real = JSON.parse(
    readFileSync(new URL(name, import.meta.url), 'utf8'),
  ).filter(({ tool }) => tools.some(({ id }) => id === tool));
  const right = real.filter(({ tool, need }) =>
    find(index, need)
      .slice(0, 3)
      .some(({ id }) => id === tool),
  );
  return right.length / real.length;
};

test('the needs that were learned from still find their tool', () => {
  expect(share('./needs-seen.json')).toBeGreaterThanOrEqual(0.95);
});

// AC-35.
test('most needs that nobody learned from find their tool', () => {
  expect(share('./needs-closed.json')).toBeGreaterThanOrEqual(0.7);
});

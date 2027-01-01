import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// Written by ai-checker before any code of this tool. When one of these fails, the
// questions were changed, and the accuracy test proves nothing any more.
test.each([
  [
    'open.json',
    '4f439e8545955591ee3f6a40a7155314ee085a759cf9b76cbb696f8331c2e706',
  ],
  [
    'closed.json',
    'ac79fa9ccb82ad52cf9727679a08b7162ea623ce92742a70744047a0957774e9',
  ],
])('%s is as it was written', (name, print) => {
  const file = readFileSync(new URL(name, import.meta.url));
  // Not the text, which a failing test would show.
  expect(createHash('sha256').update(file).digest('hex') === print).toBe(true);
});

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// Written before any code of this tool. When one of these fails, the questions
// were changed, and the accuracy test proves nothing any more.
test.each([
  [
    'open.json',
    'b737a1287b5ebe57c06b5ad63aac6253b62171f5266c7186a06c56e40f16393a',
  ],
  [
    'closed.json',
    '9c9f79ff0f03df454d5f7c37caf08c2f547653daa2c3933c00596047b114a46f',
  ],
])('%s is as it was written', (name, print) => {
  const file = readFileSync(new URL(name, import.meta.url));
  // Not the text, which a failing test would show.
  expect(createHash('sha256').update(file).digest('hex') === print).toBe(true);
});

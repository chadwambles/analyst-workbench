import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// Written before any code of this tool. When one of these fails, the questions
// were changed, and the accuracy test proves nothing any more.
test.each([
  [
    'open.json',
    '33ed31d5de2c3fd225e5662f4cc589cd7eabcbb5056fc9159e697d65c1cb7957',
  ],
  [
    'closed.json',
    'ccd0ffb6a1ff962c1bec3c0d5f8b098c5c49554e3b7604f0fd64197f9afd6424',
  ],
])('%s is as it was written', (name, print) => {
  const file = readFileSync(new URL(name, import.meta.url));
  // Not the text, which a failing test would show.
  expect(createHash('sha256').update(file).digest('hex') === print).toBe(true);
});

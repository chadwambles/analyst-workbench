import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// Written before any code that reads a formula. When one of these fails, the questions
// were changed, and the accuracy test proves nothing any more.
test.each([
  [
    'open.json',
    '76505678e6e37e347aa644c648a24053d2caed561285d9ac81dc5268dfad972b',
  ],
  [
    'closed.json',
    '9bd76d55af7a79a8160274c0ca97638be7f3a8685d51c54c043019d7d04e5455',
  ],
])('%s is as it was written', (name, print) => {
  const file = readFileSync(new URL(name, import.meta.url));
  // Not the text, which a failing test would show.
  expect(createHash('sha256').update(file).digest('hex') === print).toBe(true);
});

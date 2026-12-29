import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// Written before any code that reads questions. When one of these fails, the questions
// were changed, and the accuracy test proves nothing any more.
test.each([
  [
    'databases.json',
    'a77ac129de00ad5cd6e57b3ae0b2d87a11586359f556b4c2e25d53e3bb5406d4',
  ],
  [
    'open.json',
    'abb5d239b860b16d5dfdfa3006e40a2ee516bc80af77f38c4cbea644c9d26c65',
  ],
  [
    'closed.json',
    '9632a20a5413e845425b748fb369637032b165f2c422fd8ddd5393cf99dc4ddd',
  ],
])('%s is as it was written', (name, print) => {
  const file = readFileSync(new URL(name, import.meta.url));
  // Not the text, which a failing test would show.
  expect(createHash('sha256').update(file).digest('hex') === print).toBe(true);
});

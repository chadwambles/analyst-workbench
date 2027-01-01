import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// Written before any code of this tool. When one of these fails, the questions
// were changed, and the accuracy test proves nothing any more.
test.each([
  [
    'open.json',
    '61590e82aa946f12fcc9e2cfaa7f30a8355dce014577b0eddef1bb328b27ec5d',
  ],
  [
    'closed.json',
    '2b4097c25642bb48f2dc73852260a5a48306e1a47a47982cf376b9279dc1c991',
  ],
])('%s is as it was written', (name, print) => {
  const file = readFileSync(new URL(name, import.meta.url));
  // Not the text, which a failing test would show.
  expect(createHash('sha256').update(file).digest('hex') === print).toBe(true);
});

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// Written by ai-checker before any code of this tool. When one of these fails, the
// questions were changed, and the accuracy test proves nothing any more.
test.each([
  [
    'open.json',
    '127998df20d6c0ddbeb715143504ec7fcc344d9c9415ea5425e433508dd14dbe',
  ],
  [
    'closed.json',
    '5232a3e8754b468dc61b14d24be44840b6b253b565339c912f8d47476a27b4f5',
  ],
])('%s is as it was written', (name, print) => {
  const file = readFileSync(new URL(name, import.meta.url));
  // Not the text, which a failing test would show.
  expect(createHash('sha256').update(file).digest('hex') === print).toBe(true);
});

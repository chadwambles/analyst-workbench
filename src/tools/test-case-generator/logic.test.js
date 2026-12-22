import { expect, test } from 'vitest';
import { CSV_COLUMNS, STATUSES } from './logic.js';

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(STATUSES).size).toBe(STATUSES.length);
  expect(STATUSES.at(-1)).toBe('Ready');
});

// Write each one in its step, before the code.
test.todo('R1. Status of a test set (step 4.2)');
test.todo('R2. Title (step 4.2)');
test.todo('R3. Drafting cases (step 4.2)');
test.todo('R4. Limits (step 4.2)');
test.todo('R5. The callout (step 4.5)');
test.todo('R6. Counts (step 4.2)');
test.todo('R7. Adding a case by hand (step 4.5)');
test.todo('R8. Deleting (step 4.6)');

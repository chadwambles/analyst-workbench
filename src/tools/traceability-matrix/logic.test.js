import { expect, test } from 'vitest';
import { CSV_COLUMNS, STATUSES } from './logic.js';

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(STATUSES).size).toBe(STATUSES.length);
  expect(STATUSES.at(-1)).toBe('Ready');
});

// Write these first, then the code. Remove the ones that are not about logic.
test.todo('R1. Status of a matrix');
test.todo('R2. Title');
test.todo('R3. References');
test.todo('R4. Links');
test.todo('R5. The matrix');
test.todo('R6. Adding rows');
test.todo('R7. The callout');
test.todo('R8. Counts');
test.todo('R9. Deleting');
test.todo('R10. Saving');
test.todo('R11. Sample matrices');
test.todo('R12. Import');
test.todo('R13. Agent instructions and skill');

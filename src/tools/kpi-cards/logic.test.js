import { expect, test } from 'vitest';
import { CSV_COLUMNS, STATUSES } from './logic.js';

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(STATUSES).size).toBe(STATUSES.length);
  expect(STATUSES.at(-1)).toBe('Ready');
});

// Write these first, then the code. Remove the ones that are not about logic.
test.todo('R1. Status of a card');
test.todo('R2. Title');
test.todo('R3. The fields');
test.todo('R4. The numbers');
test.todo('R5. The finished card');
test.todo('R6. The callout');
test.todo('R7. Counts');
test.todo('R8. Deleting');
test.todo('R9. Saving');
test.todo('R10. Sample cards');
test.todo('R11. Import');
test.todo('R12. Agent instructions and skill');

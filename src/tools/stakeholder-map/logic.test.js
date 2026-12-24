import { expect, test } from 'vitest';
import { CSV_COLUMNS, STATUSES } from './logic.js';

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(STATUSES).size).toBe(STATUSES.length);
  expect(STATUSES.at(-1)).toBe('Ready');
});

// Write these first, then the code. Remove the ones that are not about logic.
test.todo('R1. Status of a map');
test.todo('R2. Title');
test.todo('R3. The people');
test.todo('R4. The map');
test.todo('R5. Adding people');
test.todo('R6. The callout');
test.todo('R7. Counts');
test.todo('R8. Deleting');
test.todo('R9. Saving');
test.todo('R10. Sample maps');
test.todo('R11. Import');
test.todo('R12. Agent instructions and skill');

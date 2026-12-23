import { expect, test } from 'vitest';
import { CSV_COLUMNS, STATUSES } from './logic.js';

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(STATUSES).size).toBe(STATUSES.length);
  expect(STATUSES.at(-1)).toBe('Ready');
});

// Write these first, then the code. Remove the ones that are not about logic.
test.todo('R1. Status of a table');
test.todo('R2. Title');
test.todo('R3. Names');
test.todo('R4. Type and "Needed"');
test.todo('R5. Allowed values');
test.todo('R6. "Found in"');
test.todo('R7. The checks');
test.todo('R8. The SQL');
test.todo('R9. Adding columns');
test.todo('R10. The callout');
test.todo('R11. Counts');
test.todo('R12. Deleting');
test.todo('R13. Saving');
test.todo('R14. Sample tables');
test.todo('R15. Import');
test.todo('R16. Agent instructions and skill');

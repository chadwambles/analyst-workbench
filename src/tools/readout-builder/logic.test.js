import { expect, test } from 'vitest';
import { CSV_COLUMNS, STATUSES } from './logic.js';

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(STATUSES).size).toBe(STATUSES.length);
  expect(STATUSES.at(-1)).toBe('Ready');
});

// Write these first, then the code. Remove the ones that are not about logic.
test.todo('R1. Status of a readout');
test.todo('R2. Title');
test.todo('R3. The facts');
test.todo('R4. The two reasons');
test.todo('R5. What you need, the bottom line and the date');
test.todo('R6. The two versions');
test.todo('R7. Copying a version');
test.todo('R8. Adding facts');
test.todo('R9. The callout');
test.todo('R10. Counts');
test.todo('R11. Deleting');
test.todo('R12. Saving');
test.todo('R13. Sample readouts');
test.todo('R14. Import');
test.todo('R15. Agent instructions and skill');

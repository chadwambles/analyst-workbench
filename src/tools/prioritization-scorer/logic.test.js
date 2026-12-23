import { expect, test } from 'vitest';
import { CSV_COLUMNS, STATUSES } from './logic.js';

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(STATUSES).size).toBe(STATUSES.length);
  expect(STATUSES.at(-1)).toBe('Ready');
});

// Write these first, then the code. Remove the ones that are not about logic.
test.todo('R1. Status of a ranking');
test.todo('R2. Title');
test.todo('R3. The method');
test.todo('R4. RICE');
test.todo('R5. WSJF');
test.todo('R6. The order');
test.todo('R7. MoSCoW');
test.todo('R8. Reasons');
test.todo('R9. Adding options');
test.todo('R10. The callout');
test.todo('R11. Counts');
test.todo('R12. Deleting');
test.todo('R13. Saving');
test.todo('R14. Sample rankings');
test.todo('R15. Import');
test.todo('R16. Agent instructions and skill');

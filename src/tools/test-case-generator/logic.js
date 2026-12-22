// The rules from specs/test-case-generator.md. Nothing here changes the work it is given.
// Functions that edit return a new copy.

export const TITLE_LIMIT = 80;
export const UNTITLED = 'Untitled test set';

// R1. In order. The first one that fits wins.
export const STATUSES = [
  'Say what you are testing',
  'No cases yet',
  'No negative case yet',
  'No positive case yet',
  'No boundary case yet',
  'Finish the cases',
  'Ready',
];

// The whole tool's data: { sets, selectedId }.
export const EMPTY = { sets: [], selectedId: null };

export const CSV_COLUMNS = [
  'test set',
  'rule',
  'kind',
  'set up',
  'steps',
  'test data',
  'expected result',
  'status',
  'set number',
].map((key) => ({ key, label: key }));

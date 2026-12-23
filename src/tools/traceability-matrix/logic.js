// The rules from specs/traceability-matrix.md. Nothing here changes the work it is given.
// Functions that edit return a new copy.

export const TITLE_LIMIT = 80;
export const UNTITLED = 'Untitled matrix';

// R1. In order. The first one that fits wins.
export const STATUSES = [
  'No requirements yet',
  'Finish the rows',
  'Fix a link',
  'Requirement not covered',
  'Story with no requirement',
  'Story with no test',
  'Test that checks nothing',
  'Ready',
];

// The whole tool's data: { matrices, selectedId }.
export const EMPTY = { matrices: [], selectedId: null };

export const CSV_COLUMNS = [
  'matrix',
  'kind',
  'reference',
  'text',
  'links to',
  'left out because',
  'gap',
  'matrix number',
].map((key) => ({ key, label: key }));

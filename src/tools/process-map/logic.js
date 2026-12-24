// The rules from specs/process-map.md. Nothing here changes the work it is given.
// Functions that edit return a new copy.

export const TITLE_LIMIT = 80;
export const UNTITLED = 'Untitled map';

// R1. In order. The first one that fits wins.
export const STATUSES = [
  'No steps yet',
  'Finish the steps',
  'Add another step',
  'Say who does it',
  'Say what comes next',
  'Finish the questions',
  'Connect every step',
  'Give every path an end',
  'Ask what can go wrong',
  'Ready',
];

// The whole tool's data: { maps, selectedId }.
export const EMPTY = { maps: [], selectedId: null };

export const CSV_COLUMNS = [
  'map',
  'step number',
  'step',
  'who does it',
  'next',
  'if no',
  'why nothing can go wrong',
  'missing',
  'map number',
].map((key) => ({ key, label: key }));

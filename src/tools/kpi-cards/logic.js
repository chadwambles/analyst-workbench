// The rules from specs/kpi-cards.md. Nothing here changes the work it is given.
// Functions that edit return a new copy.

export const TITLE_LIMIT = 80;
export const UNTITLED = 'Untitled card';

// R1. In order. The first one that fits wins.
export const STATUSES = [
  'Name the measure',
  'Say how it is worked out',
  'Say what is left out',
  'Say where it comes from',
  'Fix a number',
  'Measure the baseline',
  'Set the target',
  'Check the target',
  'Say who owns it',
  'Ask what could get worse',
  'Ready',
];

// The whole tool's data: { cards, selectedId }.
export const EMPTY = { cards: [], selectedId: null };

export const CSV_COLUMNS = [
  'measure',
  'kind',
  'what is measured',
  'out of',
  'unit',
  'left out',
  'source',
  'one number for each',
  'better',
  'baseline',
  'baseline from',
  'target',
  'reach it by',
  'owner',
  'what could get worse',
  'change',
  'missing',
].map((key) => ({ key, label: key }));

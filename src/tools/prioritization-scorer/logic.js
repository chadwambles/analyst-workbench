// The rules from specs/prioritization-scorer.md. Nothing here changes the work it is given.
// Functions that edit return a new copy.

export const TITLE_LIMIT = 80;
export const UNTITLED = 'Untitled ranking';

// R1. In order. The first one that fits wins.
export const STATUSES = [
  'No options yet',
  'Finish the options',
  'Add another option',
  'Fix a number',
  'Score every option',
  'Say what reach counts',
  'Start each score at 1',
  'Everything is left out',
  'Too many Musts',
  'Score with no reason',
  'Ready',
];

// The whole tool's data: { rankings, selectedId }.
export const EMPTY = { rankings: [], selectedId: null };

export const CSV_COLUMNS = [
  'ranking',
  'method',
  'reach counts',
  'option',
  'reach',
  'impact',
  'confidence',
  'effort',
  'value',
  'urgency',
  'risk',
  'job size',
  'group',
  'moscow effort',
  'why more than 60%',
  'why',
  'rank',
  'score',
  'missing',
  'ranking number',
].map((key) => ({ key, label: key }));

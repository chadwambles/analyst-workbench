// The rules from specs/stakeholder-map.md. Nothing here changes the work it is given.
// Functions that edit return a new copy.

export const TITLE_LIMIT = 80;
export const UNTITLED = 'Untitled map';

// R1. In order. The first one that fits wins.
export const STATUSES = [
  'No people yet',
  'Finish the people',
  'Add another person',
  'Place every person',
  'Ask who has no say',
  'Say what you believe',
  'Say how to test it',
  'Finish the results',
  'Ready',
];

// The whole tool's data: { maps, selectedId }.
export const EMPTY = { maps: [], selectedId: null };

export const CSV_COLUMNS = [
  'map',
  'person',
  'influence',
  'interest',
  'belief',
  'test',
  'result',
  'found',
  'why nobody to keep informed',
  'group',
  'missing',
  'map number',
].map((key) => ({ key, label: key }));

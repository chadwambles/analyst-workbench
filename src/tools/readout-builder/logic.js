// The rules from specs/readout-builder.md. Nothing here changes the work it is given.
// Functions that edit return a new copy.

export const TITLE_LIMIT = 80;
export const UNTITLED = 'Untitled readout';

// R1. In order. The first one that fits wins.
export const STATUSES = [
  'Name the readout',
  'No facts yet',
  'Finish the facts',
  'Ask what is going wrong',
  'Give both some facts',
  'Tell both about the problem',
  'Say what it means',
  'Say what you need',
  'Write the bottom line',
  'Say when it is from',
  'Ready',
];

// The whole tool's data: { readouts, selectedId }.
export const EMPTY = { readouts: [], selectedId: null };

export const CSV_COLUMNS = [
  'readout',
  'fact',
  'kind',
  'who gets it',
  'for the sponsor',
  'for the team',
  'as of',
  'bottom line',
  'needed from the sponsor',
  'what exactly',
  'by when',
  'why there is no problem',
  'why only one hears about a problem',
  'missing',
  'readout number',
].map((key) => ({ key, label: key }));

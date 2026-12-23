// The words for each kind of check, in the order the kinds are offered.
export const KINDS = {
  allow: 'It allows',
  refuse: 'It refuses',
  edge: 'Edge case',
};

// The same, with the color of each one's Pill.
export const KIND_PILLS = Object.fromEntries(
  Object.entries(KINDS).map(([kind, words]) => [kind, { words, color: kind }]),
);

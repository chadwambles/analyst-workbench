// The words for each kind of check, in the order the kinds are offered.
export const KINDS = {
  allow: 'It allows',
  refuse: 'It refuses',
  edge: 'Edge case',
};

// The same, as a table takes them.
export const KIND_WORDS = Object.fromEntries(
  Object.entries(KINDS).map(([kind, words]) => [kind, { words }]),
);

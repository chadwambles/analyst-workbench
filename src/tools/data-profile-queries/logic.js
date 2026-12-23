// The rules from specs/data-profile-queries.md. Nothing here changes the work it is given.
// Functions that edit return a new copy.

export const TITLE_LIMIT = 80;
export const UNTITLED = 'Untitled table';

// R1. In order. The first one that fits wins.
export const STATUSES = [
  'Name the table',
  'No columns yet',
  'Finish the columns',
  'Fix a column',
  'Nothing makes a row unique',
  'No limit on a number or date',
  'Column with no rule',
  'Ready',
];

// The whole tool's data: { tables, selectedId }.
export const EMPTY = { tables: [], selectedId: null };

export const CSV_COLUMNS = [
  'table',
  'name in the database',
  'database',
  'column',
  'type',
  'needed',
  'allowed values',
  'found in',
  'not checked because',
  'missing',
  'table number',
].map((key) => ({ key, label: key }));

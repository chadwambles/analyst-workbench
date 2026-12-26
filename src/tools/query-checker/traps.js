// The 13 traps, in words. Rules R9 and R10 in specs/query-checker.md. check.js finds
// them.
const trap = (id, name, why, check) => ({ id, name, why, check });

export const TRAPS = [
  trap(
    'nowhere',
    'Every row changes',
    'Without WHERE, this changes the whole table.',
    'Run a SELECT with the same WHERE first, and count the rows.',
  ),
  trap(
    'notin',
    'NOT IN can return nothing',
    'One empty value in the list, and you get no rows at all.',
    'Can that column be empty? Add WHERE ... IS NOT NULL inside the brackets, or use NOT EXISTS.',
  ),
  trap(
    'null',
    '= NULL is never true',
    'Nothing is equal to NULL, not even NULL. This never matches a row.',
    'Use IS NULL or IS NOT NULL.',
  ),
  trap(
    'lastday',
    'A date range can miss most of its last day',
    'If the column has a time, everything after midnight on the last day is left out.',
    'Does the column have a time? Then use >= the first day and < the day after the last.',
  ),
  trap(
    'leftjoin',
    'A left join that acts like an inner join',
    'The WHERE takes out the rows that LEFT JOIN kept, because their values are empty.',
    'Do you want the rows without a match? Then move the condition to ON.',
  ),
  trap(
    'nolink',
    'Tables with nothing between them',
    'Every row of one table is paired with every row of the other.',
    'Add the columns that belong together, or write CROSS JOIN if you mean it.',
  ),
  trap(
    'andor',
    'AND goes before OR',
    'a OR b AND c means a OR (b AND c).',
    'Put brackets around what belongs together.',
  ),
  trap(
    'zero',
    'Dividing by zero',
    'One zero stops the whole query, or leaves the result empty in MySQL.',
    'Can it be 0? Use NULLIF(..., 0).',
  ),
  trap(
    'whole',
    'Whole numbers lose their decimals',
    'In this database, 1 / 2 is 0.',
    'Multiply by 1.0 first.',
  ),
  trap(
    'limit',
    'A row limit without an order',
    'The database picks which rows you get, and can pick others next time.',
    'Add ORDER BY, with a column that decides.',
  ),
  trap(
    'distinct',
    'DISTINCT can hide repeated rows',
    'The join may repeat rows, and a SUM or COUNT elsewhere would still count them twice.',
    'Take DISTINCT out and count the rows. Which join repeats them?',
  ),
  trap(
    'union',
    'UNION drops rows that are the same',
    'Two rows that happen to be the same become one, so totals can come out too low. It is also slower.',
    'Do you want that? If not, use UNION ALL.',
  ),
  trap(
    'star',
    'SELECT * takes every column',
    'When someone adds or moves a column, your result changes too.',
    'Name the columns you need.',
  ),
];

// What is in the way of checking. "what" is a quote, a comment or a bracket.
export const openTrap = (what) =>
  trap(
    'open',
    `The ${what} is never closed`,
    what === 'bracket'
      ? 'A part of the query may be missing.'
      : 'Nothing after it was checked.',
    `Find where the ${what} should end.`,
  );
export const CLOSED = trap(
  'closed',
  'A bracket closes that was never opened',
  'A part of the query may be missing.',
  'Find where the bracket should open.',
);
export const NOT_SQL = trap(
  'nosql',
  "This doesn't look like SQL",
  'There is no SELECT, INSERT, UPDATE or DELETE in it.',
  'Paste the whole query.',
);

const byId = Object.fromEntries(TRAPS.map((one) => [one.id, one]));
export const DELETED = {
  ...byId.nowhere,
  name: 'Every row is deleted',
  why: 'Without WHERE, this empties the whole table.',
};
export const trapFor = (id, verb) =>
  id === 'nowhere' && verb === 'DELETE' ? DELETED : byId[id];
export const orderOf = (id) => TRAPS.findIndex((one) => one.id === id);

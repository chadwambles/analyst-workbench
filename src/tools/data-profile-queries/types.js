// Reads the words for a type, "Needed" and the database, from a pasted table, a
// statement or a file. Rules R4, R9 and R15 in specs/data-profile-queries.md.

import { byWords, plain, readType } from '../../lib/sql/types.js';
import { DATABASES, NEEDED } from './values.js';

export { readType };

// An empty one gets the choice that a new column or table has. null: not known.
export const readNeeded = (text) =>
  plain(text) ? byWords(NEEDED, plain(text)) : 'optional';

export function readDatabase(text) {
  if (!plain(text)) return 'postgresql';
  return Object.hasOwn(DATABASES, plain(text))
    ? plain(text)
    : byWords(
        Object.fromEntries(
          Object.entries(DATABASES).map(([id, one]) => [id, one.words]),
        ),
        plain(text),
      );
}

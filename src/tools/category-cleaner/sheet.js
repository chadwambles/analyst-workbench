// What a cleanup holds. logic.js adds what is asked about it.
import { DATABASES } from '../../lib/sqlNames.js';

export const shape = {
  key: 'cleanups',
  item: 'cleanup',
  items: 'cleanups',
  untitled: 'Untitled cleanup',
  column: 'cleanup',
  example: 'Cities',
  fields: {
    table: { name: 'table', limit: 200 },
    column: { name: 'column', limit: 200 },
    database: {
      name: 'database',
      choices: Object.fromEntries(
        Object.entries(DATABASES).map(([id, { words }]) => [id, words]),
      ),
      start: 'postgresql',
    },
    twins: { name: 'why both names can stay', limit: 200 },
    file: { name: 'read from', limit: 400 },
  },
  tables: {
    spellings: {
      item: 'spelling',
      items: 'spellings',
      limit: 500,
      parts: {
        spelling: { name: 'spelling', limit: 200 },
        count: { name: 'how often', limit: 9, isNumber: true },
        group: { name: 'group', limit: 200 },
      },
    },
  },
};

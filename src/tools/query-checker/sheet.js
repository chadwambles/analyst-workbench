// What a query holds: its lines, each with a reason why it's fine. logic.js adds
// what is asked about it.
import { DATABASES } from '../../lib/sqlNames.js';
import { MOST_LETTERS, MOST_LINES } from '../../lib/sql/lines.js';

export const shape = {
  key: 'queries',
  item: 'query',
  items: 'queries',
  untitled: 'Untitled query',
  column: 'query',
  example: 'Orders in May',
  fields: {
    database: {
      name: 'database',
      choices: Object.fromEntries(
        Object.entries(DATABASES).map(([id, { words }]) => [id, words]),
      ),
      start: 'postgresql',
    },
  },
  tables: {
    lines: {
      item: 'line',
      items: 'lines',
      limit: MOST_LINES,
      parts: {
        text: { name: 'line', limit: MOST_LETTERS },
        indent: { name: 'spaces in front', limit: 3, isNumber: true },
        why: { name: "why that's fine", limit: 200 },
      },
    },
  },
};

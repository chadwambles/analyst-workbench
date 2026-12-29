// What a translation holds. logic.js adds what is asked about it.
import { DATABASES } from '../../lib/sqlNames.js';
import {
  MOST_LETTERS,
  MOST_LINES,
  splitLines,
  toText,
} from '../../lib/sql/lines.js';
import { firstFields, lastFields, more, moreTables } from './shape.previews.js';

export const shape = {
  key: 'translations',
  item: 'translation',
  items: 'translations',
  untitled: 'Untitled translation',
  column: 'translation',
  example: 'Paid orders by region',
  main: 'lines',
  ...more,
  fields: {
    ...firstFields,
    database: {
      name: 'database',
      choices: Object.fromEntries(
        Object.entries(DATABASES).map(([id, { words }]) => [id, words]),
      ),
      start: 'postgresql',
    },
    ...lastFields,
  },
  tables: {
    lines: {
      item: 'line',
      items: 'lines',
      limit: MOST_LINES,
      code: { language: 'sql', toText, toRows: splitLines },
      parts: {
        text: { name: 'line', limit: MOST_LETTERS },
        indent: {
          name: 'spaces in front',
          limit: 3,
          isNumber: true,
          isWhole: true,
        },
      },
    },
    ...moreTables,
  },
};

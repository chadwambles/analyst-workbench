// What a query holds. logic.js adds what is asked about it.
import { DATABASES } from '../../lib/sqlNames.js';

export const WANTS = {
  total: 'A running total',
  rank: 'A rank',
  before: 'The row before',
  average: 'A moving average',
  share: 'A share of the total',
};
export const WAYS = {
  up: 'Lowest or oldest first',
  down: 'Highest or newest first',
};

export const shape = {
  key: 'queries',
  item: 'query',
  items: 'queries',
  untitled: 'Untitled query',
  column: 'query',
  example: 'Running total for each region',
  fields: {
    want: { name: 'what you want', choices: WANTS },
    table: { name: 'table', limit: 200 },
    value: { name: 'column with the number', limit: 100 },
    back: { name: 'rows back', limit: 5, isNumber: true, start: '1' },
    show: {
      name: 'what to show',
      choices: {
        value: 'The number in that row',
        change: 'How much it changed since',
      },
      start: 'value',
    },
    size: { name: 'rows in the average', limit: 5, isNumber: true, start: '3' },
    short: {
      name: 'the first rows',
      choices: { there: 'Average what is there', empty: 'Leave them empty' },
      start: 'there',
    },
    top: { name: 'keep only the first', limit: 7, isNumber: true },
    again: {
      name: 'start again',
      choices: {
        no: 'No, it goes on over all rows',
        yes: 'Yes, for each group',
      },
    },
    restart: { name: 'start again for each', limit: 300 },
    ties: {
      name: 'ties',
      choices: {
        never: 'No',
        same: 'Yes, and they get the same result',
        any: 'Yes, and either one can come first',
      },
    },
    after: {
      name: 'after two in first place',
      choices: {
        skip: '3, one place is skipped',
        next: '2, no place is skipped',
      },
      start: 'skip',
    },
    why: { name: "why that's fine", limit: 200 },
    database: {
      name: 'database',
      choices: Object.fromEntries(
        Object.entries(DATABASES).map(([id, { words }]) => [id, words]),
      ),
      start: 'postgresql',
    },
  },
  tables: {
    order: {
      item: 'column',
      items: 'columns',
      limit: 5,
      parts: {
        name: { name: 'column', limit: 100 },
        way: {
          name: 'which comes first',
          choices: WAYS,
          start: 'up',
          also: { asc: 'up', desc: 'down' },
        },
      },
    },
  },
};

// What a translation holds. logic.js adds what is asked about it.
import { DATABASES } from '../../lib/sqlNames.js';
import {
  MOST_LETTERS,
  MOST_LINES,
  splitLines,
  toText,
} from '../../lib/sql/lines.js';

export const MOST_QUESTION = 500;
export const DIRECTIONS = { sql: 'SQL', words: 'A question' };
export const TYPES = {
  text: 'Text',
  number: 'Number',
  date: 'Date',
  time: 'Date and time',
  yesno: 'Yes or no',
  other: 'Other',
};

export const shape = {
  key: 'translations',
  item: 'translation',
  items: 'translations',
  untitled: 'Untitled translation',
  column: 'translation',
  example: 'Paid orders by region',
  main: 'lines',
  fields: {
    direction: { name: 'starts from', choices: DIRECTIONS, start: 'sql' },
    database: {
      name: 'database',
      choices: Object.fromEntries(
        Object.entries(DATABASES).map(([id, { words }]) => [id, words]),
      ),
      start: 'postgresql',
    },
    question: { name: 'question', limit: MOST_QUESTION },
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
    tables: {
      item: 'table',
      items: 'tables',
      limit: 20,
      parts: {
        name: { name: 'table', limit: 100 },
        row: { name: 'one row is', limit: 60 },
        also: { name: 'also called', limit: 200, isLater: true },
      },
    },
    columns: {
      item: 'column',
      items: 'columns',
      limit: 300,
      parts: {
        table: {
          name: 'table',
          rowOf: 'tables',
          isName: true,
          goesToo: true,
        },
        name: { name: 'column', limit: 100 },
        type: { name: 'type', choices: TYPES, start: 'text' },
        key: { name: 'key', choices: { no: 'No', key: 'Key' }, start: 'no' },
        to: { name: 'links to', limit: 200 },
        also: { name: 'also called', limit: 200 },
        values: { name: 'values it can have', limit: 500 },
      },
    },
    answers: {
      item: 'answer',
      items: 'answers',
      limit: 50,
      parts: {
        words: { name: 'your words', limit: 200 },
        means: { name: 'read as', limit: 300 },
      },
    },
  },
};

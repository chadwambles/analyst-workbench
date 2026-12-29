// What a translation from a question holds. shape.live.js is its twin for the live
// site, where translations only start from SQL. isNew: work and files from the live
// site don't have it.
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

export const firstFields = {
  direction: {
    name: 'starts from',
    choices: DIRECTIONS,
    start: 'sql',
    isNew: true,
  },
};
export const lastFields = {
  question: { name: 'question', limit: MOST_QUESTION, isNew: true },
};
export const moreTables = {
  tables: {
    item: 'table',
    items: 'tables',
    limit: 20,
    isNew: true,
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
    isNew: true,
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
    isNew: true,
    parts: {
      words: { name: 'your words', limit: 200 },
      means: { name: 'read as', limit: 300 },
    },
  },
};
export const more = {};

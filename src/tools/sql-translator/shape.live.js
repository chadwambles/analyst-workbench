// The twin of shape.previews.js. Rule R23 in specs/sql-translator.md: a translation
// from a question is named and left out, and nothing else tells of them.
export const firstFields = {};
export const lastFields = {};
export const moreTables = {};

export const more = {
  // Files say "line 1", also with one table, so they open where there are more.
  saysRow: true,
  closed: {
    isIn: ({ direction }) => direction === 'words',
    why: 'This starts from a question. Only SQL can be translated here, so it is left out.',
    inBackup: (number) =>
      `This backup has ${number === 1 ? '1 translation that starts' : `${number} translations that start`} from a question. Only SQL can be translated here. Nothing has changed.`,
    // How a file says it, and what else such a file has.
    field: { name: 'starts from', choices: { sql: 'SQL' }, start: 'sql' },
    says: ['A question', 'words'],
    headings: ['tables', 'columns', 'answers'],
    columns:
      'question,table,one row is,column,type,key,links to,also called,values it can have,your words,read as'.split(
        ',',
      ),
    // What a translation from SQL has there. An empty list is '' as text.
    drop: {
      direction: 'sql',
      question: '',
      tables: '',
      columns: '',
      answers: '',
    },
  },
};

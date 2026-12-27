// What a table diagram holds. logic.js adds what is asked about it.
export const LINKS = {
  many: 'Many to one',
  one: 'One to one',
  both: 'Many to many',
};

export const shape = {
  key: 'diagrams',
  item: 'diagram',
  items: 'diagrams',
  untitled: 'Untitled diagram',
  column: 'diagram',
  example: 'Online store',
  fields: {},
  tables: {
    columns: {
      item: 'column',
      items: 'columns',
      limit: 300,
      parts: {
        table: { name: 'table', limit: 100 },
        name: { name: 'column', limit: 100 },
        key: {
          name: 'key',
          choices: { no: 'No', key: 'Key' },
          start: 'no',
          also: { yes: 'key', true: 'key', 'primary key': 'key', false: 'no' },
        },
        to: { name: 'links to', limit: 200 },
        link: {
          name: 'kind of link',
          choices: LINKS,
          start: 'many',
          also: { many: 'many', one: 'one', both: 'both' },
        },
        why: { name: "why it's fine", limit: 200 },
      },
    },
  },
};

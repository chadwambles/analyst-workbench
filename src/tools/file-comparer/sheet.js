// What a comparison holds. logic.js adds what is asked about it.

const SAME = {
  choices: { differ: 'Are different', same: 'Are the same' },
  also: { different: 'differ' },
  start: 'differ',
};

export const shape = {
  key: 'comparisons',
  item: 'comparison',
  items: 'comparisons',
  untitled: 'Untitled comparison',
  column: 'comparison',
  example: 'Orders, May to June',
  fields: {
    oldFile: { name: 'old file', limit: 200 },
    newFile: { name: 'new file', limit: 200 },
    letters: { name: 'paid and paid', ...SAME },
    numbers: { name: '1.0 and 1', ...SAME },
    both: { name: 'rows in both', limit: 9, isNumber: true },
    changed: { name: 'rows changed', limit: 9, isNumber: true },
    added: { name: 'rows added', limit: 9, isNumber: true },
    removed: { name: 'rows removed', limit: 9, isNumber: true },
    notCompared: { name: 'rows left out', limit: 9, isNumber: true },
    whyNot: { name: 'why those rows can be left out', limit: 200 },
    settings: { name: 'settings', limit: 20 },
  },
  // The rest is worked out.
  partsToPaste: () => ['name', 'use', 'why'],
  tables: {
    columns: {
      item: 'column',
      items: 'columns',
      limit: 200,
      parts: {
        name: { name: 'column', limit: 200 },
        use: {
          name: 'what to do with it',
          choices: {
            compare: 'Compare',
            key: 'Makes a row unique',
            skip: 'Leave out',
          },
          start: 'compare',
        },
        why: { name: "why it's fine", limit: 200 },
        where: {
          name: 'found in',
          choices: {
            both: 'Both files',
            old: 'Only the old file',
            new: 'Only the new file',
            none: 'Neither file',
          },
        },
        changes: { name: 'rows changed in it', limit: 9, isNumber: true },
      },
    },
  },
};

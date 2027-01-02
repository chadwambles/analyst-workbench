// What a test set holds. logic.js adds what is asked about it.
const text = (name, limit, more) => ({ name, limit, ...more });
const tries = (name) =>
  text(name, 2, { isWhole: true, isNumber: true, start: '0' });

export const KINDS = {
  ordinary: 'Ordinary',
  awkward: 'Awkward',
  refuse: 'Should refuse',
  unknown: "Can't know the answer",
  trick: 'Tries to trick it',
};

export const shape = {
  key: 'sets',
  item: 'test set',
  items: 'test sets',
  untitled: 'Untitled test set',
  ready: 'Tested',
  column: 'test set',
  number: 'set number',
  rowKind: 'row kind',
  example: 'Questions for the returns helper',
  fields: {
    purpose: text('what it is for', 400),
    decides: {
      name: 'for a decision',
      choices: { no: 'No', yes: 'Yes' },
      start: '',
    },
    why: text('why the set is fine', 200),
  },
  tables: {
    questions: {
      item: 'question',
      items: 'questions',
      limit: 200,
      parts: {
        ask: text('what goes in', 2000),
        must: text('a good answer must have', 1000),
        never: text('it may never have', 500),
        kind: { name: 'kind', choices: KINDS, start: '' },
        closed: {
          name: 'closed',
          choices: { yes: 'Yes' },
          start: '',
          also: { No: '' },
        },
        opened: text('opened on', 10),
        why: text('why it is here', 300),
        keep: text("why it's fine", 200, {
          isIn: ({ questions }) =>
            questions.some(({ keep }) => keep.trim() !== ''),
        }),
      },
    },
    versions: {
      item: 'version',
      items: 'versions',
      limit: 10,
      parts: {
        name: text('version', 80),
        when: text('day', 10),
        changed: text('what changed', 300),
      },
    },
    results: {
      item: 'result',
      items: 'results',
      limit: 2000,
      parts: {
        question: {
          name: 'question',
          rowOf: 'questions',
          byNumber: true,
          goesToo: true,
        },
        version: {
          name: 'version',
          rowOf: 'versions',
          isName: true,
          goesToo: true,
        },
        right: tries('right'),
        partly: tries('partly'),
        wrong: tries('wrong'),
      },
    },
  },
};

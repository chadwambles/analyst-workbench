// An invented tool for the tests of this folder, with every kind of part.
export const YES_NO = { yes: 'Yes', no: 'No' };

export const plans = {
  key: 'plans',
  item: 'plan',
  items: 'plans',
  untitled: 'Untitled plan',
  column: 'plan',
  example: 'Move the office',
  fields: {
    owner: { name: 'owner', limit: 20 },
    size: {
      name: 'size',
      choices: { small: 'A small one', big: 'A big one' },
      also: { little: 'small' },
    },
    open: { name: 'open', choices: YES_NO, start: 'yes' },
  },
  tables: {
    rooms: {
      item: 'room',
      items: 'rooms',
      limit: 6,
      parts: {
        name: { name: 'name', limit: 30 },
        seats: { name: 'seats', limit: 12, isNumber: true },
      },
    },
    moves: {
      item: 'move',
      items: 'moves',
      limit: 6,
      parts: {
        what: { name: 'what moves', limit: 40 },
        from: { name: 'from', rowOf: 'rooms' },
        to: { name: 'to', rowOf: 'rooms' },
        done: { name: 'done', choices: YES_NO, start: 'no' },
      },
    },
  },
  worked: {
    fields: { 'seats in all': (plan) => `${plan.rooms.length * 2}` },
    rows: { rooms: { found: (plan, { name }) => (name ? '' : 'No name') } },
  },
  ready: 'Ready',
  status: ({ rooms }) => (rooms.length > 0 ? 'Ready' : 'Add a room'),
};

// The same with one table and no fields.
export const notes = {
  key: 'notes',
  item: 'note',
  items: 'notes',
  untitled: 'Untitled note',
  column: 'note',
  example: 'Shopping',
  fields: {},
  tables: {
    lines: {
      item: 'line',
      items: 'lines',
      limit: 5,
      parts: {
        text: { name: 'text', limit: 50 },
        why: { name: 'why', limit: 20 },
      },
    },
  },
  ready: 'Ready',
  status: ({ lines }) => (lines.length > 0 ? 'Ready' : 'Add a line'),
};

// One that needs a field, which is a code block in Markdown. It has steps of its own
// making and no column that says the row.
export const sums = {
  key: 'sums',
  item: 'sum',
  items: 'sums',
  untitled: 'Untitled sum',
  column: 'name',
  example: 'A total',
  main: 'work',
  required: 'sum',
  hasNoRow: true,
  fields: {
    by: { name: 'by', limit: 20 },
    work: { name: 'sum', limit: 60, isCode: true },
  },
  tables: {
    fine: {
      item: 'answer',
      items: 'answers',
      limit: 5,
      parts: {
        why: { name: 'why', limit: 30, isNeeded: true },
        where: { name: 'where', limit: 30 },
      },
    },
  },
  worked: {
    isOnlyInCsv: true,
    fields: { long: ({ work }) => `${work.length}` },
    steps: ({ work }) =>
      work === '' ? [] : [`Read it: ${work.length}`, 'Done: yes'],
  },
  ready: 'Ready',
  status: ({ work }) => (work === '' ? 'Add a sum' : 'Ready'),
};

// One whose main table is a code block in Markdown.
export const recipes = {
  key: 'recipes',
  item: 'recipe',
  items: 'recipes',
  untitled: 'Untitled recipe',
  column: 'recipe',
  example: 'Soup',
  main: 'steps',
  fields: { cook: { name: 'cook', limit: 20 } },
  tables: {
    steps: {
      item: 'step',
      items: 'steps',
      limit: 9,
      code: {
        language: 'cook',
        toText: (steps) => steps.map(({ text }) => text).join('\n'),
        toRows: (text) => text.split('\n').map((line) => ({ text: line })),
      },
      parts: {
        text: { name: 'step', limit: 50 },
        minutes: { name: 'minutes', limit: 3, isNumber: true, isWhole: true },
      },
    },
  },
  nothing: {
    words: 'Nothing to cook yet.',
    when: ({ steps, cook }) => steps.length === 0 && !cook,
  },
  worked: { isOnlyInCsv: true, fields: { long: () => 'very' } },
  ready: 'Ready',
  status: ({ steps }) => (steps.length > 0 ? 'Ready' : 'Add a step'),
};

// One that says in a column of its own which table a row is of, with the code under the
// tables.
export const sets = {
  ...plans,
  key: 'sets',
  rowKind: 'row kind',
  fields: {
    ...plans.fields,
    sketch: { name: 'sketch', limit: 200, isCode: true, isUnder: true },
  },
};

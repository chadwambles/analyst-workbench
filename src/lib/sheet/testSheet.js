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

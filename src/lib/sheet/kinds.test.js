// A column that says which table a row is of, and a code block under the tables.
import { expect, test } from 'vitest';
import { toCsv } from '../export.js';
import { fromCsv, fromText } from './in.js';
import { csvColumns, csvRows, toMarkdown } from './out.js';
import { sets } from './testSheet.js';
import { createItem, newRow } from './work.js';

const item = {
  ...createItem(sets, 'a', '2027-01-01T00:00:00.000Z'),
  title: 'Move the office',
  owner: 'Dana',
  sketch: 'door\n\n  desk',
  rooms: [
    newRow(sets, 'rooms', 'r1', { name: 'Hall', seats: '2' }),
    newRow(sets, 'rooms', 'r2', { name: 'Attic', seats: '4' }),
  ],
  moves: [newRow(sets, 'moves', 'm1', { what: 'Desk', from: 'r1', to: 'r2' })],
};
const rowsOf = (data) => csvRows(sets, { sets: data, selectedId: null });
const read = (text) => fromCsv(sets, text).found[0];

test('the kind has a column, and "row" has only the number', () => {
  const names = csvColumns(sets).map(({ label }) => label);
  expect(names.indexOf('row')).toBe(names.indexOf('row kind') + 1);
  expect(rowsOf([item]).map((row) => [row['row kind'], row.row])).toEqual([
    ['room', 1],
    ['room', 2],
    ['move', 1],
  ]);
  const [alone] = rowsOf([{ ...item, rooms: [], moves: [] }]);
  expect(alone['row kind']).toBeUndefined();
});

test('it comes back', () => {
  const { value, problem } = read(toCsv(csvColumns(sets), rowsOf([item])));
  expect(problem).toBeUndefined();
  expect(value.rooms.map(({ name }) => name)).toEqual(['Hall', 'Attic']);
  expect(value.moves[0].to).toBe(value.rooms[1].id);
  expect(value.sketch).toBe(item.sketch);
});

test('"row" can say the kind when that column is empty or gone', () => {
  const text = 'plan,row,name\nA,room 1,Hall\n';
  expect(read(text).value.rooms).toHaveLength(1);
  const both = 'plan,row kind,row,name\nA,,room 1,Hall\n';
  expect(read(both).value.rooms).toHaveLength(1);
});

test('a kind that does not exist is named', () => {
  const { value, problem } = read('plan,row kind,row,name\nA,wall,1,Hall\n');
  expect(value).toBeUndefined();
  expect(problem).toBe(
    'Row 2: "wall" is not known for "Row kind". It can be "room" or "move".',
  );
});

test('a row that could be both asks for the kind', () => {
  const both = {
    ...sets,
    tables: {
      ...sets.tables,
      halls: { ...sets.tables.rooms, item: 'hall', items: 'halls' },
    },
  };
  const { found } = fromCsv(both, 'plan,name\nA,Hall\n');
  expect(found[0].problem).toBe(
    'Row 2: Say in "Row kind" what it is, such as "room".',
  );
});

test('the code comes after the tables, and comes back', () => {
  const text = toMarkdown(sets, item);
  expect(text.endsWith('\n\n```\ndoor\n\n  desk\n```\n')).toBe(true);
  expect(text.indexOf('```')).toBeGreaterThan(text.lastIndexOf('| Desk'));
  const { value } = fromText(sets, text).found[0];
  expect(value.sketch).toBe(item.sketch);
  expect(value.rooms).toHaveLength(2);
});

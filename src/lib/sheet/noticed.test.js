import { describe, expect, test } from 'vitest';
import { fromCsv, fromText } from './in.js';
import { csvColumns, csvRows, toMarkdown, toMarkdownTable } from './out.js';
import { savedSheet } from './saved.js';
import { notes, plans } from './testSheet.js';
import * as work from './work.js';

// What the mutation tests found without a test on a computer with time to spare. On a
// busy one, tests that took too long hid it.

const first = ({ found }) => found[0];
const plan = (rooms = [], moves = [], more) => ({
  ...work.createItem(plans, 'a', ''),
  title: 'Move',
  rooms,
  moves,
  ...more,
});
const room = (id, name = '', seats = '') => ({ id, name, seats });
const move = (id, from, to = '') => ({
  ...{ id, what: `Box ${id}`, from, to, done: 'no' },
});

// A field and a part that the browser keeps and no file has.
const secret = {
  ...notes,
  fields: {
    way: { name: 'way', isOnlySaved: true, start: 'fast' },
    mark: { name: 'mark', isOnlySaved: true },
    by: { name: 'by' },
  },
  tables: {
    lines: {
      ...notes.tables.lines,
      parts: {
        ...notes.tables.lines.parts,
        place: { name: 'place', isOnlySaved: true, start: 'top' },
        hint: { name: 'hint', isOnlySaved: true },
      },
    },
  },
};

describe('what is only saved', () => {
  const item = {
    ...{ id: 'a', title: 'Shopping', way: 'slow', mark: 'm', by: 'Sam' },
    lines: [{ id: 'l', text: 'Milk', why: '', place: 'low', hint: 'h' }],
    updatedAt: '',
  };
  test('is in no file', () => {
    const labels = csvColumns(secret).map(({ label }) => label);
    expect(labels).toContain('by');
    for (const own of ['way', 'mark', 'place', 'hint'])
      expect(labels).not.toContain(own);
    const [row] = csvRows(secret, { notes: [item] });
    expect(Object.values(row)).not.toContain('slow');
    const text = toMarkdown(secret, item);
    expect(text).toContain('Milk');
    expect(text).not.toMatch(/slow|low|hint|place/i);
  });

  test('and starts as new when a file comes back, whatever the file says', () => {
    const { value } = first(
      fromCsv(secret, 'note,by,way,text,place\nShopping,Sam,slow,Milk,low'),
    );
    expect(value).toMatchObject({ way: 'fast', mark: '', by: 'Sam' });
    expect(value.lines).toMatchObject([
      { text: 'Milk', why: '', place: 'top', hint: '' },
    ]);
  });
});

describe('import', () => {
  test('a number that has to be whole', () => {
    const sheet = {
      ...notes,
      fields: { days: { name: 'days', isWhole: true } },
    };
    const days = (text) => first(fromCsv(sheet, `note,days\nA,${text}`));
    expect(days(' 12 ').value.days).toBe('12');
    expect(days('').value.days).toBe('');
    for (const wrong of ['1.5', '-1', 'a1', '1a'])
      expect(days(wrong).problem).toBe(
        `"${wrong}" is not a whole number, and "Days" needs one.`,
      );
  });

  test('a row is found by its number, its name or both', () => {
    const moved = (from, rooms = 'Attic,\nroom,Hall,') =>
      first(
        fromCsv(
          plans,
          `plan,row,name,what moves,from\nA,room,${rooms
            .replaceAll('\n', '\nA,')
            .replaceAll(',\n', ',,\n')},\nA,move,,Box,${from}`,
        ),
      );
    const from = (text, rooms) => moved(text, rooms).value.moves[0].from;
    const [attic, hall] = moved('').value.rooms.map(({ id }) => id);
    expect(from('')).toBe('');
    expect(from('1')).toBe(attic);
    expect(from('2.')).toBe(hall);
    expect(from('2. Hall')).toBe(hall);
    expect(from('2.  Hall')).toBe(hall);
    expect(from('room 2')).toBe(hall);
    expect(from('hall')).toBe(hall);
    // The rows were sorted since, so the name counts for more.
    expect(from('1. Hall')).toBe(hall);
    expect(moved('3').problem).toContain('"3" is not one of the rooms.');
    expect(moved('Cellar').problem).toContain(
      '"Cellar" is not one of the rooms.',
    );
    expect(moved(' hall ', 'Hall,\nroom,Hall,').problem).toContain(
      '"hall" is the name of more than one room. Use its number.',
    );
  });

  test('a word for no row at all means none', () => {
    const sheet = structuredClone({ ...plans, worked: null, status: null });
    Object.assign(sheet, { worked: undefined, status: plans.status });
    sheet.tables.moves.parts.from.empty = 'Outside';
    const from = (text) =>
      first(
        fromCsv(
          sheet,
          `plan,row,name,what moves,from\nA,room,Hall,,\nA,move,,Box,${text}`,
        ),
      );
    expect(from('outside').value.moves[0].from).toBe('');
    expect(from('elsewhere').problem).toContain('is not one of the rooms.');
  });

  test('a reason of the tool to refuse it, from settle or from refuse', () => {
    const csv = 'note,text\nShopping,Milk';
    const refuse = ({ lines }) => (lines.length > 0 ? 'Too much milk.' : null);
    expect(first(fromCsv({ ...notes, refuse }, csv))).toEqual({
      title: 'Shopping',
      problem: 'Too much milk.',
    });
    expect(
      first(fromCsv({ ...notes, refuse }, 'note,text\nShopping,')).problem,
    ).toBeUndefined();
    const settle = (item) => ({ ...item, problem: 'No.' });
    expect(first(fromCsv({ ...notes, settle, refuse }, csv)).problem).toBe(
      'No.',
    );
  });

  test("the count leaves out rows that the tool doesn't count", () => {
    const { lines } = notes.tables;
    const sheet = {
      ...notes,
      tables: { lines: { ...lines, isCounted: ({ why }) => why !== '' } },
    };
    const csv = 'note,text,why\nA,Milk,\nA,Bread,Lunch\nA,Tea,Guests';
    expect(first(fromCsv(sheet, csv)).detail).toBe('2 lines.');
    expect(first(fromCsv(notes, csv)).detail).toBe('3 lines.');
  });

  test('a row without a word for what it is goes where all of it fits', () => {
    const read = (rows) =>
      first(fromCsv(plans, `plan,name,seats,what moves,from\n${rows}`));
    expect(read('A,Hall,4,,').value.rooms).toHaveLength(1);
    expect(read('A,,,Box,').value.moves).toHaveLength(1);
    expect(read('A,Hall,,Box,').problem).toContain(
      'Say in "Row" what it is, such as "room 1".',
    );
    expect(read('A,,,,').value).toMatchObject({ rooms: [], moves: [] });
  });

  test('a table with spaces around it, and a "|" and a "\\" in its cells', () => {
    const text = [
      '## A',
      '',
      '  | Text | Why |',
      '  | :-- | --: |',
      '  | a \\| b | c \\\\ |',
      '| | d |',
    ].join('\n');
    const { value } = first(fromText(notes, text));
    expect(value.lines.map(({ text: one, why }) => [one, why])).toEqual([
      ['a | b', 'c \\'],
      ['', 'd'],
    ]);
  });
});

describe('export', () => {
  test('a field that is last comes behind the rows', () => {
    const sheet = {
      ...notes,
      fields: { end: { name: 'end', isLast: true }, by: { name: 'by' } },
    };
    expect(csvColumns(sheet).map(({ label }) => label)).toEqual([
      ...['note', 'by', 'row', 'text', 'why', 'end', 'missing', 'note number'],
    ]);
  });

  test('a column that comes later is left out', () => {
    const sheet = {
      ...notes,
      fields: { by: { name: 'by', isLater: true }, to: { name: 'to' } },
    };
    const labels = csvColumns(sheet).map(({ label }) => label);
    expect(labels).toContain('to');
    expect(labels).not.toContain('by');
  });

  test('a number that Excel would change is kept as text, and the words of a choice are not', () => {
    const columns = csvColumns(plans);
    const own = (label) =>
      columns.find((column) => column.label === label).isReference;
    const seats = own('seats');
    for (const plain of ['0', '12', '-12', '1.5', '0.25', '-0.5', '123456789'])
      expect(seats(plain), plain).toBe(false);
    for (const code of ['007', '1.50', '1234567890', '-0', '1.255', '1,5', ''])
      expect(seats(code), code).toBe(true);
    expect([own('owner'), own('size'), own('row')]).toEqual([
      ...[true, false, false],
    ]);
  });

  test('cells of Markdown: lines, spaces, numbers and what was worked out', () => {
    const table = (own) =>
      toMarkdownTable(
        ['Name', 'Sum'],
        [
          ['12. a\n  b', '-400'],
          ['x  y\u00a0z', 'a|b'],
        ],
        own,
      ).split('\n');
    expect(table(1)).toEqual([
      '| Name | Sum |',
      '| --- | --- |',
      '| 12. a b | -400 |',
      '| x  y\u00a0z | a\\|b |',
    ]);
    expect(table()[2]).toBe('| 12. a b | \\-400 |');
  });
});

describe('work', () => {
  test('what is never missing anything', () => {
    expect(work.isReady({ ready: 'Ready' }, 'Ready')).toBe(true);
    expect(work.isReady({ ready: 'Ready' }, 'Add a room')).toBe(false);
    expect(
      work.isReady({ ready: 'Ready', alsoReady: ['Closed'] }, 'Closed'),
    ).toBe(true);
  });

  // Moves go along with the room that they start in.
  const going = {
    ...plans,
    tables: {
      ...plans.tables,
      moves: {
        ...plans.tables.moves,
        limit: 3,
        parts: {
          ...plans.tables.moves.parts,
          from: { name: 'from', rowOf: 'rooms', goesToo: true },
        },
      },
    },
  };
  const full = plan(
    [room('r1', 'Attic'), room('r2', 'Hall')],
    [move('1', 'r1'), move('2', 'r2', 'r1'), move('3', 'r1', 'r2')],
  );

  test('rows go with the one that they belong to, and come back in their place', () => {
    const held = work.holdRow(going, full, 'rooms', 'r1');
    expect(
      held.gone.map(({ name, index, row }) => [name, index, row.id]),
    ).toEqual([
      ['moves', 0, '1'],
      ['moves', 2, '3'],
    ]);
    const without = work.deleteRows(going, full, 'rooms', ['r1']);
    expect(without.moves).toEqual([move('2', 'r2', '')]);
    expect(work.canRestoreRow(going, without, held)).toBe(true);
    expect(work.restoreRow(going, without, held)).toEqual(full);
    // Another move came since, so there is room for one of the two.
    const more = { ...without, moves: [...without.moves, move('4', 'r2')] };
    expect(work.canRestoreRow(going, more, held)).toBe(false);
    expect(work.restoreRow(going, more, held)).toBe(more);
  });

  test('without such a part nothing goes, and only the pointers are empty', () => {
    const held = work.holdRow(plans, full, 'rooms', 'r1');
    expect(held.gone).toEqual([]);
    const without = work.deleteRows(plans, full, 'rooms', ['r1']);
    expect(without.moves.map(({ from, to }) => [from, to])).toEqual([
      ['', ''],
      ['r2', ''],
      ['', 'r2'],
    ]);
    expect(work.restoreRow(plans, without, held)).toEqual(full);
    // What was held before a tool had such a part.
    const old = { ...held };
    delete old.gone;
    expect(work.canRestoreRow(plans, without, old)).toBe(true);
    expect(work.restoreRow(plans, without, old)).toEqual(full);
  });
});

test('the backup knows every part of a tool', () => {
  expect(savedSheet(plans).parts).toEqual({
    own: ['owner', 'size', 'open', 'rooms', 'moves'],
    rooms: ['name', 'seats'],
    moves: ['what', 'from', 'to', 'done'],
  });
  const { fields, ...without } = notes;
  expect(fields).toEqual({});
  expect(savedSheet(without).parts.own).toEqual(['lines']);
});

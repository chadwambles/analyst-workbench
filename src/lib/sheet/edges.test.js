import { describe, expect, test } from 'vitest';
import { addSeveral, fromCsv, fromText } from './in.js';
import { toMarkdown, wordsOf } from './out.js';
import { notes, plans } from './testSheet.js';
import * as work from './work.js';

// Edges that the mutation tests found without a test.

const first = ({ found }) => found[0];
const roomsOf = (rows) => `## A\n\n| Name | Seats |\n${rows}`;
const readRooms = (rows) =>
  first(fromText(plans, roomsOf(rows))).value.rooms.map(({ name, seats }) => [
    name,
    seats,
  ]);

describe('messages', () => {
  test('60 letters are quoted in full, and a list of one word has no "or"', () => {
    const word = 'x'.repeat(60);
    expect(first(fromCsv(plans, `plan,size\nA,${word}`)).problem).toBe(
      `"${word}" is not known for "Size". It can be "A small one" or "A big one".`,
    );
    expect(first(fromCsv(notes, 'note,row,text\nA,what,b')).problem).toBe(
      'Row 2: "what" is not known for "Row". It can be "line 1".',
    );
  });

  test('three choices have commas and an "or"', () => {
    const sheet = {
      ...notes,
      fields: { kind: { name: 'kind', choices: { a: 'A', b: 'B', c: 'C' } } },
    };
    expect(first(fromCsv(sheet, 'note,kind\nX,z')).problem).toContain(
      'It can be "A", "B" or "C".',
    );
  });

  test('a tool with one column says there is more than one cell', () => {
    const { lines } = notes.tables;
    const one = {
      ...notes,
      tables: { lines: { ...lines, parts: { text: lines.parts.text } } },
    };
    const item = work.createItem(one, 'a', '');
    expect(addSeveral(one, item, 'lines', 'a\tb', () => 'n').problem).toBe(
      'Line 1: There is more than one cell. Nothing was added.',
    );
  });
});

describe('a CSV', () => {
  test.each(['LINE 12', ' line', 'line12', ''])(
    'the row column "%s"',
    (row) => {
      const { value } = first(fromCsv(notes, `note,row,text\nA,${row},b`));
      expect(value.lines).toHaveLength(1);
    },
  );

  test('a row with only a number is a row, and one with nothing is none', () => {
    const file = fromCsv(notes, 'note,row,text\nA,,\nB,line 1,');
    expect(file.found.map(({ value }) => value.lines.length)).toEqual([0, 1]);
  });

  test('a part that both tables have does not say which one', () => {
    const { rooms, moves } = plans.tables;
    const parts = { ...moves.parts, name: { name: 'name', limit: 9 } };
    const shared = { ...plans, tables: { rooms, moves: { ...moves, parts } } };
    const problem = 'Row 2: Say in "Row" what it is, such as "room 1".';
    expect(first(fromCsv(shared, 'plan,name\nA,b')).problem).toBe(problem);
  });

  test('a text with an apostrophe in front keeps what the visitor typed', () => {
    const { value } = first(fromCsv(notes, "note,text,why\nA,'=1,''=x"));
    expect(value.lines[0]).toMatchObject({ text: '=1', why: "'=x" });
  });

  test('names with spaces around them are found', () => {
    const { value } = first(
      fromCsv(
        plans,
        'plan,row,name,from,to\nA,room,Hall,,\nA,move,," Hall "," 1 "',
      ),
    );
    const [{ id }] = value.rooms;
    expect(value.moves[0]).toMatchObject({ from: id, to: id });
  });

  test.each(['1x', 'x1', '1.x', '12'])('"%s" is not room 1', (from) => {
    expect(
      first(fromCsv(plans, `plan,row,name,from\nA,room,Hall,\nA,move,,${from}`))
        .problem,
    ).toBe(`Row 3: "${from}" is not one of the rooms.`);
  });

  test('each row of an import has an id of its own', () => {
    const { value } = first(fromCsv(notes, 'note,text\nA,b\nA,c'));
    expect(new Set(value.lines.map(({ id }) => id)).size).toBe(2);
  });
});

describe('a table in Markdown', () => {
  test.each([
    ['|---|---|\n| A | 1 |'],
    [' | :--- | ---: |\n  | A | 1 |'],
    ['|-|-|\n| A | 1'],
    ['| :-: | --- \n| A | 1 |  '],
    ['| A | 1 |'],
  ])('%j has one row', (rows) => {
    expect(readRooms(rows)).toEqual([['A', '1']]);
  });

  test('a row of lines is a row when it is not under the headings', () => {
    expect(readRooms('|---|---|\n| A | 1 |\n| --- | --- |')).toEqual([
      ['A', '1'],
      ['---', '---'],
    ]);
  });

  test('a "|" and a backslash in a cell come back, also at the end', () => {
    for (const name of ['a|b', 'a\\', '|', '\\|', 'a\\|']) {
      const plan = work.createItem(plans, 'a', '');
      plan.rooms = [work.newRow(plans, 'rooms', 'r', { name })];
      const { value } = first(fromText(plans, toMarkdown(plans, plan)));
      expect(value.rooms.map((room) => room.name)).toEqual([name]);
    }
  });

  test('cells may be missing at the end', () => {
    expect(readRooms('|---|---|\n| A |')).toEqual([['A', '']]);
  });

  test('a table after an empty line has headings of its own', () => {
    const { value } = first(
      fromText(
        plans,
        roomsOf('|---|---|\n| A | 1 |\n\n| Name |\n|---|\n| B |'),
      ),
    );
    expect(value.rooms.map(({ name }) => name)).toEqual(['A', 'B']);
  });

  test.each(['\r\n', '\r', '\n'])('any kind of line end: %j', (end) => {
    const text = roomsOf('|---|---|\n| A | 1 |').replaceAll('\n', end);
    expect(first(fromText(plans, text)).value.rooms).toHaveLength(1);
  });

  test('only a heading of the third level names a table', () => {
    const { found } = fromText(
      plans,
      '## Moves\n\n### Rooms\n\n| Name |\n|---|\n| A |\n\n## Rooms\n\nNo rooms yet.',
    );
    expect(found.map(({ title }) => title)).toEqual(['Moves', 'Rooms']);
  });

  test('a heading that names a table, before any item, is an item', () => {
    const { found } = fromText(plans, '### Rooms\n\n| Name |\n|---|\n| A |');
    expect(found.map(({ title }) => title)).toEqual(['Rooms']);
  });

  test('more marks and spaces in front of a heading are left out', () => {
    expect(first(fromText(plans, '  ##   A # b\n\nNo rooms yet.')).title).toBe(
      'A # b',
    );
  });

  test('empty lines before the first heading are not text', () => {
    expect(fromText(plans, '\n  \n## A\n\nNo rooms yet.').leftOut).toBe(false);
  });
});

describe('work', () => {
  const row = (id, parts) => work.newRow(plans, 'rooms', id, parts);
  const move = (id, parts) => work.newRow(plans, 'moves', id, parts);
  const plan = {
    ...work.createItem(plans, 'a', ''),
    rooms: [row('r1'), row('r2'), row('r3')],
    moves: [
      move('m1', { from: 'r1', to: 'r2', what: 'r1' }),
      move('m2', { from: 'r3', to: 'r1' }),
      move('m3', { from: '', to: 'r2' }),
    ],
  };

  test.each(['r1', 'r2', 'r3'])('%s comes back as it was', (id) => {
    const held = work.holdRow(plans, plan, 'rooms', id);
    const without = work.deleteRows(plans, plan, 'rooms', [id]);
    expect(without.moves[0].what).toBe('r1');
    expect(work.restoreRow(plans, without, held)).toEqual(plan);
  });

  test('a row that points to nothing says nothing', () => {
    expect(wordsOf(plans, plan, { rowOf: 'rooms' }, 'gone')).toBe('');
    expect(wordsOf(plans, plan, { rowOf: 'rooms' }, 'r2')).toBe('2.');
  });

  test('a pointer to a row that is gone is empty in a copy', () => {
    const odd = { ...plan, moves: [move('m1', { from: 'gone' })] };
    let number = 0;
    const copy = work.copyItem(plans, odd, () => `n${(number += 1)}`, '');
    expect(copy.moves[0].from).toBe('');
  });

  const data = (...ids) => ({
    plans: ids.map((id) => ({ ...plan, id })),
    selectedId: ids[0] ?? null,
  });
  const ids = ({ plans: all }) => all.map(({ id }) => id);

  test('what is not there is not deleted, and what is there does not come back', () => {
    const all = data('a', 'b');
    expect(work.deleteItem(plans, all, 'c')).toBe(all);
    expect(work.restoreItem(plans, all, all, 'a')).toBe(all);
  });

  test('Undo of an import opens what was open before, or keeps the open one', () => {
    const before = { ...data('a', 'b'), selectedId: 'b' };
    const after = { ...data('a', 'b', 'x'), selectedId: 'x' };
    const undone = work.undoImport(plans, after, before, ['x']);
    expect([ids(undone), undone.selectedId]).toEqual([['a', 'b'], 'b']);
    const other = work.undoImport(
      plans,
      { ...after, selectedId: 'a' },
      before,
      ['x'],
    );
    expect([ids(other), other.selectedId]).toEqual([['a', 'b'], 'a']);
    // The one that was open is gone since.
    const gone = { ...data('a', 'x'), selectedId: 'x' };
    expect(work.undoImport(plans, gone, before, ['x']).selectedId).toBe('a');
    const none = work.undoImport(plans, data('x'), data(), ['x']);
    expect(none).toEqual({ plans: [], selectedId: null });
  });

  test('one row that is wrong makes the work unreadable', () => {
    const bad = { ...plan, rooms: [row('r1'), null] };
    expect(work.isSavedWork(plans, { plans: [bad], selectedId: null })).toBe(
      false,
    );
  });
});

describe('rows of one item that do not agree', () => {
  test.each([
    [
      'plan,name,plan number\nA,x,1\nB,y,1',
      'Rows 2 and 3 have the same plan number, but "plan" is different.',
    ],
    [
      'plan,owner,name\nA,Shop,x\nA,,y\nA,Bank,z',
      'Rows 2 and 4 have the same title, but "owner" is different.',
    ],
  ])('%j is refused', (text, problem) => {
    expect(fromCsv(plans, text).found).toMatchObject([{ problem }]);
  });

  test('an empty cell means the same as the others', () => {
    const { found } = fromCsv(
      plans,
      'plan,owner,size,name\nA,,big,x\nA,Shop,,y\n A ,Shop ,big,z',
    );
    expect(found).toHaveLength(1);
    expect(found[0].value).toMatchObject({ owner: 'Shop', size: 'big' });
    expect(found[0].value.rooms).toHaveLength(3);
  });

  test('text under a column of the other table is not lost silently', () => {
    const file = (row) => `plan,row,name,what moves\n${row}`;
    expect(first(fromCsv(plans, file('A,move 1,Attic,Desk'))).problem).toBe(
      'Row 2: "Attic" is under "Name", which is not for a move.',
    );
    expect(first(fromCsv(plans, file('A,room 1,Attic,Desk'))).problem).toBe(
      'Row 2: "Desk" is under "What moves", which is not for a room.',
    );
  });

  test('half an emoji is never in a message', () => {
    const text = `${'x'.repeat(59)}\u{1F600}y`;
    expect(first(fromCsv(plans, `plan,size\nA,${text}`)).problem).toContain(
      `"${'x'.repeat(59)}..."`,
    );
  });
});

describe('what points to a row', () => {
  const plan = {
    ...work.createItem(plans, 'a', ''),
    rooms: [
      work.newRow(plans, 'rooms', 'r1'),
      work.newRow(plans, 'rooms', 'r2'),
    ],
    moves: [work.newRow(plans, 'moves', 'm1', { from: 'r1', to: 'r1' })],
  };

  test('is found, with the row it points to', () => {
    expect(work.pointersTo(plans, plan, 'rooms', ['r1', 'r2'])).toEqual([
      { name: 'moves', part: 'from', id: 'm1', to: 'r1' },
      { name: 'moves', part: 'to', id: 'm1', to: 'r1' },
    ]);
    expect(work.pointersTo(plans, plan, 'rooms', ['r2'])).toEqual([]);
    expect(work.pointersTo(plans, plan, 'moves', ['m1'])).toEqual([]);
  });

  test('one that was emptied again on purpose stays empty after Undo', () => {
    const held = work.withoutPointer(
      work.holdRow(plans, plan, 'rooms', 'r1'),
      'moves',
      'm1',
      'from',
    );
    const next = work.deleteRows(plans, plan, 'rooms', ['r1']);
    expect(work.restoreRow(plans, next, held).moves[0]).toMatchObject({
      from: '',
      to: 'r1',
    });
    for (const other of [
      ['rooms', 'm1', 'from'],
      ['moves', 'm2', 'from'],
      ['moves', 'm1', 'done'],
    ]) {
      const all = work.holdRow(plans, plan, 'rooms', 'r1');
      expect(work.withoutPointer(all, ...other)).toEqual(all);
    }
  });
});

test('the number of a row in the first column of a paste is not a mark', () => {
  const { rooms, moves } = plans.tables;
  const { from, what } = moves.parts;
  const sheet = {
    ...plans,
    tables: { rooms, moves: { ...moves, parts: { from, what } } },
  };
  const item = {
    ...work.createItem(sheet, 'a', ''),
    rooms: ['r1', 'r2'].map((id) =>
      work.newRow(sheet, 'rooms', id, { name: 'Attic' }),
    ),
  };
  let number = 0;
  const added = addSeveral(
    sheet,
    item,
    'moves',
    '2. Attic\tDesk\n1.\tChair\n- 1. Attic\tLamp',
    () => `n${(number += 1)}`,
  );
  expect(added.item.moves.map((row) => [row.from, row.what])).toEqual([
    ['r2', 'Desk'],
    ['r1', 'Chair'],
    ['r1', 'Lamp'],
  ]);
});

test('row 12 is found by its number, and by its number and name', () => {
  const big = {
    ...plans,
    tables: {
      ...plans.tables,
      rooms: { ...plans.tables.rooms, limit: 20 },
    },
  };
  const names = Array.from({ length: 12 }, (_, i) => `A,room,Same,${i},,`);
  const { value } = first(
    fromCsv(
      big,
      `plan,row,name,seats,from,to\n${names.join('\n')}\nA,move,,,12,12.   same`,
    ),
  );
  const { id } = value.rooms[11];
  expect(value.moves[0]).toMatchObject({ from: id, to: id });
});

test('marks of two digits, and more spaces after them, are taken off', () => {
  const plan = work.createItem(plans, 'p', '');
  const text = '12.   Attic\n13)\tHall\nA 1.\t2\n1.5\t3\n\t4';
  const { item } = addSeveral(plans, plan, 'rooms', text, () => 'n');
  expect(item.rooms.map(({ name, seats }) => [name, seats])).toEqual([
    ['Attic', ''],
    ['Hall', ''],
    ['A 1.', '2'],
    ['1.5', '3'],
    ['', '4'],
  ]);
});

import { describe, expect, test } from 'vitest';
import { notes, plans } from './testSheet.js';
import * as work from './work.js';

const NOW = '2027-05-20T09:00:00.000Z';
const LATER = '2027-05-21T09:00:00.000Z';

const plan = (id, title = 'Plan') => ({
  id,
  title,
  owner: 'Shop',
  size: 'big',
  open: 'yes',
  rooms: [
    { id: `${id}-r1`, name: 'Attic', seats: '2' },
    { id: `${id}-r2`, name: 'Hall', seats: '30' },
  ],
  moves: [
    {
      id: `${id}-m1`,
      what: 'Chairs',
      from: `${id}-r1`,
      to: `${id}-r2`,
      done: 'no',
    },
  ],
  updatedAt: NOW,
});
const dataOf = (...items) => ({
  plans: items,
  selectedId: items[0]?.id ?? null,
});
const counter = () => {
  let number = 0;
  return () => `new-${(number += 1)}`;
};
const ids = (data) => data.plans.map(({ id }) => id);

describe('an item', () => {
  test('starts empty, with the first values of its choices', () => {
    expect(work.createItem(plans, 'a', NOW)).toEqual({
      id: 'a',
      title: 'Untitled plan',
      owner: '',
      size: '',
      open: 'yes',
      rooms: [],
      moves: [],
      updatedAt: NOW,
    });
    expect(work.emptyOf(plans)).toEqual({ plans: [], selectedId: null });
  });

  test.each([
    ['  Move  ', 'Move'],
    ['   ', 'Untitled plan'],
    ['x'.repeat(81), 'x'.repeat(80)],
    [`${'x'.repeat(79)} yz`, 'x'.repeat(79)],
    [`${'x'.repeat(79)}😀`, 'x'.repeat(79)],
  ])('the title "%s"', (typed, title) => {
    expect(work.renameItem(plans, plan('a'), typed).title).toBe(title);
  });

  test('a field is cut at its limit, and a choice is not', () => {
    const own = plan('a');
    expect(
      work.changeField(plans, own, 'owner', 'x'.repeat(21)).owner,
    ).toHaveLength(20);
    expect(work.changeField(plans, own, 'size', 'small').size).toBe('small');
    expect(own.owner).toBe('Shop');
  });
});

describe('rows', () => {
  test('go to the end, with the first values of their choices', () => {
    const row = work.newRow(plans, 'moves', 'x', { what: 'Desk' });
    expect(row).toEqual({
      id: 'x',
      what: 'Desk',
      from: '',
      to: '',
      done: 'no',
    });
    const next = work.addRows(plan('a'), 'moves', [row]);
    expect(next.moves.map(({ id }) => id)).toEqual(['a-m1', 'x']);
  });

  test('a changed cell is cut at its limit, and the other rows stay', () => {
    const next = work.changeRow(
      plans,
      plan('a'),
      'rooms',
      'a-r2',
      'name',
      'x'.repeat(31),
    );
    expect(next.rooms.map(({ name }) => name)).toEqual([
      'Attic',
      'x'.repeat(30),
    ]);
  });

  test('a table is full at its limit', () => {
    const own = plan('a');
    const rows = (count) =>
      Array.from({ length: count }, (_, i) => work.newRow(plans, 'rooms', i));
    expect(work.isFull(plans, { ...own, rooms: rows(5) }, 'rooms')).toBe(false);
    expect(work.isFull(plans, { ...own, rooms: rows(6) }, 'rooms')).toBe(true);
  });

  test.each([
    ['a', 3, 'bca'],
    ['c', 1, 'cab'],
    ['b', 2, 'abc'],
    ['b', 3, 'acb'],
    ['b', 9, 'acb'],
    ['none', 1, 'abc'],
  ])('row %s goes to place %i', (id, place, order) => {
    const item = { rows: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] };
    const next = work.moveRow(item, 'rows', id, place);
    expect(next.rows.map((row) => row.id).join('')).toBe(order);
  });
});

describe('deleting a row', () => {
  const own = plan('a');

  test('what pointed to it points to nothing, and Undo puts that back', () => {
    const held = work.holdRow(plans, own, 'rooms', 'a-r1');
    const next = work.deleteRows(plans, own, 'rooms', ['a-r1']);
    expect(next.rooms).toHaveLength(1);
    expect(next.moves[0]).toMatchObject({ from: '', to: 'a-r2' });
    expect(work.canRestoreRow(plans, next, held)).toBe(true);
    expect(work.restoreRow(plans, next, held)).toEqual(own);
  });

  test('a row that was changed since keeps its new place', () => {
    const held = work.holdRow(plans, own, 'rooms', 'a-r1');
    let next = work.deleteRows(plans, own, 'rooms', ['a-r1']);
    next = work.changeRow(plans, next, 'moves', 'a-m1', 'from', 'a-r2');
    expect(work.restoreRow(plans, next, held).moves[0].from).toBe('a-r2');
  });

  test('it does not come back twice, or into a full table', () => {
    const held = work.holdRow(plans, own, 'rooms', 'a-r1');
    expect(work.canRestoreRow(plans, own, held)).toBe(false);
    expect(work.restoreRow(plans, own, held)).toBe(own);
    const full = {
      ...own,
      rooms: Array.from({ length: 6 }, (_, i) =>
        work.newRow(plans, 'rooms', `${i}`),
      ),
    };
    expect(work.canRestoreRow(plans, full, held)).toBe(false);
  });
});

describe('the list', () => {
  test('a new one goes to the top and opens', () => {
    const data = work.addItem(plans, dataOf(plan('a')), plan('b'));
    expect(ids(data)).toEqual(['b', 'a']);
    expect(data.selectedId).toBe('b');
    expect(work.selectItem(plans, data, 'a').selectedId).toBe('a');
  });

  test('opening the open one, or one that is gone, changes nothing', () => {
    const data = dataOf(plan('a'), plan('b'));
    expect(work.selectItem(plans, data, 'a')).toEqual(data);
    expect(work.selectItem(plans, data, 'none')).toEqual(data);
  });

  test('a change says when, and one that changes nothing does not', () => {
    const data = dataOf(plan('a'), plan('b'));
    const rename = (item) => work.renameItem(plans, item, 'New');
    const next = work.updateItem(plans, data, 'b', rename, LATER);
    expect(next.plans[0]).toBe(data.plans[0]);
    expect(next.plans[1]).toMatchObject({ title: 'New', updatedAt: LATER });
    expect(work.updateItem(plans, data, 'b', (item) => item, LATER)).toBe(data);
  });

  test('a copy has its own ids, also inside, and its own title', () => {
    const own = plan('a', 'x'.repeat(80));
    const copy = work.copyItem(plans, own, counter(), LATER);
    expect(copy.title).toBe(`Copy of ${'x'.repeat(72)}`);
    expect(copy.updatedAt).toBe(LATER);
    expect(copy.moves[0].from).toBe(copy.rooms[0].id);
    expect(copy.moves[0].to).toBe(copy.rooms[1].id);
    const inside = [
      copy.id,
      ...[...copy.rooms, ...copy.moves].map((r) => r.id),
    ];
    expect(new Set(inside).size).toBe(4);
    expect(inside.every((id) => id.startsWith('new-'))).toBe(true);
  });

  test('after a delete the next one opens, or the one before the last', () => {
    const data = dataOf(plan('a'), plan('b'), plan('c'));
    const open = { ...data, selectedId: 'b' };
    expect(work.deleteItem(plans, open, 'b')).toMatchObject({
      selectedId: 'c',
    });
    const last = { ...data, selectedId: 'c' };
    expect(work.deleteItem(plans, last, 'c').selectedId).toBe('b');
    expect(work.deleteItem(plans, dataOf(plan('a')), 'a')).toEqual({
      plans: [],
      selectedId: null,
    });
  });

  test.each(['a', 'b', 'c'])('Undo puts %s back in its place, open', (id) => {
    const before = dataOf(plan('a'), plan('b'), plan('c'));
    const after = work.deleteItem(plans, before, id);
    const back = work.restoreItem(plans, after, before, id);
    expect(back.plans).toEqual(before.plans);
    expect(back.selectedId).toBe(id);
  });

  test('Undo keeps what was added since', () => {
    const before = dataOf(plan('a'), plan('b'));
    const after = work.addItem(
      plans,
      work.deleteItem(plans, before, 'b'),
      plan('new'),
    );
    expect(ids(work.restoreItem(plans, after, before, 'b'))).toEqual([
      'new',
      'a',
      'b',
    ]);
  });
});

describe('import', () => {
  test('new ones go to the end with ids of their own, and the first opens', () => {
    const data = dataOf(plan('a'));
    const next = work.addImported(
      plans,
      data,
      [plan('x', 'One'), plan('x', 'Two')],
      counter(),
      LATER,
    );
    expect(next.plans[0]).toBe(data.plans[0]);
    expect(next.plans.map(({ title }) => title)).toEqual([
      'Plan',
      'One',
      'Two',
    ]);
    expect(next.selectedId).toBe(next.plans[1].id);
    expect(new Set(ids(next)).size).toBe(3);
    expect(next.plans[1].updatedAt).toBe(LATER);
    expect(next.plans[2].moves[0].from).toBe(next.plans[2].rooms[0].id);
  });

  test('Undo takes them away, and nothing else', () => {
    const data = dataOf(plan('a'), plan('b'));
    const next = work.addImported(plans, data, [plan('x')], counter(), LATER);
    const added = next.plans[2].id;
    expect(work.undoImport(plans, next, data, [added])).toEqual(data);
    const renamed = work.updateItem(
      plans,
      next,
      'b',
      (item) => work.renameItem(plans, item, 'New'),
      LATER,
    );
    expect(work.undoImport(plans, renamed, data, [added]).plans[1].title).toBe(
      'New',
    );
  });
});

describe('saved work', () => {
  const good = dataOf(plan('a'), plan('b'));
  const change = (edit) => {
    const data = structuredClone(good);
    edit(data);
    return work.isSavedWork(plans, data);
  };

  test('is taken as it was saved, also with nothing in it', () => {
    expect(work.isSavedWork(plans, good)).toBe(true);
    expect(work.isSavedWork(plans, work.emptyOf(plans))).toBe(true);
    expect(work.isSavedWork(notes, work.emptyOf(notes))).toBe(true);
  });

  test.each([
    ['nothing', null],
    ['a text', 'plans'],
    ['a list', []],
    ['another tool', { cards: [], selectedId: null }],
    ['items that are not a list', { plans: {}, selectedId: null }],
    ['an item that is nothing', { plans: [null], selectedId: null }],
    ['an open item that is a number', { plans: [], selectedId: 1 }],
  ])('%s is not', (_, data) => {
    expect(work.isSavedWork(plans, data)).toBe(false);
  });

  test.each([
    ['no title', (d) => delete d.plans[0].title],
    ['a title that is a number', (d) => (d.plans[0].title = 1)],
    ['no id', (d) => delete d.plans[0].id],
    ['no date', (d) => delete d.plans[1].updatedAt],
    ['two with one id', (d) => (d.plans[1].id = 'a')],
    ['a missing field', (d) => delete d.plans[0].owner],
    ['an unknown choice', (d) => (d.plans[0].size = 'huge')],
    ['no rows', (d) => delete d.plans[0].rooms],
    ['a row that is a text', (d) => (d.plans[0].rooms[0] = 'Attic')],
    ['a row without an id', (d) => delete d.plans[0].rooms[0].id],
    ['two rows with one id', (d) => (d.plans[0].rooms[1].id = 'a-r1')],
    ['a cell that is a number', (d) => (d.plans[0].rooms[0].seats = 2)],
    ['an unknown choice in a row', (d) => (d.plans[0].moves[0].done = 'later')],
    ['a row that points to nowhere', (d) => (d.plans[0].moves[0].to = 'b-r1')],
  ])('%s is not', (_, edit) => {
    expect(change(edit)).toBe(false);
  });

  test('a choice or a pointer can be empty', () => {
    expect(change((d) => (d.plans[0].size = ''))).toBe(true);
    expect(change((d) => (d.plans[0].moves[0].to = ''))).toBe(true);
  });

  test('the same work is the same, whichever one is open', () => {
    expect(work.isSameWork(plans, good, { ...good, selectedId: 'b' })).toBe(
      true,
    );
    expect(work.isSameWork(plans, good, dataOf(plan('a')))).toBe(false);
  });
});

test.each([
  ['Two  words', ' two WORDS ', true],
  ['Two words', 'Twowords', false],
  ['', '  ', true],
])('"%s" and "%s"', (a, b, same) => {
  expect(work.isSameText(a, b)).toBe(same);
});

test('only spaces is nothing', () => {
  expect([' ', '', '\n', 'a'].map(work.isFilled)).toEqual([
    false,
    false,
    false,
    true,
  ]);
});

describe('a part that came later', () => {
  const { lines: table } = notes.tables;
  const extra = { name: 'extra', limit: 20, isNew: true };
  const later = {
    ...notes,
    tables: { lines: { ...table, parts: { ...table.parts, extra } } },
  };
  const note = (lines) => ({
    notes: [{ ...work.createItem(notes, 'a', ''), lines }],
    selectedId: 'a',
  });

  test('is empty in older work, which keeps all it had', () => {
    const old = note([work.newRow(notes, 'lines', 'l1'), { id: 'l2' }]);
    const before = structuredClone(old);
    const { notes: found, selectedId } = work.withNewParts(later, old);
    expect(selectedId).toBe('a');
    expect(found[0].lines).toEqual([
      { ...before.notes[0].lines[0], extra: '' },
      { id: 'l2', extra: '' },
    ]);
    expect(old).toEqual(before);
    expect(work.isSavedWork(later, note([before.notes[0].lines[0]]))).toBe(
      false,
    );
  });

  test('stays as it was when it is there', () => {
    const row = { ...work.newRow(notes, 'lines', 'l1'), extra: 'so' };
    expect(work.withNewParts(later, note([row]))).toEqual(note([row]));
    const wrong = { ...row, extra: 5 };
    expect(work.withNewParts(later, note([wrong]))).toEqual(note([wrong]));
  });

  test.each([
    [null],
    ['text'],
    [{}],
    [{ notes: 'x' }],
    [{ notes: [null, 'x', { lines: 'x' }, { lines: [null, 'x'] }] }],
  ])('is not looked for in %j', (data) => {
    expect(work.withNewParts(later, data)).toEqual(data);
  });

  test('a tool without one gets its work back untouched', () => {
    const data = note([]);
    expect(work.withNewParts(notes, data)).toBe(data);
  });
});

test('a curly apostrophe is the same as a straight one', () => {
  expect(
    work.isSameText('What it can\u2019t tell', "what it can't  tell"),
  ).toBe(true);
});

describe('parts that are about the row that another part points to', () => {
  const parts = {
    ...plans.tables.moves.parts,
    from: { name: 'from', rowOf: 'rooms', clears: ['what', 'done'] },
  };
  const tool = {
    ...plans,
    tables: { ...plans.tables, moves: { ...plans.tables.moves, parts } },
  };
  const moving = {
    ...plan('a'),
    moves: [{ ...plan('a').moves[0], done: 'yes' }],
  };

  test('start again when another row is chosen, and only then', () => {
    const [move] = work.changeRow(
      tool,
      moving,
      'moves',
      'a-m1',
      'from',
      'a-r2',
    ).moves;
    expect(move).toEqual({
      id: 'a-m1',
      what: '',
      from: 'a-r2',
      to: 'a-r2',
      done: 'no',
    });
    for (const [part, value] of [
      ['from', 'a-r1'],
      ['to', 'a-r1'],
    ]) {
      expect(
        work.changeRow(tool, moving, 'moves', 'a-m1', part, value).moves[0],
      ).toMatchObject({ what: 'Chairs', done: 'yes' });
    }
  });

  test('start again when the row is deleted, and Undo brings them back', () => {
    const held = work.holdRow(tool, moving, 'rooms', 'a-r1');
    const next = work.deleteRows(tool, moving, 'rooms', ['a-r1']);
    expect(next.moves[0]).toMatchObject({ what: '', from: '', done: 'no' });
    expect(work.restoreRow(tool, next, held)).toEqual(moving);
  });
});

describe('rows that go with the row they belong to', () => {
  const sheet = {
    ...plans,
    tables: {
      rooms: { limit: 2, parts: { name: {} } },
      things: {
        limit: 4,
        parts: { what: {}, room: { rowOf: 'rooms', goesToo: true } },
      },
      notes: { limit: 9, parts: { text: {}, room: { rowOf: 'rooms' } } },
    },
  };
  const thing = (id, room) => ({ id, what: id, room });
  const item = {
    id: 'a',
    title: 'Mine',
    rooms: [
      { id: 'attic', name: 'Attic' },
      { id: 'hall', name: 'Hall' },
    ],
    things: [
      thing('t1', 'attic'),
      thing('t2', 'hall'),
      thing('t3', 'attic'),
      thing('t4', ''),
    ],
    notes: [{ id: 'n1', text: 'Dusty', room: 'attic' }],
  };
  const held = work.holdRow(sheet, item, 'rooms', 'attic');
  const without = work.deleteRows(sheet, item, 'rooms', ['attic']);

  test('they go, and others only lose the room', () => {
    expect(without.things.map(({ id }) => id)).toEqual(['t2', 't4']);
    expect(without.notes).toEqual([{ id: 'n1', text: 'Dusty', room: '' }]);
  });

  test('and come back in their places', () => {
    expect(work.canRestoreRow(sheet, without, held)).toBe(true);
    expect(work.restoreRow(sheet, without, held)).toEqual(item);
  });

  test('not when there is no room for all of them', () => {
    const more = (count) =>
      work.addRows(
        without,
        'things',
        Array.from({ length: count }, (_, at) => thing(`new${at}`, 'hall')),
      );
    expect(work.canRestoreRow(sheet, more(1), held)).toBe(false);
    expect(work.restoreRow(sheet, more(1), held)).toEqual(more(1));
  });

  test('a row that nothing belongs to has nothing that comes back', () => {
    expect(work.holdRow(sheet, item, 'things', 't1').gone).toEqual([]);
  });
});

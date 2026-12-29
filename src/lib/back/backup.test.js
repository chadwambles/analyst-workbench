import { describe, expect, test } from 'vitest';
import {
  addPlanned,
  backupFileName,
  countAdds,
  emptyWork,
  makeBackup,
  planRestore,
  readBackupFile,
  workIn,
  writeAll,
} from './backup.js';
import { contentsOf } from './contents.js';

const isText = (value) => typeof value === 'string';
// A small tool, with lists that have rows, and rows that point to each other.
const lists = {
  key: 'lists',
  item: 'list',
  items: 'lists',
  parts: { own: ['rows'], rows: ['name', 'after'] },
  isSaved: (data) =>
    Array.isArray(data?.lists) &&
    data.lists.every(({ id, title, rows }) => isText(id) && title && rows),
  complete: (data) => ({ ...data }),
  add: (data, items, makeId, now) => {
    const added = items.map((item) => {
      const ids = new Map(item.rows.map(({ id }) => [id, makeId()]));
      return {
        ...item,
        id: makeId(),
        updatedAt: now,
        rows: item.rows.map((row) => ({
          ...row,
          id: ids.get(row.id),
          after: ids.get(row.after) ?? '',
        })),
      };
    });
    return { lists: [...data.lists, ...added], selectedId: added[0].id };
  },
};
const list = (id, title, rows = [], updatedAt = 'then') => ({
  id,
  title,
  rows,
  updatedAt,
});
const row = (id, name, after = '') => ({ id, name, after });
const ok = (...items) => ({
  status: 'ok',
  data: { lists: items, selectedId: items[0]?.id ?? null },
});
const tool = (stored, id = 'lists', name = 'Lists') => ({
  id,
  name,
  saved: lists,
  stored,
});
const counter = () => {
  let count = 0;
  return () => `new${(count += 1)}`;
};
const plan = (items, stored, extra = {}) =>
  planRestore(
    {
      tools: { lists: { lists: items, selectedId: null } },
      pins: [],
      ...extra,
    },
    [tool(stored)],
    [],
  );

describe('contentsOf', () => {
  test('ids and the time of a change make no difference', () => {
    const one = list('a', 'Office', [row('x', 'desk'), row('y', 'chair', 'x')]);
    const same = list(
      'b',
      'Office',
      [row('p', 'desk'), row('q', 'chair', 'p')],
      'later',
    );
    expect(contentsOf(one)).toBe(contentsOf(same));
  });

  test('every word does, and so does the row that a row points to', () => {
    const rows = [row('x', 'desk'), row('y', 'chair', 'x')];
    const one = contentsOf(list('a', 'Office', rows));
    expect(contentsOf(list('a', 'office', rows))).not.toBe(one);
    expect(
      contentsOf(list('a', 'Office', [rows[0], row('y', 'chair', 'y')])),
    ).not.toBe(one);
    expect(contentsOf(list('a', 'Office', [rows[1], rows[0]]))).not.toBe(one);
    expect(contentsOf(list('a', 'Office', []))).not.toBe(one);
  });

  test('ids that are the names of parts are compared by their place too', () => {
    const item = (row, count) => ({
      id: `i${row}`,
      rows: [{ id: row }],
      counts: { [row]: count },
      nothing: null,
      yes: true,
    });
    expect(contentsOf(item('x', 1))).toBe(contentsOf(item('y', 1)));
    expect(contentsOf(item('x', 1))).not.toBe(contentsOf(item('y', 2)));
  });

  test('the order in which the parts were written makes no difference', () => {
    expect(contentsOf({ id: 'a', one: 1, two: 2 })).toBe(
      contentsOf({ two: 2, one: 1, id: 'b' }),
    );
  });
});

describe('workIn', () => {
  test('says whether there is work, and whether it can be read', () => {
    expect(workIn(lists, { status: 'blocked' })).toEqual({ status: 'blocked' });
    expect(workIn(lists, { status: 'empty' })).toEqual({ status: 'empty' });
    expect(workIn(lists, ok()).status).toBe('empty');
    expect(workIn(lists, ok(list('a', 'A'))).status).toBe('ok');
    expect(workIn(lists, { status: 'ok', data: { lists: 1 } })).toEqual({
      status: 'damaged',
    });
    const throws = {
      ...lists,
      complete: () => {
        throw new Error('no');
      },
    };
    expect(workIn(throws, ok(list('a', 'A')))).toEqual({ status: 'damaged' });
  });
});

describe('makeBackup', () => {
  test('holds the work of every tool that has some, and the pins', () => {
    const made = makeBackup(
      [
        tool(ok(list('a', 'A'), list('b', 'B')), 'one', 'One'),
        tool({ status: 'empty' }, 'two', 'Two'),
        tool(ok(), 'three', 'Three'),
        tool({ status: 'damaged' }, 'four', 'Four'),
        tool(ok(list('c', 'C')), 'five', 'Five'),
      ],
      ['one'],
      '2027-03-14T10:00:00.000Z',
    );
    expect(made).toMatchObject({ things: 3, tools: 2, damaged: ['Four'] });
    expect(made.backup).toMatchObject({
      analystWorkbench: 'backup',
      version: 1,
      madeAt: '2027-03-14T10:00:00.000Z',
      pins: ['one'],
    });
    expect(Object.keys(made.backup.tools)).toEqual(['one', 'five']);
    expect(made.backup.tools.one.lists).toHaveLength(2);
  });

  test('its name has the day it was made', () => {
    expect(backupFileName(new Date(2027, 2, 4))).toBe(
      'analyst-workbench-backup-2027-03-04.json',
    );
  });
});

describe('readBackupFile', () => {
  const read = (data) => readBackupFile(JSON.stringify(data));

  test('takes what makeBackup made', () => {
    const { backup } = makeBackup([tool(ok(list('a', 'A')))], ['x'], 'now');
    expect(read(backup)).toEqual({
      backup: { madeAt: 'now', tools: backup.tools, pins: ['x'] },
    });
  });

  test('pins that make no sense are left out, and the work is not', () => {
    const tools = { lists: {} };
    expect(read({ analystWorkbench: 'backup', tools, pins: ['x', 5] })).toEqual(
      { backup: { madeAt: '', tools, pins: ['x'] } },
    );
    for (const pins of [undefined, 'a', [1]]) {
      expect(read({ analystWorkbench: 'backup', tools, pins })).toEqual({
        backup: { madeAt: '', tools, pins: [] },
      });
    }
  });

  test('refuses anything else, and knows the backup of one tool', () => {
    for (const text of ['', 'no', '1', 'null', '[]', '{}']) {
      expect(readBackupFile(text)).toEqual({ problem: 'other' });
    }
    expect(read({ analystWorkbench: 'backup' }).problem).toBe('other');
    expect(read({ analystWorkbench: 'backup', tools: [] }).problem).toBe(
      'other',
    );
    expect(read({ selectedId: null, title: 'x' }).problem).toBe('other');
    const data = { lists: [], selectedId: null };
    expect(read(data)).toEqual({ problem: 'tool', data });
  });

  test('refuses one of a newer kind, and takes one of this kind', () => {
    const file = { analystWorkbench: 'backup', tools: {} };
    expect(read({ ...file, version: 2 })).toEqual({ problem: 'newer' });
    expect(read({ ...file, version: 1 }).problem).toBeUndefined();
  });
});

describe('planRestore', () => {
  test('adds what is not here, and says what is', () => {
    const rows = [row('x', 'desk'), row('y', 'chair', 'x')];
    const { plans } = plan(
      [list('a', 'Same', rows), list('b', 'New')],
      ok(list('z', 'Same', [row('p', 'desk'), row('q', 'chair', 'p')])),
    );
    expect(plans).toMatchObject([
      { id: 'lists', name: 'Lists', here: 1, changed: 0, broken: [] },
    ]);
    expect(plans[0].add.map(({ title }) => title)).toEqual(['New']);
    expect(plans[0].why).toBeUndefined();
  });

  test('one that was changed since comes in too, and is counted', () => {
    const { plans } = plan(
      [list('a', 'Old words')],
      ok(list('a', 'New words')),
    );
    expect(plans[0]).toMatchObject({ here: 0, changed: 1 });
    expect(plans[0].add).toHaveLength(1);
  });

  test('two that are alike in the file stay two', () => {
    const twice = [list('a', 'Twin'), list('b', 'Twin')];
    expect(countAdds(plan(twice, { status: 'empty' }))).toBe(2);
    expect(countAdds(plan(twice, ok(list('c', 'Twin'))))).toBe(1);
    expect(countAdds(plan(twice, ok(...twice)))).toBe(0);
  });

  test('the very same one is found before its twin', () => {
    const twins = [list('a', 'Twin'), list('b', 'Twin')];
    expect(plan(twins, ok(twins[1])).plans[0]).toMatchObject({
      add: [{ id: 'a' }],
      here: 1,
      changed: 0,
    });
  });

  test('a restored one that was changed is known by its title', () => {
    const file = [list('a', 'Office', [row('x', 'desk')])];
    const changed = (title, ...here) =>
      plan([{ ...file[0], title }], ok(...here)).plans[0].changed;
    expect(changed('Office', list('new', 'Office'))).toBe(1);
    expect(changed('Office', list('new', 'Garden'))).toBe(0);
    expect(changed('Untitled list', list('new', 'Untitled list'))).toBe(0);
  });

  test('a tool with a part from a newer version is left out whole', () => {
    const newer = (data) =>
      planRestore(
        { tools: { lists: { selectedId: null, ...data } }, pins: [] },
        [tool(ok())],
        [],
      ).plans;
    const good = list('a', 'A', [row('x', 'desk')]);
    for (const lists of [
      [good, { ...good, id: 'b', color: 'red' }],
      [{ ...good, rows: [{ ...good.rows[0], under: 'x' }] }],
    ]) {
      expect(newer({ lists })).toMatchObject([{ why: 'newer', add: [] }]);
    }
    expect(newer({ lists: [good], folders: [] })[0].why).toBe('newer');
    expect(newer({ lists: [good] })[0].why).toBeUndefined();
  });

  test('a broken item is left out, and the others are not', () => {
    const { plans } = plan(
      [list('a', 'A'), { id: 'b' }, { title: 'B' }, null, list('c', 'C')],
      ok(),
    );
    expect(plans[0].broken).toEqual([2, 'B', 4]);
    expect(plans[0].add.map(({ id }) => id)).toEqual(['a', 'c']);
  });

  test('a tool that can not be read, there or here, is left alone', () => {
    const there = planRestore(
      { tools: { lists: { lists: 'x' } }, pins: [] },
      [tool(ok())],
      [],
    );
    expect(there.plans).toMatchObject([{ why: 'damaged', add: [] }]);
    const nothing = planRestore(
      { tools: { lists: null }, pins: [] },
      [{ ...tool(ok()), saved: { ...lists, complete: (data) => data.lists } }],
      [],
    );
    expect(nothing.plans).toMatchObject([{ why: 'damaged' }]);
    const here = plan([list('a', 'A')], { status: 'damaged' });
    expect(here.plans).toMatchObject([{ why: 'unread', add: [] }]);
    expect(countAdds(here)).toBe(0);
  });

  test('names a tool that this site does not have', () => {
    const made = planRestore(
      { tools: { later: {}, lists: { lists: [] } }, pins: [] },
      [tool(ok()), tool(ok(), 'not-in-it')],
      [],
    );
    expect(made.unknown).toEqual(['later']);
    expect(made.plans.map(({ id }) => id)).toEqual(['lists']);
  });

  test('pins come after the ones here, up to eight', () => {
    const ids = [...'abcdefghij'];
    const tools = ids.map((id) => tool(ok(), id));
    const pinsOf = (pins, here) => {
      const made = planRestore({ tools: {}, pins }, tools, here);
      return [made.pins, made.pinsLeft];
    };
    expect(pinsOf(['a', 'b', 'b', 'gone'], ['b'])).toEqual([['a'], []]);
    // One for a tool that this site doesn't have is named.
    const pins = ['a', 'gone', 'gone'];
    expect(planRestore({ tools: {}, pins }, tools, []).unknownPins).toEqual([
      'gone',
    ]);
    // Once is enough, when its work is in the file too.
    const both = { tools: { gone: {} }, pins };
    expect(planRestore(both, tools, []).unknownPins).toEqual([]);
    expect(pinsOf(ids, ['a', 'b', 'c'])).toEqual([
      ['d', 'e', 'f', 'g', 'h'],
      ['i', 'j'],
    ]);
    expect(pinsOf(['j'], ids.slice(0, 9))).toEqual([[], ['j']]);
  });
});

describe('addPlanned', () => {
  test('goes to the end with new ids, and what was open stays open', () => {
    const { plans } = plan(
      [list('a', 'A', [], 'long ago')],
      ok(list('z', 'Z')),
    );
    const all = addPlanned(lists, plans[0], counter(), 'now');
    expect(all.selectedId).toBe('z');
    expect(all.lists).toEqual([
      list('z', 'Z'),
      list('new1', 'A', [], 'long ago'),
    ]);
  });

  test('in an empty tool the first one opens', () => {
    const { plans } = plan([list('a', 'A'), list('b', 'B')], {
      status: 'empty',
    });
    expect(addPlanned(lists, plans[0], counter(), 'now').selectedId).toBe(
      'new1',
    );
    expect(emptyWork(lists)).toEqual({ lists: [], selectedId: null });
  });

  test('a plan without anything to add changes nothing', () => {
    const here = ok(list('a', 'A'));
    const { plans } = plan([list('a', 'A')], here);
    expect(addPlanned(lists, plans[0], counter(), 'now')).toEqual(here.data);
  });

  test('a second time there is nothing left to add', () => {
    const items = [
      list('a', 'A', [row('x', 'desk'), row('y', 'chair', 'x')]),
      list('b', 'A'),
    ];
    const first = plan(items, { status: 'empty' });
    const data = addPlanned(lists, first.plans[0], counter(), 'now');
    const second = plan(items, { status: 'ok', data });
    expect(countAdds(second)).toBe(0);
    expect(second.plans[0]).toMatchObject({ here: 2, changed: 0 });
  });
});

describe('writeAll', () => {
  test('writes everything', () => {
    const saved = {};
    const save = (id, data) => {
      saved[id] = data;
      return { status: 'ok' };
    };
    const writes = [
      { id: 'a', before: null, after: 1 },
      { id: 'b', before: 'old', after: 2 },
    ];
    expect(writeAll(writes, save, () => {})).toEqual({ status: 'ok' });
    expect(saved).toEqual({ a: 1, b: 2 });
  });

  test('puts back what it wrote when one does not fit', () => {
    const back = [];
    const save = (id) => ({ status: id === 'c' ? 'full' : 'ok' });
    const writes = ['a', 'b', 'c', 'd'].map((id) => ({
      id,
      before: `${id} before`,
      after: {},
    }));
    const putBack = (...all) => Boolean(back.push(all));
    expect(writeAll(writes, save, putBack)).toEqual({
      status: 'full',
      isBack: true,
    });
    expect(writeAll(writes, save, () => false)).toEqual({
      status: 'full',
      isBack: false,
    });
    expect(back).toEqual([
      ['b', 'b before'],
      ['a', 'a before'],
    ]);
  });
});

test('what is of a kind that is not open here is named, and the rest is added', () => {
  const list = (id, title, more) => ({ id, title, rows: [], ...more });
  const closed = { isIn: ({ kind }) => kind === 'drawn', why: 'A drawing.' };
  const planned = (saved, items) =>
    planRestore(
      { tools: { lists: { lists: items, selectedId: null } }, pins: [] },
      [{ ...tool({ status: 'empty' }), saved }],
      [],
    ).plans[0];
  const items = [list('a', 'Shop'), list('b', 'Map', { kind: 'drawn' }), null];
  const own = planned({ ...lists, closed }, items);
  expect(own.closed).toEqual([{ title: 'Map', why: 'A drawing.' }]);
  expect(own.add.map(({ title }) => title)).toEqual(['Shop']);
  expect(own.broken).toEqual([3]);
  const nameless = [null, list('b', ' ', { kind: 'drawn' })];
  expect(planned({ ...lists, closed }, nameless)).toMatchObject({
    closed: [{ title: 2, why: 'A drawing.' }],
    broken: [1],
  });
  // Without that kind, it is only a part that nobody knows.
  expect(planned(lists, items.slice(0, 1)).closed).toEqual([]);
});

import { expect, test } from 'vitest';
import {
  EMPTY_HOME,
  itemsIn,
  openedItems,
  readHome,
  whenOpened,
  withOpened,
  withoutPin,
  withPin,
} from './home.js';

const one = (tool, item, at = 'then') => ({ tool, item, at });

test('reads what it saved, and nothing else', () => {
  const home = { pins: ['a'], opened: [one('a', '1')] };
  expect(readHome({ status: 'ok', data: { ...home, more: 1 } })).toEqual(home);
  expect(readHome({ status: 'empty' })).toBe(EMPTY_HOME);
  expect(readHome({ status: 'damaged', data: home })).toBe(EMPTY_HOME);
  for (const data of [
    null,
    'x',
    { pins: 'a', opened: [] },
    { pins: [1], opened: [] },
    { pins: ['a', 1], opened: [] },
    { pins: [], opened: [one('a', '1'), null] },
    { pins: [], opened: 'a' },
    { pins: [], opened: [null] },
    { pins: [], opened: [{ tool: 'a', item: 1, at: 'x' }] },
    { pins: [], opened: [{ tool: 1, item: 'a', at: 'x' }] },
    { pins: [], opened: [{ tool: 'a', item: 'a' }] },
  ]) {
    expect(readHome({ status: 'ok', data })).toBe(EMPTY_HOME);
  }
});

test('the last one opened goes first, once, and twenty are kept', () => {
  let home = EMPTY_HOME;
  for (let count = 1; count <= 25; count += 1) {
    home = withOpened(home, 'a', `${count}`, 'then');
  }
  expect(home.opened).toHaveLength(20);
  home = withOpened(home, 'a', '20', 'now');
  expect(home.opened[0]).toEqual(one('a', '20', 'now'));
  expect(home.opened.filter(({ item }) => item === '20')).toHaveLength(1);
  // The same id in another tool is another item.
  expect(withOpened(home, 'b', '20', 'now').opened).toHaveLength(20);
  expect(withOpened(home, 'b', '20', 'now').opened[1].tool).toBe('a');
});

test('eight tools can be pinned, each once', () => {
  let home = EMPTY_HOME;
  for (const id of 'abcdefghi') home = withPin(home, id);
  expect(home.pins).toEqual([...'abcdefgh']);
  expect(withPin(withoutPin(home, 'c'), 'a').pins).toEqual([...'abdefgh']);
  expect(withPin(withoutPin(home, 'c'), 'i').pins.at(-1)).toBe('i');
});

test('finds the items in the work of any tool', () => {
  const items = [{ id: '1', title: 'One' }];
  expect(itemsIn({ selectedId: '1', stories: items })).toEqual(items);
  expect(
    itemsIn({ stories: [...items, null, { id: '2' }, { title: 'x' }] }),
  ).toEqual(items);
  for (const data of [null, undefined, 'x', {}, { selectedId: null }]) {
    expect(itemsIn(data)).toEqual([]);
  }
});

test('shows what was opened and is still there, with the title it has now', () => {
  const saved = {
    a: { status: 'ok', data: { lists: [{ id: '1', title: 'New title' }] } },
    b: { status: 'damaged' },
    c: { status: 'ok', data: { lists: [{ id: '1', title: 'Closed' }] } },
  };
  let reads = 0;
  const read = (tool) => {
    reads += 1;
    return saved[tool];
  };
  const opened = [one('c', '1'), one('a', '1'), one('a', '2'), one('b', '1')];
  expect(
    openedItems({ pins: [], opened }, read, (tool) => tool !== 'c'),
  ).toEqual([{ ...one('a', '1'), title: 'New title' }]);
  expect(reads).toBe(2);
});

test('says when it was in words', () => {
  const now = new Date(2027, 2, 14, 0, 30);
  const said = (...parts) => whenOpened(new Date(...parts).toISOString(), now);
  expect(said(2027, 2, 14, 0, 1)).toBe('Today');
  expect(said(2027, 2, 15)).toBe('Today');
  expect(said(2027, 2, 13, 23, 59)).toBe('Yesterday');
  expect(said(2027, 2, 12)).toBe('March 12');
  expect(said(2026, 11, 31)).toBe('December 31, 2026');
  expect(whenOpened('no date', now)).toBe('');
});

test('the same id in another tool stays in the list', () => {
  const home = { pins: [], opened: [one('a', '1'), one('a', '2')] };
  expect(withOpened(home, 'b', '1', 'now').opened).toEqual([
    one('b', '1', 'now'),
    ...home.opened,
  ]);
});

test('work that can not be read has nothing that was opened', () => {
  const home = { pins: [], opened: [one('a', '1')] };
  const data = { logs: [{ id: '1', title: 'One' }] };
  const isOpen = () => true;
  expect(
    openedItems(home, () => ({ status: 'damaged', data }), isOpen),
  ).toEqual([]);
  expect(openedItems(home, () => ({ status: 'empty' }), isOpen)).toEqual([]);
});

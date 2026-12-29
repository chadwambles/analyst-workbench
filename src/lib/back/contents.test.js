import { expect, test } from 'vitest';
import { contentsOf } from './contents.js';

const same = (a, b) => contentsOf(a) === contentsOf(b);

test('new ids, another time and another order of parts are no change', () => {
  const one = {
    id: 'a',
    title: 'One',
    updatedAt: 'then',
    rows: [
      { id: 'r1', after: '' },
      { id: 'r2', after: 'r1' },
    ],
  };
  const other = {
    rows: [
      { after: '', id: 'x9' },
      { after: 'x9', id: 'x3' },
    ],
    updatedAt: 'now',
    title: 'One',
    id: 'b',
  };
  expect(same(one, other)).toBe(true);
});

test('other words, another order of rows and another link are a change', () => {
  const rows = [
    { id: 'r1', after: '' },
    { id: 'r2', after: 'r1' },
    { id: 'r3', after: 'r1' },
  ];
  const item = { id: 'a', title: 'One', rows };
  expect(same(item, { ...item, title: 'Two' })).toBe(false);
  expect(same(item, { ...item, rows: rows.toReversed() })).toBe(false);
  expect(
    same(item, { ...item, rows: rows.with(2, { id: 'r3', after: 'r2' }) }),
  ).toBe(false);
  expect(same(item, { ...item, more: '' })).toBe(false);
});

test('a list and an object with the same values differ', () => {
  expect(same({ rows: ['x'] }, { rows: { 0: 'x' } })).toBe(false);
});

test('an id that is not text is no place to point to', () => {
  expect(same({ rows: [{ id: 1 }, { after: 1 }] }, { rows: [{}, {}] })).toBe(
    false,
  );
});

test('a second row with the same id keeps the place of the first', () => {
  const rows = (ids, after) => ({
    rows: [...ids.map((id) => ({ id })), { after }],
  });
  expect(same(rows(['a', 'a', 'b'], 'a'), rows(['c', 'x', 'd'], 'c'))).toBe(
    true,
  );
});

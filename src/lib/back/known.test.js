import { expect, test } from 'vitest';
import { isKnown } from './known.js';

const parts = {
  own: ['who', 'rows', 'about'],
  rows: ['name'],
  about: ['size'],
};
const item = {
  id: 'a',
  title: 'A',
  updatedAt: 'then',
  who: null,
  rows: [{ id: 'b', name: 'x' }, 'text'],
  about: { size: '3' },
};

test('an item with the parts of this site is known', () => {
  expect(isKnown(item, parts)).toBe(true);
  expect(isKnown({}, parts)).toBe(true);
});

test('a title that is no text is damaged, not newer', () => {
  for (const title of [{ a: 1 }, [], 5, null]) {
    expect(isKnown({ ...item, title }, parts)).toBe(true);
  }
});

test.each([
  ['a part', { color: 'red' }],
  ['a list', { later: [] }],
  ['a part in the second row', { rows: [{ name: 'x' }, { under: 'b' }] }],
  ['a part of a part', { about: { size: '3', color: 'red' } }],
  ['rows where there was text', { who: [{ name: 'x' }] }],
])('one with %s that is new is not', (_, more) => {
  expect(isKnown({ ...item, ...more }, parts)).toBe(false);
});

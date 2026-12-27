import { expect, test } from 'vitest';
import { looksLikeData, namesOf } from './columnNames.js';

test.each([
  ['maria@example.com', true],
  ['(555) 010-0199', true],
  ['+1 555 010 0199', true],
  ['2027-05-03', true],
  ['5/3/2027', true],
  ['email', false],
  ['@home', false],
  ['2027', false],
  ['Q1 2027', false],
  ['total (USD)', false],
  ['1.5', false],
  ['', false],
])('%s as a heading looks like data: %s', (heading, isData) => {
  expect(looksLikeData({ headings: ['city', heading] })).toBe(isData);
});

test('a line break in a heading is a space', () => {
  expect(namesOf({ headings: ['Order \r\n ID', ' Order ID '] })).toEqual([
    'Order ID',
    'Order ID (2)',
  ]);
});

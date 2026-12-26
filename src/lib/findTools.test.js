import { expect, test } from 'vitest';
import { tools } from '../tools/registry.js';
import { findTools } from './findTools.js';

const names = (typed, list = tools) =>
  findTools(list, typed).map(({ name }) => name);

test.each([
  ['', []],
  ['   ', []],
  ['story', ['User story writer', 'Story splitter', 'Story map']],
  ['STORY', ['User story writer', 'Story splitter', 'Story map']],
  [' user  writer ', ['User story writer']],
  ['writer user', ['User story writer']],
  [
    'sql',
    [
      'Data profile queries',
      'Category cleaner',
      'Test data maker',
      'Window function builder',
    ],
  ],
  ['zebra', []],
  ['story zebra', []],
  ['.*', []],
])('"%s" finds %j', (typed, expected) => {
  expect(names(typed)).toEqual(expected);
});

test('a match in the name comes before one in the description', () => {
  const list = [
    { name: 'One', description: 'Makes a map', available: true },
    { name: 'Process map', description: 'Steps', available: true },
  ];
  expect(names('map', list)).toEqual(['Process map', 'One']);
  expect(names('steps process', list)).toEqual(['Process map']);
});

test('accents make no difference', () => {
  const list = [{ name: 'Résumé', description: 'Çan', available: true }];
  expect(names('resume can', list)).toEqual(['Résumé']);
  expect(names('résumé', list)).toEqual(['Résumé']);
});

test('a tool that is not ready is not found', () => {
  const list = [{ name: 'Later', description: 'x', available: false }];
  expect(names('later', list)).toEqual([]);
});

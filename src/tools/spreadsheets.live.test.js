import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import * as files from './files.previews.js';
import { needs } from './needs.js';
import { groups, readyTools, tools } from './registry.js';
import * as here from './spreadsheets.previews.js';

// AC-60 in specs/formula-explainer.md, and the same criterion of the four that wait.
const OPEN = [
  'formula-explainer',
  'formula-error',
  'lookup-builder',
  'conditional-formula',
];
const WAIT = [
  'column-fixer',
  'pivot-planner',
  'workbook-checker',
  'formula-converter',
];

test('AC-60: the live site has four of the eight tools', () => {
  expect({ ...here }).toEqual({ tools: [], needs: {} });
  expect(groups).toHaveLength(8);
  expect(groups.find(({ id }) => id === 'spreadsheets').tools).toEqual(OPEN);
  expect(tools).toHaveLength(60);
  expect(readyTools).toHaveLength(59);
  const listed = [
    ...tools.map(({ id }) => id),
    ...groups.flatMap((group) => group.tools),
    ...Object.keys(needs),
  ];
  expect(listed.filter((id) => WAIT.includes(id))).toEqual([]);
});

test('AC-60: none of the files of the other four are asked for, and all others are', () => {
  const folders = readdirSync(import.meta.dirname, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'random')
    .map(({ name }) => name)
    .filter((name) => !WAIT.includes(name));
  const foldersOf = (list) => [
    ...new Set(Object.keys(list).map((path) => path.split('/')[1])),
  ];
  expect(foldersOf(files.pages)).toEqual(folders);
  expect(foldersOf(files.savedFiles)).toEqual(folders);
});

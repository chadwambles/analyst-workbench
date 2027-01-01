import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import * as files from './files.previews.js';
import { needs } from './needs.js';
import { groups, tools } from './registry.js';
import * as here from './spreadsheets.previews.js';

// AC-60 in specs/formula-explainer.md, and the same criterion in the other seven.
const IDS = [
  'formula-explainer',
  'formula-error',
  'lookup-builder',
  'conditional-formula',
  'column-fixer',
  'pivot-planner',
  'workbook-checker',
  'formula-converter',
];

test('AC-60: the live site has seven headings and none of the new tools', () => {
  expect({ ...here }).toEqual({ tools: [], groups: [], needs: {} });
  expect(groups).toHaveLength(7);
  expect(tools).toHaveLength(56);
  const listed = [...tools.map(({ id }) => id), ...Object.keys(needs)];
  expect(listed.filter((id) => IDS.includes(id))).toEqual([]);
});

test('AC-60: none of their files are asked for, and all others are', () => {
  const folders = readdirSync(import.meta.dirname, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'random')
    .map(({ name }) => name)
    .filter((name) => !IDS.includes(name));
  const foldersOf = (list) => [
    ...new Set(Object.keys(list).map((path) => path.split('/')[1])),
  ];
  expect(foldersOf(files.pages)).toEqual(folders);
  expect(foldersOf(files.savedFiles)).toEqual(folders);
});

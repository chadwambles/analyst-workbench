import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import * as files from './files.previews.js';
import { needs } from './needs.js';
import { groups, tools } from './registry.js';
import * as here from './working-with-ai.previews.js';

// "The live site" in specs/prompt-checker.md, and the same criterion in the other seven.
const IDS = [
  'prompt-checker',
  'safe-to-paste',
  'answer-checker',
  'agent-instructions',
  'ai-fit',
  'ai-test-set',
  'ai-requirements',
  'ai-cost',
];

test('the live site has eight headings and none of the new tools', () => {
  expect({ ...here }).toEqual({ tools: [], groups: [], needs: {} });
  expect(groups).toHaveLength(8);
  expect(tools).toHaveLength(64);
  const listed = [...tools.map(({ id }) => id), ...Object.keys(needs)];
  expect(listed.filter((id) => IDS.includes(id))).toEqual([]);
});

test('none of their files are asked for, and all others are', () => {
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

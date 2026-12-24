import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import { skillProblem } from '../src/lib/skill.js';
import {
  findProblems,
  starterFiles,
} from '../.claude/skills/add-tool/create.js';

const ID = 'kpi-cards';
// Here it is always still to come, whatever the site shows.
vi.mock('../src/tools/registry.js', async (original) => {
  const { tools } = await original();
  return {
    tools: tools.map((tool) =>
      tool.id === 'kpi-cards' ? { ...tool, available: false } : tool,
    ),
  };
});
const template = readFileSync('specs/_template.md', 'utf8').replace(
  /\r\n/g,
  '\n',
);
const plan = '| 9.1 | Everything | Done |';

// The template as someone would fill it in, for an invented tool. If the
// template changes so that create.js can't read it, these tests fail.
function fillIn(text) {
  let number = 0;
  return text
    .replace(/^>.*\n/gm, '')
    .replace('Status: draft', 'Status: approved 2026-01-01')
    .replace('| "[Plain words for it]" |', '| "Needs a target" |')
    .replace('Required columns: [columns]', 'Required columns: card, target')
    .replace('Columns: [columns, in order]', 'Columns: card, target, status')
    .replace('works them out: [columns]', 'works them out: status')
    .replace(/\[skill-name\]/g, 'write-kpi-cards')
    .replace(/\[do the work\]/g, 'write KPI cards')
    .replace(/\[tool-id\]/g, ID)
    .replace(/^### \[Items\]$/m, '### Cards')
    .replace(/\[an item\]/g, 'a card')
    .replace(/\[items\]/g, 'cards')
    .replace(/\[(item|part)\]/g, 'card')
    .replace(/AC-\[n\]/g, () => `AC-${(number += 1)}`)
    .replace(/\[[^\]\n]*\]/g, 'something')
    .replace(/(## Acceptance criteria)([^]*?)(?=^## )/m, (all) =>
      all.replace(/^### .*$/gm, '$& (step 9.1)'),
    );
}
const spec = fillIn(template);
const problems = (changed, id = ID) =>
  findProblems(id, { spec: changed, plan }).join('\n');

test('a filled-in spec can start', () => {
  expect(problems(spec)).toBe('');
});

test.each([
  ['no spec', '', 'There is no specs/kpi-cards.md'],
  ['the empty template', template, 'not filled in'],
  [
    'a draft',
    spec.replace('Status: approved', 'Status: draft'),
    'not approved',
  ],
  [
    'no Import section',
    spec.replace('\n## Import\n', '\n## Other\n'),
    'no "Import" section',
  ],
  [
    'no criteria for the skill',
    spec.replace('### Agent instructions and skill (', '### Other ('),
    '"Agent instructions and skill" has no acceptance criteria',
  ],
  ['a gap in the numbers', spec.replace('**AC-2 ', '**AC-99 '), 'no gaps'],
  [
    'no step',
    spec.replace('### Status (step 9.1)', '### Status'),
    'their step',
  ],
  [
    'a step that is not planned',
    spec.replace('### Status (step 9.1)', '### Status (step 9.7)'),
    'no step 9.7',
  ],
  [
    'an unknown required column',
    spec.replace('Required columns: card', 'Required columns: owner'),
    'not a CSV column: owner',
  ],
])('stops at %s', (_, changed, reason) => {
  expect(problems(changed)).toContain(reason);
});

test('stops at a tool that is unknown or already on the site', () => {
  expect(problems(spec, 'no-such-tool')).toContain('not in');
  expect(problems(spec, 'user-story-writer')).toContain('already on the site');
});

test('makes the starter files from the spec', () => {
  const files = starterFiles(ID, spec);
  const folder = `src/tools/${ID}`;
  expect(Object.keys(files)).toEqual([
    `${folder}/logic.js`,
    `${folder}/logic.test.js`,
    `${folder}/import.js`,
    `${folder}/import.test.js`,
    `${folder}/resources.js`,
    `${folder}/SKILL.md`,
    `${folder}/guide.md`,
    `e2e/${ID}.spec.js`,
  ]);
  expect(files[`${folder}/logic.js`]).toContain('["Needs a target","Ready"]');
  expect(files[`${folder}/import.js`]).toContain('["card","target"]');
  expect(files[`${folder}/resources.js`]).toContain('"KPI cards"');
  expect(skillProblem(files[`${folder}/SKILL.md`])).toBeNull();
  expect(files[`${folder}/guide.md`]).toContain('- [Claude](https://');

  const criteria = spec.match(/^- \*\*AC-\d+/gm).length;
  const waiting = files[`e2e/${ID}.spec.js`].match(/test\.fixme\('AC-/g);
  expect(waiting).toHaveLength(criteria);
});

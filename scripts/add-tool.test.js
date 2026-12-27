import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import { fromText } from '../src/lib/sheet/in.js';
import { isSavedWork } from '../src/lib/sheet/work.js';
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
    .replace('[Tool name]', 'KPI cards')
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

test('stops at a tool with no spec, or already on the site', () => {
  expect(problems('', 'no-such-tool')).toContain('Check the spelling');
  expect(problems(spec, 'user-story-writer')).toContain('already on the site');
});

test('stops when the items hold no rows, or cannot be read', () => {
  const rows = /,?\n {6}"something": \[[^]*?\n {6}\]/;
  expect(spec).toMatch(rows);
  expect(problems(spec.replace(rows, ''))).toContain('no list of rows');
  expect(problems(spec.replace('"selectedId"', 'selectedId'))).toContain(
    'read as JSON',
  );
});

test('makes the starter files from the spec', () => {
  const files = starterFiles(ID, spec);
  const folder = `src/tools/${ID}`;
  expect(Object.keys(files)).toEqual([
    `${folder}/logic.js`,
    `${folder}/logic.test.js`,
    `${folder}/exchange.test.js`,
    `${folder}/index.jsx`,
    `${folder}/sample.json`,
    `${folder}/Sample.jsx`,
    `${folder}/Guide.jsx`,
    `${folder}/saved.js`,
    `${folder}/resources.js`,
    `${folder}/SKILL.md`,
    `${folder}/guide.md`,
    `e2e/${ID}.spec.js`,
  ]);
  expect(files[`${folder}/logic.js`]).toContain('none: "Needs a target"');
  expect(files[`${folder}/resources.js`]).toContain('"KPI cards"');
  expect(skillProblem(files[`${folder}/SKILL.md`])).toBeNull();
  expect(files[`${folder}/guide.md`]).toContain('- [Claude](https://');

  const criteria = spec.match(/^- \*\*AC-\d+/gm).length;
  const waiting = files[`e2e/${ID}.spec.js`].match(/test\.fixme\('AC-/g);
  expect(waiting).toHaveLength(criteria);
});

// What src/tools/sheets.test.js asks of every tool of this kind, so that the
// checks pass from the start.
test('the starter is a small tool that works', async () => {
  const files = starterFiles(ID, spec);
  const read = (name) => files[`src/tools/${ID}/${name}`];
  const { sheet, STATUS } = await import(
    `data:text/javascript,${encodeURIComponent(read('logic.js'))}`
  );
  expect(sheet).toMatchObject({ key: 'cards', item: 'card', column: 'card' });
  expect(Object.keys(sheet.tables)).toEqual(['something']);

  const sample = JSON.parse(read('sample.json'));
  expect(isSavedWork(sheet, sample)).toBe(true);
  expect(sample.cards.map(sheet.status)).toEqual([STATUS.ready, STATUS.none]);

  const [, example] = read('SKILL.md').match(/```\n(## [^]*?)```/);
  const { found, notes = [] } = fromText(sheet, example);
  expect(notes).toEqual([]);
  expect(found.map(({ status }) => status)).toEqual(['Ready']);
});

test('a new tool does not have to be in the registry yet', () => {
  const other = spec.replaceAll(ID, 'new-tool');
  expect(problems(other, 'new-tool')).toBe('');
});

const logicOf = (changed) =>
  starterFiles(ID, changed)[`src/tools/${ID}/logic.js`];

test('the parts are named as in the CSV, or it says they are not', () => {
  expect(logicOf(spec)).toContain('TO WRITE: the name of each part');
  const named = spec
    .replace(
      'Columns: card, target, status',
      'Columns: card, row, and then, how much, status, missing',
    )
    .replace('works them out: status', 'works them out: status and missing');
  expect(logicOf(named)).not.toContain('TO WRITE: the name of each part');
  expect(logicOf(named)).toContain('"name":"and then"');
  expect(logicOf(named)).toContain('"name":"how much"');
});

test('a first part with choices gets one of them in the sample', () => {
  const changed = spec.replace(
    /(within a card",\n +"card": )"[^"]+"/,
    '$1"empty, low or high"',
  );
  expect(changed).not.toBe(spec);
  const files = starterFiles(ID, changed);
  const sample = JSON.parse(files[`src/tools/${ID}/sample.json`]);
  expect(sample.cards[0].something[0].card).toBe('low');
});

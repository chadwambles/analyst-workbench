import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { textFor } from '../../scripts/variants.js';
import { readSkill, skillProblem } from '../lib/skill.js';

const here = new URL('./', import.meta.url);
const tools = readdirSync(here).filter((name) =>
  existsSync(new URL(`${name}/index.jsx`, here)),
);

test.each(tools)('AC-37: %s has a SKILL.md that agents accept', (tool) => {
  const file = readFileSync(new URL(`${tool}/SKILL.md`, here), 'utf8');
  for (const isLive of [true, false]) {
    expect(skillProblem(textFor(file, isLive))).toBeNull();
  }
});

const skill = (name, description, instructions = '# Do it\n') =>
  `---\nname: ${name}\ndescription: ${description}\n---\n\n${instructions}`;

test.each([
  ['x'.repeat(65), 'ok', 'over 64'],
  ['Write-Stories', 'ok', 'lowercase'],
  ['write stories', 'ok', 'lowercase'],
  ['', 'ok', 'lowercase'],
  ['fine', '', 'description is empty'],
  ['fine', 'x'.repeat(201), 'over 200'],
  ['fine', 'Checks a table: what is allowed', 'needs quotes'],
  ['fine', '"Checks" a table', 'needs quotes'],
  ['fine', 'Checks a table:', 'needs quotes'],
])(
  'AC-37: refuses the name %j with the description %j',
  (name, text, reason) => {
    expect(skillProblem(skill(name, text))).toContain(reason);
  },
);

test('the limits themselves are accepted, and a missing block is not', () => {
  expect(skillProblem(skill('x'.repeat(64), 'x'.repeat(200)))).toBeNull();
  expect(skillProblem(skill('fine', '"Checks a table: all"'))).toBeNull();
  expect(skillProblem('# Do it')).not.toBeNull();
  expect(skillProblem(skill('fine', 'ok', ''))).toContain('no instructions');
});

test('the instructions keep their own lines and rules', () => {
  const text = '# Do it\n\n---\n\nMore\n';
  expect(readSkill(skill('fine', 'ok', text)).instructions).toBe(text);
});

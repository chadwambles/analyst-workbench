// A PostToolUse hook for Edit and Write. Reports what ESLint and Prettier say
// about the file that was just edited. It changes nothing itself.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const project = join(import.meta.dirname, '..', '..');
const { tool_input: input } = JSON.parse(readFileSync(0, 'utf8') || '{}');
const file = input?.file_path;
const inside = file && relative(project, file);
if (!inside || /^\.\.|^[a-z]:/i.test(inside) || !existsSync(file)) {
  process.exit(0);
}

const run = (script, ...words) =>
  spawnSync(
    process.execPath,
    [join(project, 'node_modules', ...script), ...words, inside],
    { cwd: project, encoding: 'utf8' },
  );

const checks = [
  run(['prettier', 'bin', 'prettier.cjs'], '--check', '--ignore-unknown'),
];
if (/\.jsx?$/.test(inside)) {
  checks.push(run(['eslint', 'bin', 'eslint.js'], '--no-warn-ignored'));
}
const problems = checks
  .filter(({ status }) => status !== 0)
  .map(({ stdout, stderr }) => `${stdout}${stderr}`.trim());
if (problems.length > 0) {
  console.error(`Fix this in ${inside}:\n\n${problems.join('\n\n')}`);
  process.exit(2);
}

import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// Each test starts programs of its own, which takes long on a busy computer.
vi.setConfig({ testTimeout: 60_000 });

const hook = (name) => join(import.meta.dirname, '../.claude/hooks', name);
const run = (name, input, { words = [], env = {} } = {}) =>
  spawnSync(process.execPath, [hook(name), ...words], {
    input: JSON.stringify(input),
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });

let folder;
beforeEach(() => {
  // A space, as in the name of the project's own folder.
  folder = mkdtempSync(join(tmpdir(), 'a project '));
  mkdirSync(join(folder, 'src'));
  mkdirSync(join(folder, 'docs'));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

const write = (path, text) => writeFileSync(join(folder, path), text);

// Its check fails while src/a.js says "broken", and counts how often it ran.
function stop({ again = false } = {}) {
  write(
    'check.cjs',
    `const { appendFileSync, readFileSync } = require('node:fs');
appendFileSync('runs.txt', '.');
if (readFileSync('src/a.js', 'utf8').includes('broken')) {
  console.log('a test failed');
  process.exit(1);
}`,
  );
  return run(
    'check-before-stopping.js',
    { hook_event_name: 'Stop', stop_hook_active: again },
    { words: ['node check.cjs'], env: { CLAUDE_PROJECT_DIR: folder } },
  );
}
const runs = () => readFileSync(join(folder, 'runs.txt'), 'utf8').length;

test('a turn can end when the check passes, and it is not run again', () => {
  write('src/a.js', 'fine');
  expect(stop().status).toBe(0);
  expect(stop().status).toBe(0);
  expect(runs()).toBe(1);
  write('docs/words.md', 'only a document');
  expect(stop().status).toBe(0);
  expect(runs()).toBe(1);
  write('src/a.js', 'also fine');
  expect(stop().status).toBe(0);
  expect(runs()).toBe(2);
});

test('a failing check sends Claude back, until it is fixed', () => {
  write('src/a.js', 'broken');
  const { status, stderr } = stop();
  expect(status).toBe(2);
  expect(stderr).toContain('a test failed');
  expect(stderr).toContain('Try 1 of 3');
  write('src/a.js', 'fine');
  expect(stop().status).toBe(0);
});

test('it gives way after three failures, and starts again after a change', () => {
  write('src/a.js', 'broken');
  expect([stop().status, stop({ again: true }).status]).toEqual([2, 2]);
  const third = stop({ again: true });
  expect(third.status).toBe(0);
  const { systemMessage } = JSON.parse(third.stdout);
  expect(systemMessage).toContain('still fails');
  expect(systemMessage).toContain('a test failed');
  expect(stop().status).toBe(0);
  expect(runs()).toBe(3);
  write('src/a.js', 'broken in another way');
  expect(stop().status).toBe(2);
});

test('each turn has three tries of its own', () => {
  write('src/a.js', 'broken');
  stop();
  stop({ again: true });
  expect(stop().stderr).toContain('Try 1 of 3');
});

test('a change to anything the check reads runs it again', () => {
  write('src/a.js', 'fine');
  stop();
  mkdirSync(join(folder, 'specs'));
  mkdirSync(join(folder, '.claude/skills'), { recursive: true });
  const read = [
    'vite.config.js',
    'PLAN.md',
    'specs/a.md',
    '.claude/skills/create.js',
  ];
  for (const path of read) {
    write(path, 'new');
    stop();
  }
  expect(runs()).toBe(1 + read.length);
});

const edited = (path) =>
  run('check-edited-file.js', { tool_input: { file_path: path } });

test('an edited file with a problem is reported, and left as it is', () => {
  const path = join(import.meta.dirname, 'left-over-from-a-test.js');
  const text = 'const  unused = 1\n';
  try {
    writeFileSync(path, text);
    const { status, stderr } = edited(path);
    expect(status).toBe(2);
    expect(stderr).toContain('no-unused-vars');
    expect(stderr).toContain('Code style issues');
    expect(readFileSync(path, 'utf8')).toBe(text);
  } finally {
    rmSync(path, { force: true });
  }
});

test('a clean file, a missing one and one outside the project are fine', () => {
  expect(edited(hook('check-edited-file.js')).status).toBe(0);
  expect(edited(join(import.meta.dirname, 'not-there.js')).status).toBe(0);
  write('src/a.js', 'const  unused = 1');
  expect(edited(join(folder, 'src/a.js')).status).toBe(0);
  expect(run('check-edited-file.js', {}).status).toBe(0);
});

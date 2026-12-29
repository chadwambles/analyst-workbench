// npm run mutation -- [tool-id ...]
// Breaks each tool's rules in small ways and checks that a logic test notices.
// Without a tool it takes them all, about ten minutes. A tool that didn't change
// since its last run on this computer keeps that score. Fails under the floor.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPORTS = 'reports/mutation';
const LOWEST = 80;

const readJson = (path) =>
  existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;

// What tools share, tried as if they were tools too: the engine of the newer ones, and
// the backup and what the home page finds and remembers, and the reader of SQL.
const SHARED = 'sheet';
const PARTS = [SHARED, 'back', 'sql'];
const folderOf = (tool) =>
  PARTS.includes(tool) ? `src/lib/${tool}` : `src/tools/${tool}`;

export const toolIds = () => [
  ...readdirSync('src/tools', { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'random')
    .map(({ name }) => name),
  ...PARTS,
];

const filesIn = (folder) =>
  readdirSync(folder)
    .filter((name) => /\.(js|json|md)$/.test(name))
    .map((name) => join(folder, name));

// Everything that can change the score. A change in any of it runs it again.
function fingerprint(tool) {
  const hash = createHash('sha256');
  for (const path of [
    ...filesIn(folderOf(tool)),
    ...filesIn('src/lib'),
    // A tool that doesn't use it is tried again too. That is only slower.
    ...(tool === SHARED ? [] : filesIn(folderOf(SHARED))),
    'stryker.config.js',
    'scripts/mutation.js',
    'scripts/variants.js',
    'vitest.mutation.config.js',
    'package-lock.json',
  ].sort()) {
    hash.update(path).update(readFileSync(path));
  }
  return hash.digest('hex');
}

// Noticed of those that were tried, in percent with one decimal, rounded down.
// untried is code that runs only once, when a file loads: tables of words and
// limits. Stryker can't tell which test is about those.
export function scoreOf(report) {
  const counts = { found: 0, missed: 0, untried: 0 };
  for (const { mutants } of Object.values(report.files)) {
    for (const { status } of mutants) {
      if (['Killed', 'Timeout'].includes(status)) counts.found += 1;
      if (['Survived', 'NoCoverage'].includes(status)) counts.missed += 1;
      if (status === 'Ignored') counts.untried += 1;
    }
  }
  const all = counts.found + counts.missed;
  return {
    ...counts,
    score: all ? Math.floor((counts.found / all) * 1000) / 10 : 0,
  };
}

// The floor in mutation-floors.json, and never under 80.
export function floorOf(tool) {
  return Math.max(LOWEST, readJson('mutation-floors.json')[tool] ?? 0);
}

// What no test noticed, one on a line.
function listMissed({ files }) {
  return Object.entries(files).flatMap(([path, { source, mutants }]) => {
    const lines = source.split(/\r?\n/);
    return mutants
      .filter(({ status }) => ['Survived', 'NoCoverage'].includes(status))
      .map(({ location: { start }, replacement }) => {
        const was = lines[start.line - 1].slice(start.column - 1).slice(0, 60);
        const now = replacement.replace(/\s+/g, ' ').slice(0, 60);
        return `  ${path}:${start.line}  ${was}  =>  ${now}`;
      });
  });
}

export function measure(tool) {
  const print = fingerprint(tool);
  const notePath = `${REPORTS}/${tool}.score.json`;
  const last = readJson(notePath);
  if (last?.print === print) return { ...last, tool, again: false };
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['node_modules/@stryker-mutator/core/bin/stryker.js', 'run'],
    {
      env: { ...process.env, TOOL: tool, FOLDER: folderOf(tool) },
      encoding: 'utf8',
    },
  );
  if (status !== 0) {
    throw new Error(
      `${tool}: the mutation tests did not run.\n${stdout}${stderr}`,
    );
  }
  const result = scoreOf(readJson(`${REPORTS}/${tool}.json`));
  writeFileSync(notePath, JSON.stringify({ print, ...result }));
  return { ...result, tool, again: true };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const asked = process.argv.slice(2);
  const unknown = asked.filter((tool) => !toolIds().includes(tool));
  if (unknown.length > 0) {
    console.error(`There is no tool called ${unknown.join(', ')}.`);
    process.exit(1);
  }
  for (const tool of asked.length > 0 ? asked : toolIds()) {
    const { score, missed, again } = measure(tool);
    const floor = floorOf(tool);
    const short = score < floor;
    if (short || asked.length > 0) {
      console.log(listMissed(readJson(`${REPORTS}/${tool}.json`)).join('\n'));
    }
    if (short) process.exitCode = 1;
    console.log(
      `${short ? 'TOO LOW ' : ''}${tool}: ${score} percent, at least ${floor}. ${missed} not noticed.${again ? '' : ' Not changed since the last run.'}`,
    );
  }
}

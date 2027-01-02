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

// The tools that can hurt somebody when a rule is wrong. A change there that makes the
// tests run out of time doesn't count as noticed, because on a slow computer that also
// happens to one that no test notices. So they get more time for each change.
const STRICT = ['csv-masker', 'safe-to-paste', 'private'];
const PATIENCE = 60000;

const readJson = (path) =>
  existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;

// What tools share, tried as if they were tools too: the engine of the newer ones, and
// the backup and what the home page finds and remembers, and the readers of SQL and formulas,
// and what finds private things in a text.
const SHARED = 'sheet';
const PARTS = [SHARED, 'back', 'sql', 'formula', 'private'];
const USES_PRIVATE = ['csv-masker', 'safe-to-paste', 'prompt-checker'];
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
    // Four tools read formulas with it, and one has tests of its words.
    ...(tool.startsWith('formula') || tool === 'conditional-formula'
      ? [
          ...filesIn('src/lib/formula'),
          ...filesIn('src/tools/formula-explainer'),
        ]
      : []),
    ...(USES_PRIVATE.includes(tool) ? filesIn('src/lib/private') : []),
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

const missedOnes = (isStrict) => [
  'Survived',
  'NoCoverage',
  ...(isStrict ? ['Timeout'] : []),
];

// Noticed of those that were tried, in percent with one decimal, rounded down.
// untried is code that runs only once, when a file loads: tables of words and
// limits. Stryker can't tell which test is about those. late is how many ran out of time.
export function scoreOf(report, isStrict = false) {
  const counts = { found: 0, missed: 0, untried: 0, late: 0 };
  for (const { mutants } of Object.values(report.files)) {
    for (const { status } of mutants) {
      if (status === 'Timeout') counts.late += 1;
      if (status === 'Killed' || (status === 'Timeout' && !isStrict))
        counts.found += 1;
      if (missedOnes(isStrict).includes(status)) counts.missed += 1;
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
function listMissed({ files }, isStrict) {
  return Object.entries(files).flatMap(([path, { source, mutants }]) => {
    const lines = source.split(/\r?\n/);
    return mutants
      .filter(({ status }) => missedOnes(isStrict).includes(status))
      .map(({ location: { start }, replacement, status }) => {
        const was = lines[start.line - 1].slice(start.column - 1).slice(0, 60);
        const now = replacement.replace(/\s+/g, ' ').slice(0, 60);
        const late = status === 'Timeout' ? '  (out of time)' : '';
        return `  ${path}:${start.line}  ${was}  =>  ${now}${late}`;
      });
  });
}

export function measure(tool) {
  const isStrict = STRICT.includes(tool);
  const print = fingerprint(tool);
  const notePath = `${REPORTS}/${tool}.score.json`;
  const last = readJson(notePath);
  if (last?.print === print) return { ...last, tool, again: false };
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['node_modules/@stryker-mutator/core/bin/stryker.js', 'run'],
    {
      env: {
        ...process.env,
        TOOL: tool,
        FOLDER: folderOf(tool),
        ...(isStrict && { PATIENCE }),
      },
      encoding: 'utf8',
    },
  );
  if (status !== 0) {
    throw new Error(
      `${tool}: the mutation tests did not run.\n${stdout}${stderr}`,
    );
  }
  const result = scoreOf(readJson(`${REPORTS}/${tool}.json`), isStrict);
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
      const report = readJson(`${REPORTS}/${tool}.json`);
      console.log(listMissed(report, STRICT.includes(tool)).join('\n'));
    }
    if (short) process.exitCode = 1;
    console.log(
      `${short ? 'TOO LOW ' : ''}${tool}: ${score} percent, at least ${floor}. ${missed} not noticed.${again ? '' : ' Not changed since the last run.'}`,
    );
  }
}

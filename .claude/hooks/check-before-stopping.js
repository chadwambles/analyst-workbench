// A Stop hook. Claude can't end a turn while "npm run check" fails. It runs
// only when something the check looks at has changed since the last pass, and
// gives way after three failures in one turn, so it can't go on forever.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

// The specs, PLAN.md and public/ are here because the tests read them.
const FOLDERS = ['src', 'e2e', 'scripts', 'specs', 'public', '.claude'];
const CONFIG =
  /(\.config\.js|^PLAN\.md|^package(-lock)?\.json|^vercel\.json|^index\.html|^\.prettier.*)$/;
const MOST_TRIES = 3;

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
// The tests use a command of their own.
const command = process.argv[2] ?? 'npm run check';
const cache = join(root, 'node_modules', '.cache', 'check-before-stopping');
const memory = join(cache, 'last.json');

function filesIn(folder) {
  const path = join(root, folder);
  if (!existsSync(path)) return [];
  return readdirSync(path, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

function fingerprint() {
  const hash = createHash('sha256');
  const files = [
    ...FOLDERS.flatMap(filesIn),
    ...readdirSync(root)
      .filter((name) => CONFIG.test(name))
      .map((name) => join(root, name)),
  ].sort();
  for (const file of files) hash.update(file).update(readFileSync(file));
  return hash.digest('hex');
}

function recall() {
  try {
    return JSON.parse(readFileSync(memory, 'utf8'));
  } catch {
    return {};
  }
}

// True when this hook already sent Claude back in this turn.
function isSentBack() {
  try {
    return JSON.parse(readFileSync(0, 'utf8')).stop_hook_active === true;
  } catch {
    return false;
  }
}

function remember(state) {
  mkdirSync(cache, { recursive: true });
  writeFileSync(memory, JSON.stringify(state));
}

const now = fingerprint();
const { settled, tries: before = 0 } = recall();
const tries = isSentBack() ? before : 0;
// settled: the files as they were at the last pass, or when it gave way.
if (settled === now) process.exit(0);

const { status, stdout, stderr } = spawnSync(command, {
  cwd: root,
  shell: true,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
});
if (status === 0) {
  remember({ settled: now, tries: 0 });
  process.exit(0);
}

const words = `${stdout ?? ''}${stderr ?? ''}`.trim().slice(-4000);
if (tries + 1 >= MOST_TRIES) {
  remember({ settled: now, tries: 0 });
  console.log(
    JSON.stringify({
      systemMessage: `"${command}" still fails after ${MOST_TRIES} tries. Claude may stop now, and has to say what still fails.\n\n${words}`,
    }),
  );
  process.exit(0);
}
remember({ settled, tries: tries + 1 });
console.error(
  `"${command}" fails, so this is not finished. Try ${tries + 1} of ${MOST_TRIES}. Fix the code, and never loosen a test to get past this. If it can't be fixed, say what still fails.\n\n${words}`,
);
process.exit(2);

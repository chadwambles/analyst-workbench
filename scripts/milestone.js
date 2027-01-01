// npm run milestone
// Everything that has to pass before a milestone is finished, with one short
// report. The check and the mutation tests run here. The browser tests, the
// accessibility scan and the pictures run at GitHub, on many machines at once.
// So commit and push first: this reads the results of exactly that commit.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criteriaIn, criteriaInOffice } from './criteria.js';
import { floorOf, measure, toolIds } from './mutation.js';

const REPORT = 'reports/milestone.md';
const DOWNLOADS = 'reports/github';
const run = (command, args) =>
  execFileSync(command, args, { encoding: 'utf8' }).trim();
const wait = (seconds) =>
  new Promise((resolve) => {
    setTimeout(resolve, seconds * 1000);
  });

// Every test in Playwright's report, with its browser and what came of it.
export function testsIn(report) {
  const inSuite = (suite, file) => [
    ...(suite.specs ?? []).flatMap((spec) =>
      spec.tests.map((one) => ({
        file,
        title: spec.title,
        project: one.projectName,
        result:
          { expected: 'passed', skipped: 'skipped' }[one.status] ?? 'failed',
      })),
    ),
    ...(suite.suites ?? []).flatMap((inner) => inSuite(inner, file)),
  ];
  return report.suites.flatMap((suite) => inSuite(suite, suite.file));
}

export function count(tests) {
  const counts = { passed: 0, failed: 0, skipped: 0 };
  for (const { result } of tests) counts[result] += 1;
  return counts;
}

// The numbers in a spec that no browser test of the tool has in its name and
// passed. One that was skipped everywhere proves nothing. Those of a step that
// isn't ticked in PLAN.md wait.
export function criteriaWithoutTest(spec, tests, plan = '') {
  const passed = new Set(
    tests
      .filter(({ result }) => result === 'passed')
      .flatMap(({ title }) => title.match(/\bAC-\d+\b/g) ?? []),
  );
  return criteriaIn(spec, plan)
    .filter(({ number, waiting }) => !waiting && !passed.has(number))
    .map(({ number }) => number);
}

const words = ({ passed, failed, skipped }) =>
  `${passed.toLocaleString('en-US')} passed, ${failed} failed, ${skipped.toLocaleString('en-US')} skipped`;

// The last run of the checks for a commit, once it has finished.
async function finishedRun(sha) {
  for (let tries = 0; tries < 120; tries += 1) {
    const [found] = JSON.parse(
      run('gh', [
        'run',
        'list',
        '--workflow',
        'checks.yml',
        '--commit',
        sha,
        '--limit',
        '1',
        '--json',
        'databaseId,status,conclusion,url',
      ]),
    );
    if (found?.status === 'completed') return found;
    if (tries === 0) console.log('Waiting for the browser tests at GitHub.');
    await wait(30);
  }
  throw new Error('GitHub did not finish within an hour.');
}

function runCheck() {
  const { status, stdout, stderr } = spawnSync('npm run check', {
    shell: true,
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1' },
  });
  const numbers = stdout.match(/^\s*Tests\s+(.*)$/m)?.[1] ?? 'no tests ran';
  const amount = (word) => Number(numbers.match(`(\\d+) ${word}`)?.[1] ?? 0);
  return {
    ok: status === 0,
    counts: {
      passed: amount('passed'),
      failed: amount('failed'),
      skipped: amount('skipped'),
    },
    output: stdout + stderr,
  };
}

async function main() {
  const start = Date.now();
  mkdirSync('reports', { recursive: true });
  // An error on the way must not leave an older report that says passed.
  writeFileSync(
    REPORT,
    '# Milestone report: NOT PASSED\n\nIt did not finish.\n',
  );
  if (run('git', ['status', '--porcelain'])) {
    throw new Error('Commit everything first. The report is about one commit.');
  }
  const sha = run('git', ['rev-parse', 'HEAD']);
  const branch = run('git', ['branch', '--show-current']);
  const remote = run('git', ['ls-remote', 'origin', `refs/heads/${branch}`]);
  if (!remote.startsWith(sha)) {
    throw new Error(`Push ${branch} first. GitHub has not seen this commit.`);
  }

  const problems = [];
  console.log('Running the check.');
  const check = runCheck();
  if (!check.ok) {
    problems.push('npm run check fails');
    console.log(check.output);
  }

  console.log('Running the mutation tests of what changed.');
  const scores = toolIds().map((tool) => ({
    ...measure(tool),
    floor: floorOf(tool),
  }));
  for (const { tool, score, floor } of scores) {
    if (score < floor) problems.push(`${tool} is under its mutation floor`);
  }

  // What ran here has to be what GitHub ran.
  if (
    run('git', ['status', '--porcelain']) ||
    run('git', ['rev-parse', 'HEAD']) !== sha
  ) {
    throw new Error(
      'Files changed during the run. Commit, push and run again.',
    );
  }

  const github = await finishedRun(sha);
  rmSync(DOWNLOADS, { recursive: true, force: true });
  run('gh', [
    'run',
    'download',
    `${github.databaseId}`,
    '--dir',
    DOWNLOADS,
    '--pattern',
    'results-*',
  ]);
  const parts = readdirSync(DOWNLOADS);
  const tests = parts.flatMap((part) =>
    testsIn(
      JSON.parse(readFileSync(join(DOWNLOADS, part, 'results.json'), 'utf8')),
    ),
  );
  const pictures = tests.filter(({ file }) => file.includes('pictures'));
  const browser = tests.filter((one) => !pictures.includes(one));
  const axe = browser.filter(({ file }) => file.includes('accessibility'));
  if (github.conclusion !== 'success')
    problems.push('the run at GitHub failed');
  if (browser.length === 0) problems.push('no browser test ran');
  if (pictures.length === 0) problems.push('no picture test ran');
  const failed = tests.filter(({ result }) => result === 'failed');
  if (failed.length > 0) problems.push('a browser test failed');
  const missing = readdirSync('specs')
    .filter((name) => !name.startsWith('_'))
    .flatMap((name) => {
      const tool = name.replace('.md', '');
      // Its job is part of the run at GitHub.
      const inOffice =
        github.conclusion === 'success' ? criteriaInOffice(tool) : [];
      return criteriaWithoutTest(
        readFileSync(join('specs', name), 'utf8'),
        browser.filter(({ file }) => file.endsWith(`${tool}.spec.js`)),
        readFileSync('PLAN.md', 'utf8'),
      )
        .filter((number) => !inOffice.includes(number))
        .map((number) => `${tool} ${number}`);
    });
  if (missing.length > 0) problems.push('a criterion has no test that passed');

  const engine = (name) =>
    browser.filter(({ project }) =>
      name === 'chromium' ? !project.includes('-') : project.endsWith(name),
    );

  const minutes = Math.round((Date.now() - start) / 60000);
  const report = [
    `# Milestone report: ${problems.length > 0 ? 'NOT PASSED' : 'passed'}`,
    '',
    `Branch ${branch}, commit ${sha.slice(0, 7)}, ${minutes} minutes.`,
    '',
    '| What | Result |',
    '|---|---|',
    `| Lint, formatting and build | ${check.ok ? 'passed' : 'FAILED'} |`,
    `| Logic tests | ${words(check.counts)} |`,
    `| Browser tests | ${words(count(browser))} |`,
    `| In Chromium | ${words(count(engine('chromium')))} |`,
    `| In Firefox | ${words(count(engine('firefox')))} |`,
    `| In WebKit, which Safari uses | ${words(count(engine('webkit')))} |`,
    `| Accessibility scan, part of the above | ${words(count(axe))} |`,
    `| Pictures | ${words(count(pictures))} |`,
    `| Criteria without a test | ${missing.length > 0 ? missing.join(', ') : 'none'} |`,
    `| Run at GitHub | [${github.conclusion}](${github.url}) |`,
    '',
    '| Tool | Mutation score | Floor | Not noticed | Out of time | Not tried |',
    '|---|---|---|---|---|---|',
    ...scores.map(
      ({ tool, score, floor, missed, late, untried }) =>
        `| ${tool} | ${score} | ${floor} | ${missed} | ${late} | ${untried} |`,
    ),
    '',
    'Out of time: the tests took too long. That counts as noticed, except in the CSV masker.',
    'Not tried: tables of words, limits and patterns that are read once, when a file loads.',
    ...(problems.length > 0
      ? ['', 'Not passed because:', '', ...problems.map((one) => `- ${one}`)]
      : []),
    ...failed.map(({ project, title }) => `- ${project}: ${title}`),
    '',
  ].join('\n');
  writeFileSync(REPORT, report);
  console.log(`\n${report}`);
  if (problems.length > 0) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`Milestone report: NOT PASSED. ${error.message}`);
    process.exitCode = 1;
  });
}

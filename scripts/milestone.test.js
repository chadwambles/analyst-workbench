import { expect, test } from 'vitest';
import { count, criteriaWithoutTest, testsIn } from './milestone.js';
import { scoreOf } from './mutation.js';

const spec = (title, ...statuses) => ({
  title,
  tests: statuses.map((status) => ({ projectName: 'phone', status })),
});

test('every test in a report is counted, also in groups', () => {
  const report = {
    suites: [
      {
        file: 'a.spec.js',
        specs: [spec('one', 'expected', 'unexpected')],
        suites: [{ specs: [spec('two', 'skipped', 'flaky')] }],
      },
    ],
  };
  const tests = testsIn(report);
  expect(tests[0]).toEqual({
    file: 'a.spec.js',
    title: 'one',
    project: 'phone',
    result: 'passed',
  });
  // One that passes only the second time has failed.
  expect(count(tests)).toEqual({ passed: 1, failed: 2, skipped: 1 });
});

test('a criterion needs a test that passed', () => {
  const words = '- **AC-1 (allows)** x\n- **AC-2** y\n- **AC-12** z\n';
  const tests = [
    { title: 'AC-12, AC-1: x', result: 'passed' },
    { title: 'AC-2: to write', result: 'skipped' },
  ];
  expect(criteriaWithoutTest(words, tests)).toEqual(['AC-2']);
  tests.push({ title: 'AC-2: y', result: 'passed' });
  expect(criteriaWithoutTest(words, tests)).toEqual([]);
});

test('a criterion waits for a step that is not ticked, and not for one that is', () => {
  const words =
    '### Import (step 9.1)\n\n- **AC-1** a\n\n### Use (step 9.10)\n\n- **AC-2** b\n';
  const plan = (first, last) => `| 9.1${first} | a |\n| 9.10${last} | b |\n`;
  expect(criteriaWithoutTest(words, [], plan('', ' ✅'))).toEqual(['AC-2']);
  expect(criteriaWithoutTest(words, [], plan(' ✅', ''))).toEqual(['AC-1']);
  expect(() => criteriaWithoutTest(words, [], '')).toThrow('no step 9.1');
});

test('the score counts what no test runs, and rounds down', () => {
  const mutants = (...statuses) => statuses.map((status) => ({ status }));
  const files = {
    'a.js': {
      mutants: mutants('Killed', 'Timeout', 'Ignored', 'CompileError'),
    },
    'b.js': { mutants: mutants('Survived') },
  };
  expect(scoreOf({ files })).toEqual({
    found: 2,
    missed: 1,
    untried: 1,
    late: 1,
    score: 66.6,
  });
  // Where a wrong rule can hurt somebody, running out of time isn't noticing.
  expect(scoreOf({ files }, true)).toEqual({
    found: 1,
    missed: 2,
    untried: 1,
    late: 1,
    score: 33.3,
  });
  files['b.js'].mutants.push({ status: 'NoCoverage' });
  expect(scoreOf({ files }).score).toBe(50);
  expect(scoreOf({ files: {} }).score).toBe(0);
});

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { criteriaIn } from '../../scripts/criteria.js';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

// Tests such as "AC-7, AC-8: ..." can cover more than one criterion.
const numbersIn = (text) => text.match(/\bAC-\d+\b/g) ?? [];
const testNames = (code) =>
  [...code.matchAll(/\btest\(\s*(['"`])(.*?)\1/gs)].map(([, , name]) => name);

const specs = readdirSync(new URL('specs/', root))
  .filter((name) => name.endsWith('.md') && !name.startsWith('_'))
  .map((name) => name.replace('.md', ''));

test.each(specs)(
  'every criterion of %s is in the name of a browser test',
  (tool) => {
    const criteria = criteriaIn(read(`specs/${tool}.md`), read('PLAN.md'));
    const all = criteria.map(({ number }) => number);
    const wanted = criteria
      .filter(({ waiting }) => !waiting)
      .map(({ number }) => number);
    expect(all.length).toBeGreaterThan(0);

    // A new spec has no browser tests until /add-tool makes the file.
    const path = `e2e/${tool}.spec.js`;
    const code = existsSync(new URL(path, root)) ? read(path) : '';
    const named = testNames(code).flatMap(numbersIn);
    expect(wanted.filter((number) => !named.includes(number))).toEqual([]);
    // A number that is not in the spec is a typing mistake.
    expect(named.filter((number) => !all.includes(number))).toEqual([]);
  },
);

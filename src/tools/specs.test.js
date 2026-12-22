import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

// Tests such as "AC-7, AC-8: ..." can cover more than one criterion.
const numbersIn = (text) => text.match(/\bAC-\d+\b/g) ?? [];
const testNames = (code) =>
  [...code.matchAll(/\btest\(\s*(['"`])(.*?)\1/gs)].map(([, , name]) => name);

const specs = readdirSync(new URL('specs/', root))
  .filter((name) => name.endsWith('.md'))
  .map((name) => name.replace('.md', ''));

test.each(specs)(
  'every criterion of %s is in the name of a browser test',
  (tool) => {
    const criteria = [
      ...read(`specs/${tool}.md`).matchAll(/^- \*\*(AC-\d+)/gm),
    ];
    const wanted = criteria.map(([, number]) => number);
    expect(wanted.length).toBeGreaterThan(0);

    const named = testNames(read(`e2e/${tool}.spec.js`)).flatMap(numbersIn);
    expect(wanted.filter((number) => !named.includes(number))).toEqual([]);
    // A number that is not in the spec is a typing mistake.
    expect(named.filter((number) => !wanted.includes(number))).toEqual([]);
  },
);

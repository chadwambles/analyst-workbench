import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

// Tests such as "AC-7, AC-8: ..." can cover more than one criterion.
const numbersIn = (text) => text.match(/\bAC-\d+\b/g) ?? [];
const testNames = (code) =>
  [...code.matchAll(/\btest\(\s*(['"`])(.*?)\1/gs)].map(([, , name]) => name);

const specs = readdirSync(new URL('specs/', root))
  .filter((name) => name.endsWith('.md') && !name.startsWith('_'))
  .map((name) => name.replace('.md', ''));

// A heading such as "### Import (step 2.13)" holds criteria that wait for a
// browser test until PLAN.md ticks that step.
function isWaiting(heading) {
  const step = heading.match(/\(step ([\d.]+)\)$/)?.[1];
  if (!step) return false;
  const row = read('PLAN.md')
    .split('\n')
    .find((line) => new RegExp(`^\\| ${step.replace('.', '\\.')} `).test(line));
  if (!row) throw new Error(`PLAN.md has no step ${step}`);
  return !row.includes('✅');
}

function criteriaIn(spec) {
  return spec.split(/^(?=#+ )/m).flatMap((section) => {
    const waiting = isWaiting(section.split('\n')[0].trim());
    return [...section.matchAll(/^- \*\*(AC-\d+)/gm)].map(([, number]) => ({
      number,
      waiting,
    }));
  });
}

test.each(specs)(
  'every criterion of %s is in the name of a browser test',
  (tool) => {
    const criteria = criteriaIn(read(`specs/${tool}.md`));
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

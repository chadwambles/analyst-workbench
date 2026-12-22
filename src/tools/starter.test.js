import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { tools } from './registry.js';

const root = new URL('../../', import.meta.url);
const available = tools.filter((tool) => tool.available).map(({ id }) => id);

// The /add-tool skill marks what still has to be written.
test.each(available)('%s has no starter text left', (id) => {
  const folder = `src/tools/${id}/`;
  const files = readdirSync(new URL(folder, root))
    .filter((name) => /\.(jsx?|md)$/.test(name))
    .map((name) => folder + name);
  for (const path of [...files, `e2e/${id}.spec.js`]) {
    const text = readFileSync(new URL(path, root), 'utf8');
    expect(text, path).not.toMatch(/TO WRITE|test\.fixme|test\.todo/);
  }
});

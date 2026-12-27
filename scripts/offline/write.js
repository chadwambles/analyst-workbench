import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');

// What nobody needs without the internet.
const LEFT_OUT = /^\/(sw\.js|robots\.txt|sitemap\.xml|share\.png)$/;

// The worker for a site that is in this folder, as text.
export function workerFor(folder) {
  const all = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((one) => one.isFile())
    .map((one) => {
      const path = relative(folder, join(one.parentPath, one.name));
      return `/${path.split(sep).join('/')}`;
    })
    .sort();
  const pageFiles = all.filter((path) => path.endsWith('/index.html'));
  const files = all.filter(
    (path) => !LEFT_OUT.test(path) && !pageFiles.includes(path),
  );
  const html = readFileSync(join(folder, 'index.html'), 'utf8');
  const site = {
    // Every page is the same file with another title, which the site sets itself.
    pages: pageFiles.map((path) => path.replace(/\/index\.html$/, '') || '/'),
    files: ['/', ...files],
    // What index.html of this version asks for, and that of another doesn't. Not the
    // whole text, because a host can add to it.
    parts: [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(
      ([, path]) => path,
    ),
  };
  if (site.parts.length === 0) throw new Error('index.html has no parts');
  // The copy keeps the headers of a page too, such as the security policy.
  const version = createHash('sha256')
    .update(read('./worker.js'))
    .update(read('../../vercel.json'));
  for (const path of ['/index.html', ...files]) {
    version.update(path).update(readFileSync(join(folder, path)));
  }
  const name = `aw-copy-${version.digest('hex').slice(0, 16)}`;
  return read('./worker.js').replace('__SITE__', () =>
    JSON.stringify({ name, ...site }),
  );
}

export const remover = () => read('./remover.js');

// A Vite plugin. Writes sw.js when everything else is in its place.
export function offline({ isOn }) {
  let folder;
  return {
    name: 'offline',
    apply: 'build',
    configResolved({ root, build }) {
      folder = resolve(root, build.outDir);
    },
    closeBundle: {
      order: 'post',
      handler(error) {
        if (error) return;
        writeFileSync(
          join(folder, 'sw.js'),
          isOn ? workerFor(folder) : remover(),
        );
      },
    },
  };
}

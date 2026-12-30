// A web server for the tests of the copy that a browser keeps. It has the site as it is
// published, can change to a newer version of it, and can go away.
import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { workerFor } from '../scripts/offline/write.js';

export const PUBLISHED = 'dist-e2e';
const { headers: rules } = JSON.parse(readFileSync('vercel.json', 'utf8'));
const KINDS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
};
const isFile = (path) => existsSync(path) && statSync(path).isFile();

// { address, asked, show(folder), breakAfter(number), holdAfter(number), stop(), start(),
// close() }. asked: the paths that were asked for. breakAfter: from then on, the
// connection is cut. holdAfter: from then on, parts of pages wait for what it returns.
export async function startSite() {
  let folder = PUBLISHED;
  let left = Infinity;
  let free = Infinity;
  let isReleased = Promise.resolve();
  const asked = [];
  const server = createServer(async (request, response) => {
    const path = request.url.split(/[?#]/)[0];
    asked.push(path);
    left -= 1;
    if (left < 0) {
      request.socket.destroy();
      return;
    }
    if (path.startsWith('/assets/')) {
      free -= 1;
      if (free < 0) await isReleased;
    }
    for (const { key, value } of rules.flatMap(({ headers }) => headers)) {
      response.setHeader(key, value);
    }
    response.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    const file = [join(folder, path), join(folder, path, 'index.html')].find(
      isFile,
    );
    if (!file) response.statusCode = 404;
    const found = file ?? join(folder, '404.html');
    response.setHeader(
      'Content-Type',
      KINDS[extname(found)] ?? 'application/octet-stream',
    );
    response.end(readFileSync(found));
  });
  const listen = (port) =>
    new Promise((resolve) => server.listen(port, 'localhost', resolve));
  await listen(0);
  const { port } = server.address();
  const stop = () =>
    new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
  return {
    address: `http://localhost:${port}`,
    asked,
    show(next) {
      folder = next;
      left = Infinity;
    },
    breakAfter(number) {
      left = number;
    },
    holdAfter(number) {
      free = number;
      let release;
      isReleased = new Promise((resolve) => {
        release = resolve;
      });
      return release;
    },
    stop,
    start: () => listen(port),
    close: () => (server.listening ? stop() : undefined),
  };
}

export const OLD = "I'm Chad Wambles, and I made it.";
export const NEW = 'This is the newer version.';

// The site as it would be after a change: every part has another name, and the About
// page says something else. The names of the old parts are gone, as at the host.
export function makeNewer(folder) {
  rmSync(folder, { recursive: true, force: true });
  cpSync(PUBLISHED, folder, { recursive: true });
  const parts = join(folder, 'assets');
  const renamed = new Map(
    readdirSync(parts).map((name) => {
      const end = extname(name);
      return [name, `${name.slice(0, -end.length)}Z${end}`];
    }),
  );
  let changed = 0;
  for (const one of readdirSync(folder, { recursive: true })) {
    if (!/\.(js|css|html)$/.test(one)) continue;
    const path = join(folder, one);
    const before = readFileSync(path, 'utf8');
    const after = before
      .replace(/[\w-][\w.-]*\.[a-z0-9]+/g, (name) => renamed.get(name) ?? name)
      .replace(OLD, () => {
        changed += 1;
        return NEW;
      });
    if (after !== before) writeFileSync(path, after);
  }
  if (changed !== 1) throw new Error('The About page is not changed once');
  for (const [from, to] of renamed) {
    renameSync(join(parts, from), join(parts, to));
  }
  writeFileSync(join(folder, 'sw.js'), workerFor(folder));
}

// Another version, with a part that no other has.
export function makeAnother(folder) {
  makeNewer(folder);
  writeFileSync(join(folder, 'assets', 'another.js'), '');
  writeFileSync(join(folder, 'sw.js'), workerFor(folder));
}

// Once the whole site is in the browser, and answers for this page.
export const hasCopy = (page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller) return;
    await new Promise((resolve) => {
      navigator.serviceWorker.addEventListener('controllerchange', resolve, {
        once: true,
      });
    });
  });

// Asks for a newer version, and waits until all of it is there and ready to use.
export const hasNewer = (page) =>
  page.evaluate(async () => {
    const site = await navigator.serviceWorker.ready;
    await site.update();
    const newer = site.installing ?? site.waiting;
    if (!newer) throw new Error('There is no newer version');
    while (newer.state === 'installing') {
      await new Promise((resolve) => {
        newer.addEventListener('statechange', resolve, { once: true });
      });
    }
    if (newer.state === 'redundant') throw new Error('It was broken off');
  });

export const copies = (page) =>
  page.evaluate(async () =>
    (await caches.keys()).filter((name) => name.startsWith('aw-copy-')),
  );

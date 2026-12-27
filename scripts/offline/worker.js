// The browser runs this beside the site, so that every page opens without the
// internet. Rule R7 in specs/easy-to-come-back.md. write.js puts the real values in
// the place of SITE, for each build.
//
// Each version of the site is one whole copy with a name of its own. Nothing that a
// visitor typed, saved or opened ever goes into a copy.
const { name, files, pages, parts } = __SITE__;

const START = 'aw-copy-';
// The one in use and the two before it, for pages that are still open.
const KEPT = 3;
const AT_ONCE = 6;

// In every whole copy: when it was last taken into use.
const WHOLE = '/aw-whole';

const isPart = (path) => path.startsWith('/assets/');
const openCopy = () => caches.open(name);

// A plain answer, also when the server sent it on from another address.
async function plain(answer) {
  const headers = new Headers(answer.headers);
  // The bytes are no longer packed.
  headers.delete('content-encoding');
  headers.delete('content-length');
  return new Response(await answer.blob(), { status: 200, headers });
}

// Puts one file in the copy. Throws when it isn't there, or when a page belongs to
// another version, because the site is being published at this moment.
async function add(copy, path) {
  if (await copy.match(path)) return;
  if (isPart(path)) {
    // The same name is the same file, so an older copy can have it already.
    const had = await caches.match(path, { ignoreVary: true });
    if (had) {
      await copy.put(path, had);
      return;
    }
  }
  const answer = await fetch(path, { cache: 'no-cache' });
  const isPage = path.endsWith('.html') || path === '/';
  if (!answer.ok && !(path === '/404.html' && answer.status === 404)) {
    throw new Error(`${path} is not there`);
  }
  const isHtml = /text\/html/.test(answer.headers.get('content-type'));
  if (isHtml !== isPage) throw new Error(`${path} is something else`);
  if (isPage) {
    const text = await answer.clone().text();
    if (!parts.every((part) => text.includes(part))) {
      throw new Error(`${path} is of another version`);
    }
  }
  await copy.put(path, await plain(answer));
}

// The whole site, or this version is never used. What is there already stays, so the
// next try goes on from there.
async function fill() {
  const copy = await openCopy();
  const left = [...files];
  const work = async () => {
    while (left.length > 0) await add(copy, left.shift());
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  await copy.put(WHOLE, new Response(String(Date.now())));
}

async function clean() {
  const all = (await caches.keys()).filter((one) => one.startsWith(START));
  const older = await Promise.all(
    all
      .filter((one) => one !== name)
      .map(async (one) => {
        const used = await (await caches.open(one)).match(WHOLE);
        return { one, used: used ? Number(await used.text()) : 0 };
      }),
  );
  older.sort((a, b) => b.used - a.used);
  // One that never became whole was never used.
  const gone = older.filter(({ used }, at) => used === 0 || at >= KEPT - 1);
  await Promise.all(gone.map(({ one }) => caches.delete(one)));
}

// From this copy, or from an older one for a part. Nothing when it isn't there, or when
// the browser's own storage fails. Then the site works as it does without a copy.
async function kept(path) {
  try {
    const copy = await openCopy();
    const own = await copy.match(path, { ignoreVary: true });
    if (own || !isPart(path)) return own;
    return await caches.match(path, { ignoreVary: true });
  } catch {
    return undefined;
  }
}

// A page is always the newest whole version.
async function page(event, path) {
  const { request } = event;
  if (pages.includes(path)) {
    const own = await kept('/');
    if (own) return own;
    // The browser threw the copy away. It is made again for the next time.
    event.waitUntil(fill().catch(() => {}));
    return fetch(request);
  }
  try {
    return await fetch(request);
  } catch (problem) {
    const own = await kept('/404.html');
    if (!own) throw problem;
    return new Response(own.body, { status: 404, headers: own.headers });
  }
}

// A part of a page has a name that no other version uses for something else. So a
// page that was opened earlier still gets its own.
const part = async (request, path) => (await kept(path)) ?? fetch(request);

self.addEventListener('install', (event) => {
  event.waitUntil(fill().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const copy = await openCopy();
      await copy.put(WHOLE, new Response(String(Date.now())));
      await clean();
    })()
      // It works with too many copies as well.
      .catch(() => {})
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    const path = pathname.replace(/\/+$/, '') || '/';
    // Such as the sitemap, which is no page of the site.
    if (/\.(?!html$)[a-z]+$/.test(path)) return;
    event.respondWith(page(event, path));
  } else if (isPart(pathname) || files.includes(pathname)) {
    event.respondWith(part(request, pathname));
  }
});

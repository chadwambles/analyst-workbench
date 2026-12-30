// The browser runs this beside the site, so that every page opens without the
// internet. Rule R7 in specs/easy-to-come-back.md. write.js puts the real values in
// the place of SITE, for each build.
//
// Each version of the site is one whole copy with a name of its own. Nothing that a
// visitor typed, saved or opened ever goes into a copy.
const { name, files, pages, parts } = __SITE__;

const START = 'aw-copy-';
// The newest and the ones before it. While pages are open, each can be of another version
// and needs its own parts.
const KEPT = 3;
const KEPT_FOR_PAGES = 10;
const AT_ONCE = 6;

// In every whole copy: a number, which is the highest for the newest. The header is
// on the one whose version answers for the pages.
const WHOLE = '/aw-whole';
const IN_USE = 'x-in-use';

const isPart = (path) => path.startsWith('/assets/');
const openCopy = () => caches.open(name);
const namesOfCopies = async () =>
  (await caches.keys()).filter((one) => one.startsWith(START));

// A part, from any copy of the site. Something else at the same address, such as another
// project on this computer, can have a cache too.
async function partOfAny(path) {
  for (const one of await namesOfCopies()) {
    const found = await caches.match(path, {
      cacheName: one,
      ignoreVary: true,
    });
    if (found) return found;
  }
  return undefined;
}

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
    const had = await partOfAny(path);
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

// Every copy, the newest first: [{ one, used, isInUse }]. used: 0 for one that isn't
// whole.
async function copies() {
  const names = await namesOfCopies();
  const all = await Promise.all(
    names.map(async (one) => {
      const used = await (await caches.open(one)).match(WHOLE);
      return {
        one,
        used: used ? Number(await used.text()) : 0,
        isInUse: Boolean(used?.headers.has(IN_USE)),
      };
    }),
  );
  return all.sort((a, b) => b.used - a.used);
}

const mark = (copy, used, isInUse) =>
  copy.put(
    WHOLE,
    new Response(String(used), { headers: isInUse ? { [IN_USE]: 'yes' } : {} }),
  );

// Says that this copy is whole, and the newest. The clock can have been wrong before, so
// the number is higher than any other.
async function sayWhole(copy) {
  const all = await copies();
  const others = all.filter(({ one }) => one !== name);
  const newest = Math.max(Date.now(), (others[0]?.used ?? 0) + 1);
  // The version in use can come again, after one that was withdrawn.
  const isInUse = all.some((copied) => copied.one === name && copied.isInUse);
  await mark(copy, newest, isInUse);
}

// Says that this version answers for the pages now, and no other. It keeps its number,
// because a newer one can be there already. Returns whether its copy is whole.
async function sayInUse() {
  const all = await copies();
  const own = all.find(({ one }) => one === name);
  if (!own?.used) return false;
  for (const { one, used, isInUse } of all) {
    if (isInUse && one !== name)
      await mark(await caches.open(one), used, false);
  }
  await mark(await openCopy(), own.used, true);
  return true;
}

// The files that aren't in the copy.
async function missing(copy) {
  const there = new Set(
    (await copy.keys()).map(({ url }) => new URL(url).pathname),
  );
  return files.filter((path) => !there.has(path));
}

async function addAll(copy) {
  const left = [...files];
  const work = async () => {
    while (left.length > 0) await add(copy, left.shift());
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
}

// The whole site, or this version is never used. What is there already stays, so the
// next try goes on from there.
async function fill() {
  let copy = await openCopy();
  await addAll(copy);
  // After a try that was cut, Safari can lose files without saying so. Then only a new
  // copy keeps them.
  if ((await missing(copy)).length > 0) {
    await caches.delete(name);
    copy = await openCopy();
    await addAll(copy);
    const lost = await missing(copy);
    if (lost.length > 0) throw new Error(`${lost[0]} was not kept`);
  }
  await sayWhole(copy);
}

// Emptied first, because Chrome doesn't give the room of a full copy back soon.
async function remove(one) {
  const copy = await caches.open(one);
  // First, because from here on it isn't whole.
  await copy.delete(WHOLE);
  const paths = await copy.keys();
  await Promise.all(paths.map((path) => copy.delete(path)));
  await caches.delete(one);
}

// most: how many whole ones stay.
async function clean(most) {
  const all = await copies();
  // The worker that answers for the pages needs its own copy, however old it is. One
  // from before milestone 69 doesn't say which one that is. Then all whole ones stay.
  const inUse = all.find(({ isInUse }) => isInUse)?.one;
  const older = all.filter(({ one }) => one !== name);
  const gone = older.filter(({ one, used }, at) => {
    // One that never became whole was never used.
    if (used === 0) return true;
    return inUse && one !== inUse && at >= most - 1;
  });
  for (const { one } of gone) await remove(one);
}

// From this copy, or from another one for a part. Nothing when it isn't there, or when
// the browser's own storage fails. Then the site works as it does without a copy.
async function kept(path) {
  try {
    const copy = await openCopy();
    const own = await copy.match(path, { ignoreVary: true });
    if (own || !isPart(path)) return own;
    return await partOfAny(path);
  } catch {
    return undefined;
  }
}

// The page of a whole version that is newer than this one, and waits to take its place.
// This one can give a page all of its parts, see kept(). Nothing when there is none, or
// when it was broken off: that version can be withdrawn.
async function newerPage() {
  const { installing, waiting } = self.registration;
  if (!installing && !waiting) return undefined;
  try {
    const [{ one, used }] = await copies();
    if (one === name || used === 0) return undefined;
    return await (await caches.open(one)).match('/');
  } catch {
    return undefined;
  }
}

// Makes this copy again, after the browser threw it away.
let again;
function fillAgain() {
  again ??= fill()
    .then(sayInUse)
    .catch(() => {})
    .finally(() => {
      again = undefined;
    });
  return again;
}

const isWhole = async () => Boolean(await kept(WHOLE));

// A page is always the newest whole version.
async function page(event, path) {
  const { request } = event;
  if (pages.includes(path)) {
    const own = await kept('/');
    if (own && (await isWhole())) return (await newerPage()) ?? own;
    event.waitUntil(fillAgain());
    try {
      return await fetch(request);
    } catch (problem) {
      const other = (await newerPage()) ?? own;
      if (!other) throw problem;
      return other;
    }
  }
  try {
    return await fetch(request);
  } catch (problem) {
    // It can be a page that only the newer version has.
    const own = (await newerPage()) ?? (await kept('/404.html'));
    if (!own) throw problem;
    return new Response(own.body, { status: 404, headers: own.headers });
  }
}

// A part of a page has a name that no other version uses for something else. So a
// page that was opened earlier still gets its own.
const part = async (request, path) => (await kept(path)) ?? fetch(request);

// While one version takes the place of another, a page that is loading can lose its parts
// and stay white. So a new version never asks for that. It waits until no page of the
// site is open, and until then the older one hands out its pages. The first version of
// all has nothing to wait for.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      // First, so that there is room. It works with too many copies as well.
      await clean(KEPT_FOR_PAGES).catch(() => {});
      try {
        await fill();
      } catch (problem) {
        // Only for more room do pages that are open lose a copy.
        if (problem.name !== 'QuotaExceededError') throw problem;
        await clean(KEPT);
        await fill();
      }
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const isFirst = !(await copies()).some(
        ({ one, used }) => one !== name && used > 0,
      );
      // The browser can have thrown the copy away while this version waited. See page().
      // And yet another version can be coming now, which needs what is there.
      const isInUse = await sayInUse();
      if (isInUse && !self.registration.installing) await clean(KEPT);
      // So that the page of the first visit works without the internet too.
      if (isFirst) await self.clients.claim();
    })().catch(() => self.clients.claim()),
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

// What only previews have, such as words to SQL in the SQL translator. The live site
// is built without it, so nothing of it is in any file there. Two ways to say it:
//
// - A file "name.previews.js" has a twin "name.live.js", which takes its place.
// - In a .md file, the lines between "<!-- previews -->" and "<!-- /previews -->" are
//   in previews only, and those between "<!-- live -->" and "<!-- /live -->" are on the
//   live site only.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const MARK = /^<!-- (\/?)(previews|live) -->$/;

// The text for the live site, or for a preview.
export function textFor(text, isLive) {
  const left = isLive ? 'previews' : 'live';
  let open = null;
  const lines = [];
  for (const line of text.replaceAll('\r\n', '\n').split('\n')) {
    const [isMark, end, name] = MARK.exec(line.trim()) ?? [];
    if (!isMark) {
      if (open !== left) lines.push(line);
    } else if (end ? open !== name : open) {
      throw new Error(`"${line.trim()}" has no other half`);
    } else open = end ? null : name;
  }
  if (open) throw new Error(`"<!-- ${open} -->" is never closed`);
  return lines.join('\n');
}

// Whether a build is made as the live site is. env: that of the build. A branch whose
// name ends in "-as-live" gets a preview that is just like the live site.
export const isLiveBuild = (env) =>
  env.VERCEL_ENV !== 'preview' ||
  /-as-live$/.test(env.VERCEL_GIT_COMMIT_REF ?? '');

// A Vite plugin.
export function variants({ isLive }) {
  return {
    // Two names, because Vitest keeps what it made of a file by the names of the plugins.
    name: isLive ? 'variants-live' : 'variants-previews',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!isLive || !importer || !/\.previews\.jsx?$/.test(source))
        return null;
      const path = resolve(dirname(importer.split('?')[0]), source);
      const twin = ['.js', '.jsx']
        .map((end) => path.replace(/\.previews\.jsx?$/, `.live${end}`))
        .find(existsSync);
      if (!twin) throw new Error(`${path} has no twin for the live site`);
      return twin.replaceAll('\\', '/');
    },
    load(id) {
      const [path, query] = id.split('?');
      if (query !== 'raw' || !path.endsWith('.md')) return null;
      this.addWatchFile?.(path);
      const text = textFor(readFileSync(path, 'utf8'), isLive);
      return `export default ${JSON.stringify(text)}`;
    },
  };
}

// The logic tests, for Vitest. Files called ".live.test.js" test what the live site
// has. The others test previews, which have everything.
export function testProjects(files, leftOut = []) {
  const project = (name, isLive, test) => ({
    plugins: [variants({ isLive })],
    test: { name, environment: 'node', ...test },
  });
  const live = files.map((path) => path.replace('.test.js', '.live.test.js'));
  return [
    project('previews', false, {
      include: files,
      exclude: [...leftOut, 'src/**/*.live.test.js'],
    }),
    project('live', true, { include: live, exclude: leftOut }),
  ];
}

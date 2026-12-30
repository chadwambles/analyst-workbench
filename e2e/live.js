// The second site in playwright.config.js, built like the live one. The other tests
// use a preview, which can have more. See scripts/variants.js.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const PREVIEW = 'http://localhost:5199';
export const LIVE = 'http://localhost:5198';

export const filesIn = (folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
const textIn = (paths) =>
  paths.map((path) => readFileSync(path, 'utf8')).join('\n');

// The texts, of two words or more, that a preview has and that only come from these
// files. isTheirs(path): whether a file in src is one of them.
export function wordsOnlyIn(isTheirs) {
  const all = filesIn('src').filter(
    (path) =>
      /\.(jsx?|json|md)$/.test(path) &&
      !/(\.test\.js|[\\/]test[A-Z]\w+\.\w+)$/.test(path),
  );
  const others = textIn([
    ...all.filter((path) => !isTheirs(path)),
    // sw.js is made of these.
    ...filesIn('scripts/offline'),
  ]);
  const preview = textIn(textFiles('dist-e2e'));
  const theirs = textIn(all.filter(isTheirs));
  const phrases = new Set(theirs.match(/[A-Za-z][A-Za-z ,]{11,}/g));
  return [...phrases].filter(
    (words) =>
      words.trim().includes(' ') &&
      !others.includes(words) &&
      preview.includes(words),
  );
}
export const textFiles = (folder) =>
  filesIn(folder).filter((path) => !/\.(woff2?|png|ico)$/.test(path));

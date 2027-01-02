// The second site in playwright.config.js, built like the live one. The other tests
// use a preview, which can have more. See scripts/variants.js.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GUIDES, NAMES, inSentence } from './names.js';
import { expect } from './test.js';

export const PREVIEW = 'http://localhost:5199';
export const LIVE = 'http://localhost:5198';

// What only a tool that opened has: pages that answer, its guide and template in the
// lists, and a need that finds it. The rest is in "check" of sheet.js.
export async function expectOpen(page, { id, name, need }) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const main = page.getByRole('main');
  for (const path of ['', '/guide', '/sample']) {
    const answer = await page.goto(`/tools/${id}${path}`);
    expect(answer.status(), path).toBe(200);
    await expect(main.getByRole('heading').first()).toBeVisible();
  }
  await page.goto(`/tools/${id}/guide`);
  const title = await main.getByRole('heading', { level: 1 }).textContent();
  expect(GUIDES[NAMES.indexOf(name)]).toContain(title);
  for (const path of ['/guides', '/templates']) {
    await page.goto(path);
    await expect(main).toContainText(`or the ${inSentence(name)}.`);
  }
  await page.goto('/');
  await main
    .getByRole('textbox', { name: 'What do you need to do?' })
    .fill(need);
  await expect(
    main
      .getByRole('list', { name: 'Matching tools' })
      .getByRole('link', { name }),
  ).toBeVisible();
  expect(errors).toEqual([]);
}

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
    // Its message "caught the following error" is in every build.
    ...filesIn('node_modules/react-router/dist/production').filter((path) =>
      path.endsWith('.js'),
    ),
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

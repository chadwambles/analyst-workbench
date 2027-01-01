// The samples of every tool as if a visitor had made them, for the tests of the
// backup and "Your work".
import { readFileSync } from 'node:fs';
import { withNewParts } from '../src/lib/sheet/work.js';
import { withPages } from '../src/tools/registry.js';
import { shape } from '../src/tools/sql-translator/sheet.js';

export const keyOf = (id) => `aw:${id}:v1`;
export const HOME_KEY = keyOf('home');

const read = (path) =>
  JSON.parse(readFileSync(new URL(`../src/tools/${path}`, import.meta.url)));
export function sampleOf(id) {
  const sample = read(`${id}/sample.json`);
  if (id !== 'sql-translator') return sample;
  // Those of a preview, which has questions too.
  return withNewParts(shape, {
    ...sample,
    translations: [...sample.translations, ...read(`${id}/sample.words.json`)],
  });
}
// The one list in it, whatever the tool calls it.
export const listIn = (data) =>
  Object.values(data).find((value) => Array.isArray(value));

// { [toolId]: its samples }.
export const everything = () =>
  Object.fromEntries(withPages.map(({ id }) => [id, sampleOf(id)]));

// Before a page of the site is open, so that no tool has read what was there. work:
// { [toolId]: data }, where text is saved as it is.
export async function saveWork(page, work) {
  const texts = Object.entries(work).map(([id, data]) => [
    keyOf(id),
    typeof data === 'string' ? data : JSON.stringify(data),
  ]);
  await page.goto('/robots.txt');
  await page.evaluate((all) => {
    for (const [key, text] of all) localStorage.setItem(key, text);
  }, texts);
}

// Everything saved by the site, as text.
export const storedIn = (page) =>
  page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));

// The work of a tool without its ids, as a visitor sees it.
export async function readWork(page, id) {
  const text = (await storedIn(page))[keyOf(id)];
  return text === undefined ? null : JSON.parse(text);
}

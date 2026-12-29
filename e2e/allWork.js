// The samples of every tool as if a visitor had made them, for the tests of the
// backup and "Your work".
import { readFileSync } from 'node:fs';
import { tools } from '../src/tools/registry.js';

export const keyOf = (id) => `aw:${id}:v1`;
export const HOME_KEY = keyOf('home');

export const sampleOf = (id) =>
  JSON.parse(
    readFileSync(new URL(`../src/tools/${id}/sample.json`, import.meta.url)),
  );
// The one list in it, whatever the tool calls it.
export const listIn = (data) =>
  Object.values(data).find((value) => Array.isArray(value));

// { [toolId]: its samples }.
export const everything = () =>
  Object.fromEntries(tools.map(({ id }) => [id, sampleOf(id)]));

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

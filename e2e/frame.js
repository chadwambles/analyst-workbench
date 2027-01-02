import { readFileSync } from 'node:fs';
import { tools } from '../src/tools/registry.js';
import { GROUPS } from './names.js';
import { noteOpened } from './reveal.js';
import { expect } from './test.js';

// The parts around every page: the sidebar, the list of tools and the home page.

// The visitor's items in the sidebar, also while that is out of sight.
export const itemsIn = (page) =>
  page.locator('[data-sidebar] ul[aria-label^="Your "] > li > button');

// How many samples a tool has in a preview, from the files that they come from.
const samplesIn = (path) => {
  const all = JSON.parse(readFileSync(path, 'utf8'));
  return (Array.isArray(all) ? all : Object.values(all).find(Array.isArray))
    .length;
};
export const samplesOf = (id) =>
  samplesIn(`src/tools/${id}/sample.json`) +
  // See samples.previews.js there.
  (id === 'sql-translator'
    ? samplesIn(`src/tools/${id}/sample.words.json`)
    : 0);

// Opens one of them. Without room for the sidebar, a button shows it first.
export async function openItem(page, at) {
  const item = itemsIn(page).nth(at);
  await item.waitFor({ state: 'attached' });
  if (!(await item.isVisible())) {
    await page
      .getByRole('button', { name: /^(Back to your|Your) / })
      .first()
      .click();
  }
  await item.click();
  await expect(page.getByRole('region', { name: 'Editor' })).toBeVisible();
  // Over the page it has to go away by itself.
  if (page.viewportSize().width < 1100) await expect(item).toBeHidden();
}

// Shows the list of items, which the editor covers on a phone. On a screen between
// the two, a button shows the sidebar over the page.
export async function showItems(page) {
  await itemsIn(page).first().waitFor({ state: 'attached' });
  if (await itemsIn(page).first().isVisible()) return;
  await page
    .getByRole('button', { name: /^(Back to your|Your) / })
    .first()
    .click();
  noteOpened(page);
}

// The visitor is back at their items. On a phone the list is there by itself, and with
// less room than a wide screen has, one press away.
export async function expectItems(page) {
  await expect(itemsIn(page).first()).toBeAttached();
  if (page.viewportSize().width >= 700) await showItems(page);
  await expect(itemsIn(page).first()).toBeVisible();
}

export const toolList = (page) =>
  page.getByRole('navigation', { name: 'Tools', exact: true });

// On a page of a tool the list is behind "All tools". Under 1100px the sidebar with
// that button can be out of sight itself, and on another page the button opens it.
export async function showTools(page) {
  const all = page.getByRole('button', { name: 'All tools', exact: true });
  const items = page.getByRole('button', { name: /^(Back to your|Your) / });
  await expect(toolList(page).or(all).or(items).first()).toBeVisible();
  if (await toolList(page).isVisible()) return;
  if (!(await all.isVisible())) await items.first().click();
  await all.click();
  await expect(toolList(page)).toBeVisible();
}

// Chooses a group on the home page. On a phone that is a page of its own.
export async function chooseGroup(page, name) {
  const role = page.viewportSize().width < 700 ? 'link' : 'tab';
  await page
    .getByRole('main')
    .getByRole(role, { name: new RegExp(`^${name}`) })
    .click();
  await expect(
    page.getByRole('main').getByRole('heading', { name, exact: true }),
  ).toBeVisible();
}

// The link to a tool on the home page, with its group chosen.
export async function toolOnHome(page, name) {
  await chooseGroup(
    page,
    GROUPS.find(({ shown }) => shown.includes(name)).name,
  );
  const { description } = tools.find((tool) => tool.name === name);
  return page
    .getByRole('main')
    .getByRole('link', { name: `${name} ${description}` });
}

// Guides, Templates and who made the site: at the end of the sidebar, on top of the
// home page, and at the end of a tool without items.
export const pageLink = (page, name) =>
  page
    .getByRole('navigation', { name: 'Guides and templates' })
    .getByRole('link', { name, exact: true });

// The sidebar with them can be out of sight.
export async function showPageLinks(page) {
  const opener = page
    .getByRole('button', { name: /^(All tools|(Back to your|Your) .+)$/ })
    .first();
  await expect(
    pageLink(page, 'Guides').or(opener).filter({ visible: true }).first(),
  ).toBeVisible();
  if (!(await pageLink(page, 'Guides').isVisible())) await opener.click();
  await expect(pageLink(page, 'Guides')).toBeVisible();
}

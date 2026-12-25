import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './test.js';
import { pageMeta } from '../src/app/meta.js';
import { tools } from '../src/tools/registry.js';

test.skip(({ viewport }) => viewport.width === 900, 'Desktop and phone only');

// axe can't measure the words in the process map's drawing, and says so. They are
// --ink on --panel, which is dark enough.

// Rules that a part of the site may break, each with the reason. Give the part
// as { rule, target, why }. There are none.
const ACCEPTED = [];

// What axe finds, in words that say where to look.
async function problemsOn(page) {
  await page.evaluate(() => document.fonts.ready);
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.flatMap(({ id, help, nodes }) =>
    nodes
      .map(({ target }) => target.join(' '))
      .filter(
        (target) =>
          !ACCEPTED.some((one) => one.rule === id && one.target === target),
      )
      .map((target) => `${id}: ${help}: ${target}`),
  );
}

const main = (page) => page.getByRole('main');
const press = (page, name) =>
  main(page).getByRole('button', { name }).first().click();

for (const path of [...pageMeta.map((page) => page.path), '/not-a-page']) {
  test(`${path} has no accessibility problems`, async ({ page }) => {
    await page.goto(path);
    await expect(
      page.getByRole('heading', { level: 1 }).first(),
    ).toBeAttached();
    expect(await problemsOn(page)).toEqual([]);
  });
}

for (const { id, name } of tools.filter(({ available }) => available)) {
  test(`${name}: the import panel, a problem and a preview`, async ({
    page,
  }) => {
    await page.goto(`/tools/${id}`);
    await press(page, /^Import /);
    await expect(page.getByLabel('Or paste text')).toBeVisible();
    expect(await problemsOn(page), 'the panel').toEqual([]);

    await page.getByLabel('Or paste text').fill('hello');
    await press(page, 'Preview the text');
    await expect(main(page)).toContainText('Nothing was added.');
    expect(await problemsOn(page), 'a problem').toEqual([]);

    // The example in the tool's skill, and the same with a title that is too long.
    const skill = readFileSync(`src/tools/${id}/SKILL.md`, 'utf8');
    const [, example] = skill.match(/```\w*\r?\n(## [^]*?)```/);
    await page
      .getByLabel('Or paste text')
      .fill(`${example.replace(/^## .*/, `## ${'x'.repeat(81)}`)}\n${example}`);
    await press(page, 'Preview the text');
    await expect(
      page.getByRole('list', { name: 'Cannot be added' }),
    ).toBeVisible();
    await expect(
      page.getByRole('list', { name: 'Can be added' }),
    ).toBeVisible();
    expect(await problemsOn(page), 'a preview').toEqual([]);
  });

  test(`${name}: every sample, and the message after a delete`, async ({
    page,
  }) => {
    test.slow(); // About twelve scans.
    await page.goto(`/tools/${id}/sample`);
    const all = main(page)
      .getByRole('list', { includeHidden: true })
      .first()
      .getByRole('button', { includeHidden: true });
    await expect(all.first()).toBeAttached();
    const count = await all.count();
    expect(count).toBeGreaterThan(9);
    for (let at = 0; at < count; at += 1) {
      if (!(await all.nth(at).isVisible())) {
        await main(page)
          .getByRole('button', { name: /^Back to your/ })
          .click();
      }
      await all.nth(at).click();
      // On a phone the editor covers the list.
      await expect(all.nth(at)).toHaveAttribute('aria-current', 'true');
      await expect(page.getByRole('region', { name: 'Editor' })).toBeVisible();
      expect(await problemsOn(page), `sample ${at + 1}`).toEqual([]);
    }
    await press(page, /^Delete [a-z ]+$/);
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    // It stays for as long as something in it has the focus.
    await page.getByRole('button', { name: 'Undo' }).focus();
    expect(await problemsOn(page), 'the message').toEqual([]);
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  });
}

test('the menu on a phone has no accessibility problems', async ({
  page,
  viewport,
}) => {
  test.skip(viewport.width !== 390, 'The menu is only on a phone');
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: 'Tools' }).click();
  const list = page.getByRole('navigation', { name: 'Tools' });
  await expect(list).toBeVisible();
  expect(await problemsOn(page)).toEqual([]);
  await list.getByRole('button', { name: 'Planning' }).click();
  await expect(list.getByRole('link', { name: 'Risk log' })).toBeVisible();
  expect(await problemsOn(page)).toEqual([]);
});

test('the scan does find a problem', async ({ page }) => {
  await page.goto('/');
  await main(page).evaluate((element) => {
    element.append(document.createElement('button'));
  });
  expect((await problemsOn(page)).join()).toContain('button-name');
});

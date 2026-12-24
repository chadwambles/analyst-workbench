import { readFile } from 'node:fs/promises';
import { expect, test } from './test.js';

const TOOL = '/tools/user-story-writer';
const GUIDE = 'Why every story needs a check that refuses';
const TEMPLATE = 'src/tools/user-story-writer/template.xlsx';

const isPhone = (page) => page.viewportSize().width < 700;
const pageLink = (page, name) =>
  page
    .getByRole('navigation', { name: 'Guides and templates' })
    .getByRole('link', { name });
const title = (page, name) => page.getByRole('heading', { level: 1, name });

// On a phone the links are in the menu, under the tools.
async function showLinks(page) {
  await expect(page.getByRole('main')).toBeVisible();
  if (isPhone(page)) {
    await expect(pageLink(page, 'Guides')).toBeHidden();
    await page.getByRole('button', { name: 'Tools' }).click();
  }
}

for (const [name, path] of [
  ['Guides', '/guides'],
  ['Templates', '/templates'],
]) {
  test(`${name} opens from every page and is marked as current`, async ({
    page,
    baseURL,
  }) => {
    const outside = [];
    page.on('request', (request) => {
      const { protocol, host } = new URL(request.url());
      if (protocol.startsWith('http') && host !== new URL(baseURL).host) {
        outside.push(request.url());
      }
    });
    await page.goto(TOOL);
    await showLinks(page);
    await expect(pageLink(page, name)).toHaveCount(1);
    const { height } = await pageLink(page, name).boundingBox();
    expect(height).toBeGreaterThanOrEqual(isPhone(page) ? 44 : 36);
    await pageLink(page, name).click();

    await expect(page).toHaveURL(path);
    await expect(title(page, name)).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('More follow');
    await showLinks(page);
    await expect(pageLink(page, name)).toHaveAttribute('aria-current', 'page');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(outside).toEqual([]);
  });
}

test('the Guides page lists the guide and opens it by keyboard', async ({
  page,
}) => {
  await page.goto('/guides');
  const entries = page.getByRole('list', { name: 'Guides' });
  await expect(entries.getByRole('listitem')).toHaveText([
    `${GUIDE}For the user story writer.`,
    'Why every limit needs a test on each sideFor the test case generator.',
    'Why every story needs someone who asked for itFor the traceability matrix.',
    'Why every column needs a rule that can failFor the data profile queries.',
    'Why every score needs a reasonFor the prioritization scorer.',
    'What you think about people is a guessFor the stakeholder map.',
    'Half of the process is what happens when it goes wrongFor the process map.',
    'A target can be met while things get worseFor the KPI cards.',
    'Two versions, one storyFor the readout builder.',
  ]);
  const link = entries.getByRole('link', { name: GUIDE });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/guide`);
  await expect(title(page, GUIDE)).toBeFocused();
});

test('the Templates page downloads the template and opens the tool', async ({
  page,
}) => {
  await page.goto('/templates');
  const entries = page.getByRole('list', { name: 'Templates' });
  await expect(entries.getByRole('listitem')).toHaveCount(9);
  await expect(entries).toContainText('Excel file, for the user story writer.');
  await expect(entries).toContainText(
    'Excel file, for the test case generator.',
  );
  await expect(entries).toContainText(
    'Excel file, for the traceability matrix.',
  );
  await expect(entries).toContainText(
    'Excel file, for the data profile queries.',
  );
  await expect(entries).toContainText(
    'Excel file, for the prioritization scorer.',
  );
  await expect(
    entries.getByRole('link', { name: 'Download the test case template' }),
  ).toHaveAttribute('download', 'test-case-template.xlsx');
  await expect(
    entries.getByRole('link', { name: 'Download the matrix template' }),
  ).toHaveAttribute('download', 'matrix-template.xlsx');
  await expect(
    entries.getByRole('link', { name: 'Download the columns template' }),
  ).toHaveAttribute('download', 'columns-template.xlsx');
  await expect(
    entries.getByRole('link', { name: 'Download the ranking template' }),
  ).toHaveAttribute('download', 'ranking-template.xlsx');
  await expect(entries).toContainText('Excel file, for the stakeholder map.');
  await expect(
    entries.getByRole('link', { name: 'Download the map template' }),
  ).toHaveAttribute('download', 'map-template.xlsx');
  await expect(entries).toContainText('Excel file, for the process map.');
  await expect(
    entries.getByRole('link', { name: 'Download the process map template' }),
  ).toHaveAttribute('download', 'process-map-template.xlsx');
  await expect(entries).toContainText('Excel file, for the KPI cards.');
  await expect(
    entries.getByRole('link', { name: 'Download the KPI card template' }),
  ).toHaveAttribute('download', 'kpi-card-template.xlsx');
  await expect(entries).toContainText('Excel file, for the readout builder.');
  await expect(
    entries.getByRole('link', { name: 'Download the readout template' }),
  ).toHaveAttribute('download', 'readout-template.xlsx');

  await entries
    .getByRole('link', { name: 'Download the user story template' })
    .focus();
  const downloading = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  const file = await downloading;
  expect(file.suggestedFilename()).toBe('user-story-template.xlsx');
  expect(await readFile(await file.path())).toEqual(await readFile(TEMPLATE));

  await page.keyboard.press('Tab');
  await expect(
    entries.getByRole('link', { name: 'Open the user story writer' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(TOOL);
});

test('the links in the phone menu follow the tools by keyboard', async ({
  page,
}) => {
  test.skip(!isPhone(page), 'The links are in the header on wider screens');
  await page.goto('/');
  await page.getByRole('button', { name: 'Tools' }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('textbox', { name: 'Find a tool' }),
  ).toBeFocused();
  for (const name of [
    'User story writer',
    'Test case generator',
    'Traceability matrix',
    'Data profile queries',
    'Prioritization scorer',
    'Stakeholder map',
    'Process map',
    'KPI cards',
    'Readout builder',
    'Guides',
    'Templates',
  ]) {
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('link', { name }).and(page.locator(':focus')),
    ).toBeVisible();
  }
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/templates');
  await expect(pageLink(page, 'Templates')).toBeHidden();
});

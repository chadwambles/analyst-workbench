import {
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { remover } from '../scripts/offline/write.js';
import { countScreen } from '../scripts/count-screen.js';
import { contentsOf } from '../src/lib/back/contents.js';
import { needs } from '../src/tools/needs.js';
import { tools, withPages } from '../src/tools/registry.js';
import {
  everything,
  HOME_KEY,
  keyOf,
  listIn,
  readWork,
  sampleOf,
  saveWork,
  storedIn,
} from './allWork.js';
import { drag, layer } from './drop.js';
import { LIVE, PREVIEW } from './live.js';
import {
  copies,
  hasCopy,
  hasNewer,
  makeAnother,
  makeNewer,
  NEW,
  OLD,
  PUBLISHED,
  startSite,
} from './ownSite.js';
import { expect, test } from './test.js';

const PAGE = '/your-work';
const button = (page, name) =>
  page.getByRole('main').getByRole('button', { name, exact: true });
const download = (page) => button(page, 'Download a backup of everything');
const restore = (page) => button(page, 'Restore from a backup');
const summary = (page) => page.getByRole('main').getByRole('status');
const toast = (page, words) =>
  page.getByRole('status').getByText(words, { exact: true });
const undo = (page) => page.getByRole('button', { name: 'Undo', exact: true });
const alertWith = (page, words) =>
  page.getByRole('alert').filter({ hasText: words });

async function choose(page, content, name = 'backup.json', opener = restore) {
  const asked = page.waitForEvent('filechooser');
  await opener(page).click();
  await (
    await asked
  ).setFiles({
    name,
    mimeType: 'application/json',
    buffer: Buffer.isBuffer(content)
      ? content
      : Buffer.from(
          typeof content === 'string' ? content : JSON.stringify(content),
        ),
  });
}

async function getBackup(page) {
  const asked = page.waitForEvent('download');
  await download(page).click();
  const file = await asked;
  return {
    name: file.suggestedFilename(),
    data: JSON.parse(readFileSync(await file.path(), 'utf8')),
  };
}

const file = (work, pins = []) => ({
  analystWorkbench: 'backup',
  version: 1,
  madeAt: '2027-03-14T10:00:00.000Z',
  pins,
  tools: work,
});
const some = (id, from, to) => {
  const data = sampleOf(id);
  const key = Object.keys(data).find((part) => Array.isArray(data[part]));
  return { [key]: data[key].slice(from, to), selectedId: data[key][from]?.id };
};
const contents = (data) => listIn(data).map(contentsOf);

test('AC-1 one file has the work of every tool, and the day in its name', async ({
  page,
}) => {
  const work = everything();
  await saveWork(page, { ...work, home: { pins: ['risk-log'], opened: [] } });
  await page.goto(PAGE);
  const count = Object.values(work).reduce(
    (sum, data) => sum + listIn(data).length,
    0,
  );
  await expect(page.getByRole('main')).toContainText(
    `${count.toLocaleString('en-US')} things in ${withPages.length} tools.`,
  );
  const { name, data } = await getBackup(page);
  const today = await page.evaluate(() => {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((part) => String(part).padStart(2, '0'))
      .join('-');
  });
  expect(name).toBe(`analyst-workbench-backup-${today}.json`);
  expect(data.pins).toEqual(['risk-log']);
  expect(Object.keys(data.tools).sort()).toEqual(Object.keys(work).sort());
  for (const [id, own] of Object.entries(work)) {
    expect(contents(data.tools[id]), id).toEqual(contents(own));
  }
});

test('AC-2 AC-4 it all comes back on an empty browser, and a second time adds nothing', async ({
  page,
}) => {
  const work = everything();
  await page.goto(PAGE);
  await choose(page, file(work, ['risk-log', 'kpi-cards']));
  await button(page, /^Add [\d,]+ things$/).click();
  await expect(undo(page)).toBeVisible();
  for (const [id, own] of Object.entries(work)) {
    expect(contents(await readWork(page, id)), id).toEqual(contents(own));
  }
  expect((await readWork(page, 'home')).pins).toEqual([
    'risk-log',
    'kpi-cards',
  ]);
  // Each tool opens it.
  for (const { id } of tools.slice(0, 3)) {
    await page.goto(`/tools/${id}`);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(
      page.getByText(listIn(work[id])[0].title).first(),
    ).toBeAttached();
  }

  await page.goto(PAGE);
  const before = await storedIn(page);
  await choose(page, file(work, ['risk-log', 'kpi-cards']));
  await expect(summary(page)).toContainText(
    'Everything in this backup is here already.',
  );
  await expect(button(page, /^Add/)).toHaveCount(0);
  expect(await storedIn(page)).toEqual(before);
});

test('AC-3 what was here stays as it was, and what is added comes after it', async ({
  page,
}) => {
  const own = some('risk-log', 0, 2);
  await saveWork(page, { 'risk-log': own });
  await page.goto(PAGE);
  await choose(page, file({ 'risk-log': some('risk-log', 1, 5) }));
  await expect(summary(page)).toContainText(
    '3 things can be added. 1 is here already.',
  );
  await expect(summary(page)).toContainText(
    'This backup is from March 14, 2027. Nothing you have is changed or replaced.',
  );
  await expect(page.getByRole('list', { name: 'Can be added' })).toContainText(
    '3 will be added, 1 is here already',
  );
  await button(page, 'Add 3 things').click();
  await expect(toast(page, 'Added 3 things.')).toBeVisible();
  const saved = await readWork(page, 'risk-log');
  expect(saved.logs.slice(0, 2)).toEqual(own.logs);
  expect(saved.selectedId).toBe(own.selectedId);
  expect(contents(saved)).toEqual(contents(some('risk-log', 0, 5)));
  expect(new Set(saved.logs.map(({ id }) => id)).size).toBe(5);
});

test('AC-5 an item that was changed since comes in too, and the preview says so', async ({
  page,
}) => {
  const own = some('risk-log', 0, 1);
  const old = structuredClone(own);
  own.logs[0].risks[0].event = 'Changed since the backup';
  await saveWork(page, { 'risk-log': own });
  await page.goto(PAGE);
  await choose(page, file({ 'risk-log': old }));
  await expect(page.getByRole('list', { name: 'Can be added' })).toContainText(
    'This one is here in another version. You will have both.',
  );
  await button(page, 'Add 1 thing').click();
  await expect(toast(page, 'Added 1 thing.')).toBeVisible();
  const { logs } = await readWork(page, 'risk-log');
  expect(logs.map(({ title }) => title)).toEqual([
    old.logs[0].title,
    old.logs[0].title,
  ]);
  expect(logs[0]).toEqual(own.logs[0]);
  expect(contentsOf(logs[1])).toBe(contentsOf(old.logs[0]));
});

test('AC-6 nothing is added when I cancel', async ({ page }) => {
  await saveWork(page, { 'risk-log': some('risk-log', 0, 1) });
  await page.goto(PAGE);
  const before = await storedIn(page);
  await choose(page, file(everything()));
  await expect(button(page, /^Add/)).toBeVisible();
  expect(await storedIn(page)).toEqual(before);
  await button(page, 'Cancel').click();
  await expect(download(page)).toBeVisible();
  expect(await storedIn(page)).toEqual(before);
});

test('AC-7 Undo takes all of it back, and is gone when something changed', async ({
  page,
  context,
}) => {
  await saveWork(page, { 'risk-log': some('risk-log', 0, 1) });
  await page.goto(PAGE);
  const before = await storedIn(page);
  const backup = file(everything(), ['risk-log']);
  await choose(page, backup);
  await button(page, /^Add/).click();
  await undo(page).click();
  await expect(undo(page)).toHaveCount(0);
  await expect(page.getByRole('main')).toContainText('1 thing in 1 tool.');
  expect(await storedIn(page)).toEqual(before);

  await choose(page, backup);
  await button(page, /^Add/).click();
  await expect(undo(page)).toBeVisible();
  const other = await context.newPage();
  await other.goto('/robots.txt');
  await other.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [keyOf('kpi-cards'), JSON.stringify(some('kpi-cards', 0, 1))],
  );
  await expect(undo(page)).toHaveCount(0);
  await other.close();
});

test('AC-7 looking at the work in another tab leaves Undo as it is', async ({
  page,
  context,
}) => {
  await saveWork(page, {
    'risk-log': some('risk-log', 0, 1),
    home: { pins: ['story-map'], opened: [] },
  });
  await page.goto(PAGE);
  await choose(
    page,
    file({ 'risk-log': some('risk-log', 1, 2) }, ['risk-log', 'kpi-cards']),
  );
  await button(page, 'Add 1 thing').click();
  const now = { tool: 'story-map', item: 'a', at: new Date().toISOString() };
  const other = await context.newPage();
  await other.goto('/robots.txt');
  await other.evaluate(
    ([key, one]) => {
      const home = JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify({ ...home, opened: [one] }));
    },
    [HOME_KEY, now],
  );
  await undo(page).click();
  await expect(page.getByRole('main')).toContainText('1 thing in 1 tool.');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await readWork(page, 'home')).toEqual({
    pins: ['story-map'],
    opened: [now],
  });
  await other.close();
});

test('AC-8 with no room for all of it, nothing is added anywhere', async ({
  page,
}) => {
  await saveWork(page, { 'risk-log': some('risk-log', 0, 1) });
  await page.goto(PAGE);
  const before = await storedIn(page);
  await choose(page, file(everything(), ['risk-log']));
  await expect(button(page, /^Add/)).toBeVisible();
  // After some of them were saved, there is no room left.
  await page.evaluate(() => {
    let left = 10;
    const { setItem } = Storage.prototype;
    Storage.prototype.setItem = function limited(...parts) {
      left -= 1;
      if (left === 0) throw new DOMException('Full', 'QuotaExceededError');
      return setItem.apply(this, parts);
    };
  });
  await button(page, /^Add/).click();
  await expect(
    alertWith(
      page,
      'This browser has no room for all of it. Nothing was added.',
    ),
  ).toBeVisible();
  await expect(button(page, 'Choose another file')).toBeVisible();
  expect(await storedIn(page)).toEqual(before);
});

test('AC-9 another file is refused with what it is, or what to do', async ({
  page,
}) => {
  await saveWork(page, { 'risk-log': some('risk-log', 0, 1) });
  await page.goto(PAGE);
  const before = await storedIn(page);
  const NOT = "This isn't a backup of Analyst Workbench. Nothing has changed.";
  for (const [content, name, words] of [
    [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 255]), 'a.png', NOT],
    ['{"analystWorkbench":"backup","tools":{', 'half.json', NOT],
    ['{"chronosExport":true,"timeline":{}}', 'other.json', NOT],
    [
      sampleOf('decision-table'),
      'rules.json',
      'This is a backup of one tool, the decision table. Open that tool and choose "Restore backup". Nothing has changed.',
    ],
    [
      { ...file({}), version: 2 },
      'later.json',
      'This backup is from a newer version of the site. Refresh the page and try again. Nothing has changed.',
    ],
  ]) {
    await choose(page, content, name);
    await expect(alertWith(page, words)).toBeVisible();
    // So the next one can't pass with this message.
    await button(page, 'Close').click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(await storedIn(page)).toEqual(before);
  }
  await choose(page, sampleOf('decision-table'));
  await page.getByRole('link', { name: 'Open the decision table' }).click();
  await expect(page).toHaveURL('/tools/decision-table');
});

test('AC-9 a file over the limit is refused without being read', async ({
  page,
}) => {
  await page.goto(PAGE);
  await page.evaluate(() => {
    Object.defineProperty(File.prototype, 'size', { get: () => 61 * 2 ** 20 });
  });
  await choose(page, file({}));
  await expect(
    alertWith(
      page,
      'That file is over the limit of 60 MB. Nothing has changed.',
    ),
  ).toBeVisible();
});

test('AC-10 a tool this site does not have and a damaged item are named and left out', async ({
  page,
}) => {
  const logs = some('risk-log', 0, 3);
  logs.logs[1].risks = 'broken';
  delete logs.logs[2].title;
  const later = some('kpi-cards', 0, 2);
  later.cards[1].madeLater = 'yes';
  await page.goto(PAGE);
  await choose(
    page,
    file({ 'later-tool': { all: [] }, 'risk-log': logs, 'kpi-cards': later }),
  );
  await expect(
    page.getByRole('list', { name: 'Cannot be added' }).getByRole('listitem'),
  ).toHaveText([
    "later-toolThis site doesn't have this tool, so it is left out.",
    `Risk log: ${logs.logs[1].title}This one can't be read, so it is left out.`,
    "Risk log: number 3 in the fileThis one can't be read, so it is left out.",
    'KPI cardsThis was made by a newer version of the site, so it is left out.',
  ]);
  await button(page, 'Add 1 thing').click();
  await expect(toast(page, 'Added 1 thing.')).toBeVisible();
  const stored = await storedIn(page);
  expect(Object.keys(stored)).toEqual([keyOf('risk-log')]);
});

const DAMAGED = '{"logs":[{"broken":true}],"selectedId":null}';

test('AC-11 a tool that can not be read is named, and the rest is in the file', async ({
  page,
}) => {
  await saveWork(page, {
    'risk-log': DAMAGED,
    'story-map': '{',
    'kpi-cards': some('kpi-cards', 0, 2),
  });
  await page.goto(PAGE);
  await expect(page.getByRole('alert')).toHaveText(
    "The saved work of the story map and the risk log can't be read, so it isn't in the backup. You can download the old files in the tools.",
  );
  await expect(page.getByRole('main')).toContainText('2 things in 1 tool.');
  const { data } = await getBackup(page);
  expect(Object.keys(data.tools)).toEqual(['kpi-cards']);
  await page.getByRole('link', { name: 'Open the risk log' }).click();
  await expect(page).toHaveURL('/tools/risk-log');
  await expect(
    page.getByRole('button', { name: 'Download the saved file' }),
  ).toBeVisible();
});

test('AC-12 samples are not in it, and without work there is no button', async ({
  page,
}) => {
  await saveWork(page, { 'risk-log-sample': some('risk-log', 0, 3) });
  await page.goto(PAGE);
  await expect(page.getByRole('main')).toContainText('Nothing is saved yet.');
  await expect(download(page)).toHaveCount(0);
  await expect(restore(page)).toBeVisible();

  await saveWork(page, { 'kpi-cards': some('kpi-cards', 0, 1) });
  await page.goto(PAGE);
  const { data } = await getBackup(page);
  expect(Object.keys(data.tools)).toEqual(['kpi-cards']);
});

test('AC-12 the page says that a tool keeps parts of a file that was opened', async ({
  page,
}) => {
  await page.goto('/tools/category-cleaner');
  await button(page, 'Start your first cleanup').click();
  await page
    .getByRole('region', { name: 'The file' })
    .locator('input[type="file"]')
    .setInputFiles({
      name: 'customers.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('id,customer\n1,Ada Quill\n2,Ada Quil\n'),
    });
  await page
    .getByLabel('Column to clean', { exact: true })
    .selectOption({ label: 'customer' });
  await button(page, 'Use this column').click();
  await expect
    .poll(async () => (await storedIn(page))[keyOf('category-cleaner')])
    .toContain('Ada Quill');
  await page.goto(PAGE);
  const { data } = await getBackup(page);
  expect(JSON.stringify(data)).toContain('Ada Quill');
  await expect(page.getByRole('main')).toContainText(
    "It also has what a tool keeps from a file that you opened, such as the names in a column. It doesn't have the file itself, the samples, or the list of what you opened last.",
  );
});

test('AC-13 a tool in another tab asks which work to keep', async ({
  page,
  context,
}) => {
  await saveWork(page, { 'risk-log': some('risk-log', 0, 1) });
  await page.goto('/tools/risk-log');
  const other = await context.newPage();
  await other.goto(PAGE);
  await choose(other, file({ 'risk-log': some('risk-log', 1, 3) }));
  await button(other, 'Add 2 things').click();
  await expect(toast(other, 'Added 2 things.')).toBeVisible();
  await expect(
    page.getByText('Your logs were changed in another tab.'),
  ).toBeVisible();
  // What is typed here now does not go over it.
  await page.evaluate(() => {
    window.saves = 0;
    const { setItem } = Storage.prototype;
    Storage.prototype.setItem = function counted(...parts) {
      window.saves += 1;
      return setItem.apply(this, parts);
    };
  });
  const title = page.getByLabel('Name of the log');
  if (await title.isVisible()) {
    await title.fill('Typed after the restore');
    await title.press('Enter');
    await page.waitForTimeout(600);
  }
  expect(await page.evaluate(() => window.saves)).toBe(0);
  expect((await readWork(page, 'risk-log')).logs).toHaveLength(3);
  await other.close();
});

test('AC-14 work here that can not be read is never written over', async ({
  page,
}) => {
  await saveWork(page, { 'risk-log': DAMAGED });
  await page.goto(PAGE);
  await expect(page.getByRole('main')).toContainText(
    'There is nothing else to back up.',
  );
  await choose(
    page,
    file({
      'risk-log': some('risk-log', 0, 2),
      'kpi-cards': some('kpi-cards', 0, 2),
    }),
  );
  await expect(
    page.getByRole('list', { name: 'Cannot be added' }),
  ).toContainText("What is saved here can't be read");
  await button(page, 'Add 2 things').click();
  await expect(toast(page, 'Added 2 things.')).toBeVisible();
  const stored = await storedIn(page);
  expect(stored[keyOf('risk-log')]).toBe(DAMAGED);
  expect(JSON.parse(stored[keyOf('kpi-cards')]).cards).toHaveLength(2);
});

test('AC-15 two that are exactly alike both come back', async ({ page }) => {
  const logs = some('risk-log', 0, 1);
  logs.logs.push({ ...structuredClone(logs.logs[0]), id: 'twin' });
  await page.goto(PAGE);
  await choose(page, file({ 'risk-log': logs }));
  await button(page, 'Add 2 things').click();
  await expect(toast(page, 'Added 2 things.')).toBeVisible();
  expect((await readWork(page, 'risk-log')).logs).toHaveLength(2);
});

test('AC-16 on a new computer, restoring is one press from the home page', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Your work', exact: true })
    .click();
  await expect(page).toHaveURL(PAGE);
  await expect(restore(page)).toBeInViewport();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your work');
});

test('AC-17 pins that do not fit are named, and Undo takes back the others', async ({
  page,
}) => {
  const ids = tools.slice(0, 11).map(({ id }) => id);
  const home = { pins: ids.slice(0, 6), opened: [] };
  await saveWork(page, { home });
  await page.goto(PAGE);
  await choose(page, file({}, ids));
  const name = (index) => tools[index].name;
  await expect(
    page.getByRole('list', { name: 'Cannot be added' }),
  ).toContainText(`Pinned tools: ${name(8)}, ${name(9)} and ${name(10)}`);
  await button(page, 'Add 2 pins').click();
  await expect(toast(page, 'Added 2 pins.')).toBeVisible();
  expect((await readWork(page, 'home')).pins).toEqual(ids.slice(0, 8));
  await undo(page).click();
  await expect(undo(page)).toHaveCount(0);
  expect(JSON.parse((await storedIn(page))[HOME_KEY])).toEqual(home);
});

test('AC-18 every tool in the registry has its work on the page', async ({
  page,
}) => {
  // src/tools/saved.test.js fails for a tool that isn't described.
  await saveWork(page, everything());
  await page.goto(PAGE);
  const headings = page.getByRole('main').getByRole('heading', { level: 2 });
  await expect(headings).toHaveCount(withPages.length);
  expect((await headings.allTextContents()).sort()).toEqual(
    withPages.map(({ name }) => name).sort(),
  );
});

test('a browser that blocks storage says so', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await page.goto(PAGE);
  await expect(
    alertWith(
      page,
      'This browser is blocking storage, so nothing can be saved or restored here.',
    ),
  ).toBeVisible();
});

// Where there is no room for the items, they are behind a button.
async function openItemsMenu(page) {
  const menu = page.getByRole('button', { name: 'More for your logs' });
  const way = page.getByRole('button', { name: /^(Your|Back to your) logs$/ });
  await expect(menu.or(way).filter({ visible: true }).first()).toBeVisible();
  if (!(await menu.isVisible())) await way.click();
  await menu.click();
}

test('the menu of a tool leads to the backup, and that of a sample does not', async ({
  page,
}) => {
  await saveWork(page, { 'risk-log': some('risk-log', 0, 1) });
  await page.goto('/tools/risk-log');
  await openItemsMenu(page);
  await page.getByRole('button', { name: 'Back up everything' }).click();
  await expect(page).toHaveURL(PAGE);
  await expect(download(page)).toBeVisible();
});

test('the way to the backup stays closed while the last change is not saved', async ({
  page,
}) => {
  await saveWork(page, { 'risk-log': some('risk-log', 0, 1) });
  await page.goto('/tools/risk-log');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
  });
  await openItemsMenu(page);
  // A new one is a change that can't be saved.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'New log' }).click();
  await expect(alertWith(page, 'Your work could not be saved.')).toBeVisible();
  await openItemsMenu(page);
  await page.getByRole('button', { name: 'Back up everything' }).click();
  await expect(
    alertWith(
      page,
      'Your last changes are not saved, so they would not be in the backup.',
    ),
  ).toBeVisible();
  await expect(page).toHaveURL('/tools/risk-log');
});

const yours = (page) =>
  page.getByRole('main').getByRole('list', { name: 'Your work', exact: true });
const pinned = (page) =>
  page.getByRole('main').getByRole('list', { name: 'Pinned', exact: true });
const isPhone = (page) => page.viewportSize().width < 700;
const titleOf = (id, index) => listIn(sampleOf(id))[index].title;
const readHome = async (page) =>
  JSON.parse((await storedIn(page))[HOME_KEY] ?? '{"pins":[],"opened":[]}');

// Opens a tool with its first item on the page, also where that is a press further.
// draw: what the page needs to appear, when a test stopped the clock.
async function openTool(page, id, index = 0, draw = () => {}) {
  await page.goto(`/tools/${id}`);
  await draw();
  if (isPhone(page) || index > 0) {
    const item = page.locator('[data-item]').nth(index);
    if (!(await item.isVisible())) {
      await page.getByRole('button', { name: /^Your / }).click();
    }
    await item.click();
  }
  await expect(page.locator('[data-title]')).toBeVisible();
}
const opened = (...parts) =>
  parts.map(([tool, index, at = new Date().toISOString()]) => ({
    tool,
    item: listIn(sampleOf(tool))[index].id,
    at,
  }));

test('AC-19 a first visit has no list of work', async ({ page }) => {
  await page.goto('/');
  await expect(yours(page)).toHaveCount(0);
  await expect(pinned(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Working tools for business analysts',
  );
  // calm.spec.js counts what there is to press.
});

test('AC-20 what I opened is on the home page, the last one first, and opens there', async ({
  page,
}) => {
  await saveWork(page, {
    'risk-log': some('risk-log', 0, 3),
    'kpi-cards': some('kpi-cards', 0, 2),
    'story-map': some('story-map', 0, 2),
  });
  // A log counts after 400ms on the page. On a slow computer the first one would be there
  // that long, so the clock only gives the page the time to appear.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000);
  await openTool(page, 'risk-log', 1, () => page.clock.runFor(300));
  await page.clock.resume();
  await openTool(page, 'kpi-cards');
  await openTool(page, 'story-map');
  await page.goto('/');
  // Not the first log, which was there for a moment before I pressed another.
  await expect(yours(page).getByRole('listitem')).toHaveCount(3);
  const all = [
    [titleOf('story-map', 0), 'Story map'],
    [titleOf('kpi-cards', 0), 'KPI cards'],
    [titleOf('risk-log', 1), 'Risk log'],
  ];
  for (const [index, [title, tool]] of all.entries()) {
    await expect(yours(page).getByRole('listitem').nth(index)).toHaveText(
      new RegExp(`${title}.*${tool}.*Today`),
    );
  }
  // Another log is the one that is open in the tool.
  // On a phone that would be the fourth, and it shows three.
  if (!isPhone(page)) await openTool(page, 'risk-log', 0);
  await page.goto('/');
  await yours(page)
    .getByRole('link', { name: titleOf('risk-log', 1) })
    .click();
  await expect(page).toHaveURL('/tools/risk-log');
  const title = page.getByLabel('Name of the log');
  await expect(title).toHaveValue(titleOf('risk-log', 1));
  await expect(page.getByRole('main')).toBeVisible();
  // A refresh keeps what I opened after that.
  if (!isPhone(page)) {
    await openTool(page, 'risk-log', 2);
    await page.reload();
    await expect(title).toHaveValue(titleOf('risk-log', 2));
  }
});

// What is saved a moment after the page has settled.
const openedLater = async (page) => {
  await page.waitForTimeout(1000);
  return (await readHome(page)).opened.map(({ item }) => item);
};

test('AC-20 only what was on the page counts as opened', async ({ page }) => {
  const { logs } = some('risk-log', 0, 3);
  await saveWork(page, { 'risk-log': some('risk-log', 0, 3) });
  await page.goto(PAGE);
  // Not the one that was open in the tool before.
  await page.getByRole('link', { name: logs[1].title }).click();
  await expect(page.locator('[data-title]')).toHaveValue(logs[1].title);
  expect(await openedLater(page)).toEqual([logs[1].id]);

  // On a phone, the tool goes back to its list after a delete.
  await page.getByRole('button', { name: 'More for this log' }).click();
  await page.getByRole('button', { name: 'Delete log' }).click();
  const after = await openedLater(page);
  if (isPhone(page)) expect(after).toEqual([logs[1].id]);

  // Import is no item.
  await saveWork(page, { home: { pins: [], opened: [] } });
  await page.goto('/tools/risk-log');
  if (!isPhone(page)) return;
  await openItemsMenu(page);
  await page.getByRole('button', { name: 'Import logs' }).click();
  await expect(page.getByRole('region', { name: 'Import logs' })).toBeVisible();
  expect(await openedLater(page)).toEqual([]);
});

// The live site has eight headings. The ninth is in previews only.
for (const [where, baseURL, limit] of [
  ['the home page', PREVIEW, 23],
  ['the home page of the live site', LIVE, 22],
]) {
  test.describe(() => {
    test.use({ baseURL });
    test(`AC-21 with a lot of work, ${where} is as calm and has the headings in view`, async ({
      page,
      browserName,
    }) => {
      const ids = ['risk-log', 'kpi-cards', 'story-map', 'decision-table'];
      const work = Object.fromEntries(ids.map((id) => [id, some(id, 0, 3)]));
      const pins = tools.slice(0, 8).map(({ id }) => id);
      await saveWork(page, {
        ...work,
        home: {
          pins,
          opened: opened(...ids.map((id) => [id, 0]), ['risk-log', 1]),
        },
      });
      await page.goto('/');
      await expect(pinned(page).getByRole('listitem')).toHaveText(
        tools.slice(0, 8).map(({ name }) => name),
      );
      await expect(yours(page).getByRole('listitem')).toHaveCount(
        isPhone(page) ? 3 : 5,
      );
      await expect(
        page.getByRole('link', { name: 'All your work' }),
      ).toBeVisible();
      if (page.viewportSize().width < 1280) return;
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect(
        page.getByRole('textbox', {
          name: /Find a tool|What do you need to do/,
        }),
      ).toBeInViewport();
      await expect(page.getByRole('tab').last()).toBeInViewport({ ratio: 1 });
      if (browserName !== 'chromium') return;
      // In every group, and with as little work as can be.
      const count = async () => (await countScreen(page, [])).site;
      const most = async (what) => {
        for (const tab of await page.getByRole('tab').all()) {
          await tab.click();
          const name = await tab.textContent();
          expect(await count(), `${what}, ${name}`).toBeLessThanOrEqual(limit);
        }
      };
      await most('a lot');
      for (const home of [
        { pins: ['risk-log'], opened: [] },
        { pins: [], opened: opened(['risk-log', 0]) },
      ]) {
        await saveWork(page, { home });
        await page.goto('/');
        await most(JSON.stringify(home));
      }
    });
  });
}

test('AC-22 a new title shows at once, and a deleted item is gone', async ({
  page,
}) => {
  await saveWork(page, { 'risk-log': some('risk-log', 0, 2) });
  await openTool(page, 'risk-log');
  const title = page.getByLabel('Name of the log');
  await title.fill('Moving house');
  // Right away, so that the last change is saved on the way.
  await title.press('Enter');
  if (isPhone(page)) {
    await page.goto('/');
  } else {
    if (page.viewportSize().width < 1100) {
      await page.getByRole('button', { name: 'Your logs' }).click();
    }
    await page
      .getByRole('link', { name: 'Analyst Workbench', exact: true })
      .click();
  }
  await expect(yours(page)).toContainText('Moving house');
  await yours(page).getByRole('link').first().click();
  await page.getByRole('button', { name: 'More for this log' }).click();
  await page.getByRole('button', { name: 'Delete log' }).click();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(yours(page).getByText('Moving house')).toHaveCount(0);
});

test('AC-23 a tool is pinned and unpinned in its menu', async ({ page }) => {
  await saveWork(page, { 'risk-log': some('risk-log', 0, 1) });
  await page.goto('/tools/risk-log');
  await openItemsMenu(page);
  await page.getByRole('button', { name: 'Pin to the home page' }).click();
  await expect(toast(page, 'Pinned to the home page.')).toBeVisible();
  await page.goto('/');
  await expect(pinned(page).getByRole('listitem')).toHaveText(['Risk log']);
  await page.reload();
  await pinned(page).getByRole('link', { name: 'Risk log' }).click();
  await expect(page).toHaveURL('/tools/risk-log');
  await openItemsMenu(page);
  await page.getByRole('button', { name: 'Unpin from the home page' }).click();
  await expect(toast(page, 'Unpinned from the home page.')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(pinned(page)).toHaveCount(0);
});

test('AC-24 a ninth pin is refused with the reason', async ({ page }) => {
  const pins = tools
    .filter(({ id }) => id !== 'risk-log')
    .slice(0, 8)
    .map(({ id }) => id);
  await saveWork(page, {
    'risk-log': some('risk-log', 0, 1),
    home: { pins, opened: [] },
  });
  await page.goto('/tools/risk-log');
  await openItemsMenu(page);
  await page.getByRole('button', { name: 'Pin to the home page' }).click();
  await expect(
    alertWith(page, 'You have 8 pinned tools. Unpin one first.'),
  ).toBeVisible();
  expect((await readHome(page)).pins).toEqual(pins);
  await page.getByRole('button', { name: 'Close', exact: true }).last().click();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('a pin that can not be saved says so', async ({ page }) => {
  await saveWork(page, { 'risk-log': some('risk-log', 0, 1) });
  await page.goto('/tools/risk-log');
  await openItemsMenu(page);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
  });
  await page.getByRole('button', { name: 'Pin to the home page' }).click();
  await expect(alertWith(page, 'The pin could not be saved.')).toBeVisible();
});

test('AC-25 samples are never under "Your work"', async ({ page }) => {
  await openTool(page, 'risk-log/sample');
  await expect(page.getByLabel('Name of the log')).toBeVisible();
  await openTool(page, 'kpi-cards/sample');
  await page.goto('/');
  await expect(yours(page)).toHaveCount(0);
  expect((await readHome(page)).opened).toEqual([]);
});

test('AC-26 AC-29 every item of every tool is on "Your work", and opens', async ({
  page,
}) => {
  const work = everything();
  await saveWork(page, work);
  await page.goto(PAGE);
  for (const { id, name } of withPages) {
    const titles = page
      .getByRole('list', { name, exact: true })
      .getByRole('link');
    const shown = await titles.evaluateAll((links) =>
      links.map((link) => link.firstElementChild.textContent),
    );
    expect(shown.sort(), id).toEqual(
      listIn(work[id])
        .map(({ title }) => title)
        .sort(),
    );
  }
  // One that is not the open one of its tool, in a tool of each kind.
  for (const id of ['user-story-writer', 'risk-log', 'csv-inspector']) {
    const { name } = tools.find((tool) => tool.id === id);
    const title = listIn(work[id])[3].title;
    await page.goto(PAGE);
    await page
      .getByRole('list', { name, exact: true })
      .getByRole('link', { name: title })
      .click();
    await expect(page).toHaveURL(`/tools/${id}`);
    await expect(page.locator('[data-title]')).toHaveValue(title);
  }
});

test('AC-27 what can not be read there is no harm to the work', async ({
  page,
}) => {
  for (const home of [
    '{',
    '{"pins":3}',
    '"text"',
    '{"pins":[],"opened":[4]}',
  ]) {
    await saveWork(page, { home, 'risk-log': some('risk-log', 0, 2) });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Working tools',
    );
    await expect(yours(page)).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await page.goto(PAGE);
    await expect(page.getByRole('main')).toContainText('2 things in 1 tool.');
  }
});

test('AC-28 what the home page saves has no title and no word I typed', async ({
  page,
}) => {
  await saveWork(page, { 'risk-log': some('risk-log', 0, 2) });
  await openTool(page, 'risk-log');
  const title = page.getByLabel('Name of the log');
  await title.fill('Marmalade secret');
  await title.press('Enter');
  // On a phone the menu is on the list. Nobody is back there this soon.
  await page.waitForTimeout(500);
  await openItemsMenu(page);
  await page.getByRole('button', { name: 'Pin to the home page' }).click();
  await page.goto('/');
  await expect(yours(page)).toContainText('Marmalade secret');
  await page
    .getByRole('textbox', { name: /Find a tool|What do you need to do/ })
    .fill('Peppermint wish');
  await page.goto(PAGE);
  const { pins, opened: all, ...rest } = await readHome(page);
  expect(rest).toEqual({});
  expect(pins).toEqual(['risk-log']);
  const [first] = some('risk-log', 0, 1).logs;
  for (const one of all) {
    expect(Object.keys(one).sort()).toEqual(['at', 'item', 'tool']);
  }
  expect(all[0]).toMatchObject({ tool: 'risk-log', item: first.id });
  expect((await storedIn(page))[HOME_KEY]).not.toMatch(/marmalade|peppermint/i);
});

const need = (page) =>
  page.getByRole('textbox', { name: 'What do you need to do?' });
const fitting = (page) =>
  page.getByRole('list', { name: 'Matching tools' }).getByRole('listitem');
const missing = (page) =>
  page.getByRole('link', { name: "Tell me what's missing" });
const NO_FIT =
  'No tool fits those words. Try others, or look through the list.';

test('AC-30 AC-31 a need in plain words puts the tool that fits on top', async ({
  page,
}) => {
  await page.goto('/');
  await expect(need(page)).toHaveAttribute(
    'placeholder',
    'compare two versions of a file',
  );
  for (const typed of [
    'compare two versions of a file',
    'I need to be comparing two vesrions of files',
  ]) {
    await need(page).fill(typed);
    await expect(fitting(page).first()).toContainText('File comparer');
  }
  // Names of tools are tried one by one in find.test.js.
  await need(page).fill('risk log');
  await expect(fitting(page).first()).toContainText('Risk log');
  await need(page).press('Enter');
  await expect(page).toHaveURL('/tools/risk-log');
});

// Written by somebody who never saw the rules, and never used to improve them.
test('AC-35 at least 70 percent of new needs have their tool in the first three', async ({
  page,
}) => {
  test.slow(); // Over a hundred needs, typed one by one.
  const closed = JSON.parse(
    readFileSync(
      new URL('../src/lib/back/needs-closed.json', import.meta.url),
      'utf8',
    ),
  );
  await page.goto('/');
  let right = 0;
  for (const { tool, need: typed } of closed) {
    const { name } = tools.find(({ id }) => id === tool);
    await need(page).fill(typed);
    const found = await fitting(page).allTextContents();
    if (found.slice(0, 3).some((text) => text.startsWith(name))) right += 1;
  }
  expect(right / closed.length).toBeGreaterThanOrEqual(0.7);
});

test('AC-36 every tool in the registry is found by words of its own', async ({
  page,
}) => {
  test.slow();
  await page.goto('/');
  for (const { id, name } of tools) {
    expect(needs[id], `${id} has no words in src/tools/needs.js`).toBeTruthy();
    const some = needs[id].split(',').slice(0, 3).join(' ');
    await need(page).fill(some);
    await expect(fitting(page).filter({ hasText: name }).first()).toBeVisible();
  }
});

test('AC-32 words that fit nothing say so, and the list stays', async ({
  page,
}) => {
  await page.goto('/');
  const groups = page.getByRole('main').getByRole('heading', { level: 2 });
  const count = await groups.count();
  // Only small words so far, so there is nothing to say yet.
  await need(page).fill('I need to');
  await expect(page.getByText(NO_FIT)).toHaveCount(0);
  await expect(groups).toHaveCount(count);
  await need(page).fill('repaint my kitchen');
  await expect(page.getByText(NO_FIT)).toBeVisible();
  await expect(missing(page)).toBeVisible();
  await expect(fitting(page)).toHaveCount(0);
  await expect(groups).toHaveCount(count);
});

test('AC-33 what I typed is not saved and not in an address', async ({
  page,
}) => {
  const addresses = [];
  page.on('request', (request) =>
    addresses.push(request.url() + (request.postData() ?? '')),
  );
  await page.goto('/');
  await need(page).fill('marmalade files compare');
  await expect(fitting(page).first()).toBeVisible();
  await fitting(page).first().getByRole('link').click();
  await expect(page).toHaveURL(/\/tools\/[a-z-]+$/);
  addresses.push(page.url());
  expect(addresses.join(' ').toLowerCase()).not.toContain('marmalade');
  expect(
    await page.evaluate(() =>
      JSON.stringify([
        { ...localStorage },
        { ...sessionStorage },
        history.state,
      ]),
    ),
  ).not.toContain('marmalade');
  await page.goto('/');
  await need(page).fill('marmalade');
  await page.reload();
  await expect(need(page)).toHaveValue('');
});

test('AC-34 a tool that is coming soon is found, and does not open', async ({
  page,
}) => {
  const soon = tools.find(({ available }) => !available);
  test.skip(!soon, 'Every tool is there');
  await page.goto('/');
  await need(page).fill(soon.name);
  await expect(fitting(page).first()).toContainText(soon.name);
  await expect(fitting(page).first()).toContainText('Coming soon');
  await expect(fitting(page).first().getByRole('link')).toHaveCount(0);
  await need(page).press('Enter');
  await expect(page).toHaveURL('/');
  await expect(fitting(page).first()).toBeVisible();
});

test('AC-37 AC-38 the link for what is missing is the same for everyone', async ({
  page,
}) => {
  const addresses = new Set();
  const look = async () => {
    await expect(missing(page)).toHaveAttribute('target', '_blank');
    await expect(missing(page)).toHaveAttribute('rel', 'noreferrer');
    await expect(missing(page)).toHaveAccessibleDescription(
      'Opens GitHub. You need an account there, and everyone can read what you write, so leave out anything from your work.',
    );
    addresses.add(await missing(page).getAttribute('href'));
  };
  await page.goto(PAGE);
  await look();
  await page.goto('/about');
  await look();
  await saveWork(page, { 'risk-log': some('risk-log', 0, 2) });
  await page.goto(PAGE);
  await expect(page.getByText('2 things in 1 tool.')).toBeVisible();
  await look();
  await page.goto('/about');
  await look();
  await page.goto('/');
  await need(page).fill('repaint my marmalade kitchen');
  await look();
  await page.goto('/tools/risk-log/guide');
  expect([...addresses]).toEqual([
    'https://github.com/chadwambles/analyst-workbench/issues/new?template=missing.yml',
  ]);
});

test('AC-37 without the internet the link says so', async ({
  page,
  context,
}) => {
  await page.goto('/about');
  await context.setOffline(true);
  await expect(
    page.getByText('This needs the internet, and there is none right now.'),
  ).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText('This needs the internet')).toHaveCount(0);
});

test('AC-39 the form asks three questions and keeps work out', () => {
  const form = readFileSync('.github/ISSUE_TEMPLATE/missing.yml', 'utf8');
  const labels = [...form.matchAll(/^ {6}label: (.+)$/gm)].map(
    ([, one]) => one,
  );
  expect(labels).toEqual([
    'What do you need to do?',
    'How do you do it now?',
    'What would make it easier?',
  ]);
  expect(form).toContain('Everyone can read this');
  expect(form).toContain('leave out anything from your work');
});

const OVER = { steps: ['dragenter', 'dragover'] };
const panel = (page) => page.getByRole('region', { name: /^Import / });
const csvFile = (text, name = 'mine.csv') => ({ name, type: 'text/csv', text });
// Through "Your work", because on a phone a tool opens with its list.
async function openFirst(page, id) {
  const one = some(id, 0, 1);
  await saveWork(page, { [id]: one });
  await page.goto(PAGE);
  await page
    .getByRole('main')
    .locator(`a[href^="/tools/${id}#item="]`)
    .first()
    .click();
  await expect(page.locator('[data-title]')).toBeVisible();
}
const titlesOf = async (page, id) =>
  listIn(await readWork(page, id)).map(contentsOf);

for (const { id, name } of withPages) {
  test(`AC-40 AC-42 ${name}: its own CSV can be dropped, and a backup can not`, async ({
    page,
  }) => {
    await openFirst(page, id);
    const asked = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download CSV' }).click();
    // The workbook checker first says what is in it.
    if (id === 'workbook-checker')
      await page
        .locator('[data-tells]')
        .getByRole('button', { name: 'Download CSV' })
        .click();
    const text = readFileSync(await (await asked).path(), 'utf8');
    const before = await titlesOf(page, id);

    expect(await drag(page, [csvFile(text)], OVER)).toBe(false);
    await expect(layer(page)).toContainText(/^Drop it to import /);
    expect(await drag(page, [csvFile(text)])).toBe(false);
    await expect(layer(page)).toHaveCount(0);
    await expect(panel(page).getByRole('status')).toContainText(
      /^1 .+ can be added\.$/,
    );
    expect(await titlesOf(page, id)).toEqual(before);
    // The answer checker first asks who checked the results in the file.
    if (id === 'answer-checker')
      await panel(page)
        .getByRole('group', { name: /Did a person check/ })
        .getByRole('button')
        .first()
        .click();
    await panel(page)
      .getByRole('button', { name: /^Add 1 / })
      .click();
    await expect.poll(async () => (await titlesOf(page, id)).length).toBe(2);

    const backup = { name: 'backup.json', type: 'application/json' };
    await drag(page, [{ ...backup, text: JSON.stringify(some(id, 0, 1)) }]);
    await expect(
      alertWith(
        page,
        'That is a backup. To restore it, choose "Restore backup"',
      ),
    ).toBeVisible();
    expect(await titlesOf(page, id)).toHaveLength(2);
  });
}

const DATA = 'Name,City,Amount\nMara,Lyon,3\nJoss,Bern,4\n';

test('AC-42 the backup of another tool is not one to restore here', async ({
  page,
}) => {
  // Both call what they hold "maps".
  await openFirst(page, 'story-map');
  const text = JSON.stringify(some('process-map', 0, 1));
  await drag(page, [{ name: 'a.json', type: 'application/json', text }]);
  await expect(
    alertWith(
      page,
      "This tool can't read that backup. It may be of another tool. Nothing has changed.",
    ),
  ).toBeVisible();
});

// Each has a file or a text that isn't in the work yet.
for (const [id, kept] of [
  ['csv-masker', 'file'],
  ['category-cleaner', 'file'],
  ['backlog-health', 'file'],
  ['category-cleaner', 'text'],
]) {
  test(`AC-44 ${id}: a ${kept} that is not used yet stays when an import is canceled`, async ({
    page,
  }) => {
    await page.goto(`/tools/${id}`);
    await page
      .getByRole('main')
      .getByRole('button', { name: /^Start your first / })
      .click();
    const main = page.getByRole('main');
    let isKept;
    if (kept === 'file') {
      const asked = page.waitForEvent('filechooser');
      // The bar at the bottom has the same one.
      const open = main.getByRole('button', { name: 'Open a CSV file' });
      await open.first().click();
      await (
        await asked
      ).setFiles({
        name: 'people.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(DATA),
      });
      // The masker asks about the first row before it names the file.
      isKept =
        id === 'csv-masker'
          ? main.getByRole('group', { name: 'The first row' })
          : main.getByText('people.csv').first();
    } else {
      isKept = main
        .getByRole('region', { name: 'Or paste a column' })
        .getByRole('textbox');
      await isKept.fill('Lyon\nBern\nlyon');
    }
    await expect(isKept).toBeVisible();
    const before = await main.innerText();

    await drag(page, [csvFile('a,b\n1,2\n')]);
    await expect(panel(page)).toBeVisible();
    await expect(isKept).toBeHidden();
    await panel(page).getByRole('button', { name: 'Cancel' }).click();
    if (await main.getByRole('button', { name: /^New / }).isVisible()) {
      await main
        .getByRole('list', { name: /^Your / })
        .getByRole('button')
        .first()
        .click();
    }
    await expect(isKept).toBeVisible();
    if (kept === 'text') await expect(isKept).toHaveValue('Lyon\nBern\nlyon');
    expect(await main.innerText()).toBe(before);
  });
}

test('AC-41 a file on the file box is data, and elsewhere it is imported', async ({
  page,
}) => {
  for (const [id, words] of [
    ['csv-inspector', ['Drop it to open the file']],
    ['csv-masker', ['Drop it to open the file']],
    ['category-cleaner', ['Drop it to open the file']],
    ['backlog-health', ['Drop it to open the file']],
    [
      'file-comparer',
      ['Drop it to open the old file', 'Drop it to open the new file'],
    ],
  ]) {
    await page.goto(`/tools/${id}`);
    await page.getByRole('button', { name: /^Start your first / }).click();
    const box = page
      .getByRole('main')
      .getByRole('button', { name: /^Open .*file/i })
      .first();
    const none = page.getByText('No file yet.', { exact: true });
    await expect(none).toHaveCount(words.length);
    await box.scrollIntoViewIfNeeded();
    await drag(page, [csvFile(DATA)], { ...OVER, at: box });
    // Every place says what it does.
    await expect(layer(page).getByText(/^Drop it to import /)).toHaveCount(1);
    for (const one of words) {
      await expect(layer(page).getByText(one, { exact: true })).toHaveCount(1);
    }
    await drag(page, [csvFile(DATA, 'towns.csv')], { at: box });
    await expect(panel(page)).toHaveCount(0);
    // Read, and not refused. What comes next is the tool's own.
    await expect(none).toHaveCount(words.length - 1);
    await expect(page.getByRole('alert')).toHaveCount(0);
  }
});

test('AC-42 what can not be taken says why, and changes nothing', async ({
  page,
}) => {
  await saveWork(page, { 'risk-log': some('risk-log', 0, 1) });
  const before = await storedIn(page);
  await page.goto('/tools/risk-log');
  const one = csvFile('a,b\n1,2\n');
  const json = (data) => ({
    name: 'x.json',
    type: 'application/json',
    text: JSON.stringify(data),
  });
  for (const [files, words, more] of [
    [[one, one], 'Drop one file at a time. Nothing was added.'],
    [
      [{ name: 'work' }],
      'That is a folder. Drop one CSV file. Nothing was added.',
      { isFolder: true },
    ],
    [
      [{ name: 'photo.png', type: 'image/png' }],
      "That isn't a CSV file. Nothing was added.",
    ],
    [[json({ a: 1 })], "That isn't a CSV file. Nothing was added."],
    [[json(file({}))], 'That is a backup of everything.'],
  ]) {
    expect(await drag(page, files, more)).toBe(false);
    await expect(alertWith(page, words)).toBeVisible();
    await expect(panel(page)).toHaveCount(0);
  }
  await expect(
    page.getByRole('link', { name: 'Go to your work' }),
  ).toHaveAttribute('href', PAGE);
  // Over the limit, the import says so, as with its button.
  await drag(page, [csvFile('x'.repeat(1024 * 1024 + 1))]);
  await expect(
    alertWith(page, 'That is over the limit of 1 MB. Nothing was added.'),
  ).toBeVisible();
  expect((await storedIn(page))[keyOf('risk-log')]).toBe(
    before[keyOf('risk-log')],
  );
});

test('AC-42 a link, a text or a picture from a page is no file', async ({
  page,
}) => {
  await page.goto('/tools/risk-log');
  for (const types of [['text/uri-list'], ['text/plain']]) {
    expect(await drag(page, [], { ...OVER, types })).toBe(false);
    await expect(layer(page)).toHaveCount(0);
    expect(await drag(page, [], { types })).toBe(false);
  }
  const picture = [{ name: 'a.png', type: 'image/png' }];
  await drag(page, picture, { types: ['text/uri-list', 'text/html'] });
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('AC-43 a file on a page without a tool does nothing', async ({ page }) => {
  for (const address of ['/', PAGE, '/about', '/tools/risk-log/guide']) {
    await page.goto(address);
    await expect(page.getByRole('heading').first()).toBeVisible();
    const before = await page.getByRole('main').innerText();
    expect(await drag(page, [csvFile('a\n1\n')], OVER)).toBe(false);
    await expect(layer(page)).toHaveCount(0);
    expect(await drag(page, [csvFile('a\n1\n')])).toBe(false);
    await page.waitForTimeout(200);
    await expect(page).toHaveURL(address);
    expect(await page.getByRole('main').innerText()).toBe(before);
  }
});

test('AC-40 a file on an open preview takes its place, and typed text stays', async ({
  page,
}) => {
  await page.goto('/tools/risk-log');
  await drag(page, [csvFile('nothing here')]);
  const typed = panel(page).getByRole('textbox', { name: 'Or paste text' });
  await typed.fill('My own words');
  const head = 'Log,Risk';
  await drag(page, [csvFile(`${head}\nFirst,One\n`)]);
  await expect(panel(page).getByText('First', { exact: true })).toBeVisible();
  await drag(page, [csvFile(`${head}\nSecond,Two\n`)]);
  await expect(panel(page).getByText('Second', { exact: true })).toBeVisible();
  await expect(panel(page).getByText('First', { exact: true })).toHaveCount(0);
  await panel(page)
    .getByRole('button', { name: 'Choose something else' })
    .click();
  await expect(typed).toHaveValue('My own words');
});

test('AC-44 AC-45 the layer comes and goes, what I type stays, and so does the button', async ({
  page,
}) => {
  await openFirst(page, 'risk-log');
  const title = page.locator('[data-title]');
  await title.fill('Half a title');
  const one = [csvFile('a\n1\n')];
  await drag(page, one, OVER);
  await expect(layer(page)).toBeVisible();
  // Sooner than it goes by itself.
  await page.keyboard.press('Escape');
  await expect(layer(page)).toHaveCount(0, { timeout: 800 });
  await drag(page, one, OVER);
  await expect(layer(page)).toBeVisible();
  await drag(page, one, { steps: ['dragover', 'dragleave'] });
  await expect(layer(page)).toHaveCount(0, { timeout: 800 });
  await drag(page, one, OVER);
  await expect(layer(page)).toHaveCount(0, { timeout: 4000 });
  await drag(page, [...one, ...one], OVER);
  await expect(layer(page)).toHaveText('Drop one file at a time');
  await expect(title).toHaveValue('Half a title');
  await expect(title).toBeFocused();
  await page.goto('/tools/risk-log');
  await openItemsMenu(page);
  await expect(page.getByRole('button', { name: 'Import logs' })).toBeVisible();
});

test('AC-41 a file box that is not in view takes nothing', async ({ page }) => {
  await page.goto('/tools/csv-inspector');
  await page.getByRole('button', { name: /^Start your first / }).click();
  await expect(page.getByText('No file yet.', { exact: true })).toBeVisible();
  await drag(page, [csvFile(DATA)], OVER);
  const words = layer(page).getByText('Drop it to open the file');
  await expect(words).toHaveCount(1);
  await page.keyboard.press('Escape');
  if (!isPhone(page)) return;
  await page.getByRole('button', { name: 'Back to your inspections' }).click();
  await drag(page, [csvFile(DATA)], OVER);
  await expect(layer(page)).toBeVisible();
  await expect(words).toHaveCount(0);
});

// Chromium can drag real files, so nothing here depends on events made by a test.
test('AC-40 AC-42 real files from the computer', async ({
  page,
  context,
  browserName,
}, testInfo) => {
  test.skip(browserName !== 'chromium', 'Only Chromium can do this');
  const at = (name) => testInfo.outputPath(name);
  writeFileSync(at('one.csv'), 'Log,Risk\nReal log,One\n');
  writeFileSync(at('two.csv'), 'Log,Risk\nOther log,Two\n');
  mkdirSync(at('folder'));
  await page.goto('/tools/risk-log');
  const browser = await context.newCDPSession(page);
  const dropReal = async (files) => {
    for (const type of ['dragEnter', 'dragOver', 'drop']) {
      await browser.send('Input.dispatchDragEvent', {
        type,
        x: 200,
        y: 300,
        data: { items: [], files, dragOperationsMask: 1 },
      });
    }
  };
  await dropReal([at('one.csv'), at('two.csv')]);
  await expect(alertWith(page, 'Drop one file at a time.')).toBeVisible();
  await dropReal([at('folder')]);
  await expect(alertWith(page, 'That is a folder.')).toBeVisible();
  await dropReal([at('one.csv')]);
  await expect(
    panel(page).getByText('Real log', { exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL('/tools/risk-log');
});

const pathsOf = (folder) =>
  readdirSync(folder, { recursive: true })
    .map((path) => path.replaceAll('\\', '/'))
    .filter((path) => path.endsWith('index.html'))
    .map((path) => `/${path.replace(/\/?index\.html$/, '')}`);
const about = (page) =>
  page.getByRole('link', { name: 'Made by Chad Wambles' });
// From a tool with a log open. The link is in the sidebar, which a button shows where
// there is no room for it.
async function openAbout(page) {
  if (isPhone(page)) await page.goBack();
  else if (page.viewportSize().width < 1100) {
    await page.getByRole('button', { name: 'Your logs', exact: true }).click();
  }
  if (page.viewportSize().width < 1100) {
    await page.getByRole('button', { name: 'All tools', exact: true }).click();
  }
  await about(page).click();
}

const DIDNT_LOAD = "This part didn't load. Refresh the page to try again.";

test.describe('the copy of the site in the browser', () => {
  test.use({ serviceWorkers: 'allow' });
  let site;
  test.beforeEach(async () => {
    site = await startSite();
  });
  test.afterEach(() => site.close());

  // Loads a page and waits until the browser has everything.
  async function visit(page, path = '/') {
    await page.goto(site.address + path);
    await hasCopy(page);
  }
  // From a page that isn't of the site's own code, so nothing has read what is saved.
  async function keep(page, work) {
    await page.goto(`${site.address}/robots.txt`);
    await page.evaluate(
      (all) => {
        for (const [key, text] of all) localStorage.setItem(key, text);
      },
      Object.entries(work).map(([id, data]) => [
        keyOf(id),
        JSON.stringify(data),
      ]),
    );
  }

  test('AC-46 after one visit every page opens without the internet', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(240_000);
    const failed = [];
    page.on('pageerror', ({ message }) => failed.push(message));
    await visit(page);
    await site.stop();
    const all = pathsOf(PUBLISHED);
    expect(all.length).toBeGreaterThan(150);
    // It is the same copy everywhere, so once is enough for all of them.
    const isShort = isPhone(page) || browserName !== 'chromium';
    const some = isShort ? all.filter((_, at) => at % 12 === 0) : all;
    for (const path of some) {
      await page.goto(site.address + path);
      await expect(
        page.getByRole('main').getByRole('heading').first(),
        path,
      ).toBeAttached();
      await expect(page.getByText("This part didn't load")).toHaveCount(0);
    }
    expect(failed).toEqual([]);
  });

  test('AC-46 AC-47 without the internet I can work, import and export', async ({
    page,
  }) => {
    await visit(page);
    await site.stop();
    await page.goto(`${site.address}/tools/risk-log`);
    await page.getByRole('button', { name: /^Start your first / }).click();
    const title = page.locator('[data-title]');
    await title.fill('Written on a train');
    await page.waitForTimeout(500);
    await page.reload();
    await expect(title).toHaveValue('Written on a train');

    const csv = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download CSV' }).click();
    const text = readFileSync(await (await csv).path(), 'utf8');
    await drag(page, [csvFile(text)]);
    await panel(page).getByRole('button', { name: 'Add 1 log' }).click();
    await expect(toast(page, 'Added 1 log.')).toBeVisible();

    await page.goto(`${site.address}/templates`);
    const template = page.waitForEvent('download');
    await page.getByRole('main').getByRole('link').first().click();
    expect((await template).suggestedFilename()).toContain('template');

    await page.goto(`${site.address}/tools/table-diagram/sample`);
    if (isPhone(page)) {
      await page
        .getByRole('main')
        .getByRole('listitem')
        .first()
        .getByRole('button')
        .click();
    }
    const picture = page.waitForEvent('download');
    await page
      .getByRole('button', { name: /^Download (PNG|SVG|picture)/ })
      .first()
      .click();
    expect((await picture).suggestedFilename()).toMatch(/\.(png|svg)$/);
  });

  test('AC-48 AC-49 a newer version waits for the next page that is loaded', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    await visit(page, '/tools/risk-log');
    const [old] = await copies(page);
    await page.getByRole('button', { name: /^Start your first / }).click();
    const title = page.locator('[data-title]');
    await page.evaluate(() => {
      window.isSamePage = true;
    });
    await title.fill('Half');

    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    // As another tab would, while I type here.
    const isNew = hasNewer(page);
    await title.focus();
    await page.keyboard.press('End');
    await page.keyboard.type(' of a sentence', { delay: 40 });
    await isNew;
    expect(await page.evaluate(() => window.isSamePage)).toBe(true);
    await expect(title).toHaveValue('Half of a sentence');
    expect(await copies(page)).toHaveLength(2);

    // Another part of the page that is open is still from the old version.
    await openAbout(page);
    await expect(page.getByText(OLD)).toBeVisible();

    await page.reload();
    await expect(page.getByText(NEW)).toBeVisible();
    await expect(page.getByText(OLD)).toHaveCount(0);
    const { logs } = await readWork(page, 'risk-log');
    expect(logs[0].title).toBe('Half of a sentence');
    // Both are whole, so this page is also there without the internet.
    await site.stop();
    await page.reload();
    await expect(page.getByText(NEW)).toBeVisible();
    expect((await copies(page))[0]).toBe(old);
  });

  test('AC-50 a newer version that came halfway is not used', async ({
    page,
    browserName,
  }, testInfo) => {
    test.setTimeout(100_000);
    await visit(page, '/about');
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    site.breakAfter(60);
    const state = () =>
      page.evaluate(async () => {
        const copy = await navigator.serviceWorker.ready;
        await copy.update().catch(() => {});
        const coming = copy.installing;
        if (!coming) return 'none';
        return new Promise((resolve) => {
          coming.addEventListener('statechange', () => resolve(coming.state));
        });
      });
    expect(await state()).toBe('redundant');
    await site.stop();
    for (const path of ['/about', '/guides', '/tools/risk-log', '/about']) {
      await page.goto(site.address + path);
      await expect(
        page.getByRole('main').getByRole('heading').first(),
      ).toBeAttached();
    }
    await expect(page.getByText(OLD)).toBeVisible();

    // With the internet back, the next page that is loaded gets it as a whole.
    await site.start();
    site.show(newer);
    site.asked.length = 0;
    await expect
      .poll(
        async () => {
          await page.reload();
          return page.getByRole('main').innerText();
        },
        {
          // The whole site has to come first, and on a busy computer that takes a while.
          intervals: [500, 1500, 3000],
          timeout: 60_000,
        },
      )
      .toContain(NEW);
    // And it is whole. Safari can lose files that it was given again after a cut.
    const [, had, wanted] = await page.evaluate(async () => {
      const names = (await caches.keys()).filter((one) =>
        one.startsWith('aw-copy-'),
      );
      const all = await Promise.all(
        names.map(async (one) => {
          const copy = await caches.open(one);
          const whole = await copy.match('/aw-whole');
          const { length } = await copy.keys();
          return [whole ? Number(await whole.text()) : 0, length];
        }),
      );
      const [newest, before] = all.sort((one, two) => two[0] - one[0]);
      return [newest[0], newest[1], before[1]];
    });
    expect(had).toBe(wanted);
    // It goes on where it was. Other browsers can throw away what came before.
    const parts = site.asked.filter((path) => path.startsWith('/assets/'));
    if (browserName === 'chromium') {
      expect(parts.length).toBeLessThan(
        readdirSync(`${newer}/assets`).length - 30,
      );
    }
  });

  // While one version takes the place of another, a page that is loading can lose its
  // parts, and stays white. So that only happens when no page of the site is open.
  test('AC-48 no version takes the place of another while a page is open', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    await visit(page, '/about');
    const second = await page.context().newPage();
    await second.goto(`${site.address}/tools/risk-log`);
    for (const one of [page, second]) {
      await one.evaluate(() => {
        window.changes = 0;
        window.first = navigator.serviceWorker.controller;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          window.changes += 1;
        });
      });
    }
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    await hasNewer(second);
    // Time for one that would push the other aside.
    await page.waitForTimeout(1000);
    for (const one of [page, second]) {
      expect(
        await one.evaluate(() => [window.changes, window.first.state]),
      ).toEqual([0, 'activated']);
    }
    const states = () =>
      page.evaluate(async () => {
        const all = await navigator.serviceWorker.getRegistration();
        return [all.waiting?.state, all.active.state];
      });
    // Every page that is loaded is new already, from the copy.
    await site.stop();
    await page.reload();
    await expect(page.getByText(NEW)).toBeVisible();
    expect(await states()).toEqual(['installed', 'activated']);

    // The last page goes, and one comes right after it.
    await second.close();
    await page.goto('about:blank');
    await page.goto(`${site.address}/about`);
    await expect(page.getByText(NEW)).toBeVisible();
    await expect.poll(states).toEqual([undefined, 'activated']);
    await page.reload();
    await expect(page.getByText(NEW)).toBeVisible();
  });

  test('AC-48 a page is whole at every moment while a newer version comes', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    await visit(page, '/about');
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    const lost = [];
    page.on('response', (answer) => {
      if (answer.status() === 404) lost.push(answer.url());
    });
    const isComing = () =>
      page.evaluate(
        async () => (await navigator.serviceWorker.ready).installing !== null,
      );
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await expect
      .poll(
        async () => {
          await page.reload();
          return isComing();
        },
        { intervals: [10], timeout: 30_000 },
      )
      .toBe(false);
    for (let left = 5; left > 0; left -= 1) await page.reload();
    await expect(page.getByText(NEW)).toBeVisible();
    expect(lost).toEqual([]);
  });

  test('AC-48 a page that stays open keeps its parts, however many versions come', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    await visit(page, '/tools/risk-log');
    const [own] = await copies(page);
    await page.getByRole('button', { name: /^Start your first / }).click();
    // Three that came while this page was open, and one that never became whole.
    await page.evaluate(async () => {
      for (const [name, later] of [
        ['aw-copy-second', 1e6],
        ['aw-copy-third', 2e6],
        ['aw-copy-fourth', 3e6],
        ['aw-copy-half'],
      ]) {
        const one = await caches.open(name);
        if (!later) continue;
        await one.put('/aw-whole', new Response(String(Date.now() + later)));
      }
    });
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    await hasNewer(page);
    // Another tab can be of any of them.
    await expect
      .poll(() => copies(page))
      .toEqual([
        own,
        'aw-copy-second',
        'aw-copy-third',
        'aw-copy-fourth',
        expect.not.stringMatching(/half/),
      ]);
    await site.stop();
    await openAbout(page);
    await expect(page.getByText(OLD)).toBeVisible();
    await page.reload();
    await expect(page.getByText(NEW)).toBeVisible();
  });

  // Whole copies that came later, the oldest first. size: of what is in each, in bytes.
  const plant = (page, count, size = 0) =>
    page.evaluate(
      async ([many, bytes]) => {
        for (let at = 1; at <= many; at += 1) {
          const one = await caches.open(`aw-copy-later-${at}`);
          if (bytes) {
            // Not all the same, or it could be packed.
            const parts = Array.from({ length: bytes / 65536 }, () =>
              crypto.getRandomValues(new Uint8Array(65536)),
            );
            await one.put('/assets/large', new Response(new Blob(parts)));
          }
          const number = String(Date.now() + at * 1e6);
          await one.put('/aw-whole', new Response(number));
        }
      },
      [count, size],
    );
  const later = (...all) => all.map((at) => `aw-copy-later-${at}`);

  test('AC-48 with more than ten versions, the oldest go, but never the one in use', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    await visit(page, '/tools/risk-log');
    const [own] = await copies(page);
    await page.getByRole('button', { name: /^Start your first / }).click();
    await plant(page, 12);
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    await hasNewer(page);
    const left = await copies(page);
    expect(left.filter((name) => name.includes('later'))).toEqual(
      later(4, 5, 6, 7, 8, 9, 10, 11, 12),
    );
    expect(left).toContain(own);
    expect(left).toHaveLength(11);
    await site.stop();
    await openAbout(page);
    await expect(page.getByText(OLD)).toBeVisible();
  });

  test('AC-48 AC-50 a download that is cut takes no copy away', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    await visit(page, '/about');
    await plant(page, 5);
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    site.breakAfter(60);
    await expect(hasNewer(page)).rejects.toThrow();
    expect(await copies(page)).toEqual(
      expect.arrayContaining(later(1, 2, 3, 4, 5)),
    );
  });

  test('AC-50 with no room for a new version, the oldest whole ones go', async ({
    page,
    browserName,
  }, testInfo) => {
    test.skip(browserName !== 'chromium', 'Only Chromium can limit the room');
    test.setTimeout(100_000);
    await visit(page, '/about');
    const [own] = await copies(page);
    await plant(page, 4, 3 * 1024 * 1024);
    const used = await page.evaluate(
      async () => (await navigator.storage.estimate()).usage,
    );
    const tools = await page.context().newCDPSession(page);
    await tools.send('Storage.overrideQuotaForOrigin', {
      origin: site.address,
      quotaSize: used + 1024 * 1024,
    });
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    await hasNewer(page);
    expect(await copies(page)).toEqual([
      own,
      ...later(3, 4),
      expect.not.stringMatching(/later/),
    ]);
  });

  test('AC-48 a tab of a version in between keeps its parts too', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    await visit(page, '/about');
    const first = await copies(page);
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    await hasNewer(page);
    const between = await newestOf(page, first);
    const second = await page.context().newPage();
    await second.goto(`${site.address}/tools/risk-log`);
    await second.getByRole('button', { name: /^Start your first / }).click();
    await page.evaluate(async () => {
      for (const later of [1e6, 2e6, 3e6]) {
        const one = await caches.open(`aw-copy-later-${later}`);
        await one.put('/aw-whole', new Response(String(Date.now() + later)));
      }
    });
    const another = testInfo.outputPath('another');
    makeAnother(another);
    site.show(another);
    await hasNewer(page);
    expect(await copies(page)).toContain(between);
    await site.stop();
    await openAbout(second);
    await expect(second.getByText(NEW)).toBeVisible();
    await expect(second.getByText(DIDNT_LOAD)).toHaveCount(0);
  });

  test('AC-48 a newer version is whole by itself, and takes nothing from other copies', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    const about = readdirSync(`${newer}/assets`).find((name) =>
      /^AboutPage-.*\.js$/.test(name),
    );
    await visit(page, '/about');
    // Something else at the same address, such as another project on this computer.
    await page.evaluate(async (path) => {
      const other = await caches.open('not-ours');
      await other.put(
        path,
        new Response('export default () => null;', {
          headers: { 'Content-Type': 'text/javascript' },
        }),
      );
    }, `/assets/${about}`);
    site.show(newer);
    await hasNewer(page);
    await page.reload();
    await expect(page.getByText(NEW)).toBeVisible();
    // Without the older one, every part has to be its own.
    await comeBack(page);
    await page.evaluate(async () => {
      const [older] = await caches.keys();
      await caches.delete(older);
    });
    await site.stop();
    await page.goto(`${site.address}/tools/risk-log`);
    await page.getByRole('button', { name: /^Start your first / }).click();
    await expect(page.locator('[data-title]')).toBeVisible();
  });

  test('AC-50 with little room left, what came halfway goes for the next version', async ({
    page,
    browserName,
  }, testInfo) => {
    test.skip(browserName !== 'chromium', 'Only Chromium can limit the room');
    test.setTimeout(100_000);
    await visit(page, '/about');
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    site.breakAfter(420);
    await expect(hasNewer(page)).rejects.toThrow();
    await expect.poll(() => copies(page)).toHaveLength(2);
    // Room for one more copy, and not for two.
    const used = await page.evaluate(
      async () => (await navigator.storage.estimate()).usage,
    );
    const tools = await page.context().newCDPSession(page);
    await tools.send('Storage.overrideQuotaForOrigin', {
      origin: site.address,
      quotaSize: Math.round(used * 1.25),
    });
    // Chrome does this by itself after about half a minute. Until then, the room of
    // what came halfway isn't free.
    await tools.send('ServiceWorker.enable');
    await tools.send('ServiceWorker.stopAllWorkers');
    const another = testInfo.outputPath('another');
    makeAnother(another);
    site.show(another);
    await hasNewer(page);
    await page.reload();
    await expect(page.getByText(NEW)).toBeVisible();
    expect(await copies(page)).toHaveLength(2);
  });

  // Goes away from the site and back, so that the version that waits is in use.
  async function comeBack(page) {
    await page.goto('about:blank');
    await page.goto(`${site.address}/about`);
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const { waiting, active } =
            await navigator.serviceWorker.getRegistration();
          return [waiting, active.state];
        }),
      )
      .toEqual([null, 'activated']);
  }
  const newestOf = (page, before) =>
    copies(page).then((all) => all.find((name) => !before.includes(name)));

  test('AC-48 a page that is open keeps its parts, also after a version came back', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    await visit(page, '/about');
    const first = await copies(page);
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    await hasNewer(page);
    await comeBack(page);
    await expect(page.getByText(NEW)).toBeVisible();
    const open = await newestOf(page, first);
    await page.goto(`${site.address}/tools/risk-log`);
    await page.getByRole('button', { name: /^Start your first / }).click();

    // The first one is published again, and many after that.
    site.show(PUBLISHED);
    await hasNewer(page);
    await plant(page, 12);
    const another = testInfo.outputPath('another');
    makeAnother(another);
    site.show(another);
    await hasNewer(page);
    expect(await copies(page)).toHaveLength(11);
    expect(await copies(page)).toContain(open);
    await site.stop();
    await openAbout(page);
    await expect(page.getByText(NEW)).toBeVisible();
    await expect(page.getByText(DIDNT_LOAD)).toHaveCount(0);
  });

  test('AC-46 AC-50 a version that is still coming when I leave gets whole', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    await visit(page, '/about');
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    await hasNewer(page);
    const before = await copies(page);
    const another = testInfo.outputPath('another');
    makeAnother(another);
    site.show(another);
    // The parts that no other version has are held back.
    const release = site.holdAfter(0);
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await expect.poll(() => newestOf(page, before)).toBeTruthy();
    const coming = await newestOf(page, before);
    await expect
      .poll(() => site.asked.filter((path) => path.endsWith('/another.js')))
      .toHaveLength(1);
    await comeBack(page);
    expect(await copies(page)).toContain(coming);
    release();
    await expect
      .poll(
        () =>
          page.evaluate(
            async () =>
              (await navigator.serviceWorker.getRegistration()).waiting?.state,
          ),
        { timeout: 30_000 },
      )
      .toBe('installed');
    await site.stop();
    await comeBack(page);
    await expect(page.getByText(NEW)).toBeVisible();
    expect(
      await page.evaluate(
        async (name) =>
          Boolean(await (await caches.open(name)).match('/assets/another.js')),
        coming,
      ),
    ).toBe(true);
  });

  test('AC-48 the newer version is used, also after the clock was wrong', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    await visit(page, '/about');
    const [old] = await copies(page);
    // As if this version came while the clock was a month ahead.
    await page.evaluate(async (name) => {
      const month = Date.now() + 30 * 24 * 60 * 60 * 1000;
      const copy = await caches.open(name);
      await copy.put('/aw-whole', new Response(String(month)));
    }, old);
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    await hasNewer(page);
    await page.reload();
    await expect(page.getByText(NEW)).toBeVisible();
    // The older version goes when no page is open.
    await page.goto('about:blank');
    await page.goto(`${site.address}/about`);
    await expect
      .poll(() =>
        page.evaluate(
          async () => (await navigator.serviceWorker.ready).waiting === null,
        ),
      )
      .toBe(true);

    // The browser throws only the newer copy away. The older one never comes back.
    await page.evaluate(async (name) => {
      const all = await caches.keys();
      await Promise.all(
        all.filter((one) => one !== name).map((one) => caches.delete(one)),
      );
    }, old);
    await page.reload();
    await expect(page.getByText(NEW)).toBeVisible();
    await expect
      .poll(
        () =>
          page.evaluate(
            async (name) =>
              Promise.all(
                (await caches.keys())
                  .filter((one) => one !== name)
                  .map(async (one) =>
                    Boolean(await (await caches.open(one)).match('/aw-whole')),
                  ),
              ),
            old,
          ),
        { timeout: 60_000 },
      )
      .toEqual([true]);
    await site.stop();
    await page.reload();
    await expect(page.getByText(NEW)).toBeVisible();
  });

  test('AC-48 a newer version that was broken off and withdrawn is not used', async ({
    page,
  }) => {
    await visit(page, '/about');
    // Its copy was whole, and then somebody closed the browser.
    await page.evaluate(async () => {
      const copy = await caches.open('aw-copy-withdrawn');
      await copy.put(
        '/',
        new Response('Withdrawn', { headers: { 'Content-Type': 'text/html' } }),
      );
      await copy.put('/aw-whole', new Response(String(Date.now() + 1000)));
    });
    await page.reload();
    await expect(page.getByText(OLD)).toBeVisible();
    await site.stop();
    await page.reload();
    await expect(page.getByText(OLD)).toBeVisible();
  });

  test('AC-48 only the last three versions are kept', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    await visit(page);
    const [first] = await copies(page);
    await page.evaluate(async () => {
      // The number is when it was used. One without a number never became whole.
      for (const [name, used] of [
        ['aw-copy-newest', String(Date.now() + 1e6)],
        ['aw-copy-oldest', '10'],
        ['aw-copy-middle', '20'],
        ['aw-copy-half'],
        ['not-ours'],
      ]) {
        const one = await caches.open(name);
        if (used) await one.put('/aw-whole', new Response(used));
      }
    });
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    await page.reload();
    await expect
      .poll(() => copies(page), { timeout: 60_000 })
      .toContainEqual(
        expect.not.stringMatching(
          new RegExp(`newest|oldest|middle|half|${first}`),
        ),
      );
    // A page that is open can be of any version. So the others go when none is.
    await hasNewer(page);
    await comeBack(page);
    await expect
      .poll(() => copies(page))
      .toEqual([first, 'aw-copy-newest', expect.not.stringMatching(/middle/)]);
    expect(await page.evaluate(() => caches.has('not-ours'))).toBe(true);
  });

  test('AC-51 nothing that I typed is in the copy', async ({ page }) => {
    test.setTimeout(120_000);
    const planted = 'marmalade7391';
    const work = Object.fromEntries(
      Object.entries(everything()).map(([id, data]) => [
        id,
        JSON.parse(
          JSON.stringify(data).replace(/"title":"/g, `"title":"${planted} `),
        ),
      ]),
    );
    await keep(page, work);
    await visit(page);
    await need(page).fill(`compare ${planted}`);
    await page.goto(`${site.address}${PAGE}`);
    await expect(page.getByText(planted).first()).toBeVisible();
    await page.goto(`${site.address}/nothing-here-${planted}`);
    const found = await page.evaluate(async (word) => {
      const bad = [];
      const names = [];
      for (const name of await caches.keys()) {
        const copy = await caches.open(name);
        for (const { url } of await copy.keys()) {
          names.push(new URL(url).pathname);
          const text = await (await copy.match(url)).text();
          if (url.includes(word) || text.includes(word)) bad.push(url);
        }
      }
      return { bad, names };
    }, planted);
    expect(found.bad).toEqual([]);
    expect(found.names.length).toBeGreaterThan(300);
    for (const path of found.names) {
      expect(path).toMatch(
        /^\/(assets\/[\w.-]+|404\.html|aw-whole|(apple-touch-)?icon\.(png|svg))?$/,
      );
    }
  });

  test('AC-52 a browser that allows no copy has the site as before', async ({
    page,
  }) => {
    const failed = [];
    page.on('pageerror', ({ message }) => failed.push(message));
    await page.addInitScript(() => {
      ServiceWorkerContainer.prototype.register = async () => {
        throw new DOMException('Not here', 'SecurityError');
      };
    });
    await page.goto(`${site.address}/about`);
    await expect(page.getByText(OLD)).toBeVisible();
    await page.waitForTimeout(300);
    expect(await copies(page)).toEqual([]);
    expect(failed).toEqual([]);
  });

  test('AC-52 a copy that the browser threw away is made again', async ({
    page,
  }) => {
    await visit(page);
    const [name] = await copies(page);
    await page.evaluate((one) => caches.delete(one), name);
    await page.goto(`${site.address}/about`);
    await expect(page.getByText(OLD)).toBeVisible();
    await expect
      .poll(
        () =>
          page.evaluate(async () => Boolean(await caches.match('/aw-whole'))),
        // The whole site has to come again, and on a busy computer that takes a while.
        { timeout: 60_000 },
      )
      .toBe(true);
    await site.stop();
    await page.goto(`${site.address}/about`);
    await expect(page.getByText(OLD)).toBeVisible();
  });

  test('AC-52 when the storage of the browser fails, the internet answers', async ({
    page,
  }, testInfo) => {
    const broken = testInfo.outputPath('broken');
    cpSync(PUBLISHED, broken, { recursive: true });
    const worker = readFileSync(`${broken}/sw.js`, 'utf8');
    // It fails as soon as the copy is there.
    writeFileSync(
      `${broken}/sw.js`,
      `${worker}
self.addEventListener('activate', () => {
  const fail = async () => {
    throw new DOMException('Broken', 'UnknownError');
  };
  for (const name of ['open', 'match', 'keys']) {
    Object.defineProperty(caches, name, { value: fail });
  }
});`,
    );
    site.show(broken);
    await visit(page);
    site.asked.length = 0;
    await page.goto(`${site.address}/about`);
    await expect(page.getByText(OLD)).toBeVisible();
    expect(site.asked).toContain('/about');
  });

  test('AC-53 switched off, the copy goes and my work stays', async ({
    page,
  }, testInfo) => {
    await keep(page, { 'risk-log': some('risk-log', 0, 1) });
    await visit(page);
    const before = await readWork(page, 'risk-log');
    const off = testInfo.outputPath('off');
    cpSync(PUBLISHED, off, { recursive: true });
    writeFileSync(`${off}/sw.js`, remover());
    site.show(off);
    await page.reload();
    await expect.poll(() => copies(page)).toEqual([]);
    await expect
      .poll(() =>
        page.evaluate(
          async () => (await navigator.serviceWorker.getRegistrations()).length,
        ),
      )
      .toBe(0);
    expect(await readWork(page, 'risk-log')).toEqual(before);
    await page.goto(`${site.address}/about`);
    await expect(page.getByText(OLD)).toBeVisible();
  });

  test('AC-53 switched off while a newer version waits, all copies go', async ({
    page,
  }, testInfo) => {
    test.setTimeout(100_000);
    await keep(page, { 'risk-log': some('risk-log', 0, 1) });
    await visit(page, '/about');
    const before = await readWork(page, 'risk-log');
    const newer = testInfo.outputPath('newer');
    makeNewer(newer);
    site.show(newer);
    await hasNewer(page);
    expect(await copies(page)).toHaveLength(2);
    writeFileSync(`${newer}/sw.js`, remover());
    await page.reload();
    await expect.poll(() => copies(page)).toEqual([]);
    await page.goto('about:blank');
    await page.goto(`${site.address}/about`);
    await expect(page.getByText(NEW)).toBeVisible();
    // The page asks for a copy again, and gets the one that takes itself away.
    await expect
      .poll(() =>
        page.evaluate(
          async () => (await navigator.serviceWorker.getRegistrations()).length,
        ),
      )
      .toBe(0);
    expect(await copies(page)).toEqual([]);
    expect(await readWork(page, 'risk-log')).toEqual(before);
  });

  test('AC-54 an address that does not exist, with and without the internet', async ({
    page,
  }) => {
    await visit(page);
    for (const isOn of [true, false]) {
      if (!isOn) await site.stop();
      for (const path of [
        '/nothing',
        '/nothing.html',
        '/tools/nothing',
        '/tools/risk-log/x',
      ]) {
        const answer = await page.goto(site.address + path);
        expect(answer.status(), path).toBe(404);
        await expect(
          page.getByRole('heading', { name: 'Page not found' }),
        ).toBeVisible();
        await expect(page).toHaveTitle(/^Page not found/);
      }
    }
    await page.goto(`${site.address}/about`);
    await expect(missing(page)).toBeVisible();
  });
});

test('AC-55 a part that does not load says so, and my work is saved', async ({
  page,
}) => {
  await openFirst(page, 'risk-log');
  await page.locator('[data-title]').fill('Typed before it went wrong');
  await page.route('**/assets/AboutPage-*', (route) => route.abort());
  await openAbout(page);
  await expect(page.getByText(DIDNT_LOAD, { exact: true })).toBeVisible();
  const { logs } = await readWork(page, 'risk-log');
  expect(logs[0].title).toBe('Typed before it went wrong');
  await page.unroute('**/assets/AboutPage-*');
  await page.getByRole('button', { name: 'Refresh the page' }).click();
  await expect(page.getByText(OLD)).toBeVisible();
});

test('AC-55 work that is not saved stays on the page', async ({ page }) => {
  // On a phone the way to another page goes past the list.
  test.skip(isPhone(page), 'The same rule, from the list');
  await openFirst(page, 'risk-log');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
  });
  const title = page.locator('[data-title]');
  await title.fill('Only on this page');
  await page.route('**/assets/AboutPage-*', (route) => route.abort());
  // This message moves the page down, which must not be in the middle of a press.
  await expect(alertWith(page, 'Your work could not be saved.')).toBeVisible();
  await openAbout(page);
  await expect(
    alertWith(
      page,
      "Your work could not be saved, so copy or download it first. This part didn't load.",
    ),
  ).toBeVisible();
  await expect(page.getByText('Your work is saved')).toHaveCount(0);
  await expect(title).toHaveValue('Only on this page');
  await expect(page).toHaveURL('/tools/risk-log');
  // And at the second press.
  await openAbout(page);
  await page.waitForTimeout(500);
  await expect(title).toHaveValue('Only on this page');
});

test('AC-55 a list that does not load says so too', async ({ page }) => {
  await page.route('**/assets/saved-*', (route) => route.abort());
  await page.goto(PAGE);
  await expect(page.getByText(DIDNT_LOAD, { exact: true })).toBeVisible();
});

test('AC-55 a fault in a tool is no white page', async ({ page }) => {
  for (const isFull of [false, true]) {
    await openFirst(page, 'risk-log');
    const title = page.locator('[data-title]');
    await title.fill('Before the fault');
    await page.evaluate((full) => {
      if (full) {
        Storage.prototype.setItem = () => {
          throw new DOMException('Full', 'QuotaExceededError');
        };
      }
      // Only the tool looks for its open item in this way.
      const { find } = Array.prototype;
      Array.prototype.find = function (...args) {
        if (/\.selectedId/.test(String(args[0]))) throw new Error('A fault');
        return find.apply(this, args);
      };
    }, isFull);
    await title.press('End');
    await page.keyboard.type('!');
    await expect(
      page.getByText(
        isFull ? DIDNT_LOAD : `Your work is saved. ${DIDNT_LOAD}`,
        {
          exact: true,
        },
      ),
    ).toBeVisible();
    if (isFull) continue;
    const { logs } = await readWork(page, 'risk-log');
    expect(logs[0].title).toBe('Before the fault!');
  }
});

// Tab until it has the focus, as someone without a mouse does.
async function tabTo(page, target, key = 'Tab') {
  for (let presses = 0; presses < 150; presses += 1) {
    if (await target.evaluate((own) => own === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  throw new Error('The keyboard does not get there');
}

test('AC-56 pin, open, back up, restore and undo by keyboard', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Safari needs a setting to tab to links');
  await saveWork(page, { 'risk-log': some('risk-log', 0, 1) });
  await page.goto('/your-work');
  const first = page.getByRole('main').getByRole('list').getByRole('link');
  await tabTo(page, first.first());
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/tools/risk-log');
  // Long enough to count as opened.
  await expect.poll(async () => (await readHome(page)).opened.length).toBe(1);
  if (isPhone(page)) {
    const back = page.getByRole('button', { name: 'Back to your logs' });
    await tabTo(page, back);
    await page.keyboard.press('Enter');
  } else if (page.viewportSize().width < 1100) {
    await tabTo(page, page.getByRole('button', { name: 'Your logs' }));
    await page.keyboard.press('Enter');
  }
  const menu = page.getByRole('button', { name: 'More for your logs' });
  // The sidebar is before the work, where the focus is. Going on past the end isn't
  // the same: Firefox without a window never comes back from there.
  await tabTo(page, menu, isPhone(page) ? 'Tab' : 'Shift+Tab');
  await page.keyboard.press('Enter');
  const pin = page.getByRole('button', { name: 'Pin to the home page' });
  await expect(pin).toBeVisible();
  for (let presses = 0; presses < 8; presses += 1) {
    if (await pin.evaluate((own) => own === document.activeElement)) break;
    await page.keyboard.press('ArrowDown');
  }
  await page.keyboard.press('Enter');
  await expect(toast(page, 'Pinned to the home page.')).toBeVisible();

  await page.goto('/');
  await tabTo(page, yours(page).getByRole('link').first());
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/tools/risk-log');
  await expect(page.locator('[data-title]')).toHaveValue(
    listIn(some('risk-log', 0, 1))[0].title,
  );

  await page.goto(PAGE);
  const asked = page.waitForEvent('download');
  await tabTo(page, download(page));
  await page.keyboard.press('Enter');
  const text = readFileSync(await (await asked).path(), 'utf8');
  const data = JSON.parse(text);
  listIn(data.tools['risk-log'])[0].title = 'From the other laptop';
  const chooser = page.waitForEvent('filechooser');
  await page.goto(PAGE);
  await tabTo(page, restore(page));
  await page.keyboard.press('Enter');
  await (
    await chooser
  ).setFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await tabTo(page, button(page, 'Add 1 thing'));
  await page.keyboard.press('Enter');
  await expect(page.getByText('From the other laptop')).toBeVisible();
  await tabTo(page, undo(page));
  await page.keyboard.press('Enter');
  await expect(page.getByText('From the other laptop')).toHaveCount(0);
  expect(listIn(await readWork(page, 'risk-log'))).toHaveLength(1);
});

test('AC-57 long titles never make the page scroll sideways', async ({
  page,
}) => {
  const work = Object.fromEntries(
    ['risk-log', 'kpi-cards', 'story-map', 'user-story-writer'].map((id) => {
      const data = some(id, 0, 3);
      for (const one of listIn(data)) one.title = 'W'.repeat(80);
      return [id, data];
    }),
  );
  const pins = tools.slice(0, 8).map(({ id }) => id);
  const opened = Object.entries(work).flatMap(([tool, data]) =>
    listIn(data).map(({ id }) => ({
      tool,
      item: id,
      at: '2027-03-14T10:00:00.000Z',
    })),
  );
  await saveWork(page, { ...work, home: { pins, opened } });
  const widths = isPhone(page) ? [390, 320] : [1280, 768];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ['/', PAGE]) {
      await page.goto(path);
      await expect(page.getByText('W'.repeat(80)).first()).toBeVisible();
      const over = await page.evaluate(() => {
        const { scrollWidth, clientWidth } = document.documentElement;
        return scrollWidth - clientWidth;
      });
      expect(over, `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
  await page.goto(PAGE);
  await choose(page, file({ 'kpi-cards': some('kpi-cards', 3, 5) }));
  await expect(button(page, 'Add 2 things')).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
});

test('AC-58 no page asks anything of another site', async ({
  page,
  baseURL,
}) => {
  test.skip(isPhone(page), 'The same pages');
  test.setTimeout(240_000);
  const elsewhere = [];
  page.on('request', (request) => {
    const url = request.url();
    if (/^(data|blob):/.test(url) || url.startsWith(baseURL)) return;
    elsewhere.push(url);
  });
  await saveWork(page, {
    ...everything(),
    home: { pins: ['risk-log'], opened: [] },
  });
  for (const path of ['/', PAGE, ...pathsOf(PUBLISHED)]) {
    await page.goto(path);
    // The page itself comes after the one around it.
    await expect(
      page.getByRole('main').getByRole('heading').first(),
      path,
    ).toBeAttached();
  }
  expect(elsewhere).toEqual([]);
});

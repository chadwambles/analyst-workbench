import { readFile } from 'node:fs/promises';
import { textFor } from '../scripts/variants.js';
import { isSavedWork, newRow, createItem } from '../src/lib/sheet/work.js';
import {
  expectMenu,
  expectPageEnd,
  expectTabOrder,
  goToTop,
  GREEN,
  headerStops,
  itemStops,
  readFocus,
  unfoldRows,
} from './keyboard.js';
import { expect, test } from './test.js';

// What every tool with fields and tables does the same way. Each tool's own file
// names these checks with the numbers of its spec.
//
// sheet: the tool's, from its logic.js. t: {
//   id, titleLabel, status: of an empty item, statuses: all of them
//   table: the name of the table to try things in. label: of its first column
//   heading: of that table
//   other: { part, value, label }: another column of it, and a value for it
//   good: { title, text }: a Ready item as Markdown, as the spec writes it
//   csv: { name, header, item, lines }: an item, and its lines in the file
//   addWords: on the button that adds a row, when that isn't "Add a row"
//   newLabel: the field that a new row starts in, when that isn't label
//   skill: its name. mustSay: [text]. example: { title, detail }
//   stops: the names that Tab reaches in the item of good, between its menus and the
//     agent instructions. A row has its fields and its "Delete", see unfoldRows.
//     A function gets the page.
//     absent: those that don't apply to that item. folds: a section to open first
//   unfold(page): opens the section with the main field, where a finished item has it folded
//   heading, text: of the first screen. samples: how many
//   csvName
//   cell(page): where the rows are typed, when they are no table on the page
//   main: the field that is typed in, for a tool where that is no table. The rows of a
//     test are its text then, and table and label are left out
//   more: parts that every item of a test has, for a field that only shows with them
//   readsPrivate: its agent is there to read the private text, and says so
//   startsReady: a new item has nothing missing, so no callout
//   asked: the answer to what an import asks before anything can be added
//   filled: a value for the column that a file has to have, when =1 isn't one
// }

export const isPhone = (page) => page.viewportSize().width < 700;

// On a phone, the page of an item takes the focus as it opens. A test that types sooner
// than anyone could would have it taken away.
export async function opened(page) {
  if (isPhone(page))
    await expect(page.getByRole('region', { name: 'Editor' })).toBeFocused();
}
// On a new page the site's font takes the place of another one, and a button can
// move away right when it is pressed. So this waits for the fonts first.
export async function press(page, name) {
  const button = page.getByRole('button', { name, exact: true });
  await button.waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  await button.click();
}
export const field = (page, name) =>
  page.getByRole('textbox', { name, exact: true });
export const choice = (page, name) =>
  page.getByRole('combobox', { name, exact: true });
export const alert = (page) => page.getByRole('alert');
export const status = (page) =>
  page
    .getByRole('status')
    .and(page.locator('[data-over-page]'))
    .filter({ hasNotText: 'can be added.' });
export const undo = (page) =>
  page.getByRole('button', { name: 'Undo', exact: true });
export const callout = (page) =>
  page.getByRole('region', { name: 'What is missing' });
const importPanel = (page, items) =>
  page.getByRole('region', { name: `Import ${items}` });
export const canAdd = (page) =>
  page.getByRole('list', { name: 'Can be added' }).getByRole('listitem');
export const cannotAdd = (page) =>
  page.getByRole('list', { name: 'Cannot be added' }).getByRole('listitem');
export const extraWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const AGENT_ROW = 'Like this tool? Here are the agentic instructions.';
const agentText = (page) =>
  page.getByRole('textbox', { name: 'Agent instructions' });

// Presses it, and once more in the question before the first export. There a tool can say
// what is in it.
async function pressExport(page, name) {
  await press(page, name);
  const question = page.locator('[data-tells]');
  if (await question.isVisible())
    await question.getByRole('button', { name, exact: true }).click();
}
export async function copied(page, name) {
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await pressExport(page, name);
  await expect(status(page)).toContainText('Copied.');
  // That can still be there from the copy before this one.
  const read = () => page.evaluate(() => navigator.clipboard.readText());
  await expect.poll(read).not.toBe('');
  return (await read()).replaceAll('\r\n', '\n');
}

export async function download(page, name) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    pressExport(page, name),
  ]);
  const text = await readFile(await file.path(), 'utf8');
  return { name: file.suggestedFilename(), text, path: await file.path() };
}

async function giveFile(page, button, name, mimeType, content) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, button),
  ]);
  await chooser.setFiles({ name, mimeType, buffer: Buffer.from(content) });
}
export const chooseCsv = (page, content) =>
  giveFile(page, 'Choose a CSV file', 'some.csv', 'text/csv', content);
export async function pasteText(page, text) {
  // Otherwise a browser writes what is pasted to a file of its own.
  await expect(field(page, 'Or paste text')).toHaveAttribute(
    'autocomplete',
    'off',
  );
  await field(page, 'Or paste text').fill(text);
  await press(page, 'Preview the text');
}

export function toolFor(sheet, t) {
  const { key, item, items, untitled, column } = sheet;
  const { row, rows, limit, parts } = t.main
    ? { parts: { [t.main]: sheet.fields[t.main] } }
    : {
        ...sheet.tables[t.table],
        row: sheet.tables[t.table].item,
        rows: sheet.tables[t.table].items,
      };
  const [first] = Object.keys(parts);
  // In a CSV, a field can have a shorter name than in Markdown.
  const firstColumn = parts[first].column ?? parts[first].name;
  // The column that every CSV needs, with something in it.
  const needed = sheet.required ? `,${sheet.required}` : '';
  const filled = sheet.required ? `,${t.filled ?? '=1'}` : '';
  // The same for a file that already has the column of the first part.
  const isOther = sheet.required && sheet.required !== firstColumn;
  // With a column for what kind of row it is, a text alone doesn't say where it goes.
  const [alsoNeeded, alsoFilled] = sheet.rowKind
    ? [`,${sheet.rowKind}`, `,${row}`]
    : isOther
      ? [needed, filled]
      : ['', ''];
  const path = `/tools/${t.id}`;
  const saved = `aw:${t.id}:v1`;
  const Start = `Start your first ${item}`;
  const Import = `Import ${items}`;
  const several =
    Object.keys(sheet.tables).length > 1
      ? `Add several at once, ${rows}`
      : 'Add several at once';

  // Without room beside the page the list is out of sight. What is in it counts too.
  const list = (page) =>
    page.getByRole('list', { name: `Your ${items}`, includeHidden: true });
  const entries = (page) =>
    list(page).getByRole('button', { includeHidden: true });
  const titles = (page) =>
    entries(page).locator('span:first-child').allTextContents();
  const title = (page) => field(page, t.titleLabel);
  const cell = (page, number, label = t.label) =>
    t.cell?.(page) ?? field(page, `${label}, ${row} ${number}`);
  const addRow = (page) =>
    page
      .getByRole('button', {
        name: t.addWords ?? `Add ${/^[aeiou]/.test(row) ? 'an' : 'a'} ${row}`,
        exact: true,
      })
      // The callout can have one too, above it.
      .last();
  // t.start: what to choose where there is more than one way to start.
  async function pressNew(page) {
    await press(page, `New ${item}`);
    if (t.start) await press(page, t.start);
  }
  // t.asked: the answer to what an import asks first, when it asks something.
  async function addFound(page, name) {
    await page.getByRole('button', { name, exact: true }).waitFor();
    const asked = page.getByRole('button', { name: t.asked, exact: true });
    if (t.asked && (await asked.isVisible())) await asked.click();
    await press(page, name);
  }
  const deleteRow = (page, number) => press(page, `Delete ${row} ${number}`);
  const savedText = (page) =>
    page.evaluate((name) => localStorage.getItem(name) ?? '', saved);
  const expectSaved = (page, text) =>
    expect.poll(() => savedText(page)).toContain(text);

  // The saved work, without what an import makes new.
  async function savedWork(page) {
    await page.waitForTimeout(700); // Every change is saved in half a second.
    const all = JSON.parse(await savedText(page))[key];
    return all.map((one) => {
      const names = new Map();
      for (const table of Object.keys(sheet.tables)) {
        one[table].forEach(({ id }, index) =>
          names.set(id, `${table} ${index + 1}`),
        );
      }
      return JSON.parse(
        JSON.stringify({ ...one, id: '', updatedAt: '' }),
        (_, value) => names.get(value) ?? value,
      );
    });
  }

  // The most work a tool can hold opens in a second. But the story map then has 40,000
  // choices in its dropdowns, and looking through those takes Playwright seconds at
  // each step, in Firefox on a slow computer at GitHub.
  const LONG = 60_000;

  async function showList(page) {
    // Right after a page loads, neither is there yet.
    await expect(
      list(page).or(title(page)).filter({ visible: true }).first(),
    ).toBeVisible({
      timeout: LONG,
    });
    if (isPhone(page) && (await title(page).isVisible())) {
      // Just after Tab, the page keeps that field in view, until the visitor scrolls.
      // Playwright gets to this button without a wheel or a finger.
      await page.evaluate(() => document.dispatchEvent(new Event('wheel')));
      await press(page, `Back to your ${items}`);
    } else if (!(await list(page).isVisible())) {
      // Without room for the sidebar, a button opens it.
      await press(page, `Your ${items}`);
    }
    await expect(list(page)).toBeVisible();
  }
  async function open(page, name) {
    await showList(page);
    await entries(page).filter({ hasText: name }).first().click();
    await expect(title(page)).toHaveValue(name, { timeout: LONG });
  }
  async function rename(page, name) {
    await title(page).fill(name);
    await title(page).press('Enter');
  }

  // The test data maker has a field that is called "rows" too.
  const rowsOf = (own, index) =>
    (Array.isArray(own.rows) ? own.rows : []).map((one, at) =>
      newRow(
        sheet,
        t.table,
        `i${index}-${at}`,
        typeof one === 'string' ? { [first]: one } : one,
      ),
    );
  // Items with these rows: [{ title, rows: [text or parts], ...fields }].
  // The good example can have another status that is ready too.
  const goodStatus = t.good.status ?? sheet.ready;
  const make = (all) =>
    all.map(({ title: name, ...rest }, index) => ({
      ...createItem(sheet, `i${index}`, '2027-05-20T09:00:00.000Z'),
      ...t.more,
      title: name,
      ...(t.main
        ? { [t.main]: rest.rows?.[0] ?? '' }
        : { [t.table]: rowsOf(rest, index) }),
      ...Object.fromEntries(
        Object.entries(rest).filter(
          ([part, value]) => part !== 'rows' || !Array.isArray(value),
        ),
      ),
    }));
  // Opens the tool with this work saved, at the first item.
  async function start(page, all) {
    const data = { [key]: make(all), selectedId: null };
    expect(isSavedWork(sheet, data)).toBe(true);
    await page.goto(path);
    await page.evaluate(
      ([name, text]) => localStorage.setItem(name, text),
      [saved, JSON.stringify(data)],
    );
    await page.reload();
    if (all.length > 0) await open(page, all[0].title);
  }

  async function openImport(page) {
    if ((await entries(page).count()) > 0 || (await title(page).isVisible())) {
      await showList(page);
    }
    await press(page, Import);
    await expect(importPanel(page, items)).toBeFocused();
  }
  // An empty tool with the good item in it, pasted.
  async function startGood(page) {
    await page.goto(path);
    await openImport(page);
    await pasteText(page, t.good.text);
    await expect(canAdd(page)).toContainText([goodStatus]);
    await addFound(page, `Add 1 ${item}`);
    await expect(title(page)).toHaveValue(t.good.title);
  }
  // Replaces everything with a backup of nothing.
  async function empty(page) {
    await showList(page);
    await restore(page, JSON.stringify({ [key]: [], selectedId: null }));
    await press(page, `Replace my ${items}`);
    await expect(entries(page)).toHaveCount(0);
  }
  const restore = (page, text) =>
    giveFile(page, 'Restore backup', 'b.json', 'application/json', text);
  async function openAgent(page) {
    await page.getByText(AGENT_ROW).click();
    await expect(agentText(page)).toBeVisible();
  }
  const skillFile = async () =>
    textFor(await readFile(`src/tools/${t.id}/SKILL.md`, 'utf8'), t.isLive);
  const ABC = ['One', 'Two', 'Three'];
  const THREE = `${column}${needed}\n${ABC.map((name) => `${name}${filled}\n`).join('')}`;

  const check = {
    async first(page) {
      await page.goto(path);
      await expect(
        page.getByRole('heading', { name: t.heading }),
      ).toBeVisible();
      await expect(page.getByText(t.text)).toBeVisible();
      expect(await extraWidth(page)).toBeLessThanOrEqual(0);
      await goToTop(page);
      await expectTabOrder(page, [
        ...headerStops(page),
        Start,
        `See it with sample ${items}`,
        Import,
        'Restore backup',
        AGENT_ROW,
      ]);
      await expectPageEnd(page);
      await press(page, Start);
      await expect(title(page)).toHaveValue(untitled);
      // On a phone focus lands on the editor, so its keyboard does not pop up.
      await expect(
        isPhone(page)
          ? page.getByRole('region', { name: 'Editor' })
          : title(page),
      ).toBeFocused();
      if (t.startsReady) await expect(callout(page)).toHaveCount(0);
      else await expect(callout(page)).toBeVisible();
      if (!isPhone(page)) {
        await page.keyboard.type('Typed over');
        await expect(title(page)).toHaveValue('Typed over');
        await page.keyboard.press('Escape');
        await expect(title(page)).toHaveValue(untitled);
      }
      await showList(page);
      await expect(entries(page)).toHaveText([`${untitled}${t.status}`]);
      await expect(entries(page)).toHaveAttribute('aria-current', 'true');
    },

    async newOnTop(page) {
      await start(page, [{ title: 'Mine' }]);
      await showList(page);
      await pressNew(page);
      await expect(title(page)).toHaveValue(untitled);
      await showList(page);
      expect(await titles(page)).toEqual([untitled, 'Mine']);
    },

    async deleteItem(page) {
      const all = ['Top', 'Middle', 'Bottom'].map((name) => ({
        title: name,
        rows: [`${name} one`, `${name} two`],
      }));
      await start(page, all);
      await open(page, 'Middle');
      await rename(page, 'Changed');
      const before = await savedWork(page);
      await press(page, `Delete ${item}`);
      await expect(status(page)).toContainText('Deleted.');
      if (isPhone(page)) await expect(list(page)).toBeVisible();
      else await showList(page);
      expect(await titles(page)).toEqual(['Top', 'Bottom']);
      await undo(page).click();
      await expect(title(page)).toHaveValue('Changed');
      await showList(page);
      expect(await titles(page)).toEqual(['Top', 'Changed', 'Bottom']);
      expect(await savedWork(page)).toEqual(before);
    },

    async duplicate(page) {
      await startGood(page);
      const [before] = await savedWork(page);
      await press(page, `Duplicate ${item}`);
      await expect(title(page)).toHaveValue(`Copy of ${t.good.title}`);
      await expect.poll(async () => (await savedWork(page)).length).toBe(2);
      const [copy, own] = await savedWork(page);
      expect(own).toEqual(before);
      expect(copy).toEqual({ ...before, title: `Copy of ${before.title}` });
      await t.unfold?.(page);
      await cell(page, 1).fill('Changed');
      await cell(page, 1).press('Tab');
      await expectSaved(page, 'Changed');
      expect((await savedWork(page))[1]).toEqual(before);
    },

    async title(page) {
      await start(page, [{ title: 'Mine' }]);
      await title(page).fill('x'.repeat(80));
      await title(page).press('End');
      await title(page).pressSequentially('y');
      await expect(title(page)).toHaveValue('x'.repeat(80));
      await rename(page, '   ');
      await expect(title(page)).toHaveValue(untitled);
    },

    async addRow(page) {
      await start(page, [{ title: 'Mine', rows: ['One'] }]);
      await addRow(page).click();
      await expect(cell(page, 2)).toBeFocused();
      await page.keyboard.type('Two');
      await page.keyboard.press('Tab');
      await expectSaved(page, 'Two');
      const [{ [t.table]: own }] = await savedWork(page);
      expect(own.map((one) => one[first])).toEqual(['One', 'Two']);
    },

    async deleteRow(page) {
      const other = { [t.other.part]: t.other.value };
      await start(page, [
        { title: 'Mine', rows: ['One', { [first]: 'Two', ...other }, 'Three'] },
      ]);
      await rename(page, 'Same');
      const before = await savedWork(page);
      await deleteRow(page, 2);
      await expect(cell(page, 2)).toHaveValue('Three');
      await expect(cell(page, 3)).toHaveCount(0);
      await undo(page).click();
      await expect(cell(page, 2)).toHaveValue('Two');
      await expect(cell(page, 2)).toBeFocused();
      expect(await savedWork(page)).toEqual(before);
    },

    async addSeveral(page) {
      await start(page, [{ title: 'Mine', rows: ['One'] }]);
      const names = Object.values(parts).length;
      const cells = (text) => [text, ...Array(names - 1).fill('')].join('\t');
      await press(page, several);
      await page
        .locator('[data-paste]')
        .fill(`${cells('Two')}\n${cells('Three')}\n`);
      await press(page, `Add these ${rows}`);
      await expect(status(page)).toContainText(`Added 2 ${rows}.`);
      await expect(cell(page, 2)).toHaveValue('Two');
      await expect(cell(page, 3)).toHaveValue('Three');
      await undo(page).click();
      await expect(cell(page, 2)).toHaveCount(0);
      await expect(cell(page, 1)).toHaveValue('One');
    },

    async badSeveral(page) {
      await start(page, [{ title: 'Mine' }]);
      await press(page, several);
      const long = 'x'.repeat(parts[first].limit + 1);
      const box = page.locator('[data-paste]');
      await box.fill(`Good\n${long}`);
      await press(page, `Add these ${rows}`);
      await expect(alert(page)).toContainText('Line 2: ');
      await expect(alert(page)).toContainText('Nothing was added.');
      await expect(cell(page, 1)).toHaveCount(0);
      await expect(box).toHaveValue(`Good\n${long}`);
      await press(page, 'Cancel');
      await expect(box).toHaveCount(0);
    },

    async full(page) {
      test.setTimeout(4 * LONG);
      const slowly = expect.configure({ timeout: LONG });
      const many = Array.from({ length: limit }, (_, i) => `Row ${i + 1}`);
      await start(page, [{ title: 'Mine', rows: many }]);
      const words = page.getByText(
        `This is full. The limit is ${limit} ${rows}.`,
      );
      await slowly(words).toBeVisible();
      await slowly(addRow(page)).toBeDisabled();
      await deleteRow(page, 1);
      await slowly(addRow(page)).toBeEnabled();
      await slowly(words).toHaveCount(0);
    },

    async refresh(page) {
      await start(page, [
        { title: 'First' },
        { title: 'Second', rows: ['One'] },
      ]);
      await open(page, 'Second');
      await t.unfold?.(page);
      await cell(page, 1).fill('Changed');
      await cell(page, 1).press('Tab');
      await page.waitForTimeout(1000);
      await page.reload();
      await expect(title(page)).toHaveValue('Second');
      await t.unfold?.(page);
      await expect(cell(page, 1)).toHaveValue('Changed');
      await expect(alert(page)).toHaveCount(0);
    },

    async failedSave(page) {
      await start(page, [{ title: 'Mine' }]);
      await page.evaluate(() => {
        const { setItem } = Storage.prototype;
        window.repair = () => {
          Storage.prototype.setItem = setItem;
        };
        Storage.prototype.setItem = () => {
          throw new DOMException('Refused', 'SecurityError');
        };
      });
      await rename(page, 'Kept on screen');
      await expect(alert(page)).toContainText('Your work could not be saved.');
      await expect(title(page)).toHaveValue('Kept on screen');
      // In one go, because the tool also tries again by itself.
      await page
        .getByRole('button', { name: 'Try again', exact: true })
        .evaluate((button) => {
          window.repair();
          button.click();
        });
      await expect(alert(page)).toHaveCount(0);
      await expectSaved(page, 'Kept on screen');
    },

    async twoTabs(page) {
      await start(page, [{ title: 'Mine' }]);
      const other = await page.context().newPage();
      await other.goto(path);
      if (isPhone(other)) await entries(other).click();
      await rename(other, 'Second tab');
      await expectSaved(other, 'Second tab');
      await expect(alert(page)).toHaveText(
        `Your ${items} were changed in another tab.`,
      );
      await rename(page, 'Not saved');
      await page.waitForTimeout(600);
      expect(await savedText(page)).toContain('Second tab');
      await press(page, `Load the newer ${items}`);
      await expect(title(page)).toHaveValue('Second tab');
      await rename(page, 'Third');
      await expectSaved(page, 'Third');
      await press(other, 'Keep what is here');
      await expectSaved(other, 'Second tab');
    },

    async damaged(page) {
      const bad = `{"${key}":[{"id":"a"}],"selectedId":null}`;
      await page.goto(path);
      await page.evaluate(
        ([name, text]) => localStorage.setItem(name, text),
        [saved, bad],
      );
      await page.reload();
      await expect(alert(page)).toHaveText(
        `Your saved ${items} could not be read. They have not been changed.`,
      );
      await press(page, Start);
      await rename(page, 'Someone new');
      await page.waitForTimeout(600);
      expect(await savedText(page)).toBe(bad);
      expect((await download(page, 'Download the saved file')).text).toBe(bad);
      await press(page, 'Start again');
      await expectSaved(page, 'Someone new');
    },

    async markdown(page) {
      await page
        .context()
        .grantPermissions(['clipboard-read', 'clipboard-write']);
      await startGood(page);
      expect(await copied(page, 'Copy as Markdown')).toBe(t.good.text);
      await expect(callout(page)).toHaveCount(0);
    },

    async csv(page) {
      await start(page, [{ title: 'Nothing in it' }, ...t.csv.items]);
      const { name, text } = await download(page, 'Download CSV');
      expect(name).toBe(t.csv.name);
      expect(text.split('\r\n')).toEqual([
        `\uFEFF${t.csv.header}`,
        ...t.csv.lines,
        '',
      ]);
    },

    async csvCell(page) {
      await start(page, [{ title: 'Mine', rows: ['=1+1, "all"'] }]);
      const { text } = await download(page, 'Download CSV');
      expect(text).toContain(`"'=1+1, ""all"""`);
    },

    async restore(page) {
      await startGood(page);
      const before = await savedWork(page);
      await showList(page);
      const backup = await download(page, 'Download backup');
      expect(backup.name).toMatch(
        new RegExp(
          `^${items.replaceAll(' ', '-')}-backup-\\d{4}-\\d\\d-\\d\\d\\.json$`,
        ),
      );
      await open(page, t.good.title);
      await rename(page, 'Changed');
      await showList(page);
      await pressNew(page);
      await rename(page, 'Newer');
      await showList(page);
      await restore(page, backup.text);
      await expect(alert(page)).toHaveText(
        `Replace your 2 ${items} with the one in this backup?`,
      );
      await press(page, 'Cancel');
      await expect(alert(page)).toHaveCount(0);
      expect(await titles(page)).toEqual(['Newer', 'Changed']);
      await restore(page, backup.text);
      await press(page, `Replace my ${items}`);
      await expect(status(page)).toContainText('Backup restored.');
      await expect.poll(() => titles(page)).toEqual([t.good.title]);
      expect(await savedWork(page)).toEqual(before);
    },

    async badBackup(page) {
      await start(page, [{ title: 'Mine' }]);
      await showList(page);
      const other = await readFile('src/tools/process-map/sample.json', 'utf8');
      for (const text of ['no backup', `{"${key}":[{"id":1}]}`, other]) {
        await restore(page, text);
        await expect(alert(page)).toHaveText(
          'That file could not be read as a backup. Nothing has changed.',
        );
        expect(await titles(page)).toEqual(['Mine']);
        await press(page, 'Close');
        await expect(alert(page)).toHaveCount(0);
      }
    },

    async csvBack(page) {
      await startGood(page);
      await press(page, `Duplicate ${item}`);
      await rename(page, t.good.title);
      await t.unfold?.(page);
      await cell(page, 1).fill('=SUM(A1), "all"; of them');
      await cell(page, 1).press('Tab');
      const before = await savedWork(page);
      const { text } = await download(page, 'Download CSV');
      await empty(page);
      await openImport(page);
      await chooseCsv(page, text);
      await addFound(page, `Add 2 ${items}`);
      await expectSaved(page, 'SUM(A1)');
      expect(await savedWork(page)).toEqual(before);
    },

    async markdownBack(page) {
      await page
        .context()
        .grantPermissions(['clipboard-read', 'clipboard-write']);
      await startGood(page);
      await t.unfold?.(page);
      await cell(page, 1).fill('- **Bold:** #1 `code` | x');
      await cell(page, 1).press('Tab');
      const before = await savedWork(page);
      const text = await copied(page, 'Copy as Markdown');
      await empty(page);
      await openImport(page);
      await pasteText(page, `Here you go:\n\n\`\`\`\n${text}\`\`\`\n`);
      await expect(canAdd(page)).toHaveCount(1);
      await addFound(page, `Add 1 ${item}`);
      await expectSaved(page, 'Bold');
      expect(await savedWork(page)).toEqual(before);
    },

    async importAdds(page) {
      await start(page, [
        { title: 'Mine', rows: ['One'] },
        { title: 'Mine too', rows: ['Two'] },
      ]);
      await rename(page, 'Changed');
      const before = await savedWork(page);
      await openImport(page);
      await chooseCsv(page, THREE);
      await expect(canAdd(page)).toHaveCount(3);
      await addFound(page, `Add 3 ${items}`);
      await expect(status(page)).toContainText(`Added 3 ${items}.`);
      await expect(title(page)).toHaveValue('One');
      await expectSaved(page, 'Three');
      expect((await savedWork(page)).slice(0, 2)).toEqual(before);
      await showList(page);
      expect(await titles(page)).toEqual(['Changed', 'Mine too', ...ABC]);
      await undo(page).click();
      await expect.poll(() => titles(page)).toEqual(['Changed', 'Mine too']);
      expect(await savedWork(page)).toEqual(before);
    },

    async cancelImport(page) {
      await start(page, [{ title: 'Mine' }]);
      await openImport(page);
      await chooseCsv(page, THREE);
      await expect(canAdd(page)).toHaveCount(3);
      await press(page, 'Cancel');
      await expect(importPanel(page, items)).toHaveCount(0);
      await showList(page);
      expect(await titles(page)).toEqual(['Mine']);
      expect(await savedText(page)).not.toContain('Three');
    },

    async wrongFile(page) {
      await start(page, [{ title: 'Mine' }]);
      await openImport(page);
      await chooseCsv(page, 'thing,sort\nOne,count\n');
      await expect(alert(page)).toHaveText(
        `The file has no "${sheet.required ?? column}" column. Nothing was added.`,
      );
      await chooseCsv(page, `${column}${needed}\n`);
      await expect(alert(page)).toHaveText(
        `There are no ${items} in the file. Nothing was added.`,
      );
      await chooseCsv(page, 'x'.repeat(1024 * 1024 + 1));
      await expect(alert(page)).toContainText('over the limit of 1 MB');
      await pasteText(page, 'just a note');
      await expect(alert(page)).toContainText(`No ${items} were found.`);
      expect(await savedText(page)).not.toContain('One');
    },

    async oneBad(page) {
      await page.goto(path);
      await openImport(page);
      const long = 'x'.repeat(81);
      await chooseCsv(
        page,
        `${column}${needed}\nGood${filled}\n${long}${filled}\n`,
      );
      await expect(canAdd(page)).toHaveText([/^Good/]);
      await expect(cannotAdd(page)).toHaveText([
        `${long}The title is 81 characters. The limit is 80.`,
      ]);
      await expect(
        page.getByRole('button', { name: `Add 1 ${item}`, exact: true }),
      ).toBeVisible();
    },

    async excelFile(page) {
      await page.goto(path);
      await openImport(page);
      const semi = (words) => words.replace(',', ';');
      const text = `${firstColumn};${column.toUpperCase()}${semi(alsoNeeded)}\r\n"Café\ntwo";Sales${semi(alsoFilled)}\r\n`;
      await chooseCsv(page, Buffer.from(text, 'latin1'));
      await addFound(page, `Add 1 ${item}`);
      await expect(title(page)).toHaveValue('Sales');
      await expect(cell(page, 1)).toHaveValue(
        parts[first].isCode ? 'Café\ntwo' : 'Café two',
      );
    },

    async strayText(page) {
      await page.goto(path);
      await openImport(page);
      const name = firstColumn;
      await chooseCsv(
        page,
        `${column}${alsoNeeded},${name}\nOne${alsoFilled},a, b\nTwo${alsoFilled},c\n`,
      );
      await expect(cannotAdd(page)).toHaveText([
        'OneRow 2 has text after its last column. Put quotes around a text with a comma in it.',
      ]);
      await press(page, 'Choose something else');
      await chooseCsv(
        page,
        `${column}${alsoNeeded},,${name},color\nOne${alsoFilled},lost,a,red\n`,
      );
      const panel = importPanel(page, items);
      await expect(panel).toContainText(
        'There is text under a column with no heading. It will not be imported.',
      );
      await expect(panel).toContainText('This column was not used: color.');
    },

    async strayNote(page) {
      await page.goto(path);
      await openImport(page);
      await pasteText(page, `${t.good.text}\nAsk them on Monday.\n`);
      await expect(cannotAdd(page)).toHaveText([
        `${t.good.title}This is not part of ${/^(?!use\b)[aeiou]/.test(item) ? 'an' : 'a'} ${item}: "Ask them on Monday."`,
      ]);
      await expect(canAdd(page)).toHaveCount(0);
    },

    async undoGone(page) {
      await start(page, [{ title: 'Mine' }]);
      const importThree = async () => {
        await openImport(page);
        await chooseCsv(page, THREE);
        await addFound(page, `Add 3 ${items}`);
        await expect(undo(page)).toBeVisible();
      };
      for (const change of [
        () => title(page).fill('typed'),
        () => (t.main ? cell(page).fill('typed') : addRow(page).click()),
      ]) {
        await importThree();
        await change();
        await expect(undo(page)).toHaveCount(0);
      }
      // Changing one that was there before leaves it.
      await importThree();
      await open(page, 'Mine');
      await rename(page, 'Still here');
      await undo(page).click();
      await expect(entries(page)).toHaveCount(7);
      await expectSaved(page, 'Still here');
    },

    async copySkill(page) {
      await page
        .context()
        .grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.goto(path);
      await openAgent(page);
      const words = await copied(page, 'Copy instructions');
      const { name, text } = await download(page, 'Download skill');
      expect(name).toBe(`${t.skill}.zip`);
      const file = await skillFile();
      expect(text).toContain(file);
      const [, settings, rest] = file.match(/^(---\n.*?\n---\n\n)(.*)$/s);
      expect(settings).toContain(`name: ${t.skill}`);
      expect(words).toBe(rest);
      await expect(agentText(page)).toHaveValue(rest);
    },

    async noWorkInSkill(page) {
      await page
        .context()
        .grantPermissions(['clipboard-read', 'clipboard-write']);
      await start(page, [{ title: 'My quokka', rows: ['quokka words'] }]);
      await openAgent(page);
      const words = await copied(page, 'Copy instructions');
      const { text } = await download(page, 'Download skill');
      expect(words.length).toBeGreaterThan(500);
      expect(words + text).not.toContain('quokka');
    },

    async skillExample(page) {
      await page.goto(path);
      await openAgent(page);
      const words = await agentText(page).inputValue();
      await press(page, Import);
      await pasteText(page, words);
      await expect(canAdd(page)).toHaveText([
        `${t.example.title}${t.example.detail} ${goodStatus}`,
      ]);
      await expect(cannotAdd(page)).toHaveCount(0);
      await addFound(page, `Add 1 ${item}`);
      await expect(title(page)).toHaveValue(t.example.title);
      await expect(callout(page)).toHaveCount(0);
    },

    async skillRules(page) {
      await page.goto(path);
      await openAgent(page);
      const words = await agentText(page).inputValue();
      const all = [
        ...t.mustSay,
        ...(t.readsPrivate
          ? []
          : ['Ask me to take out names and private details first']),
      ];
      for (const rule of all) expect(words).toContain(rule);
    },

    async blockedCopy(page) {
      await page.goto(path);
      await openAgent(page);
      await page.evaluate(() => {
        navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
      });
      await press(page, 'Copy instructions');
      await expect(alert(page)).toContainText('Your browser blocked copying.');
      await expect(agentText(page)).toBeFocused();
      const isAllSelected = await agentText(page).evaluate(
        (box) =>
          box.selectionStart === 0 && box.selectionEnd === box.value.length,
      );
      expect(isAllSelected).toBe(true);
    },

    async zip(page) {
      await page.goto(path);
      await openAgent(page);
      const bytes = await readFile(
        (await download(page, 'Download skill')).path,
      );
      // The list of files at the end of the zip.
      const end = bytes.length - 22;
      expect(bytes.readUInt32LE(end)).toBe(0x06054b50);
      expect(bytes.readUInt16LE(end + 10)).toBe(1);
      const entry = bytes.readUInt32LE(end + 16);
      expect(bytes.toString('utf8', entry + 46, end)).toBe(
        `${t.skill}/SKILL.md`,
      );
      expect(bytes.toString('utf8')).toMatch(
        /\nname: [a-z0-9-]{1,64}\r?\ndescription: .{1,200}\r?\n---/,
      );
    },

    async tabOrder(page) {
      await startGood(page);
      // On a new visit, nothing covers the page.
      await page.waitForTimeout(700);
      await page.reload();
      await expect(title(page)).toBeVisible();
      await goToTop(page);
      const { absent = [], folds = [] } = t;
      for (const name of absent) {
        await expect(page.getByLabel(name, { exact: true })).toHaveCount(0);
      }
      for (const name of folds) await press(page, name);
      await t.unfold?.(page);
      const stops = await unfoldRows(
        page,
        (typeof t.stops === 'function' ? t.stops(page) : t.stops).filter(
          (name) => !absent.includes(name),
        ),
      );
      await goToTop(page);
      await expectTabOrder(page, [
        ...itemStops(page, item, items, [`${t.good.title}${goodStatus}`]),
        t.titleLabel,
        'Export',
        `More for this ${item}`,
        ...stops,
        AGENT_ROW,
        'Read the guide',
      ]);
      await expectPageEnd(page);
      await page.getByText(AGENT_ROW).focus();
      await page.keyboard.press('Enter');
      for (const name of [
        'Copy instructions',
        'Download skill',
        'How to add a skill',
        'Agent instructions',
      ]) {
        await page.keyboard.press('Tab');
        expect(await readFocus(page)).toMatchObject({ name, ring: GREEN });
      }
      await expectMenu(page, 'Export', [
        'Copy as Markdown',
        ...(t.exports ?? []),
        'Download CSV',
      ]);
      await expectMenu(page, `More for this ${item}`, [
        `Duplicate ${item}`,
        `Delete ${item}`,
      ]);
      await showList(page);
      await expectMenu(page, `More for your ${items}`, [
        Import,
        'Download backup',
        'Restore backup',
      ]);
    },

    async keyboard(page) {
      await page
        .context()
        .grantPermissions(['clipboard-read', 'clipboard-write']);
      const { keyboard } = page;
      const made = cell(page, 1, t.newLabel);
      await page.goto(path);
      const go = async (name) => {
        await page.getByRole('button', { name, exact: true }).focus();
        await keyboard.press('Enter');
      };
      await go(Start);
      await opened(page);
      await title(page).focus();
      await keyboard.press('ControlOrMeta+a');
      await keyboard.type('Typed');
      if (t.main) await cell(page).focus();
      else {
        await addRow(page).focus();
        await keyboard.press('Enter');
      }
      await expect(made).toBeFocused();
      await keyboard.type('First');
      await keyboard.press('Tab');
      await go('Copy as Markdown');
      await expect(status(page)).toContainText('Copied.');
      if (!t.main) {
        await go(`Delete ${row} 1`);
        await expect(made).toHaveCount(0);
        await page.waitForTimeout(200); // Nobody presses the next key sooner.
        await keyboard.press('ControlOrMeta+z');
        await expect(made).toHaveValue('First');
      }
      await go(`Delete ${item}`);
      await expect(page.getByRole('button', { name: Start })).toBeVisible();
      await page.waitForTimeout(200);
      await keyboard.press('Tab');
      await expect(undo(page)).toBeFocused();
      await keyboard.press('Enter');
      await expect(title(page)).toHaveValue('Typed');
      await expect(made).toHaveValue('First');
    },

    async narrow(page) {
      const longest = (shapes) =>
        Object.fromEntries(
          Object.entries(shapes)
            .filter(([, shape]) => shape.limit)
            .map(([part, shape]) => [part, 'x'.repeat(shape.limit)]),
        );
      const all = Object.entries(sheet.tables).map(([name, table]) => [
        name,
        [0, 1].map((at) =>
          newRow(sheet, name, `${name}${at}`, {
            // A choice that can't be left empty.
            ...Object.fromEntries(
              Object.entries(table.parts)
                .filter(([, shape]) => shape.isNeeded && shape.choices)
                .map(([part, shape]) => [part, Object.keys(shape.choices)[0]]),
            ),
            ...longest(table.parts),
            ...t.longest?.[name],
          }),
        ),
      ]);
      await start(page, [
        {
          title: 'x'.repeat(80),
          ...longest(sheet.fields),
          ...Object.fromEntries(all),
        },
      ]);
      await t.unfold?.(page);
      await expect(cell(page, 1)).toBeVisible();
      expect(await extraWidth(page)).toBeLessThanOrEqual(0);
      await showList(page);
      expect(await extraWidth(page)).toBeLessThanOrEqual(0);
    },

    async samples(page) {
      await page.goto(path);
      await page
        .getByRole('link', { name: `See it with sample ${items}` })
        .click();
      await expect(page).toHaveURL(`${path}/sample`);
      await expect(
        page.getByText(`These are sample ${items}. Change anything you like.`),
      ).toBeVisible();
      await expect(entries(page)).toHaveCount(t.samples);
      const words = await entries(page)
        .locator('span:last-child')
        .allTextContents();
      expect([...new Set(words)].sort()).toEqual([...t.statuses].sort());
      expect(await extraWidth(page)).toBeLessThanOrEqual(0);
    },

    async ownApart(page) {
      await start(page, [{ title: 'My own', rows: ['mine'] }]);
      await expectSaved(page, '"selectedId":"i0"');
      const mine = await savedText(page);
      await page.goto(`${path}/sample`);
      await entries(page).first().click();
      await rename(page, 'Changed sample');
      await press(page, `Delete ${item}`);
      await expect(entries(page)).toHaveCount(t.samples - 1);
      expect(await savedText(page)).toBe(mine);
      await page.getByRole('link', { name: `Go to your own ${items}` }).click();
      await expect(page).toHaveURL(path);
      await expect.poll(() => titles(page)).toEqual(['My own']);
      expect(await savedText(page)).toBe(mine);
    },
  };

  return {
    check,
    path,
    list,
    entries,
    titles,
    title,
    cell,
    addRow,
    savedText,
    savedWork,
    expectSaved,
    showList,
    open,
    rename,
    start,
    startGood,
    openImport,
    openAgent,
    restore,
    empty,
  };
}

import { readFileSync } from 'node:fs';
import { crc32, deflateRawSync } from 'node:zlib';
import { sheet, STATUS } from '../src/tools/workbook-checker/logic.js';
import { expectOpen, LIVE } from './live.js';
import {
  callout,
  choice,
  chooseCsv,
  copied,
  download,
  extraWidth,
  field,
  isPhone,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/workbook-checker.md has a test here or in the tool's own folder.
// What works the same in every tool of this kind is checked by sheet.js. The files in
// e2e/files were saved by a real Excel.

const GOOD = readFileSync('src/tools/workbook-checker/SKILL.md', 'utf8').match(
  /```\w*\n(## [\s\S]*?\n)```/,
)[1];
const finding = (kind, name, place, parts = {}) => ({
  id: `${kind}-${name}-${place}`,
  kind,
  sheet: name,
  place,
  count: place ? '1' : '',
  detail: '',
  value: '',
  answer: '',
  why: '',
  gone: '',
  print: '',
  ...parts,
});
const HIDDEN = finding('sheet', 'Old', '', { detail: 'Hidden' });

const tool = toolFor(sheet, {
  id: 'workbook-checker',
  titleLabel: 'Name of the workbook',
  status: STATUS.open,
  statuses: Object.values(STATUS),
  main: 'file',
  more: { findings: [{ ...HIDDEN, answer: 'fine' }] },
  filled: 'A hidden sheet',
  longest: { findings: { answer: 'fine' } },
  cell: (page) => page.getByRole('textbox', { name: /^Why is it fine\?/ }),
  // Opens the one that is fine, which has a reason.
  async unfold(page) {
    const why = page.getByRole('textbox', { name: /^Why is it fine\?/ });
    const line = page.locator('[data-line]').filter({ hasText: 'Fine' });
    await expect(line.first()).toBeVisible();
    if (!(await why.isVisible())) await line.first().click();
  },
  good: { title: 'Budget 2027', text: GOOD },
  csv: {
    name: 'workbooks.csv',
    header:
      "name,file,checked,sheets,formulas,macros,finding,sheet,cell,cells,detail,value,answer,why it's fine,gone,missing,workbook number",
    items: [
      {
        title: 'Budget, all',
        file: 'Budget.xlsx',
        checked: '2027-03-04',
        sheetCount: '4',
        formulaCount: '1240',
        macros: 'no',
        findings: [
          finding('typed', 'Prices', 'D14', {
            detail: '=B14*C14',
            answer: 'fix',
          }),
          finding('fixed', 'Prices', 'D2 to D9', {
            count: '8',
            detail: '1.07 in =C2*1.07',
            answer: 'fine',
            why: '=Fine, "all"',
          }),
        ],
      },
      { title: 'Plan', file: 'Plan.xlsx', macros: 'yes', findings: [] },
    ],
    lines: [
      "Nothing in it,,,,,,A hidden sheet,Old,,,Hidden,,Fine,,,Say why it's fine,1",
      `"Budget, all",Budget.xlsx,'2027-03-04,4,1240,No,A number typed over a formula,Prices,D14,1,'=B14*C14,,Has to be fixed,,,Ask for a fix,2`,
      `"Budget, all",Budget.xlsx,'2027-03-04,4,1240,No,A fixed number in a formula,Prices,D2 to D9,8,'1.07 in =C2*1.07,,Fine,"'=Fine, ""all""",,Ask for a fix,2`,
      'Plan,Plan.xlsx,,,,Yes,,,,,,,,,,,3',
    ],
  },
  skill: 'check-workbook',
  mustSay: [
    'Look for the same 12 things every time. Give the sheet and the cell for each one.',
    'Never change the file, and never run its macros',
    'Leave values of cells out, unless I ask for them',
    'Never say that a workbook is correct',
  ],
  example: { title: 'Budget 2027', detail: '3 findings.' },
  // In one column "What is kept" starts folded.
  stops: (page) => [
    'The file',
    'Open a newer version',
    'What is kept',
    ...(page.viewportSize().width > 900
      ? ['Keep the values of cells too']
      : []),
    'What was found',
    'Copy what was found',
    'Prices, D14 Fine',
    'Copy, Going by the cells around it, it should be, Prices, D14',
    'Copy the cell Prices!D14',
    "It's fine, Prices, D14: a number was typed over a formula",
    'Has to be fixed, Prices, D14: a number was typed over a formula',
    'Why is it fine? Prices, D14',
    'Totals, C5 100 Fine',
    'Old Very hidden Fine',
  ],
  heading: 'What is hiding in this workbook?',
  text: 'Open an Excel file. The tool looks for a number typed over a formula, a total that misses a row, hidden sheets, links to other files and eight more things. The file stays on this device, is never changed, and nothing in it is run.',
  samples: 10,
});
const { check } = tool;

test.beforeEach(({ page }) =>
  page.context().grantPermissions(['clipboard-read', 'clipboard-write']),
);

const part = (page, name) => page.getByRole('region', { name, exact: true });
const file = (page) => part(page, 'The file');
const found = (page) => part(page, 'What was found');
const open = (page) => page.locator('[data-finding]');
const line = (page, words) =>
  page.locator('[data-line]').filter({ hasText: words }).first();
const go = (page) => callout(page).getByRole('button');
const answer = (page, name) =>
  open(page).getByRole('button', { name: new RegExp(`^${name}`) });
const why = (page) => open(page).getByRole('textbox');
const input = (page) => file(page).locator('input[type=file]');
const NEW = 'Start your first workbook';
const EXCEL =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

async function start(page) {
  await page.goto('/tools/workbook-checker');
  await press(page, NEW);
  await field(page, 'Name of the workbook').fill('Mine');
  await field(page, 'Name of the workbook').press('Tab');
}
const openExcel = (page, name) =>
  input(page).setInputFiles(`e2e/files/${name}`);
const openBytes = (page, bytes, name = 'Test.xlsx') =>
  input(page).setInputFiles({
    name,
    mimeType: EXCEL,
    buffer: Buffer.from(bytes),
  });
async function budget(page) {
  await start(page);
  await openExcel(page, 'Budget 2027.xlsx');
  await expect(file(page)).toContainText('Budget 2027.xlsx, 4 sheets');
}
const saved = async (page) => {
  await page.waitForTimeout(700); // Every change is saved in half a second.
  return page.evaluate(() => localStorage.getItem('aw:workbook-checker:v1'));
};
const lines = (page) =>
  page.locator('[data-line]').evaluateAll((all) =>
    all.map((one) =>
      [...one.querySelectorAll('span')]
        .filter((own) => own.children.length === 0 || own.firstChild.data)
        .map((own) => own.firstChild.data.trim())
        .join('|'),
    ),
  );
async function expectStatus(page, words) {
  await tool.showList(page);
  await expect(tool.entries(page).filter({ hasText: 'Mine' })).toHaveText([
    `Mine${words}`,
  ]);
  await tool.open(page, 'Mine');
}
// Work that is there before the page opens.
const mine = (page, findings, parts = {}) =>
  tool.start(page, [{ title: 'Mine', file: 'Mine.xlsx', findings, ...parts }]);

test('AC-1: the first workbook is made, open, and ready for its title', ({
  page,
}) => check.first(page));
test('AC-2: a new workbook goes to the top', ({ page }) =>
  check.newOnTop(page));
test('AC-3: a deleted workbook comes back in its place', ({ page }) =>
  check.deleteItem(page));
test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));
test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6, AC-13, AC-14, AC-15, AC-18: a file of a real Excel is read, with what is wrong in it', async ({
  page,
}) => {
  await budget(page);
  await expect(file(page)).toContainText('4 sheets and 40 formulas');
  await expect
    .poll(() => lines(page))
    .toEqual([
      'Prices, D14',
      'Prices, D30',
      'Prices, D31|without row 30',
      'Regions, D2|#N/A',
      'Regions, F2|#SPILL!',
      'Regions, B4 to B6|3 cells',
      'Totals 2027, C2 to C9|1.07',
      'Totals 2027, E2|Prices 2026.xlsx',
      'Old|Very hidden',
      'Regions, row 8',
      'Totals 2027, F2|TODAY',
    ]);
  await expect(open(page)).toContainText('A number was typed over a formula.');
  await expect(open(page).locator('pre')).toHaveText('=B14*C14');
  await expect(open(page)).toContainText('press Ctrl+G and type Prices!D14.');
  await line(page, 'Old').click();
  await expect(open(page)).toContainText('set Visible to xlSheetVisible');
  await line(page, 'Totals 2027, C2').click();
  await expect(open(page)).toContainText("type 'Totals 2027'!C2:C9.");
  expect(await copied(page, "Copy the cell 'Totals 2027'!C2")).toBe(
    "'Totals 2027'!C2",
  );
});

test('a workbook without a name gets the name of its file', async ({
  page,
}) => {
  await page.goto('/tools/workbook-checker');
  await press(page, NEW);
  await openExcel(page, 'Garden.xlsx');
  await expect(field(page, 'Name of the workbook')).toHaveValue('Garden');
});

test('AC-19: without findings, the page never says that it is right', async ({
  page,
}) => {
  await start(page);
  await openExcel(page, 'Garden.xlsx');
  await expect(found(page)).toContainText(
    "The tool found none of its 12 things. That doesn't mean that the numbers are right.",
  );
  await press(page, 'The 12 things it looks for');
  await expect(found(page).getByRole('listitem')).toHaveCount(12);
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, STATUS.ready);
});

const OLD_SIGNS = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const wide = (text) => [...text].flatMap((own) => [own.charCodeAt(0), 0]);
const PROBLEMS = [
  ['Notes.docx', Buffer.from('Hello'), 'This is not an Excel file.'],
  [
    'orders.csv',
    Buffer.from('a,b\n1,2'),
    'This is not an Excel file. The CSV inspector reads that.',
  ],
  [
    'Old.xls',
    [...OLD_SIGNS, ...wide('Workbook')],
    'This is an old Excel file. Open it in Excel, choose Save As, Excel Workbook (.xlsx), and open that one.',
  ],
  [
    'Secret.xlsx',
    [...OLD_SIGNS, ...wide('EncryptedPackage')],
    'This file has a password.',
  ],
  ['Broken.xlsx', [0x50, 0x4b, 3, 4, 1, 2, 3], "This file can't be read."],
  [
    'Large.xlsx',
    Buffer.alloc(10 * 1024 * 1024 + 1),
    'This file is over 10 MB.',
  ],
];
for (const [name, bytes, words] of PROBLEMS)
  test(`AC-7: ${name} says what is wrong, and changes nothing`, async ({
    page,
  }) => {
    await start(page);
    const before = await saved(page);
    await openBytes(page, bytes, name);
    await expect(file(page).getByRole('alert')).toContainText(words);
    await expect(file(page)).toContainText('No file yet.');
    expect(await saved(page)).toBe(before);
    // The next one goes well, and the message is gone.
    await openExcel(page, 'Garden.xlsx');
    await expect(file(page)).toContainText('Garden.xlsx, 1 sheet');
    await expect(file(page).getByRole('alert')).toHaveCount(0);
  });

// A zip with packed parts, as Excel makes them. said: the size that the list gives, when
// it isn't the real one.
function packed(parts, said) {
  const all = [];
  const list = [];
  let at = 0;
  for (const [path, content] of Object.entries(parts)) {
    const text = Buffer.from(content);
    const own = deflateRawSync(text);
    const name = Buffer.from(path);
    const head = (isList) => {
      const more = isList ? 2 : 0;
      const bytes = Buffer.alloc(isList ? 46 : 30);
      bytes.writeUInt32LE(isList ? 0x02014b50 : 0x04034b50, 0);
      bytes.writeUInt16LE(20, 4 + more);
      bytes.writeUInt16LE(8, 8 + more);
      bytes.writeUInt32LE(crc32(text), 14 + more);
      bytes.writeUInt32LE(own.length, 18 + more);
      bytes.writeUInt32LE(said ?? text.length, 22 + more);
      bytes.writeUInt16LE(name.length, 26 + more);
      if (isList) bytes.writeUInt32LE(at, 42);
      return bytes;
    };
    all.push(head(false), name, own);
    list.push(head(true), name);
    at += 30 + name.length + own.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(parts).length, 8);
  end.writeUInt16LE(Object.keys(parts).length, 10);
  end.writeUInt32LE(Buffer.concat(list).length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...all, ...list, end]);
}
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const LIST = 'http://schemas.openxmlformats.org/package/2006/relationships';
const link = (id, type, target, more = '') =>
  `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"${more}/>`;
// The parts of a workbook with one sheet. inside: what is in that.
const partsOf = (name, inside) => ({
  '[Content_Types].xml':
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
  '_rels/.rels': `<Relationships xmlns="${LIST}">${link('a', 'officeDocument', 'xl/workbook.xml')}</Relationships>`,
  'xl/workbook.xml': `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="${name}" sheetId="1" r:id="a"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${LIST}">${link('a', 'worksheet', 'worksheets/sheet1.xml')}</Relationships>`,
  'xl/worksheets/sheet1.xml': `<worksheet xmlns="${MAIN}" xmlns:r="${REL}">${inside}</worksheet>`,
});

test('AC-12, AC-16, AC-17: what only looks wrong is left alone', async ({
  page,
}) => {
  const text = (place, words) =>
    `<c r="${place}" t="inlineStr"><is><t>${words}</t></is></c>`;
  const number = (place, value) => `<c r="${place}"><v>${value}</v></c>`;
  const formula = (place, words, value, more = '') =>
    `<c r="${place}"><f${more}>${words}</f><v>${value}</v></c>`;
  const heads = ['Code', 'Amount', 'Year', 'Share', 'With tax', 'Twice'];
  const rows = [
    heads.map((words, index) => text(`${'ABCDEF'[index]}1`, words)),
    ...[2, 3, 4, 5].map((row) => [
      text(`A${row}`, `0012${row}`),
      number(`B${row}`, row * 10),
      formula(`C${row}`, `B${row}*12`, row * 120),
      formula(`D${row}`, `B${row}/100`, row / 10),
      formula(`E${row}`, `B${row}*1.07`, row * 10.7),
      // One formula with four answers.
      row === 2
        ? formula('F2', 'B2:B5*2', 40, ' t="array" ref="F2:F5"')
        : number(`F${row}`, row * 20),
    ]),
    [text('A6', 'Total'), formula('B6', 'SUBTOTAL(9,B2:B5)', 140)],
  ];
  const all = rows
    .map((cells, index) => `<row r="${index + 1}">${cells.join('')}</row>`)
    .join('');
  await start(page);
  await openBytes(
    page,
    packed(partsOf('Calc', `<sheetData>${all}</sheetData>`)),
  );
  await expect.poll(() => lines(page)).toEqual(['Calc, E2 to E5|1.07']);
});

test('AC-22: a part with a DOCTYPE, or with ".." in its name, is never read', async ({
  page,
}) => {
  const evil =
    '<sheetData><row r="1"><c r="A1"><f>1/0</f><v>1</v></c></row></sheetData>';
  const good = partsOf('Mine', '<sheetData/>');
  await start(page);
  const path = 'xl/workbook.xml';
  const words = `<!DOCTYPE workbook [<!ENTITY a "Evil">]>${good[path]}`;
  await openBytes(page, packed({ ...good, [path]: words }));
  await expect(file(page).getByRole('alert')).toContainText(
    "This file can't be read.",
  );
  await expect(file(page)).toContainText('No file yet.');
  const other = partsOf('Evil', evil)['xl/worksheets/sheet1.xml'];
  await openBytes(
    page,
    packed({ 'xl/../xl/worksheets/sheet1.xml': other, ...good }),
  );
  await expect(file(page)).toContainText('Test.xlsx, 1 sheet');
  await expect(file(page)).not.toContainText('1 formula');
});

test('AC-8: a file that unpacks to more than 50 MB stops before that', async ({
  page,
}) => {
  const zeros = '0'.repeat(60 * 1024 * 1024);
  await start(page);
  // Also when its list says that it is small.
  for (const said of [undefined, 1000]) {
    await openBytes(page, packed(partsOf('Bomb', zeros), said));
    await expect(file(page).getByRole('alert')).toContainText(
      said ? /more than 50 MB|can't be read/ : /more than 50 MB/,
      { timeout: 20_000 },
    );
    await expect(file(page)).toContainText('No file yet.');
  }
});

// 100,000 formulas, each with a saved answer.
function large() {
  const rows = Array.from({ length: 25000 }, (_, at) => {
    const row = at + 1;
    const cells = ['B', 'C', 'D', 'E'].map(
      (letter) =>
        `<c r="${letter}${row}"><f>A${row}*2</f><v>${row * 2}</v></c>`,
    );
    return `<row r="${row}"><c r="A${row}"><v>${row}</v></c>${cells.join('')}</row>`;
  });
  return packed(partsOf('Large', `<sheetData>${rows.join('')}</sheetData>`));
}
test('AC-9, AC-10: while a large file is read the page works, and "Stop" adds nothing', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await start(page);
  const bytes = large();
  await openBytes(page, bytes, 'Large.xlsx');
  await expect(file(page)).toContainText('Reading your workbook...');
  await field(page, 'Name of the workbook').fill('Typed meanwhile');
  await file(page).getByRole('button', { name: 'Stop' }).click();
  await expect(file(page)).toContainText('No file yet.');
  await expect(
    file(page).getByRole('button', { name: 'Open an Excel file' }),
  ).toBeFocused();
  await page.waitForTimeout(1500);
  await expect(file(page)).toContainText('No file yet.');
  await openBytes(page, bytes, 'Large.xlsx');
  await expect(file(page)).toContainText(
    'Large.xlsx, 1 sheet and 100,000 formulas',
    { timeout: 40_000 },
  );
  await expect(field(page, 'Name of the workbook')).toHaveValue(
    'Typed meanwhile',
  );
});

// The reading waits until the page is told to go on, or a fast computer is done too soon.
const holdReading = (page) =>
  page.addInitScript(() => {
    const wait = window.setTimeout;
    window.isHeld = true;
    window.setTimeout = (run, time, ...rest) =>
      time === undefined
        ? wait(function again() {
            if (window.isHeld) wait(again, 20);
            else run(...rest);
          }, 0)
        : wait(run, time, ...rest);
  });
const goOn = (page) =>
  page.evaluate(() => {
    window.isHeld = false;
  });

test('what I do while a newer version is read stays', async ({ page }) => {
  test.setTimeout(90_000);
  await holdReading(page);
  await mine(page, [HIDDEN], { sheets: 'Old\nPrices', values: 'yes' });
  await openBytes(page, large(), 'Large.xlsx');
  await expect(file(page)).toContainText('Reading your workbook...');
  await answer(page, "It's fine").click();
  await why(page).fill('agreed');
  await field(page, 'Name of the workbook').fill('Typed meanwhile');
  await expect(file(page)).toContainText('Reading your workbook...');
  await goOn(page);
  await page
    .getByRole('button', { name: 'It is a newer version' })
    .click({ timeout: 40_000 });
  await expect(file(page)).toContainText('100,000 formulas');
  await expect(field(page, 'Name of the workbook')).toHaveValue(
    'Typed meanwhile',
  );
  expect(await saved(page)).toContain('agreed');
});

test('a reading that stopped because I left says so', async ({ page }) => {
  await holdReading(page);
  await start(page);
  await openBytes(page, large(), 'Large.xlsx');
  await expect(file(page)).toContainText('Reading your workbook...');
  await tool.showList(page);
  await press(page, 'New workbook');
  await expect(file(page)).toContainText('No file yet.');
  await tool.showList(page);
  await tool.open(page, 'Mine');
  await expect(file(page)).toContainText(
    'The reading stopped when you left this workbook.',
  );
});

test('AC-11: a file that is only partly read keeps saying so', async ({
  page,
}) => {
  await mine(page, [HIDDEN], {
    partly: 'yes',
    unread: "The first 500,000 cells were read. The sheets after Data weren't.",
  });
  const words =
    "Only partly read. The first 500,000 cells were read. The sheets after Data weren't.";
  await expect(file(page)).toContainText(words);
  await page.reload();
  await expect(file(page)).toContainText(words);
});

test('AC-20, AC-21: nothing in a file is run or asked for, and a tag stays text', async ({
  page,
}) => {
  await start(page);
  const asked = [];
  page.on('request', ({ url }) => asked.push(url()));
  const TAG = '<img src=x onerror=alert(1)>';
  const text = TAG.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const OUT = ' TargetMode="External"';
  const parts = {
    ...partsOf(
      text,
      `<sheetData><row r="1"><c r="A1" t="str"><f>WEBSERVICE("https://example.com/a")*1.07+B1</f><v>${text}</v></c></row></sheetData><hyperlinks><hyperlink ref="A1" r:id="h"/></hyperlinks><drawing r:id="p"/>`,
    ),
    'xl/worksheets/_rels/sheet1.xml.rels': `<Relationships xmlns="${LIST}">${link('h', 'hyperlink', 'https://example.com/link', OUT)}${link('p', 'image', 'https://example.com/picture.png', OUT)}</Relationships>`,
    'xl/vbaProject.bin': 'Sub Auto_Open()',
  };
  await openBytes(page, packed(parts));
  await expect(line(page, TAG)).toBeVisible();
  await expect(found(page)).toContainText('It has macros');
  await expect(found(page).locator('img')).toHaveCount(0);
  const { origin } = new URL(page.url());
  expect(
    asked.filter((url) => !url.startsWith(origin) && !url.startsWith('blob:')),
  ).toEqual([]);
});

test('AC-23: "It\'s fine" asks for a reason, and one can count for all like it', async ({
  page,
}) => {
  const alike = [1, 2, 3].map((row) =>
    finding('text', 'Prices', `B${row * 4}`),
  );
  await mine(page, [...alike, finding('text', 'Other', 'B2')]);
  await answer(page, "It's fine").click();
  await expect(why(page)).toBeFocused();
  await page.keyboard.type('Codes');
  await page.keyboard.press('Enter');
  // The next one is open, with the focus on its answer.
  await expect(answer(page, "It's fine")).toBeFocused();
  await expect(open(page)).toHaveAttribute('aria-label', /^Prices, B8\./);
  await press(page, 'Answer both');
  await press(page, "It's fine for both");
  await expect(why(page)).toBeFocused();
  await page.keyboard.type('Also codes');
  await expect
    .poll(async () => JSON.parse(await saved(page)).workbooks[0].findings)
    .toMatchObject([
      { answer: 'fine', why: 'Codes' },
      { answer: 'fine', why: 'Also codes' },
      { answer: 'fine', why: 'Also codes' },
      { answer: '', why: '' },
    ]);
  await expectStatus(page, STATUS.look);
});

test('"All have to be fixed" goes to the next one, and Undo takes it back', async ({
  page,
}) => {
  await mine(page, [
    ...[1, 2, 3].map((row) => finding('text', 'Prices', `B${row * 4}`)),
    HIDDEN,
  ]);
  await press(page, 'All 3 like this');
  await press(page, 'All 3 have to be fixed');
  await expect(open(page)).toHaveAttribute('aria-label', /^Old\./);
  await expect(line(page, 'Prices, B4')).toContainText('To fix');
  await undo(page).click();
  await expect(line(page, 'Prices, B4')).not.toContainText('To fix');
});

test('an answer that is pressed again is taken back', async ({ page }) => {
  await mine(page, [HIDDEN]);
  await answer(page, 'Has to be fixed').click();
  await expect(answer(page, 'Has to be fixed')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  // One Enter too many after the last one takes nothing back.
  await expect(open(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(answer(page, 'Has to be fixed')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await answer(page, 'Has to be fixed').click();
  await expectStatus(page, STATUS.look);
});

test('the second half of a double click never answers the next one', async ({
  page,
}) => {
  await mine(page, [
    finding('text', 'Prices', 'B4'),
    finding('text', 'Prices', 'B8'),
  ]);
  const button = answer(page, 'Has to be fixed');
  await button.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await button.boundingBox();
  await page.mouse.dblclick(x + width / 2, y + height / 2);
  await expect(line(page, 'Prices, B4')).toContainText('To fix');
  await expect(line(page, 'Prices, B8')).not.toContainText('To fix');
});

test('AC-24: the list for the owner is by sheet, with only what has to be fixed', async ({
  page,
}) => {
  await mine(page, [
    finding('typed', 'Prices', 'D14', { detail: '=B14*C14', answer: 'fix' }),
    finding('error', 'Totals', 'C3', { detail: '#N/A in =A2', answer: 'fix' }),
    finding('text', 'Prices', 'B2', { answer: 'fix' }),
    { ...HIDDEN, answer: 'fine', why: 'Kept' },
  ]);
  const text = await copied(page, 'Copy the list for the owner');
  expect(text).toBe(
    'Hello, I looked at Mine.xlsx and found 3 things to fix:\n\nPrices\n- D14: a number was typed over a formula. Going by the cells around it, it should be =B14*C14.\n- B2: a number is stored as text.\n\nTotals\n- C3: there is an error, #N/A. It is #N/A in =A2.\n',
  );
});

test('AC-25: in a newer version the answers stay, what is gone is marked, and new ones are on top', async ({
  page,
}) => {
  await budget(page);
  // The first one is open.
  await expect(open(page)).toHaveAttribute('aria-label', /^Prices, D14/);
  await answer(page, "It's fine").click();
  await page.keyboard.type('On purpose');
  await openExcel(page, 'Budget 2027 v2.xlsx');
  await expect(found(page)).toContainText('Since the version before:');
  // A row was added above it, so its cell is another one now.
  await expect(line(page, 'Prices, D15')).toContainText('Fine');
  await expect(page.locator('[data-line]').first()).toContainText(
    'Regions, E2',
  );
  await expect(page.locator('[data-line]').first()).toContainText('New');
  await press(page, 'Gone in this version');
  await expect(found(page)).toContainText('Regions, D2: there is an error');
  await undo(page).click();
  await expect(line(page, 'Prices, D14')).toContainText('Fine');
  await expect(file(page)).toContainText('Budget 2027.xlsx');
});

test('AC-25: one that is not found again counts until somebody says that it was fixed', async ({
  page,
}) => {
  await mine(page, [
    { ...finding('typed', 'Prices', 'C30'), answer: 'fix', gone: 'lost' },
  ]);
  await expect(open(page)).toContainText('It was not found again');
  await press(page, 'It was fixed');
  await expect(found(page)).toContainText('Gone in this version');
  await expectStatus(page, STATUS.ready);
});

test('another workbook is asked about, and can open as a new one', async ({
  page,
}) => {
  await budget(page);
  await openExcel(page, 'Garden.xlsx');
  const question = page.getByRole('group', {
    name: 'This looks like another workbook. Open it as a new one?',
  });
  await expect(question).toBeFocused();
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(file(page)).toContainText('Budget 2027.xlsx');
  await openExcel(page, 'Garden.xlsx');
  await press(page, 'Open it as a new one');
  await expect(field(page, 'Name of the workbook')).toHaveValue('Garden');
  await expect(file(page)).toContainText('Garden.xlsx, 1 sheet');
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveCount(2);
});

test('AC-26, AC-27: no value of a cell is saved until I ask, and no folder ever', async ({
  page,
}) => {
  await budget(page);
  // An id is made of random letters and digits, which can have 412 in it. So can the
  // one of the chosen workbook, and the time of the last change.
  const kept = async () =>
    (await saved(page)).replace(/"(?:id|selectedId|updatedAt)":"[^"]*"/g, '');
  const before = await kept();
  expect(before).not.toContain('412');
  expect(before).not.toMatch(/Dana|Public|Users/);
  const box = page.getByRole('checkbox', {
    name: 'Keep the values of cells too',
  });
  if (!(await box.isVisible())) await press(page, 'What is kept');
  await box.check();
  await expect(open(page)).toContainText('In the file: 412');
  expect(await kept()).toContain('412');
  await box.uncheck();
  await expect(open(page)).not.toContainText('In the file');
  expect(await kept()).not.toContain('412');
});

test('AC-26: before the first export the page says what is in it, once', async ({
  page,
}) => {
  await budget(page);
  const notice = page.locator('[data-tells]');
  await press(page, 'Copy as Markdown');
  await expect(notice.getByRole('alert')).toHaveText(
    'This has the name of the file and of 4 sheets: Prices, Totals 2027, Regions and Old. It also has the cells and the formulas that were found, with the names of files they link to. It has no values of cells.',
  );
  await notice.getByRole('button', { name: 'Cancel' }).click();
  await expect(notice).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Export', exact: true }),
  ).toBeFocused();
  expect(await copied(page, 'Copy as Markdown')).toContain(
    '| A number typed over a formula | Prices | D14 |',
  );
  await press(page, 'Copy as Markdown');
  await expect(notice).toHaveCount(0);
  const { text } = await download(page, 'Download CSV');
  expect(text).toContain('D14');
  expect(text).not.toContain('412');
});

test('AC-26: a change while the question is open closes it', async ({
  page,
}) => {
  await budget(page);
  // What another test copied can still be there.
  await page.evaluate(() => navigator.clipboard.writeText('before'));
  const notice = page.locator('[data-tells]');
  await press(page, 'Copy as Markdown');
  await expect(notice.getByRole('alert')).toBeVisible();
  await field(page, 'Name of the workbook').fill('Another name');
  await expect(notice).toHaveCount(0);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'before',
  );
});

test('an Excel file that is dropped beside its place is refused in words', async ({
  page,
}) => {
  await start(page);
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(['PK'], 'Budget.xlsx'));
    for (const type of ['dragenter', 'dragover', 'drop'])
      document.querySelector('[data-title]').dispatchEvent(
        new DragEvent(type, {
          bubbles: true,
          cancelable: true,
          dataTransfer: data,
        }),
      );
  });
  await expect(page.locator('body')).toContainText(
    'That is an Excel file. Open a workbook here, and drop it on "The file". Nothing was added.',
  );
});

test('AC-28: the button at the bottom goes to what is missing', async ({
  page,
}) => {
  await start(page);
  await expect(callout(page)).toContainText('Open an .xlsx or .xlsm file.');
  await expectStatus(page, STATUS.open);
  await mine(page, [
    { ...finding('typed', 'Prices', 'D14'), answer: 'fine' },
    HIDDEN,
  ]);
  await expect(callout(page)).toContainText('Old: the sheet is hidden.');
  await line(page, 'Prices, D14').click();
  await go(page).click();
  await expect(open(page)).toBeFocused();
  await expect(open(page)).toHaveAttribute('aria-label', /^Old\./);
  await answer(page, 'Has to be fixed').click();
  await expect(callout(page)).toContainText(
    'Prices, D14: why is it fine that a number was typed over a formula?',
  );
  await expectStatus(page, STATUS.why);
  await go(page).click();
  await expect(why(page)).toBeFocused();
  await page.keyboard.type('It is');
  await expect(callout(page)).toContainText('1 thing has to be fixed.');
  await expectStatus(page, STATUS.fix);
  expect(await copied(page, 'Copy the list')).toContain('Hello, I looked at');
});

test('AC-28: the button takes a filter off that hides the finding', async ({
  page,
}) => {
  const many = Array.from({ length: 11 }, (_, at) =>
    finding('text', 'Prices', `B${at * 3 + 2}`, { answer: 'fix' }),
  );
  await mine(page, [...many, HIDDEN]);
  await choice(page, 'Kind').selectOption('text');
  await expect(page.locator('[data-line]')).toHaveCount(11);
  await go(page).click();
  await expect(page.locator('[data-line]')).toHaveCount(12);
  await expect(open(page)).toHaveAttribute('aria-label', /^Old\./);
  await choice(page, 'Kind').selectOption('sheet');
  await choice(page, 'Sheet').selectOption('Prices');
  await expect(found(page)).toContainText('Nothing of this kind on Prices.');
  await press(page, 'Show all 12');
  await expect(page.locator('[data-line]')).toHaveCount(12);
});

test('AC-29: with everything there, it is checked and nothing is asked', async ({
  page,
}) => {
  await mine(page, [{ ...HIDDEN, answer: 'fine', why: 'Kept on purpose' }]);
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, STATUS.ready);
});

test('AC-30: a refresh keeps the work and the open workbook', ({ page }) =>
  check.refresh(page));
test('AC-31: when saving fails, a message says so', ({ page }) =>
  check.failedSave(page));
test('AC-32: a change in another tab is never saved over', ({ page }) =>
  check.twoTabs(page));
test('AC-33: saved work that cannot be read is left alone', ({ page }) =>
  check.damaged(page));
test('AC-34: Copy as Markdown gives the layout of the spec', ({ page }) =>
  check.markdown(page));
test('AC-35: the CSV has its columns in order', ({ page }) => check.csv(page));
test('AC-36: a cell with a comma, quotes and "=" stays one cell', ({ page }) =>
  check.csvCell(page));
test('AC-37: a backup asks before it replaces anything', ({ page }) =>
  check.restore(page));
test('AC-38: a file that is no backup changes nothing', ({ page }) =>
  check.badBackup(page));
test('AC-39: a downloaded CSV comes back whole', ({ page }) =>
  check.csvBack(page));
test('AC-40: copied Markdown comes back whole', ({ page }) =>
  check.markdownBack(page));
test('AC-41: import adds, and Undo takes only that back', ({ page }) =>
  check.importAdds(page));
test('AC-42: cancelling an import adds nothing', ({ page }) =>
  check.cancelImport(page));
test('AC-43: a file without the column is refused', ({ page }) =>
  check.wrongFile(page));
test('AC-44: one bad workbook leaves the good one', ({ page }) =>
  check.oneBad(page));
test('AC-45: a file saved by Excel imports', async ({ page }) => {
  // The shared one has no finding, so there is no field for its text.
  await page.goto('/tools/workbook-checker');
  await press(page, 'Import workbooks');
  const text =
    'WHY IT\'S FINE;answer;finding;NAME;sheet;file\r\n"Café\ntwo";fine;a hidden sheet;Été;Année;Été.xlsx\r\n';
  await chooseCsv(page, Buffer.from(text, 'latin1'));
  await press(page, 'Add 1 workbook');
  await expect(field(page, 'Name of the workbook')).toHaveValue('Été');
  await expect(file(page)).toContainText('Été.xlsx');
  await expect(why(page)).toHaveValue('Café two');
  await expect(line(page, 'Année')).toBeVisible();
});
test('AC-46: text outside the columns is named', ({ page }) =>
  check.strayText(page));
test('AC-47: a note under the workbook is named', ({ page }) =>
  check.strayNote(page));
test('AC-48: after a change, Undo of an import is gone', async ({ page }) => {
  // The shared one types a reason, and these have no answer yet.
  await page.goto('/tools/workbook-checker');
  await press(page, 'Import workbooks');
  await chooseCsv(
    page,
    'name,finding\nOne,A hidden sheet\nTwo,A hidden sheet\nThree,A hidden sheet\n',
  );
  await press(page, 'Add 3 workbooks');
  await expect(undo(page)).toBeVisible();
  await answer(page, 'Has to be fixed').click();
  await expect(undo(page)).toHaveCount(0);
});
test('AC-49: the instructions are the skill without its settings', ({ page }) =>
  check.copySkill(page));
test('AC-50: none of my work is in the skill', ({ page }) =>
  check.noWorkInSkill(page));
test('AC-51: the example in the skill imports', ({ page }) =>
  check.skillExample(page));
test('AC-52: the skill says what the tool does', ({ page }) =>
  check.skillRules(page));
test('AC-53: when copying is blocked, the text is selected', ({ page }) =>
  check.blockedCopy(page));
test('AC-54: the skill is one file in a zip', ({ page }) => check.zip(page));
test('AC-55: Tab reaches everything', ({ page }) => check.tabOrder(page));
async function byKeyboard({ page }) {
  const { keyboard } = page;
  await mine(page, [finding('text', 'Prices', 'B4'), HIDDEN]);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const press1 = async (goal) => {
    await goal.focus();
    await keyboard.press('Enter');
  };
  await press1(answer(page, "It's fine"));
  await expect(why(page)).toBeFocused();
  await keyboard.type('Codes');
  await keyboard.press('Enter');
  await expect(open(page)).toHaveAttribute('aria-label', /^Old\./);
  await press1(button('Duplicate workbook'));
  await expect(field(page, 'Name of the workbook')).toHaveValue('Copy of Mine');
  await press1(button('Delete workbook'));
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await press1(button('Undo'));
  await expect(field(page, 'Name of the workbook')).toHaveValue('Copy of Mine');
}
test('AC-56: everything works with only a keyboard', byKeyboard);
test('AC-57: the longest texts never scroll the page sideways', ({ page }) =>
  check.narrow(page));
test('AC-57: neither do the longest names, cells and formulas', async ({
  page,
}) => {
  const long = (letter, count) => letter.repeat(count);
  await mine(
    page,
    [
      finding('error', long('S', 31), long('9', 60), {
        detail: `${long('#', 80)} in =${long('A', 110)}`,
        value: long('v', 80),
        answer: 'fine',
        why: long('w', 200),
      }),
      finding('link', long('T', 31), 'B4', { detail: long('f', 200) }),
    ],
    { file: `${long('x', 95)}.xlsx`, unread: long('u', 200) },
  );
  await expect(open(page)).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await line(page, long('S', 31)).click();
  if (isPhone(page)) await expect(open(page)).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

// The same work on a build like the live one. What works the same everywhere is tested
// above, on a preview.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  test('AC-58: everything of this tool is there', ({ page }) =>
    expectOpen(page, {
      id: 'workbook-checker',
      name: 'Workbook checker',
      need: 'hidden sheets',
    }));
  test('AC-58: the samples open', ({ page }) => check.samples(page));
  test('AC-58: a CSV comes back whole', ({ page }) => check.csvBack(page));
  test('AC-58: copied Markdown comes back whole', ({ page }) =>
    check.markdownBack(page));
  test('AC-58: import adds, and Undo takes only that back', ({ page }) =>
    check.importAdds(page));
  test('AC-58: the example in the skill imports', ({ page }) =>
    check.skillExample(page));
  test('AC-58: everything works with only a keyboard', byKeyboard);
  test('AC-58: the longest texts never scroll the page sideways', ({ page }) =>
    check.narrow(page));
});

test('AC-59: the samples show every status', ({ page }) => check.samples(page));
test('AC-60: samples and own workbooks stay apart', ({ page }) =>
  check.ownApart(page));

test('the first answer moves nothing, and Enter in a word that is still made stays there', async ({
  page,
}) => {
  await mine(page, [
    finding('text', 'Prices', 'B4'),
    finding('text', 'Prices', 'B8'),
  ]);
  const button = answer(page, 'Has to be fixed');
  const was = await button.boundingBox();
  await button.click();
  await expect(line(page, 'Prices, B4')).toContainText('To fix');
  if (!isPhone(page)) expect((await button.boundingBox()).y).toBe(was.y);
  await line(page, 'Prices, B4').click();
  await answer(page, "It's fine").click();
  await why(page).fill('Kept');
  await why(page).dispatchEvent('keydown', {
    key: 'Enter',
    isComposing: true,
  });
  await expect(open(page)).toHaveAttribute('aria-label', /B4/);
});

const COPY = 'Copy what was found';
test('AC-61: all findings are copied, also the ones that a filter hides', async ({
  page,
}) => {
  await budget(page);
  await answer(page, "It's fine").click();
  await why(page).fill('Typed on purpose');
  const before = await copied(page, COPY);
  expect(before).toContain('What was found in "Mine"');
  expect(before).toContain("It's fine because: Typed on purpose");
  expect(before).toContain('No answer yet.');
  const count = await page.locator('[data-line]').count();
  expect(before.match(/^• /gm)).toHaveLength(count);
  await choice(page, 'Kind').selectOption({ index: 1 });
  expect(await page.locator('[data-line]').count()).toBeLessThan(count);
  expect(await copied(page, COPY)).toBe(before);
});
test('AC-62: values of cells are only in the copy when they are kept', async ({
  page,
}) => {
  await budget(page);
  const button = page.getByRole('button', { name: COPY });
  await expect(button).toHaveAccessibleDescription(/but no values of cells\.$/);
  expect(await copied(page, COPY)).not.toContain('The cell has:');
  const keep = page.getByLabel('Keep the values of cells too');
  // In one column it is in a part that starts folded.
  if (!(await keep.isVisible())) await press(page, 'What is kept');
  await keep.check();
  await expect(button).toHaveAccessibleDescription(/and values of cells\.$/);
  expect(await copied(page, COPY)).toContain('The cell has:');
});
test('AC-63: nothing in the copy can run in a sheet', async ({ page }) => {
  await mine(page, [finding('text', '=1+1', 'B4')]);
  const text = await copied(page, COPY);
  expect(text).toContain('• =1+1, B4');
  for (const own of text.split('\n').filter(Boolean))
    expect(own).toMatch(/^(•|[A-Z])/);
});

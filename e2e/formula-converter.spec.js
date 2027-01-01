import { readFileSync } from 'node:fs';
import { sheet, STATUS } from '../src/tools/formula-converter/logic.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  field,
  isPhone,
  press,
  toolFor,
} from './sheet.js';
import { expectOpen, LIVE } from './live.js';
import { expect, test } from './test.js';

// Every criterion in specs/formula-converter.md has a test here or in the tool's own
// folder. What works the same in every tool of this kind is checked by sheet.js.

const NORTH = '=SUMIFS(C2:C500,A2:A500,"North")';
// The example under "Exports" in the spec.
const GOOD = readFileSync('src/tools/formula-converter/SKILL.md', 'utf8').match(
  /````\w*\n(## [\s\S]*?\n)````/,
)[1];
const REFS = [
  {
    id: 'a',
    ref: 'C2:C500',
    table: 'sales',
    column: 'amount',
    kind: 'number',
    value: '',
    empties: 'yes',
  },
  {
    id: 'b',
    ref: 'A2:A500',
    table: 'sales',
    column: 'region',
    kind: 'text',
    value: '',
    empties: 'no',
  },
];

const box = (page) => field(page, 'Formula');
const tool = toolFor(sheet, {
  id: 'formula-converter',
  titleLabel: 'Name of the conversion',
  status: STATUS.formula,
  statuses: Object.values(STATUS),
  main: 'formula',
  cell: box,
  good: { title: 'Sales in the north', text: GOOD },
  csv: {
    name: 'conversions.csv',
    header:
      'name,from,to,formula,main table,cell,table,column,kind,value,can be empty,looked at,tried,how,result,differences,missing,conversion number',
    items: [
      {
        title: 'Total, all',
        to: 'postgresql',
        rows: ['=IF(B2="a,b",1,0)'],
        table: 'my sales',
        refs: [
          {
            id: 'k',
            ref: 'B2',
            table: 'my sales',
            column: '007',
            kind: 'text',
            value: '',
            empties: 'no',
          },
        ],
        keep: 'Fine, we agreed',
        tested: 'yes',
        testedNote: 'On "March"',
      },
    ],
    lines: [
      `Nothing in it,Excel,,,,,,,,,,,No,,,,${STATUS.formula},1`,
      `"Total, all",Excel,PostgreSQL,"'=IF(B2=""a,b"",1,0)",my sales,B2,my sales,'007,Text,,No,"Fine, we agreed",Yes,"On ""March""","SELECT\n  CASE WHEN ""007"" = 'a,b' THEN 1 ELSE 0 END AS result\nFROM ""my sales""",Capital letters,,2`,
    ],
  },
  skill: 'convert-formula',
  mustSay: [
    'ask which column each cell or range stands for',
    'Say whether it is about one row or a total',
    'A formula about the place of a cell',
    'list what will differ',
    "Say that you didn't run it",
    'Never guess',
  ],
  example: { title: 'Sales in the north', detail: '2 cells.' },
  // Without a cell in the formula there is no such part.
  unfold: async (page) => {
    if ((await part(page, 'What each cell is').count()) > 0)
      await unfoldCells(page);
  },
  stops: [
    'Copy the formula',
    'Formula',
    'From',
    'To',
    'What each cell is',
    'Table',
    'Column, C2:C500',
    'Kind, C2:C500',
    'Can it be empty?, C2:C500',
    'Column, A2:A500',
    'Kind, A2:A500',
    'Can it be empty?, A2:A500',
    'The result',
    'Copy the result',
    'I tried it',
    'How',
    'What differs',
    'I have looked at these',
  ],
  heading: 'Take a formula somewhere else',
  text: 'Paste a formula from Excel or Google Sheets, and choose the other one, PostgreSQL, SQL Server, MySQL or DAX. You get the result and what will behave differently. When there is no equal, the tool says so.',
  samples: 16,
});
const { check } = tool;

const part = (page, name) => page.getByRole('region', { name, exact: true });
const result = (page) => part(page, 'The result').locator('pre');
const differs = (page) =>
  part(page, 'What differs').getByRole('listitem').locator('strong');
const tried = (page) => page.getByRole('checkbox', { name: 'I tried it' });
const column = (page, ref) => field(page, `Column, ${ref}`);
const kind = (page, ref) => choice(page, `Kind, ${ref}`);
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
const marks = (page) => page.locator('[data-mark]').allTextContents();

async function startWith(page, formula, more = {}) {
  await tool.start(page, [{ title: 'Mine', rows: [formula], ...more }]);
}
async function expectStatus(page, words) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${words}`]);
  await tool.open(page, 'Mine');
}
// On a phone a cell is a row to unfold.
async function unfold(page, ref) {
  const row = page.getByRole('button', { name: ref, exact: true });
  if (
    isPhone(page) &&
    (await row.count()) &&
    (await row.getAttribute('aria-expanded')) === 'false'
  )
    await row.click();
}
// With every cell named, the part starts folded where there is one column.
async function unfoldCells(page) {
  const fold = page.getByRole('button', {
    name: 'What each cell is',
    exact: true,
  });
  if ((await fold.getAttribute('aria-expanded')) === 'false')
    await fold.click();
  await expect(page.locator('[data-row]').first()).toBeVisible();
}
const north = {
  to: 'postgresql',
  table: 'sales',
  refs: REFS,
};

test('AC-1: the first conversion is made, open, and ready for its title', ({
  page,
}) => check.first(page));
test('AC-2: a new conversion goes to the top', ({ page }) =>
  check.newOnTop(page));
test('AC-3: a deleted conversion comes back in its place', ({ page }) =>
  check.deleteItem(page));
test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));
test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a formula goes one way, and never to where it is from', async ({
  page,
}) => {
  await startWith(page, NORTH);
  const to = choice(page, 'To');
  const words = page.getByText(
    "It goes one way. From SQL or DAX to a formula isn't possible.",
  );
  await expect(words).toBeVisible();
  const others = async () =>
    (await to.locator('option').allTextContents()).slice(1);
  expect(await others()).toEqual([
    ...['Google Sheets', 'PostgreSQL', 'SQL Server', 'MySQL'],
    'DAX for Power BI',
  ]);
  await expect(choice(page, 'From').locator('option')).toHaveText([
    'Excel',
    'Google Sheets',
  ]);
  await to.selectOption({ label: 'Google Sheets' });
  await expect(words).toHaveCount(0);
  await expect(result(page)).toHaveText(NORTH);
  // The other end moves along.
  await choice(page, 'From').selectOption({ label: 'Google Sheets' });
  await expect(to).toHaveValue('excel');
  // And with ";" between the parts.
  await box(page).fill('=ROUND(A1/2,5;0)');
  await expect(result(page)).toHaveText('=ROUND(A1/2,5;0)');
});

test("AC-7: a formula that isn't closed has its place named, and no result", async ({
  page,
}) => {
  await startWith(page, '=IF(SUM(B2:B9)>1,"a","b"', { to: 'mysql' });
  await expect(callout(page)).toContainText('character 4');
  await expect(
    page.getByText('Nothing is converted until the formula can be read.'),
  ).toBeVisible();
  await expect(result(page)).toHaveCount(0);
  await expect(box(page)).toHaveAttribute('aria-invalid', 'true');
  await press(page, 'Show it');
  await expect(box(page)).toBeFocused();
  expect(await box(page).evaluate((own) => own.selectionStart)).toBe(3);
});

test('AC-8: each cell is asked for once, and typing on loses no answer', async ({
  page,
}) => {
  await startWith(page, '=B2*C2+$B2', { to: 'postgresql' });
  await field(page, 'Table').fill('sales');
  await unfold(page, 'B2');
  await column(page, 'B2').fill('quantity');
  await kind(page, 'B2').selectOption({ label: 'Whole number' });
  await unfold(page, 'C2');
  await column(page, 'C2').fill('price');
  await kind(page, 'C2').selectOption({ label: 'Number, with decimals' });
  await expect(page.locator('[data-row]')).toHaveCount(2);
  await expect(result(page)).toContainText(
    'COALESCE(quantity, 0) * COALESCE(price, 0)',
  );
  // A formula that isn't there for a moment, and cells that fall out of it.
  await box(page).focus();
  await page.keyboard.press('ControlOrMeta+End');
  for (let count = 0; count < 7; count += 1)
    await page.keyboard.press('Backspace');
  await expect(box(page)).toHaveValue('=B2');
  await page.keyboard.type('*C2');
  await expect(result(page)).toContainText(
    'COALESCE(quantity, 0) * COALESCE(price, 0)',
  );
});

test('AC-9: the names of a table in Excel are filled in', async ({ page }) => {
  await startWith(page, '');
  await choice(page, 'To').selectOption({ label: 'SQL Server' });
  await box(page).fill('=SUM(Sales[Amount])');
  await expect(field(page, 'Table')).toHaveValue('Sales');
  await unfold(page, 'Sales[Amount]');
  await expect(column(page, 'Sales[Amount]')).toHaveValue('Amount');
});

test('AC-10: a name with a space or a quote stays one name', async ({
  page,
}) => {
  const refs = [{ ...REFS[0], ref: 'B2', column: 'a" b', empties: 'no' }];
  await startWith(page, '=B2', { ...north, refs });
  await expect(result(page)).toContainText('"a"" b"');
  await choice(page, 'To').selectOption({ label: 'MySQL' });
  await expect(result(page)).toContainText('`a" b`');
  await choice(page, 'To').selectOption({ label: 'SQL Server' });
  await expect(result(page)).toContainText('[a" b]');
});

test('AC-11, AC-12: one row, one total, and both', async ({ page }) => {
  const refs = [
    { ...REFS[0], ref: 'B2', empties: 'no' },
    { ...REFS[0], id: 'z', ref: 'B:B', empties: 'no' },
  ];
  await startWith(page, '=B2/SUM(B:B)', { ...north, refs });
  const own = part(page, 'The result');
  await expect(own).toContainText('A calculation for each row.');
  await expect(result(page)).toHaveText(
    'SELECT\n  amount::numeric / NULLIF(SUM(amount) OVER (), 0) AS result\nFROM sales',
    { useInnerText: true },
  );
  await box(page).fill('=SUM(B:B)');
  await expect(own).toContainText('One total.');
  await box(page).fill('=B2*2');
  await expect(own).toContainText('A calculation for each row.');
});

test('AC-13: DAX says where it goes, and that nobody ran it', async ({
  page,
}) => {
  await startWith(page, NORTH, { ...north, to: 'dax' });
  const own = part(page, 'The result');
  await expect(own).toContainText(
    'This is a measure. In Power BI: Modeling, New measure.',
  );
  await expect(own).toContainText(
    "The tool's tests can't run DAX, so nobody ran this one. Try it in Power BI first.",
  );
  await box(page).fill('=C2:C500');
  await expect(result(page)).toHaveCount(0);
});

test('AC-14, AC-15: what has no equal is named, and there is no result', async ({
  page,
}) => {
  await startWith(page, '=SUM(OFFSET(B2,0,0,5,1))*C2', { to: 'postgresql' });
  await expect(callout(page)).toContainText(
    'OFFSET is about the place of a cell. A table in a database has no places, so there is no equal.',
  );
  const own = part(page, 'The result');
  await expect(own).toContainText("OFFSET can't be converted to PostgreSQL.");
  await expect(own).toContainText('There is no result for the rest either.');
  await expect(result(page)).toHaveCount(0);
  // Naming cells wouldn't help.
  await expect(part(page, 'What each cell is')).toHaveCount(0);
  await press(page, 'Show it');
  await expect(box(page)).toBeFocused();
  await expect(box(page)).toHaveAccessibleDescription(
    /It is about the place of a cell/,
  );
  await expect(page.locator('[data-from="5"]')).toHaveText('OFFSET');
  await box(page).fill('=TAXRATE(B2)');
  await expect(own).toContainText("TAXRATE can't be converted to PostgreSQL.");
  await expectStatus(page, STATUS.no);
});

test('AC-16: the row above goes to the window function builder', async ({
  page,
}) => {
  await startWith(page, '=B3-B2', { to: 'mysql' });
  await expect(callout(page)).toContainText('window function builder');
  await part(page, 'The result')
    .getByRole('link', { name: 'Open the window function builder' })
    .click();
  await expect(page).toHaveURL(/\/tools\/window-function-builder$/);
});

test('AC-17: a change takes the check mark away', async ({ page }) => {
  await startWith(page, NORTH, { ...north, keep: 'Fine' });
  await expect(callout(page)).toContainText('check "I tried it"');
  await press(page, 'Go to "I tried it"');
  await expect(tried(page)).toBeFocused();
  await page.keyboard.press('Space');
  await field(page, 'How').fill('On March');
  await expect(callout(page)).toHaveCount(0);
  await unfoldCells(page);
  await field(page, 'Table').fill('orders');
  await expect(tried(page)).not.toBeChecked();
  await tried(page).check();
  await box(page).fill(NORTH.replace('North', 'South'));
  await expect(tried(page)).not.toBeChecked();
});

test('AC-18, AC-21: what differs is there until I say that I looked', async ({
  page,
}) => {
  await startWith(page, NORTH, north);
  await expect(differs(page)).toHaveText([
    'Capital letters.',
    'Empty cells.',
    'Which rows.',
  ]);
  await expectCounts(page, ['2 of 2 columns named', '3 differences']);
  await expectStatus(page, STATUS.differs);
  await press(page, 'Go to "What differs"');
  await expect(
    page.getByRole('button', { name: 'What differs', exact: true }),
  ).toBeFocused();
  await field(page, 'I have looked at these').fill('We agreed');
  await expectStatus(page, STATUS.tried);
  // Nothing known is said too.
  await box(page).fill('=C2*2');
  await unfoldCells(page);
  await unfold(page, 'C2');
  await column(page, 'C2').fill('amount');
  await kind(page, 'C2').selectOption({ label: 'Number, with decimals' });
  const empties = choice(page, 'Can it be empty?, C2');
  await expect(differs(page)).toHaveText(['Empty cells.']);
  await empties.selectOption({ label: 'No' });
  await expect(part(page, 'What differs')).toContainText(
    'The tool knows no difference for this formula.',
  );
});

test('AC-19, AC-20: whole numbers and empty cells keep the answer of the sheet', async ({
  page,
}) => {
  const refs = [
    { ...REFS[0], ref: 'B2', column: 'boxes', kind: 'whole', empties: '' },
    { ...REFS[0], id: 'c', ref: 'C2', column: 'people', kind: 'whole' },
  ];
  await startWith(page, '=B2/C2', { ...north, refs });
  await expect(result(page)).toContainText(
    'COALESCE(boxes, 0)::numeric / NULLIF(COALESCE(people, 0), 0)',
  );
  await expect(differs(page)).toContainText(['Empty cells.', 'Whole numbers.']);
  // In one column, cells that are all named stay folded.
  await unfoldCells(page);
  await expect(page.getByText('"Not sure" counts as yes.')).toBeVisible();
});

test('AC-22: the page says that the rules were made by hand, and not run', async ({
  page,
}) => {
  await startWith(page, NORTH, north);
  await expect(part(page, 'The result')).toContainText(
    "This was made by written rules, not AI, and it wasn't run on your data. The rules were tested on PostgreSQL, SQL Server and MySQL.",
  );
});

test('AC-23: each step is asked for, and its button goes there', async ({
  page,
}) => {
  await startWith(page, '');
  await press(page, 'Go to "Formula"');
  await expect(box(page)).toBeFocused();
  await box(page).fill('=SUMIFS(C2:C500,A2:A500,">="&$F$1)');
  await press(page, 'Go to "To"');
  await expect(choice(page, 'To')).toBeFocused();
  await choice(page, 'To').selectOption({ label: 'PostgreSQL' });
  await expect(callout(page)).toContainText('Which table are the cells in?');
  await press(page, 'Go to "Table"');
  await expect(field(page, 'Table')).toBeFocused();
  await page.keyboard.type('sales');
  await expect(callout(page)).toContainText('Which column is C2:C500?');
  await expect(part(page, 'The result')).toContainText(
    'The result comes when each cell has its column and its kind. 3 are left.',
  );
  await press(page, 'Go to C2:C500');
  await expect(column(page, 'C2:C500')).toBeFocused();
  // The cell of the line is marked in the formula.
  expect(await marks(page)).toEqual(['C2:C500']);
  await page.keyboard.type('amount');
  await press(page, 'Go to C2:C500');
  await expect(kind(page, 'C2:C500')).toBeFocused();
  await kind(page, 'C2:C500').selectOption({ label: 'Number, with decimals' });
  await press(page, 'Go to A2:A500');
  await page.keyboard.type('size');
  await kind(page, 'A2:A500').selectOption({ label: 'Whole number' });
  await expect(callout(page)).toContainText('$F$1');
  await press(page, 'Go to $F$1');
  await expect(field(page, 'Value, $F$1')).toBeFocused();
  await page.keyboard.type('10');
  await expect(result(page)).toContainText('size >= 10');
  await expectStatus(page, STATUS.differs);
});

test('AC-23: the second table of a lookup has a field of its own', async ({
  page,
}) => {
  await startWith(page, '=XLOOKUP(A2,Products!A:A,Products!B:B,"none")', {
    to: 'mysql',
  });
  await field(page, 'Table').fill('orders');
  const second = field(page, 'The table it looks in');
  await expect(second).toHaveValue('Products');
  await second.fill('');
  await second.fill('items');
  for (const [ref, name] of [
    ['A2', 'code'],
    ['Products!A:A', 'id'],
    ['Products!B:B', 'name'],
  ]) {
    await unfold(page, ref);
    await column(page, ref).fill(name);
    await kind(page, ref).selectOption({ label: 'Text' });
  }
  await expect(result(page)).toContainText('LEFT JOIN items AS p');
  await expect(result(page)).toContainText('ON p.id = ');
  // Another name for the first one leaves the second as it is.
  await field(page, 'Table').fill('sales');
  await expect(result(page)).toContainText('FROM sales');
  await expect(second).toHaveValue('items');
});

test('a cell stays while I clear its only name under a refused formula', async ({
  page,
}) => {
  await startWith(page, '=SUM(OFFSET(B2,0,0,5,1))*C2', {
    to: 'postgresql',
    table: 'sales',
    refs: [{ ...REFS[0], ref: 'B2', column: 'x', kind: '' }],
  });
  await unfoldCells(page);
  await unfold(page, 'B2');
  const name = column(page, 'B2');
  await name.click();
  await name.press('End');
  await name.press('Backspace');
  await expect(name).toHaveValue('');
  await page.keyboard.type('amount');
  await expect(name).toHaveValue('amount');
});
test('the field I type in stays in its place when the result goes away', async ({
  page,
}) => {
  await startWith(page, NORTH, north);
  await expect(result(page)).not.toHaveText('');
  await unfoldCells(page);
  await unfold(page, REFS[1].ref);
  const name = column(page, REFS[1].ref);
  await name.click();
  const top = () => name.evaluate((own) => own.getBoundingClientRect().top);
  // As far down as it goes with the field still in view.
  await name.evaluate((own) =>
    window.scrollBy(0, own.getBoundingClientRect().top - 150),
  );
  const before = await top();
  await name.fill('');
  await expect(result(page)).toHaveCount(0);
  // The bar at the bottom can get a few pixels lower with other words.
  expect(Math.abs((await top()) - before)).toBeLessThan(8);
});

test('AC-24: with everything there, no callout shows', async ({ page }) => {
  await tool.startGood(page);
  await expect(callout(page)).toHaveCount(0);
  await expectCounts(page, ['2 of 2 columns named', '3 differences']);
});

test('The formula and the result can be copied', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startWith(page, NORTH, north);
  expect(await copied(page, 'Copy the formula')).toBe(NORTH);
  expect(await copied(page, 'Copy the result')).toBe(
    "SELECT\n  COALESCE(SUM(amount), 0) AS result\nFROM sales\nWHERE region = 'North'",
  );
});

test('AC-25: a refresh keeps the work and the open conversion', ({ page }) =>
  check.refresh(page));
test('AC-26: when saving fails, a message says so', ({ page }) =>
  check.failedSave(page));
test('AC-27: a change in another tab is never saved over', ({ page }) =>
  check.twoTabs(page));
test('AC-28: saved work that cannot be read is left alone', ({ page }) =>
  check.damaged(page));
test('AC-29: Copy as Markdown gives the layout of the spec', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startWith(page, NORTH, {
    ...north,
    title: 'Sales in the north',
    keep: 'Regions are always written the same way',
    tested: 'yes',
    testedNote: 'on the rows of March',
  });
  const text = await copied(page, 'Copy as Markdown');
  // The result and what differs come under what the spec shows.
  expect(text.startsWith(GOOD)).toBe(true);
  expect(text).toContain(
    "1. Result for PostgreSQL: `SELECT COALESCE(SUM(amount), 0) AS result FROM sales WHERE region = 'North'`",
  );
  expect(text).toContain('2. Capital letters: ');
});
test('AC-30: the CSV has its columns in order', ({ page }) => check.csv(page));
test('AC-31: a cell with a comma, quotes and "=" stays one cell', ({ page }) =>
  check.csvCell(page));
test('AC-32: a backup asks before it replaces anything', ({ page }) =>
  check.restore(page));
test('AC-33: a file that is no backup changes nothing', ({ page }) =>
  check.badBackup(page));
test('AC-34: a downloaded CSV comes back whole', ({ page }) =>
  check.csvBack(page));
test('AC-35: copied Markdown comes back whole', ({ page }) =>
  check.markdownBack(page));
test('AC-36: import adds, and Undo takes only that back', ({ page }) =>
  check.importAdds(page));
test('AC-37: cancelling an import adds nothing', ({ page }) =>
  check.cancelImport(page));
test('AC-38: a file without the column is refused', ({ page }) =>
  check.wrongFile(page));
test('AC-39: one bad conversion leaves the good one', ({ page }) =>
  check.oneBad(page));
test('AC-40: a file saved by Excel imports', ({ page }) =>
  check.excelFile(page));
test('AC-41: text outside the columns is named', ({ page }) =>
  check.strayText(page));
test('AC-42: a note under the conversion is named', ({ page }) =>
  check.strayNote(page));
test('AC-43: after a change, Undo of an import is gone', ({ page }) =>
  check.undoGone(page));
test('AC-44: the instructions are the skill without its settings', ({ page }) =>
  check.copySkill(page));
test('AC-45: none of my work is in the skill', ({ page }) =>
  check.noWorkInSkill(page));
test('AC-46: the example in the skill imports', ({ page }) =>
  check.skillExample(page));
test('AC-47: the skill says what the tool does', ({ page }) =>
  check.skillRules(page));
test('AC-48: when copying is blocked, the text is selected', ({ page }) =>
  check.blockedCopy(page));
test('AC-49: the skill is one file in a zip', ({ page }) => check.zip(page));
test('AC-50: Tab reaches everything', ({ page }) => {
  test.skip(isPhone(page), 'Each cell is a row to unfold there');
  return check.tabOrder(page);
});
test('AC-51: everything works with only a keyboard', ({ page }) =>
  check.keyboard(page));
test('AC-52: the longest texts never scroll the page sideways', ({ page }) =>
  check.narrow(page));

test('AC-52: neither do 40 cells and a long name', async ({ page }) => {
  const long = 'x'.repeat(80);
  const letter = (index) => String.fromCharCode(65 + index);
  const cells = Array.from({ length: 40 }, (_, index) =>
    index < 26 ? `${letter(index)}2` : `A${letter(index - 26)}2`,
  );
  await startWith(page, '', { to: 'dax' });
  await box(page).fill(`=${cells.join('&')}`);
  await field(page, 'Table').fill(long);
  await expect(page.locator('[data-row]')).toHaveCount(40);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-54: the samples show every status', ({ page }) => check.samples(page));
test('AC-55: samples and own conversions stay apart', ({ page }) =>
  check.ownApart(page));

// The same work on a build like the live one. What works the same everywhere is tested
// above, on a preview.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  test('AC-53: everything of this tool is there', ({ page }) =>
    expectOpen(page, {
      id: 'formula-converter',
      name: 'Formula converter',
      need: 'excel to sql',
    }));
  test('AC-53: the samples open', ({ page }) => check.samples(page));
  test('AC-53: a CSV comes back whole', ({ page }) => check.csvBack(page));
  test('AC-53: copied Markdown comes back whole', ({ page }) =>
    check.markdownBack(page));
  test('AC-53: import adds, and Undo takes only that back', ({ page }) =>
    check.importAdds(page));
  test('AC-53: the example in the skill imports', ({ page }) =>
    check.skillExample(page));
  test('AC-53: everything works with only a keyboard', ({ page }) =>
    check.keyboard(page));
  test('AC-53: the longest texts never scroll the page sideways', ({ page }) =>
    check.narrow(page));
});

import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const backlogOf = (title, rows, fields = {}) => ({
  ...createItem(sheet, title, '2027-06-01T09:00:00.000Z'),
  title,
  ...fields,
  items: rows.map((row, index) =>
    newRow(sheet, 'items', `${title}-${index}`, row),
  ),
});
const csv = (...backlogs) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { backlogs, selectedId: null }));
// A backlog without its ids and its date, which an import makes new.
const partsOf = (backlog) => ({
  ...backlog,
  id: '',
  updatedAt: '',
  items: backlog.items.map((item) => ({ ...item, id: '' })),
});
const HEADER =
  'backlog,checked on,old after,too long after,too big above,read from,row,title,number,size,why it matters,created,started,keep it because,found,missing,backlog number';

// The example under "Exports" in the spec.
const CLINIC = backlogOf(
  'Clinic website',
  [
    {
      title: 'Move an appointment online',
      number: 'WEB-12',
      size: '5',
      why: 'Patients call to move it, and wait ten minutes',
      created: '2027-04-12',
      started: '2027-05-24',
    },
    {
      title: 'Text a reminder the day before',
      number: 'WEB-15',
      size: '3',
      why: 'One in ten patients forgets to come',
      created: '2027-05-03',
    },
    {
      title: 'Print the directions to the clinic',
      number: 'WEB-3',
      size: '1',
      why: 'Older patients ask for them at the desk',
      created: '2026-08-10',
      keep: 'The new building opens in July',
    },
  ],
  { on: '2027-06-01' },
);
const odd = backlogOf(
  'Shop',
  [
    { title: '=1+1, "all"', number: '+3', size: '-1', why: '@home' },
    { title: 'Le caf\u00e9 \u{1F680} | x', number: '007', keep: "'quoted" },
    { title: 'x'.repeat(200), created: '3/4/2027', started: 'last spring' },
    { size: 'XL' },
  ],
  { on: '=2+2', old: '007', long: '1,5', big: 'soon', file: 'shop, new.csv' },
);
const flagged = backlogOf(
  'Shop',
  [
    { title: 'Pay by card', size: '21', why: 'Queues are long' },
    { title: 'Pay by cards', keep: 'We need both' },
  ],
  { old: '90' },
);
const empty = backlogOf('Empty', []);

describe('CSV', () => {
  test('AC-41: the columns are in the order of the spec', () => {
    expect(csv(empty).split('\r\n')[0]).toBe(`\uFEFF${HEADER}`);
  });

  test('AC-41: a row for each item, and one for a backlog without any', () => {
    // By the name of the column, as { title, found, missing, number }.
    const rows = csvRows(sheet, {
      backlogs: [CLINIC, flagged, empty],
      selectedId: null,
    }).map((row) => [
      row.backlog,
      row.title ?? '',
      row.found ?? '',
      row.missing,
      row['backlog number'],
    ]);
    const split = 'Split a big item';
    expect(rows).toEqual([
      ['Clinic website', 'Move an appointment online', '', '', 1],
      ['Clinic website', 'Text a reminder the day before', '', '', 1],
      [
        'Clinic website',
        'Print the directions to the clinic',
        'Waiting for 295 days',
        '',
        1,
      ],
      ['Shop', 'Pay by card', 'Size 21', split, 2],
      ['Shop', 'Pay by cards', 'Duplicate of item 1; No reason', split, 2],
      ['Empty', '', '', 'Add your backlog', 3],
    ]);
  });

  test('R18: a date gets an apostrophe, and a plain number does not', () => {
    const [, first] = csv(CLINIC).split('\r\n');
    expect(first).toContain("Clinic website,'2027-06-01,180,14,8,");
    expect(first).toContain(
      `Move an appointment online,WEB-12,5,"Patients call to move it, and wait ten minutes",'2027-04-12,'2027-05-24,`,
    );
  });

  test('AC-45: what goes out comes back, also with the same title', () => {
    const backlogs = [CLINIC, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...backlogs));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Clinic website', 'Ready'],
      ['Shop', 'Split a big item'],
      ['Shop', 'Check the limits'],
      ['Empty', 'Add your backlog'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      backlogs.map(partsOf),
    );
    expect(found[0].detail).toBe('3 items.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R18: found and missing are skipped, and empty limits are those of a new one', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,Title,Old after,Backlog\nSize 21,Ready,Pay by card,,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say why it matters');
    expect(partsOf(found[0].value)).toEqual(
      partsOf(backlogOf('Shop', [{ title: 'Pay by card' }])),
    );
  });

  test('R18: a date that is not one comes in as it is', () => {
    const { value, status } = fromCsv(
      sheet,
      'backlog,title,created,started\nShop,Pay by card,last spring,3/4/2027\n',
    ).found[0];
    expect(status).toBe('Fix a date');
    expect(value.items[0]).toMatchObject({
      created: 'last spring',
      started: '3/4/2027',
    });
  });

  test.each([
    ['checked on', '2027-06-01', '2027-06-02'],
    ['old after', '90', '91'],
    ['too long after', '7', '8'],
    ['too big above', '5', '13'],
    ['read from', 'a.csv', 'b.csv'],
  ])('R18: "%s" cannot differ from row to row', (column, one, other) => {
    const read = (second) =>
      fromCsv(
        sheet,
        `backlog,${column},title\nShop,${one},One\nShop,${second},Two\n`,
      ).found[0];
    expect(read(one).value.items).toHaveLength(2);
    expect(read(other)).toEqual({
      title: 'Shop',
      problem: `Rows 2 and 3 have the same title, but "${column}" is different.`,
    });
  });

  test.each([
    ['checked on', '"Checked on"', 40],
    ['old after', '"Old after"', 6],
    ['too long after', '"Too long after"', 6],
    ['too big above', '"Too big above"', 6],
    ['read from', '"Read from"', 200],
    ['title', 'Row 2: "Title"', 200],
    ['number', 'Row 2: "Number"', 40],
    ['size', 'Row 2: "Size"', 20],
    ['why it matters', 'Row 2: "Why it matters"', 200],
    ['created', 'Row 2: "Created"', 40],
    ['started', 'Row 2: "Started"', 40],
    ['keep it because', 'Row 2: "Keep it because"', 200],
  ])('R18: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `backlog,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R18: 300 items fit, and 301 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `backlog,title\n${'Shop,One\n'.repeat(number)}`).found[0];
    expect(read(300).value.items).toHaveLength(300);
    expect(read(301)).toEqual({
      title: 'Shop',
      problem: 'There are 301 items. The limit is 300.',
    });
  });
});

describe('Markdown', () => {
  test('AC-40, AC-46: is the layout of the spec, and comes back', () => {
    const text = `## Clinic website

- **Checked on:** 2027-06-01
- **Old after:** 180
- **Too long after:** 14
- **Too big above:** 8

| Title | Number | Size | Why it matters | Created | Started | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Move an appointment online | WEB-12 | 5 | Patients call to move it, and wait ten minutes | 2027-04-12 | 2027-05-24 |  |  |
| Text a reminder the day before | WEB-15 | 3 | One in ten patients forgets to come | 2027-05-03 |  |  |  |
| Print the directions to the clinic | WEB-3 | 1 | Older patients ask for them at the desk | 2026-08-10 |  | The new building opens in July | Waiting for 295 days |
`;
    expect(toMarkdown(sheet, CLINIC)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(CLINIC));
  });

  test('an empty backlog says "No items yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toContain('## Empty\n');
    expect(text).toContain('No items yet.');
    const { found } = fromText(sheet, text);
    expect(found[0].status).toBe('Add your backlog');
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test.each([
    ['odd text', odd],
    ['an unfinished backlog', flagged],
  ])('AC-46: %s comes back as it was', (_, backlog) => {
    const { found } = fromText(sheet, toMarkdown(sheet, backlog));
    expect(partsOf(found[0].value)).toEqual(partsOf(backlog));
  });
});

describe('R16: adding several at once', () => {
  // CLINIC has 3 items already.
  const add = (text) => {
    let count = 0;
    return addSeveral(sheet, CLINIC, 'items', text, () => `new${(count += 1)}`);
  };
  const added = (text) => add(text).item.items.slice(3);
  const titles = (text) => added(text).map(({ title }) => title);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'Pay by card\tWEB-20\t8\tQueues\t2027-03-14\tMay 3, 2027\tWe know\nOnly this\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        title: 'Pay by card',
        number: 'WEB-20',
        size: '8',
        why: 'Queues',
        created: '2027-03-14',
        started: 'May 3, 2027',
        keep: 'We know',
      },
      newRow(sheet, 'items', 'new2', { title: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(titles(text)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const text = 'title\tNUMBER\nOne\n';
    expect(titles(text)).toEqual(['One']);
    expect(add(text).message).toBe(
      'Added 1 item. The line with the headings was left out.',
    );
    expect(titles('Title\nOne\n')).toEqual(['Title', 'One']);
  });

  test.each([
    [
      'a title that is too long',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "Title" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'an eighth cell',
      'Good\nPay\t\t\t\t\t\t\tmore',
      'Line 2: There are more than 7 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 300 items fit, and one more does not', () => {
    // 3 are there already: 3 + 297 = 300.
    expect(add('Some\n'.repeat(297)).item.items).toHaveLength(300);
    expect(add('Some\n'.repeat(298))).toEqual({
      problem:
        'That would make 301 items. The limit is 300. Nothing was added.',
    });
  });
});

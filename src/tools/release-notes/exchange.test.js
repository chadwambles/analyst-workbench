import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const releaseOf = (title, rows, parts) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  ...parts,
  changes: rows.map((row, index) =>
    newRow(sheet, 'changes', `${title}-${index}`, row),
  ),
});
const csv = (...releases) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { releases, selectedId: null }));
// The work without the ids, which an import makes new.
const partsOf = ({ title, day, intro, changes }) => ({
  title,
  day,
  intro,
  changes: changes.map((change) => ({ ...change, id: '' })),
});
const HEADER =
  'release,day or version,first line,row,change,kind,who notices,people need to act,what to do,by when,keep it because,found,missing,release number';

// The example under "Exports" in the spec.
const LIBRARY = releaseOf(
  'Library app, May',
  [
    {
      text: 'You can choose the library where you pick up a book',
      kind: 'new',
      who: 'Everyone with a card',
    },
    {
      text: 'The old card numbers stop working on June 1',
      kind: 'improved',
      who: 'People with a card from before 2020',
      action: 'yes',
      todo: 'Ask for a new card at the desk',
      by: 'June 1',
    },
    {
      text: 'Books you returned no longer show as late',
      kind: 'fixed',
      who: 'People who return books at night',
    },
  ],
  {
    day: 'May 3, 2027',
    intro: 'This month was all about picking up books.',
  },
);
const flagged = releaseOf('Shop', [
  { text: 'SHOP-214: refactored the cart', kind: 'new', who: 'Customers' },
  { text: 'Now you need to pay online', kind: 'improved', keep: 'They know' },
  { text: 'SHOP-215: moved the files', kind: 'inside' },
]);
const odd = releaseOf(
  'Shop',
  [
    { text: '=1+1, "all"', who: '+3', todo: '-5', by: '@home' },
    { text: "'quoted", who: 'Le caf\u00e9 \u{1F680} | x', by: '007' },
    { text: 'x'.repeat(300), who: 'y'.repeat(100), keep: '1.10' },
    { kind: 'fixed', action: 'yes' },
    {},
  ],
  { day: '2.10', intro: '=2+2, "first"' },
);
const empty = releaseOf('Empty', []);

describe('CSV', () => {
  test('AC-33: a row for each change, and one for a release without any', () => {
    const shared = `"Library app, May","'May 3, 2027",This month was all about picking up books.`;
    expect(csv(LIBRARY, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `${shared},1,You can choose the library where you pick up a book,New,Everyone with a card,No,,,,,,1`,
      `${shared},2,The old card numbers stop working on June 1,Improved,People with a card from before 2020,Yes,Ask for a new card at the desk,'June 1,,,,1`,
      `${shared},3,Books you returned no longer show as late,Fixed,People who return books at night,No,,,,,,1`,
      'Shop,,,1,SHOP-214: refactored the cart,New,Customers,No,,,,"Ticket number ""SHOP-214""; Only your team knows ""refactored""",Use words people know,2',
      'Shop,,,2,Now you need to pay online,Improved,,No,,,They know,"Sounds like action ""you need to""",Use words people know,2',
      'Shop,,,3,SHOP-215: moved the files,Not in the notes,,No,,,,,Use words people know,2',
      'Empty,,,,,,,,,,,,Add a change,3',
      '',
    ]);
  });

  test('AC-37: what goes out comes back, also with the same title', () => {
    const releases = [LIBRARY, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...releases));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Library app, May', 'Ready'],
      ['Shop', 'Use words people know'],
      ['Shop', 'Write every change'],
      ['Empty', 'Add a change'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      releases.map(partsOf),
    );
    expect(found[0].detail).toBe('3 changes.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R15: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,Change,Release\nNothing,Ready,You can pay online,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Choose a kind');
    expect(partsOf(found[0].value).changes).toEqual([
      newRow(sheet, 'changes', '', { text: 'You can pay online' }),
    ]);
  });

  test('R15: a row without text for a change is an empty release, or an empty change with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `release,row,found\nShop,${row},Nothing\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 changes.',
      status: 'Add a change',
    });
    expect(read('1')).toMatchObject({
      detail: '1 change.',
      status: 'Write every change',
    });
  });

  test.each([
    ['kind', 'New', 'new'],
    ['kind', 'IMPROVED', 'improved'],
    ['kind', ' fixed ', 'fixed'],
    ['kind', 'not in the NOTES', 'inside'],
    ['kind', '', ''],
    ['action', 'Yes', 'yes'],
    ['action', 'NO', 'no'],
    ['action', 'y', 'yes'],
    ['action', 'N', 'no'],
    ['action', '', 'no'],
  ])('R15: for %s, %j is read as "%s"', (part, typed, value) => {
    const { name } = sheet.tables.changes.parts[part];
    const { found } = fromCsv(sheet, `release,row,${name}\nShop,1,${typed}\n`);
    expect(found[0].value.changes[0][part]).toBe(value);
  });

  test('R15: another kind is a problem, with what it can be', () => {
    expect(
      fromCsv(sheet, 'release,kind\nShop,New\nShop,Faster\n').found,
    ).toEqual([
      {
        title: 'Shop',
        problem:
          'Row 3: "Faster" is not known for "Kind". It can be "New", "Improved", "Fixed" or "Not in the notes".',
      },
    ]);
  });

  test('R15: another word than Yes or No is a problem', () => {
    const [{ problem, value }] = fromCsv(
      sheet,
      'release,people need to act\nShop,maybe\n',
    ).found;
    expect(value).toBeUndefined();
    expect(problem).toContain(
      'Row 2: "maybe" is not known for "People need to act".',
    );
    expect(problem).toContain('"Yes"');
    expect(problem).toContain('"No"');
  });

  test.each(['day or version', 'first line'])(
    'R15: "%s" cannot differ from row to row',
    (column) => {
      const read = (second) =>
        fromCsv(
          sheet,
          `release,${column},change\nShop,Spring,One\nShop,${second},Two\n`,
        ).found[0];
      expect(read('Spring').problem).toBeUndefined();
      expect(read('Summer').value).toBeUndefined();
      expect(read('Summer').problem).toContain(`"${column}" is different`);
    },
  );

  test.each([
    ['day or version', '"Day or version"', 40],
    ['first line', '"First line"', 300],
    ['change', 'Row 2: "Change"', 300],
    ['who notices', 'Row 2: "Who notices"', 100],
    ['what to do', 'Row 2: "What to do"', 200],
    ['by when', 'Row 2: "By when"', 60],
    ['keep it because', 'Row 2: "Keep it because"', 200],
  ])('R15: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `release,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R15: 100 changes fit, and 101 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `release,change\n${'Shop,One\n'.repeat(number)}`).found[0];
    expect(read(100).value.changes).toHaveLength(100);
    expect(read(101)).toEqual({
      title: 'Shop',
      problem: 'There are 101 changes. The limit is 100.',
    });
  });
});

describe('Markdown', () => {
  test('AC-32, AC-38: is the layout of the spec, and comes back', () => {
    const text = `## Library app, May

- **Day or version:** May 3, 2027
- **First line:** This month was all about picking up books.

| Change | Kind | Who notices | People need to act | What to do | By when | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| You can choose the library where you pick up a book | New | Everyone with a card | No |  |  |  |  |
| The old card numbers stop working on June 1 | Improved | People with a card from before 2020 | Yes | Ask for a new card at the desk | June 1 |  |  |
| Books you returned no longer show as late | Fixed | People who return books at night | No |  |  |  |  |
`;
    expect(toMarkdown(sheet, LIBRARY)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(LIBRARY));
  });

  test('an empty release says "No changes yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo changes yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add a change',
    });
  });

  test('says what was found, also with a reason', () => {
    expect(toMarkdown(sheet, flagged).split('\n').slice(4, 7)).toEqual([
      '| SHOP-214: refactored the cart | New | Customers | No |  |  |  | Ticket number "SHOP-214"; Only your team knows "refactored" |',
      '| Now you need to pay online | Improved |  | No |  |  | They know | Sounds like action "you need to" |',
      '| SHOP-215: moved the files | Not in the notes |  | No |  |  |  |  |',
    ]);
  });

  test.each([
    ['odd text', odd],
    ['an unfinished release', flagged],
    ['only a day', releaseOf('Shop', [], { day: 'May 3, 2027' })],
  ])('AC-38: %s comes back as it was', (_, release) => {
    const { found } = fromText(sheet, toMarkdown(sheet, release));
    expect(partsOf(found[0].value)).toEqual(partsOf(release));
  });
});

describe('R13: adding several at once', () => {
  // LIBRARY has 3 changes already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      LIBRARY,
      'changes',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.changes.slice(3);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'You can pay online\tNEW\tCustomers\tYes\tChoose a bank\tJune 1\tWe know\nOnly this\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        text: 'You can pay online',
        kind: 'new',
        who: 'Customers',
        action: 'yes',
        todo: 'Choose a bank',
        by: 'June 1',
        keep: 'We know',
      },
      newRow(sheet, 'changes', 'new2', { text: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map((change) => change.text)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const { item, message } = add('change\tKIND\nOne\n');
    expect(item.changes.slice(3).map(({ text }) => text)).toEqual(['One']);
    expect(message).toBe(
      'Added 1 change. The line with the headings was left out.',
    );
    expect(added('Change\nOne\n').map(({ text }) => text)).toEqual([
      'Change',
      'One',
    ]);
  });

  test.each([
    [
      'a change that is too long',
      `Good\n${'x'.repeat(301)}`,
      'Line 2: "Change" is 301 characters. The limit is 300. Nothing was added.',
    ],
    [
      'another kind',
      'Good\nOne\tfaster',
      'Line 2: "faster" is not known for "Kind". It can be "New", "Improved", "Fixed" or "Not in the notes". Nothing was added.',
    ],
    [
      'an eighth cell',
      `Good\nOne${'\t'.repeat(7)}more`,
      'Line 2: There are more than 7 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 100 changes fit, and one more does not', () => {
    // 3 are there already: 3 + 97 = 100.
    expect(add('Some\n'.repeat(97)).item.changes).toHaveLength(100);
    expect(add('Some\n'.repeat(98))).toEqual({
      problem:
        'That would make 101 changes. The limit is 100. Nothing was added.',
    });
  });
});

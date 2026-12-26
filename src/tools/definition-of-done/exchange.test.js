import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const listOf = (title, rows, fields = {}) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  ...fields,
  checks: rows.map((row, index) =>
    newRow(sheet, 'checks', `${title}-${index}`, row),
  ),
});
const csv = (...lists) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { lists, selectedId: null }));
// A checklist without its ids and its date, which an import makes new.
const partsOf = (list) => ({
  ...list,
  id: '',
  updatedAt: '',
  checks: list.checks.map((check) => ({ ...check, id: '' })),
});
const HEADER =
  "checklist,why it's this long,row,what has to be true,who checks it,how you can tell,keep it because,found,missing,checklist number";

const CODE = {
  check: 'Someone else read the code',
  who: 'Reviewer',
  tell: 'Approved in the pull request',
};
const BUILD = {
  check: 'All tests pass',
  who: 'Developer',
  tell: 'The build is green',
};
const HELP = { check: 'The help page says what changed', who: 'Product owner' };
const ready = listOf('Web shop team', [CODE, BUILD, HELP]);
const flagged = listOf(
  'Shop',
  [
    {
      check: 'SHOP-12 is clear, and live',
      who: 'Everyone',
      keep: 'We agreed, twice',
    },
    { check: 'All tests pass', who: 'the team' },
  ],
  { long: 'The law, and the bank' },
);
const odd = listOf(
  'Shop',
  [
    { check: '=1+1, "all"', who: '+3', tell: '-5', keep: '@home' },
    { check: "'quoted", who: 'Le caf\u00e9 \u{1F680} | x', tell: '007' },
    { check: 'x'.repeat(200), who: 'y'.repeat(80), tell: '1.10' },
    { who: '-', keep: '- [ ] **not** a box' },
    {},
  ],
  { long: '=2+2, "first"' },
);
const empty = listOf('Empty', []);

describe('CSV', () => {
  test('AC-33: a row for each check, and one for a checklist without any', () => {
    expect(csv(ready, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Web shop team,,1,Someone else read the code,Reviewer,Approved in the pull request,,,,1',
      'Web shop team,,2,All tests pass,Developer,The build is green,,,,1',
      'Web shop team,,3,The help page says what changed,Product owner,,,,,1',
      'Shop,"The law, and the bank",1,"SHOP-12 is clear, and live",Everyone,,"We agreed, twice",Not a yes or no; For one story; Nobody in particular,Choose one role,2',
      'Shop,"The law, and the bank",2,All tests pass,the team,,,Nobody in particular,Choose one role,2',
      'Empty,,,,,,,,Add a check,3',
      '',
    ]);
  });

  test('AC-37: what goes out comes back, also with the same title', () => {
    const lists = [ready, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...lists));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Web shop team', 'Ready'],
      ['Shop', 'Choose one role'],
      ['Shop', 'Write every check'],
      ['Empty', 'Add a check'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      lists.map(partsOf),
    );
    expect(found[0].detail).toBe('3 checks.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R16: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,What has to be true,Checklist\nFor one story,Ready,All tests pass,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say who checks it');
    expect(partsOf(found[0].value)).toEqual(
      partsOf(listOf('Shop', [{ check: 'All tests pass' }])),
    );
  });

  test.each([
    ['', '0 checks.', 'Add a check'],
    ['1', '1 check.', 'Write every check'],
  ])('R16: without text and with "%s" under row it has %s', (row, ...words) => {
    const [{ detail, status }] = fromCsv(
      sheet,
      `checklist,row,found\nShop,${row},For one story\n`,
    ).found;
    expect([detail, status]).toEqual(words);
  });

  test('R16: "why it\'s this long" cannot differ from row to row', () => {
    const read = (second) =>
      fromCsv(
        sheet,
        `checklist,why it's this long,what has to be true\nShop,The law,One\nShop,${second},Two\n`,
      ).found[0];
    expect(read('The law').value).toMatchObject({
      long: 'The law',
      checks: [{ check: 'One' }, { check: 'Two' }],
    });
    expect(read('The bank')).toEqual({
      title: 'Shop',
      problem:
        'Rows 2 and 3 have the same title, but "why it\'s this long" is different.',
    });
  });

  test.each([
    ["why it's this long", '"Why it\'s this long"', 200],
    ['what has to be true', 'Row 2: "What has to be true"', 200],
    ['who checks it', 'Row 2: "Who checks it"', 80],
    ['how you can tell', 'Row 2: "How you can tell"', 200],
    ['keep it because', 'Row 2: "Keep it because"', 200],
  ])('R16: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `checklist,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R16: 50 checks fit, and 51 do not', () => {
    const read = (number) =>
      fromCsv(
        sheet,
        `checklist,what has to be true\n${'Shop,One\n'.repeat(number)}`,
      ).found[0];
    expect(read(50).value.checks).toHaveLength(50);
    expect(read(51)).toEqual({
      title: 'Shop',
      problem: 'There are 51 checks. The limit is 50.',
    });
  });
});

describe('Markdown', () => {
  test('AC-32, AC-38: is the layout of the spec, and comes back', () => {
    const example = listOf('Web shop team', [
      CODE,
      BUILD,
      { check: 'It works with the keyboard alone', who: 'Tester' },
      HELP,
    ]);
    const text = `## Web shop team

| What has to be true | Who checks it | How you can tell | Keep it because | Found |
| --- | --- | --- | --- | --- |
| Someone else read the code | Reviewer | Approved in the pull request |  |  |
| All tests pass | Developer | The build is green |  |  |
| It works with the keyboard alone | Tester |  |  |  |
| The help page says what changed | Product owner |  |  |  |
`;
    // The spec contradicts itself about the third: "it works" is a word of R8, so
    // its last cell would not be empty. This looks at everything but that cell.
    const withoutFound = (words) =>
      words.replace(/(keyboard alone \| Tester \| {2}\| {2}\|).*/, '$1');
    expect(withoutFound(toMarkdown(sheet, example))).toBe(withoutFound(text));
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(partsOf(found[0].value)).toEqual(partsOf(example));
  });

  test('an empty checklist says "No checks yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo checks yet.\n');
    const { found } = fromText(sheet, text);
    expect(found[0].status).toBe('Add a check');
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test('says what was found, also with a reason', () => {
    expect(toMarkdown(sheet, flagged)).toBe(`## Shop

- **Why it's this long:** The law, and the bank

| What has to be true | Who checks it | How you can tell | Keep it because | Found |
| --- | --- | --- | --- | --- |
| SHOP-12 is clear, and live | Everyone |  | We agreed, twice | Not a yes or no; For one story; Nobody in particular |
| All tests pass | the team |  |  | Nobody in particular |
`);
  });

  test.each([
    ['odd text', odd],
    ['an unfinished checklist', flagged],
  ])('AC-38: %s comes back as it was', (_, list) => {
    const { found } = fromText(sheet, toMarkdown(sheet, list));
    expect(partsOf(found[0].value)).toEqual(partsOf(list));
  });
});

describe('R14: adding several at once', () => {
  // ready has 3 checks already.
  const add = (text) => {
    let count = 0;
    return addSeveral(sheet, ready, 'checks', text, () => `new${(count += 1)}`);
  };
  const added = (text) => add(text).item.checks.slice(3);
  const names = (text) => added(text).map(({ check }) => check);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added('It is live\tTester\tOn the site\tWe agreed\nOnly this\n'),
    ).toEqual([
      {
        id: 'new1',
        check: 'It is live',
        who: 'Tester',
        tell: 'On the site',
        keep: 'We agreed',
      },
      newRow(sheet, 'checks', 'new2', { check: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(names(text)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const text = 'what has to be true\tWHO checks it\nOne\n';
    expect(names(text)).toEqual(['One']);
    expect(add(text).message).toBe(
      'Added 1 check. The line with the headings was left out.',
    );
    expect(names('What has to be true\nOne\n')).toEqual([
      'What has to be true',
      'One',
    ]);
  });

  test.each([
    [
      'a check that is too long',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "What has to be true" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'a fifth cell',
      'Good\nIt is live\t\t\t\tmore',
      'Line 2: There are more than 4 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 50 checks fit, and one more does not', () => {
    // 3 are there already: 3 + 47 = 50.
    expect(add('Some\n'.repeat(47)).item.checks).toHaveLength(50);
    expect(add('Some\n'.repeat(48))).toEqual({
      problem: 'That would make 51 checks. The limit is 50. Nothing was added.',
    });
  });
});

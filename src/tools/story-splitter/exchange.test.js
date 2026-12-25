import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import {
  addSeveral,
  fromCsv,
  fromText,
  readBackup,
} from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { sheet } from './logic.js';
import { CARD, ONLINE, storyOf } from './testStory.js';

const HEADER =
  'title,who,what,why,row,slice,cut by,what it gives,for,why it can stay,as a story,missing,story number';
const csv = (...stories) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { stories, selectedId: null }));
// What is in a story, without what an import makes new.
const partsOf = (story) => ({
  ...story,
  id: '',
  updatedAt: '',
  slices: story.slices.map((row) => ({ ...row, id: '' })),
});

const odd = storyOf(
  [
    ['=SUM(A1), "all"', 'path', '+3; or "more"'],
    ['Caf\u00e9 \u{1F680} | x', 'rule', '-5'],
    ['@home', 'data', "'quoted"],
    ['007', 'role', '1.10'],
    ['x'.repeat(200), 'step', 'y'.repeat(200)],
    ['Same', '', ''],
    ['same', '', ''],
  ],
  { who: '=1+1', what: '1. "Order", online', why: '-' },
);
const kept = storyOf([
  ['build the database', 'step', 'it is there', '', '=We "need" it'],
  CARD,
]);
const empty = storyOf([], { who: '', what: '', why: '' });
const unfinished = storyOf([['pay by card'], ['', 'rule'], ['', '', 'x']], {
  why: '',
});

describe('CSV', () => {
  test('AC-30: a row for each slice, and one for a story without any', () => {
    const open = storyOf([['pay', 'step']], { title: 'Shop, new' });
    expect(
      csv(ONLINE, { ...empty, title: 'Empty' }, open).split('\r\n'),
    ).toEqual([
      `\uFEFF${HEADER}`,
      'Order online,customer,order online,I don\'t have to call,1,order one cake and pay at the bakery,Path,I can order at night,,,"As a customer, I want to order one cake and pay at the bakery, so that I can order at night.",,1',
      "Order online,customer,order online,I don't have to call,2,pay by card,Step,I don't need cash,,,\"As a customer, I want to pay by card, so that I don't need cash.\",,1",
      'Empty,,,,,,,,,,,Finish the story,2',
      '"Shop, new",customer,order online,I don\'t have to call,1,pay,Step,,,,"As a customer, I want to pay, so that ...",Say what each one gives,3',
      '',
    ]);
  });

  test('AC-34: what goes out comes back, also with the same title', () => {
    const stories = [ONLINE, odd, ONLINE, empty, unfinished];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...stories));
    expect(found.map(({ value }) => value && partsOf(value))).toEqual(
      stories.map(partsOf),
    );
    expect(found.map(({ status }) => status)).toEqual([
      'Ready',
      'Say it once',
      'Ready',
      'Finish the story',
      'Finish the story',
    ]);
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test.each([
    ['Path', 'path'],
    ['RULE', 'rule'],
    ['data', 'data'],
    [' Role ', 'role'],
    ['sTEP', 'step'],
    ['', ''],
    ['  ', ''],
  ])('R13: "%s" under "Cut by" is read as "%s"', (typed, by) => {
    const { found } = fromCsv(sheet, `title,slice,cut by\nShop,pay,${typed}\n`);
    expect(found[0].value.slices).toMatchObject([{ text: 'pay', by }]);
  });

  test('R13: any other way is named, and the story is left out', () => {
    const { found } = fromCsv(sheet, 'title,slice,cut by\nShop,pay,Size\n');
    expect(found).toEqual([
      {
        title: 'Shop',
        problem:
          'Row 2: "Size" is not known for "Cut by". It can be "Path", "Rule", "Data", "Role" or "Step".',
      },
    ]);
  });

  test('R13: what the tool works out is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,As A Story,Slice,Title\nReady,Something else,pay,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0]).toMatchObject({
      title: 'Shop',
      detail: '1 slice.',
      status: 'Finish the story',
    });
  });

  test('R13: a row without a slice, a way or what it gives has no slices', () => {
    const { found } = fromCsv(
      sheet,
      'title,who,what,why,slice,cut by,what it gives\nShop,customer,order,I save time,,,\n',
    );
    expect(found[0]).toMatchObject({
      detail: '0 slices.',
      status: 'Add a slice',
      value: { who: 'customer', what: 'order', why: 'I save time', slices: [] },
    });
  });

  test.each([
    ['who', '"Who"', 80],
    ['what', '"What"', 200],
    ['why', '"Why"', 200],
    ['slice', 'Row 2: "Slice"', 200],
    ['what it gives', 'Row 2: "What it gives"', 200],
    ['for', 'Row 2: "For"', 80],
    ['why it can stay', 'Row 2: "Why it can stay"', 240],
  ])('"%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `title,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('30 slices fit, and 31 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `title,slice\n${'Shop,pay\n'.repeat(number)}`).found[0];
    expect(read(30).value.slices).toHaveLength(30);
    expect(read(31)).toEqual({
      title: 'Shop',
      problem: 'There are 31 slices. The limit is 30.',
    });
  });
});

describe('Markdown', () => {
  test('AC-29, AC-35: is the layout of the spec, and comes back', () => {
    const text = `## Order online

- **Who:** customer
- **What:** order online
- **Why:** I don't have to call

| Slice | Cut by | What it gives | For | Why it can stay | As a story |
| --- | --- | --- | --- | --- | --- |
| order one cake and pay at the bakery | Path | I can order at night |  |  | As a customer, I want to order one cake and pay at the bakery, so that I can order at night. |
| pay by card | Step | I don't need cash |  |  | As a customer, I want to pay by card, so that I don't need cash. |
`;
    expect(toMarkdown(sheet, ONLINE)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(ONLINE));
  });

  test('fields without text are left out', () => {
    expect(toMarkdown(sheet, storyOf([], { what: '', why: ' ' }))).toBe(
      '## Order online\n\n- **Who:** customer\n',
    );
  });

  test('an empty story says so, and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Order online\n\nNo slices yet.\n');
    const { found } = fromText(sheet, text);
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test.each([
    ['odd text', odd],
    ['a layer with a reason', kept],
    ['an unfinished story', unfinished],
  ])('%s comes back as it was', (_, story) => {
    const { found } = fromText(sheet, toMarkdown(sheet, story));
    expect(partsOf(found[0].value)).toEqual(partsOf(story));
  });
});

describe('R11: adding several at once', () => {
  const before = storyOf([CARD]);
  const add = (text) => {
    let count = 0;
    const makeId = () => `new${(count += 1)}`;
    return addSeveral(sheet, before, 'slices', text, makeId);
  };
  const added = (text) =>
    add(text).item.slices.map(({ text: words, by, gives }) => [
      words,
      by,
      gives,
    ]);

  test.each([
    [
      'AC-8: cells are in the order of the columns',
      'pay by phone\tstep\tIt is quick\npay later\tRULE\tI can wait\n',
      [
        ['pay by phone', 'step', 'It is quick'],
        ['pay later', 'rule', 'I can wait'],
      ],
    ],
    [
      'a list has only slices, and marks in front go',
      '- pay by phone\r\n2. pay later\r\n\r\n',
      [
        ['pay by phone', '', ''],
        ['pay later', '', ''],
      ],
    ],
    [
      'the same slice twice, a layer and a formula come in as they are',
      'pay by card\nbuild the database\n=1+1\n',
      [
        ['pay by card', '', ''],
        ['build the database', '', ''],
        ['=1+1', '', ''],
      ],
    ],
  ])('%s', (_, text, slices) => {
    expect(added(text)).toEqual([CARD, ...slices]);
  });

  test.each([
    [
      'a slice that is too long',
      `pay by phone\n${'x'.repeat(201)}\n`,
      'Line 2: "Slice" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'a way that is not known',
      'pay by phone\tstep\npay later\tSize\n',
      'Line 2: "Size" is not known for "Cut by". It can be "Path", "Rule", "Data", "Role" or "Step". Nothing was added.',
    ],
    [
      'a sixth cell',
      'pay by phone\tstep\tIt is quick\tbaker\tgood\tx\n',
      'Line 1: There are more than 5 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 30 slices fit, and 31 do not', () => {
    // 1 is there already.
    expect(add('pay\n'.repeat(29)).item.slices).toHaveLength(30);
    expect(add('pay\n'.repeat(30))).toEqual({
      problem: 'That would make 31 slices. The limit is 30. Nothing was added.',
    });
  });
});

test('a layer is no story in the exports', () => {
  const layer = storyOf([['build the database', 'step', 'the data is ready']]);
  expect(csv(layer)).toContain(
    '1,build the database,Step,the data is ready,,,,Cut it another way,1',
  );
  expect(toMarkdown(sheet, layer)).toContain(
    '| build the database | Step | the data is ready |  |  |  |',
  );
});

test('AC-55: a layer with a reason is a story in the exports, and comes back', () => {
  const words =
    'As a customer, I want to build the database, so that it is there.';
  expect(csv(kept)).toContain(
    `build the database,Step,it is there,,"'=We ""need"" it","${words}",,1`,
  );
  expect(toMarkdown(sheet, kept)).toContain(`| ${words} |`);
  const { found } = fromCsv(sheet, csv(kept));
  expect(found[0].status).toBe('Ready');
  expect(partsOf(found[0].value)).toEqual(partsOf(kept));
});

test('AC-56: a backup from before a layer could stay is read, with everything in it', () => {
  const old = structuredClone(ONLINE);
  old.slices.forEach((slice) => delete slice.keep);
  const data = { stories: [old], selectedId: null };
  expect(readBackup(sheet, JSON.stringify(data))).toEqual({
    stories: [ONLINE],
    selectedId: null,
  });
});

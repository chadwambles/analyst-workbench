import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const cardOf = (title, rows, fields = {}) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  ...fields,
  needs: rows.map((row, index) =>
    newRow(sheet, 'needs', `${title}-${index}`, row),
  ),
});
const csv = (...scorecards) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { scorecards, selectedId: null }));
// A scorecard without what an import makes new.
const partsOf = (card) => ({
  ...card,
  id: '',
  updatedAt: '',
  needs: card.needs.map((need) => ({ ...need, id: '' })),
});
const HEADER =
  'scorecard,product 1,product 2,product 3,product 4,when you decided what matters,why that is fine,what decides,row,need,how much it matters,score 1,proof 1,score 2,proof 2,score 3,proof 3,score 4,proof 4,missing,scorecard number';

const CLINIC = cardOf(
  'Booking software for the clinic',
  [
    {
      need: 'Works without internet for a day',
      weight: 'must',
      score1: '3',
      proof1: 'Unplugged it on June 3',
      score2: '2',
      proof2: 'Unplugged it on June 4',
    },
    {
      need: 'Sends a text the day before',
      weight: 'high',
      score1: '3',
      proof1: 'Got one on my phone',
      score2: '1',
      proof2: 'Texts an hour before, not the day before',
    },
    {
      need: 'Shows two weeks on one screen',
      weight: 'low',
      score1: '1',
      proof1: 'One week at a time',
      score2: '3',
      proof2: 'Seen in the demo',
    },
  ],
  { product1: 'Blue', product2: 'Green', order: 'before' },
);
const shop = cardOf(
  'Shop',
  [
    {
      need: 'Works offline, all day',
      weight: 'must',
      score1: '3',
      proof1: 'Tried it',
      score2: '0',
      proof2: '=1+1',
    },
    { need: 'Exports to Excel', weight: 'medium', score1: '1' },
  ],
  { product1: 'Blue', product2: '007', order: 'after', late: 'Checked, twice' },
);
const odd = cardOf(
  'Shop',
  [
    { need: '=1+1, "all"', proof1: '+3', proof2: '-5', proof3: '@home' },
    { need: "'quoted", proof4: 'Le caf\u00e9 \u{1F680} | x', score4: '0' },
    { need: 'x'.repeat(200), proof1: '1.10', weight: 'low' },
    { need: 'Same' },
    { need: 'Same' },
    { score3: '2' },
    {},
  ],
  {
    product1: '=Blue',
    product3: 'y'.repeat(60),
    product4: '- **Bold:** `code`',
    tie: '3, does it well',
  },
);
const empty = cardOf('Empty', []);

describe('CSV', () => {
  test('AC-34, AC-35: a row for each need, and one for a scorecard without any', () => {
    const shared = 'Shop,Blue,\'007,,,After some scores,"Checked, twice",';
    expect(csv(shop, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `${shared},1,"Works offline, all day",Must have,"3, does it well",Tried it,"0, doesn't do it",'=1+1,,,,,Score every product,1`,
      `${shared},2,Exports to Excel,Some,"1, does part of it",,,,,,,,Score every product,1`,
      `Empty${','.repeat(19)}Add a need,2`,
      '',
    ]);
  });

  test('a ready scorecard has nothing under "missing"', () => {
    expect(csv(CLINIC).split('\r\n')[3]).toBe(
      'Booking software for the clinic,Blue,Green,,,Before any score,,,3,Shows two weeks on one screen,A little,"1, does part of it",One week at a time,"3, does it well",Seen in the demo,,,,,,1',
    );
  });

  test('AC-38: what goes out comes back, also with the same title', () => {
    const cards = [CLINIC, shop, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...cards));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Booking software for the clinic', 'Ready'],
      ['Shop', 'Score every product'],
      ['Shop', 'Write every need'],
      ['Empty', 'Add a need'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      cards.map(partsOf),
    );
    expect(found[0].detail).toBe('3 needs.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R15: missing is skipped, and names can be in any order and case', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Need,Scorecard\nReady,Works offline,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say how much it matters');
  });

  test('R15: a row without text for a need is an empty scorecard, or an empty need with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `scorecard,row,need\nShop,${row},\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 needs.',
      status: 'Add a need',
    });
    expect(read('1')).toMatchObject({
      detail: '1 need.',
      status: 'Write every need',
    });
  });

  test.each([
    ['Must have', 'must'],
    ['MUST', 'must'],
    ['a LOT', 'high'],
    ['high', 'high'],
    ['some', 'medium'],
    ['Medium', 'medium'],
    [' A little ', 'low'],
    ['low', 'low'],
    ['', ''],
  ])('R15: how much it matters, %j, is read as "%s"', (typed, weight) => {
    const { found } = fromCsv(
      sheet,
      `scorecard,row,how much it matters\nShop,1,${typed}\n`,
    );
    expect(found[0].value.needs[0].weight).toBe(weight);
  });

  test.each([
    ['0', '0'],
    ['3', '3'],
    [' 2 ', '2'],
    ["0, doesn't do it", '0'],
    ['0, doesn\u2019t do it', '0'],
    ['1, DOES part of it', '1'],
    ['2, does it', '2'],
    ['3, does it well', '3'],
    ['', ''],
  ])('R15: a score of %j is read as "%s"', (typed, score) => {
    const { found } = fromCsv(
      sheet,
      `scorecard,row,score 1,score 4\nShop,1,"${typed}","${typed}"\n`,
    );
    expect(found[0].value.needs[0]).toMatchObject({
      score1: score,
      score4: score,
    });
  });

  test.each([
    ['Before any score', 'before'],
    ['BEFORE', 'before'],
    ['after some scores', 'after'],
    ['After', 'after'],
    ['', ''],
  ])('R15: when it was decided, %j, is read as "%s"', (typed, order) => {
    const { found } = fromCsv(
      sheet,
      `scorecard,when you decided what matters\nShop,${typed}\n`,
    );
    expect(found[0].value.order).toBe(order);
  });

  const SCORES =
    '"0, doesn\'t do it", "1, does part of it", "2, does it" or "3, does it well"';
  test.each([
    [
      'how much it matters',
      'nice',
      'Row 2: "nice" is not known for "How much it matters". It can be "Must have", "A lot", "Some" or "A little".',
    ],
    [
      'score 2',
      '4',
      `Row 2: "4" is not known for "Score 2". It can be ${SCORES}.`,
    ],
    [
      'score 3',
      '-1',
      `Row 2: "-1" is not known for "Score 3". It can be ${SCORES}.`,
    ],
    [
      'score 1',
      '2.5',
      `Row 2: "2.5" is not known for "Score 1". It can be ${SCORES}.`,
    ],
    [
      'when you decided what matters',
      'later',
      '"later" is not known for "When you decided what matters". It can be "Before any score" or "After some scores".',
    ],
  ])('R15: under "%s", "%s" is a problem', (column, typed, problem) => {
    expect(
      fromCsv(sheet, `scorecard,${column}\nShop,${typed}\n`).found,
    ).toEqual([{ title: 'Shop', problem }]);
  });

  test.each([
    ['product 1', '"Product 1"', 60],
    ['product 4', '"Product 4"', 60],
    ['why that is fine', '"Why that is fine"', 200],
    ['what decides', '"What decides"', 200],
    ['need', 'Row 2: "Need"', 200],
    ['proof 1', 'Row 2: "Proof 1"', 200],
    ['proof 4', 'Row 2: "Proof 4"', 200],
  ])('R15: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `scorecard,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R15: 60 needs fit, and 61 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `scorecard,need\n${'Shop,One\n'.repeat(number)}`).found[0];
    expect(read(60).value.needs).toHaveLength(60);
    expect(read(61)).toEqual({
      title: 'Shop',
      problem: 'There are 61 needs. The limit is 60.',
    });
  });

  test('R15: the products cannot differ from row to row', () => {
    const { found } = fromCsv(
      sheet,
      'scorecard,product 1,need\nShop,Blue,One\nShop,Red,Two\n',
    );
    expect(found).toEqual([
      {
        title: 'Shop',
        problem:
          'Rows 2 and 3 have the same title, but "product 1" is different.',
      },
    ]);
  });
});

describe('Markdown', () => {
  test('AC-33, AC-39: is the layout of the spec, and comes back', () => {
    const text = `## Booking software for the clinic

- **Product 1:** Blue
- **Product 2:** Green
- **When you decided what matters:** Before any score

| Need | How much it matters | Score 1 | Proof 1 | Score 2 | Proof 2 | Score 3 | Proof 3 | Score 4 | Proof 4 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Works without internet for a day | Must have | 3, does it well | Unplugged it on June 3 | 2, does it | Unplugged it on June 4 |  |  |  |  |
| Sends a text the day before | A lot | 3, does it well | Got one on my phone | 1, does part of it | Texts an hour before, not the day before |  |  |  |  |
| Shows two weeks on one screen | A little | 1, does part of it | One week at a time | 3, does it well | Seen in the demo |  |  |  |  |
`;
    expect(toMarkdown(sheet, CLINIC)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(CLINIC));
  });

  test('an empty scorecard says "No needs yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo needs yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add a need',
    });
  });

  test.each([
    ['odd text', odd],
    ['an unfinished scorecard', shop],
    ['one with only products', cardOf('New', [], { product1: 'Blue' })],
  ])('AC-39: %s comes back as it was', (_, card) => {
    const { found } = fromText(sheet, toMarkdown(sheet, card));
    expect(partsOf(found[0].value)).toEqual(partsOf(card));
  });
});

describe('R13: adding several at once', () => {
  // CLINIC has 3 needs already, and two products with a name.
  const add = (text, card = CLINIC) => {
    let count = 0;
    return addSeveral(sheet, card, 'needs', text, () => `new${(count += 1)}`);
  };
  const added = (text, card) => add(text, card).item.needs.slice(3);

  test('AC-8: the cells are in the order of the columns', () => {
    const { item, message } = add(
      'Exports to Excel\tA LOT\t3\tTried it\t1, does part of it\tNo dates\nOnly this\n',
    );
    expect(message).toBe('Added 2 needs.');
    expect(item.needs).toEqual([
      ...CLINIC.needs,
      newRow(sheet, 'needs', 'new1', {
        need: 'Exports to Excel',
        weight: 'high',
        score1: '3',
        proof1: 'Tried it',
        score2: '1',
        proof2: 'No dates',
      }),
      newRow(sheet, 'needs', 'new2', { need: 'Only this' }),
    ]);
  });

  test('R13: a product without columns on the page is passed over', () => {
    const card = { ...CLINIC, needs: [], product2: '', product3: 'Red' };
    expect(add('One\tmust\t3\tSeen\t2\tHeard', card).item.needs).toEqual([
      newRow(sheet, 'needs', 'new1', {
        need: 'One',
        weight: 'must',
        score1: '3',
        proof1: 'Seen',
        score3: '2',
        proof3: 'Heard',
      }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map(({ need }) => need)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const { item, message } = add('need\tHOW much it matters\nOne\n');
    expect(item.needs.slice(3).map(({ need }) => need)).toEqual(['One']);
    expect(message).toBe(
      'Added 1 need. The line with the headings was left out.',
    );
    expect(added('Need\nOne\n').map(({ need }) => need)).toEqual([
      'Need',
      'One',
    ]);
  });

  test.each([
    [
      'a need that is too long',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "Need" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'another word for how much it matters',
      'Good\nOne\tnice',
      'Line 2: "nice" is not known for "How much it matters". It can be "Must have", "A lot", "Some" or "A little". Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 60 needs fit, and one more does not', () => {
    // 3 are there already: 3 + 57 = 60.
    expect(add('Some\n'.repeat(57)).item.needs).toHaveLength(60);
    expect(add('Some\n'.repeat(58))).toEqual({
      problem: 'That would make 61 needs. The limit is 60. Nothing was added.',
    });
  });
});

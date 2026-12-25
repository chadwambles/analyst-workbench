import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const roadmapOf = (title, rows, much = '') => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  much,
  items: rows.map((row, index) =>
    newRow(sheet, 'items', `${title}-${index}`, row),
  ),
});
const csv = (...roadmaps) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { roadmaps, selectedId: null }));
// The work without the ids, which an import makes new.
const partsOf = ({ title, much, items }) => ({
  title,
  much,
  items: items.map((item) => ({ ...item, id: '' })),
});
const HEADER =
  'roadmap,why so much now,row,what you will do,when,what it changes,how you will see it,keep it because,found,missing,roadmap number';

const BIKES = roadmapOf('Bike store, this year', [
  {
    text: 'Send a message when a repair is ready',
    when: 'now',
    result: 'People stop calling to ask',
    seen: 'Calls about repairs go from 60 a week to 20',
  },
  {
    text: 'Show open times online',
    when: 'next',
    result: 'People pick their own time',
    seen: 'Half of the repairs are booked online',
  },
  {
    text: 'Sell parts online',
    when: 'later',
    result: 'People outside the city can buy from us',
    seen: 'More orders from out of town',
    keep: 'Too early for a number',
  },
]);
const flagged = roadmapOf('Shop', [
  {
    text: 'Order by phone',
    when: 'later',
    result: 'Launch it in June',
    seen: 'Happier customers',
  },
  { text: 'Ring the bell', when: 'now', result: 'ring the bell.' },
]);
const odd = roadmapOf(
  'Shop',
  [
    { text: '=1+1, "all"', result: '+3', seen: '-5', keep: '@home' },
    { text: "'quoted", result: 'Le caf\u00e9 \u{1F680} | x', seen: '007' },
    { text: 'x'.repeat(200), keep: '1.10' },
    { when: 'later' },
    {},
  ],
  '=2+2, "why"',
);
const empty = roadmapOf('Empty', []);

describe('CSV', () => {
  test('AC-33: a row for each item, and one for a roadmap without any', () => {
    expect(csv(BIKES, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      '"Bike store, this year",,1,Send a message when a repair is ready,Now,People stop calling to ask,Calls about repairs go from 60 a week to 20,,,,1',
      '"Bike store, this year",,2,Show open times online,Next,People pick their own time,Half of the repairs are booked online,,,,1',
      '"Bike store, this year",,3,Sell parts online,Later,People outside the city can buy from us,More orders from out of town,Too early for a number,No number,,1',
      'Shop,,1,Order by phone,Later,Launch it in June,Happier customers,,"Only a feature; No number; Date under later: ""June""",Say more than the feature,2',
      'Shop,,2,Ring the bell,Now,ring the bell.,,,Only a feature,Say more than the feature,2',
      'Empty,,,,,,,,,Add an item,3',
      '',
    ]);
  });

  test('AC-37: what goes out comes back, also with the same title', () => {
    const roadmaps = [BIKES, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...roadmaps));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Bike store, this year', 'Ready'],
      ['Shop', 'Say more than the feature'],
      ['Shop', 'Write every item'],
      ['Empty', 'Add an item'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      roadmaps.map(partsOf),
    );
    expect(found[0].detail).toBe('3 items.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R17: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,What you will do,Roadmap\nNo number,Ready,Order by phone,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say when');
    expect(partsOf(found[0].value).items).toEqual([
      newRow(sheet, 'items', '', { text: 'Order by phone' }),
    ]);
  });

  test('R17: a row without text for an item is an empty roadmap, or an empty item with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `roadmap,row,found\nShop,${row},No number\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 items.',
      status: 'Add an item',
    });
    expect(read('1')).toMatchObject({
      detail: '1 item.',
      status: 'Write every item',
    });
  });

  test.each([
    ['Now', 'now'],
    ['NEXT', 'next'],
    [' later ', 'later'],
    ['', ''],
  ])('R17: %j is read as "%s"', (typed, value) => {
    const { found } = fromCsv(sheet, `roadmap,row,when\nShop,1,${typed}\n`);
    expect(found[0].value.items[0].when).toBe(value);
  });

  test('R17: another "when" is a problem, with what it can be', () => {
    expect(fromCsv(sheet, 'roadmap,when\nShop,Now\nShop,Soon\n').found).toEqual(
      [
        {
          title: 'Shop',
          problem:
            'Row 3: "Soon" is not known for "When". It can be "Now", "Next" or "Later".',
        },
      ],
    );
  });

  test('R17: "why so much now" cannot differ from row to row', () => {
    const read = (second) =>
      fromCsv(
        sheet,
        `roadmap,why so much now,what you will do\nShop,Two teams,One\nShop,${second},Two\n`,
      ).found[0];
    expect(read('Two teams').value.much).toBe('Two teams');
    expect(read('Three teams').value).toBeUndefined();
    expect(read('Three teams').problem).toContain(
      '"why so much now" is different',
    );
  });

  test.each([
    ['why so much now', '"Why so much now"'],
    ['what you will do', 'Row 2: "What you will do"'],
    ['what it changes', 'Row 2: "What it changes"'],
    ['how you will see it', 'Row 2: "How you will see it"'],
    ['keep it because', 'Row 2: "Keep it because"'],
  ])('R17: "%s" has a limit of 200, and is never cut', (column, name) => {
    const read = (length) =>
      fromCsv(sheet, `roadmap,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(200).problem).toBeUndefined();
    expect(read(201)).toEqual({
      title: 'Shop',
      problem: `${name} is 201 characters. The limit is 200.`,
    });
  });

  test('R17: 50 items fit, and 51 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `roadmap,what you will do\n${'Shop,One\n'.repeat(number)}`)
        .found[0];
    expect(read(50).value.items).toHaveLength(50);
    expect(read(51)).toEqual({
      title: 'Shop',
      problem: 'There are 51 items. The limit is 50.',
    });
  });
});

describe('Markdown', () => {
  test('AC-32, AC-38: is the layout of the spec, and comes back', () => {
    const text = `## Bike store, this year

| What you will do | When | What it changes | How you will see it | Keep it because | Found |
| --- | --- | --- | --- | --- | --- |
| Send a message when a repair is ready | Now | People stop calling to ask | Calls about repairs go from 60 a week to 20 |  |  |
| Show open times online | Next | People pick their own time | Half of the repairs are booked online |  |  |
| Sell parts online | Later | People outside the city can buy from us | More orders from out of town | Too early for a number | No number |
`;
    expect(toMarkdown(sheet, BIKES)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(BIKES));
  });

  test('an empty roadmap says "No items yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo items yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add an item',
    });
  });

  test.each([
    ['odd text', odd],
    ['an unfinished roadmap', flagged],
    ['only a reason for so much', roadmapOf('Shop', [], 'We have two teams')],
  ])('AC-38: %s comes back as it was', (_, roadmap) => {
    const { found } = fromText(sheet, toMarkdown(sheet, roadmap));
    expect(partsOf(found[0].value)).toEqual(partsOf(roadmap));
  });
});

describe('R15: adding several at once', () => {
  // BIKES has 3 items already.
  const add = (text) => {
    let count = 0;
    return addSeveral(sheet, BIKES, 'items', text, () => `new${(count += 1)}`);
  };
  const added = (text) => add(text).item.items.slice(3);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'Order by phone\tNOW\tPeople wait less\t10 calls\tWe know\nOnly this\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        text: 'Order by phone',
        when: 'now',
        result: 'People wait less',
        seen: '10 calls',
        keep: 'We know',
      },
      newRow(sheet, 'items', 'new2', { text: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map((item) => item.text)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const { item, message } = add('what you will do\tWHEN\nOne\n');
    expect(item.items.slice(3).map(({ text }) => text)).toEqual(['One']);
    expect(message).toBe(
      'Added 1 item. The line with the headings was left out.',
    );
    expect(added('When\nOne\n').map(({ text }) => text)).toEqual([
      'When',
      'One',
    ]);
  });

  test.each([
    [
      'an item that is too long',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "What you will do" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'another "when"',
      'Good\nOne\tsoon',
      'Line 2: "soon" is not known for "When". It can be "Now", "Next" or "Later". Nothing was added.',
    ],
    [
      'a sixth cell',
      `Good\nOne${'\t'.repeat(5)}more`,
      'Line 2: There are more than 5 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 50 items fit, and one more does not', () => {
    // 3 are there already: 3 + 47 = 50.
    expect(add('Some\n'.repeat(47)).item.items).toHaveLength(50);
    expect(add('Some\n'.repeat(48))).toEqual({
      problem: 'That would make 51 items. The limit is 50. Nothing was added.',
    });
  });
});

import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const productOf = (title, rows) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  topics: rows.map((row, index) =>
    newRow(sheet, 'topics', `${title}-${index}`, row),
  ),
});
const csv = (...products) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { products, selectedId: null }));
// A product without its ids and its date, which an import makes new.
const partsOf = (product) => ({
  ...product,
  id: '',
  updatedAt: '',
  topics: product.topics.map((topic) => ({ ...topic, id: '' })),
});
const HEADER =
  'product,row,topic,is it needed?,what is needed,how to measure it,who asked for it,reason,found,missing,product number';

const need = (topic, words, measure, who) => ({
  topic,
  needed: 'yes',
  need: words,
  measure,
  who,
});
// The example under "Exports" in the spec.
const LIBRARY = productOf('Library search', [
  need(
    'speed',
    'The search shows results in 2 seconds',
    'A test every week',
    'Head librarian',
  ),
  need(
    'load',
    '300 people search at the same time in exam week',
    'A test with 300 made-up users',
    'Head librarian',
  ),
  need(
    'uptime',
    'Down for 4 hours a month at most, never on a weekday',
    "The hosting company's monthly report",
    'Head librarian',
  ),
  need(
    'recovery',
    "It's working again within 1 day, with last night's data",
    'A practice run twice a year',
    'IT manager',
  ),
  need(
    'security',
    'Only staff can change a book',
    'A tester tries it without staff rights',
    'IT manager',
  ),
  need(
    'privacy',
    'Search history is deleted after 30 days',
    'Someone checks the database once a month',
    'Privacy officer',
  ),
  need(
    'access',
    'Every page works with only a keyboard',
    'A tester goes through 10 pages',
    'Student council',
  ),
  need(
    'ease',
    '8 of 10 new students find a book in 3 minutes',
    'A test with 10 students',
    'Head librarian',
  ),
  need(
    'devices',
    'Phones and laptops from the last 5 years',
    'A test on 6 devices',
    'Student council',
  ),
  {
    topic: 'upkeep',
    needed: 'no',
    why: 'The company we buy it from does that',
  },
]);
const flagged = productOf('Shop', [
  { topic: 'speed', needed: 'yes', need: 'It opens fast' },
  {
    topic: 'uptime',
    needed: 'yes',
    need: 'Zero downtime',
    why: 'It runs a hospital, day and night',
  },
  { topic: 'load', needed: 'no', need: 'It copes' },
]);
const odd = productOf('Shop', [
  {
    topic: 'other',
    needed: 'yes',
    need: '=1+1, "all"',
    measure: '+3',
    who: '-5',
    why: '@home',
  },
  { topic: 'access', need: "'quoted", measure: '1.10', who: '007' },
  { topic: 'ease', needed: 'no', why: 'Le caf\u00e9 \u{1F680} | x' },
  {
    need: 'x'.repeat(200),
    measure: 'y'.repeat(200),
    who: 'z'.repeat(80),
    why: 'w'.repeat(200),
  },
  {},
]);
const empty = productOf('Empty', []);

describe('CSV', () => {
  test('AC-33: a row for each topic, and one for a product without any', () => {
    // Excel could change a text that starts with a number, so it has an
    // apostrophe in front.
    expect(csv(LIBRARY, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Library search,1,Speed,Yes,The search shows results in 2 seconds,A test every week,Head librarian,,,,1',
      "Library search,2,Load,Yes,'300 people search at the same time in exam week,A test with 300 made-up users,Head librarian,,,,1",
      'Library search,3,Uptime,Yes,"Down for 4 hours a month at most, never on a weekday",The hosting company\'s monthly report,Head librarian,,,,1',
      'Library search,4,Recovery,Yes,"It\'s working again within 1 day, with last night\'s data",A practice run twice a year,IT manager,,,,1',
      'Library search,5,Security,Yes,Only staff can change a book,A tester tries it without staff rights,IT manager,,,,1',
      'Library search,6,Privacy,Yes,Search history is deleted after 30 days,Someone checks the database once a month,Privacy officer,,,,1',
      'Library search,7,Access for everyone,Yes,Every page works with only a keyboard,A tester goes through 10 pages,Student council,,,,1',
      "Library search,8,Ease of use,Yes,'8 of 10 new students find a book in 3 minutes,A test with 10 students,Head librarian,,,,1",
      'Library search,9,Devices,Yes,Phones and laptops from the last 5 years,A test on 6 devices,Student council,,,,1',
      'Library search,10,Upkeep,No,,,,The company we buy it from does that,,,1',
      "Shop,1,Speed,Yes,It opens fast,,,,No number,Say why it isn't needed,2",
      'Shop,2,Uptime,Yes,Zero downtime,,,"It runs a hospital, day and night",Very hard to reach,Say why it isn\'t needed,2',
      "Shop,3,Load,No,It copes,,,,,Say why it isn't needed,2",
      'Empty,,,,,,,,,Add the topics,3',
      '',
    ]);
  });

  test('AC-37: what goes out comes back, also with the same title', () => {
    const products = [LIBRARY, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...products));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Library search', 'Ready'],
      ['Shop', "Say why it isn't needed"],
      ['Shop', 'Choose every topic'],
      ['Empty', 'Add the topics'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      products.map(partsOf),
    );
    expect(found[0].detail).toBe('10 topics.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R15: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,Topic,Product\nNo number,Ready,Speed,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Decide what is needed');
    expect(partsOf(found[0].value)).toEqual(
      partsOf(productOf('Shop', [{ topic: 'speed' }])),
    );
  });

  test('R15: a row without text is an empty product, or an empty topic with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `product,row,found\nShop,${row},No number\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 topics.',
      status: 'Add the topics',
    });
    expect(read('1')).toMatchObject({
      detail: '1 topic.',
      status: 'Choose every topic',
    });
  });

  test.each([
    ['Speed', 'speed'],
    ['LOAD', 'load'],
    [' uptime ', 'uptime'],
    ['recovery', 'recovery'],
    ['Security', 'security'],
    ['Privacy', 'privacy'],
    ['access FOR everyone', 'access'],
    ['Access', 'access'],
    ['Ease of use', 'ease'],
    ['EASE', 'ease'],
    ['Devices', 'devices'],
    ['Upkeep', 'upkeep'],
    ['something else', 'other'],
    ['', ''],
  ])('R15: the topic %j is read as "%s"', (typed, value) => {
    const { found } = fromCsv(sheet, `product,row,topic\nShop,1,${typed}\n`);
    expect(found[0].value.topics[0].topic).toBe(value);
  });

  test.each([
    ['yes', 'yes'],
    ['NO', 'no'],
    ['', ''],
  ])('R15: "is it needed?" %j is read as "%s"', (typed, value) => {
    const { found } = fromCsv(
      sheet,
      `product,row,Is It Needed?\nShop,1,${typed}\n`,
    );
    expect(found[0].value.topics[0].needed).toBe(value);
  });

  test.each([
    [
      'topic',
      'Price',
      '"Price" is not known for "Topic". It can be "Speed", "Load", "Uptime", "Recovery", "Security", "Privacy", "Access for everyone", "Ease of use", "Devices", "Upkeep" or "Something else".',
    ],
    [
      'is it needed?',
      'maybe',
      '"maybe" is not known for "Is it needed?". It can be "Yes" or "No".',
    ],
  ])('R15: another word for "%s" is a problem', (column, word, problem) => {
    expect(
      fromCsv(
        sheet,
        `product,what is needed,${column}\nShop,One,\nShop,,${word}\n`,
      ).found,
    ).toEqual([{ title: 'Shop', problem: `Row 3: ${problem}` }]);
  });

  test.each([
    ['what is needed', 'What is needed', 200],
    ['how to measure it', 'How to measure it', 200],
    ['who asked for it', 'Who asked for it', 80],
    ['reason', 'Reason', 200],
  ])('R15: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `product,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `Row 2: "${name}" is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R15: 40 topics fit, and 41 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `product,topic\n${'Shop,Speed\n'.repeat(number)}`)
        .found[0];
    expect(read(40).value.topics).toHaveLength(40);
    expect(read(41)).toEqual({
      title: 'Shop',
      problem: 'There are 41 topics. The limit is 40.',
    });
  });
});

describe('Markdown', () => {
  test('AC-32, AC-38: is the layout of the spec, and comes back', () => {
    const text = `## Library search

| Topic | Is it needed? | What is needed | How to measure it | Who asked for it | Reason | Found |
| --- | --- | --- | --- | --- | --- | --- |
| Speed | Yes | The search shows results in 2 seconds | A test every week | Head librarian |  |  |
| Load | Yes | 300 people search at the same time in exam week | A test with 300 made-up users | Head librarian |  |  |
| Uptime | Yes | Down for 4 hours a month at most, never on a weekday | The hosting company's monthly report | Head librarian |  |  |
| Recovery | Yes | It's working again within 1 day, with last night's data | A practice run twice a year | IT manager |  |  |
| Security | Yes | Only staff can change a book | A tester tries it without staff rights | IT manager |  |  |
| Privacy | Yes | Search history is deleted after 30 days | Someone checks the database once a month | Privacy officer |  |  |
| Access for everyone | Yes | Every page works with only a keyboard | A tester goes through 10 pages | Student council |  |  |
| Ease of use | Yes | 8 of 10 new students find a book in 3 minutes | A test with 10 students | Head librarian |  |  |
| Devices | Yes | Phones and laptops from the last 5 years | A test on 6 devices | Student council |  |  |
| Upkeep | No |  |  |  | The company we buy it from does that |  |
`;
    expect(toMarkdown(sheet, LIBRARY)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(LIBRARY));
  });

  test('an empty product says "No topics yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo topics yet.\n');
    const { found } = fromText(sheet, text);
    expect(found[0].status).toBe('Add the topics');
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test('says what was found, also with a reason', () => {
    expect(toMarkdown(sheet, flagged)).toBe(`## Shop

| Topic | Is it needed? | What is needed | How to measure it | Who asked for it | Reason | Found |
| --- | --- | --- | --- | --- | --- | --- |
| Speed | Yes | It opens fast |  |  |  | No number |
| Uptime | Yes | Zero downtime |  |  | It runs a hospital, day and night | Very hard to reach |
| Load | No | It copes |  |  |  |  |
`);
  });

  test.each([
    ['odd text', odd],
    ['an unfinished product', flagged],
  ])('AC-38: %s comes back as it was', (_, product) => {
    const { found } = fromText(sheet, toMarkdown(sheet, product));
    expect(partsOf(found[0].value)).toEqual(partsOf(product));
  });
});

describe('R13: adding several at once', () => {
  // LIBRARY has 10 topics already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      LIBRARY,
      'topics',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.topics.slice(10);
  const names = (text) => added(text).map(({ topic }) => topic);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'speed\tYES\tIn 2 seconds\tA test\tSales\tWe know\nSomething else\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        topic: 'speed',
        needed: 'yes',
        need: 'In 2 seconds',
        measure: 'A test',
        who: 'Sales',
        why: 'We know',
      },
      newRow(sheet, 'topics', 'new2', { topic: 'other' }),
    ]);
  });

  test.each(['- Speed\n* Load\n', '1. Speed\r\n2. Load\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(names(text)).toEqual(['speed', 'load']);
    },
  );

  test('a first line with two headings is left out', () => {
    const text = 'topic\tIS it needed?\nSpeed\n';
    expect(names(text)).toEqual(['speed']);
    expect(add(text).message).toBe(
      'Added 1 topic. The line with the headings was left out.',
    );
  });

  test.each([
    [
      'text that is too long',
      `Speed\nLoad\tYes\t${'x'.repeat(201)}`,
      'Line 2: "What is needed" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'another word for the choice',
      'Speed\nLoad\tmaybe',
      'Line 2: "maybe" is not known for "Is it needed?". It can be "Yes" or "No". Nothing was added.',
    ],
    [
      'a seventh cell',
      'Speed\nLoad\t\t\t\t\t\tmore',
      'Line 2: There are more than 6 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 40 topics fit, and one more does not', () => {
    // 10 are there already: 10 + 30 = 40.
    expect(add('Speed\n'.repeat(30)).item.topics).toHaveLength(40);
    expect(add('Speed\n'.repeat(31))).toEqual({
      problem: 'That would make 41 topics. The limit is 40. Nothing was added.',
    });
  });
});

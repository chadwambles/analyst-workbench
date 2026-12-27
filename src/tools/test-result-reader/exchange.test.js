import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { HEADER, PAY, PAY_TEXT, resultOf } from './testResult.js';

const csv = (...results) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { results, selectedId: null }));
// What is in a test result, without what an import makes new.
const partsOf = (item) => ({
  ...item,
  id: '',
  updatedAt: '',
  numbers: item.numbers.map((row) => ({ ...row, id: '' })),
});

const empty = { ...createItem(sheet, 'empty', ''), title: 'Empty' };
const odd = resultOf(
  {
    title: PAY.title,
    changed: '=1+1; "all", x',
    old: '007',
    new: '-5',
    split: '1.10',
    planned: '+5',
    matters: '@1',
    looked: 'unknown',
    picked: 'after',
    whySize: "'quoted",
    whyFew: '- **Bold:** #1 `a`',
    whyEnd: 'x'.repeat(200),
    whyPicked: 'Caf\u00e9 \u{1F680} | x',
  },
  [
    { what: '=SUM(A1), "all"', oldCount: '1.10', newCount: '-5' },
    { what: '-5', oldCount: '=1+1', newCount: '007', good: 'fewer' },
    'Same',
    'Same',
    { what: 'z'.repeat(100), main: 'yes' },
  ],
);
const unfinished = resultOf(
  { title: 'Unfinished', planned: '', looked: '', picked: '' },
  ['Paid for an order', { what: '', oldCount: '', newCount: '4,001' }],
);

describe('CSV', () => {
  test('AC-41: a row for each number, and one without any', () => {
    // The apostrophe keeps a spreadsheet from changing "4,000".
    const shared = `Pay button at the top,The pay button is at the top of the cart too,"'4,000","'4,000",50,1,"'8,000",Nobody looked,Before the test,,,,`;
    expect(csv(PAY, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `${shared},1,Paid for an order,480,560,More people,Yes,12,14,2,0.5,3.5,,1`,
      `${shared},2,Asked for help,92,88,Fewer people,No,2.3,2.2,-0.1,-0.8,0.6,,1`,
      `Empty,,,,50${','.repeat(20)}Say what you changed,2`,
      '',
    ]);
  });

  test('what the tool works out is empty while it can not be, and "missing" has the status', () => {
    const [, first, second] = csv(unfinished).split('\r\n');
    expect(first).toMatch(
      /,More people,Yes,12,14,2,0\.5,3\.5,Name every number,1$/,
    );
    const named = csv(resultOf({}, [{ newCount: '4,001' }])).split('\r\n')[1];
    expect(named).toMatch(/,More people,No,,,,,,Fill in the counts,1$/);
    expect(second).toMatch(/,More people,No,,,,,,/);
  });

  test('a small difference has as many digits as on the page', () => {
    const item = resultOf(
      { old: '1000000', new: '1000000', planned: '2000000' },
      [{ oldCount: '200000', newCount: '200200' }],
    );
    expect(csv(item)).toContain(',20,20.02,0.02,-0.09,0.13,,1\r\n');
  });

  test('AC-42: a comma, a quote and a formula stay text', () => {
    expect(csv(resultOf({}, ['=1+1, "all"']))).toContain(
      `,"'=1+1, ""all""",480,560,`,
    );
  });

  test('AC-45: what goes out comes back, also with the same title', () => {
    const results = [PAY, odd, unfinished, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...results));
    expect(found.map(({ value }) => value && partsOf(value))).toEqual(
      results.map(partsOf),
    );
    expect(found[0]).toMatchObject({ status: 'Ready', detail: '2 numbers.' });
    expect(found[3].status).toBe('Say what you changed');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  const readOne = (columns, cells) =>
    fromCsv(sheet, `test result,${columns}\nPay,${cells}\n`).found[0];

  test.each([
    ['better is', 'FEWER PEOPLE', 'good', 'fewer'],
    ['better is', 'fewer', 'good', 'fewer'],
    ['better is', 'More', 'good', 'more'],
    ['better is', '', 'good', 'more'],
    ['main number', 'YES', 'main', 'yes'],
    ['main number', 'no', 'main', 'no'],
    ['main number', '', 'main', 'no'],
  ])('R17: "%s" with "%s"', (column, words, part, value) => {
    const { value: item } = readOne(`what people did,${column}`, `A,${words}`);
    expect(item.numbers).toMatchObject([{ what: 'A', [part]: value }]);
  });

  test.each([
    ['did anyone look before the end', 'nobody LOOKED', 'looked', 'no'],
    ['did anyone look before the end', 'no', 'looked', 'no'],
    [
      'did anyone look before the end',
      '"Someone looked, and we kept going"',
      'looked',
      'looked',
    ],
    ['did anyone look before the end', 'Looked', 'looked', 'looked'],
    [
      'did anyone look before the end',
      'We stopped because of what we saw',
      'looked',
      'stopped',
    ],
    ['did anyone look before the end', 'stopped', 'looked', 'stopped'],
    ['did anyone look before the end', "I don't know", 'looked', 'unknown'],
    ['did anyone look before the end', 'unknown', 'looked', 'unknown'],
    ['did anyone look before the end', '', 'looked', ''],
    ['when you picked the main number', 'before the test', 'picked', 'before'],
    ['when you picked the main number', 'Before', 'picked', 'before'],
    [
      'when you picked the main number',
      'After seeing the results',
      'picked',
      'after',
    ],
    ['when you picked the main number', 'after', 'picked', 'after'],
    ['when you picked the main number', '', 'picked', ''],
    ['planned for the new version', '', 'split', '50'],
    ['planned for the new version', '20', 'split', '20'],
  ])('R17: "%s" with "%s"', (column, words, part, value) => {
    const { value: item } = readOne(`what people did,${column}`, `A,${words}`);
    expect(item[part]).toBe(value);
  });

  test.each([
    ['better is', ['"More people"', '"Fewer people"']],
    ['main number', ['"Yes"', '"No"']],
    [
      'did anyone look before the end',
      ['"Nobody looked"', '"We stopped because of what we saw"'],
    ],
    [
      'when you picked the main number',
      ['"Before the test"', '"After seeing the results"'],
    ],
  ])('R17: a word that "%s" does not know is named', (column, words) => {
    const { problem, value } = readOne(`what people did,${column}`, 'A,Maybe');
    for (const one of ['"Maybe"', ...words]) expect(problem).toContain(one);
    expect(value).toBeUndefined();
  });

  test('R17: a number that is not good comes in as it is', () => {
    const { value, status } = readOne(
      'what you changed,people with the old version,what people did,old version',
      'Button,many,A,-1',
    );
    expect(value).toMatchObject({ old: 'many', numbers: [{ oldCount: '-1' }] });
    expect(status).toBe('Fill in the number of people');
  });

  test('R17: what the tool works out is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Old percent,new percent,difference,From,to,What people did,Test result\nReady,1,2,3,4,5,A,Pay\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say what you changed');
  });

  test('R17: rows with the same number belong together, also apart', () => {
    const { found } = fromCsv(
      sheet,
      'test result,what people did,test result number\nPay,A,1\nPay,B,2\nPay,C,1\n',
    );
    const names = found.map(({ value }) => value.numbers.map((n) => n.what));
    expect(names).toEqual([['A', 'C'], ['B']]);
  });

  test('R17: without a number, neighbors with the same title are one', () => {
    const { found } = fromCsv(
      sheet,
      'test result,what people did\nPay,A\nPay,B\nHelp,C\nPay,D\n',
    );
    const names = found.map(({ value }) => value.numbers.map((n) => n.what));
    expect(names).toEqual([['A', 'B'], ['C'], ['D']]);
  });

  test('R17: the parts around the table can not differ from row to row', () => {
    const { problem } = fromCsv(
      sheet,
      'test result,people you planned,what people did\nPay,10,A\nPay,11,B\n',
    ).found[0];
    expect(problem).toContain('"people you planned" is different');
  });

  test.each([
    ['what you changed', '"What you changed"', 200],
    ['people with the old version', '"People with the old version"', 13],
    ['people with the new version', '"People with the new version"', 13],
    ['planned for the new version', '"Planned for the new version"', 5],
    [
      'smallest difference that matters',
      '"Smallest difference that matters"',
      6,
    ],
    ['people you planned', '"People you planned"', 13],
    ['why the group sizes are fine', '"Why the group sizes are fine"', 200],
    ['why so few people is fine', '"Why so few people is fine"', 200],
    ['why the end is fine', '"Why the end is fine"', 200],
    ['why picking it later is fine', '"Why picking it later is fine"', 200],
    ['what people did', 'Row 2: "What people did"', 100],
    ['old version', 'Row 2: "Old version"', 13],
    ['new version', 'Row 2: "New version"', 13],
  ])('R17: "%s" has a limit, and is never cut', (column, name, limit) => {
    expect(readOne(column, 'x'.repeat(limit)).problem).toBeUndefined();
    expect(readOne(column, 'x'.repeat(limit + 1))).toEqual({
      title: 'Pay',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R17: 20 numbers fit, and one more does not', () => {
    const read = (many) =>
      fromCsv(sheet, `test result,what people did\n${'Pay,A\n'.repeat(many)}`)
        .found[0];
    expect(read(20).value.numbers).toHaveLength(20);
    expect(read(21)).toEqual({
      title: 'Pay',
      problem: 'There are 21 numbers. The limit is 20.',
    });
  });
});

describe('Markdown', () => {
  test('AC-40, AC-46: is the layout of the spec, and comes back', () => {
    expect(toMarkdown(sheet, PAY)).toBe(PAY_TEXT);
    const { found } = fromText(sheet, PAY_TEXT);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(PAY));
  });

  test('an empty one says so, and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toContain('No numbers yet.');
    expect(partsOf(fromText(sheet, text).found[0].value)).toEqual(
      partsOf(empty),
    );
  });

  test.each([
    ['odd text', odd],
    ['an unfinished one', unfinished],
  ])('%s comes back as it was', (_, item) => {
    const { found } = fromText(sheet, toMarkdown(sheet, item));
    expect(partsOf(found[0].value)).toEqual(partsOf(item));
  });

  test('AC-53: a note after the numbers is named, and in no field', () => {
    const { found } = fromText(sheet, `${PAY_TEXT}\nAsk them on Monday.\n`);
    expect(found).toHaveLength(1);
    expect(found[0].problem).toContain('"Ask them on Monday."');
    expect(found[0].value).toBeUndefined();
  });
});

describe('R15: adding several at once', () => {
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      resultOf(),
      'numbers',
      text,
      () => `new${(count += 1)}`,
    );
  };

  test('AC-8: in the order of the columns, without marks in front', () => {
    const { item, message } = add(
      '- Asked for help\t92\t88\tFewer people\tYes\n* Came back\n',
    );
    expect(item.numbers).toEqual([
      ...resultOf().numbers,
      {
        id: 'new1',
        what: 'Asked for help',
        oldCount: '92',
        newCount: '88',
        good: 'fewer',
        main: 'yes',
      },
      {
        id: 'new2',
        what: 'Came back',
        oldCount: '',
        newCount: '',
        good: 'more',
        main: 'no',
      },
    ]);
    expect(message).toBe('Added 2 numbers.');
  });

  test('a numbered list loses its numbers', () => {
    const { item } = add('1. Asked for help\n2. Came back\n');
    expect(item.numbers.slice(1).map(({ what }) => what)).toEqual([
      'Asked for help',
      'Came back',
    ]);
  });

  test('the headings of the columns are left out, and the message says so', () => {
    const { item, message } = add(
      'What people did\tOld version\nAsked for help\t92\n',
    );
    expect(item.numbers).toHaveLength(2);
    expect(message).toBe(
      'Added 1 number. The line with the headings was left out.',
    );
  });

  test.each([
    ['AC-9: a name that is too long', 'x'.repeat(101)],
    ['a count that is too long', `B\t${'1'.repeat(14)}`],
    ['a word that is not known', 'B\t1\t2\tMaybe'],
  ])('%s is named, and nothing is added', (_, line) => {
    const { problem, item } = add(`Good\n${line}`);
    expect(problem).toMatch(/^Line 2: .* Nothing was added\.$/);
    expect(item).toBeUndefined();
  });

  test('AC-10: they fit up to 20', () => {
    // There is one already.
    expect(add('More\n'.repeat(19)).item.numbers).toHaveLength(20);
    expect(add('More\n'.repeat(20))).toEqual({
      problem:
        'That would make 21 numbers. The limit is 20. Nothing was added.',
    });
  });
});

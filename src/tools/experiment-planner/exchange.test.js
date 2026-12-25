import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { changeField, isSavedWork } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { EXAMPLE_WATCH, make, makeEmpty } from './testPlan.js';

const HEADER =
  'plan,what to test,what you count,now,it should go,change,how sure,people a day,days you can wait,if better,if no difference,if worse,row,number to watch,stop when,in each group,days it takes,missing,plan number';
const csv = (...plans) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { plans, selectedId: null }));
// What is in a plan, without what an import makes new.
const partsOf = (plan) => ({
  ...plan,
  id: '',
  updatedAt: '',
  watches: plan.watches.map((row) => ({ ...row, id: '' })),
});

const ready = make({}, [EXAMPLE_WATCH]);
const odd = make(
  {
    idea: '=SUM(A1), "all"',
    count: 'Caf\u00e9 \u{1F680} | x',
    now: '2,5',
    way: 'down',
    change: '=1+1',
    power: '90',
    people: '1.50',
    days: '-5',
    better: '+3',
    same: "'quoted",
    worse: 'x'.repeat(200),
  },
  [
    ['@home', '-5'],
    ['March 29', '007'],
    ['Same', 'Same'],
    ['Same', 'Same'],
    ['y'.repeat(80), 'z'.repeat(200)],
    ['', 'Only this'],
    ['', ''],
  ],
);

describe('CSV', () => {
  test('AC-34: a row for each number to watch, and one for a plan without any', () => {
    const two = make({ people: '50' }, [EXAMPLE_WATCH, ['Returns', '']]);
    const texts =
      'Shorter order form,An order form without the phone number,Visitors who finish their order,10,Up,2,80 percent';
    const results =
      'Everyone gets the short form,"We keep the long form, and look at the delivery costs","We keep the long form, and ask five people why"';
    const never = '3841,154,It would never finish,2';
    expect(csv(ready, two, make(), makeEmpty()).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `${texts},600,28,${results},1,Failed deliveries,More than 3 out of 100 orders,3841,14,,1`,
      `${texts},50,28,${results},1,Failed deliveries,More than 3 out of 100 orders,${never}`,
      `${texts},50,28,${results},2,Returns,,${never}`,
      `${texts},600,28,${results},,,,3841,14,,3`,
      'Untitled plan,,,,Up,,80 percent,,,,,,,,,,,Say what to test,4',
      '',
    ]);
  });

  test('what cannot be worked out is empty', () => {
    const [, line] = csv(make({ now: 'about 10' })).split('\r\n');
    expect(line).toMatch(/,,,,,,Fix a number,1$/);
  });

  test('AC-35: a formula and a percentage stay as they were typed', () => {
    const text = csv(make({ change: '2.5%', better: '=1+1, "x"' }));
    expect(text).toContain(",'2.5%,");
    expect(text).toContain(`,"'=1+1, ""x""",`);
  });

  test('AC-38: what goes out comes back, also with the same title', () => {
    const plans = [ready, odd, make(), makeEmpty(), ready];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...plans));
    expect(found.map(({ value }) => value && partsOf(value))).toEqual(
      plans.map(partsOf),
    );
    expect(found.map(({ status }) => status)).toEqual([
      'Ready',
      'Fix a number',
      'Ready',
      'Say what to test',
      'Ready',
    ]);
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  const read = (column, typed) =>
    fromCsv(sheet, `plan,${column}\nShop,${typed}\n`).found[0];

  test.each([
    ['it should go', 'Up', { way: 'up' }],
    ['it should go', 'UP', { way: 'up' }],
    ['it should go', '', { way: 'up' }],
    ['it should go', '  ', { way: 'up' }],
    ['it should go', 'Down', { way: 'down' }],
    ['it should go', 'down', { way: 'down' }],
    ['how sure', '80 percent', { power: '80' }],
    ['how sure', '80%', { power: '80' }],
    ['how sure', '80', { power: '80' }],
    ['how sure', '', { power: '80' }],
    ['how sure', '90 percent', { power: '90' }],
    ['how sure', '90 PERCENT', { power: '90' }],
    ['how sure', '90%', { power: '90' }],
    ['how sure', '90', { power: '90' }],
  ])('R15: "%s" of "%s" is read', (column, typed, parts) => {
    expect(read(column, typed).value).toMatchObject(parts);
  });

  test('R15: without those columns it is Up and 80 percent', () => {
    expect(read('now', '10').value).toMatchObject({ way: 'up', power: '80' });
  });

  test.each([
    ['it should go', 'sideways'],
    ['how sure', '85'],
    ['how sure', 'very'],
  ])('R15: "%s" of "%s" is named, and left out', (column, typed) => {
    const one = read(column, typed);
    expect(one.value).toBeUndefined();
    expect(one.problem).toContain(`"${typed}"`);
  });

  test.each([
    ['now', 'about 10', { now: 'about 10' }],
    ['change', '0', { change: '0' }],
    ['people a day', 'many', { people: 'many' }],
    ['days you can wait', 'a month', { days: 'a month' }],
  ])('R15: a mistake in "%s" is taken over', (column, typed, parts) => {
    const { found } = fromCsv(
      sheet,
      `plan,what to test,what you count,${column}\nShop,A form,Orders,${typed}\n`,
    );
    expect(found[0]).toMatchObject({ status: 'Fix a number', value: parts });
  });

  test('R15: what the tool works out is skipped, in any order and letter case', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Days it takes,Number to watch,Plan,In Each Group\nReady,7,Returns,Shop,12\n',
    );
    expect(unused).toEqual([]);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      title: 'Shop',
      detail: '1 number to watch.',
      status: 'Say what to test',
    });
  });

  test('R15: rows without a number to watch give none', () => {
    const { found } = fromCsv(
      sheet,
      'plan,now,number to watch,stop when\nShop,10,,\n',
    );
    expect(found[0]).toMatchObject({
      detail: '0 numbers to watch.',
      value: { now: '10', watches: [] },
    });
  });

  test.each([
    ['what to test', '"What to test"', 200],
    ['what you count', '"What you count"', 200],
    ['now', '"Now"', 10],
    ['change', '"Change"', 10],
    ['people a day', '"People a day"', 10],
    ['days you can wait', '"Days you can wait"', 10],
    ['if better', '"If better"', 200],
    ['if no difference', '"If no difference"', 200],
    ['if worse', '"If worse"', 200],
    ['number to watch', 'Row 2: "Number to watch"', 80],
    ['stop when', 'Row 2: "Stop when"', 200],
  ])('"%s" has a limit, and is never cut', (column, name, limit) => {
    expect(read(column, 'x'.repeat(limit)).problem).toBeUndefined();
    expect(read(column, 'x'.repeat(limit + 1))).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('20 numbers to watch fit, and 21 do not', () => {
    const many = (number) =>
      fromCsv(sheet, `plan,number to watch\n${'Shop,Returns\n'.repeat(number)}`)
        .found[0];
    expect(many(20).value.watches).toHaveLength(20);
    expect(many(21)).toEqual({
      title: 'Shop',
      problem: 'There are 21 numbers to watch. The limit is 20.',
    });
  });
});

describe('Markdown', () => {
  test('AC-33, AC-39: is the layout of the spec, and comes back', () => {
    const text = `## Shorter order form

- **What to test:** An order form without the phone number
- **What you count:** Visitors who finish their order
- **Now:** 10
- **It should go:** Up
- **Change:** 2
- **How sure:** 80 percent
- **People a day:** 600
- **Days you can wait:** 28
- **If better:** Everyone gets the short form
- **If no difference:** We keep the long form, and look at the delivery costs
- **If worse:** We keep the long form, and ask five people why
- **In each group:** 3841
- **Days it takes:** 14

| Number to watch | Stop when |
| --- | --- |
| Failed deliveries | More than 3 out of 100 orders |
`;
    expect(toMarkdown(sheet, ready)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(ready));
  });

  test('fields without text are left out, and so is what cannot be worked out', () => {
    const plan = make(
      { count: '', now: '', people: '  ', same: '', worse: '' },
      [['Returns', '']],
    );
    expect(toMarkdown(sheet, plan)).toBe(`## Shorter order form

- **What to test:** An order form without the phone number
- **It should go:** Up
- **Change:** 2
- **How sure:** 80 percent
- **Days you can wait:** 28
- **If better:** Everyone gets the short form

| Number to watch | Stop when |
| --- | --- |
| Returns |  |
`);
  });

  test('a test that would never finish still says what it needs', () => {
    const text = toMarkdown(sheet, make({ people: '1' }));
    expect(text).toContain('\n- **In each group:** 3841\n');
    expect(text).toContain('\n- **Days it takes:** 7686\n');
  });

  test('an empty plan says so, and comes back', () => {
    const text = toMarkdown(sheet, makeEmpty());
    expect(text).toContain('\nNo numbers to watch yet.\n');
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].problem).toBeUndefined();
    expect(partsOf(found[0].value)).toEqual(partsOf(makeEmpty()));
  });

  test('odd text comes back as it was', () => {
    const { found } = fromText(sheet, toMarkdown(sheet, odd));
    expect(partsOf(found[0].value)).toEqual(partsOf(odd));
  });

  test('R15: "90%" and "down" are read', () => {
    const { found } = fromText(
      sheet,
      '## Shop\n\n- **It should go:** down\n- **How sure:** 90%\n',
    );
    expect(found[0].value).toMatchObject({ way: 'down', power: '90' });
  });
});

describe('R13: adding several at once', () => {
  const add = (text, plan = make({}, [['First', 'Now']])) => {
    let count = 0;
    const makeId = () => `new${(count += 1)}`;
    return addSeveral(sheet, plan, 'watches', text, makeId);
  };

  test.each([
    ['two columns', 'Returns\tMore than 8\nCalls\t9', ['More than 8', '9']],
    ['one column', 'Returns\nCalls\n', ['', '']],
    ['marks in front', '- Returns\t8\n- Calls\t9', ['8', '9']],
    ['numbers in front', '1. Returns\n2. Calls', ['', '']],
    ['Windows line breaks', 'Returns\t8\r\nCalls\t9\r\n', ['8', '9']],
    ['empty lines and spaces', '\n Returns \t 8 \n\nCalls\n  \n', ['8', '']],
  ])('AC-8: %s', (_, text, [first, second]) => {
    const { item, message } = add(text);
    expect(item.watches.map(({ name, stop }) => [name, stop])).toEqual([
      ['First', 'Now'],
      ['Returns', first],
      ['Calls', second],
    ]);
    expect(message).toBe('Added 2 numbers to watch.');
  });

  test('a first line with the headings is left out, and the message says so', () => {
    const { item, message } = add('Number to watch\tStop when\nReturns\t8\n');
    expect(item.watches.map(({ name }) => name)).toEqual(['First', 'Returns']);
    expect(message).toBe(
      'Added 1 number to watch. The line with the headings was left out.',
    );
  });

  test.each([
    [
      'a name that is too long',
      `Returns\t8\n${'x'.repeat(81)}\t9`,
      'Line 2: "Number to watch" is 81 characters. The limit is 80. Nothing was added.',
    ],
    [
      'a "Stop when" that is too long',
      `Returns\t${'x'.repeat(201)}`,
      'Line 1: "Stop when" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'a third cell',
      'Returns\t8\nCalls\t9\tmore',
      'Line 2: There are more than 2 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 20 fit, and 21 do not', () => {
    // 1 is there already.
    expect(add('Returns\n'.repeat(19)).item.watches).toHaveLength(20);
    expect(add('Returns\n'.repeat(20))).toEqual({
      problem:
        'That would make 21 numbers to watch. The limit is 20. Nothing was added.',
    });
  });
});

test.each([
  ['idea', 200],
  ['count', 200],
  ['now', 10],
  ['change', 10],
  ['people', 10],
  ['days', 10],
  ['better', 200],
  ['same', 200],
  ['worse', 200],
])('typing under "%s" stops at %d characters', (part, limit) => {
  const next = changeField(sheet, make(), part, 'x'.repeat(limit + 1));
  expect(next[part]).toBe('x'.repeat(limit));
});

test('only the choices of the spec can be saved', () => {
  const saved = (plan) =>
    isSavedWork(sheet, { plans: [plan], selectedId: null });
  expect(saved(ready)).toBe(true);
  expect(saved(odd)).toBe(true);
  expect(saved(make({ way: 'sideways' }))).toBe(false);
  expect(saved(make({ power: '85' }))).toBe(false);
});

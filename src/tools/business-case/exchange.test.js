import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { changeField, changeRow, createItem } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { amount, clinic, make } from './testCase.js';

const HEADER =
  'case,what you want,if you do nothing,look ahead,months until it works,another reason,row,amount,kind,when,low,likely,high,source,worst difference,likely difference,best difference,pays back after,missing,case number';
const csv = (...cases) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { cases, selectedId: null }));
const linesOf = (...cases) => csv(...cases).split('\r\n');
// What is in a case, without what an import makes new.
const partsOf = (plan) => ({
  ...plan,
  id: '',
  updatedAt: '',
  amounts: plan.amounts.map((row) => ({ ...row, id: '' })),
});

const empty = { ...createItem(sheet, 'c2', ''), title: 'Later' };
const odd = make(
  [
    amount('cost', 'once', ['=1+1', '1,500', '12.50'], {
      name: '=SUM(A1), "all"',
      source: '+31 6',
    }),
    amount('gain', 'month', ['-5', 'ten', '007'], {
      name: 'Caf\u00e9 \u{1F680} | x',
      source: 'March 29',
    }),
    amount('nothing', 'year', ['', '', ''], { name: '@home', source: '-' }),
    amount('nothing', 'once', ['9'.repeat(15), '0', '0.10'], {
      name: 'x'.repeat(80),
      source: 'y'.repeat(200),
    }),
    amount('cost', 'once', 1, { name: 'Same' }),
    amount('cost', 'once', 1, { name: 'Same' }),
    amount('cost', 'once', 1, { name: "'quoted" }),
    {},
  ],
  {
    title: 'Online booking',
    what: '=1+1',
    nothing: '- **Bold:** `code`',
    years: '5',
    months: 'soon',
    reason: 'A law, "of 2027"',
  },
);

describe('CSV', () => {
  test('AC-33: a row for each amount, and one for a case without any', () => {
    const shop = make(
      [
        amount('cost', 'once', [900, 1000, 1500], {
          name: 'Shop, first',
          source: 'Quote',
        }),
        amount('gain', 'month', 100, { name: 'Sales', source: '' }),
      ],
      { title: 'Shop', what: 'Sell online', years: '1', reason: 'A law' },
    );
    // 1200 - 1500, 1200 - 1000 and 1200 - 900. 10 x 100 = 1000
    const shared = 'Shop,Sell online,Nothing changes,1 year,0,A law';
    const worked = '-300,200,300,10 months,Say where it comes from,1';
    expect(linesOf(shop, empty)).toEqual([
      `\uFEFF${HEADER}`,
      `${shared},1,"Shop, first",Cost,Once,900,1000,1500,Quote,${worked}`,
      `${shared},2,Sales,Benefit,Each month,100,100,100,,${worked}`,
      `Later,,,3 years${','.repeat(15)}Say what you want to do,2`,
      '',
    ]);
  });

  test('a ready case has nothing under "missing", and no commas in its numbers', () => {
    const lines = linesOf(clinic()).slice(1, -1);
    expect(lines).toHaveLength(4);
    for (const line of lines) {
      expect(line).toMatch(/,-400,25200,45200,18 months,,1$/);
    }
  });

  test.each([
    // 36 x 100 = 3600
    ['never', 5000, '-1400,-1400,-1400,Not in 3 years,,1'],
    ['at once', 0, '3600,3600,3600,Right away,,1'],
    ['a number missing', '', ',,,,Fix a number,1'],
  ])('the last columns with %s', (_, once, end) => {
    const plan = make(
      [amount('cost', 'once', once), amount('gain', 'month', 100)],
      { reason: 'A law' },
    );
    const [, line] = linesOf(plan);
    // Without a range it is not Ready.
    expect(line.replace('Give a range', '').endsWith(end)).toBe(true);
  });

  test('AC-58: amounts with commas come back as they were typed', () => {
    const typed = ['18,000', '20,000.50', '1,250,000'];
    const plan = make([amount('cost', 'once', typed)]);
    const [low, likely, high] = typed;
    expect(fromCsv(sheet, csv(plan)).found[0].value.amounts[0]).toMatchObject({
      low,
      likely,
      high,
    });
    expect(
      fromText(sheet, toMarkdown(sheet, plan)).found[0].value.amounts[0],
    ).toMatchObject({ low, likely, high });
  });

  test('AC-37: what goes out comes back, also with the same title', () => {
    const cases = [clinic(), odd, make([]), empty, clinic()];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...cases));
    expect(found.map(({ value }) => value && partsOf(value))).toEqual(
      cases.map(partsOf),
    );
    expect(found.map(({ status }) => status)).toEqual([
      'Ready',
      'Name every amount',
      'Add an amount',
      'Say what you want to do',
      'Ready',
    ]);
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test.each([
    ['look ahead', '1 year', { years: '1' }],
    ['look ahead', '1', { years: '1' }],
    ['look ahead', '2 years', { years: '2' }],
    ['look ahead', '2', { years: '2' }],
    ['look ahead', '3 YEARS', { years: '3' }],
    ['look ahead', '3', { years: '3' }],
    ['look ahead', '5 years', { years: '5' }],
    ['look ahead', '5', { years: '5' }],
    ['look ahead', '', { years: '3' }],
    ['look ahead', '  ', { years: '3' }],
  ])('R14: "%s" of "%s" is read as %j', (column, typed, parts) => {
    const { found } = fromCsv(sheet, `case,${column}\nShop,${typed}\n`);
    expect(found[0].value).toMatchObject(parts);
  });

  test.each([
    ['kind', 'Cost', { kind: 'cost' }],
    ['kind', 'benefit', { kind: 'gain' }],
    ['kind', 'Cost of doing nothing', { kind: 'nothing' }],
    ['kind', '', { kind: 'cost' }],
    ['when', 'Once', { when: 'once' }],
    ['when', 'Each month', { when: 'month' }],
    ['when', 'monthly', { when: 'month' }],
    ['when', 'per month', { when: 'month' }],
    ['when', 'EACH YEAR', { when: 'year' }],
    ['when', 'Yearly', { when: 'year' }],
    ['when', 'per year', { when: 'year' }],
    ['when', '  ', { when: 'once' }],
  ])('R14: a "%s" of "%s" is read as %j', (column, typed, parts) => {
    const { found } = fromCsv(
      sheet,
      `case,amount,${column}\nShop,License,${typed}\n`,
    );
    expect(found[0].value.amounts).toMatchObject([
      { name: 'License', ...parts },
    ]);
  });

  test('R14: without those columns they are as in a new case', () => {
    const { found } = fromCsv(sheet, 'case,amount\nShop,License\n');
    expect(found[0].value).toMatchObject({
      years: '3',
      amounts: [{ kind: 'cost', when: 'once', low: '' }],
    });
  });

  test.each([
    [
      'look ahead',
      '4 years',
      '"4 years" is not known for "Look ahead". It can be "1 year", "2 years", "3 years" or "5 years".',
    ],
    [
      'look ahead',
      '4',
      '"4" is not known for "Look ahead". It can be "1 year", "2 years", "3 years" or "5 years".',
    ],
    [
      'kind',
      'Price',
      'Row 2: "Price" is not known for "Kind". It can be "Cost", "Benefit" or "Cost of doing nothing".',
    ],
    [
      'when',
      'weekly',
      'Row 2: "weekly" is not known for "When". It can be "Once", "Each month" or "Each year".',
    ],
  ])(
    'R14: a "%s" of "%s" is named, and the case is left out',
    (column, typed, problem) => {
      const { found } = fromCsv(
        sheet,
        `case,amount,${column}\nShop,License,${typed}\n`,
      );
      expect(found).toEqual([{ title: 'Shop', problem }]);
    },
  );

  test('R14: a mistake in a number is taken over, and the status names it', () => {
    const read = (months, low) =>
      fromCsv(
        sheet,
        `case,what you want,if you do nothing,months until it works,amount,kind,low,likely,high\nShop,Sell,Nothing,${months},License,Cost,${low},2,3\nShop,Sell,Nothing,${months},Sales,Benefit,1,2,3\n`,
      ).found;
    expect(read('soon', '1')).toMatchObject([
      { status: 'Fix a number', value: { months: 'soon' } },
    ]);
    const [one] = read('4', '"1,5"');
    expect(one.status).toBe('Fix a number');
    expect(one.value.amounts[0].low).toBe('1,5');
  });

  test('R14: what the tool works out is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Pays back after,Best Difference,Likely difference,worst difference,Amount,Case\nReady,Right away,9,9,9,License,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found).toMatchObject([
      {
        title: 'Shop',
        detail: '1 amount.',
        status: 'Say what you want to do',
      },
    ]);
  });

  test('R14: rows without an amount give a case without amounts', () => {
    const { found } = fromCsv(
      sheet,
      'case,what you want,if you do nothing,amount,kind,low\nShop,Sell,Nothing,,,\n',
    );
    expect(found[0]).toMatchObject({
      detail: '0 amounts.',
      status: 'Add an amount',
      value: { amounts: [] },
    });
  });

  test('R14: neighbors with the same title are one case, unless their number differs', () => {
    const text = 'case,amount\nShop,One\nShop,Two\nOther,Three\nShop,Four\n';
    const names = ({ value }) => value.amounts.map(({ name }) => name);
    expect(fromCsv(sheet, text).found.map(names)).toEqual([
      ['One', 'Two'],
      ['Three'],
      ['Four'],
    ]);
    const numbered =
      'case,amount,case number\nShop,One,1\nShop,Two,2\nShop,Three,1\n';
    expect(fromCsv(sheet, numbered).found.map(names)).toEqual([
      ['One', 'Three'],
      ['Two'],
    ]);
  });

  test.each([
    ['what you want', '"What you want"', 200],
    ['if you do nothing', '"If you do nothing"', 200],
    ['months until it works', '"Months until it works"', 10],
    ['another reason', '"Another reason"', 200],
    ['amount', 'Row 2: "Amount"', 80],
    ['low', 'Row 2: "Low"', 15],
    ['likely', 'Row 2: "Likely"', 15],
    ['high', 'Row 2: "High"', 15],
    ['source', 'Row 2: "Source"', 200],
  ])('"%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `case,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('50 amounts fit, and 51 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `case,amount\n${'Shop,License\n'.repeat(number)}`)
        .found[0];
    expect(read(50).value.amounts).toHaveLength(50);
    expect(read(51)).toEqual({
      title: 'Shop',
      problem: 'There are 51 amounts. The limit is 50.',
    });
  });
});

describe('Markdown', () => {
  test('AC-32, AC-38: is the layout of the spec, and comes back', () => {
    const text = `## Online booking for the clinic

- **What you want:** Patients book their own appointment online
- **If you do nothing:** The front desk keeps answering 90 calls a day
- **Look ahead:** 3 years
- **Months until it works:** 4
- **Worst difference:** -400
- **Likely difference:** 25200
- **Best difference:** 45200
- **Pays back after:** 18 months

| Amount | Kind | When | Low | Likely | High | Source |
| --- | --- | --- | --- | --- | --- | --- |
| Building it | Cost | Once | 14000 | 18000 | 26000 | Quote from May 3 |
| License | Cost | Each month | 150 | 150 | 200 | Price list |
| Hours at the front desk | Benefit | Each month | 700 | 1100 | 1500 | Counted for two weeks in April |
| Phone contract | Cost of doing nothing | Each month | 300 | 400 | 500 | March invoice |
`;
    expect(toMarkdown(sheet, clinic())).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(clinic()));
  });

  test('an empty case says so, and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe(
      '## Later\n\n- **Look ahead:** 3 years\n\nNo amounts yet.\n',
    );
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test('an unfinished case has no differences, and comes back', () => {
    const plan = make([amount('cost', 'once', [1, '', 3], { source: '' })]);
    const text = toMarkdown(sheet, plan);
    expect(text).toBe(`## Online booking

- **What you want:** Patients book online
- **If you do nothing:** Nothing changes
- **Look ahead:** 3 years
- **Months until it works:** 0

| Amount | Kind | When | Low | Likely | High | Source |
| --- | --- | --- | --- | --- | --- | --- |
| License | Cost | Once | 1 |  | 3 |  |
`);
    expect(partsOf(fromText(sheet, text).found[0].value)).toEqual(
      partsOf(plan),
    );
  });

  test('odd text comes back as it was', () => {
    const { found } = fromText(sheet, toMarkdown(sheet, odd));
    expect(partsOf(found[0].value)).toEqual(partsOf(odd));
  });

  test('R14: a look ahead of 5 is 5 years, and "monthly" is each month', () => {
    const { found } = fromText(
      sheet,
      '## Shop\n\n- **Look ahead:** 5\n\n| Amount | When |\n| --- | --- |\n| License | monthly |\n',
    );
    expect(found[0].value).toMatchObject({
      years: '5',
      amounts: [{ name: 'License', when: 'month' }],
    });
  });

  test('AC-45: a note after the amounts is named', () => {
    const { found } = fromText(
      sheet,
      `${toMarkdown(sheet, clinic())}\nAsk them on Monday.\n`,
    );
    expect(found).toEqual([
      {
        title: 'Online booking for the clinic',
        problem: 'This is not part of a case: "Ask them on Monday."',
      },
    ]);
  });
});

describe('R12: adding several at once', () => {
  const before = make([amount('cost', 'once', 1, { name: 'One' })]);
  const add = (text, plan = before) => {
    let count = 0;
    const makeId = () => `new${(count += 1)}`;
    return addSeveral(sheet, plan, 'amounts', text, makeId);
  };
  const ROW = 'License\tCost\tEach month\t150\t160\t200\tPrice list';
  const LICENSE = amount('cost', 'month', [150, 160, 200]);

  test('AC-8: cells go under their columns, at the end', () => {
    const { item, message } = add(
      `${ROW}\nPhone\tCost of doing nothing\tyearly\t1\t2\t3\tInvoice\n`,
    );
    expect(item.amounts).toEqual([
      before.amounts[0],
      { id: 'new1', ...LICENSE },
      {
        id: 'new2',
        ...amount('nothing', 'year', [1, 2, 3], {
          name: 'Phone',
          source: 'Invoice',
        }),
      },
    ]);
    expect(message).toBe('Added 2 amounts.');
  });

  test.each([
    ['a plain list', 'License\nSales\n'],
    ['marks in front', '- License\n- Sales'],
    ['numbers in front', '1. License\n2. Sales'],
    ['Windows line breaks and empty lines', '\r\nLicense\r\n\r\n Sales \r\n'],
  ])('%s gives names, with the first kind and moment', (_, text) => {
    expect(add(text).item.amounts.slice(1)).toMatchObject([
      { name: 'License', kind: 'cost', when: 'once', low: '', source: '' },
      { name: 'Sales', kind: 'cost', when: 'once', low: '', source: '' },
    ]);
  });

  test('a mistake in a number is taken over', () => {
    const { item } = add('License\tCost\tOnce\t1,500\t-5\t=1+1');
    expect(item.amounts[1]).toMatchObject({
      low: '1,500',
      likely: '-5',
      high: '=1+1',
    });
  });

  test('a first line with the headings is left out', () => {
    const { item, message } = add(
      `Amount\tKind\tWhen\tLow\tLikely\tHigh\tSource\n${ROW}`,
    );
    expect(item.amounts.slice(1)).toEqual([{ id: 'new1', ...LICENSE }]);
    expect(message).toBe(
      'Added 1 amount. The line with the headings was left out.',
    );
  });

  test.each([
    [
      'a name that is too long',
      `${ROW}\n${'x'.repeat(81)}`,
      'Line 2: "Amount" is 81 characters. The limit is 80. Nothing was added.',
    ],
    [
      'a number that is too long',
      `${ROW}\nSales\tBenefit\tOnce\t${'1'.repeat(16)}`,
      'Line 2: "Low" is 16 characters. The limit is 15. Nothing was added.',
    ],
    [
      'a kind that is not there',
      `${ROW}\nSales\tIncome`,
      'Line 2: "Income" is not known for "Kind". It can be "Cost", "Benefit" or "Cost of doing nothing". Nothing was added.',
    ],
    [
      'an eighth cell',
      `${ROW}\n${ROW}\tmore`,
      'Line 2: There are more than 7 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 50 amounts fit, and 51 do not', () => {
    // 1 is there already.
    expect(add('More\n'.repeat(49)).item.amounts).toHaveLength(50);
    expect(add('More\n'.repeat(50))).toEqual({
      problem:
        'That would make 51 amounts. The limit is 50. Nothing was added.',
    });
  });
});

test.each([
  ['what', 200],
  ['nothing', 200],
  ['months', 10],
  ['reason', 200],
])('typing stops at the limit of "%s"', (part, limit) => {
  const next = changeField(sheet, make([]), part, 'x'.repeat(limit + 1));
  expect(next[part]).toBe('x'.repeat(limit));
});

test.each([
  ['name', 80],
  ['low', 15],
  ['likely', 15],
  ['high', 15],
  ['source', 200],
])('typing stops at the limit of "%s" in an amount', (part, limit) => {
  const plan = make([{}]);
  const text = 'x'.repeat(limit + 1);
  const next = changeRow(sheet, plan, 'amounts', 'a1', part, text);
  expect(next.amounts[0][part]).toBe('x'.repeat(limit));
});

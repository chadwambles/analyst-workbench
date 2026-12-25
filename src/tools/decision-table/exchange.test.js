import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { combinationsOf } from './combinations.js';
import { sheet } from './logic.js';

const ruleOf = (title, fields, rows) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  ...fields,
  rows: rows.map((row, index) =>
    newRow(sheet, 'rows', `${title}-${index}`, row),
  ),
});
const csv = (...rules) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { rules, selectedId: null }));
// What is in a rule, without what an import makes new.
const partsOf = (rule) => ({
  ...rule,
  id: '',
  updatedAt: '',
  rows: rule.rows.map((row) => ({ ...row, id: '' })),
});
const HEADER =
  'rule,condition 1,answers 1,condition 2,answers 2,condition 3,answers 3,condition 4,answers 4,row,outcome,when 1,when 2,when 3,when 4,in words,missing,rule number';

const shipping = ruleOf(
  'Shipping price',
  {
    condition1: 'Member',
    answers1: 'Yes, No',
    condition2: 'Order',
    answers2: 'Under 50 dollars, 50 dollars or more',
  },
  [
    { outcome: 'Free', when1: 'Yes' },
    { outcome: '5 dollars', when1: 'No', when2: 'Under 50 dollars' },
    { outcome: 'Free', when1: 'No', when2: '50 dollars or more' },
  ],
);
const odd = ruleOf(
  'Shipping price',
  {
    condition1: '=1+1',
    answers1: 'Under 1,000; 1,000 or more',
    condition3: 'Le café \u{1F680} | x',
    answers3: '-5, +3, @home',
  },
  [
    { outcome: '=SUM(A1), "all"', when1: '1,000 or more', when3: '-5' },
    { outcome: '1.10', when3: '@home' },
    { outcome: '', when2: 'Gone' },
  ],
);

describe('CSV', () => {
  test('AC-33: says each row in words, and what is missing', () => {
    const fields = {
      condition1: 'Member',
      answers1: 'Yes, No',
      condition2: 'Order',
      answers2: 'Low, High',
    };
    const open = ruleOf('Open', fields, [{ outcome: 'Free', when1: 'Yes' }]);
    const ready = ruleOf('Done', fields, [{ outcome: 'Free' }]);
    expect(csv(open, ready, ruleOf('Empty', {}, [])).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Open,Member,"Yes, No",Order,"Low, High",,,,,1,Free,Yes,,,,"Member is Yes, Order is Any",Cover every combination,1',
      'Done,Member,"Yes, No",Order,"Low, High",,,,,1,Free,,,,,"Member is Any, Order is Any",,2',
      'Empty,,,,,,,,,,,,,,,,Add a condition,3',
      '',
    ]);
  });

  test('AC-37: what goes out comes back, also with the same title', () => {
    const { found, unused, unnamed } = fromCsv(sheet, csv(shipping, odd));
    expect(found.map(({ status }) => status)).toEqual(['Ready', 'Fix a row']);
    expect(found.map(({ value }) => partsOf(value))).toEqual([
      partsOf(shipping),
      partsOf(odd),
    ]);
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('"in words" and "missing" are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'IN WORDS,Outcome,Answers 1,Condition 1,Rule,missing\nNonsense,Free,"Yes, No",Member,Shipping,Fix a row\n',
    );
    expect(unused).toEqual([]);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ detail: '1 row.', status: 'Ready' });
  });

  test('without an outcome or an answer there are no rows', () => {
    const { found } = fromCsv(
      sheet,
      'rule,condition 1,answers 1,outcome,when 1\nShipping,Member,"Yes, No",,\n',
    );
    expect(found[0]).toMatchObject({ detail: '0 rows.', status: 'Add a row' });
  });

  test('an answer that is not in the list is taken, and has to be fixed', () => {
    const { found } = fromCsv(
      sheet,
      'rule,condition 1,answers 1,outcome,when 1\nShipping,Member,"Yes, No",Free,Maybe\n',
    );
    expect(found[0].status).toBe('Fix a row');
    expect(found[0].value.rows[0].when1).toBe('Maybe');
  });

  // The spec does not say if the tool saves the word or an empty text, so this
  // looks at what the row covers.
  test.each([
    ['is every answer', 'Yes, No', [[1], [1]]],
    ['is that answer when the condition has it', 'Any, None', [[1], []]],
  ])('R14: the word "Any" %s', (_, answers, rows) => {
    const { found } = fromCsv(
      sheet,
      `rule,condition 1,answers 1,outcome,when 1\nShipping,Member,"${answers}",Free,Any\n`,
    );
    expect(combinationsOf(found[0].value).map((one) => one.rows)).toEqual(rows);
  });

  test.each([
    ['condition 1', '"Condition 1"', 60],
    ['answers 4', '"Answers 4"', 300],
    ['outcome', 'Row 2: "Outcome"', 200],
    ['when 1', 'Row 2: "When 1"', 60],
  ])('"%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `rule,${column}\nShipping,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shipping',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('200 rows fit, and 201 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `rule,outcome\n${'Shipping,Free\n'.repeat(number)}`)
        .found[0];
    expect(read(200).value.rows).toHaveLength(200);
    expect(read(201)).toEqual({
      title: 'Shipping',
      problem: 'There are 201 rows. The limit is 200.',
    });
  });
});

describe('Markdown', () => {
  test('AC-32, AC-38: is the layout of the spec, and comes back', () => {
    const text = `## Shipping price

- **Condition 1:** Member
- **Answers 1:** Yes, No
- **Condition 2:** Order
- **Answers 2:** Under 50 dollars, 50 dollars or more

| Outcome | When 1 | When 2 | When 3 | When 4 | In words |
| --- | --- | --- | --- | --- | --- |
| Free | Yes |  |  |  | Member is Yes, Order is Any |
| 5 dollars | No | Under 50 dollars |  |  | Member is No, Order is Under 50 dollars |
| Free | No | 50 dollars or more |  |  | Member is No, Order is 50 dollars or more |
`;
    expect(toMarkdown(sheet, shipping)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(shipping));
  });

  test('an empty rule says so, and comes back', () => {
    const text = toMarkdown(sheet, ruleOf('Shipping', {}, []));
    expect(text).toBe('## Shipping\n\nNo rows yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Shipping',
      status: 'Add a condition',
    });
  });

  test('odd text comes back as it was', () => {
    const { found } = fromText(sheet, toMarkdown(sheet, odd));
    expect(partsOf(found[0].value)).toEqual(partsOf(odd));
  });
});

test.each(['sample.json', 'SKILL.md'])(
  'no condition in %s has "is" or "are" of its own',
  (name) => {
    const file = readFileSync(new URL(name, import.meta.url), 'utf8');
    const conditions = [
      ...file.matchAll(/"condition\d": "(.+)"|\*\*Condition \d:\*\* (.+)/g),
    ].map(([, inSample, inSkill]) => inSample ?? inSkill);
    expect(conditions.length).toBeGreaterThan(1);
    // The tool puts "is" between a condition and its answer.
    expect(conditions.filter((words) => /\b(is|are)\b/i.test(words))).toEqual(
      [],
    );
  },
);

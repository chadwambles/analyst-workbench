import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const findingOf = (title, fields, rows) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  ...fields,
  facts: rows.map((row, index) =>
    newRow(sheet, 'facts', `${title}-${index}`, row),
  ),
});
const csv = (...findings) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { findings, selectedId: null }));
// A finding without its ids and its date, which an import makes new.
const partsOf = (finding) => ({
  ...finding,
  id: '',
  updatedAt: '',
  facts: finding.facts.map((fact) => ({ ...fact, id: '' })),
});
const HEADER =
  "finding,claim,how you know,what it can't tell you,why it matters,what to do,why the claim can stay as it is,row,what you saw,source,found,missing,finding number";

// The example under "Exports" in the spec.
const RETURNS = findingOf(
  'Free returns',
  {
    claim: 'Orders with a free return come back twice as often',
    how: 'numbers',
    limits: 'Only online orders. In March there was also a sale',
    matters: 'Each return costs us $9',
    next: 'Try a $3 fee in one state for a month',
  },
  [
    {
      text: '18 percent of orders with a free return came back',
      source: 'Return list, January to March',
    },
    {
      text: '9 percent of the other orders came back',
      source: 'Return list, January to March',
    },
  ],
);
const flagged = findingOf(
  'Shop',
  {
    claim: 'This proves that free returns caused more returns',
    how: 'asked',
    reason: 'The law changed',
  },
  [{ text: 'People send back more' }, { source: 'Survey' }],
);
const odd = findingOf(
  'Shop',
  {
    claim: '=1+1, "all"',
    how: 'watched',
    limits: '+3',
    matters: '-5',
    next: '@home',
    reason: "'quoted",
  },
  [
    { text: 'Le caf\u00e9 \u{1F680} | x', source: '1.10' },
    { text: 'x'.repeat(200), source: 'y'.repeat(80) },
    { source: '=SUM(A1)' },
    {},
  ],
);
const empty = findingOf('Empty', {}, []);

describe('CSV', () => {
  test('AC-33: a row for each fact, and one for a finding without any', () => {
    // Excel could change a text that starts with a digit, so it gets an apostrophe.
    const returns =
      'Free returns,Orders with a free return come back twice as often,Numbers we already had,Only online orders. In March there was also a sale,Each return costs us $9,Try a $3 fee in one state for a month,';
    const shop =
      'Shop,This proves that free returns caused more returns,People told us,,,,The law changed';
    const found = '"Says why: ""caused""; Too sure: ""proves""; No number"';
    expect(csv(RETURNS, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `${returns},1,'18 percent of orders with a free return came back,"Return list, January to March",,,1`,
      `${returns},2,'9 percent of the other orders came back,"Return list, January to March",,,1`,
      `${shop},1,People send back more,,${found},Write every fact,2`,
      `${shop},2,,Survey,${found},Write every fact,2`,
      'Empty,,,,,,,,,,,Write the claim,3',
      '',
    ]);
  });

  test('AC-37: what goes out comes back, also with the same title', () => {
    const findings = [RETURNS, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...findings));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Free returns', 'Ready'],
      ['Shop', 'Write every fact'],
      ['Shop', 'Write every fact'],
      ['Empty', 'Write the claim'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      findings.map(partsOf),
    );
    expect(found[0].detail).toBe('2 facts.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R17: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,What you saw,Finding\nNo number,Ready,It rained,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Write the claim');
    expect(partsOf(found[0].value)).toEqual(
      partsOf(findingOf('Shop', {}, [{ text: 'It rained' }])),
    );
  });

  test('R17: a row without a fact is a finding without facts, or an empty fact with a number', () => {
    const read = (row) =>
      fromCsv(
        sheet,
        `finding,claim,how you know,row\nShop,Half came back,test,${row}\n`,
      ).found[0];
    expect(read('')).toMatchObject({
      detail: '0 facts.',
      status: 'Add a fact',
    });
    expect(read('1')).toMatchObject({
      detail: '1 fact.',
      status: 'Write every fact',
    });
  });

  test.each([
    ['A controlled test', 'test'],
    [' a controlled TEST ', 'test'],
    ['NUMBERS we already had', 'numbers'],
    ['people told us', 'asked'],
    ['we watched it happen', 'watched'],
    ['Test', 'test'],
    ['numbers', 'numbers'],
    ['ASKED', 'asked'],
    ['watched', 'watched'],
    ['', ''],
  ])('R17: how you know, %j is read as "%s"', (typed, value) => {
    const { found } = fromCsv(sheet, `finding,how you know\nShop,${typed}\n`);
    expect(found[0].value.how).toBe(value);
  });

  test('R17: another word is a problem, with what it can be', () => {
    expect(
      fromCsv(sheet, 'finding,how you know\nShop,a guess\n').found,
    ).toEqual([
      {
        title: 'Shop',
        problem:
          '"a guess" is not known for "How you know". It can be "A controlled test", "Numbers we already had", "People told us" or "We watched it happen".',
      },
    ]);
  });

  test('R17: the parts above the facts cannot differ from row to row', () => {
    const read = (second) =>
      fromCsv(
        sheet,
        `finding,claim,what you saw\nShop,Half left,One\nShop,${second},Two\n`,
      ).found[0];
    expect(read('Half left').value.facts).toHaveLength(2);
    expect(read('Some left')).toEqual({
      title: 'Shop',
      problem: 'Rows 2 and 3 have the same title, but "claim" is different.',
    });
  });

  test.each([
    ['claim', '"Claim"', 200],
    ["what it can't tell you", '"What it can\'t tell you"', 300],
    ['why it matters', '"Why it matters"', 200],
    ['what to do', '"What to do"', 200],
    [
      'why the claim can stay as it is',
      '"Why the claim can stay as it is"',
      200,
    ],
    ['what you saw', 'Row 2: "What you saw"', 200],
    ['source', 'Row 2: "Source"', 80],
  ])('R17: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `finding,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R17: 50 facts fit, and 51 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `finding,what you saw\n${'Shop,One\n'.repeat(number)}`)
        .found[0];
    expect(read(50).value.facts).toHaveLength(50);
    expect(read(51)).toEqual({
      title: 'Shop',
      problem: 'There are 51 facts. The limit is 50.',
    });
  });
});

describe('Markdown', () => {
  test('AC-32, AC-38: is the layout of the spec, and comes back', () => {
    const text = `## Free returns

- **Claim:** Orders with a free return come back twice as often
- **How you know:** Numbers we already had
- **What it can't tell you:** Only online orders. In March there was also a sale
- **Why it matters:** Each return costs us $9
- **What to do:** Try a $3 fee in one state for a month

| What you saw | Source |
| --- | --- |
| 18 percent of orders with a free return came back | Return list, January to March |
| 9 percent of the other orders came back | Return list, January to March |
`;
    expect(toMarkdown(sheet, RETURNS)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(RETURNS));
  });

  test('an empty finding says "No facts yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo facts yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Write the claim',
    });
  });

  test('what was found is a line under the others, also with a reason', () => {
    expect(toMarkdown(sheet, flagged)).toBe(`## Shop

- **Claim:** This proves that free returns caused more returns
- **How you know:** People told us
- **Why the claim can stay as it is:** The law changed
- **Found:** Says why: "caused"; Too sure: "proves"; No number

| What you saw | Source |
| --- | --- |
| People send back more |  |
|  | Survey |
`);
  });

  test.each([
    ['odd text', odd],
    ['an unfinished finding', flagged],
  ])('AC-38: %s comes back as it was', (_, finding) => {
    const { found } = fromText(sheet, toMarkdown(sheet, finding));
    expect(partsOf(found[0].value)).toEqual(partsOf(finding));
  });
});

describe('R15: adding several at once', () => {
  // RETURNS has 2 facts already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      RETURNS,
      'facts',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.facts.slice(2);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(added('It rained\tWeather site\nOnly this\n')).toEqual([
      { id: 'new1', text: 'It rained', source: 'Weather site' },
      newRow(sheet, 'facts', 'new2', { text: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map((one) => one.text)).toEqual(['One', 'Two']);
    },
  );

  test('a number that is part of the fact stays', () => {
    expect(added('18 percent came back\n').map((one) => one.text)).toEqual([
      '18 percent came back',
    ]);
  });

  test('a first line with two headings is left out, and one heading is text', () => {
    const { item, message } = add('what you saw\tSOURCE\nOne\n');
    expect(item.facts.slice(2).map((one) => one.text)).toEqual(['One']);
    expect(message).toBe(
      'Added 1 fact. The line with the headings was left out.',
    );
    expect(added('What you saw\nOne\n').map((one) => one.text)).toEqual([
      'What you saw',
      'One',
    ]);
  });

  test.each([
    [
      'a fact that is too long',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "What you saw" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'a source that is too long',
      `Good\nOne\t${'x'.repeat(81)}`,
      'Line 2: "Source" is 81 characters. The limit is 80. Nothing was added.',
    ],
    [
      'a third cell',
      'Good\nOne\t\tmore',
      'Line 2: There are more than 2 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 50 facts fit, and one more does not', () => {
    // 2 are there already: 2 + 48 = 50.
    expect(add('Some\n'.repeat(48)).item.facts).toHaveLength(50);
    expect(add('Some\n'.repeat(49))).toEqual({
      problem: 'That would make 51 facts. The limit is 50. Nothing was added.',
    });
  });
});

test('a label with a curly apostrophe is the same label', () => {
  const text =
    '## A\n\n- **Claim:** 5 left\n- **What it can\u2019t tell you:** Only online\n';
  expect(fromText(sheet, text).found[0].value.limits).toBe('Only online');
});

import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const dictionaryOf = (title, rows) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  terms: rows.map((row, index) =>
    newRow(sheet, 'terms', `${title}-${index}`, row),
  ),
});
const csv = (...dictionaries) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { dictionaries, selectedId: null }));
const partsOf = ({ terms }) =>
  terms.map((term) => ({ ...term, id: undefined }));

const owner = 'Ann';
const shop = dictionaryOf('Shop', [
  { term: 'Customer', meaning: 'Someone who pays', owner },
  { term: 'Client', meaning: 'someone who pays.', owner },
  { term: 'customer', meaning: 'Someone who visits', owner },
  { term: 'Customer', meaning: 'Someone who pays', owner },
  { term: 'Region', meaning: 'The region', owner, keep: 'Everyone knows it' },
  {
    term: 'Order status',
    meaning: 'The status of the order',
    owner,
    codes: 'X',
  },
]);
const odd = dictionaryOf('Shop', [
  { term: '=1+1', meaning: '+3, "all"', example: '1.10', codes: 'A = B; C' },
  { term: '-5', meaning: '@home', owner: "'quoted", source: 'orders.a_b' },
  { term: 'Le café \u{1F680} | x', example: '007', keep: '**no** #1' },
  { term: '', meaning: 'No name yet' },
  {},
]);

describe('CSV', () => {
  test('AC-33: has a row for each term, with what was found', () => {
    expect(csv(shop, dictionaryOf('Empty', [])).split('\r\n')).toEqual([
      '\uFEFFdictionary,row,term,meaning,owner,example,codes,comes from,keep it because,found,missing,dictionary number',
      'Shop,1,Customer,Someone who pays,Ann,,,,,,Remove the duplicate,1',
      'Shop,2,Client,someone who pays.,Ann,,,,,"Same meaning as ""Customer""",Remove the duplicate,1',
      'Shop,3,customer,Someone who visits,Ann,,,,,Two meanings,Remove the duplicate,1',
      'Shop,4,Customer,Someone who pays,Ann,,,,,Duplicate,Remove the duplicate,1',
      'Shop,5,Region,The region,Ann,,,,Everyone knows it,Repeats the term,Remove the duplicate,1',
      'Shop,6,Order status,The status of the order,Ann,,X,,,"Repeats the term; No meaning for the code ""X""",Remove the duplicate,1',
      'Empty,,,,,,,,,,Add a term,2',
      '',
    ]);
  });

  test('"missing" is empty when it is ready', () => {
    const ready = dictionaryOf('Shop', [
      { term: 'Customer', meaning: 'Someone who pays', owner },
    ]);
    expect(csv(ready)).toContain(
      '\r\nShop,1,Customer,Someone who pays,Ann,,,,,,,1\r\n',
    );
  });

  test('AC-37: what goes out comes back, also with the same title', () => {
    const { found, unused, unnamed } = fromCsv(sheet, csv(shop, odd));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Shop', 'Remove the duplicate'],
      ['Shop', 'Name every term'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual([
      partsOf(shop),
      partsOf(odd),
    ]);
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('"found" and "missing" are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Owner,Meaning,Term,Dictionary,missing\nDuplicate,Ann,Someone who pays,Customer,Shop,Add a term\n',
    );
    expect(unused).toEqual([]);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ status: 'Ready', ready: true });
  });

  test.each([
    ['dictionary,found\nShop,Duplicate\n', '0 terms.', 'Add a term'],
    ['dictionary,row\nShop,1\n', '1 term.', 'Name every term'],
    ['dictionary,meaning\nShop,Any\nShop,\n', '1 term.', 'Name every term'],
  ])('%j gives %s', (text, detail, status) => {
    const { found } = fromCsv(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ title: 'Shop', detail, status });
  });

  test.each([
    ['term', 'Term', 80],
    ['meaning', 'Meaning', 500],
    ['owner', 'Owner', 80],
    ['example', 'Example', 200],
    ['codes', 'Codes', 1000],
    ['comes from', 'Comes from', 200],
    ['keep it because', 'Keep it because', 200],
  ])('"%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `dictionary,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `Row 2: "${name}" is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('500 terms fit, and 501 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `dictionary,term\n${'Shop,One\n'.repeat(number)}`)
        .found[0];
    expect(read(500).value.terms).toHaveLength(500);
    expect(read(501)).toEqual({
      title: 'Shop',
      problem: 'There are 501 terms. The limit is 500.',
    });
  });
});

describe('Markdown', () => {
  const HEAD = `| Term | Meaning | Owner | Example | Codes | Comes from | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
`;

  test('AC-32: is the layout of the spec, with what was found', () => {
    expect(toMarkdown(sheet, shop)).toBe(`## Shop

${HEAD}| Customer | Someone who pays | Ann |  |  |  |  |  |
| Client | someone who pays. | Ann |  |  |  |  | Same meaning as "Customer" |
| customer | Someone who visits | Ann |  |  |  |  | Two meanings |
| Customer | Someone who pays | Ann |  |  |  |  | Duplicate |
| Region | The region | Ann |  |  |  | Everyone knows it | Repeats the term |
| Order status | The status of the order | Ann |  | X |  |  | Repeats the term; No meaning for the code "X" |
`);
  });

  test('an empty dictionary says so, and comes back', () => {
    const text = toMarkdown(sheet, dictionaryOf('Shop', []));
    expect(text).toBe('## Shop\n\nNo terms yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Shop',
      status: 'Add a term',
    });
  });

  test.each([
    ['every finding', shop],
    ['odd text', odd],
  ])('AC-38: %s comes back as it was', (_, dictionary) => {
    const { found } = fromText(sheet, toMarkdown(sheet, dictionary));
    expect(found).toHaveLength(1);
    expect(partsOf(found[0].value)).toEqual(partsOf(dictionary));
  });

  test('"Found" is skipped, whatever it says', () => {
    const { found } = fromText(
      sheet,
      '## Shop\n\n| Found | Term | Meaning | Owner |\n| --- | --- | --- | --- |\n| Duplicate | Customer | Someone who pays | Ann |\n',
    );
    expect(found[0].status).toBe('Ready');
  });
});

describe('R14: adding several at once', () => {
  const add = (text, rows = []) => {
    let number = 0;
    return addSeveral(sheet, dictionaryOf('Shop', rows), 'terms', text, () => {
      number += 1;
      return `new${number}`;
    });
  };

  test('AC-8: cells go in the order of the columns, without the headings', () => {
    const { item, message } = add(
      'Term\tMeaning\tOwner\tExample\tCodes\tComes from\tKeep it because\nCustomer\tSomeone who pays\tAnn\tBo\tA = Active, X = Closed\torders\tBy law\n',
    );
    expect(message).toBe(
      'Added 1 term. The line with the headings was left out.',
    );
    expect(item.terms).toEqual([
      {
        id: 'new1',
        term: 'Customer',
        meaning: 'Someone who pays',
        owner: 'Ann',
        example: 'Bo',
        codes: 'A = Active, X = Closed',
        source: 'orders',
        keep: 'By law',
      },
    ]);
  });

  test('one heading alone is a term, and marks are taken off', () => {
    const { item } = add('Term\n- Customer\n');
    expect(item.terms.map(({ term }) => term)).toEqual(['Term', 'Customer']);
  });

  test('AC-9, AC-10: a line that is too long, or one term too many, adds nothing', () => {
    expect(add(`Customer\nClient\t${'x'.repeat(501)}`)).toEqual({
      problem:
        'Line 2: "Meaning" is 501 characters. The limit is 500. Nothing was added.',
    });
    const many = Array(499).fill({ term: 'One' });
    expect(add('Two', many).item.terms).toHaveLength(500);
    expect(add('Two\nThree', many)).toEqual({
      problem:
        'That would make 501 terms. The limit is 500. Nothing was added.',
    });
  });
});

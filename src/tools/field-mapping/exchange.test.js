import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { withRowNumbers } from '../../lib/sheet/random.js';
import { sheet } from './logic.js';
import { CUSTOMERS, mappingOf } from './testMapping.js';

const csv = (...mappings) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { mappings, selectedId: null }));
// What is in a mapping, without the ids and the time, which an import makes new.
// A new field has the place of its old field instead of the id.
const partsOf = (mapping) => {
  const { title, olds, news } = withRowNumbers(sheet, mapping);
  const withoutId = (row) => ({ ...row, id: '' });
  return { title, olds: olds.map(withoutId), news: news.map(withoutId) };
};

const odd = mappingOf(
  [
    ['=SUM(A1), "all"', { limit: '007', codes: '=A, B', why: '+3; or "more"' }],
    ['Caf\u00e9 \u{1F680} | x', { limit: '1.50', codes: '-', why: "'quoted" }],
    ['Same', { limit: 'abc' }],
    ['Same', { limit: '1,000' }],
    ['2', { codes: 'A = Active, X = "Closed"' }],
    ['x'.repeat(80), { codes: 'y'.repeat(1000), why: 'z'.repeat(200) }],
  ],
  [
    ['@home', { required: 'yes', from: 1, rule: '=1+1' }],
    ['-5', { from: 4, limit: '1000000', codes: '01, 1.10' }],
    ['1.10', { from: 5 }],
    ['x'.repeat(80), { from: 6, codes: 'y'.repeat(1000) }],
    ['Name', { from: 2, rule: 'z'.repeat(1000) }],
    ['name', { from: 3 }],
  ],
);
const unfinished = mappingOf(
  [['Name'], ['', { codes: 'A' }]],
  [
    ['', { from: 2 }],
    ['Fax', { required: 'yes' }],
    ['', { rule: 'Always NL' }],
  ],
);
const onlyOld = mappingOf([['Phone']], [], 'Old');

describe('CSV', () => {
  test('AC-31: a row for each old field, then each new one, and one for an empty mapping', () => {
    // An apostrophe keeps a spreadsheet from changing a text. If "1. Name" needs
    // one is up to the shared code, so this looks past it.
    const lines = csv(CUSTOMERS, mappingOf([], [], 'Empty'), onlyOld)
      .replace(/(^|,)'/gm, '$1')
      .split('\r\n');
    expect(lines).toEqual([
      '\uFEFFmapping,row,old field,old length,old codes,left behind because,new field,required,length,codes,comes from,rule,missing,mapping number',
      'Customers,old field 1,Name,60,,,,,,,,,,1',
      'Customers,old field 2,State,1,"A = Active, X = Closed",,,,,,,,,1',
      'Customers,old field 3,Fax,20,,Nobody uses it,,,,,,,,1',
      'Customers,new field 1,,,,,Full name,Yes,80,,1. Name,,,1',
      'Customers,new field 2,,,,,Status,Yes,10,"Active, Closed",2. State,"A becomes Active, X becomes Closed",,1',
      'Customers,new field 3,,,,,Country,Yes,2,,,Always NL,,1',
      'Empty,,,,,,,,,,,,Add the new fields,2',
      'Old,old field 1,Phone,,,,,,,,,,Add the new fields,3',
      '',
    ]);
  });

  test('R14: a length is a number, without an apostrophe', () => {
    const lines = csv(CUSTOMERS).split('\r\n');
    expect(lines[1]).toMatch(/^Customers,old field 1,Name,60,/);
    expect(lines[4]).toMatch(/^Customers,new field 1,,,,,Full name,Yes,80,/);
  });

  test('AC-35: what goes out comes back, also with the same title', () => {
    const mappings = [CUSTOMERS, odd, CUSTOMERS, unfinished, onlyOld];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...mappings));
    expect(found.map(({ value }) => value && partsOf(value))).toEqual(
      mappings.map(partsOf),
    );
    expect(found.map(({ status }) => status)).toEqual([
      'Ready',
      'Say it once',
      'Ready',
      'Name every field',
      'Add the new fields',
    ]);
    expect(found[0].detail).toBe('3 old fields, 3 new fields.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  // The third row of the mapping is on row 4 of the file.
  const withFrom = (from, first = 'Name') =>
    fromCsv(
      sheet,
      `mapping,row,old field,new field,comes from\nShop,old field 1,${first},,\nShop,old field 2,Phone,,\nShop,new field 1,,Tel,${from}\n`,
    ).found[0];

  test.each(['2', '2. Phone', 'Phone', 'phone'])(
    'R14: "%s" is old field 2',
    (from) => {
      const { value } = withFrom(from);
      expect(value.news[0].from).toBe(value.olds[1].id);
    },
  );

  test('R14: an empty "Comes from" is nothing', () => {
    expect(withFrom('').value.news[0].from).toBe('');
  });

  test.each(['Gone', '3', '0', '3. Gone'])(
    'R14: "%s" is not in the mapping, and the row is named',
    (from) => {
      const { problem, value } = withFrom(from);
      expect(problem).toMatch(/^Row 4: /);
      expect(problem).toContain(`"${from}"`);
      expect(value).toBeUndefined();
    },
  );

  test('R14: a name that two old fields have needs its number', () => {
    const { problem } = withFrom('Phone', 'Phone');
    expect(problem).toMatch(/^Row 4: /);
    const { value } = withFrom('2. Phone', 'Phone');
    expect(value.news[0].from).toBe(value.olds[1].id);
  });

  const withRequired = (required) =>
    fromCsv(sheet, `mapping,new field,required\nShop,Tel,${required}\n`)
      .found[0];

  test.each([
    ['Yes', 'yes'],
    ['YES', 'yes'],
    ['yes', 'yes'],
    ['y', 'yes'],
    ['Y', 'yes'],
    ['No', 'no'],
    ['nO', 'no'],
    ['n', 'no'],
    ['N', 'no'],
    ['', 'no'],
    ['  ', 'no'],
  ])('R14: "%s" under "Required" is read as "%s"', (typed, required) => {
    expect(withRequired(typed).value.news).toMatchObject([
      { name: 'Tel', required },
    ]);
  });

  test('R14: anything else under "Required" is named', () => {
    const { problem, value } = withRequired('maybe');
    expect(problem).toMatch(/^Row 2: .*"maybe"/);
    expect(value).toBeUndefined();
  });

  test('R14: "missing" is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,New Field,Mapping\nReady,Tel,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0]).toMatchObject({
      title: 'Shop',
      status: 'Add the old fields',
    });
  });

  test('R14: a row without a field gives a mapping without fields', () => {
    const { found } = fromCsv(sheet, 'mapping,old field,new field\nShop,,\n');
    expect(found[0].value).toMatchObject({ title: 'Shop', olds: [], news: [] });
    expect(found[0].status).toBe('Add the new fields');
  });

  test.each([
    ['old field', '"Old field"', 80],
    ['old length', '"Old length"', 10],
    ['old codes', '"Old codes"', 1000],
    ['left behind because', '"Left behind because"', 200],
    ['new field', '"New field"', 80],
    ['length', '"Length"', 10],
    ['codes', '"Codes"', 1000],
    ['rule', '"Rule"', 1000],
  ])('"%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `mapping,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `Row 2: ${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test.each([
    ['olds', 'old field', 'old fields'],
    ['news', 'new field', 'new fields'],
  ])('200 %s fit, and 201 do not', (table, column, words) => {
    const read = (number) =>
      fromCsv(sheet, `mapping,${column}\n${'Shop,Some\n'.repeat(number)}`)
        .found[0];
    expect(read(200).value[table]).toHaveLength(200);
    expect(read(201)).toEqual({
      title: 'Shop',
      problem: `There are 201 ${words}. The limit is 200.`,
    });
  });
});

describe('Markdown', () => {
  test('AC-30, AC-36: is the layout of the spec, and comes back', () => {
    const text = `## Customers

### Old fields

| Old field | Old length | Old codes | Left behind because |
| --- | --- | --- | --- |
| Name | 60 |  |  |
| State | 1 | A = Active, X = Closed |  |
| Fax | 20 |  | Nobody uses it |

### New fields

| New field | Required | Length | Codes | Comes from | Rule |
| --- | --- | --- | --- | --- | --- |
| Full name | Yes | 80 |  | 1. Name |  |
| Status | Yes | 10 | Active, Closed | 2. State | A becomes Active, X becomes Closed |
| Country | Yes | 2 |  |  | Always NL |
`;
    expect(toMarkdown(sheet, CUSTOMERS)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(CUSTOMERS));
  });

  test('an empty mapping says "No new fields yet.", and comes back', () => {
    const text = toMarkdown(sheet, mappingOf());
    expect(text).toBe('## Customers\n\nNo new fields yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Customers',
      status: 'Add the new fields',
    });
  });

  test.each([
    ['odd text', odd],
    ['an unfinished mapping', unfinished],
    ['a mapping with only old fields', onlyOld],
  ])('%s comes back as it was', (_, mapping) => {
    const { found } = fromText(sheet, toMarkdown(sheet, mapping));
    expect(partsOf(found[0].value)).toEqual(partsOf(mapping));
  });
});

describe('R12: adding several at once', () => {
  const add = (table, text) => {
    let count = 0;
    const makeId = () => `new${(count += 1)}`;
    return addSeveral(sheet, CUSTOMERS, table, text, makeId);
  };

  test('old fields come in with every column', () => {
    const { item } = add(
      'olds',
      'Phone\t20\tM = Mobile, L\tNot used since 2019\nRemarks\n',
    );
    expect(item.olds.slice(3)).toEqual([
      {
        id: 'new1',
        name: 'Phone',
        limit: '20',
        codes: 'M = Mobile, L',
        why: 'Not used since 2019',
      },
      { id: 'new2', name: 'Remarks', limit: '', codes: '', why: '' },
    ]);
  });

  test('new fields find their old field by name or number', () => {
    const { item } = add(
      'news',
      'Email\tYes\t80\tA, B\tfax\tIn lower case\nTel\t\t\t\t3\nBox\tNo\t\t\t3. Fax\n',
    );
    expect(item.news.slice(3)).toEqual([
      {
        id: 'new1',
        name: 'Email',
        required: 'yes',
        limit: '80',
        codes: 'A, B',
        from: 'o3',
        rule: 'In lower case',
      },
      {
        id: 'new2',
        name: 'Tel',
        required: 'no',
        limit: '',
        codes: '',
        from: 'o3',
        rule: '',
      },
      {
        id: 'new3',
        name: 'Box',
        required: 'no',
        limit: '',
        codes: '',
        from: 'o3',
        rule: '',
      },
    ]);
  });

  test.each(['- Phone\n* Remarks\n', '1. Phone\r\n2. Remarks\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      for (const table of ['olds', 'news']) {
        const { item } = add(table, text);
        expect(item[table].slice(3).map(({ name }) => name)).toEqual([
          'Phone',
          'Remarks',
        ]);
      }
    },
  );

  // The words above the columns on the screen.
  test.each([
    ['olds', 'Old field\tLength\tCodes\tLeft behind because', '1 old field'],
    ['olds', 'old field\tlength', '1 old field'],
    [
      'news',
      'New field\tRequired\tLength\tCodes\tComes from\tRule',
      '1 new field',
    ],
  ])(
    'in %s, a line with the headings is left out: %j',
    (table, line, words) => {
      const { item, message } = add(table, `${line}\nPhone\n`);
      expect(item[table].slice(3).map(({ name }) => name)).toEqual(['Phone']);
      expect(message).toBe(
        `Added ${words}. The line with the headings was left out.`,
      );
    },
  );

  test('one heading alone is a field', () => {
    const { item } = add('olds', 'Old field\nPhone\n');
    expect(item.olds.slice(3).map(({ name }) => name)).toEqual([
      'Old field',
      'Phone',
    ]);
  });

  test.each([
    ['a name that is too long', 'olds', `Good\n${'x'.repeat(81)}`],
    ['a length that is too long', 'olds', 'Good\nPhone\t12345678901'],
    ['a fifth cell', 'olds', 'Good\nPhone\t20\tM\tOld\tmore'],
    ['an old field that is not there', 'news', 'Good\nTel\t\t\t\tGone'],
    ['a "Required" that is not known', 'news', 'Good\nTel\tmaybe'],
    ['a seventh cell', 'news', 'Good\nTel\tNo\t20\tM\t1\tRule\tmore'],
  ])('AC-9: %s is named, and nothing is added', (_, table, text) => {
    const { problem, item } = add(table, text);
    expect(problem).toMatch(/^Line 2: .* Nothing was added\.$/);
    expect(item).toBeUndefined();
  });

  test.each([
    ['olds', 'old fields'],
    ['news', 'new fields'],
  ])('AC-10: 200 %s fit, and 201 do not', (table, words) => {
    // 3 are there already.
    expect(add(table, 'Some\n'.repeat(197)).item[table]).toHaveLength(200);
    expect(add(table, 'Some\n'.repeat(198))).toEqual({
      problem: `That would make 201 ${words}. The limit is 200. Nothing was added.`,
    });
  });
});

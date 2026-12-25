import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { sheet } from './logic.js';
import { inspectionOf, openedWith, ORDERS } from './testInspection.js';

const HEADER =
  'inspection,file,rows in it,one row is,row,about,found,question,answer,column,kind,empty,different,lowest,highest,missing,inspection number';
const csv = (...inspections) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { inspections, selectedId: null }));
// What is in one, without what an import makes new.
const partsOf = (inspection) => ({
  ...inspection,
  id: '',
  updatedAt: '',
  questions: inspection.questions.map((row) => ({ ...row, id: '' })),
  columns: inspection.columns.map((row) => ({ ...row, id: '' })),
});

const odd = inspectionOf(
  [
    ['=SUM(A1), "all"', '+3; or "more"', '-5', '@home'],
    ['Caf\u00e9 \u{1F680} | x', "'quoted", '007', '1.10'],
    ['x'.repeat(80), 'y'.repeat(200), 'z'.repeat(200), 'a'.repeat(200)],
    ['Same', '', '', ''],
    ['Same', '', '', ''],
  ],
  [
    ['=1+1', 'text', '0', '3'],
    ['Day', 'date', '12', '340', '2027-05-03', '2027-06-30'],
    ['Price', 'number', '0', '88', '-2,50', '1,234.50'],
    ['Post code', 'code', '0', '5'],
    ['Paid', 'yesno', '0', '2'],
    ['Size', 'mixed', '1', '9'],
    ['Old', 'none', '340', '0'],
  ],
  { file: '=may.csv', size: '340', one: '- "one", or two' },
);
const empty = inspectionOf();

describe('CSV', () => {
  test('AC-32: a row for each question, then for each column, or one for neither', () => {
    const small = inspectionOf(
      [
        ['Paid', 'Some are blank.', 'What is blank?', 'Not yet'],
        ['Paid', '', 'Who, or what, pays?'],
      ],
      [['Paid', 'yesno', '0', '2']],
      { title: 'May', file: 'may, new.csv', size: '25', one: 'one order' },
    );
    expect(csv(small, { ...empty, title: 'Empty' }).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'May,"may, new.csv",25,one order,question 1,Paid,Some are blank.,What is blank?,Not yet,,,,,,,Ask the owner,1',
      'May,"may, new.csv",25,one order,question 2,Paid,,"Who, or what, pays?",,,,,,,,Ask the owner,1',
      'May,"may, new.csv",25,one order,column 1,,,,,Paid,Yes or no,0,2,,,Ask the owner,1',
      'Empty,,,,,,,,,,,,,,,Open a file,2',
      '',
    ]);
  });

  test('"missing" is empty for a Ready one', () => {
    const [, ...lines] = csv(openedWith([])).trimEnd().split('\r\n');
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(line).toMatch(/,,1$/);
  });

  test('AC-36: what goes out comes back, also with the same title', () => {
    const all = [ORDERS, odd, ORDERS, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...all));
    expect(found.map(({ value }) => value && partsOf(value))).toEqual(
      all.map(partsOf),
    );
    expect(found.map(({ status }) => status)).toEqual([
      'Ready',
      'Write every question',
      'Ready',
      'Open a file',
    ]);
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test.each([
    ['Number', 'number'],
    ['DATE', 'date'],
    ['yes OR no', 'yesno'],
    ['code', 'code'],
    [' Text ', 'text'],
    ['mIXED', 'mixed'],
    ['none', 'none'],
    ['', ''],
  ])('R15: "%s" under "Kind" is read as "%s"', (typed, kind) => {
    const { found } = fromCsv(
      sheet,
      `inspection,column,kind\nMay,Price,${typed}\n`,
    );
    expect(found[0].value.columns).toMatchObject([{ name: 'Price', kind }]);
  });

  test('R15: any other kind is named, and the inspection is left out', () => {
    const { found } = fromCsv(
      sheet,
      'inspection,column,kind\nMay,Price,Money\n',
    );
    expect(found).toHaveLength(1);
    expect(found[0].title).toBe('May');
    expect(found[0].problem).toContain(
      'Row 2: "Money" is not known for "Kind".',
    );
    expect(found[0].value).toBeUndefined();
  });

  test('R15: "missing" is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Question,Inspection\nReady,Who made it?,May\n',
    );
    expect(unused).toEqual([]);
    expect(found[0]).toMatchObject({
      title: 'May',
      detail: '1 question, 0 columns.',
      status: 'Open a file',
    });
  });

  test('R15: a row without a question or a column has neither', () => {
    const { found } = fromCsv(
      sheet,
      'inspection,file,one row is,question,column\nMay,may.csv,one order,,\n',
    );
    expect(found[0].value).toMatchObject({
      file: 'may.csv',
      one: 'one order',
      questions: [],
      columns: [],
    });
  });

  test.each([
    ['file', '"File"', 100],
    ['rows in it', '"Rows in it"', 10],
    ['one row is', '"One row is"', 80],
    ['about', 'Row 2: "About"', 80],
    ['found', 'Row 2: "Found"', 200],
    ['question', 'Row 2: "Question"', 200],
    ['answer', 'Row 2: "Answer"', 200],
    ['column', 'Row 2: "Column"', 80],
    ['empty', 'Row 2: "Empty"', 10],
    ['different', 'Row 2: "Different"', 10],
    ['lowest', 'Row 2: "Lowest"', 40],
    ['highest', 'Row 2: "Highest"', 40],
  ])('"%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `inspection,${column}\nMay,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'May',
      problem: `${name} is ${limit + 1} characters. The most is ${limit}.`,
    });
  });

  test.each([
    ['question', 'questions', 200],
    ['column', 'columns', 100],
  ])('no more than fit under "%s"', (column, table, most) => {
    const read = (number) =>
      fromCsv(sheet, `inspection,${column}\n${'May,red\n'.repeat(number)}`)
        .found[0];
    expect(read(most).value[table]).toHaveLength(most);
    expect(read(most + 1)).toEqual({
      title: 'May',
      problem: `There are ${most + 1} ${table}. The most is ${most}.`,
    });
  });
});

describe('Markdown', () => {
  test('AC-31, AC-37: is the layout of the spec, and comes back', () => {
    const text = `## Orders of May

- **File:** orders.csv
- **Rows in it:** 340
- **One row is:** one order

### Questions

| About | Found | Question | Answer |
| --- | --- | --- | --- |
| Price | 3 of 340 values are no number, such as "abc" in row 12. | What should they be? | They are gifts, so 0 |

### Columns

| Column | Kind | Empty | Different | Lowest | Highest |
| --- | --- | --- | --- | --- | --- |
| Order | Number | 0 | 340 | 1001 | 1340 |
| Price | Number | 0 | 88 | 2.50 | 180 |
`;
    expect(toMarkdown(sheet, ORDERS)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      status: 'Ready',
      detail: '1 question, 2 columns.',
    });
    expect(partsOf(found[0].value)).toEqual(partsOf(ORDERS));
  });

  test('fields without text are left out', () => {
    expect(
      toMarkdown(sheet, inspectionOf([], [], { one: 'one order', size: ' ' })),
    ).toBe('## Orders of May\n\n- **One row is:** one order\n');
  });

  test('an empty one says so, and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Orders of May\n\nNo questions yet.\n');
    const { found } = fromText(sheet, text);
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test.each([
    ['odd text', odd],
    ['a clean file', openedWith([])],
    ['questions without a file', inspectionOf([['Price', '', 'Why?']])],
  ])('%s comes back as it was', (_, inspection) => {
    const { found } = fromText(sheet, toMarkdown(sheet, inspection));
    expect(partsOf(found[0].value)).toEqual(partsOf(inspection));
  });
});

describe('R13: adding several at once', () => {
  const add = (text) => {
    let count = 0;
    const makeId = () => `new${(count += 1)}`;
    return addSeveral(sheet, ORDERS, 'questions', text, makeId);
  };
  const added = (text) =>
    add(text)
      .item.questions.slice(1)
      .map(({ about, found, ask, answer }) => [about, found, ask, answer]);

  test.each([
    [
      'AC-8: cells are in the order of the columns',
      'Price\tSome are 0.\tIs that right?\tYes\nOrder\t\tWho made it?\t\n',
      [
        ['Price', 'Some are 0.', 'Is that right?', 'Yes'],
        ['Order', '', 'Who made it?', ''],
      ],
    ],
    [
      'marks in front go',
      '- Price\r\n2. Order\r\n\r\n',
      [
        ['Price', '', '', ''],
        ['Order', '', '', ''],
      ],
    ],
    [
      'the same one twice, and a formula',
      'Price\nPrice\n=1+1\n',
      [
        ['Price', '', '', ''],
        ['Price', '', '', ''],
        ['=1+1', '', '', ''],
      ],
    ],
  ])('%s', (_, text, questions) => {
    expect(added(text)).toEqual(questions);
  });

  test('a first line with the headings is left out, and that is said', () => {
    const text = 'About\tFound\tQuestion\tAnswer\nPrice\t\tWhy?\t\n';
    expect(added(text)).toEqual([['Price', '', 'Why?', '']]);
    expect(add(text).message).toBe(
      'Added 1 question. The line with the headings was left out.',
    );
  });

  test.each([
    [
      'one that is too long',
      `Price\n${'x'.repeat(81)}\n`,
      'Line 2: "About" is 81 characters. The most is 80. Nothing was added.',
    ],
    [
      'a fifth cell',
      'a\tb\tc\td\te\n',
      'Line 1: There are more than 4 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 200 questions fit, and 201 do not', () => {
    // 1 is there already.
    expect(add('Price\n'.repeat(199)).item.questions).toHaveLength(200);
    expect(add('Price\n'.repeat(200))).toEqual({
      problem:
        'That would make 201 questions. The most is 200. Nothing was added.',
    });
  });
});

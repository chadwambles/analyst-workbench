import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const requestOf = (title, fields, rows) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  ...fields,
  questions: rows.map((row, index) =>
    newRow(sheet, 'questions', `${title}-${index}`, row),
  ),
});
const csv = (...requests) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { requests, selectedId: null }));
// A request without its ids and its date, which an import makes new.
const partsOf = (request) => ({
  ...request,
  id: '',
  updatedAt: '',
  questions: request.questions.map((question) => ({ ...question, id: '' })),
});
const HEADER =
  'request,who is asking,what you will decide,who decides,answers needed by,what you already have,why there is no decision,row,question,which part of the data,keep it because,found,missing,request number';

// The example under "Exports" in the spec.
const OHIO = requestOf(
  'Late deliveries in Ohio',
  {
    asker: 'Support lead',
    decision: 'Whether to add a second delivery company',
    decider: 'Operations manager',
    by: 'June 1, 2027',
    have: "The monthly report, but it doesn't say why orders were late",
  },
  [
    {
      text: 'How many orders arrived late each week?',
      part: 'Orders in Ohio, January to April',
    },
    {
      text: 'Which delivery company handled the late orders?',
      part: 'The same orders',
    },
  ],
);
const flagged = requestOf(
  'Shop',
  { by: 'ASAP', none: 'The state asks for this' },
  [
    {
      text: 'Can you send me all the data and why it changed?',
      keep: 'The auditor asks',
    },
    { text: 'Sales by region', part: 'everything' },
  ],
);
const odd = requestOf(
  'Shop',
  {
    asker: '=1+1, "all"',
    decision: '+3',
    decider: '-5',
    by: '@home',
    have: "'quoted",
    none: '007',
  },
  [
    { text: 'Le caf\u00e9 \u{1F680} | x', part: '1.10' },
    { text: 'x'.repeat(200), part: 'y'.repeat(200), keep: 'z'.repeat(200) },
    { part: '=SUM(A1)' },
    {},
  ],
);
const empty = requestOf('Empty', {}, []);

describe('CSV', () => {
  test('AC-35: a row for each question, and one for a request without any', () => {
    expect(csv(OHIO, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `Late deliveries in Ohio,Support lead,Whether to add a second delivery company,Operations manager,"'June 1, 2027","The monthly report, but it doesn't say why orders were late",,1,How many orders arrived late each week?,"Orders in Ohio, January to April",,,,1`,
      `Late deliveries in Ohio,Support lead,Whether to add a second delivery company,Operations manager,"'June 1, 2027","The monthly report, but it doesn't say why orders were late",,2,Which delivery company handled the late orders?,The same orders,,,,1`,
      'Shop,,,,ASAP,,The state asks for this,1,Can you send me all the data and why it changed?,,The auditor asks,"Asks for data; Asks for everything: ""all the data""; Two questions",Ask a question,2',
      'Shop,,,,ASAP,,The state asks for this,2,Sales by region,everything,,"Asks for data; Asks for everything: ""everything""",Ask a question,2',
      'Empty,,,,,,,,,,,,Add a question,3',
      '',
    ]);
  });

  test('AC-39: what goes out comes back, also with the same title', () => {
    const requests = [OHIO, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...requests));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Late deliveries in Ohio', 'Ready'],
      ['Shop', 'Ask a question'],
      ['Shop', 'Write every question'],
      ['Empty', 'Add a question'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      requests.map(partsOf),
    );
    expect(found[0].detail).toBe('2 questions.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R18: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,Question,Request\nTwo questions,Ready,Sales by region,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Ask a question');
    expect(partsOf(found[0].value)).toEqual(
      partsOf(requestOf('Shop', {}, [{ text: 'Sales by region' }])),
    );
  });

  test('R18: a row without a question is an empty request, or an empty question with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `request,row,found\nShop,${row},Asks for data\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 questions.',
      status: 'Add a question',
    });
    expect(read('1')).toMatchObject({
      detail: '1 question.',
      status: 'Write every question',
    });
  });

  test('R18: the parts above the questions cannot differ from row to row', () => {
    const read = (second) =>
      fromCsv(
        sheet,
        `request,who decides,question\nShop,Owner,One\nShop,${second},Two\n`,
      ).found[0];
    expect(read('Owner').value.decider).toBe('Owner');
    expect(read('Baker')).toEqual({
      title: 'Shop',
      problem:
        'Rows 2 and 3 have the same title, but "who decides" is different.',
    });
  });

  test.each([
    ['who is asking', '"Who is asking"', 80],
    ['what you will decide', '"What you will decide"', 200],
    ['who decides', '"Who decides"', 80],
    ['answers needed by', '"Answers needed by"', 40],
    ['what you already have', '"What you already have"', 200],
    ['why there is no decision', '"Why there is no decision"', 200],
    ['question', 'Row 2: "Question"', 200],
    ['which part of the data', 'Row 2: "Which part of the data"', 200],
    ['keep it because', 'Row 2: "Keep it because"', 200],
  ])('R18: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `request,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R18: 50 questions fit, and 51 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `request,question\n${'Shop,One\n'.repeat(number)}`)
        .found[0];
    expect(read(50).value.questions).toHaveLength(50);
    expect(read(51)).toEqual({
      title: 'Shop',
      problem: 'There are 51 questions. The limit is 50.',
    });
  });
});

describe('Markdown', () => {
  test('AC-34, AC-40: is the layout of the spec, and comes back', () => {
    const text = `## Late deliveries in Ohio

- **Who is asking:** Support lead
- **What you will decide:** Whether to add a second delivery company
- **Who decides:** Operations manager
- **Answers needed by:** June 1, 2027
- **What you already have:** The monthly report, but it doesn't say why orders were late

| Question | Which part of the data | Keep it because | Found |
| --- | --- | --- | --- |
| How many orders arrived late each week? | Orders in Ohio, January to April |  |  |
| Which delivery company handled the late orders? | The same orders |  |  |
`;
    expect(toMarkdown(sheet, OHIO)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(OHIO));
  });

  test('an empty request says "No questions yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo questions yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add a question',
    });
  });

  test('says what was found, also with a reason', () => {
    expect(toMarkdown(sheet, flagged)).toBe(`## Shop

- **Answers needed by:** ASAP
- **Why there is no decision:** The state asks for this

| Question | Which part of the data | Keep it because | Found |
| --- | --- | --- | --- |
| Can you send me all the data and why it changed? |  | The auditor asks | Asks for data; Asks for everything: "all the data"; Two questions |
| Sales by region | everything |  | Asks for data; Asks for everything: "everything" |
`);
  });

  test.each([
    ['odd text', odd],
    ['an unfinished request', flagged],
  ])('AC-40: %s comes back as it was', (_, request) => {
    const { found } = fromText(sheet, toMarkdown(sheet, request));
    expect(partsOf(found[0].value)).toEqual(partsOf(request));
  });
});

describe('R16: adding several at once', () => {
  // OHIO has 2 questions already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      OHIO,
      'questions',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.questions.slice(2);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(added('Why so late?\tOhio\tWe know\nOnly this\n')).toEqual([
      { id: 'new1', text: 'Why so late?', part: 'Ohio', keep: 'We know' },
      newRow(sheet, 'questions', 'new2', { text: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map((one) => one.text)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const { item, message } = add('question\tWHICH part of the data\nOne\n');
    expect(item.questions.slice(2).map((one) => one.text)).toEqual(['One']);
    expect(message).toBe(
      'Added 1 question. The line with the headings was left out.',
    );
    expect(added('Question\nOne\n').map((one) => one.text)).toEqual([
      'Question',
      'One',
    ]);
  });

  test.each([
    [
      'a question that is too long',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "Question" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'a fourth cell',
      'Good\nOne\t\t\tmore',
      'Line 2: There are more than 3 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 50 questions fit, and one more does not', () => {
    // 2 are there already: 2 + 48 = 50.
    expect(add('Some\n'.repeat(48)).item.questions).toHaveLength(50);
    expect(add('Some\n'.repeat(49))).toEqual({
      problem:
        'That would make 51 questions. The limit is 50. Nothing was added.',
    });
  });
});

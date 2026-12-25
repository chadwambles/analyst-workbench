import { describe, expect, test } from 'vitest';
import { changeField, changeRow, isSavedWork } from '../../lib/sheet/work.js';
import {
  counts,
  nextStep,
  questionList,
  sheet,
  STATUS,
  toAsk,
  withFindings,
} from './logic.js';
import { inspectionOf, openedWith, ORDERS, PRICE } from './testInspection.js';

const goToQuestion = (number, part) => ({
  action: `Go to question ${number}`,
  goTo: { row: `q${number}`, part },
});
const OPEN_A_FILE = {
  message: 'Which file do you want to look into? It stays on this device.',
  action: 'Open a CSV file',
  goTo: { press: 'Open a CSV file' },
};
const SAY_ONE = {
  message:
    'What is one row in this file: an order, a line of an order, or something else?',
  action: 'Go to one row',
  goTo: { part: 'one' },
};
const noText = (number) => ({
  message: `Question ${number} has no text. What do you want to know?`,
  ...goToQuestion(number, 'ask'),
});
const noAnswer = (number) => ({
  message: `Question ${number} has no answer yet. Who knows this data?`,
  ...goToQuestion(number, 'answer'),
});

const DONE = ['Price', '', 'Is 0 right?', 'Yes'];
const OPEN = ['Price', '', 'Is 0 right?', ''];
const NO_TEXT = ['Price', 'Some are 0.', '', ''];

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'inspections',
    item: 'inspection',
    items: 'inspections',
    untitled: 'Untitled inspection',
    column: 'inspection',
    ready: 'Ready',
    fields: {
      file: { name: 'file', limit: 100 },
      size: { name: 'rows in it', limit: 10 },
      one: { name: 'one row is', limit: 80 },
    },
    tables: {
      questions: {
        item: 'question',
        items: 'questions',
        limit: 200,
        parts: {
          about: { name: 'about', limit: 80 },
          found: { name: 'found', limit: 200 },
          ask: { name: 'question', limit: 200 },
          answer: { name: 'answer', limit: 200 },
        },
      },
      columns: {
        item: 'column',
        items: 'columns',
        limit: 100,
        parts: {
          name: { name: 'column', limit: 80 },
          kind: {
            name: 'kind',
            choices: {
              number: 'Number',
              date: 'Date',
              yesno: 'Yes or no',
              code: 'Code',
              text: 'Text',
              mixed: 'Mixed',
              none: 'None',
            },
          },
          empty: { name: 'empty', limit: 10 },
          different: { name: 'different', limit: 10 },
          lowest: { name: 'lowest', limit: 40 },
          highest: { name: 'highest', limit: 40 },
        },
      },
    },
  });
  // The order of the columns in the CSV.
  expect(Object.keys(sheet.fields)).toEqual(['file', 'size', 'one']);
  expect(Object.keys(sheet.tables)).toEqual(['questions', 'columns']);
  expect(Object.keys(sheet.tables.questions.parts)).toEqual([
    'about',
    'found',
    'ask',
    'answer',
  ]);
  expect(Object.keys(sheet.tables.columns.parts)).toEqual([
    'name',
    'kind',
    'empty',
    'different',
    'lowest',
    'highest',
  ]);
});

test('the statuses have the words of the spec', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Open a file',
      'Say what one row is',
      'Write every question',
      'Ask the owner',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    ['a new one', inspectionOf(), 'Open a file', OPEN_A_FILE],
    [
      'no file comes before everything else',
      inspectionOf([NO_TEXT, OPEN]),
      'Open a file',
      OPEN_A_FILE,
    ],
    [
      'no file, with all the rest filled in',
      inspectionOf([DONE], [], { file: 'a.csv', size: '3', one: 'one order' }),
      'Open a file',
      OPEN_A_FILE,
    ],
    [
      'AC-26: nothing under "One row is"',
      openedWith([NO_TEXT, OPEN], { one: '' }),
      'Say what one row is',
      SAY_ONE,
    ],
    [
      'only spaces under "One row is"',
      openedWith([], { one: '   ' }),
      'Say what one row is',
      SAY_ONE,
    ],
    [
      'AC-23: the second question has no text',
      openedWith([DONE, NO_TEXT, NO_TEXT]),
      'Write every question',
      noText(2),
    ],
    [
      'a question without text comes before one without an answer',
      openedWith([OPEN, NO_TEXT]),
      'Write every question',
      noText(2),
    ],
    [
      'a question of only spaces, with an answer',
      openedWith([['Price', 'Some are 0.', '  ', 'Yes']]),
      'Write every question',
      noText(1),
    ],
    [
      'AC-23: the second question has no answer',
      openedWith([DONE, OPEN, OPEN]),
      'Ask the owner',
      noAnswer(2),
    ],
    [
      'an answer of only spaces',
      openedWith([['Price', '', 'Is 0 right?', '   ']]),
      'Ask the owner',
      noAnswer(1),
    ],
  ])('%s', (_, inspection, status, next) => {
    expect(sheet.status(inspection)).toBe(status);
    expect(nextStep(inspection)).toEqual(next);
  });

  test.each([
    ['AC-22: a clean file', openedWith([])],
    ['AC-25: an answer to every question', openedWith([DONE, DONE])],
    [
      'nothing under "About" and "Found"',
      openedWith([['', '', 'What is it?', 'A gift']]),
    ],
    ['odd text', openedWith([['=1+1', '-', '?', '0']], { one: '@' })],
  ])('is Ready with %s', (_, inspection) => {
    expect(sheet.status(inspection)).toBe('Ready');
    expect(nextStep(inspection)).toBeNull();
  });
});

describe('R4: the counts', () => {
  const column = ['Price', 'number'];
  test.each([
    ['nothing', [], [], ['0 columns', '0 questions', '0 not answered']],
    [
      'one of each',
      [OPEN],
      [column],
      ['1 column', '1 question', '1 not answered'],
    ],
    [
      'one with an answer, one with spaces, and one without text',
      [DONE, ['', '', 'Why?', '  '], NO_TEXT],
      [column, column],
      ['2 columns', '3 questions', '2 not answered'],
    ],
  ])('%s', (_, questions, columns, words) => {
    const all = counts(inspectionOf(questions, columns));
    expect(all.map(({ id }) => id)).toEqual(['columns', 'questions', 'open']);
    expect(all.map(({ count, words: after }) => `${count} ${after}`)).toEqual(
      words,
    );
  });
});

describe('R7: what a file gives an inspection', () => {
  const RESULT = {
    rows: 25,
    columns: [
      {
        name: 'Order',
        kind: 'number',
        empty: '0',
        different: '25',
        lowest: '1001',
        highest: '1025',
      },
      {
        name: 'Paid',
        kind: 'yesno',
        empty: '1',
        different: '2',
        lowest: '',
        highest: '',
      },
    ],
    questions: [
      {
        about: 'Paid',
        found: '1 of 25 rows is empty, such as row 7.',
        ask: 'What does empty mean here: unknown, none or forgotten?',
      },
    ],
  };
  const asking = (number) => ({
    ...RESULT,
    questions: Array.from({ length: number }, (_, i) => ({
      about: `Field ${i + 1}`,
      found: 'It has no heading.',
      ask: 'What is in it?',
    })),
  });
  const open = (inspection, fileName = 'orders.csv', result = RESULT) => {
    let count = 0;
    const makeId = () => `new${(count += 1)}`;
    return withFindings(inspection, fileName, result, makeId);
  };
  const untitled = inspectionOf([], [], { title: 'Untitled inspection' });

  test('AC-11: it gets the name, the rows, the columns and the questions', () => {
    const { item, message } = open(untitled);
    expect(message).toBe('');
    expect(item).toMatchObject({
      id: 'inspection',
      title: 'orders',
      file: 'orders.csv',
      size: '25',
      one: '',
      columns: RESULT.columns,
      questions: [{ ...RESULT.questions[0], answer: '' }],
    });
    expect(sheet.status(item)).toBe('Say what one row is');
    // Every row has an id of its own, and the work can be saved.
    const ids = [...item.columns, ...item.questions].map(({ id }) => id);
    expect(new Set(ids).size).toBe(3);
    expect(isSavedWork(sheet, { inspections: [item], selectedId: null })).toBe(
      true,
    );
  });

  test('AC-17: my own questions stay, and the new ones come after them', () => {
    const own = inspectionOf([DONE, NO_TEXT], [], { one: 'one order' });
    const { item } = open(own);
    expect(item.questions.slice(0, 2)).toEqual(own.questions);
    expect(item.questions.slice(2)).toMatchObject(RESULT.questions);
    expect(item.questions).toHaveLength(3);
    expect(item.one).toBe('one order');
  });

  test.each([
    ['orders.csv', 'orders'],
    ['May.2027.csv', 'May.2027'],
    ['csv orders', 'csv orders'],
    ['Caf\u00e9 \u{1F680}.csv', 'Caf\u00e9 \u{1F680}'],
    // A title is never empty (R2).
    ['.csv', 'Untitled inspection'],
  ])('the file "%s" gives the title "%s"', (fileName, title) => {
    expect(open(untitled, fileName).item.title).toBe(title);
  });

  test('a title that I gave it stays', () => {
    expect(open(inspectionOf()).item.title).toBe('Orders of May');
  });

  test('a very long name of a file fits in what is saved', () => {
    const { item } = open(untitled, `${'x'.repeat(200)}.csv`);
    expect(item.title.length).toBeLessThanOrEqual(80);
    expect(item.file.length).toBeLessThanOrEqual(100);
    expect(item.file).toContain('x'.repeat(80));
  });

  test('200 questions fit, and of 201 the first 200 are kept', () => {
    const all = open(untitled, 'orders.csv', asking(200));
    expect(all.message).toBe('');
    expect(all.item.questions).toHaveLength(200);

    const more = open(untitled, 'orders.csv', asking(201));
    expect(more.message).toBe('Only the first 200 questions were kept.');
    expect(more.item.questions).toHaveLength(200);
    expect(more.item.questions.at(-1).about).toBe('Field 200');
  });

  test('my own questions count for the 200, and none of them goes', () => {
    const own = inspectionOf([DONE, DONE]);
    expect(open(own, 'orders.csv', asking(198)).message).toBe('');
    const { item, message } = open(own, 'orders.csv', asking(199));
    expect(message).toBe('Only the first 200 questions were kept.');
    expect(item.questions).toHaveLength(200);
    expect(item.questions.slice(0, 2)).toEqual(own.questions);
    expect(item.questions.at(-1).about).toBe('Field 198');
  });

  test('a clean file adds no questions', () => {
    const { item, message } = open(untitled, 'orders.csv', asking(0));
    expect(item.questions).toEqual([]);
    expect(message).toBe('');
  });
});

describe('R11: to ask the owner', () => {
  const LINE =
    'Price: 3 of 340 values are no number, such as "abc" in row 12. What should they be?';

  test.each([
    ['every part', [PRICE], [LINE]],
    [
      'nothing under "About"',
      [['', 'Every row is empty.', 'Is it still used?']],
      ['Every row is empty. Is it still used?'],
    ],
    [
      'nothing under "Found"',
      [['Price', '', 'Is it still used?']],
      ['Price: Is it still used?'],
    ],
    ['only a question', [['', '', 'Who made it?']], ['Who made it?']],
    [
      'only spaces count as empty',
      [['  ', ' ', 'Who made it?', '  ']],
      ['Who made it?'],
    ],
    [
      'AC-24: those with an answer or without text are left out',
      [PRICE, DONE, NO_TEXT, ['', '', 'Who made it?']],
      [LINE, 'Who made it?'],
    ],
    [
      'the same one twice',
      [OPEN, OPEN],
      ['Price: Is 0 right?', 'Price: Is 0 right?'],
    ],
    ['AC-25: every question has an answer', [DONE], []],
    ['no questions', [], []],
  ])('%s', (_, questions, lines) => {
    expect(toAsk(openedWith(questions))).toEqual(lines);
  });

  // An empty line under the first one is up to the tool.
  const linesOf = (inspection) =>
    questionList(inspection)
      .split('\n')
      .filter((line) => line !== '');

  test('AC-24: the copy is a numbered list, without gaps', () => {
    expect(
      linesOf(openedWith([PRICE, DONE, ['', '', 'Who made it?'], OPEN])),
    ).toEqual([
      'Questions about orders.csv',
      `1. ${LINE}`,
      '2. Who made it?',
      '3. Price: Is 0 right?',
    ]);
  });

  test('without a file it has the title', () => {
    expect(linesOf(inspectionOf([OPEN]))).toEqual([
      'Questions about Orders of May',
      '1. Price: Is 0 right?',
    ]);
  });

  test('symbols in it are shown as typed', () => {
    expect(
      linesOf(
        openedWith([['unit_price', 'Some say *new*.', 'Is <b> right?']], {
          file: 'orders_may.csv',
        }),
      ),
    ).toEqual([
      'Questions about orders\\_may.csv',
      '1. unit\\_price: Some say \\*new\\*. Is \\<b\\> right?',
    ]);
  });
});

test.each([
  ['file', 100],
  ['one', 80],
])('typing stops at the limit of "%s"', (part, limit) => {
  const next = changeField(sheet, ORDERS, part, 'x'.repeat(limit + 1));
  expect(next[part]).toBe('x'.repeat(limit));
});

test.each([
  ['about', 80],
  ['found', 200],
  ['ask', 200],
  ['answer', 200],
])('typing stops at the limit of "%s"', (part, limit) => {
  const long = 'x'.repeat(limit + 1);
  const next = changeRow(sheet, ORDERS, 'questions', 'q1', part, long);
  expect(next.questions[0][part]).toBe('x'.repeat(limit));
});

test('nothing changes the inspection it is given', () => {
  const inspection = openedWith([DONE, OPEN, NO_TEXT]);
  const before = structuredClone(inspection);
  sheet.status(inspection);
  nextStep(inspection);
  counts(inspection);
  toAsk(inspection);
  questionList(inspection);
  withFindings(
    inspection,
    'new.csv',
    { rows: 1, columns: [], questions: [{ about: '', found: '', ask: 'a' }] },
    () => 'new',
  );
  expect(inspection).toEqual(before);
});

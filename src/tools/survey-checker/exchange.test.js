import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { MUSEUM, MUSEUM_TEXT, surveyOf } from './testSurvey.js';

const csv = (...surveys) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { surveys, selectedId: null }));
// The questions without their ids, which an import makes new.
const partsOf = ({ questions }) =>
  questions.map((question) => ({ ...question, id: '' }));
const HEADER =
  'survey,row,question,kind,answers,keep it because,found,missing,survey number';

const flagged = surveyOf([
  {
    text: 'How great is the price and quality?',
    kind: 'several',
    answers: '18-25, 25-34, 40+',
    keep: 'We ask this every year',
  },
  {
    text: 'How was the food, or the drink?',
    kind: 'scale',
    answers: 'Very good; Good; Bad, or worse',
  },
  { text: 'What did you buy?', answers: 'Bread, Cake' },
]);
const odd = surveyOf([
  { text: '=1+1, "all"', answers: '+3; -5' },
  { text: "'quoted", answers: '1, 2', keep: '@home' },
  { text: 'Le caf\u00e9 \u{1F680} | x', kind: 'words', keep: '007' },
  { text: 'x'.repeat(300), answers: 'y'.repeat(1000), keep: 'z'.repeat(200) },
  { kind: 'scale' },
  {},
]);
const empty = surveyOf([], 'Empty');

describe('CSV', () => {
  test('AC-36: a row for each question, and one for a survey without any', () => {
    expect(csv(MUSEUM, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'After a visit to the museum,1,How did you get here?,Choose one,"On foot, Bike, Car, Bus or train, Other",,,,1',
      'After a visit to the museum,2,How old are you?,Choose one,"Under 18, 18-34, 35-64, 65 or older",,,,1',
      'After a visit to the museum,3,How was the wait at the door?,Scale,"Very good, Good, Okay, Bad, Very bad",,,,1',
      'After a visit to the museum,4,Which day did you come?,Choose one,"Saturday, Sunday",We are only open on those two days,No way out,,1',
      'After a visit to the museum,5,What would have made it better?,In their own words,,,,,1',
      `Shop,1,How great is the price and quality?,Choose all that apply,"'18-25, 25-34, 40+",We ask this every year,"Gives the answer away: ""how great""; Two things; Ranges overlap; Gap in the ranges",Even out the scale,2`,
      'Shop,2,"How was the food, or the drink?",Scale,"Very good; Good; Bad, or worse",,Uneven scale,Even out the scale,2',
      'Shop,3,What did you buy?,Choose one,"Bread, Cake",,No way out,Even out the scale,2',
      'Empty,,,,,,,Add a question,3',
      '',
    ]);
  });

  test('AC-40: what goes out comes back, also with the same title', () => {
    const surveys = [MUSEUM, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...surveys));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['After a visit to the museum', 'Ready'],
      ['Shop', 'Even out the scale'],
      ['Shop', 'Write every question'],
      ['Empty', 'Add a question'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      surveys.map(partsOf),
    );
    expect(found[0].detail).toBe('5 questions.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R19: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'Found,ANSWERS,missing,Question,Survey\nUneven scale,"Bread, Cake",Ready,What did you buy?,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Add a way out');
    expect(partsOf(found[0].value)).toEqual([
      newRow(sheet, 'questions', '', {
        text: 'What did you buy?',
        answers: 'Bread, Cake',
      }),
    ]);
  });

  test('R19: a row without a question is an empty survey, or an empty question with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `survey,row,found\nShop,${row},Uneven scale\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 questions.',
      status: 'Add a question',
    });
    expect(read('1')).toMatchObject({
      detail: '1 question.',
      status: 'Write every question',
    });
  });

  test('R19: without a number, neighbors with the same title are one survey', () => {
    const { found } = fromCsv(
      sheet,
      'survey,question\nShop,One\nShop,Two\nGym,Three\nShop,Four\n',
    );
    expect(found.map(({ title, detail }) => [title, detail])).toEqual([
      ['Shop', '2 questions.'],
      ['Gym', '1 question.'],
      ['Shop', '1 question.'],
    ]);
  });

  test.each([
    ['Choose one', 'one'],
    ['choose ALL that fit', 'several'],
    ['SCALE', 'scale'],
    ['in their own words', 'words'],
    ['one', 'one'],
    ['Several', 'several'],
    ['open', 'words'],
    [' Open ', 'words'],
    ['', 'one'],
    ['  ', 'one'],
  ])('R19: the kind %j is read as "%s"', (typed, kind) => {
    const { found } = fromCsv(
      sheet,
      `survey,question,kind\nShop,Why?,${typed}\n`,
    );
    expect(found[0].value.questions[0].kind).toBe(kind);
  });

  test('R19: another kind is a problem, with what it can be', () => {
    expect(
      fromCsv(sheet, 'survey,kind\nShop,Scale\nShop,maybe\n').found,
    ).toEqual([
      {
        title: 'Shop',
        problem:
          'Row 3: "maybe" is not known for "Kind". It can be "Choose one", "Choose all that apply", "Scale" or "In their own words".',
      },
    ]);
  });

  test.each([
    ['question', 'Question', 300],
    ['answers', 'Answers', 1000],
    ['keep it because', 'Keep it because', 200],
  ])('R19: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `survey,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `Row 2: "${name}" is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R19: 60 questions fit, and 61 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `survey,question\n${'Shop,Why?\n'.repeat(number)}`)
        .found[0];
    expect(read(60).value.questions).toHaveLength(60);
    expect(read(61)).toEqual({
      title: 'Shop',
      problem: 'There are 61 questions. The limit is 60.',
    });
  });
});

describe('Markdown', () => {
  test('AC-35, AC-41: is the layout of the spec, and comes back', () => {
    expect(toMarkdown(sheet, MUSEUM)).toBe(MUSEUM_TEXT);
    const { found } = fromText(sheet, MUSEUM_TEXT);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(MUSEUM));
  });

  test('an empty survey says "No questions yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo questions yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add a question',
    });
  });

  test.each([
    ['odd text', odd],
    ['an unfinished survey', flagged],
  ])('AC-41: %s comes back as it was', (_, survey) => {
    const { found } = fromText(sheet, toMarkdown(sheet, survey));
    expect(partsOf(found[0].value)).toEqual(partsOf(survey));
  });
});

describe('R17: adding several at once', () => {
  // MUSEUM has 5 questions already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      MUSEUM,
      'questions',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const textsOf = (text) =>
    add(text)
      .item.questions.slice(5)
      .map((question) => question.text);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      add(
        'What did you buy?\tSEVERAL\tBread, Cake\tOnly those two\nWhy?\n',
      ).item.questions.slice(5),
    ).toEqual([
      {
        id: 'new1',
        text: 'What did you buy?',
        kind: 'several',
        answers: 'Bread, Cake',
        keep: 'Only those two',
      },
      newRow(sheet, 'questions', 'new2', { text: 'Why?' }),
    ]);
  });

  test.each(['- Why?\n* How?\n', '1. Why?\r\n2. How?\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(textsOf(text)).toEqual(['Why?', 'How?']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    expect(add('question\tKIND\nWhy?\n').message).toBe(
      'Added 1 question. The line with the headings was left out.',
    );
    expect(textsOf('Question\nWhy?\n')).toEqual(['Question', 'Why?']);
  });

  test.each([
    [
      'a question that is too long',
      `Why?\n${'x'.repeat(301)}`,
      'Line 2: "Question" is 301 characters. The limit is 300. Nothing was added.',
    ],
    [
      'another kind',
      'Why?\nHow?\tmaybe',
      'Line 2: "maybe" is not known for "Kind". It can be "Choose one", "Choose all that apply", "Scale" or "In their own words". Nothing was added.',
    ],
    [
      'a fifth cell',
      `Why?\nHow?${'\t'.repeat(4)}more`,
      'Line 2: There are more than 4 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 60 questions fit, and one more does not', () => {
    // 5 + 55 = 60.
    expect(add('Why?\n'.repeat(55)).item.questions).toHaveLength(60);
    expect(add('Why?\n'.repeat(56))).toEqual({
      problem:
        'That would make 61 questions. The limit is 60. Nothing was added.',
    });
  });
});

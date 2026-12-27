import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { foundWords, isNoDay, linesOf, noDecisionWords } from './findings.js';
import { counts, linesAt, nextStep, sheet, STATUS } from './logic.js';
import { requestText } from './request.js';

const LATE = { text: 'How many orders arrived late?' };
const WHICH = { text: 'Which company brought them?' };
const DATA = { text: 'Sales by region' };
const ALL = { text: 'What is in all the data?' };
const TWO = { text: 'How many were late and why?' };
const REASON = 'The auditor asks for it';
const DONE = {
  decision: 'Whether to add a second delivery company',
  decider: 'Operations manager',
  by: 'June 1, 2027',
  have: 'Nothing yet',
};
const NONE = { ...DONE, decision: '', decider: '', none: 'The state asks' };

// A request with these questions. Their ids are q1, q2.
const requestOf = (rows, fields = DONE) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  ...fields,
  questions: rows.map((row, index) =>
    newRow(sheet, 'questions', `q${index + 1}`, row),
  ),
});
const statusOf = (rows, fields) => sheet.status(requestOf(rows, fields));

const ASKS_DATA = 'Asks for data. What do you want to know from it?';
const asksAll = (words) =>
  `Asks for everything: "${words}". What is the least data that would answer it?`;
const ASKS_TWO = 'Looks like two questions. Ask them one at a time.';
const find = (text, part = '') => linesOf({ text, part });

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'requests',
    item: 'request',
    items: 'requests',
    untitled: 'Untitled request',
    column: 'request',
    ready: 'Ready',
    fields: {
      asker: { name: 'who is asking', limit: 80 },
      decision: { name: 'what you will decide', limit: 200 },
      decider: { name: 'who decides', limit: 80 },
      by: { name: 'answers needed by', limit: 40 },
      have: { name: 'what you already have', limit: 200 },
      none: { name: 'why there is no decision', limit: 200 },
    },
    tables: {
      questions: {
        item: 'question',
        items: 'questions',
        limit: 50,
        parts: {
          text: { name: 'question', limit: 200 },
          part: { name: 'which part of the data', limit: 200 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['questions']);
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add a question',
      'Write every question',
      'Ask a question',
      'Narrow it down',
      'Split the question',
      'Remove the duplicate',
      'Name the decision',
      'Say who decides',
      'Say by when',
      'Say what you have',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test('a request without questions asks for one', () => {
    expect(statusOf([])).toBe('Add a question');
    expect(nextStep(requestOf([]))).toEqual({
      message: 'What do you want to know?',
      action: 'Add a question',
      goTo: 'questions',
    });
  });

  test.each([
    [
      'R1',
      { text: '' },
      'Write every question',
      'Question 2 has no text. What do you want to know?',
      'text',
    ],
    [
      'AC-11',
      { text: ' \n ' },
      'Write every question',
      'Question 2 has no text. What do you want to know?',
      'text',
    ],
    [
      'AC-12',
      DATA,
      'Ask a question',
      'Question 2 asks for data. What do you want to know from it?',
      'text',
    ],
    [
      'AC-13',
      { text: 'Can you send me the orders?' },
      'Ask a question',
      'Question 2 asks for data. What do you want to know from it?',
      'text',
    ],
    [
      'AC-15',
      ALL,
      'Narrow it down',
      'Question 2 says "all the data". What is the least data that would answer it?',
      'text',
    ],
    [
      'AC-15',
      { ...WHICH, part: 'all the data' },
      'Narrow it down',
      'Question 2 says "all the data". What is the least data that would answer it?',
      'part',
    ],
    [
      'AC-16',
      TWO,
      'Split the question',
      'Question 2 looks like two questions in one. Can you split it?',
      'text',
    ],
  ])('%s: with %j it is "%s"', (_, question, status, message, part) => {
    const request = requestOf([LATE, question]);
    expect(sheet.status(request)).toBe(status);
    expect(nextStep(request)).toEqual({
      message,
      action: 'Go to question 2',
      goTo: { row: 'q2', part },
    });
  });

  test('AC-17: the same words twice are named, and the later one is gone to', () => {
    const request = requestOf([
      LATE,
      WHICH,
      { text: 'Where were they?' },
      { text: ' how many ORDERS  arrived late? ' },
    ]);
    expect(sheet.status(request)).toBe('Remove the duplicate');
    expect(nextStep(request)).toEqual({
      message: 'Questions 1 and 4 are the same. Which one stays?',
      action: 'Go to question 4',
      goTo: { row: 'q4', part: 'text' },
    });
    expect(statusOf([LATE, { text: 'How many orders arrived late' }])).toBe(
      'Ready',
    );
  });

  test.each([
    [
      'AC-19',
      { decision: '' },
      'Name the decision',
      'What will you decide with the answers?',
      'Go to the decision',
      'decision',
    ],
    [
      'AC-19',
      { decision: '   ' },
      'Name the decision',
      'What will you decide with the answers?',
      'Go to the decision',
      'decision',
    ],
    [
      'AC-19',
      { decision: 'Nice to know', decider: '' },
      'Name the decision',
      'The decision says "Nice to know". What will you do differently once you know?',
      'Go to the decision',
      'decision',
    ],
    [
      'AC-21',
      { decider: ' ' },
      'Say who decides',
      'Who makes this decision?',
      'Go to who decides',
      'decider',
    ],
    [
      'R1',
      { by: ' ' },
      'Say by when',
      'What day do you need the answers by?',
      'Go to the day',
      'by',
    ],
    [
      'AC-22',
      { by: 'ASAP' },
      'Say by when',
      '"ASAP" is not a date. What day do you need the answers by?',
      'Go to the day',
      'by',
    ],
    [
      'AC-23',
      { have: ' ' },
      'Say what you have',
      'What do you already have, such as a report or an older export? If you have nothing, write "Nothing yet".',
      'Go to what you have',
      'have',
    ],
  ])('%s: with %j it is "%s"', (_, parts, status, message, action, part) => {
    const request = requestOf([LATE], { ...DONE, ...parts });
    expect(sheet.status(request)).toBe(status);
    expect(nextStep(request)).toEqual({ message, action, goTo: { part } });
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [LATE, LATE, TWO, ALL, DATA, { text: '' }];
    // Each time the last one is taken out, until one is left.
    const statuses = rows.map((_, taken) =>
      statusOf(rows.slice(0, rows.length - taken), {}),
    );
    expect(statuses).toEqual([
      'Write every question',
      'Ask a question',
      'Narrow it down',
      'Split the question',
      'Remove the duplicate',
      'Name the decision',
    ]);
  });

  test('the parts of the request are asked for in order', () => {
    const fields = {};
    const statuses = ['decision', 'decider', 'by', 'have'].map((part) => {
      const status = statusOf([LATE], { ...fields });
      fields[part] = DONE[part];
      return status;
    });
    expect(statuses).toEqual([
      'Name the decision',
      'Say who decides',
      'Say by when',
      'Say what you have',
    ]);
    expect(statusOf([LATE], fields)).toBe('Ready');
  });

  test('within a status, the first question with the problem counts', () => {
    expect(nextStep(requestOf([LATE, DATA, DATA])).goTo).toEqual({
      row: 'q2',
      part: 'text',
    });
  });

  test('AC-29: a complete request is ready, without a callout', () => {
    const request = requestOf([LATE, WHICH]);
    expect(sheet.status(request)).toBe('Ready');
    expect(nextStep(request)).toBeNull();
  });
});

describe('R7: a reason why there is no decision', () => {
  test('AC-20: nothing is asked about the decision, and the day still is', () => {
    expect(statusOf([LATE], NONE)).toBe('Ready');
    expect(statusOf([LATE], { ...NONE, by: '' })).toBe('Say by when');
    expect(statusOf([LATE], { ...NONE, none: '  ' })).toBe('Name the decision');
  });

  test('R11: it also closes a decision that is none', () => {
    const request = requestOf([LATE], { ...DONE, decision: 'Nice to know' });
    expect(sheet.status(request)).toBe('Name the decision');
    expect(sheet.status({ ...request, none: REASON })).toBe('Ready');
  });
});

describe('R8: a request for data', () => {
  test.each(
    'send give export pull get share provide show run make create build prepare extract download email'.split(
      ' ',
    ),
  )('AC-13: "Can you %s" hands something over', (verb) => {
    expect(find(`Can you ${verb} the orders?`)).toEqual([ASKS_DATA]);
  });

  test.each([
    'Could you send me the orders?',
    'Would you please send me the orders?',
    'Will you send me the orders?',
    'Please can you send me the orders?',
    'Hi can you send me the orders?',
    'Hello could you please send me the orders?',
    'CAN YOU SEND ME THE ORDERS?',
    'Can you send me the orders',
    'Can you show me how many orders were late?',
  ])('AC-13: %s', (text) => {
    expect(find(text)).toEqual([ASKS_DATA]);
  });

  test.each([
    'Sales by region',
    'Know the weekends',
    'Tell me about the orders',
    'Somehow we lost orders',
    'Whatever sales there are',
    'Island sales by month',
    'We discuss how sales went',
    // Three words in between.
    'I want to know by next Monday how many came',
  ])('AC-12, AC-14: there is no question in "%s"', (text) => {
    expect(find(text)).toEqual([ASKS_DATA]);
  });

  test.each(
    'how what which who whose where when why whether if do does did is are was were can could will would should has have had'.split(
      ' ',
    ),
  )('AC-12: a text that starts with "%s" is a question', (word) => {
    expect(find(`${word} orders late`)).toEqual([]);
  });

  test.each([
    'know',
    'learn',
    'find out',
    'understand',
    'see',
    'tell',
    'check',
    'decide',
    'wonder',
  ])('AC-14: "%s whether" has a question in it', (verb) => {
    expect(find(`We want to ${verb} whether weekends are slower`)).toEqual([]);
  });

  test.each('how what which who whose where when why whether if'.split(' '))(
    'AC-14: "know %s" has a question in it',
    (word) => {
      expect(find(`I want to know ${word} orders came late`)).toEqual([]);
    },
  );

  test.each([
    'How many sales did each region have',
    'HOW MANY SALES',
    'I want to know if weekends are slower',
    'I want to know for sure whether weekends are slower',
    'Sales by region?',
    'Can you tell me the number of late orders?',
    'Can customers send us orders?',
    'Did you send the orders?',
  ])('AC-12, AC-14: "%s" is a question', (text) => {
    expect(find(text)).toEqual([]);
  });

  test('a question without text has nothing to find', () => {
    expect(find('')).toEqual([]);
    expect(find('  ')).toEqual([]);
  });
});

describe('R9: asking for everything', () => {
  test.each([
    'all the data',
    'all data',
    'all of the data',
    'all our data',
    'all your data',
    'all the fields',
    'all fields',
    'all the columns',
    'all columns',
    'every column',
    'every field',
    'all the tables',
    'all tables',
    'the whole table',
    'the whole database',
    'the entire table',
    'the entire database',
    'full export',
    'complete export',
    'full dump',
    'data dump',
    'raw data',
    'everything',
    'anything you have',
    'whatever you have',
    'all you have',
    'just in case',
  ])('AC-15: "%s" is everything, in either column', (words) => {
    expect(find(`What is in ${words}?`)).toEqual([asksAll(words)]);
    expect(find(LATE.text, `Ohio, ${words}`)).toEqual([asksAll(words)]);
  });

  test.each([
    'What is in the data?',
    'What is in all the databases?',
    'What is in every row?',
    'What is in the full exports?',
    'What did everyone buy?',
    'Did all orders arrive?',
  ])('%s', (text) => {
    expect(find(text)).toEqual([]);
  });

  test('any letter case counts', () => {
    expect(statusOf([{ text: 'What is in ALL The Data?' }])).toBe(
      'Narrow it down',
    );
  });

  test('the first one in the text is named, and the question comes first', () => {
    expect(find('Does everything come from raw data?')).toEqual([
      asksAll('everything'),
    ]);
    expect(find('What is in the raw data?', 'everything')).toEqual([
      asksAll('raw data'),
    ]);
  });
});

describe('R10: two questions in one', () => {
  test.each([
    'How many were late and why?',
    'How many were late? Which ones?',
    'Was it late or was it lost?',
  ])('AC-16: %s', (text) => {
    expect(find(text)).toEqual([ASKS_TWO]);
  });

  test.each([
    ['How many orders and returns were there?', ''],
    ['How many were late??', ''],
    [LATE.text, 'Ohio and why?'],
  ])('AC-16: "%s" with the part "%s" is one', (text, part) => {
    expect(find(text, part)).toEqual([]);
  });
});

test('AC-24: there is a line for each finding, in order, and words for the CSV', () => {
  const text = 'Can you send me all the data and why it changed?';
  expect(find(text)).toEqual([ASKS_DATA, asksAll('all the data'), ASKS_TWO]);
  expect(foundWords({ text, part: '' })).toBe(
    'Asks for data; Asks for everything: "all the data"; Two questions',
  );
  expect(foundWords({ ...LATE, part: '' })).toBe('');
});

describe('R11: a decision that is none', () => {
  test.each([
    'just in case',
    'nice to know',
    'nice to have',
    'good to know',
    'for information',
    'for your information',
    'FYI',
    'curious',
    'curiosity',
    'no decision',
    'nothing yet',
    'not sure yet',
    "don't know yet",
    'to be decided',
    'TBD',
  ])('AC-19: "%s" is no decision', (words) => {
    expect(noDecisionWords(words)).toBe(words);
    expect(noDecisionWords(`It is just ${words.toUpperCase()}.`)).toBe(
      words.toUpperCase(),
    );
  });

  test.each([
    '',
    'Whether to add a second delivery company',
    'Whether it is good to have two companies',
    'Curiously, whether to stop',
    'Which information to print',
    'Whether no decisions are late',
    'Which nice to have features to drop',
    'Whether to fund the curious kids program',
  ])('"%s" is not in the list', (text) => {
    expect(noDecisionWords(text)).toBe('');
  });
});

describe('R12: a day that is none', () => {
  test.each([
    'asap',
    'as soon as possible',
    'soon',
    'now',
    'today if possible',
    'urgent',
    'urgently',
    'whenever',
    'whenever you can',
    'when you can',
    'no rush',
    'no hurry',
    'tbd',
    'later',
    'yesterday',
    'right away',
    'immediately',
  ])('AC-22: "%s" is no day', (words) => {
    for (const text of [
      words,
      words.toUpperCase(),
      `  ${words} `,
      `${words}.`,
      `${words}!`,
    ]) {
      expect(isNoDay(text), text).toBe(true);
    }
  });

  test.each([
    '',
    'June 1',
    'June 1, 2027',
    'before the board meeting on May 3',
    'ASAP, before June 1',
    'today',
    'tomorrow',
    'sooner',
    'February 30',
  ])('AC-22: "%s" is taken as it is', (text) => {
    expect(isNoDay(text)).toBe(false);
  });
});

describe('R13: a reason to keep it', () => {
  test.each([
    ['Ask a question', DATA],
    ['Narrow it down', ALL],
    ['Split the question', TWO],
  ])('AC-18: with a reason it is no longer "%s"', (status, question) => {
    expect(statusOf([{ ...question, keep: '   ' }])).toBe(status);
    expect(statusOf([{ ...question, keep: REASON }])).toBe('Ready');
  });

  test('AC-18: the findings stay', () => {
    expect(linesOf({ ...DATA, part: '', keep: REASON })).toEqual([ASKS_DATA]);
  });

  test('a duplicate can stay with a reason beside the second one', () => {
    const kept = { ...LATE, keep: REASON };
    expect(statusOf([LATE, kept])).toBe('Ready');
    expect(statusOf([kept, LATE])).toBe('Remove the duplicate');
  });

  test('a question that is kept is passed over', () => {
    expect(
      nextStep(requestOf([{ ...DATA, keep: REASON }, { text: 'Returns' }]))
        .goTo,
    ).toEqual({ row: 'q2', part: 'text' });
  });

  test('a reason does not stand in for a question', () => {
    expect(statusOf([{ text: '', keep: REASON }])).toBe('Write every question');
  });

  test('a reason on a question without findings changes nothing', () => {
    expect(statusOf([{ ...LATE, keep: REASON }])).toBe('Ready');
  });
});

describe('R4: the counts', () => {
  test.each([
    ['zero is still shown', [], ['0 questions', '0 to change']],
    ['one is "1 question"', [LATE], ['1 question', '0 to change']],
    [
      // To change are 2 to 6. The fifth has two findings, and the last is kept.
      'each question to change counts once',
      [
        LATE,
        LATE,
        { text: ' ' },
        DATA,
        { text: 'Can you send me all the data?' },
        TWO,
        { ...ALL, keep: REASON },
      ],
      ['7 questions', '5 to change'],
    ],
  ])('%s', (_, rows, words) => {
    // What is missing above the table does not count.
    expect(
      counts(requestOf(rows, {})).map((one) => `${one.count} ${one.words}`),
    ).toEqual(words);
  });
});

describe('R15: the request to send', () => {
  const linesFor = (rows, fields) =>
    requestText({ ...requestOf(rows, fields), title: 'Late in Ohio' })
      .trimEnd()
      .split('\n');

  test('AC-26: has every part in order', () => {
    expect(
      linesFor([{ ...LATE, part: 'orders in Ohio, January to April' }, WHICH], {
        ...DONE,
        asker: 'Support lead',
      }),
    ).toEqual([
      'Late in Ohio',
      '',
      'What we want to know',
      '1. How many orders arrived late? Data needed: orders in Ohio, January to April.',
      '2. Which company brought them?',
      '',
      'What we will decide: Whether to add a second delivery company',
      'Who decides: Operations manager',
      'Answers needed by: June 1, 2027',
      'What we already have: Nothing yet',
      'Who is asking: Support lead',
    ]);
  });

  test('AC-27: what is empty is left out, and so are the reasons to keep', () => {
    expect(
      linesFor(
        [{ text: ' ', part: 'Ohio' }, { ...DATA, keep: REASON }, WHICH],
        { have: '  ', by: 'June 1' },
      ),
    ).toEqual([
      'Late in Ohio',
      '',
      'What we want to know',
      '1. Sales by region.',
      '2. Which company brought them?',
      '',
      'Answers needed by: June 1',
    ]);
  });

  test('AC-28: a reason stands in for the decision and who decides', () => {
    const text = requestText(
      requestOf([LATE], {
        ...DONE,
        decision: 'Nice to know',
        none: 'The state asks',
      }),
    );
    expect(text).toContain('No decision: The state asks');
    expect(text).not.toContain('Nice to know');
    expect(text).not.toContain('Who decides');
    expect(text).not.toContain('Operations manager');
    expect(text).toContain('Answers needed by: June 1, 2027');
  });

  test.each([
    ['How many were late', '', 'How many were late?'],
    ['HOW many were late', '', 'HOW many were late?'],
    ['Can you send me the orders', '', 'Can you send me the orders?'],
    ['I want to know if it was late', '', 'I want to know if it was late.'],
    ['Somehow it broke', '', 'Somehow it broke.'],
    ['Count them!', '', 'Count them!'],
    ['Sales by region.', '', 'Sales by region.'],
    ['Why?', 'orders in Ohio', 'Why? Data needed: orders in Ohio.'],
    ['Why?', 'orders in Ohio.', 'Why? Data needed: orders in Ohio.'],
    ['Why', 'the late ones!', 'Why? Data needed: the late ones!'],
    ['Why?', '  ', 'Why?'],
  ])('%j with the part %j is "%s"', (text, part, line) => {
    expect(linesFor([{ text, part }])[3]).toBe(`1. ${line}`);
  });

  test('there is nothing to send while no question has text', () => {
    expect(requestText(requestOf([]))).toBe('');
    expect(requestText(requestOf([{ text: ' ', part: 'Ohio' }]))).toBe('');
  });
});

test('R14: the same question twice is found too, and a reason keeps it', () => {
  const asked = (...questions) => ({
    questions: questions.map((question) => ({
      ...newRow(sheet, 'questions', 'one'),
      ...question,
    })),
  });
  expect(linesAt(asked(LATE, WHICH, LATE), 2)).toEqual([
    'The same as question 1.',
  ]);
  expect(linesAt(asked(LATE, WHICH, LATE), 0)).toEqual([]);
  expect(linesAt(asked(LATE, WHICH), 1)).toEqual([]);
});

test.each([
  'In which region do we sell least',
  'By how much did sales drop',
  'For how long do people wait',
  '売上は減りましたか？',
])('R8: "%s" is a question', (text) => {
  expect(linesOf({ ...newRow(sheet, 'questions', 'one'), text })).toEqual([]);
});

test('R1: the same question about another part of the data is another question', () => {
  const parts = ['Ohio', 'Texas', ' texas'].map((part, index) => ({
    ...newRow(sheet, 'questions', String(index)),
    ...LATE,
    part,
  }));
  expect(linesAt({ questions: parts }, 1)).toEqual([]);
  expect(linesAt({ questions: parts }, 2)).toEqual(['The same as question 2.']);
});

test('R15: a decision with a reason beside it is still in the request', () => {
  const text = requestText({
    ...createItem(sheet, 'one'),
    decision: 'Whether to stop buying parts just in case',
    decider: 'Store manager',
    none: 'It is one, really',
    questions: [{ ...newRow(sheet, 'questions', 'one'), ...LATE }],
  });
  expect(text).toContain('What we will decide: Whether to stop buying parts');
  expect(text).toContain('Who decides: Store manager');
  expect(text).toContain('About the decision: It is one, really');
});

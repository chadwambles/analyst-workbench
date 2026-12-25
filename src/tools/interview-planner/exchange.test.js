import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { withRowNumbers } from '../../lib/sheet/random.js';
import { sheet } from './logic.js';
import { CLINIC, interviewOf, WHO } from './testInterview.js';

const HEADER =
  'interview,who you will talk to,row,goal,question,for,keep it because,missing,interview number';
const csv = (...interviews) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { interviews, selectedId: null }));
// What is in an interview, without the ids and the time, which an import makes
// new. A question has the place of its goal instead of the id.
const partsOf = (interview) => {
  const { title, who, goals, questions } = withRowNumbers(sheet, interview);
  const withoutId = (row) => ({ ...row, id: '' });
  return {
    title,
    who,
    goals: goals.map(withoutId),
    questions: questions.map(withoutId),
  };
};

const odd = interviewOf(
  ['=SUM(A1), "all"', 'Caf\u00e9 \u{1F680} | x', '2', 'x'.repeat(200)],
  [
    ['@home', 1, '+3; or "more"'],
    ['-5', 2],
    ["'quoted", 3],
    ['007'],
    ['y'.repeat(300), 4, 'z'.repeat(200)],
    ['1.10', 3, '-'],
    ['Le caf\u00e9, "ici"', 4],
  ],
  { who: '=1+1' },
);
const empty = interviewOf([], [], { who: '' });
const onlyGoals = interviewOf([WHO, '']);
const unfinished = interviewOf(
  ['', 'Who helps'],
  [['', 2], ['Who?'], ['', 0, 'x']],
);

describe('CSV', () => {
  test('AC-36: a row for each goal, then each question, and one for an empty interview', () => {
    expect(
      csv(CLINIC, { ...empty, title: 'Empty' }, interviewOf(['Who helps']))
        // An apostrophe keeps a spreadsheet from changing "1. What makes". That
        // is up to the shared code, so this looks past it.
        .replace(/,'/g, ',')
        .split('\r\n'),
    ).toEqual([
      `\uFEFF${HEADER}`,
      `Front desk of the clinic,"${WHO}",goal 1,What makes people call,,,,,1`,
      `Front desk of the clinic,"${WHO}",goal 2,What goes wrong on a busy day,,,,,1`,
      `Front desk of the clinic,"${WHO}",question 1,,What was the last call you took about?,1. What makes people call,,,1`,
      `Front desk of the clinic,"${WHO}",question 2,,Tell me about the last time the line was too long. What happened?,2. What goes wrong on a busy day,,,1`,
      `Front desk of the clinic,"${WHO}",question 3,,"Which calls could have been a message, and why?",1. What makes people call,The second part only asks for an example,,1`,
      'Empty,,,,,,,Say who you will talk to,2',
      `Front desk of the clinic,"${WHO}",goal 1,Who helps,,,,Add a question,3`,
      '',
    ]);
  });

  test('AC-40: what goes out comes back, also with the same title', () => {
    const interviews = [CLINIC, odd, CLINIC, empty, onlyGoals, unfinished];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...interviews));
    expect(found.map(({ value }) => value && partsOf(value))).toEqual(
      interviews.map(partsOf),
    );
    expect(found.map(({ status }) => status)).toEqual([
      'Ready',
      'Say what it is for',
      'Ready',
      'Say who you will talk to',
      'Name every goal',
      'Name every goal',
    ]);
    expect(found[0].detail).toBe('2 goals, 3 questions.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  // The question is on row 4 of the file.
  const withFor = (goal, first = 'Who calls') =>
    fromCsv(
      sheet,
      `interview,row,goal,question,for\nShop,goal 1,${first},,\nShop,goal 2,What goes wrong,,\nShop,question 1,,Who called?,${goal}\n`,
    ).found[0];

  test.each(['2', '2. What goes wrong', 'What goes wrong', 'what goes WRONG'])(
    'R16: "%s" is goal 2',
    (goal) => {
      const { value } = withFor(goal);
      expect(value.questions[0].goal).toBe(value.goals[1].id);
    },
  );

  test('R16: an empty "For" is for no goal', () => {
    expect(withFor('').value.questions[0].goal).toBe('');
  });

  test.each(['Gone', '3', '0', '3. Gone'])(
    'R16: "%s" is not a goal, and the row is named',
    (goal) => {
      const { problem, value } = withFor(goal);
      expect(problem).toMatch(/^Row 4: /);
      expect(problem).toContain(`"${goal}"`);
      expect(value).toBeUndefined();
    },
  );

  test('R16: a text that two goals have needs its number', () => {
    const { problem } = withFor('What goes wrong', 'What goes wrong');
    expect(problem).toMatch(/^Row 4: /);
    const { value } = withFor('2. What goes wrong', 'What goes wrong');
    expect(value.questions[0].goal).toBe(value.goals[1].id);
  });

  test('R16: "missing" is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Question,Interview\nReady,Who called?,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0]).toMatchObject({
      title: 'Shop',
      detail: '0 goals, 1 question.',
      status: 'Say who you will talk to',
    });
  });

  test('R16: a row without a goal or a question has neither', () => {
    const { found } = fromCsv(
      sheet,
      'interview,who you will talk to,goal,question\nShop,The baker,,\n',
    );
    expect(found[0]).toMatchObject({
      status: 'Say what you need to learn',
      value: { title: 'Shop', who: 'The baker', goals: [], questions: [] },
    });
  });

  test.each([
    ['who you will talk to', '"Who you will talk to"', 200],
    ['goal', 'Row 2: "Goal"', 200],
    ['question', 'Row 2: "Question"', 300],
    ['keep it because', 'Row 2: "Keep it because"', 200],
  ])('R16: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `interview,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test.each([
    ['goals', 'goal', 20],
    ['questions', 'question', 50],
  ])('R16: the most %s fit, and one more does not', (table, column, limit) => {
    const read = (number) =>
      fromCsv(sheet, `interview,${column}\n${'Shop,Some\n'.repeat(number)}`)
        .found[0];
    expect(read(limit).value[table]).toHaveLength(limit);
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `There are ${limit + 1} ${table}. The limit is ${limit}.`,
    });
  });
});

describe('Markdown', () => {
  test('AC-35, AC-41: is the layout of the spec, and comes back', () => {
    const text = `## Front desk of the clinic

- **Who you will talk to:** The person at the front desk, on a busy Monday

### Goals

| Goal |
| --- |
| What makes people call |
| What goes wrong on a busy day |

### Questions

| Question | For | Keep it because |
| --- | --- | --- |
| What was the last call you took about? | 1. What makes people call |  |
| Tell me about the last time the line was too long. What happened? | 2. What goes wrong on a busy day |  |
| Which calls could have been a message, and why? | 1. What makes people call | The second part only asks for an example |
`;
    expect(toMarkdown(sheet, CLINIC)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(CLINIC));
  });

  test('an empty interview says "No questions yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Front desk of the clinic\n\nNo questions yet.\n');
    const { found } = fromText(sheet, text);
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test.each([
    ['odd text', odd],
    ['an interview with only goals', onlyGoals],
    ['an unfinished interview', unfinished],
  ])('%s comes back as it was', (_, interview) => {
    const { found } = fromText(sheet, toMarkdown(sheet, interview));
    expect(partsOf(found[0].value)).toEqual(partsOf(interview));
  });
});

describe('R14: adding several at once', () => {
  const add = (table, text) => {
    let count = 0;
    const makeId = () => `new${(count += 1)}`;
    return addSeveral(sheet, CLINIC, table, text, makeId);
  };
  // CLINIC has 2 goals and 3 questions already.
  const added = (table, text) =>
    add(table, text).item[table].slice(CLINIC[table].length);
  const textsOf = (rows) => rows.map(({ text }) => text);

  test('AC-8: questions come in with every column, and find their goal', () => {
    expect(
      added(
        'questions',
        'Who called?\t2\tTheir words\nWhat about?\twhat makes people call\nAnd then?\n=1+1\t1. What makes people call\n',
      ),
    ).toEqual([
      { id: 'new1', text: 'Who called?', goal: 'g2', why: 'Their words' },
      { id: 'new2', text: 'What about?', goal: 'g1', why: '' },
      { id: 'new3', text: 'And then?', goal: '', why: '' },
      { id: 'new4', text: '=1+1', goal: 'g1', why: '' },
    ]);
  });

  test.each(['- Who?\n* What?\n', '1. Who?\r\n2. What?\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      for (const table of ['goals', 'questions']) {
        expect(textsOf(added(table, text))).toEqual(['Who?', 'What?']);
      }
    },
  );

  test.each(['Question\tFor\tKeep it because', 'question\tFOR'])(
    'a line with two headings or more is left out: %j',
    (line) => {
      const { item, message } = add('questions', `${line}\nWho?\n`);
      expect(textsOf(item.questions.slice(3))).toEqual(['Who?']);
      expect(message).toBe(
        'Added 1 question. The line with the headings was left out.',
      );
    },
  );

  test.each([
    ['goals', 'Goal'],
    ['questions', 'Question'],
  ])('in %s, one heading alone is text', (table, line) => {
    expect(textsOf(added(table, `${line}\nWho?\n`))).toEqual([line, 'Who?']);
  });

  test.each([
    [
      'a goal that is too long',
      'goals',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "Goal" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'a question that is too long',
      'questions',
      `Good\n${'x'.repeat(301)}`,
      'Line 2: "Question" is 301 characters. The limit is 300. Nothing was added.',
    ],
    [
      'a goal that is not there',
      'questions',
      'Good\nWho?\tGone',
      expect.stringMatching(/^Line 2: "Gone" .* Nothing was added\.$/),
    ],
    [
      'a fourth cell',
      'questions',
      'Good\nWho?\t1\tTheir words\tmore',
      'Line 2: There are more than 3 cells. Nothing was added.',
    ],
    ['nothing in it', 'questions', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, table, text, problem) => {
    expect(add(table, text)).toEqual({ problem });
  });

  test.each([
    // 2 goals and 3 questions are there already: 2 + 18 = 20, and 3 + 47 = 50.
    ['goals', 18, 20],
    ['questions', 47, 50],
  ])('AC-10: the most %s fit, and one more does not', (table, more, limit) => {
    expect(add(table, 'Some\n'.repeat(more)).item[table]).toHaveLength(limit);
    expect(add(table, 'Some\n'.repeat(more + 1))).toEqual({
      problem: `That would make ${limit + 1} ${table}. The limit is ${limit}. Nothing was added.`,
    });
  });
});

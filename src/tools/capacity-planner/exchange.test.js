import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { withRowNumbers } from '../../lib/sheet/random.js';
import { sheet } from './logic.js';
import { JUNE, JUNE_TEXT, planOf } from './testPlan.js';

const csv = (...plans) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { plans, selectedId: null }));
// What is in a plan, without the ids and the time, which an import makes new. Who
// does a task has the place of the person instead.
const partsOf = (item) => {
  const numbered = withRowNumbers(sheet, item);
  const withoutId = (row) => ({ ...row, id: '' });
  return {
    ...numbered,
    id: '',
    updatedAt: '',
    people: numbered.people.map(withoutId),
    tasks: numbered.tasks.map(withoutId),
  };
};
const NOTHING = { days: '', hours: '', spare: '' };

const odd = planOf(
  {
    title: JUNE.title,
    days: '1.10',
    hours: '-8',
    spare: '=1+1',
    low: '+3; or "more", x',
    tight: "'quoted",
    alone: 'x'.repeat(200),
  },
  [
    { who: '=1+1', off: '007', meetings: '1.10', duties: '-5' },
    'Caf\u00e9 \u{1F680} | x',
    '007',
    'Same',
    'Same',
    'z'.repeat(80),
  ],
  [
    { task: '=SUM(A1), "all"', size: '1.10', person: 1, backup: 'no' },
    { task: '- **Bold:** #1 `a`', size: '@1', person: 3, backup: 'yes' },
    { task: 'Same', person: 5 },
    { task: 'Same', person: 4 },
    { task: 'y'.repeat(200), person: 2 },
    '2',
  ],
);
const unfinished = planOf(
  { ...NOTHING, title: 'Unfinished' },
  [
    { who: '', off: '1', meetings: '', duties: '' },
    { off: '', meetings: '', duties: '' },
  ],
  [
    { task: '', size: '3' },
    { size: '', person: 1 },
    { size: '', backup: 'no' },
  ],
);
const empty = planOf({ ...NOTHING, title: 'Empty' }, [], []);

describe('CSV', () => {
  test('AC-37: a row for each person, then each task, and one for an empty plan', () => {
    const shared = 'Two weeks in June,10,8,20,,,,';
    // The apostrophe keeps Excel from reading a number.
    expect(csv(JUNE, empty).split('\r\n')).toEqual([
      '\uFEFFcapacity plan,workdays,hours in a workday,room for surprises,why so little room,why someone has no time,why it still fits,why one person is fine,row,who,days off,meetings,other duties,task,size in days,who does it,can someone else do it,left for work,missing,capacity plan number',
      `${shared},person 1,Developer 1,0,5,,,,,,7,,1`,
      `${shared},person 2,Developer 2,2,5,3,,,,,5.1,,1`,
      `${shared},person 3,Tester,1,4,4,,,,,5.8,,1`,
      `${shared},task 1,,,,,Refund screen,6,'1. Developer 1,Yes,,,1`,
      `${shared},task 2,,,,,New receipt,4,'2. Developer 2,Yes,,,1`,
      `${shared},task 3,,,,,Test the refunds,3,'3. Tester,"No, only this person",,,1`,
      `${shared},task 4,,,,,Clean up old orders,2,,,,,1`,
      `Empty${','.repeat(18)}Say how many workdays,2`,
      '',
    ]);
  });

  test('"left for work" is empty while it cannot be worked out, and "missing" has the status', () => {
    const [, first, second] = csv(planOf({}, [{ off: '' }, 'Designer'])).split(
      '\r\n',
    );
    expect(first).toMatch(/,,Say how many days off,1$/);
    expect(second).toMatch(/,5\.1,Say how many days off,1$/);
  });

  test('AC-41: what goes out comes back, also with the same title', () => {
    const plans = [JUNE, odd, unfinished, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...plans));
    expect(found.map(({ value }) => value && partsOf(value))).toEqual(
      plans.map(partsOf),
    );
    expect(found[0]).toMatchObject({
      status: 'Ready',
      detail: '3 people, 4 tasks.',
    });
    expect(found[2].status).toBe('Say how many workdays');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  // Without "row". The task is on row 4 of the file.
  const withTask = (person, backup) =>
    fromCsv(
      sheet,
      `capacity plan,who,task,who does it,can someone else do it\nJune,Developer,,,\nJune,Tester,,,\nJune,,Refund screen,${person},${backup}\n`,
    ).found[0];

  test.each([
    ['2. Tester', 'Yes', 1, 'yes'],
    ['2', 'YES', 1, 'yes'],
    ['1', '"no, ONLY this person"', 0, 'no'],
    ['1', 'no', 0, 'no'],
    ['2', '', 1, ''],
    ['', '', -1, ''],
  ])(
    'R15: a task for "%s", and "%s" someone else',
    (person, backup, index, value) => {
      const plan = withTask(person, backup).value;
      expect(plan.people.map(({ who }) => who)).toEqual([
        'Developer',
        'Tester',
      ]);
      expect(plan.tasks).toMatchObject([
        {
          task: 'Refund screen',
          person: plan.people[index]?.id ?? '',
          backup: value,
        },
      ]);
    },
  );

  test.each([
    ['who does it', ['3', ''], ['"3"']],
    ['who does it', ['0', ''], ['"0"']],
    ['who does it', ['Designer', ''], ['"Designer"']],
    [
      'can someone else do it',
      ['1', 'Maybe'],
      ['"Maybe"', '"Yes"', '"No, only this person"'],
    ],
  ])('R15: "%s" that is not known is named: %j', (_, cells, words) => {
    const { problem, value } = withTask(...cells);
    expect(problem).toMatch(/^Row 4: /);
    for (const one of words) expect(problem).toContain(one);
    expect(value).toBeUndefined();
  });

  test('R15: "row" says if it is a person or a task', () => {
    const { value } = fromCsv(
      sheet,
      'capacity plan,row,who,task\nJune,task 1,,\nJune,person 1,,\nJune,person 2,,\n',
    ).found[0];
    expect(value.people).toHaveLength(2);
    expect(value.tasks).toHaveLength(1);
  });

  test('R15: the parts above the tables cannot differ from row to row', () => {
    const { problem } = fromCsv(
      sheet,
      'capacity plan,workdays,who\nJune,10,Developer\nJune,11,Tester\n',
    ).found[0];
    expect(problem).toContain('"workdays" is different');
  });

  test('R15: "left for work" and "missing" are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Left for work,Who,Capacity plan\nReady,9,Tester,June\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say how many workdays');
  });

  test('R15: a number that is not good comes in as it is', () => {
    const { value, status } = fromCsv(
      sheet,
      'capacity plan,workdays,who,days off\nJune,ten,Tester,-1\n',
    ).found[0];
    expect(value).toMatchObject({ days: 'ten', people: [{ off: '-1' }] });
    expect(status).toBe('Say how many workdays');
  });

  test.each([
    ['workdays', '"Workdays"', 6],
    ['hours in a workday', '"Hours in a workday"', 6],
    ['room for surprises', '"Room for surprises"', 6],
    ['why so little room', '"Why so little room"', 200],
    ['why it still fits', '"Why it still fits"', 200],
    ['why one person is fine', '"Why one person is fine"', 200],
    ['who', 'Row 2: "Who"', 80],
    ['days off', 'Row 2: "Days off"', 6],
    ['meetings', 'Row 2: "Meetings"', 6],
    ['other duties', 'Row 2: "Other duties"', 6],
    ['task', 'Row 2: "Task"', 200],
    ['size in days', 'Row 2: "Size in days"', 6],
  ])('R15: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `capacity plan,${column}\nJune,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'June',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test.each([
    ['people', 'who', 50],
    ['tasks', 'task', 100],
  ])('R15: the most %s fit, and one more does not', (table, column, limit) => {
    const read = (number) =>
      fromCsv(sheet, `capacity plan,${column}\n${'June,Some\n'.repeat(number)}`)
        .found[0];
    expect(read(limit).value[table]).toHaveLength(limit);
    expect(read(limit + 1)).toEqual({
      title: 'June',
      problem: `There are ${limit + 1} ${table}. The limit is ${limit}.`,
    });
  });
});

describe('Markdown', () => {
  test('AC-36, AC-42: is the layout of the spec, and comes back', () => {
    expect(toMarkdown(sheet, JUNE)).toBe(JUNE_TEXT);
    const { found } = fromText(sheet, JUNE_TEXT);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(JUNE));
  });

  test('an empty plan says so, and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Empty\n\nNo people yet.\n');
    expect(partsOf(fromText(sheet, text).found[0].value)).toEqual(
      partsOf(empty),
    );
  });

  test.each([
    ['odd text', odd],
    ['an unfinished plan', unfinished],
  ])('%s comes back as it was', (_, item) => {
    const { found } = fromText(sheet, toMarkdown(sheet, item));
    expect(partsOf(found[0].value)).toEqual(partsOf(item));
  });

  test('AC-49: a note after the tables is named, and in no field', () => {
    const { found } = fromText(sheet, `${JUNE_TEXT}\nAsk them on Monday.\n`);
    expect(found).toHaveLength(1);
    expect(found[0].problem).toContain('"Ask them on Monday."');
    expect(found[0].value).toBeUndefined();
  });
});

describe('R13: adding several at once', () => {
  const add = (table, text) => {
    let count = 0;
    return addSeveral(sheet, planOf(), table, text, () => `new${(count += 1)}`);
  };

  test.each([
    [
      'people',
      '- Designer\n* Writer\t0\t5\t3\n',
      [
        { id: 'new1', who: 'Designer', off: '', meetings: '', duties: '' },
        { id: 'new2', who: 'Writer', off: '0', meetings: '5', duties: '3' },
      ],
    ],
    [
      'tasks',
      'New receipt\t4\t2. Tester\tYes\nClean up\t0.5\t1\tNo, only this person\nPack\t2\n',
      [
        {
          id: 'new1',
          task: 'New receipt',
          size: '4',
          person: 'p2',
          backup: 'yes',
        },
        {
          id: 'new2',
          task: 'Clean up',
          size: '0.5',
          person: 'p1',
          backup: 'no',
        },
        { id: 'new3', task: 'Pack', size: '2', person: '', backup: '' },
      ],
    ],
  ])('AC-8: %s, in the order of the columns', (table, text, rows) => {
    expect(add(table, text).item[table]).toEqual([...planOf()[table], ...rows]);
  });

  test('the headings of the columns are left out, and the message says so', () => {
    const { item, message } = add('people', 'Who\tDays off\nDesigner\t1\n');
    expect(item.people.slice(2)).toMatchObject([{ who: 'Designer', off: '1' }]);
    expect(message).toBe(
      'Added 1 person. The line with the headings was left out.',
    );
  });

  test.each([
    ['AC-9: a role that is too long', 'people', `Good\n${'x'.repeat(81)}`],
    ['a number that is too long', 'people', 'Good\nWriter\t1234567'],
    ['a person who is not there', 'tasks', 'Pack\t1\t2\nDrive\t1\t3'],
    ['an answer that is not known', 'tasks', 'Pack\nDrive\t1\t2\tMaybe'],
  ])('%s is named, and nothing is added', (_, table, text) => {
    const { problem, item } = add(table, text);
    expect(problem).toMatch(/^Line 2: .* Nothing was added\.$/);
    expect(item).toBeUndefined();
  });

  test.each([
    // There are 2 people and 1 task.
    ['people', 48, 50],
    ['tasks', 99, 100],
  ])('AC-10: %s fit up to the limit', (table, room, limit) => {
    expect(add(table, 'More\n'.repeat(room)).item[table]).toHaveLength(limit);
    expect(add(table, 'More\n'.repeat(room + 1))).toEqual({
      problem: `That would make ${limit + 1} ${table}. The limit is ${limit}. Nothing was added.`,
    });
  });
});

test('R15: the words for anyone are read as anyone', () => {
  const plan = (who) =>
    fromCsv(
      sheet,
      `capacity plan,who,task,who does it\nJune,Tester,,\nJune,,Test,${who}\n`,
    ).found[0];
  expect(plan('anyone on the TEAM').value.tasks[0].person).toBe('');
  expect(plan('Anyone').problem).toContain(
    '"Anyone" is not one of the people.',
  );
});

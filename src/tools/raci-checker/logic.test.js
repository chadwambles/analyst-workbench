import { describe, expect, test } from 'vitest';
import { counts, nextStep, sheet } from './logic.js';
import { answeredBy, chartOf, REPORT } from './testChart.js';

const ADD_ROLE = 'Add a role';
const NAME_ROLE = 'Name every role';
const TWICE = 'Remove the duplicate';
const ADD_TASK = 'Add a task';
const NAME_TASK = 'Name every task';
const MISSING = 'Add the missing role';
const WHO_ANSWERS = 'Say who answers for it';
const CHOOSE = 'Choose one to answer for it';
const WHO_DOES = 'Say who does it';
const NO_TASK = 'Give every role a task';
const SHARE = 'Share the load';
const READY = 'Ready';

const WRITE = 'Write the report';
const FINE = ['Collect the numbers', 'Editor', 'Manager'];
const BOTH = ['Manager', 'Editor'];
const LONG = 'x'.repeat(61);

const goToRole = (number) => ({
  action: `Go to role ${number}`,
  goTo: { row: `r${number}`, part: 'name' },
});
const goToTask = (number, part = 'text') => ({
  action: `Go to task ${number}`,
  goTo: { row: `t${number}`, part },
});
const messageOf = (chart) => nextStep(chart).message;
const asksAbout = (name, task) =>
  `"${name}" is in task ${task}, but not in your roles. Is it a new role, or a typo?`;

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'charts',
    item: 'chart',
    items: 'charts',
    untitled: 'Untitled chart',
    column: 'chart',
    ready: READY,
    main: 'tasks',
    tables: {
      roles: {
        item: 'role',
        items: 'roles',
        limit: 20,
        parts: {
          name: { name: 'role', limit: 60 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
      tasks: {
        item: 'task',
        items: 'tasks',
        limit: 100,
        parts: {
          text: { name: 'task', limit: 200 },
          does: { name: 'does it', limit: 300 },
          answers: { name: 'answers for it', limit: 300 },
          asked: { name: 'asked first', limit: 300 },
          told: { name: 'told after', limit: 300 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  // The order of the columns in the CSV.
  expect(Object.keys(sheet.tables)).toEqual(['roles', 'tasks']);
  expect(Object.keys(sheet.tables.roles.parts)).toEqual(['name', 'keep']);
  expect(Object.keys(sheet.tables.tasks.parts)).toEqual([
    'text',
    'does',
    'answers',
    'asked',
    'told',
    'keep',
  ]);
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'no roles',
      chartOf(),
      ADD_ROLE,
      {
        message: 'Who is involved? Use roles, not names.',
        action: 'Add a role',
        goTo: 'roles',
      },
    ],
    [
      'a role of only spaces',
      chartOf(['Manager', '  '], [FINE]),
      NAME_ROLE,
      { message: 'Role 2 has no name. What role is it?', ...goToRole(2) },
    ],
    [
      'a role with a comma in it, which no task could name',
      chartOf(['Editor', 'Manager, day'], [FINE]),
      NAME_ROLE,
      {
        message:
          'Role 2 has a comma in it. Are those two roles? Give each a row of its own.',
        ...goToRole(2),
      },
    ],
    [
      'AC-12: the same role twice',
      chartOf(['Manager', 'Editor', 'MANAGER'], [FINE]),
      TWICE,
      {
        message: 'Roles 1 and 3 are the same. Which one stays?',
        ...goToRole(3),
      },
    ],
    [
      'no tasks',
      chartOf(BOTH),
      ADD_TASK,
      {
        message: 'What has to get done?',
        action: 'Add a task',
        goTo: 'tasks',
      },
    ],
    [
      'a task of only spaces',
      chartOf(BOTH, [FINE, ['  ', 'Editor', 'Manager']]),
      NAME_TASK,
      {
        message: 'Task 2 has no text. What has to get done?',
        ...goToTask(2),
      },
    ],
    [
      'the same task twice',
      chartOf(BOTH, [
        FINE,
        [WRITE, 'Editor', 'Manager'],
        ['collect THE numbers', 'Editor', 'Manager'],
      ]),
      TWICE,
      {
        message: 'Tasks 1 and 3 are the same. Which one stays?',
        ...goToTask(3),
      },
    ],
    [
      'AC-20: a role that is not in the list',
      chartOf(['Manager'], [['Plan it', 'Manager', 'Manager'], FINE]),
      MISSING,
      {
        message: asksAbout('Editor', 2),
        action: 'Add "Editor"',
        goTo: { add: 'roles', parts: { name: 'Editor' } },
      },
    ],
    [
      'AC-16: nobody answers for a task',
      chartOf(BOTH, [FINE, [WRITE, 'Editor']]),
      WHO_ANSWERS,
      {
        message: 'If "Write the report" goes wrong, who answers for it?',
        ...goToTask(2, 'answers'),
      },
    ],
    [
      'AC-17: two roles answer for a task',
      chartOf(BOTH, [FINE, [WRITE, 'Editor', 'Manager, Editor']]),
      CHOOSE,
      {
        message:
          'Two roles answer for "Write the report". Who has the final say?',
        ...goToTask(2, 'answers'),
      },
    ],
    [
      'AC-18: nobody does a task',
      chartOf(BOTH, [FINE, [WRITE, '', 'Editor']]),
      WHO_DOES,
      { message: 'Who does "Write the report"?', ...goToTask(2, 'does') },
    ],
    [
      'AC-13: a role in no task',
      chartOf(
        ['Manager', 'Designer', 'Editor'],
        [['Plan it', 'Designer', 'Manager']],
      ),
      NO_TASK,
      {
        message: '"Editor" has nothing to do. Why are they on the chart?',
        ...goToRole(3),
      },
    ],
    [
      'AC-14: a role that answers for nearly everything',
      // 8 of 9 is 89 percent
      chartOf(BOTH, answeredBy([...Array(8).fill('Manager'), 'Editor'])),
      SHARE,
      {
        message:
          '"Manager" answers for 8 of the 9 tasks. What happens when they are away?',
        ...goToRole(1),
      },
    ],
    ['nothing missing', REPORT, READY, null],
  ])('%s', (_, chart, status, next) => {
    expect(sheet.status(chart)).toBe(status);
    expect(nextStep(chart)).toEqual(next);
  });

  test('the first status that fits wins, whatever comes after it', () => {
    const five = answeredBy(Array(5).fill('Manager'));
    // Each one puts right what the one before it says.
    const steps = [
      [ADD_ROLE, chartOf([], [['']])],
      [NAME_ROLE, chartOf(['Manager', '', 'manager'])],
      [TWICE, chartOf(['Manager', 'Editor', 'manager'])],
      [ADD_TASK, chartOf(BOTH)],
      [NAME_TASK, chartOf(BOTH, [['A'], ['a', 'Ghost'], ['']])],
      [TWICE, chartOf(BOTH, [['A'], ['a', 'Ghost']])],
      [MISSING, chartOf(BOTH, [['A'], ['B', 'Ghost']])],
      [WHO_ANSWERS, chartOf(BOTH, [['A', '', 'Manager, Editor'], ['B']])],
      [
        CHOOSE,
        chartOf(BOTH, [
          ['A', '', 'Manager'],
          ['B', 'Editor', 'Manager, Editor'],
        ]),
      ],
      [WHO_DOES, chartOf([...BOTH, 'Intern'], [['A', '', 'Manager']])],
      [NO_TASK, chartOf([...BOTH, 'Intern'], five)],
      [SHARE, chartOf(BOTH, five)],
      [READY, chartOf([['Manager', 'A team of two'], 'Editor'], five)],
    ];
    expect(steps.map(([, chart]) => sheet.status(chart))).toEqual(
      steps.map(([status]) => status),
    );
  });

  test.each([
    [
      'role without a name',
      chartOf(['Manager', '', '']),
      'Role 2 has no name. What role is it?',
    ],
    [
      'role that is there three times',
      chartOf(['Editor', 'Manager', 'Manager', 'Manager']),
      'Roles 2 and 3 are the same. Which one stays?',
    ],
    [
      'task without text',
      chartOf(BOTH, [FINE, [''], ['']]),
      'Task 2 has no text. What has to get done?',
    ],
    [
      'task nobody answers for',
      chartOf(BOTH, [FINE, ['B', 'Editor'], ['C', 'Editor']]),
      'If "B" goes wrong, who answers for it?',
    ],
    [
      'task nobody does',
      chartOf(BOTH, [FINE, ['B', '', 'Editor'], ['C', '', 'Editor']]),
      'Who does "B"?',
    ],
    [
      'role with nothing to do',
      chartOf([...BOTH, 'Designer', 'Intern'], [FINE]),
      '"Designer" has nothing to do. Why are they on the chart?',
    ],
  ])('the first %s counts', (_, chart, message) => {
    expect(messageOf(chart)).toBe(message);
  });

  test('the same words as a role and as a task are no duplicate', () => {
    expect(
      sheet.status(chartOf(['Editor'], [['Editor', 'Editor', 'Editor']])),
    ).toBe(READY);
  });

  test.each([' editor ', 'EDITOR'])('"%s" is the same as "Editor"', (text) => {
    expect(sheet.status(chartOf(['Editor', text]))).toBe(TWICE);
    const tasks = [
      ['Editor', 'Editor', 'Editor'],
      [text, 'Editor', 'Editor'],
    ];
    expect(sheet.status(chartOf(['Editor'], tasks))).toBe(TWICE);
  });
});

describe('R8: roles by name', () => {
  const statusWith = (does, roles = ['Editor', 'Designer']) =>
    sheet.status(chartOf(roles, [['A', does, 'Editor', '', 'Designer']]));

  test.each([
    ['AC-19: letter case, spaces and an empty part', 'editor , DESIGNER,'],
    ['no space after the comma', 'Editor,Designer'],
    ['empty parts everywhere', ' , ,Editor,, Designer , '],
    ['the same role twice', 'Editor, editor'],
  ])('%s', (_, does) => {
    expect(statusWith(does)).toBe(READY);
  });

  test('an accent in capitals is the same letter', () => {
    const roles = ['R\u00e9dacteur', 'Editor', 'Designer'];
    expect(statusWith('R\u00c9DACTEUR', roles)).toBe(READY);
  });

  test('the same role twice in one cell answers once', () => {
    const chart = chartOf(['Editor'], [['A', 'Editor', 'Editor, EDITOR']]);
    expect(sheet.status(chart)).toBe(READY);
  });

  test.each([' ', ',', ' , ,'])('"%s" names nobody', (names) => {
    expect(sheet.status(chartOf(['Editor'], [['A', 'Editor', names]]))).toBe(
      WHO_ANSWERS,
    );
    expect(sheet.status(chartOf(['Editor'], [['A', names, 'Editor']]))).toBe(
      WHO_DOES,
    );
  });

  test.each([
    ['only a comma comes between two roles', 'Editor and Designer'],
    ['a part of a name is another role', 'Edit'],
    ['a name with a role in it is another role', 'Editor in chief'],
  ])('%s', (_, name) => {
    expect(statusWith(name)).toBe(MISSING);
    expect(messageOf(chartOf(['Editor'], [['A', name, 'Editor']]))).toBe(
      asksAbout(name, 1),
    );
  });

  // Two names that are not in the list. The first one is asked about.
  test.each([
    [
      'of the first task',
      [
        ['A', 'Editor', 'Editor', '', 'One'],
        ['B', 'Two', 'Editor'],
      ],
    ],
    ['under "Does it"', [['A', 'One', 'Two']]],
    ['under "Answers for it"', [['A', 'Editor', 'One', 'Two']]],
    ['under "Asked first"', [['A', 'Editor', 'Editor', 'One', 'Two']]],
    ['in the cell', [['A', 'Editor, One, Two', 'Editor']]],
  ])('the one %s comes first', (_, tasks) => {
    expect(messageOf(chartOf(['Editor'], tasks))).toBe(asksAbout('One', 1));
  });

  test('a name of 60 characters can be added', () => {
    const name = 'x'.repeat(60);
    expect(nextStep(chartOf(['Editor'], [['A', name, 'Editor']]))).toEqual({
      message: asksAbout(name, 1),
      action: `Add "${name}"`,
      goTo: { add: 'roles', parts: { name } },
    });
  });

  test.each([
    ['does', [WRITE, LONG, 'Manager']],
    ['answers', [WRITE, 'Editor', LONG]],
    ['asked', [WRITE, 'Editor', 'Manager', `Editor, ${LONG}`]],
    ['told', [WRITE, 'Editor', 'Manager', '', LONG]],
  ])('a name of 61 characters under "%s" is not a role', (part, task) => {
    const chart = chartOf(BOTH, [FINE, task]);
    expect(sheet.status(chart)).toBe(MISSING);
    expect(nextStep(chart)).toEqual({
      message:
        'Task 2 has a role name that is too long. Is there a comma missing?',
      ...goToTask(2, part),
    });
  });

  test('another name for a role leaves the tasks, and asks about the old one', () => {
    const roles = REPORT.roles.map((role) =>
      role.name === 'Editor' ? { ...role, name: 'Writer' } : role,
    );
    expect(messageOf({ ...REPORT, roles })).toBe(asksAbout('Editor', 1));
  });
});

describe('R9 and R10: what a reason closes', () => {
  // Six tasks, and the Manager answers for five of them: 83 percent.
  const busy = answeredBy([...Array(5).fill('Manager'), 'Editor']);

  test.each([
    [
      'AC-17: two roles that answer',
      CHOOSE,
      (keep) =>
        chartOf(BOTH, [['A', 'Editor', 'Manager, Editor', '', '', keep]]),
    ],
    [
      'AC-13: a role with nothing to do',
      NO_TASK,
      (keep) => chartOf([...BOTH, ['Intern', keep]], [FINE]),
    ],
    [
      'AC-14: a role that answers for nearly everything',
      SHARE,
      (keep) => chartOf([['Manager', keep], 'Editor'], busy),
    ],
  ])('%s can be kept', (_, status, make) => {
    expect(sheet.status(make(''))).toBe(status);
    expect(sheet.status(make('   '))).toBe(status);
    expect(sheet.status(make('A team of two'))).toBe(READY);
  });

  test.each([
    ['AC-16: nobody who answers', WHO_ANSWERS, ['A', 'Editor', '']],
    ['nobody who does it', WHO_DOES, ['A', '', 'Editor']],
    ['a role that is not in the list', MISSING, ['A', 'Ghost', 'Editor']],
  ])('%s can not be kept', (_, status, [text, does, answers]) => {
    const task = [text, does, answers, '', '', 'We like it so'];
    expect(sheet.status(chartOf(['Editor'], [task]))).toBe(status);
  });

  test('a reason only closes its own row', () => {
    const two = (text, keep) => [
      text,
      'Editor',
      'Manager, Editor',
      '',
      '',
      keep,
    ];
    expect(
      messageOf(chartOf(BOTH, [two('A', 'The law asks for it'), two('B', '')])),
    ).toBe('Two roles answer for "B". Who has the final say?');
    expect(
      messageOf(chartOf([...BOTH, ['Intern', 'New'], 'Designer'], [FINE])),
    ).toBe('"Designer" has nothing to do. Why are they on the chart?');
  });

  test('AC-14, AC-15: 4 of 5 tasks and 4 of 4 are fine', () => {
    const four = Array(4).fill('Manager');
    expect(sheet.status(chartOf(BOTH, answeredBy([...four, 'Editor'])))).toBe(
      READY,
    );
    expect(sheet.status(chartOf(BOTH, answeredBy(four)))).toBe(READY);
  });

  test('AC-22: one role can do a task and answer for it', () => {
    expect(sheet.status(chartOf(['Editor'], [['A', 'Editor', 'Editor']]))).toBe(
      READY,
    );
  });

  test.each([
    ['asked', ['A', 'Editor', 'Editor', 'Intern']],
    ['told', ['A', 'Editor', 'Editor', '', 'Intern']],
  ])('a role that is only %s has something to do', (_, task) => {
    expect(sheet.status(chartOf(['Editor', 'Intern'], [task]))).toBe(READY);
  });
});

describe('R4: the counts', () => {
  test('each has an id of its own', () => {
    expect(new Set(counts(REPORT).map(({ id }) => id)).size).toBe(3);
  });

  test.each([
    ['zero still shows', chartOf(), ['0 roles', '0 tasks', '0 to settle']],
    [
      'one is one',
      chartOf(['Editor'], [['A', 'Editor', 'Editor']]),
      ['1 role', '1 task', '0 to settle'],
    ],
    [
      'AC-28: a ready chart has nothing to settle',
      REPORT,
      ['3 roles', '3 tasks', '0 to settle'],
    ],
    [
      'a task and a role count together',
      chartOf(
        [...BOTH, 'Designer', 'Intern'],
        [
          ...answeredBy([
            ...Array(4).fill('Manager'),
            ...Array(4).fill('Editor'),
          ]),
          // Nobody does this one, and the Intern has nothing to do: 1 + 1 = 2
          ['Task 9', '', 'Editor', '', 'Designer'],
        ],
      ),
      ['4 roles', '9 tasks', '2 to settle'],
    ],
    [
      'a role with a comma counts',
      chartOf(['Editor', 'Manager, day'], [['A', 'Editor', 'Editor']]),
      ['2 roles', '1 task', '1 to settle'],
    ],
    [
      'a role without a name and a task without text count',
      chartOf(['Editor', ''], [['A', 'Editor', 'Editor'], ['']]),
      ['2 roles', '2 tasks', '2 to settle'],
    ],
    [
      'each kind counts, and a task with more than one counts once',
      chartOf(BOTH, [
        ['A', 'Ghost', 'Manager'],
        ['B', LONG, 'Manager'],
        ['C', 'Editor', ''],
        ['D', 'Editor', 'Manager, Editor'],
        ['E', '', 'Manager'],
        ['F', '', '', 'Ghost, Other'],
        ['G', 'Editor', 'Editor'],
      ]),
      // A to F
      ['2 roles', '7 tasks', '6 to settle'],
    ],
    [
      'AC-27: what is kept with a reason does not count',
      chartOf(
        [...BOTH, ['Intern', 'New here']],
        [['A', 'Editor', 'Manager, Editor', '', '', 'The law asks for it']],
      ),
      ['3 roles', '1 task', '0 to settle'],
    ],
  ])('%s', (_, chart, expected) => {
    expect(
      counts(chart).map(({ count, words }) => `${count} ${words}`),
    ).toEqual(expected);
  });
});

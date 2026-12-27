import { describe, expect, test } from 'vitest';
import {
  changeRow,
  deleteRows,
  holdRow,
  restoreRow,
} from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { JUNE, planOf } from './testPlan.js';

const ALL = [
  'Say how many workdays',
  'Say how long a workday is',
  'Leave room for surprises',
  'Add a person',
  'Name everyone',
  'Say how many days off',
  'Fill in meetings and duties',
  'Check who has no time',
  'Leave more room',
  'Add a task',
  'Name every task',
  'Give every task a size',
  'Say if someone else can do it',
  "Don't depend on one person",
  'Plan less',
  'Ready',
];
const REASON = 'We talked about it';
const TEAM = undefined; // Developer and Tester, 5.1 days each.
const FINE = 'New receipt';
const NOBODY = { who: '' };
const NO_OFF = { off: '' };
const NO_HOURS = { meetings: '' };
const NO_TIME = { off: '10' };
const NO_TEXT = { task: '' };
const NO_SIZE = { size: '' };
const NO_BACKUP = { person: 2, backup: '' };
const ONLY = { person: 2, backup: 'no' };
const YES = { person: 2, backup: 'yes' };

const statusOf = (...parts) => sheet.status(planOf(...parts));
const messageOf = (...parts) => nextStep(planOf(...parts))?.message;

test('the sheet has the names, limits and choices of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'plans',
    item: 'capacity plan',
    items: 'capacity plans',
    untitled: 'Untitled capacity plan',
    column: 'capacity plan',
    ready: 'Ready',
    fields: {
      days: { name: 'workdays', limit: 6 },
      hours: { name: 'hours in a workday', limit: 6 },
      spare: { name: 'room for surprises', limit: 6 },
      low: { name: 'why so little room', limit: 200 },
      tight: { name: 'why it still fits', limit: 200 },
      alone: { name: 'why one person is fine', limit: 200 },
    },
    tables: {
      people: {
        item: 'person',
        items: 'people',
        limit: 50,
        parts: {
          who: { name: 'who', limit: 80 },
          off: { name: 'days off', limit: 6 },
          meetings: { name: 'meetings', limit: 6 },
          duties: { name: 'other duties', limit: 6 },
        },
      },
      tasks: {
        item: 'task',
        items: 'tasks',
        limit: 100,
        parts: {
          task: { name: 'task', limit: 200 },
          size: { name: 'size in days', limit: 6 },
          person: { name: 'who does it', rowOf: 'people' },
          backup: {
            name: 'can someone else do it',
            choices: { yes: 'Yes', no: 'No, only this person' },
          },
        },
      },
    },
  });
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual([...ALL].sort());
});

describe('R1 and R3: the status and the callout', () => {
  const goToPerson = (part) => ({
    action: 'Go to person 2',
    goTo: { row: 'p2', part },
  });
  const goToTask = (part) => ({
    action: 'Go to task 2',
    goTo: { row: 't2', part },
  });
  const DAYS = {
    message:
      'How many workdays are in this period? Use a whole number from 1 to 130. Two weeks is 10.',
    action: 'Go to "Workdays"',
    goTo: { part: 'days' },
  };
  const HOURS = {
    message:
      'How many hours are in a workday? Use a number from 1 to 12, such as 8 or 7.5.',
    action: 'Go to "Hours in a workday"',
    goTo: { part: 'hours' },
  };
  const SPARE = {
    message:
      'How much time do you keep free for sick days, bugs and questions? Use a percentage from 5 to 60. Many teams start with 20.',
    action: 'Go to "Room for surprises"',
    goTo: { part: 'spare' },
  };
  const WHO = {
    message: 'Person 2 has no role. What do they do?',
    ...goToPerson('who'),
  };
  const OFF = {
    message:
      'How many days off does "Tester" have? Use a number from 0 to 10. Count holidays, and the days a part-time person doesn\'t work.',
    ...goToPerson('off'),
  };
  const MEETINGS = {
    message:
      'How many hours a week does "Tester" spend in meetings? Use a number from 0 to 60.',
    ...goToPerson('meetings'),
  };
  const DUTIES = {
    message:
      'How many hours a week does "Tester" spend on other duties? Use a number from 0 to 60, or leave it empty.',
    ...goToPerson('duties'),
  };
  const TIME = {
    message:
      '"Tester" has no time left for work. Check the days off and the hours. If it\'s right, say why under "Why someone has no time".',
    ...goToPerson('off'),
  };
  const ROOM = {
    message:
      'You keep only 5 percent free. What happens when someone is sick for a day? Leave more room, or say why this is enough under "Why so little room".',
    action: 'Go to "Room for surprises"',
    goTo: { part: 'spare' },
  };
  const TEXT = {
    message: 'Task 2 has no text. What has to be done?',
    ...goToTask('task'),
  };
  const SIZE = {
    message:
      'How many days of work is "Refund screen"? Use a number from 0.1 to 500. A guess is fine.',
    ...goToTask('size'),
  };
  const DEPENDS = {
    message:
      '3 of the 6 planned days are for tasks that only "Tester" can do. Who can learn it, or what can wait? If it\'s fine, say why under "Why one person is fine".',
    action: 'Go to "Why one person is fine"',
    goTo: { part: 'alone' },
  };
  const HALF = [
    { ...ONLY, size: '3' },
    { task: FINE, size: '3' },
  ];
  const fits = { action: 'Go to "Why it still fits"', goTo: { part: 'tight' } };
  const TEAM_FULL = {
    message:
      '12 days are planned, but only 10.2 are left for work. What can wait? If it does fit, say why under "Why it still fits".',
    ...fits,
  };
  const TESTER_FULL = {
    message:
      '"Tester" has 6 days of tasks, but only 5.1 days left for work. What can wait, or who can take over? If it does fit, say why under "Why it still fits".',
    ...fits,
  };

  test.each([
    ['AC-11: 0 workdays', planOf({ days: '0' }), ALL[0], DAYS],
    ['AC-11: 13 hours', planOf({ hours: '13' }), ALL[1], HOURS],
    ['AC-12: nothing under room', planOf({ spare: '' }), ALL[2], SPARE],
    [
      'no people',
      planOf({}, [], []),
      ALL[3],
      {
        message: 'Who is on the team? Write a role, not a name.',
        action: 'Add a person',
        goTo: 'people',
      },
    ],
    ['AC-14: no role', planOf({}, ['A', NOBODY]), ALL[4], WHO],
    ['a role of only spaces', planOf({}, ['A', { who: '  ' }]), ALL[4], WHO],
    ['AC-14: no days off', planOf({}, ['A', NO_OFF]), ALL[5], OFF],
    [
      'AC-15: more days off than workdays',
      planOf({}, ['A', { off: '11' }]),
      ALL[5],
      OFF,
    ],
    ['AC-16: no meetings', planOf({}, ['A', NO_HOURS]), ALL[6], MEETINGS],
    [
      'other duties that are no number',
      planOf({}, ['A', { duties: '61' }]),
      ALL[6],
      DUTIES,
    ],
    ['AC-17: all days off', planOf({}, ['A', NO_TIME]), ALL[7], TIME],
    ['meetings all day', planOf({}, ['A', { meetings: '40' }]), ALL[7], TIME],
    ['AC-13: 5 percent', planOf({ spare: '5' }), ALL[8], ROOM],
    [
      'AC-13: a reason of only spaces',
      planOf({ spare: '5', low: '  ' }),
      ALL[8],
      ROOM,
    ],
    [
      'AC-13: 5 percent with a reason',
      planOf({ spare: '5', low: REASON }),
      ALL[15],
      null,
    ],
    [
      'no tasks',
      planOf({}, TEAM, []),
      ALL[9],
      {
        message:
          'What do you want to get done in this period? Start with the most important task.',
        action: 'Add a task',
        goTo: 'tasks',
      },
    ],
    ['AC-21: no text', planOf({}, TEAM, [FINE, NO_TEXT]), ALL[10], TEXT],
    [
      'a text of only spaces',
      planOf({}, TEAM, [FINE, { task: '  ' }]),
      ALL[10],
      TEXT,
    ],
    ['AC-21: no size', planOf({}, TEAM, [FINE, NO_SIZE]), ALL[11], SIZE],
    [
      'AC-22: a person, and nothing chosen',
      planOf({}, TEAM, [FINE, NO_BACKUP]),
      ALL[12],
      {
        message: 'If "Tester" is out, can someone else do "Refund screen"?',
        ...goToTask('backup'),
      },
    ],
    ['AC-22: a task for anyone', planOf({}, TEAM, [FINE]), ALL[15], null],
    ['AC-22: someone else can', planOf({}, TEAM, [FINE, YES]), ALL[15], null],
    ['AC-27: half for one', planOf({}, TEAM, HALF), ALL[13], DEPENDS],
    [
      'AC-27: a reason of only spaces',
      planOf({ alone: '  ' }, TEAM, HALF),
      ALL[13],
      DEPENDS,
    ],
    [
      'AC-27: half for one, with a reason',
      planOf({ alone: REASON }, TEAM, HALF),
      ALL[15],
      null,
    ],
    [
      'AC-27: a team of one',
      planOf({}, ['Tester'], [{ person: 1, backup: 'no' }]),
      ALL[15],
      null,
    ],
    [
      'AC-23: too much for the team',
      planOf({}, TEAM, [{ size: '12' }]),
      ALL[14],
      TEAM_FULL,
    ],
    [
      'AC-23: the team comes before a person',
      planOf({}, TEAM, [{ ...YES, size: '12' }]),
      ALL[14],
      TEAM_FULL,
    ],
    [
      'a reason of only spaces for too much',
      planOf({ tight: '  ' }, TEAM, [{ size: '12' }]),
      ALL[14],
      TEAM_FULL,
    ],
    [
      'AC-26: too much, with a reason',
      planOf({ tight: REASON }, TEAM, [{ ...YES, size: '12' }]),
      ALL[15],
      null,
    ],
    [
      'AC-24: exactly as much for the team',
      planOf({}, TEAM, [{ size: '10.2' }]),
      ALL[15],
      null,
    ],
    [
      'AC-25: too much for one person',
      planOf({}, TEAM, [{ ...YES, size: '6' }]),
      ALL[14],
      TESTER_FULL,
    ],
    [
      'AC-24: exactly as much for one person',
      planOf({}, TEAM, [{ ...YES, size: '5.1' }]),
      ALL[15],
      null,
    ],
    [
      'two people with one role',
      planOf({}, ['Tester', 'Tester']),
      ALL[15],
      null,
    ],
    ['AC-31: nothing missing', JUNE, ALL[15], null],
  ])('%s', (_, item, status, next) => {
    expect(sheet.status(item)).toBe(status);
    expect(nextStep(item)).toEqual(next);
  });

  test('the first status that fits wins, whatever comes after it', () => {
    const low = { spare: '5' };
    const big = { ...ONLY, size: '20' };
    // Each one puts right what the one before it says.
    const items = [
      planOf({ days: '', hours: '', spare: '' }, [], []),
      planOf({ hours: '', spare: '' }, [], []),
      planOf({ spare: '' }, [], []),
      planOf(low, [], []),
      planOf(low, [NO_TIME, NO_HOURS, NO_OFF, NOBODY], []),
      planOf(low, [NO_TIME, NO_HOURS, NO_OFF], []),
      planOf(low, [NO_TIME, NO_HOURS], []),
      planOf(low, [NO_TIME, 'Tester'], []),
      planOf(low, TEAM, []),
      planOf({}, TEAM, []),
      planOf({}, TEAM, [big, NO_BACKUP, NO_SIZE, NO_TEXT]),
      planOf({}, TEAM, [big, NO_BACKUP, NO_SIZE]),
      planOf({}, TEAM, [big, NO_BACKUP]),
      planOf({}, TEAM, [big]),
      planOf({ alone: REASON }, TEAM, [big]),
      planOf({ alone: REASON, tight: REASON }, TEAM, [big]),
    ];
    expect(items.map((item) => sheet.status(item))).toEqual(ALL);
  });

  test('the first person or task with the problem counts', () => {
    expect(messageOf({}, ['A', NOBODY, NOBODY])).toBe(WHO.message);
    // Both are "Fill in meetings and duties".
    expect(messageOf({}, ['A', { duties: 'x' }, NO_HOURS])).toBe(
      DUTIES.message,
    );
    expect(messageOf({}, TEAM, [FINE, NO_SIZE, NO_SIZE])).toBe(SIZE.message);
    const full = [1, 2].map((person) => ({ ...YES, person, size: '5.2' }));
    expect(messageOf({}, ['A', 'B', 'C'], full)).toMatch(
      /^"A" has 5\.2 days of tasks, but only 5\.1 days left for work\./,
    );
  });

  test('a reason closes that someone has no time', () => {
    const people = ['A', { off: '10' }];
    expect(statusOf({ idle: REASON }, people)).toBe('Ready');
    expect(statusOf({ idle: ' ' }, people)).toBe('Check who has no time');
  });

  test('AC-27: all of the days, and one of them', () => {
    const all = [{ ...ONLY, size: '1' }];
    expect(messageOf({}, TEAM, all)).toMatch(
      /^The 1 planned day is for tasks that only "Tester" can do\./,
    );
    expect(messageOf({}, TEAM, [...all, FINE])).toMatch(
      /^1 of the 2 planned days is for tasks that only "Tester" can do\./,
    );
  });

  test('AC-15: the callout names the workdays as the most', () => {
    expect(messageOf({ days: '21' }, [{ off: '22' }])).toContain(
      'Use a number from 0 to 21.',
    );
  });

  test('AC-13: the callout has the percentage that was typed', () => {
    expect(messageOf({ spare: '9.5' })).toMatch(
      /^You keep only 9\.5 percent free\./,
    );
  });

  test.each([
    ['x'.repeat(60), 'x'.repeat(60)],
    ['x'.repeat(61), `${'x'.repeat(60)}...`],
  ])('R7: a role and a task are cut at 60: %s', (long, words) => {
    expect(messageOf({}, [{ ...NO_OFF, who: long }])).toContain(
      `does "${words}" have?`,
    );
    expect(messageOf({}, [long], [{ task: long, person: 1 }])).toBe(
      `If "${words}" is out, can someone else do "${words}"?`,
    );
  });
});

describe('R1: what counts as a good number', () => {
  const withPerson = (part) => (text) =>
    statusOf({}, ['Developer', { [part]: text }]);
  const CHECKS = {
    Workdays: [(days) => statusOf({ days }), ALL[0]],
    'Hours in a workday': [(hours) => statusOf({ hours }), ALL[1]],
    'Room for surprises': [(spare) => statusOf({ spare }), ALL[2]],
    'Days off': [withPerson('off'), ALL[5]],
    Meetings: [withPerson('meetings'), ALL[6]],
    'Other duties': [withPerson('duties'), ALL[6]],
    'Size in days': [(size) => statusOf({}, TEAM, [{ size }]), ALL[11]],
  };

  test.each([
    ['Workdays', ['', '  ', '0', '131', '-1', '10.5', 'ten']],
    ['Hours in a workday', ['', '  ', '0', '0.99', '12.01', '13', '7.555']],
    ['Room for surprises', ['', '  ', '4', '4.99', '60.01', '61', '-20']],
    ['Days off', ['', '  ', '-1', '10.01', '11', '0.555', 'two']],
    ['Meetings', ['', '  ', '-1', '60.01', '61', '0.555', 'five']],
    ['Other duties', ['-1', '60.01', '61', '0.555', 'five']],
    ['Size in days', ['', '  ', '0', '0.09', '500.01', '501', '-1', '1.555']],
  ])('"%s" refuses %j', (name, texts) => {
    const [read, status] = CHECKS[name];
    expect(texts.filter((text) => read(text) !== status)).toEqual([]);
  });

  test.each([
    // 1 workday is less than the 2 days off, which is another status.
    ['Workdays', ['1', '130', ' 10 ']],
    ['Hours in a workday', ['1', '12', '7.5', '7.25']],
    ['Room for surprises', ['5', '60', '12.25']],
    ['Days off', ['0', '10', '0.5', '0.25']],
    ['Meetings', ['0', '60', '1.25']],
    ['Other duties', ['', '  ', '0', '60', '1.25']],
    ['Size in days', ['0.1', '500', '0.25', ' 3 ']],
  ])('"%s" takes %j', (name, texts) => {
    const [read, status] = CHECKS[name];
    expect(texts.filter((text) => read(text) === status)).toEqual([]);
  });

  test('AC-13: less than 10 percent needs a reason, and 10 does not', () => {
    expect(statusOf({ spare: '9.99' })).toBe('Leave more room');
    expect(statusOf({ spare: '10' })).toBe('Ready');
  });
});

test('the answer about someone else is only for the person it was about', () => {
  const next = changeRow(sheet, JUNE, 'tasks', 't3', 'person', 'p1');
  expect(next.tasks[2]).toMatchObject({ person: 'p1', backup: '' });
  expect(changeRow(sheet, JUNE, 'tasks', 't3', 'person', 'p3')).toEqual(JUNE);
  const { tasks } = deleteRows(sheet, JUNE, 'people', ['p3']);
  expect(tasks.map(({ backup }) => backup)).toEqual(['yes', 'yes', '', '']);
});

test('AC-28: a deleted person leaves the task for anyone, and Undo puts it back', () => {
  const held = holdRow(sheet, JUNE, 'people', 'p3');
  const without = deleteRows(sheet, JUNE, 'people', ['p3']);
  expect(without.tasks.map(({ person }) => person)).toEqual([
    'p1',
    'p2',
    '',
    '',
  ]);
  expect(restoreRow(sheet, without, held)).toEqual(JUNE);
});

describe('R4: the counts', () => {
  test.each([
    [
      'zero still shows',
      planOf({}, [], []),
      ['0 people', '0 tasks', '0 days left for work', '0 to change'],
    ],
    [
      'one is one, and both have something open',
      planOf({}, [NOBODY], [NO_SIZE]),
      ['1 person', '1 task', '5.1 days left for work', '2 to change'],
    ],
    [
      'AC-31: nothing to change',
      JUNE,
      ['3 people', '4 tasks', '17.9 days left for work', '0 to change'],
    ],
    [
      'what is about the whole plan does not count',
      planOf({ spare: '5' }, TEAM, [{ ...ONLY, size: '50' }]),
      // For each person 6.4 x 0.05 = 0.32, so 0.3. 6.4 - 0.3 = 6.1, and twice 12.2.
      ['2 people', '1 task', '12.2 days left for work', '0 to change'],
    ],
    [
      'each kind counts, and one with more than one problem counts once',
      planOf(
        {},
        [{ who: '', off: '' }, NO_OFF, NO_HOURS, NO_TIME, 'Tester'],
        [{ task: '', size: '' }, NO_SIZE, NO_BACKUP, FINE],
      ),
      // The first 4 people and the first 3 tasks: 4 + 3 = 7
      ['5 people', '4 tasks', '5.1 days left for work', '7 to change'],
    ],
  ])('%s', (_, item, words) => {
    expect(counts(item).map((one) => `${one.count} ${one.words}`)).toEqual(
      words,
    );
  });

  test('the days are 0 while they cannot be worked out', () => {
    expect(counts(planOf({ days: '' }))[2]).toMatchObject({
      count: 0,
      words: 'days left for work',
    });
  });
});

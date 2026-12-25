import { describe, expect, test } from 'vitest';
import { problemsOf, wholeChart } from './chart.js';
import { answeredBy, chartOf, REPORT } from './testChart.js';

const BOTH = ['Manager', 'Editor'];
const NOBODY_ANSWERS = 'Nobody answers for it.';
const NOBODY_DOES = 'Nobody does it.';
const NOTHING = { lines: [], isOpen: false };
const open = (...lines) => ({ lines, isOpen: true });
const kept = (...lines) => ({ lines, isOpen: false });

describe('R12: what is found in a task', () => {
  // Twelve roles, called R1 to R12.
  const roles = Array.from({ length: 12 }, (_, index) => `R${index + 1}`);
  const firstRoles = (number) => roles.slice(0, number).join(', ');

  test.each([
    ['AC-22: one role that does it and answers', ['R1', 'R1'], NOTHING],
    ['the same role twice in a cell', ['R1, r1', 'R1, r1'], NOTHING],
    [
      'a role that is not in the list',
      ['R1', 'R1', 'Editor'],
      open('Not in your roles: "Editor".'),
    ],
    [
      'two that are not in the list, one of them twice',
      ['R1', 'R1', 'Editor, Writer', 'editor'],
      open('Not in your roles: "Editor", "Writer".'),
    ],
    ['nobody who answers', ['R1', ''], open(NOBODY_ANSWERS)],
    ['nobody who does it', ['', 'R1'], open(NOBODY_DOES)],
    ['nobody at all', ['', ' , '], open(NOBODY_ANSWERS, NOBODY_DOES)],
    [
      'three kinds, in the order of the spec',
      ['', '', '', 'Editor'],
      open('Not in your roles: "Editor".', NOBODY_ANSWERS, NOBODY_DOES),
    ],
    [
      'two who answer, and nobody who does it',
      ['', 'R1, R2'],
      open('Two roles answer for it: R1, R2.', NOBODY_DOES),
    ],
    [
      'three who answer',
      ['R1', firstRoles(3)],
      open('Three roles answer for it: R1, R2, R3.'),
    ],
    [
      'ten who answer',
      ['R1', firstRoles(10)],
      open('Ten roles answer for it: R1, R2, R3, R4, R5, R6, R7, R8, R9, R10.'),
    ],
    [
      'eleven who answer, which is a number',
      ['R1', firstRoles(11)],
      open(
        '11 roles answer for it: R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11.',
      ),
    ],
    [
      'AC-27: two who answer, with a reason',
      ['R1', 'R1, R2', '', '', 'The law asks for two signatures'],
      kept(
        'Two roles answer for it: R1, R2.',
        'Kept: The law asks for two signatures',
      ),
    ],
    [
      'a reason of only spaces',
      ['R1', 'R1, R2', '', '', '   '],
      open('Two roles answer for it: R1, R2.'),
    ],
    [
      'AC-16: a reason for nobody who answers',
      ['R1', '', '', '', 'We like it so'],
      open(NOBODY_ANSWERS),
    ],
    [
      'a reason with nothing to keep',
      ['R1', 'R1', '', '', 'We like it so'],
      NOTHING,
    ],
  ])('%s', (_, task, expected) => {
    expect(problemsOf(chartOf(roles, [['A', ...task]])).tasks).toEqual([
      expected,
    ]);
  });

  test('a reason leaves the other problems of the task open', () => {
    const task = ['A', '', 'Manager, Editor', '', '', 'The law asks for it'];
    const [found] = problemsOf(chartOf(BOTH, [task])).tasks;
    expect(found.isOpen).toBe(true);
    expect(found.lines).toContain(NOBODY_DOES);
    expect(found.lines).toContain('Kept: The law asks for it');
  });

  test('a name that is too long for a role is still open', () => {
    const task = ['A', 'x'.repeat(61), 'Editor'];
    expect(problemsOf(chartOf(['Editor'], [task])).tasks[0].isOpen).toBe(true);
  });
});

describe('R10 and R12: what is found in a role', () => {
  // More than 80 percent, from 5 tasks on.
  test.each([
    [4, 4, false],
    [4, 5, false], // 80 percent
    [5, 5, true],
    [5, 6, true], // 83
    [8, 9, true], // 89
    [8, 10, false], // 80
    [9, 10, true],
    [80, 100, false],
    [81, 100, true],
  ])('answering for %i of %i tasks: %s', (own, all, isFound) => {
    const answers = [
      ...Array(own).fill('Manager'),
      ...Array(all - own).fill('Editor'),
    ];
    expect(problemsOf(chartOf(BOTH, answeredBy(answers))).roles).toEqual([
      isFound ? open(`Answers for ${own} of the ${all} tasks.`) : NOTHING,
      NOTHING,
    ]);
  });

  test('a task nobody answers for is not one of the five', () => {
    const roleWith = (number) => {
      const answers = [...Array(number).fill('Manager'), ''];
      return problemsOf(chartOf(BOTH, answeredBy(answers))).roles[0];
    };
    expect(roleWith(4)).toEqual(NOTHING);
    expect(roleWith(5).isOpen).toBe(true);
  });

  test('two roles can both answer for nearly everything', () => {
    const answers = Array(5).fill('Manager, Editor');
    const line = 'Answers for 5 of the 5 tasks.';
    expect(problemsOf(chartOf(BOTH, answeredBy(answers))).roles).toEqual([
      open(line),
      open(line),
    ]);
  });

  test('a role in no task has nothing to do, and one in any column has', () => {
    const chart = chartOf(
      ['Does', 'Answers', 'Asked', 'Told', 'Intern', ['Trainee', 'New here']],
      [['A', 'does', 'answers', 'asked', 'told']],
    );
    expect(problemsOf(chart).roles).toEqual([
      NOTHING,
      NOTHING,
      NOTHING,
      NOTHING,
      open('Nothing to do.'),
      kept('Nothing to do.', 'Kept: New here'),
    ]);
  });

  test('AC-27: nearly everything can be kept with a reason', () => {
    const answers = Array(5).fill('Manager');
    const roles = [['Manager', 'A team of two'], 'Editor'];
    expect(problemsOf(chartOf(roles, answeredBy(answers))).roles[0]).toEqual(
      kept('Answers for 5 of the 5 tasks.', 'Kept: A team of two'),
    );
  });
});

test('AC-28: a ready chart has one entry for each row, and nothing in it', () => {
  expect(problemsOf(REPORT)).toEqual({
    roles: [NOTHING, NOTHING, NOTHING],
    tasks: [NOTHING, NOTHING, NOTHING],
  });
});

test('an empty chart has no entries', () => {
  expect(problemsOf(chartOf())).toEqual({ roles: [], tasks: [] });
});

describe('R11: the whole chart', () => {
  test('AC-23: a column for each role, with its letters', () => {
    expect(wholeChart(REPORT)).toEqual({
      columns: ['Task', 'Manager', 'Editor', 'Designer'],
      rows: [
        {
          id: 't1',
          cells: ['Collect the numbers', 'A', 'R', 'I'],
          warnings: [],
        },
        { id: 't2', cells: ['Write the text', 'C', 'R, A', ''], warnings: [] },
        { id: 't3', cells: ['Lay out the pages', 'I', 'A', 'R'], warnings: [] },
      ],
    });
  });

  test.each([
    [
      'all four, in the order R, A, C, I',
      ['Editor', 'Editor', 'Editor', 'Editor'],
      'R, A, C, I',
    ],
    ['only what there is', ['Editor', 'Manager', '', 'Editor'], 'R, I'],
    ['the same role twice in a cell', ['Editor, EDITOR ,', 'Manager'], 'R'],
    [
      'a role that is not in the list is left out',
      ['Editor, Ghost', 'Manager'],
      'R',
    ],
  ])('%s', (_, task, letters) => {
    const { columns, rows } = wholeChart(chartOf(['Editor'], [['A', ...task]]));
    expect(columns).toEqual(['Task', 'Editor']);
    expect(rows[0].cells).toEqual(['A', letters]);
  });

  test.each([
    ['nobody who answers', ['Editor', ''], ['Nobody answers for it']],
    ['nobody who does it', ['', 'Editor'], ['Nobody does it']],
    ['neither', ['', ''], ['Nobody answers for it', 'Nobody does it']],
    [
      'a reason does not take it away',
      ['Editor', '', '', '', 'We like it so'],
      ['Nobody answers for it'],
    ],
    ['two who answer is no warning here', ['Editor', 'Manager, Editor'], []],
    [
      'a role without a column of its own',
      ['Editor', 'Ghost', 'ghost'],
      ['Not in your roles: "Ghost"'],
    ],
  ])('AC-24: %s', (_, task, warnings) => {
    const { rows } = wholeChart(chartOf(BOTH, [['A', ...task]]));
    expect(rows[0].warnings).toEqual(warnings);
  });

  test('tasks without text and roles without a name are left out', () => {
    const chart = chartOf(
      ['Manager', '  ', 'Editor'],
      [
        ['', 'Editor', 'Manager'],
        ['  ', 'Editor', 'Manager'],
        ['A', 'Editor', 'Manager'],
      ],
    );
    expect(wholeChart(chart)).toEqual({
      columns: ['Task', 'Manager', 'Editor'],
      rows: [{ id: 't3', cells: ['A', 'A', 'R'], warnings: [] }],
    });
  });
});

import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { sheet } from './logic.js';
import { chartOf, REPORT } from './testChart.js';

const HEADER =
  'chart,row,role,keep it because,task,does it,answers for it,asked first,told after,found,missing,chart number';
const csv = (...charts) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { charts, selectedId: null }));
// What is in a chart, without the ids and the time, which an import makes new.
const partsOf = ({ title, roles, tasks }) => {
  const withoutId = (row) => ({ ...row, id: '' });
  return { title, roles: roles.map(withoutId), tasks: tasks.map(withoutId) };
};

const odd = chartOf(
  [
    ['=SUM(A1)', '+3; or "more"'],
    '@home',
    '-5',
    "'quoted",
    '007',
    'Caf\u00e9 \u{1F680} | x',
    ['x'.repeat(60), 'y'.repeat(200)],
  ],
  [
    ['=1+1, "all"', '=SUM(A1), @home', '-5', '007', "'quoted"],
    ['1.10', 'Caf\u00e9 \u{1F680} | x,', 'Ghost', '+1', '@home', '-'],
    [
      'z'.repeat(200),
      'a'.repeat(300),
      'b'.repeat(300),
      '',
      '',
      'c'.repeat(200),
    ],
  ],
);
const empty = chartOf();
const onlyRoles = chartOf(['Manager', '']);
const unfinished = chartOf(
  ['', 'Editor'],
  [
    ['', 'Editor'],
    ['Write it', '', '', '', '', 'Later'],
  ],
);
const found = chartOf(
  ['Manager', 'Editor', ['Intern', 'New here'], 'Designer'],
  [
    ['Pay it', 'Editor', '', 'Ghost'],
    ['Sign it', 'Editor', 'Manager, Editor', '', '', 'The law asks for it'],
    ['Send it', '', 'Editor'],
  ],
);

describe('CSV', () => {
  test('AC-34: a row for each role, then each task, and one for an empty chart', () => {
    expect(csv(REPORT, { ...empty, title: 'Empty' }).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Yearly report,role 1,Manager,,,,,,,,,1',
      'Yearly report,role 2,Editor,,,,,,,,,1',
      'Yearly report,role 3,Designer,,,,,,,,,1',
      'Yearly report,task 1,,,Collect the numbers,Editor,Manager,,Designer,,,1',
      'Yearly report,task 2,,,Write the text,Editor,Editor,Manager,,,,1',
      'Yearly report,task 3,,,Lay out the pages,Designer,Editor,,Manager,,,1',
      'Empty,,,,,,,,,,Add a role,2',
      '',
    ]);
  });

  test('"found" has the lines of what was found, with a space between them', () => {
    expect(
      csvRows(sheet, { charts: [found], selectedId: null }).map((row) => [
        row.row,
        row.found,
        row.missing,
      ]),
    ).toEqual([
      ['role 1', '', 'Add the missing role'],
      ['role 2', '', 'Add the missing role'],
      ['role 3', 'Nothing to do. Kept: New here', 'Add the missing role'],
      ['role 4', 'Nothing to do.', 'Add the missing role'],
      [
        'task 1',
        'Not in your roles: "Ghost". Nobody answers for it.',
        'Add the missing role',
      ],
      [
        'task 2',
        'Two roles answer for it: Manager, Editor. Kept: The law asks for it',
        'Add the missing role',
      ],
      ['task 3', 'Nobody does it.', 'Add the missing role'],
    ]);
  });

  test('AC-38: what goes out comes back, also with the same title', () => {
    const charts = [REPORT, odd, REPORT, empty, onlyRoles, unfinished, found];
    const read = fromCsv(sheet, csv(...charts));
    expect(read.found.map(({ value }) => value && partsOf(value))).toEqual(
      charts.map(partsOf),
    );
    expect(read.found.map(({ status }) => status)).toEqual([
      'Ready',
      'Add the missing role',
      'Ready',
      'Add a role',
      'Name every role',
      'Name every role',
      'Add the missing role',
    ]);
    expect(read.found[0].detail).toBe('3 roles, 3 tasks.');
    expect(read.unused).toEqual([]);
    expect(read.unnamed).toBe(false);
  });

  test('R15: "found" and "missing" are skipped, and worked out again', () => {
    const read = fromCsv(
      sheet,
      'MISSING,Found,Task,Role,Chart\nReady,Nobody does it.,,Editor,Shop\nReady,,Pay it,,Shop\n',
    );
    expect(read.unused).toEqual([]);
    expect(read.found).toHaveLength(1);
    expect(read.found[0]).toMatchObject({
      title: 'Shop',
      detail: '1 role, 1 task.',
      status: 'Say who answers for it',
    });
  });

  test('R15: a role that is not in the list is imported as it is', () => {
    const { found: all } = fromCsv(
      sheet,
      'chart,role,task,does it,answers for it\nShop,Editor,,,\nShop,,Pay it,"ghost , EDITOR,",Editor\n',
    );
    expect(all[0].status).toBe('Add the missing role');
    expect(all[0].value.tasks[0].does).toBe('ghost , EDITOR,');
    expect(all[0].value.roles).toHaveLength(1);
  });

  test('R15: the letters are not read as headings', () => {
    const { found: all, unused } = fromCsv(
      sheet,
      'chart,task,R,A,C,I\nShop,Pay it,Editor,Editor,Editor,Editor\n',
    );
    expect(unused).toEqual(['R', 'A', 'C', 'I']);
    expect(all[0].value.tasks[0]).toMatchObject({
      text: 'Pay it',
      does: '',
      answers: '',
      asked: '',
      told: '',
    });
  });

  test('R15: a row without a role or a task gives an empty chart', () => {
    const { found: all } = fromCsv(sheet, 'chart,role,task\nShop,,\n');
    expect(all[0]).toMatchObject({
      status: 'Add a role',
      value: { title: 'Shop', roles: [], tasks: [] },
    });
  });

  test.each([
    ['role', 'Role', 60],
    ['task', 'Task', 200],
    ['does it', 'Does it', 300],
    ['answers for it', 'Answers for it', 300],
    ['asked first', 'Asked first', 300],
    ['told after', 'Told after', 300],
  ])('R15: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `chart,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `Row 2: "${name}" is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test.each(['role', 'task'])(
    'R15: the reason beside a %s has a limit too',
    (one) => {
      const read = (length) =>
        fromCsv(
          sheet,
          `chart,row,${one},keep it because\nShop,${one} 1,A,${'x'.repeat(length)}\n`,
        ).found[0];
      expect(read(200).problem).toBeUndefined();
      expect(read(201).problem).toBe(
        'Row 2: "Keep it because" is 201 characters. The limit is 200.',
      );
    },
  );

  test.each([
    ['roles', 'role', 20],
    ['tasks', 'task', 100],
  ])('R15: the most %s fit, and one more does not', (table, column, limit) => {
    const read = (number) =>
      fromCsv(sheet, `chart,${column}\n${'Shop,Some\n'.repeat(number)}`)
        .found[0];
    expect(read(limit).value[table]).toHaveLength(limit);
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `There are ${limit + 1} ${table}. The limit is ${limit}.`,
    });
  });
});

describe('Markdown', () => {
  test('AC-33, AC-39: is the layout of the spec, and comes back', () => {
    const text = `## Yearly report

### Roles

| Role | Keep it because | Found |
| --- | --- | --- |
| Manager |  |  |
| Editor |  |  |
| Designer |  |  |

### Tasks

| Task | Does it | Answers for it | Asked first | Told after | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- |
| Collect the numbers | Editor | Manager |  | Designer |  |  |
| Write the text | Editor | Editor | Manager |  |  |  |
| Lay out the pages | Designer | Editor |  | Manager |  |  |
`;
    expect(toMarkdown(sheet, REPORT)).toBe(text);
    const { found: all } = fromText(sheet, text);
    expect(all).toHaveLength(1);
    expect(all[0].status).toBe('Ready');
    expect(partsOf(all[0].value)).toEqual(partsOf(REPORT));
  });

  test('an empty chart says "No tasks yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe('## Yearly report\n\nNo tasks yet.\n');
    expect(partsOf(fromText(sheet, text).found[0].value)).toEqual(
      partsOf(empty),
    );
  });

  test('what was found is in the last column', () => {
    const lines = toMarkdown(sheet, found).split('\n');
    expect(lines).toContain('| Designer |  | Nothing to do. |');
    expect(lines).toContain(
      '| Send it |  | Editor |  |  |  | Nobody does it. |',
    );
  });

  test.each([
    ['odd text', odd],
    ['a chart with only roles', onlyRoles],
    ['an unfinished chart', unfinished],
    ['a chart with something found', found],
  ])('%s comes back as it was', (_, chart) => {
    const { found: all } = fromText(sheet, toMarkdown(sheet, chart));
    expect(partsOf(all[0].value)).toEqual(partsOf(chart));
  });
});

describe('R13: adding several at once', () => {
  // The chart has 3 roles and 3 tasks already.
  const add = (table, text) => {
    let count = 0;
    const makeId = () => `new${(count += 1)}`;
    return addSeveral(sheet, REPORT, table, text, makeId);
  };
  const added = (table, text) => add(table, text).item[table].slice(3);

  test('AC-8: tasks come in with every column', () => {
    expect(
      added(
        'tasks',
        'Print it\tEditor, Designer\tManager\tEditor\tDesigner\tA reason\n=1+1\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        text: 'Print it',
        does: 'Editor, Designer',
        answers: 'Manager',
        asked: 'Editor',
        told: 'Designer',
        keep: 'A reason',
      },
      {
        id: 'new2',
        text: '=1+1',
        does: '',
        answers: '',
        asked: '',
        told: '',
        keep: '',
      },
    ]);
  });

  test('roles come in with their reason', () => {
    expect(added('roles', 'Intern\tNew here\nPrinter\n')).toEqual([
      { id: 'new1', name: 'Intern', keep: 'New here' },
      { id: 'new2', name: 'Printer', keep: '' },
    ]);
  });

  test.each(['- One\n- Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added('roles', text).map(({ name }) => name)).toEqual([
        'One',
        'Two',
      ]);
      expect(added('tasks', text).map(({ text: words }) => words)).toEqual([
        'One',
        'Two',
      ]);
    },
  );

  test.each([
    ['roles', 'Role\tKeep it because', '1 role'],
    ['tasks', 'task\tDOES IT', '1 task'],
    [
      'tasks',
      'Task\tDoes it\tAnswers for it\tAsked first\tTold after\tKeep it because',
      '1 task',
    ],
  ])('in %s, a line with headings is left out: %j', (table, line, words) => {
    const { item, message } = add(table, `${line}\nOne\n`);
    expect(item[table]).toHaveLength(4);
    expect(message).toBe(
      `Added ${words}. The line with the headings was left out.`,
    );
  });

  test.each([
    ['roles', 'Role'],
    ['tasks', 'Task'],
  ])('in %s, one heading alone is text', (table, line) => {
    expect(added(table, `${line}\nOne\n`)).toHaveLength(2);
  });

  test.each([
    [
      'a role that is too long',
      'roles',
      `Good\n${'x'.repeat(61)}`,
      'Line 2: "Role" is 61 characters. The limit is 60. Nothing was added.',
    ],
    [
      'a task that is too long',
      'tasks',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "Task" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'a cell that is too long',
      'tasks',
      `Good\nToo\t${'x'.repeat(301)}`,
      'Line 2: "Does it" is 301 characters. The limit is 300. Nothing was added.',
    ],
    [
      'a cell too many',
      'roles',
      'Good\nIntern\tNew\tmore',
      'Line 2: There are more than 2 cells. Nothing was added.',
    ],
    ['nothing in it', 'tasks', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, table, text, problem) => {
    expect(add(table, text)).toEqual({ problem });
  });

  test.each([
    // 3 are there already: 3 + 17 = 20, and 3 + 97 = 100.
    ['roles', 17, 20],
    ['tasks', 97, 100],
  ])('AC-10: the most %s fit, and one more does not', (table, more, limit) => {
    expect(add(table, 'Some\n'.repeat(more)).item[table]).toHaveLength(limit);
    expect(add(table, 'Some\n'.repeat(more + 1))).toEqual({
      problem: `That would make ${limit + 1} ${table}. The limit is ${limit}. Nothing was added.`,
    });
  });
});

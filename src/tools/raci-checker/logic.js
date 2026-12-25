// The rules from specs/raci-checker.md. chart.js has what is found in a chart.
// src/lib/sheet/ holds, saves, exports and imports the charts.
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import { inWords, kindsOf, NAME_LIMIT, problemsOf } from './chart.js';

export const STATUS = {
  noRoles: 'Add a role',
  noName: 'Name every role',
  twice: 'Remove the duplicate',
  noTasks: 'Add a task',
  noText: 'Name every task',
  strangers: 'Add the missing role',
  noAnswer: 'Say who answers for it',
  many: 'Choose one to answer for it',
  noDoer: 'Say who does it',
  idle: 'Give every role a task',
  busy: 'Share the load',
  ready: 'Ready',
};

// The first row with the same words as one above it, or null.
function firstTwin(rows, part) {
  for (const [index, row] of rows.entries()) {
    const first = rows.findIndex((one) => isSameText(one[part], row[part]));
    if (first < index) return { index, first };
  }
  return null;
}

// What to do about a row: the button and where it goes.
const goToRole = ({ roles }, index) => ({
  action: `Go to role ${index + 1}`,
  goTo: { row: roles[index].id, part: 'name' },
});
const goToTask = ({ tasks }, index, part = 'text') => ({
  action: `Go to task ${index + 1}`,
  goTo: { row: tasks[index].id, part },
});

function rolesGap(chart) {
  const { roles } = chart;
  if (roles.length === 0) {
    return {
      status: 'noRoles',
      message: 'Who is involved? Use roles, not names.',
      action: 'Add a role',
      goTo: 'roles',
    };
  }
  const empty = roles.findIndex(({ name }) => !isFilled(name));
  if (empty !== -1) {
    return {
      status: 'noName',
      message: `Role ${empty + 1} has no name. What role is it?`,
      ...goToRole(chart, empty),
    };
  }
  const joined = roles.findIndex(({ name }) => name.includes(','));
  if (joined !== -1) {
    return {
      status: 'noName',
      message: `Role ${joined + 1} has a comma in it. Are those two roles? Give each a row of its own.`,
      ...goToRole(chart, joined),
    };
  }
  const twin = firstTwin(roles, 'name');
  return (
    twin && {
      status: 'twice',
      message: `Roles ${twin.first + 1} and ${twin.index + 1} are the same. Which one stays?`,
      ...goToRole(chart, twin.index),
    }
  );
}

function tasksGap(chart) {
  const { tasks } = chart;
  if (tasks.length === 0) {
    return {
      status: 'noTasks',
      message: 'What has to get done?',
      action: 'Add a task',
      goTo: 'tasks',
    };
  }
  const empty = tasks.findIndex(({ text }) => !isFilled(text));
  if (empty !== -1) {
    return {
      status: 'noText',
      message: `Task ${empty + 1} has no text. What has to get done?`,
      ...goToTask(chart, empty),
    };
  }
  const twin = firstTwin(tasks, 'text');
  return (
    twin && {
      status: 'twice',
      message: `Tasks ${twin.first + 1} and ${twin.index + 1} are the same. Which one stays?`,
      ...goToTask(chart, twin.index),
    }
  );
}

function strangersGap(chart, index, [{ name, part }]) {
  if (name.length > NAME_LIMIT) {
    return {
      message: `Task ${index + 1} has a role name that is too long. Is there a comma missing?`,
      ...goToTask(chart, index, part),
    };
  }
  return {
    message: `"${name}" is in task ${index + 1}, but not in your roles. Is it a new role, or a typo?`,
    action: `Add "${name}"`,
    goTo: { add: 'roles', parts: { name } },
  };
}

// The problems in the tasks and the roles, in the order of R1. A reason closes
// the ones that say so.
const PROBLEMS = [
  { kind: 'strangers', table: 'tasks', ask: strangersGap },
  {
    kind: 'noAnswer',
    table: 'tasks',
    ask: (chart, index) => ({
      message: `If "${chart.tasks[index].text.trim()}" goes wrong, who answers for it?`,
      ...goToTask(chart, index, 'answers'),
    }),
  },
  {
    kind: 'many',
    table: 'tasks',
    canKeep: true,
    ask: (chart, index, names) => ({
      message: `${inWords(names.length)} roles answer for "${chart.tasks[index].text.trim()}". Who has the final say?`,
      ...goToTask(chart, index, 'answers'),
    }),
  },
  {
    kind: 'noDoer',
    table: 'tasks',
    ask: (chart, index) => ({
      message: `Who does "${chart.tasks[index].text.trim()}"?`,
      ...goToTask(chart, index, 'does'),
    }),
  },
  {
    kind: 'idle',
    table: 'roles',
    canKeep: true,
    ask: (chart, index) => ({
      message: `"${chart.roles[index].name.trim()}" has nothing to do. Why are they on the chart?`,
      ...goToRole(chart, index),
    }),
  },
  {
    kind: 'busy',
    table: 'roles',
    canKeep: true,
    ask: (chart, index, [own, all]) => ({
      message: `"${chart.roles[index].name.trim()}" answers for ${own} of the ${all} tasks. What happens when they are away?`,
      ...goToRole(chart, index),
    }),
  },
];

// The most important thing that is missing, or null: { status, message, action,
// goTo }.
function firstGap(chart) {
  const gap = rolesGap(chart) ?? tasksGap(chart);
  if (gap) return gap;
  const kinds = kindsOf(chart);
  for (const { kind, table, canKeep, ask } of PROBLEMS) {
    const index = kinds[table].findIndex(
      (row, place) =>
        row[kind] && !(canKeep && isFilled(chart[table][place].keep)),
    );
    if (index !== -1)
      return { status: kind, ...ask(chart, index, kinds[table][index][kind]) };
  }
  return null;
}

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(chart) {
  const gap = firstGap(chart);
  return gap && { message: gap.message, action: gap.action, goTo: gap.goTo };
}

const plural = (count, one) => (count === 1 ? one : `${one}s`);

// R4.
export function counts(chart) {
  const { roles, tasks } = chart;
  const found = problemsOf(chart);
  const openIn = (rows, part, table) =>
    rows.filter(
      (row, index) =>
        !isFilled(row[part]) ||
        (table === 'roles' && row[part].includes(',')) ||
        found[table][index].isOpen ||
        rows.findIndex((one) => isSameText(one[part], row[part])) < index,
    ).length;
  return [
    { id: 'roles', count: roles.length, words: plural(roles.length, 'role') },
    { id: 'tasks', count: tasks.length, words: plural(tasks.length, 'task') },
    {
      id: 'toSettle',
      count: openIn(roles, 'name', 'roles') + openIn(tasks, 'text', 'tasks'),
      words: 'to settle',
    },
  ];
}

const foundIn = (table) => (chart, row) =>
  problemsOf(chart)[table][chart[table].indexOf(row)].lines.join(' ');

export const sheet = {
  key: 'charts',
  item: 'chart',
  items: 'charts',
  untitled: 'Untitled chart',
  column: 'chart',
  example: 'Yearly report',
  main: 'tasks',
  fields: {},
  tables: {
    roles: {
      item: 'role',
      items: 'roles',
      limit: 20,
      parts: {
        name: { name: 'role', limit: NAME_LIMIT },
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
  worked: {
    rows: {
      roles: { found: foundIn('roles') },
      tasks: { found: foundIn('tasks') },
    },
  },
  ready: STATUS.ready,
  status: (chart) => STATUS[firstGap(chart)?.status ?? 'ready'],
};

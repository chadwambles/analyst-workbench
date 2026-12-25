// What the tool finds in a chart, and the whole chart. Rules R8 to R12 in
// specs/raci-checker.md.
import { isFilled, plain } from '../../lib/sheet/work.js';

export const NAME_LIMIT = 60;
// In the order in which they are looked at, with the letter in the whole chart.
const PLACES = [
  ['does', 'R'],
  ['answers', 'A'],
  ['asked', 'C'],
  ['told', 'I'],
];
const FEW_TASKS = 5;
const NEARLY_ALL = 0.8;
const NUMBERS = 'Two Three Four Five Six Seven Eight Nine Ten'.split(' ');

// R8. The roles in a cell, each once, as they were typed.
function namesIn(cell) {
  const names = new Map();
  for (const name of cell.split(',').map((part) => part.trim())) {
    if (name && !names.has(plain(name))) names.set(plain(name), name);
  }
  return [...names.values()];
}

// The roles in a task that are not in the list: [{ name, part }], or null.
function strangersIn(task, roles) {
  const known = new Set(roles.map(({ name }) => plain(name)));
  const found = PLACES.flatMap(([part]) =>
    namesIn(task[part])
      .filter((name) => !known.has(plain(name)))
      .map((name) => ({ name, part })),
  );
  return found.length > 0 ? found : null;
}

export const inWords = (count) => NUMBERS[count - 2] ?? String(count);
export const answerersOf = ({ answers }) => namesIn(answers);

// What is wrong with each row, by kind. A role without a name has nothing. For a
// role: { idle, busy: [how many it answers for, of how many] }.
export function kindsOf({ roles, tasks }) {
  const answered = tasks.map(answerersOf).filter((names) => names.length > 0);
  const inTasks = new Set(
    tasks.flatMap((task) =>
      PLACES.flatMap(([part]) => namesIn(task[part]).map(plain)),
    ),
  );
  return {
    tasks: tasks.map((task) => {
      const answerers = answerersOf(task);
      return {
        strangers: strangersIn(task, roles),
        noAnswer: answerers.length === 0,
        many: answerers.length > 1 && answerers,
        noDoer: namesIn(task.does).length === 0,
      };
    }),
    roles: roles.map(({ name }) => {
      const own = answered.filter((names) =>
        names.some((one) => plain(one) === plain(name)),
      ).length;
      const isBusy =
        answered.length >= FEW_TASKS && own > answered.length * NEARLY_ALL;
      return {
        idle: tasks.length > 0 && isFilled(name) && !inTasks.has(plain(name)),
        busy: isBusy && [own, answered.length],
      };
    }),
  };
}

// Each name once, as it was typed first.
const quotedOnce = (found) =>
  namesIn(found.map(({ name }) => name).join(','))
    .map((name) => `"${name}"`)
    .join(', ');
const taskLines = ({ strangers, noAnswer, many, noDoer }) => [
  strangers && `Not in your roles: ${quotedOnce(strangers)}.`,
  noAnswer && 'Nobody answers for it.',
  many && `${inWords(many.length)} roles answer for it: ${many.join(', ')}.`,
  noDoer && 'Nobody does it.',
];
const roleLines = ({ idle, busy }) => [
  idle && 'Nothing to do.',
  busy && `Answers for ${busy[0]} of the ${busy[1]} tasks.`,
];

const withReason = (lines, keep, canKeep, mustSettle) => {
  const isKept = Boolean(canKeep) && isFilled(keep);
  const all = lines.filter(Boolean);
  return {
    lines: isKept ? [...all, `Kept: ${keep.trim()}`] : all,
    isOpen: Boolean(mustSettle) || (Boolean(canKeep) && !isKept),
  };
};

// R12. For each task and each role: { lines, isOpen }.
export function problemsOf(chart) {
  const kinds = kindsOf(chart);
  return {
    roles: kinds.roles.map((kind, index) =>
      withReason(
        roleLines(kind),
        chart.roles[index].keep,
        kind.idle || kind.busy,
      ),
    ),
    tasks: kinds.tasks.map((kind, index) =>
      withReason(
        taskLines(kind),
        chart.tasks[index].keep,
        kind.many,
        kind.strangers || kind.noAnswer || kind.noDoer,
      ),
    ),
  };
}

// R11. A row for each task and a column for each role: { columns, rows: [{ id,
// cells, warnings }] }.
export function wholeChart({ roles, tasks }) {
  const names = roles.map(({ name }) => name.trim()).filter(Boolean);
  return {
    columns: ['Task', ...names],
    rows: tasks
      .filter(({ text }) => isFilled(text))
      .map((task) => {
        const lettersOf = (name) =>
          PLACES.filter(([part]) =>
            namesIn(task[part]).some((one) => plain(one) === plain(name)),
          )
            .map(([, letter]) => letter)
            .join(', ');
        const strangers = strangersIn(task, roles);
        return {
          id: task.id,
          cells: [task.text.trim(), ...names.map(lettersOf)],
          warnings: [
            strangers && `Not in your roles: ${quotedOnce(strangers)}`,
            answerersOf(task).length === 0 && 'Nobody answers for it',
            namesIn(task.does).length === 0 && 'Nobody does it',
          ].filter(Boolean),
        };
      }),
  };
}

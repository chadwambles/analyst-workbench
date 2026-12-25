// The rules from specs/access-matrix.md. matrix.js has the ones about the whole
// matrix. src/lib/sheet/ holds, saves, exports and imports the matrices.
import { isFilled } from '../../lib/sheet/work.js';
import {
  ACTIONS,
  fullRows,
  isAbout,
  openPairs,
  rolesOf,
  ROW_LIMIT,
  thingsOf,
} from './matrix.js';

export const STATUS = {
  noRows: 'Add a row',
  noName: 'Name the role and the thing',
  twice: 'Say it once',
  uncovered: 'Cover every role',
  open: 'Decide every action',
  unseen: 'Let them see it',
  ownWork: 'Check who approves',
  noReason: 'Say why they may delete',
  nobody: 'Find who can do it',
  ready: 'Ready',
};

const isYes = (value) => value === 'yes';
const quoted = (name) => `"${name.trim()}"`;

const goToRow = (matrix, row, part) => ({
  action: `Go to row ${matrix.rows.indexOf(row) + 1}`,
  goTo: { row: row.id, part },
});

// The first row for which find gives a part, as { row, part }, or undefined.
function firstRow({ rows }, find) {
  for (const row of rows) {
    const part = find(row);
    if (part) return { row, part };
  }
  return undefined;
}

function nameGap(matrix) {
  if (matrix.rows.length === 0) {
    return {
      status: STATUS.noRows,
      message: 'Who uses it, and what is in it?',
      action: 'Add a row',
      goTo: { add: 'rows', parts: {} },
    };
  }
  const unnamed = firstRow(matrix, (row) =>
    ['role', 'thing'].find((part) => !isFilled(row[part])),
  );
  if (unnamed) {
    const { row, part } = unnamed;
    const number = matrix.rows.indexOf(row) + 1;
    return {
      status: STATUS.noName,
      message:
        part === 'role'
          ? `Row ${number} has no role. Who is it about?`
          : `Row ${number} has no thing. What is it that they may see or change?`,
      ...goToRow(matrix, row, part),
    };
  }
  for (const [index, row] of matrix.rows.entries()) {
    const first = matrix.rows.findIndex(isAbout(row.role, row.thing));
    if (first < index) {
      return {
        status: STATUS.twice,
        message: `Rows ${first + 1} and ${index + 1} are both about ${quoted(row.role)} and ${quoted(row.thing)}. Which one is right?`,
        ...goToRow(matrix, row, 'role'),
      };
    }
  }
  const [pair] = openPairs(matrix);
  return pair
    ? {
        status: STATUS.uncovered,
        message: `What may ${quoted(pair.role)} do with ${quoted(pair.thing)}? Nobody has said.`,
        action: 'Add this row',
        goTo: { add: 'rows', parts: pair },
      }
    : null;
}

const maker = (row) =>
  ['create', 'change'].find((action) => isYes(row[action]));

// What to look for in the rows, in the order of R1. find gives the part to go to.
const CHECKS = [
  {
    status: STATUS.open,
    find: (row) => ACTIONS.find((action) => row[action] === ''),
    ask: (role, thing, action) => `May ${role} ${action} ${thing}?`,
  },
  {
    status: STATUS.unseen,
    find: (row) =>
      !isYes(row.see) && ACTIONS.find((action) => isYes(row[action])),
    ask: (role, thing, action) =>
      `${role} may ${action} ${thing}, but not see it. Is that right?`,
  },
  {
    status: STATUS.ownWork,
    find: (row) => isYes(row.approve) && !isFilled(row.why) && maker(row),
    part: 'why',
    ask: (role, thing, action) =>
      `${role} may ${action} ${thing} and approve it too. Who checks their work?`,
  },
  {
    status: STATUS.noReason,
    find: (row) => isYes(row.delete) && !isFilled(row.why) && 'why',
    ask: (role, thing) =>
      `Why may ${role} delete ${thing}? What if it is a mistake?`,
  },
];

function rowGap(matrix) {
  for (const { status, find, part, ask } of CHECKS) {
    const found = firstRow(matrix, find);
    if (found) {
      const { row } = found;
      return {
        status,
        message: ask(quoted(row.role), quoted(row.thing), found.part),
        ...goToRow(matrix, row, part ?? found.part),
      };
    }
  }
  return null;
}

// R10.
function nobodyGap(matrix) {
  for (const thing of thingsOf(matrix)) {
    const rows = matrix.rows.filter((row) => isAbout(row.role, thing)(row));
    const action = ACTIONS.find((one) =>
      rows.every((row) => row[one] === 'no'),
    );
    if (action) {
      return {
        status: STATUS.nobody,
        message: `Nobody may ${action} ${quoted(thing)}. Who can, or does it never happen?`,
        ...goToRow(matrix, rows[0], action),
      };
    }
  }
  return null;
}

const firstGap = (matrix) =>
  nameGap(matrix) ?? rowGap(matrix) ?? nobodyGap(matrix);

// R1.
export const matrixStatus = (matrix) =>
  firstGap(matrix)?.status ?? STATUS.ready;

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(matrix) {
  const gap = firstGap(matrix);
  if (!gap) return null;
  const { message, action, goTo } = gap;
  return { message, action, goTo };
}

// R4.
export function counts(matrix) {
  const [roles, things] = [rolesOf(matrix).length, thingsOf(matrix).length];
  const open = fullRows(matrix)
    .flatMap((row) => ACTIONS.map((action) => row[action]))
    .filter((answer) => answer === '').length;
  return [
    { id: 'roles', count: roles, words: roles === 1 ? 'role' : 'roles' },
    { id: 'things', count: things, words: things === 1 ? 'thing' : 'things' },
    {
      id: 'open',
      count: open + ACTIONS.length * openPairs(matrix).length,
      words: 'not decided',
    },
  ];
}

const ANSWERS = {
  choices: { yes: 'Yes', no: 'No', none: 'N/A' },
  also: { y: 'yes', n: 'no', 'not applicable': 'none', na: 'none', '?': '' },
};

export const sheet = {
  key: 'matrices',
  item: 'matrix',
  items: 'matrices',
  untitled: 'Untitled matrix',
  column: 'matrix',
  example: 'Invoices',
  fields: {},
  tables: {
    rows: {
      item: 'row',
      items: 'rows',
      limit: ROW_LIMIT,
      parts: {
        role: { name: 'role', limit: 60 },
        thing: { name: 'thing', limit: 60 },
        ...Object.fromEntries(
          ACTIONS.map((action) => [action, { name: action, ...ANSWERS }]),
        ),
        why: { name: 'why', limit: 200 },
      },
    },
  },
  ready: STATUS.ready,
  status: matrixStatus,
};

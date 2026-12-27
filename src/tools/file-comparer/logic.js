// The rules from specs/file-comparer.md. files.js takes in the files, same.js says
// when two values are the same, compare.js compares, and summary.js writes what
// came out. src/lib/sheet/ holds, saves, exports and imports the comparisons.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { isOutOfDate, keysOf, numberOf, withCode } from './compare.js';
import { shape } from './sheet.js';

export const STATUS = {
  noOld: 'Open the old file',
  noNew: 'Open the new file',
  none: 'Add the columns',
  noName: 'Name every column',
  double: 'Remove a duplicate column',
  noKey: 'Say what makes a row unique',
  toCompare: 'Compare the files',
  leftOut: 'Look at the rows left out',
  oneFile: 'Look at a column',
  ready: 'Ready',
};
export const WHY_NOT = 'Why those rows can be left out';

const isSameName = (a, b) => a.name.trim() === b.name.trim();
const firstLike = (rows, row) => rows.findIndex((one) => isSameName(one, row));

// Whether a column is in one file only, or in none.
export const isMissing = ({ where }) => Object.hasOwn(WHERE, where);
const WHERE = {
  old: 'is only in the old file. Did someone remove it, or does it have another name in the new file? Say why it\'s fine, or choose "Leave out".',
  new: 'is only in the new file. Did someone add it, or does it have another name in the old file? Say why it\'s fine, or choose "Leave out".',
  none: "is in neither file. Check the name, delete it, or say why it's fine.",
};

// "6 rows weren't compared, because the value that makes a row unique is missing or used more than once."
export const leftOutWords = (count) =>
  count === 1
    ? "1 row wasn't compared, because the value that makes a row unique is missing or used more than once."
    : `${count.toLocaleString('en-US')} rows weren't compared, because the value that makes a row unique is missing or used more than once.`;

// R1 and R3.
const GAPS = [
  {
    status: STATUS.noOld,
    when: ({ oldFile }) => !isFilled(oldFile),
    ask: 'Which two files do you want to compare? Start with the old one. Both stay on this device.',
    action: STATUS.noOld,
    goTo: { press: STATUS.noOld },
  },
  {
    status: STATUS.noNew,
    when: ({ newFile }) => !isFilled(newFile),
    ask: 'Now open the new one, to see what changed since then.',
    action: STATUS.noNew,
    goTo: { press: STATUS.noNew },
  },
  {
    status: STATUS.none,
    when: ({ columns }) => columns.length === 0,
    ask: 'Which columns do the files have? Add them, or open both files.',
    action: 'Add a column',
    goTo: 'columns',
  },
  {
    status: STATUS.noName,
    table: 'columns',
    when: ({ name }) => !isFilled(name),
    ask: (row, number) =>
      `Column ${number} has no name. Fill in its heading, or delete it.`,
    part: 'name',
  },
  {
    status: STATUS.double,
    table: 'columns',
    when: (row, index, rows) => firstLike(rows, row) < index,
    ask: (row, number, { columns }) =>
      `Column ${number}, ${inQuotes(row.name)}, is the same as column ${firstLike(columns, row) + 1}. Delete one of them.`,
    part: 'name',
  },
  {
    status: STATUS.noKey,
    table: 'columns',
    when: (row, index, rows, comparison) => keysOf(comparison).length === 0,
    ask: 'How can you tell that a row in one file is the same row in the other? Choose "Makes a row unique" for a column such as an order number. You can choose more than one.',
    part: 'use',
  },
  {
    status: STATUS.toCompare,
    when: isOutOfDate,
    ask: 'Everything is set. Compare the files to see what changed. After a refresh, open both files again first.',
    action: STATUS.toCompare,
    goTo: { press: STATUS.toCompare },
  },
  {
    status: STATUS.leftOut,
    when: ({ notCompared, whyNot }) =>
      numberOf(notCompared) > 0 && !isFilled(whyNot),
    ask: ({ notCompared }) => {
      const count = numberOf(notCompared);
      return `${leftOutWords(count)} Choose another column that makes a row unique, or say why ${count === 1 ? 'it' : 'they'} can be left out.`;
    },
    action: `Go to "${WHY_NOT}"`,
    goTo: { part: 'whyNot' },
  },
  {
    status: STATUS.oneFile,
    table: 'columns',
    when: (column) =>
      column.use !== 'skip' && isMissing(column) && !isFilled(column.why),
    ask: ({ name, where }) => `${inQuotes(name)} ${WHERE[where]}`,
    part: 'why',
  },
];

const rules = fromGaps(GAPS, {
  rowNames: { columns: 'column' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R4.
export const counts = (comparison) => [
  countOf('columns', comparison.columns.length, 'column'),
  ...['changed', 'added', 'removed'].map((part) => {
    const count = isOutOfDate(comparison) ? 0 : numberOf(comparison[part]);
    return countOf(part, count, part, part);
  }),
];

export const sheet = {
  ...shape,
  settle: withCode,
  ready: STATUS.ready,
  status: rules.status,
};

// The rules from specs/table-diagram.md. tables.js finds the tables and their links,
// diagram.js draws them and linkWords.js puts the links in words. src/lib/sheet/ holds,
// saves, exports and imports the diagrams.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { boxCount, MOST_BOXES } from './diagram.js';
import { shape } from './sheet.js';
import { linksOf, plain, tablesOf } from './tables.js';

export const STATUS = {
  none: 'Add a column',
  noTable: 'Name every table',
  noName: 'Name every column',
  double: 'Remove a duplicate column',
  tooMany: 'Make it smaller',
  missing: 'Add the missing table',
  check: 'Check a link',
  between: 'Add a table in between',
  noKey: 'Choose a key',
  alone: 'Link every table',
  ready: 'Ready',
};

const isSame = (a, b) =>
  plain(a.name) === plain(b.name) && plain(a.table) === plain(b.table);
const firstLike = (rows, row) => rows.findIndex((one) => isSame(one, row));

const linkOf = (diagram, row) =>
  linksOf(diagram).find(({ column }) => column === row);
// A link without a reason to leave it as it is.
const openLink = (diagram, row) =>
  isFilled(row.why) ? undefined : linkOf(diagram, row);

const fits = (diagram, row) =>
  linkOf(diagram, row).to.length <= shape.tables.columns.parts.table.limit;

const nameOf = (link) =>
  `${inQuotes(link.column.name)} in ${inQuotes(link.from)}`;
const hasColumn = (diagram, { to, toColumn }) =>
  toColumn === '' ||
  tablesOf(diagram)
    .find(({ name }) => name === to)
    .columns.some(({ name }) => plain(name) === plain(toColumn));

// The table that starts at this column, unless there is a reason at it.
const openTable = (diagram, row) =>
  isFilled(row.why)
    ? undefined
    : tablesOf(diagram).find(({ columns }) => columns[0] === row);
const isAlone = (diagram, { name }) =>
  tablesOf(diagram).length > 1 &&
  !linksOf(diagram).some(
    ({ from, to }) => from !== to && (from === name || to === name),
  );

// The column to go to when there are too many tables.
function firstTooMany(diagram) {
  const table = tablesOf(diagram)[MOST_BOXES];
  if (table) return table.columns[0];
  return linksOf(diagram).findLast(({ isThere }) => !isThere).column;
}
const numberOf = (diagram, row) => diagram.columns.indexOf(row) + 1;

const tooMany = (when) => ({
  status: STATUS.tooMany,
  when: (diagram) => when(tablesOf(diagram), diagram),
  ask: (diagram) =>
    `There are ${boxCount(diagram)} tables, and more than ${MOST_BOXES} are hard to read in one picture. Split them into two or more diagrams.`,
  action: (diagram) =>
    `Go to column ${numberOf(diagram, firstTooMany(diagram))}`,
  goTo: (diagram) => ({ row: firstTooMany(diagram).id, part: 'table' }),
});

// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.none,
      when: ({ columns }) => columns.length === 0,
      ask: 'Which table do you want to start with? Add its first column.',
      action: 'Add a column',
      goTo: 'columns',
    },
    {
      status: STATUS.noTable,
      table: 'columns',
      when: ({ table }) => !isFilled(table),
      ask: (row, number) =>
        `Column ${number} has no table. Which one is it in?`,
      part: 'table',
    },
    {
      status: STATUS.noName,
      table: 'columns',
      when: ({ name }) => !isFilled(name),
      ask: ({ table }, number) =>
        `Column ${number} has no name. What is it called in ${inQuotes(table)}?`,
      part: 'name',
    },
    {
      status: STATUS.double,
      table: 'columns',
      when: (row, index, rows) => firstLike(rows, row) < index,
      ask: (row, number, { columns }) =>
        `Column ${number}, ${inQuotes(row.name)} in ${inQuotes(row.table)}, is the same as column ${firstLike(columns, row) + 1}. Delete one of them.`,
      part: 'name',
    },
    tooMany(({ length }) => length > MOST_BOXES),
    {
      status: STATUS.missing,
      table: 'columns',
      when: (row, index, rows, diagram) =>
        openLink(diagram, row)?.isThere === false,
      ask: (row, number, diagram) => {
        const link = linkOf(diagram, row);
        return `${nameOf(link)} links to ${inQuotes(link.to)}, and that table isn't in the list. Add it, or say why it's fine.`;
      },
      // A name that is too long for the list has to be made shorter first.
      action: (row, number, diagram) =>
        fits(diagram, row)
          ? `Add ${inQuotes(linkOf(diagram, row).to)}`
          : undefined,
      goTo: (row, number, diagram) =>
        fits(diagram, row)
          ? {
              add: 'columns',
              parts: { table: linkOf(diagram, row).to, key: 'key' },
            }
          : undefined,
      part: 'to',
    },
    // Those that aren't in the list are in the diagram too.
    tooMany((tables, diagram) => boxCount(diagram) > MOST_BOXES),
    {
      status: STATUS.check,
      table: 'columns',
      when: (row, index, rows, diagram) => {
        const link = openLink(diagram, row);
        return Boolean(link?.isThere) && !hasColumn(diagram, link);
      },
      ask: (row, number, diagram) => {
        const link = linkOf(diagram, row);
        return `${nameOf(link)} links to ${inQuotes(link.toColumn)} in ${inQuotes(link.to)}, and that table has no such column. Check the name, or say why it's fine.`;
      },
      part: 'to',
    },
    {
      status: STATUS.between,
      table: 'columns',
      when: (row, index, rows, diagram) =>
        openLink(diagram, row)?.kind === 'both',
      ask: (row, number, diagram) => {
        const link = linkOf(diagram, row);
        return `${nameOf(link)} has a many to many link to ${inQuotes(link.to)}. That needs a table in between, with a row for each pair. Add one, or say why it's fine.`;
      },
      part: 'link',
    },
    {
      status: STATUS.noKey,
      table: 'columns',
      when: (row, index, rows, diagram) =>
        openTable(diagram, row)?.columns.every(({ key }) => key !== 'key') ??
        false,
      ask: ({ table }, number) =>
        `${inQuotes(table)} has no key. Which column is different in every row? Choose "Key" for it, or fill in "Why it's fine" at column ${number}.`,
      part: 'key',
    },
    {
      status: STATUS.alone,
      table: 'columns',
      when: (row, index, rows, diagram) => {
        const table = openTable(diagram, row);
        return Boolean(table) && isAlone(diagram, table);
      },
      ask: ({ table }, number) =>
        `${inQuotes(table)} links to nothing, and nothing links to it. Does one of its columns point to another table, or does another table point to it? Fill in "Links to", or fill in "Why it's fine" at column ${number}.`,
      part: 'to',
    },
  ],
  { rowNames: { columns: 'column' }, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4.
export const counts = (diagram) => [
  countOf('tables', tablesOf(diagram).length, 'table'),
  countOf('columns', diagram.columns.length, 'column'),
  countOf('links', linksOf(diagram).length, 'link'),
];

export const sheet = { ...shape, ready: STATUS.ready, status: rules.status };

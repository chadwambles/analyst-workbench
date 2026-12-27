// R8 in specs/csv-masker.md: what an opened file adds to a plan.
import { looksLikeData as hasContact, namesOf } from '../../lib/columnNames.js';
import { finish } from '../../lib/readCsv.js';
import { readValue } from '../../lib/readValue.js';
import { newRow } from '../../lib/sheet/work.js';
import { kindOf } from './look.js';
import { shape } from './sheet.js';

// raw: from lib/readCsv.js. The first row can be a person, so the page asks first.
export const looksLikeData = (raw) =>
  hasContact(raw) ||
  raw.headings.some((heading) => readValue(heading).kind === 'number');

// { names, rows: [[cell]], numbers }. Without headings, the first row is one of the
// rows. numbers: the row numbers that a spreadsheet shows.
export function tableWith({ headings, rows, headingsNumber = 1 }, hasHeadings) {
  const cells = rows.map((row) => row.cells);
  const numbers = rows.map(({ number }) => number);
  const names = namesOf({
    headings: hasHeadings ? headings : headings.map(() => ''),
  });
  return {
    // One that is cut can end with a space, and the plan has none there.
    names: names.map((name) => name.trim()),
    rows: hasHeadings ? cells : [headings, ...cells],
    numbers: hasHeadings ? numbers : [headingsNumber, ...numbers],
  };
}

export const valuesOf = ({ rows }, place) => rows.map((cells) => cells[place]);

const many = (count, one) =>
  `${count.toLocaleString('en-US')} ${one}${count === 1 ? '' : 's'}`;

// What was found before no longer counts, and neither does a reason for it.
export const withFound = (column, found) => ({
  ...column,
  found,
  why: found === column.found ? column.why : '',
});

// What each column looks like, by its name. A large file takes a moment.
export function* kindsInSteps({ names, rows }) {
  const kinds = new Map();
  for (const [place, name] of names.entries()) {
    yield;
    kinds.set(name, kindOf(name, valuesOf({ rows }, place)));
  }
  return kinds;
}

// The plan with the file that was just opened, or { problem }. It holds nothing
// from the rows, and not the name of the file.
export function withTable(
  plan,
  table,
  makeId,
  kinds = finish(kindsInSteps(table)),
) {
  const known = new Set(plan.columns.map(({ name }) => name.trim()));
  const columns = [
    ...plan.columns,
    ...table.names
      .filter((name) => !known.has(name))
      .map((name) => newRow(shape, 'columns', makeId(), { name })),
  ];
  if (columns.length > shape.tables.columns.limit) {
    return {
      problem:
        "Together, this plan and this file have more than 100 columns. First delete the columns in the plan that aren't in the file.",
    };
  }
  return {
    plan: {
      ...plan,
      file: `${many(table.rows.length, 'row')}, ${many(table.names.length, 'column')}.`,
      unique: '',
      whyUnique: '',
      settings: '',
      columns: columns.map((column) => {
        const found = kinds.get(column.name.trim());
        const next = { ...column, alone: '', hidden: '', unread: '' };
        return found === undefined ? next : withFound(next, found);
      }),
    },
  };
}

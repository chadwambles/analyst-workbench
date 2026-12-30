// Random items for a tool with fields and tables, for the tests that send them
// out and read them back in. Only tests use this file.
import * as fc from 'fast-check';
import { line, oneOf, text, title } from '../../tools/random/work.js';
import { fromCsv, fromText } from './in.js';
import { csvColumns, csvRows, toMarkdown } from './out.js';
import { createItem, isFilled, isSavedWork, newRow } from './work.js';

const valueOf = ({ limit, choices, start = '', rowOf, isCode, isNeeded }) => {
  // The tool never makes a row without it.
  if (isNeeded && choices) return oneOf(Object.keys(choices));
  if (isNeeded) return line(limit).filter(isFilled);
  if (isCode)
    return text(limit).map((typed) => (isFilled(typed) ? typed : start));
  if (choices) return oneOf([start, ...Object.keys(choices)]);
  // Which row, or none. It becomes an id once the rows are there.
  if (rowOf) return fc.nat(5);
  // Empty comes back as what a new one starts with.
  return line(limit).map((text) => (isFilled(text) ? text : start));
};

const partsOf = (shapes) =>
  fc.record(
    Object.fromEntries(
      Object.entries(shapes).map(([part, shape]) => [part, valueOf(shape)]),
    ),
  );

// change: a last step on each item, for a tool whose work has rules of its own.
export function randomItem(sheet, change = (item) => item) {
  const tables = Object.entries(sheet.tables);
  return fc
    .record({
      title: title(80),
      fields: partsOf(sheet.fields),
      rows: fc.record(
        Object.fromEntries(
          tables.map(([table, { parts, limit }]) => [
            table,
            fc.array(partsOf(parts), { maxLength: Math.min(limit, 5) }),
          ]),
        ),
      ),
    })
    .map(({ title: name, fields, rows }) => {
      const idAt = (table, index) =>
        index < rows[table].length ? `${table}-${index + 1}` : '';
      const link = ({ parts }, row) =>
        Object.fromEntries(
          Object.entries(row).map(([part, value]) => {
            const { rowOf } = parts[part];
            return [part, rowOf ? idAt(rowOf, value) : value];
          }),
        );
      return change({
        ...createItem(sheet, 'x', ''),
        title: name,
        ...fields,
        ...Object.fromEntries(
          tables.map(([table, shape]) => [
            table,
            rows[table].map((row, index) =>
              newRow(sheet, table, `${table}-${index + 1}`, link(shape, row)),
            ),
          ]),
        ),
      });
    });
}

// The item with the numbers of rows instead of their ids, which an import makes
// new.
export function withRowNumbers(sheet, item) {
  const numbered = { ...item };
  for (const [table, { parts }] of Object.entries(sheet.tables)) {
    numbered[table] = item[table].map((row) => ({
      ...row,
      ...Object.fromEntries(
        Object.entries(parts)
          .filter(([, { rowOf }]) => rowOf)
          .map(([part, { rowOf }]) => [
            part,
            item[rowOf].findIndex(({ id }) => id === row[part]),
          ]),
      ),
    }));
  }
  return numbered;
}

// All that src/tools/random/random.test.js asks of a tool.
export function randomWork(sheet, nextStep, change) {
  const numbered = (item) => withRowNumbers(sheet, item);
  const read = (from) => (text) => {
    const { found, ...rest } = from(sheet, text);
    if (!found) return rest;
    return {
      ...rest,
      found: found.map((one) =>
        one.value ? { ...one, value: numbered(one.value) } : one,
      ),
    };
  };
  return {
    key: sheet.key,
    item: randomItem(sheet, change),
    columns: csvColumns(sheet),
    csvRows: (data) => csvRows(sheet, data),
    toMarkdown: (item) => toMarkdown(sheet, item),
    fromCsv: read(fromCsv),
    fromText: read(fromText),
    isSavedWork: (saved) => isSavedWork(sheet, saved),
    status: sheet.status,
    nextStep,
    keptInCsv: numbered,
    keptInText: numbered,
  };
}

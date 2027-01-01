// The rows that were opened. They stay in the page until it is closed or refreshed, and are
// never saved. A pivot only says which opening its rows came from, so a copy of it has them
// too, and Undo brings the ones from before back.
import { newId } from '../../lib/ids.js';
import { createMemory } from '../../lib/pageMemory.js';
import { tableInSteps } from '../../lib/readCsv.js';
import { prepareInSteps } from './rows.js';

const memory = createMemory();

// Reads a file or what was pasted, in steps: { problem }, or the table of rows.js.
export function* readInSteps(text) {
  const read = yield* tableInSteps(text);
  if (read.problem) return read;
  const table = yield* prepareInSteps({
    headings: read.headings,
    rows: read.rows.map(({ cells }) => cells),
  });
  // Whether there are empty rows between the others.
  const hasGap =
    read.rows.at(-1).number - read.headingsNumber > read.rows.length;
  // A title there is left out here. Excel takes it for the headings.
  const above = text.split(/\r\n?|\n/).slice(0, read.headingsNumber - 1);
  // Excel doesn't show the line that says which sign is between the cells.
  if (/^\uFEFF?sep=.$/i.test(above[0] ?? '')) above.shift();
  const hasTitle = above.some((line) => /[^\s,;|"]/.test(line));
  return { ...table, hasGap, hasTitle };
}

// name: of the file, or '' for rows that were pasted.
export function keepRows(table, name, id = newId()) {
  memory.keep(id, { table, name });
  return id;
}
// { table, name }, or nothing in it when they are gone.
export const useRows = ({ opened }) => memory.useKept(opened);

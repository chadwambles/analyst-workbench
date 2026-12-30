// The rows that were pasted. They stay in the page until it is closed or refreshed, and
// are never saved. A lookup only says which paste its rows came from, so a copy of it
// has them too, and Undo brings the ones from before back.
import { newId } from '../../lib/ids.js';
import { createMemory } from '../../lib/pageMemory.js';

export const PASTE = { first: 'firstPaste', second: 'secondPaste' };
const memory = createMemory();

export function keepRows(table, id = newId()) {
  memory.keep(id, { table });
  return id;
}
// { first, second }, each a table from readTable, or null. The names in the lookup count.
export function useTables(item) {
  const kept = {
    first: memory.useKept(item.firstPaste).table,
    second: memory.useKept(item.secondPaste).table,
  };
  return { first: kept.first ?? null, second: kept.second ?? null };
}

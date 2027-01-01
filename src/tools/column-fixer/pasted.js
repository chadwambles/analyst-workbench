// The values that were pasted. They stay in the page until it is closed or refreshed, and
// are never saved. A column only says which paste its values came from, so a copy of it has
// them too, and Undo brings the ones from before back.
import { newId } from '../../lib/ids.js';
import { createMemory } from '../../lib/pageMemory.js';

const memory = createMemory();
export function keepValues(values, id = newId()) {
  memory.keep(id, { values });
  return id;
}
// The values, or null when they are gone.
export const useValues = ({ paste }) => memory.useKept(paste).values ?? null;

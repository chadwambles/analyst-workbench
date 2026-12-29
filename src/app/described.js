import { openTools } from '../tools/open.js';
import { inGroups } from '../tools/registry.js';
import { loadSaved } from '../tools/saved.js';

// In the order of the sidebar.
export const TOOLS = inGroups(openTools, ({ id }) => id).flatMap(
  ({ items }) => items,
);

let described;

// Every tool with how it describes its saved work. Asked for once, and again when it
// didn't work.
export function describe() {
  described ??= Promise.all(
    TOOLS.map(async ({ id, name }) => ({
      id,
      name,
      saved: await loadSaved(id),
    })),
  ).catch((problem) => {
    described = undefined;
    throw problem;
  });
  return described;
}

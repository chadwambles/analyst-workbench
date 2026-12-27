import { inPreviews, tools } from './registry.js';

// The tools with pages on this site. One that is "Coming soon" can have them in a
// preview. SHOW_TEST_PAGES is set in vite.config.js.
export const openTools = tools.filter(
  (tool) =>
    tool.available ||
    (import.meta.env.SHOW_TEST_PAGES && inPreviews.includes(tool)),
);
export const isOpen = (id) => openTools.some((tool) => tool.id === id);

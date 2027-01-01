import { savedFiles as files } from './files.previews.js';

// How each tool describes its saved work, for the backup and for "Your work". Each
// has a saved.js in its folder. A test fails when a tool has none.

export const hasSaved = (id) => `./${id}/saved.js` in files;

export const loadSaved = async (id) =>
  (await files[`./${id}/saved.js`]()).default;

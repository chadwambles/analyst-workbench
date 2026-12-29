import { addImported, isSavedWork, withNewParts } from './work.js';

// How a tool that uses lib/sheet describes its saved work to the backup.
export const savedSheet = (sheet) => ({
  key: sheet.key,
  item: sheet.item,
  items: sheet.items,
  closed: sheet.closed,
  parts: {
    own: [...Object.keys(sheet.fields ?? {}), ...Object.keys(sheet.tables)],
    ...Object.fromEntries(
      Object.entries(sheet.tables).map(([name, { parts }]) => [
        name,
        Object.keys(parts),
      ]),
    ),
  },
  isSaved: (data) => isSavedWork(sheet, data),
  complete: (data) => withNewParts(sheet, data),
  add: (data, items, makeId, now) =>
    addImported(sheet, data, items, makeId, now),
});

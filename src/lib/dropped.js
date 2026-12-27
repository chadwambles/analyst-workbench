// What a dragged file is, and what to say when it can't be taken.
// Rule R8 in specs/easy-to-come-back.md.

const NOTHING = 'Nothing was added.';
export const MANY = `Drop one file at a time. ${NOTHING}`;
export const FOLDER = `That is a folder. Drop one CSV file. ${NOTHING}`;
export const NO_CSV = `That isn't a CSV file. ${NOTHING}`;
export const ALL_BACKUP =
  'That is a backup of everything. You can restore it on the page "Your work". Nothing has changed.';

// items: what the tool holds, such as "stories". hasItems: it has some now, so there
// is a menu above them.
export const toolBackup = (items, hasItems) =>
  `That is a backup. To restore it, choose "Restore backup" ${hasItems ? `in the menu above your ${items}` : 'on this page'}. Nothing has changed.`;

export const OTHER_BACKUP =
  "This tool can't read that backup. It may be of another tool. Nothing has changed.";
// Of a file that is only read to see whether it is a backup.
export const MOST_OTHER = 60 * 1024 * 1024;
export const TOO_LARGE = `That file is over the limit of 60 MB. ${NOTHING}`;

// Whether files come from outside the page. A link, a piece of text and a picture from
// a page are something else. The browser calls that picture a file too, but it comes
// with a piece of the page. An address alone says nothing: some computers give one with
// every file.
export function hasFiles({ types }) {
  const all = [...types];
  return all.includes('Files') && !all.includes('text/html');
}

// How many files, where the browser says so before the drop. Else 1.
export const countFiles = ({ items }) =>
  [...(items ?? [])].filter(({ kind }) => kind === 'file').length || 1;

const SHEET = /\.(csv|tsv|txt)$/i;

// By its name and kind, before it is read: 'sheet', 'maybe backup' or 'other'.
export function kindOf({ name, type }) {
  if (SHEET.test(name)) return 'sheet';
  if (/\.json$/i.test(name) || type === 'application/json') {
    return 'maybe backup';
  }
  // Without an ending, only the kind says something.
  const hasEnding = /\.[a-z0-9]{1,5}$/i.test(name);
  return !hasEnding && /^text\/(plain|csv)$/.test(type) ? 'sheet' : 'other';
}

// Which backup it is: 'all', 'tool', 'other' or null. isOwn(text): whether the tool on
// the page can read it. Many tools call their items the same, such as "maps".
export function backupIn(text, isOwn = () => true) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  if (data.analystWorkbench === 'backup') return 'all';
  if (!('selectedId' in data && Object.values(data).some(Array.isArray))) {
    return null;
  }
  return isOwn(text) ? 'tool' : 'other';
}

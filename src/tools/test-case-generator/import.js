import { readTable } from '../../lib/import.js';
import { CSV_COLUMNS } from './logic.js';

// Reads test sets from a CSV file or pasted text, for ImportPanel. Nothing is
// added here. One with any problem is left out as a whole.

export const REQUIRED = ['test set', 'kind'];

// The rows of a CSV file as { rows }, or { problem } in words.
export function readRows(text) {
  const table = readTable(text, {
    columns: CSV_COLUMNS.map(({ label }) => label),
    required: REQUIRED,
  });
  if (table.status === 'missing') {
    const names = table.missing.map((name) => `"${name}"`).join(' or ');
    return { problem: `The file has no ${names} column. Nothing was added.` };
  }
  if (table.rows.length === 0) {
    return {
      problem: 'There are no test sets in the file. Nothing was added.',
    };
  }
  return { rows: table.rows };
}

// TO WRITE: turn rows and pasted text into { found }, as ImportPanel describes.

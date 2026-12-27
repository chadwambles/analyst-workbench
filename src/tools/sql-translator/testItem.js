import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A translation from SQL with this text, for the tests of this tool. The ids of
// the lines are l1, l2.
export const itemOf = (sql, parts = {}) => ({
  ...createItem(sheet, 't1', '2027-12-27T09:00:00.000Z'),
  direction: 'sql',
  ...parts,
  lines: sql.split('\n').map((line, index) => {
    const words = line.trimStart();
    const spaces = line.length - words.length;
    return newRow(sheet, 'lines', `l${index + 1}`, {
      text: words,
      indent: spaces ? String(spaces) : '',
    });
  }),
});

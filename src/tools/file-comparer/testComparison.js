import { finish, tableInSteps } from '../../lib/readCsv.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { withCode } from './compare.js';
import { sheet } from './logic.js';

// For the tests of this folder and of e2e.

// The table in the text of a file.
export const tableOf = (text) => finish(tableInSteps(text));

// A comparison that is Ready apart from what is given. columns: [name or parts].
// The first one is the key, unless its parts say something else. The ids are c1, c2.
export const comparisonOf = (
  fields = {},
  columns = ['order_id', 'status'],
) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'Mine',
  oldFile: 'old.csv: 3 rows, 2 columns.',
  newFile: 'new.csv: 3 rows, 2 columns.',
  both: '3',
  changed: '0',
  added: '0',
  removed: '0',
  notCompared: '0',
  ...fields,
  columns: columns.map((column, index) =>
    newRow(sheet, 'columns', `c${index + 1}`, {
      use: index === 0 ? 'key' : 'compare',
      where: 'both',
      ...(typeof column === 'string' ? { name: column } : column),
    }),
  ),
});

// The comparison under "Exports" in the spec. In Markdown the shared engine writes
// a backslash before "_", so that it stays one.
export const ORDERS = withCode(
  comparisonOf(
    {
      title: 'Orders, May to June',
      oldFile: 'orders-may.csv: 1,204 rows, 4 columns.',
      newFile: 'orders-june.csv: 1,213 rows, 5 columns.',
      numbers: 'same',
      both: '1201',
      changed: '40',
      added: '12',
      removed: '3',
    },
    [
      'order_id',
      { name: 'status', changes: '38' },
      { name: 'total', changes: '4' },
      { name: 'updated_at', use: 'skip' },
      { name: 'discount', why: 'New since June', where: 'new' },
    ],
  ),
);
export const ORDERS_TEXT = `## Orders, May to June

- **Old file:** orders-may.csv: 1,204 rows, 4 columns.
- **New file:** orders-june.csv: 1,213 rows, 5 columns.
- **Paid and paid:** Are different
- **1.0 and 1:** Are the same
- **Rows in both:** 1201
- **Rows changed:** 40
- **Rows added:** 12
- **Rows removed:** 3
- **Rows left out:** 0
- **Settings:** ${ORDERS.settings}

| Column | What to do with it | Why it's fine | Found in | Rows changed in it |
| --- | --- | --- | --- | --- |
| order\\_id | Makes a row unique |  | Both files |  |
| status | Compare |  | Both files | 38 |
| total | Compare |  | Both files | 4 |
| updated\\_at | Leave out |  | Both files |  |
| discount | Compare | New since June | Only the new file |  |
`;
export const HEADER =
  "comparison,old file,new file,paid and paid,1.0 and 1,rows in both,rows changed,rows added,rows removed,rows left out,why those rows can be left out,settings,row,column,what to do with it,why it's fine,found in,rows changed in it,missing,comparison number";

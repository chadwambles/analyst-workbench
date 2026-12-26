import { finish, tableInSteps } from '../../lib/readCsv.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { tableWith } from './file.js';
import { sheet } from './logic.js';
import { maskInSteps, withCheck } from './mask.js';

// For the tests of this folder and of e2e.

// What is in the text of a file, as the reader gives it.
export const rawOf = (text) => finish(tableInSteps(text));
export const tableOf = (text, hasHeadings = true) =>
  tableWith(rawOf(text), hasHeadings);

// A masking plan without a file. columns: [name or parts]. Each one is kept, unless
// its parts say something else. The ids are c1, c2.
export const planOf = (fields = {}, columns = ['city']) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'Mine',
  ...fields,
  columns: columns.map((column, index) =>
    newRow(sheet, 'columns', `c${index + 1}`, {
      use: 'keep',
      ...(typeof column === 'string' ? { name: column } : column),
    }),
  ),
});

// The same with a file, just after a check that counted this. What isn't given is 0.
const LESS = ['year', 'month', 'tens', 'hundreds', 'thousands', 'start'];
export function checkedPlan(fields, columns, { unique = 0, hidden } = {}) {
  const plan = planOf({ file: '3 rows, 2 columns.', ...fields }, columns);
  const zeros = (uses) =>
    Object.fromEntries(
      plan.columns
        .filter(({ use }) => uses.includes(use))
        .map(({ name }) => [name, 0]),
    );
  return withCheck(plan, {
    headings: [],
    rows: [],
    links: [],
    check: {
      unique,
      alone: zeros(['keep', ...LESS]),
      hidden: { ...zeros(['keep']), ...hidden },
      unread: zeros(LESS),
      notInFile: [],
    },
  });
}

// What the check gives for a file with these columns.
export const maskText = (text, columns, hasHeadings = true) =>
  finish(maskInSteps(planOf({}, columns), tableOf(text, hasHeadings)));

// The masking plan under "Exports" in the spec, as it is after a check. In Markdown
// the shared engine writes a backslash before "_", so that it stays one.
export const ORDERS = checkedPlan(
  { title: 'Orders for the agency', file: '1,204 rows, 6 columns.' },
  [
    { name: 'customer', use: 'mask', word: 'Client', found: 'name' },
    { name: 'email', use: 'remove', found: 'email' },
    { name: 'birth_date', use: 'year', found: 'birth' },
    'city',
    {
      name: 'order_id',
      why: 'A number from the old shop, which nobody can look up',
      found: 'id',
    },
    { name: 'notes', use: 'remove', found: 'text' },
  ],
);
export const ORDERS_TEXT = `## Orders for the agency

- **File:** 1,204 rows, 6 columns.
- **Rows that stand out:** 0
- **Settings:** ${ORDERS.settings}

| Column | What to do with it | Made-up name | Why it can stay | Looks like | Rows with a value of their own | Rows that show a hidden value | Values that could not be read |
| --- | --- | --- | --- | --- | --- | --- | --- |
| customer | Mask | Client |  | Names |  |  |  |
| email | Remove |  |  | Email addresses |  |  |  |
| birth\\_date | Only the year |  |  | Birth dates | 0 |  | 0 |
| city | Keep |  |  |  | 0 | 0 |  |
| order\\_id | Keep |  | A number from the old shop, which nobody can look up | IDs | 0 | 0 |  |
| notes | Remove |  |  | Text that people typed |  |  |  |
`;
export const HEADER =
  'plan,file,rows that stand out,why these rows can be shared,settings,row,column,what to do with it,made-up name,why it can stay,looks like,rows with a value of their own,rows that show a hidden value,values that could not be read,missing,masking plan number';

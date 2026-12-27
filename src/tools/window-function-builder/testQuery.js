import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A running total that is Ready, for the tests of this tool.
export const SALES = {
  title: 'Sales',
  want: 'total',
  table: 'sales',
  value: 'amount',
  again: 'no',
  ties: 'never',
};
export const ORDER = [{ name: 'ordered_on' }, { name: 'order_id' }];

// That query with other parts, and another order. The ids of the columns are c1, c2.
export const queryOf = (parts = {}, order = ORDER) => ({
  ...createItem(sheet, 'q1', '2027-05-20T09:00:00.000Z'),
  ...SALES,
  ...parts,
  order: order.map((row, index) =>
    newRow(sheet, 'order', `c${index + 1}`, row),
  ),
});

// A query with nothing in it but a title.
export const emptyQuery = (title) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
});

// Each has one thing missing, for the first eight statuses.
export const MISSING = [
  ['Say what you want', { want: '' }],
  ['Name the table', { table: ' ' }],
  ['Say which number', { value: '"amount' }],
  ['Add a column', {}, []],
  ['Name every column', {}, [{ name: '' }]],
  ['Say when it starts again', { again: 'yes', restart: '' }],
  ['Say what to do with ties', { ties: '' }],
  ['Say how many rows', { want: 'average', size: '1' }],
];

// The query under "Exports" in the spec, as an agent sends it.
export const REGIONS = queryOf({
  title: 'Running total for each region',
  again: 'yes',
  restart: 'region',
});
export const REGIONS_TEXT = `## Running total for each region

- **What you want:** A running total
- **Table:** sales
- **Column with the number:** amount
- **Start again:** Yes, for each group
- **Start again for each:** region
- **Ties:** No
- **Database:** PostgreSQL

| Column | Which comes first |
| --- | --- |
| ordered_on | Lowest or oldest first |
| order_id | Lowest or oldest first |
`;
// As the tool copies it: also with the fields that don't show for a running total. An
// underscore gets a backslash in front, as in every tool's Markdown.
export const REGIONS_COPY = `## Running total for each region

- **What you want:** A running total
- **Table:** sales
- **Column with the number:** amount
- **Rows back:** 1
- **What to show:** The number in that row
- **Rows in the average:** 3
- **The first rows:** Average what is there
- **Start again:** Yes, for each group
- **Start again for each:** region
- **Ties:** No
- **After two in first place:** 3, one place is skipped
- **Database:** PostgreSQL

| Column | Which comes first |
| --- | --- |
| ordered\\_on | Lowest or oldest first |
| order\\_id | Lowest or oldest first |
`;

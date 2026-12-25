import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A left join of orders with payments that is Ready, for the tests of this tool.
export const ORDERS = {
  title: 'Shop',
  left: 'orders',
  leftRow: 'One order',
  leftTwice: 'no',
  right: 'payments',
  rightRow: 'One payment',
  rightTwice: 'no',
};
export const LINK = { a: 'id', b: 'order_id', aEmpty: 'no', bEmpty: 'no' };

// That join with other parts, and other links. The ids of the links are l1, l2.
export const joinOf = (parts = {}, links = [LINK]) => ({
  ...createItem(sheet, 'j1', '2027-05-20T09:00:00.000Z'),
  ...ORDERS,
  ...parts,
  links: links.map((link, index) =>
    newRow(sheet, 'links', `l${index + 1}`, link),
  ),
});

// A join with nothing in it but a title.
export const emptyJoin = (title) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
});

// The join under "Exports" in the spec.
export const CUSTOMERS = joinOf(
  {
    title: 'Orders with their customer',
    leftTwice: 'yes',
    right: 'customers',
    rightRow: 'One customer',
    sum: 'a.total',
  },
  [{ a: 'customer_id', b: 'id', aEmpty: 'no', bEmpty: 'no' }],
);
export const CUSTOMERS_TEXT = `## Orders with their customer

- **Database:** PostgreSQL
- **First table:** orders
- **One row of the first is:** One order
- **Same link twice in the first:** Yes
- **Second table:** customers
- **One row of the second is:** One customer
- **Same link twice in the second:** No
- **Kind of join:** Left join
- **Column to add up:** a.total
- **Where it goes:** WHERE
- **Rows:** Rows of orders stay the same: each one appears once.

| Column in the first table | Column in the second table | Empty in the first | Empty in the second |
| --- | --- | --- | --- |
| customer\\_id | id | No | No |
`;

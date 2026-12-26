import { expect, test } from 'vitest';
import { finish } from '../../lib/readCsv.js';
import { hiddenIn, showsOne } from './search.js';

const isIn = (hidden, kept, found = 'name') =>
  showsOne(
    kept,
    finish(
      hiddenIn(
        [{ use: 'mask', found }],
        () => [hidden],
        () => false,
      ),
    ),
  );

test.each([
  // Dates, in the ways that people write them.
  ['1984-03-25', 'March 25, 1984', 'birth'],
  ['1984-03-25', '25 March 1984', 'birth'],
  ['1984-03-25', '25-Mar-1984', 'birth'],
  ['1984-03-25', '25-Mar-84', 'birth'],
  ['1984-03-25', '3/25/84', 'birth'],
  ['1984-03-25', 'born 25th of March 1984', 'birth'],
  ['1984-03-25', '1984-03-25T00:00:00Z', 'birth'],
  ['1984-03-25', '25/03/1984', 'birth'],
  ['1984-03-25', '5 kids, 19840325', 'birth'],
  ['1984-03-25', "3-25-'84", 'birth'],
  // Nobody can tell which of the two it is.
  ['3/4/1984', '1984-04-03', 'birth'],
  ['3/4/1984', '1984-03-04', 'birth'],
  ['March 5, 1984', '1984-03-05', 'birth'],
  // Other spellings and scripts.
  ['山田太郎', '昨日山田太郎さんが来た'],
  ['王芳', '请问王芳'],
  ['Zoé Quux', 'Zoe Quux'],
  ['Max Strauß', 'MAX STRAUSS'],
  ['İpek Işık', 'ipek ışık'],
  ['Ann Quux', 'Ａｎｎ Ｑｕｕｘ'],
  ['Ann Quux', 'Ann\u00A0Qu\u00ADux'],
  ['5550101234', '٥٥٥٠١٠١٢٣٤', 'phone'],
  ['محمد', 'ومحمد'],
  ['محمد', 'محـــمد'],
  ['สมชาย', 'คุณสมชายมา'],
  // More than one value in a cell, or more around it.
  ['Ann Quux; Bob Zed', 'Bob Zed'],
  ['Ann Quux and Bob Zed', 'Bob Zed'],
  ['Ann Quux, Bob Zed', 'Ask Ann Quux'],
  ['Quux, Ann', 'Ann Quux'],
  ['Ann <ann@quux.test>', 'ann@quux.test', 'email'],
  ['Dr. Ann Quux', 'Ann Quux'],
  ['Ann Quux (VIP)', 'Ann Quux'],
  ['Ann Quux Jr.', 'Quux, Ann'],
  ['Mr. Ann Quux', 'Mr Ann Quux'],
  ['+44 20 7946 0958', '020 7946 0958', 'phone'],
  ['020 7946 0958', '+442079460958', 'phone'],
  ['0012345', '12345', 'id'],
  ['12345', 'No. 0012345', 'id'],
  ['4823917 - Ann Quux', 'Called Ann Quux today', 'id'],
  ['4823917 - Ann Quux', 'see 4823917', 'name'],
  ['Ann Quux (4823917)', 'see 4823917', 'name'],
  ['Ann Quux (4823917)', 'see 4823917', ''],
  ['Ann Quux - Bob Zed', 'Called Bob Zed', 'name'],
  ['Ann Quux (Bob Zed)', 'Called Bob Zed', 'name'],
  ['Ann Quux    Bob Zed', 'Called Bob Zed', 'name'],
  ['Ann Quux - Manager', 'Called Ann Quux', 'name'],
  ['Home: 555-010-1234, Work: 555-010-9999', 'Call 555-010-9999', 'phone'],
  ['555-010-1234 x77', 'Call 555-010-1234', 'phone'],
  ['12 Main Street, Springfield 10115', 'Send to 12 Main Street', 'address'],
  ['12 Main Street', 'Send to 12 Main St.', 'address'],
  ['12 Main St', 'Send to 12 main street', 'address'],
  ['Ann Quux', 'Ann B. Quux', 'name'],
  ['Ann B. Quux', 'Ann Quux', 'name'],
  ['ann.quux@corp.test', 'Ann Quux', 'email'],
  ['ann.quux@corp.test', 'C:\\Users\\ann.quux\\Documents', 'email'],
  ['Søren Nygård', 'Soren Nygard', 'name'],
  ['Paweł Quux', 'Pawel Quux', 'name'],
  ['Đặng Quux', 'Dang Quux', 'name'],
])('"%s" is in "%s"', (hidden, kept, found) => {
  expect(isIn(hidden, kept, found)).toBe(true);
});

test.each([
  ['1984-03-25', '1984-03-26', 'birth'],
  ['1984-03-25', 'March 1984', 'birth'],
  ['1984-03-25', '25 of 84', 'birth'],
  ['3/25/1984', '1984-04-25', 'birth'],
  ['Ann Quux', 'Joann Quuxley'],
  ['Ann Quux', 'Bob'],
  ['Al', 'Al'],
  ['Lee, Ann', 'Lee'],
  ['0042', '42', 'id'],
  ['12345', '123456', 'id'],
  ['5550101234', '5550101235', 'phone'],
  ['山田', '山下'],
  // One ordinary word says nothing about a person.
  ['Ann Quux - Manager', 'Manager', 'name'],
  ['Unassigned', 'Unassigned', 'name'],
  ['TBD', 'tbd', 'name'],
  ['Please call, then wait', 'then wait', 'text'],
  ['sales@corp.test', 'Sales', 'email'],
])('"%s" is not in "%s"', (hidden, kept, found) => {
  expect(isIn(hidden, kept, found)).toBe(false);
});

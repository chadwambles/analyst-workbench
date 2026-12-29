import process from 'node:process';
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
  // The first and the last day and month.
  ['1984-12-31', 'December 31, 1984', 'birth'],
  ['1984-01-01', 'January 1, 1984', 'birth'],
  // A percent sign right after the last digit, and a dot between two words.
  ['12345', '١٢٣٤٥٪', 'id'],
  ['Ann Quux', 'Ann·Quux'],
  // A Greek s has another shape at the end of a word, and not every program knows.
  ['Νίκος Quux', 'νικοσ Quux'],
  // Zeros in front.
  ['00123', 'No. 00123', 'id'],
  ['12345', '0000012345', 'id'],
  ['12345', '00000012345', 'id'],
  ['12345A', '0012345A', 'id'],
  ['0012345A', 'badge 12345a', 'id'],
  ['Home 555-010-1234', '555-010-1234', 'phone'],
  ['Badge 4823917', 'gave 4823917 back', 'id'],
  ['555 010 123', '+351555010123', 'phone'],
  // Several values in a cell, of one word each.
  ['Annabel; Robert', 'Ask Robert', 'name'],
  ['quuxann / bobzed', 'bobzed', 'email'],
  ['1800FLOWERS / 1800QUUXES', 'Call 1800quuxes', 'phone'],
  ['482 3917 - red', 'see 4823917', ''],
  ['AB778899 (old)', 'See AB778899', 'id'],
  // Something in the middle of a name.
  ['Ann (VIP) Quux', 'Ann Quux', 'name'],
  ['Ann <VIP> Quux', 'Ann Quux', 'name'],
  ['Ann(VIP)Quux', 'Quux, Ann', 'name'],
  // A name of three words, with the last name in front or behind.
  ['Ann Mae Quux', 'Quux, Ann Mae', 'name'],
  ['Quux Ann Mae', 'Ann Mae Quux', 'name'],
  ['ann.quux@corp.test', 'Quux, Ann', 'name'],
  ['Guest Quux', 'Ask Guest Quux', 'name'],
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
  ['Ann Quux, Manager', 'Manager', 'name'],
  ['red/blue', 'blue', ''],
  ['none', 'none', 'name'],
  ['null', 'null', 'name'],
  // A day or a month that isn't there is no date.
  ['1984-00-05', '5/0/84', 'birth'],
  ['1984-05-00', '5/0/84', 'birth'],
  ['1984-05-32', '5/32/84', 'birth'],
  ['1984-14-13', '13/14/84', 'birth'],
  // One word of a name is not looked for by itself.
  ['J. Quux', 'Quux', 'name'],
  ['Ann Quux Jr.', 'Ann', 'name'],
  ['Ann Quux', 'Plan B is fine', 'name'],
  // An address with a number in it is not a name.
  ['shop.12@corp.test', 'Shop 12', 'email'],
  ['shop.1st@corp.test', 'Shop 1st', 'email'],
  ['shop.no1@corp.test', 'Shop no1', 'email'],
  // Zeros in the middle, and digits in front of what isn't a phone number.
  ['1230045678', '12345678', 'id'],
  ['1234567890', '99234567890', 'id'],
  ['1234', '1234', 'phone'],
  ['555-010-1234', 'X15550101234', 'phone'],
  ['2 Reception desk', '2 Conception desk', 'phone'],
])('"%s" is not in "%s"', (hidden, kept, found) => {
  expect(isIn(hidden, kept, found)).toBe(false);
});

// About size, so not in the mutation tests, which set TOOL.
test.skipIf(process.env.TOOL)(
  'AC-27: the page gets a turn after every 5,000 values',
  () => {
    const steps = (many) => [
      ...hiddenIn(
        [{ use: 'mask', found: 'name' }],
        () => Array(many).fill('Ann Quux'),
        () => false,
      ),
    ];
    expect(steps(4999)).toHaveLength(0);
    expect(steps(10000)).toHaveLength(2);
  },
);

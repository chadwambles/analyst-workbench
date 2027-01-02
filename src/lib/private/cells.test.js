// What a cell or a word with something private in it looks like, by the table of R14 in
// specs/safe-to-paste.md and the columns of specs/csv-masker.md. All of it is invented.
import { describe, expect, test } from 'vitest';
import {
  EMAIL,
  hasPhone,
  IBAN,
  IP,
  isCard,
  isDate,
  SOCIAL,
  STREET,
} from './cells.js';

const partOf = (pattern, text) => text.match(pattern)?.[0] ?? null;

describe('an email address', () => {
  test.each([
    ['maria@example.com', 'maria@example.com'],
    ['Maria <maria.lopez@mail.example.com>', 'maria.lopez@mail.example.com'],
    ['Ask (jan@example.com); now', 'jan@example.com'],
    ['maria@example', null],
    ['@maria', null],
    ['maria@example.c', null],
    ['maria at example.com', null],
  ])('%j gives %j', (text, words) => {
    expect(partOf(EMAIL, text)).toBe(words);
  });
});

describe('a Social Security number, an IP address and a street', () => {
  test.each([
    ['ssn 123-45-6789.', '123-45-6789'],
    ['1123-45-6789', null],
    ['123-45-67890', null],
    ['123456789', null],
  ])('%j gives %j', (text, words) => {
    expect(partOf(SOCIAL, text)).toBe(words);
  });

  test.each([
    ['from 203.0.113.24 today', '203.0.113.24'],
    ['255.249.199.9', '255.249.199.9'],
    ['256.1.1.1', null],
    ['1.2.3', null],
    ['1.2.3.4.5', null],
  ])('%j gives %j', (text, words) => {
    expect(partOf(IP, text)).toBe(words);
  });

  test.each([
    ['12 Elm Street', true],
    ['12b, Elm ave', true],
    ['48 Mill Road, Oldbrook', true],
    ['Elm Street', false],
    ['12 Elm Streets', false],
    ['12 boxes', false],
  ])('%j is a street: %j', (text, isStreet) => {
    expect(STREET.test(text)).toBe(isStreet);
  });
});

test('an IBAN is found in groups and in one piece', () => {
  expect(
    'GB29 NWBK 6016 1331 9268 19 and NL91ABNA0417164300'.match(IBAN),
  ).toEqual(['GB29 NWBK 6016 1331 9268 19', 'NL91ABNA0417164300']);
  expect('AB12 3456'.match(IBAN)).toBeNull();
});

describe('the check digit of a card', () => {
  test.each([
    '4111 1111 1111 1111',
    '4111-1111-1111-1111',
    '378282246310005',
    '5555555555554444',
    // 13 and 19 digits, the fewest and the most
    '4222222222222',
    '6011111111111111110',
  ])('%s is a card', (text) => {
    expect(isCard(text)).toBe(true);
  });

  test.each([
    ['a wrong digit', '4111 1111 1111 1112'],
    ['two digits in the other order', '5555555555545444'],
    // Both have the right check digit.
    ['12 digits', '411111111116'],
    ['20 digits', '41111111111111111115'],
    ['a letter in front', 'x4111111111111111'],
    ['a word behind it', '4111111111111111 x'],
    ['periods', '4111.1111.1111.1111'],
    ['nothing', ''],
  ])('%s is no card', (_, text) => {
    expect(isCard(text)).toBe(false);
  });
});

test('a date is a date, and a number is none', () => {
  expect(isDate('2027-05-03')).toBe(true);
  expect(isDate('4823917')).toBe(false);
});

describe('a phone number in a cell', () => {
  test.each([
    '212-555-0142',
    '(212) 555-0142',
    '212.555.0142',
    '+442079460958',
    '(+44) 20 7946 0958',
    'Call 212 555 0142 today',
    '212-555-0142x204',
    '212-555-0142 x204',
    '212-555-0142ext. 204',
    // 9 and 15 digits, the fewest and the most
    '030 123 456',
    '+123456789012345',
    // Behind something that is none.
    '2027-05-03, 212-555-0142',
    'GB29 NWBK 6016 1331 9268 19 or 212-555-0142',
  ])('%j has one', (text) => {
    expect(hasPhone(text)).toBe(true);
  });

  test.each([
    ['nothing', ''],
    ['words', 'Call me'],
    ['only digits', '2125550142'],
    ['8 digits', '030 12 345'],
    ['16 digits', '+1234567890123456'],
    ['a letter in front', 'A212-555-0142'],
    ['a letter behind it', '212-555-0142b'],
    ['a date', '2027-05-03'],
    ['a date and a time', '2027-05-03 10:15'],
    ['a date, a time and more', '2027-5-3 10 15 30'],
    ['a date with slashes and an hour', '05/03/2027 10:15'],
    ['the same with the year first', '2027/05/03 10:15'],
    ['the same with periods', '03.05.2027 10:15'],
    ['the year first, with periods', '2027.05.03 10:15'],
    ['a Social Security number', '123-45-6789'],
    ['an IP address', '203.0.113.240'],
    ['a card', '3782 822463 10005'],
    ['a number with decimals', '1234567.8901'],
    ['an IBAN', 'GB29 NWBK 6016 1331 9268 19'],
  ])('%s is none', (_, text) => {
    expect(hasPhone(text)).toBe(false);
  });
});

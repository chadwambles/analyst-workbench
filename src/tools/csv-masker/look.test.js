import { describe, expect, test } from 'vitest';
import { kindOf } from './look.js';

// Cells that look like nothing: v1, v2.
const plain = (many) => Array.from({ length: many }, (_, i) => `v${i + 1}`);
const TWENTY = plain(20);

describe('R9: the heading', () => {
  test.each([
    ['card', 'card number'],
    ['card', 'creditCard'],
    ['phone', 'phone'],
    ['phone', 'customerPhone'],
    ['phone', 'customer_phone'],
    ['phone', 'Customer phone'],
    ['phone', 'CUSTOMER_PHONE'],
    ['id', 'member_id'],
    ['id', 'memberId'],
    ['id', 'account'],
    ['id', 'passport'],
    ['birth', 'dob'],
    ['birth', 'birthday'],
    ['birth', 'birth_date'],
    ['address', 'street'],
    ['address', 'zip'],
    ['address', 'latitude'],
    ['name', 'last name'],
    ['name', 'last_name'],
    ['name', 'lastName'],
    ['name', 'patient'],
    ['name', 'manager'],
    ['text', 'notes'],
    ['text', 'comment'],
    ['name', 'CEOName'],
    ['card', 'Card - number'],
  ])('%s: "%s"', (kind, heading) => {
    expect(kindOf(heading, ['v1', 'v2'])).toBe(kind);
    expect(kindOf(heading, ['', ''])).toBe(kind);
  });

  test.each([
    'product name',
    'productName',
    'file name',
    'city',
    'job',
    'status',
    // These have a word in them that is not a word of its own.
    'paid',
    'video',
    'streetwear',
    'patience',
  ])('nothing: "%s"', (heading) => {
    expect(kindOf(heading, ['v1', 'v2'])).toBe('');
  });
});

// The check digit counts every second digit from the right twice, less 9 when that
// is over 9. The sum has to end in 0. 4111111111111111: 8 + 7 x 2 + 8 x 1 = 30.
const CARD = '4111111111111111';

describe('R9: the cells, under a heading that says nothing', () => {
  test.each([
    ['email', 'an email address', ['ann@example.com']],
    [
      'email',
      'one in the middle of a text',
      ['v1', 'Mail ann@example.com now'],
    ],
    ['email', 'one in a thousand', [...plain(999), 'ann@example.co.uk']],
    ['', 'an @ alone', ['@ann', 'ann@', '5 @ 3']],

    ['card', 'a card number', [CARD]],
    ['card', 'with spaces', ['4111 1111 1111 1111']],
    ['card', 'with dashes', ['4111-1111-1111-1111']],
    // 4 + 6 x 2 + 6 x 4 = 40.
    ['card', 'of 13 digits', ['4222222222222']],
    ['', 'with a wrong check digit', ['4111111111111112']],
    // 4 x 2 + 5 x 6 = 38, and 8 x 2 + (10 - 9) x 6 = 22.
    ['card', 'with digits that count as more than 9', ['5555555555554444']],
    // 4 + 4 + 3 + 9 + 1 = 21, and 4 + 9 + 2 + 9 + 2 + 3 = 29.
    ['card', 'with a 9 that counts once', ['6011000990139424']],
    ['', 'of 20 digits', ['00004111111111111111']],
    ['card', 'in half of the filled cells', [CARD, 'v1', '', '']],
    ['', 'in less than half', [CARD, 'v1', 'v2']],

    ['phone', 'with a plus', ['+15550101234']],
    ['phone', 'with dashes', ['555-010-1234']],
    ['phone', 'with periods', ['555.010.1234']],
    ['phone', 'with brackets', ['(555) 010 1234']],
    ['phone', 'in a text', ['v1', 'Call 555-010-1234 today']],
    ['phone', 'of 9 digits', ['555 010 123']],
    ['', 'of 8 digits', ['555 010 12']],
    ['phone', 'of 15 digits', ['+123456789012345']],
    ['', 'of 16 digits', ['+1234567890123456']],
    ['', 'only digits', ['5550101234']],
    ['', 'a date', ['2027-05-03']],
    ['', 'a date with a time', ['2027-05-03 10:30:15']],
    ['', 'a date with the month first and a time', ['12/25/2027 10:15']],
    ['', 'a date with periods and a time', ['25.12.2027 10:15']],
    ['', 'a date with slashes and a time', ['2027/05/03 10:15']],
    ['', 'a number with decimals', ['1234567.8901']],

    ['id', 'a Social Security number', ['123-45-6789']],
    ['id', 'one in a text', ['v1', 'It is 123-45-6789 now']],
    ['', 'one digit less', ['123-45-678']],
    ['id', 'an IP address', ['10.0.0.1']],
    ['id', 'a long IP address', ['192.168.100.200']],
    ['', 'a version', ['1.2.3']],

    [
      'address',
      'a number and a street in 3 of 10',
      ['12 Main Street', '4 Oak Avenue', '77 Hill Road', ...plain(7), ''],
    ],
    ['', 'in 2 of 10', ['12 Main Street', '4 Oak Avenue', ...plain(8)]],
    ['address', 'with a space in front', [' 12 Main Street']],

    [
      'name',
      'a first name in 3 of 10',
      ['Mary Smith', 'JOHN BROWN', 'james', ...plain(7), '', ''],
    ],
    ['', 'in 2 of 10', ['Mary Smith', 'John Brown', ...plain(8)]],
    ['', 'a longer word', ['Johnson Controls', 'Jameson', 'Maryland']],
    ['name', 'the last name first', ['Lopez, Maria']],
    ['name', 'the last name first, without a space', ['Lopez,Maria']],
    ['name', 'a title', ['Dr. Maria Lopez']],
    ['name', 'a title without a period', ['Mr John Brown']],
    ['name', 'two initials', ['Mary A. B. Smith']],
    ['name', 'five words', ['Maria de la Cruz Lopez']],
    [
      'text',
      'six words that start like a name',
      ['Mark the box as done today'],
    ],

    ['text', 'six words in 1 of 10', ['the box came in a day', ...plain(9)]],
    ['', 'six words in 1 of 11', ['the box came in a day', ...plain(10)]],
    ['', 'five words', ['the box came last week']],
    ['', 'four words with more space between', ['the  box  is  here']],

    ['id', '20 that are all different', TWENTY],
    ['id', 'with empty ones between', [...TWENTY, '', '  ']],
    ['id', 'whole numbers', TWENTY.map((_, i) => `${1000 + i}`)],
    ['', '19 that are all different', plain(19)],
    ['', '21 with the same one twice', [...TWENTY, 'v1']],
    ['', '20 dates', TWENTY.map((_, i) => `2027-05-${i + 10}`)],
    [
      '',
      '19 dates and a word',
      [...plain(19).map((_, i) => `2027-05-${i + 10}`), 'soon'],
    ],
    ['', '20 numbers with decimals', TWENTY.map((_, i) => `${i}.5`)],

    ['', 'no cells', []],
    ['', 'only empty cells', ['', '  ']],
  ])('"%s": %s', (kind, _, values) => {
    expect(kindOf('thing', values)).toBe(kind);
  });

  test.each([
    ['email', 'notes', ['Mail ann@example.com']],
    ['card', 'phone', [CARD]],
    ['phone', 'member_id', ['555-010-1234']],
    ['id', 'last name', ['123-45-6789']],
    ['birth', 'birthday', TWENTY],
    ['name', 'manager', ['the box came in a day']],
    ['text', 'comment', TWENTY],
  ])('the first that fits is "%s", under "%s"', (kind, heading, values) => {
    expect(kindOf(heading, values)).toBe(kind);
  });
});

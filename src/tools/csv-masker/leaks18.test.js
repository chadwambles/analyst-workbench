import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What the fifth review found, mostly in the fixes for the fourth.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
const matchesOf = (heading, hidden, ...cells) =>
  maskText(
    `${inCsv(heading)},Other\n${inCsv(hidden)},\n${cells.map((cell) => `,${inCsv(cell)}\n`).join('')}`,
    [{ name: heading, use: 'mask', word: 'Zz' }, 'Other'],
  ).matches;
const textsOf = (...args) => matchesOf(...args).map(({ text }) => text);

test.each(['E10-04-22', 'HF12-04-56'])(
  'a login that only looks like a date in part: %s',
  (login) => {
    expect(textsOf('Assigned to', `Tessa Drummond ${login}`, login)).toEqual([
      login,
    ]);
  },
);

test.each(['12-May-2027', 'May-12-2027', '2027-05-12T10:15'])(
  '"%s" next to a name is no login',
  (date) => {
    const texts = textsOf('Assigned to', `Mary Okonkwo ${date}`, date);
    expect(texts.filter((text) => text !== 'May')).toEqual([]);
  },
);

test('an order number with zeros in front is no foreign phone number', () => {
  expect(textsOf('Order number', '004500012345', '12345', 'cash')).toEqual([]);
  const [match] = matchesOf('Order number', '004512345678', '12345678', 'cash');
  expect(match?.canAnswer ?? true).toBe(true);
});

test.each([
  ['Phone', '004512345671'],
  ['Phone', '0045 12 34 56 71'],
  ['Order number', '+45 12 34 56 71'],
])('%s: the whole number of %s', (heading, hidden) => {
  expect(textsOf(heading, hidden, '12345671')).toEqual(['12345671']);
});

test.each([
  'Notes for driver',
  'Comments about tenant',
  'Message from guardian',
  'Notes for nurse',
])('"%s" is text that people typed', (heading) => {
  expect(
    textsOf(heading, 'Leave with Mary at back door', 'door', 'cash'),
  ).toEqual([]);
});

test.each(['Calling party name', 'Called party name', 'Dialed by'])(
  '"%s" is a column of names',
  (heading) => {
    expect(textsOf(heading, 'Ngozi Okonkwo (nokon4)', 'nokon4')).toEqual([
      'nokon4',
    ]);
  },
);

test.each(['Visit 2027-05-03 10:15', 'Visit 2027-05-03 (done)'])(
  'the date in "%s" has no last 4 digits',
  (hidden) => {
    for (const cell of ['ending in 0503', 'ending in 1015']) {
      expect(textsOf('Visit ID', hidden, cell)).toEqual([]);
    }
  },
);

test('digits behind a date with a dash still count', () => {
  expect(
    textsOf('Invoice ID', 'INV-2027-05-03-4471', 'ending in 4471'),
  ).toEqual(['4471']);
});

test.each(['12 Elm St. Springfield', '12 Old Elm Ave. Springfield'])(
  '"%s" behind a birth date is no name',
  (street) => {
    expect(textsOf('DOB', `4/26/1967, ${street}`, 'Springfield')).toEqual([]);
  },
);

test('a login in a web address with more behind it', () => {
  const link = 'https://example.com/in/jwhitcombe?trk=x';
  expect(textsOf('Profile', link, 'jwhitcombe')).toEqual(['jwhitcombe']);
});

describe('a kept date with the digits of a hidden phone number', () => {
  test.each([
    ['+45 20 27 05 03', '2027-05-03'],
    ['+47 21 05 20 27', '21.05.2027'],
  ])('%s and %s', (hidden, date) => {
    const all = matchesOf('Phone', hidden, date, 'cash');
    expect(all.map(({ text, canAnswer }) => [text, canAnswer])).toEqual([
      [date, true],
    ]);
  });
  test('and the number itself stays sure', () => {
    const [match] = matchesOf('Phone', '+45 20 27 05 03', '20270503', 'cash');
    expect(match.value).toBe('phone');
  });
});

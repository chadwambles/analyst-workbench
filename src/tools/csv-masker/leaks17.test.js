import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What the fourth review found, mostly in the fixes for the last breakers.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
const maskedWith = (heading, hidden, cell, use = 'mask') =>
  maskText(
    `${inCsv(heading)},Other\n${inCsv(hidden)},\n,${inCsv(cell)}\n,cash\n`,
    [{ name: heading, use, word: 'Zz' }, 'Other'],
  );
const textsOf = (...args) =>
  maskedWith(...args).matches.map(({ text }) => text);

test.each([
  ['DOB', 'Dr. Mary Okonkwo 4/26/1967', 'Okonkwo'],
  ['Address', 'Dr. Mary Okonkwo, 12 Elm Street', 'Okonkwo'],
  ['DOB', 'Mary St. Clair 4/26/1967', 'Clair'],
  ['Address', 'Martha Lane-Fox, 12 Elm Street', 'Lane-Fox'],
])('%s: the name in "%s"', (heading, hidden, cell) => {
  // "Lane-Fox" is found as its two parts.
  expect(textsOf(heading, hidden, `Mrs ${cell}`)).toEqual(cell.split('-'));
});

test.each(['CORP\\Jwhitcombe', 'PC10234\\jwhitcombe', 'corp\\JWHITCOMBE'])(
  'the login of %s',
  (hidden) => {
    expect(textsOf('Username', hidden, 'jwhitcombe was locked')).toEqual([
      'jwhitcombe',
    ]);
  },
);

describe('a heading with a word for text in front', () => {
  test('"Message from phone" holds phone numbers', () => {
    expect(
      maskedWith('Message from phone', '12125550142', '(212) 555-0142').matches,
    ).toMatchObject([{ value: 'phone', canAnswer: false }]);
  });

  test('"Message from name" holds names, and "Comments from customer" text', () => {
    expect(textsOf('Message from name', 'Ngozi Okonkwo', 'Okonkwo')).toEqual([
      'Okonkwo',
    ]);
    expect(
      maskedWith('Comments from customer', 'fine', 'x').found[
        'Comments from customer'
      ],
    ).toBe('text');
  });
});

test('the last 4 digits behind a date', () => {
  expect(textsOf('Case ID', 'INV-2027-05-03-4471', 'ending in 4471')).toEqual([
    '4471',
  ]);
});

test.each([
  'Ring +45 12 34 56 71 efter kl 16',
  'Ring (+45) 12345671, tak',
  '0047 12 34 56 71 / +45 21 34 56 71',
])('AC-71: 8 digits are whole, also in "%s"', (hidden) => {
  for (const heading of ['Notes', 'Phone']) {
    expect(
      maskedWith(heading, hidden, '12345671', 'remove').matches,
    ).toMatchObject([{ kind: 'whole', value: 'phone', canAnswer: false }]);
  }
});

test('a name in a web address', () => {
  const link = 'https://www.linkedin.com/in/mary.okonkwo';
  for (const heading of ['Profile', 'User profile']) {
    expect(textsOf(heading, link, 'Mrs Okonkwo')).toEqual(['Okonkwo']);
    expect(textsOf(heading, link, 'mokonkwo')).toEqual(['mokonkwo']);
  }
});

test.each([
  ['Visit ID', 'Visit 2027-05-03', '2027-05-03'],
  ['Assigned to', 'Mary Okonkwo 12-May-2027', '12-May-2027'],
  ['Assigned to', 'Mary Okonkwo, 25th floor', 'the 25th'],
])('%s: "%s" doesn\'t hide "%s"', (heading, hidden, cell) => {
  // "May" can be a name, so that word alone is asked about.
  const own = textsOf(heading, hidden, cell).filter((text) => text !== 'May');
  expect(own).toEqual([]);
});

test.each([
  ['Callback date', ''],
  ['Callback status', ''],
  ['Callback number', 'phone'],
  ['Custom field name', ''],
])('"%s" looks like "%s"', (heading, kind) => {
  expect(maskedWith(heading, 'x', 'y').found[heading]).toBe(kind);
});

test.each(['Email', 'Phone', 'Profile', 'Login', 'Name'])(
  'a login at the end of a web address under "%s"',
  (heading) => {
    const link = 'https://example.com/in/jwhitcombe';
    expect(textsOf(heading, link, 'jwhitcombe')).toEqual(['jwhitcombe']);
  },
);

test('a name behind a birth date under "Owner"', () => {
  expect(
    textsOf('Owner', 'born 26 Apr 1967 Okonkwo, Mary', 'mokonkwo'),
  ).toEqual(['mokonkwo']);
});

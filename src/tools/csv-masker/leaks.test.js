import { describe, expect, test } from 'vitest';
import { linesOf } from './findings.js';
import { maskText, planOf } from './testPlan.js';

// What the breaker got past the check with realistic files. Each one was in a copy
// without a match on the page.

const HEADINGS = {
  name: 'name',
  phone: 'phone',
  email: 'email',
  card: 'card',
  birth: 'dob',
};
// The texts of what is found in a kept column next to one hidden cell.
function foundIn(found, hidden, cells) {
  const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
  const { matches } = maskText(
    `${HEADINGS[found]},other\n${inCsv(hidden)},\n${[cells]
      .flat()
      .map((cell) => `,${inCsv(cell)}\n`)
      .join('')}`,
    [{ name: HEADINGS[found], use: 'mask', found, word: 'Zz' }, 'other'],
  );
  return matches.map(({ text }) => text);
}

describe('several values in one cell', () => {
  test.each([
    ['phone', 'Raj Patel 212-555-0143', 'Raj Patel rang', 'Raj Patel'],
    ['phone', 'Mary Okonkwo 212-555-0142', 'Okonkwo rang', 'Okonkwo'],
    ['phone', 'Mary Okonkwo, (212) 555-0142', 'Okonkwo rang', 'Okonkwo'],
    ['name', 'Priya Raman 4823917', 'see 4823917', '4823917'],
    ['name', 'MRN 4823917 / Priya Raman', '4823917', '4823917'],
    ['name', 'Priya Raman 212-555-0143', '(212) 555 0143', '(212) 555 0143'],
    ['name', 'Ann and Raj Patel', 'apatel', 'apatel'],
  ])('%s: "%s" is in "%s"', (found, hidden, cell, text) => {
    expect(foundIn(found, hidden, cell)).toEqual([text]);
  });

  test.each([
    ['phone', 'Home phone: 212-555-0143', 'Came home, no phone'],
    ['phone', 'Work 212-555-0143 ext 4', 'At work'],
  ])('%s: a label in "%s" is not a name', (found, hidden, cell) => {
    expect(foundIn(found, hidden, cell)).toEqual([]);
  });
});

test.each([
  ['Name', 'Surname'],
  ['Legal first name', 'Last name'],
  ['Preferred name', 'Last name'],
  ['first_name', 'last_name_new'],
  ['Prénom', 'Nom'],
  ['Nombre', 'Apellido'],
  ['Voornaam', 'Achternaam'],
  ['Vorname', 'Name'],
])('a username from "%s" and "%s"', (first, last) => {
  const own = { use: 'mask', found: 'name' };
  const { matches } = maskText(
    `${first},${last},login\nMary,Okonkwo,mokonkwo\nOmar,Haddad,ohaddad\n`,
    [{ name: first, ...own }, { name: last, ...own }, 'login'],
  );
  expect(matches.map(({ text }) => text)).toEqual(['mokonkwo', 'ohaddad']);
});

test.each([
  ['1984-03-07', 'born 1984-Mar-07'],
  ['1990-12-25', 'born December the 25th, 1990'],
  ['1990-12-25', 'born the 25th of December 1990'],
  ['1962-10-05', 'born 1962\u201310\u201305'],
  ['1975-11-23', 'born 1975 November 23'],
  ['1984-03-07', '840307'],
])('a birth date: %s is in "%s"', (hidden, cell) => {
  expect(foundIn('birth', hidden, cell)).toHaveLength(1);
});

test.each(['(4444)', '4444.', '[4444]', 'Visa 4444', '...4444'])(
  'the last 4 digits as "%s"',
  (cell) => {
    expect(
      foundIn('card', '5555 5555 5555 4444', [cell, '(1234)']),
    ).toHaveLength(1);
  },
);

test.each([
  ['anna@example.com', 'anna'],
  ['zed@example.com', 'zed'],
  ['mary@example.com', 'Mary rang about the bill'],
  ['paul1@example.com', 'paul1'],
  ['sam.b@example.com', 'sam.b'],
  ['ravi+work@example.com', 'ravi@example.com'],
])('an email address: %s is in "%s"', (hidden, cell) => {
  expect(foundIn('email', hidden, cell)).toHaveLength(1);
});

describe('a phone number without its area code', () => {
  test.each([
    ['212 555 0142', 'ring 555-0142'],
    ['+1 212 555 0142', '5550142'],
    ['+44 20 7946 0958', 'on 7946 0958'],
  ])('%s is in "%s"', (hidden, cell) => {
    expect(foundIn('phone', hidden, cell)).toHaveLength(1);
  });

  test('of somebody else it is not', () => {
    expect(foundIn('phone', '212 555 0142', '305 555 0142')).toEqual([]);
  });
});

test.each([
  ['田中 由紀', '田中', '田中'],
  ['佐藤 健', '佐藤さん', '佐藤'],
  ["Pat O'Brien", 'O Brien rang', 'O Brien'],
  ['Pat MacDonald', 'Mac Donald rang', 'Mac Donald'],
  ['Pat McAllister', 'Mc Allister rang', 'Mc Allister'],
  ['Anna van der Berg', 'vanderberg', 'vanderberg'],
  ['Eva Müller', 'Mueller rang', 'Mueller'],
  ['Eva Müller', 'Muller rang', 'Muller'],
  ['Søren Holm', 'Soeren rang', 'Soeren'],
])('a name: %s is in "%s"', (hidden, cell, text) => {
  expect(foundIn('name', hidden, cell)).toEqual([text]);
});

test('AC-82: names in removed text were not looked for, and the page says so', () => {
  const plan = planOf({ unique: '0' }, [
    { name: 'comments', use: 'remove', found: 'text' },
    'city',
  ]);
  expect(linesOf(plan, ['comments', 'city'])).toContain(
    'People typed the text in "comments". Names in it weren\'t looked for in the other columns.',
  );
});

test('the last 4 digits in a heading are a match', () => {
  const { matches } = maskText(
    'card,card ending 4444\n5555555555554444,yes\n',
    [{ name: 'card', use: 'remove', found: 'card' }, 'card ending 4444'],
  );
  expect(matches).toMatchObject([{ kind: 'last4', inHeading: true }]);
});

test('an IBAN is an ID, and no phone number', () => {
  const { found } = maskText(
    'iban\nGB29 NWBK 6016 1331 9268 19\nDE89 3704 0044 0532 0130 00\n',
    ['iban'],
  );
  expect(found.iban).toBe('id');
});

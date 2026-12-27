import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What a ninth breaker found: names under headings with another word in them.

const foundFor = (heading, cells) =>
  maskText(`${heading}\n${cells.join('\n')}\n`, [heading]).found[heading];

test.each([
  'Shipping Address Name',
  'Billing Address Full Name',
  'Shipping address recipient',
  'Address 1: Primary Contact Name',
  'Location manager',
  'Location owner',
  'Name at birth',
  'Birth name',
  'Birth partner',
  'Birth mother',
  'Nom de naissance',
  'Geburtsname',
])('"%s" holds names, so its last names are found', (heading) => {
  const { found, matches } = maskText(
    `${heading},Note\nMary Okonkwo,\n,Mrs Okonkwo rang\n`,
    [{ name: heading, use: 'mask', word: 'Zz' }, 'Note'],
  );
  expect(found[heading]).toBe('name');
  expect(matches).toMatchObject([{ kind: 'part', text: 'Okonkwo' }]);
});

test.each([
  ['Customer address', '12 Main Street', 'address'],
  ['Location name', 'North office', 'address'],
  ['Mother date of birth', '1984-05-12', 'birth'],
  ['Birth date', '1984-05-12', 'birth'],
  ['Geburtsdatum', '12.05.1984', 'birth'],
])('"%s" is still %s: %s', (heading, cell, kind) => {
  expect(foundFor(heading, [cell])).toBe(kind);
});

test.each([
  ['Country of birth', 'Nigeria'],
  ['Place of birth', 'Lagos'],
  ['Birth weight', '3.4'],
  ['First reply time (min)', '12'],
  ['Reply count', '3'],
  ['Email opt in', 'Yes'],
  ['Is member', 'No'],
])('"%s" with "%s" holds nothing private', (heading, cell) => {
  expect(foundFor(heading, [cell, cell])).toBe('');
});

describe('usernames', () => {
  test.each(['Nom de naissance', 'Birth name', 'Maiden name', 'Geburtsname'])(
    'from "Prénom" and "%s"',
    (last) => {
      const { matches } = maskText(
        `Prénom,${last},Login\nMarie,Durand,mdurand\n`,
        [
          { name: 'Prénom', use: 'mask', word: 'Aa' },
          { name: last, use: 'mask', word: 'Bb' },
          'Login',
        ],
      );
      expect(matches).toMatchObject([{ kind: 'username', text: 'mdurand' }]);
    },
  );

  test.each(["so'brien", "SO'Brien", 'so\u2019brien'])(
    '"%s" of Siobhán O\'Brien',
    (cell) => {
      const { matches } = maskText(`Name,Login\nSiobhán O'Brien,${cell}\n`, [
        { name: 'Name', use: 'mask', word: 'Aa' },
        'Login',
      ]);
      expect(matches).toMatchObject([{ kind: 'username', text: cell }]);
    },
  );
});

test('the same mailbox with a tag is a whole email address', () => {
  const { matches } = maskText(
    'Email,Other\nmary.okonkwo@example.com,\n,send to mary.okonkwo+shop@example.com\n',
    [{ name: 'Email', use: 'mask', word: 'Aa' }, 'Other'],
  );
  expect(matches).toMatchObject([
    {
      kind: 'whole',
      value: 'email',
      text: 'mary.okonkwo+shop@example.com',
      canAnswer: false,
    },
  ]);
});
